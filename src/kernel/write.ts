/**
 * Guarded artifact write.
 *
 * Contract files change only through this function: the path must match the
 * fixed contract, the content must satisfy its schema, and every write lands in
 * the ledger. Ordinary `write` remains available for code and data, but the
 * kernel's gate refuses to advance on a hand-written contract file that does not
 * validate. This is a contract guard, not a filesystem sandbox — DSH sandboxing
 * stays the outer boundary.
 */
import { lstat, mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { dirname, isAbsolute, resolve } from 'node:path'
import { load } from 'js-yaml'
import type { ArtifactSchema } from './schemas.js'
import { schemaForPath, splitFrontmatter, validateText } from './schemas.js'
import { safeAppend } from './ledger.js'
import { STYLE_RULESET, checkStyle, isProsePath, lengthBaseline } from './style.js'
import type { LengthBaseline } from './style.js'
import { cardForPath } from './cards.js'
import { canonicalYamlHash, sha256Text } from './hash.js'
import { kernelOwnedPattern } from './surface.js'
import { bumpRevision } from './state-cache.js'

export const MAX_ARTIFACT_BYTES = 4 * 1024 * 1024

export interface WritablePattern {
  readonly re: RegExp
  readonly note: string
}

/** Every contract path the kernel accepts from a skill or the UI. */
export const WRITABLE: readonly WritablePattern[] = [
  { re: /^plan\.md$/, note: '方案（唯一活动文档）' },
  { re: /^handoff\.md$/, note: '会话交接' },
  { re: /^comparisons\/(?:[a-z0-9][a-z0-9-]{0,63}|_targets)\.yaml$/, note: '对照卡与对照对象表' },
  { re: /^rulings\/rulings\.yaml$/, note: '裁决账' },
  { re: /^lessons\/lessons\.yaml$/, note: '教训账' },
  { re: /^evidence\/frozen\.yaml$/, note: '冻结表' },
  { re: /^claims\/claims\.yaml$/, note: '主张账本' },
  { re: /^literature\/(survey|novelty)\.md$/, note: '调研/查新' },
  { re: /^literature\/search-log\.yaml$/, note: '检索与筛选记录' },
  { re: /^literature\/text\/[^/]+\.txt$/, note: '文献全文抽取（引文核验用）' },
  { re: /^experiments\/[a-z0-9][a-z0-9-]{0,63}\/(prereg\.yaml|results\.json|verdict\.md|config\.yaml|run\.py|run\.yaml)$/, note: '实验契约文件' },
  { re: /^paper\/(main\.tex|claims-map\.yaml|references\.bib|venue\.yaml)$/, note: '论文与投稿约束' },
  { re: /^paper\/figures\/[A-Za-z0-9._-]+\.(png|svg|pdf|csv|md|json)$/, note: '论文图' },
  { re: /^reviews\/[a-z0-9][a-z0-9-]{0,63}\/(comments\.md|review\.md|responses\.yaml)$/, note: '审稿材料' },
  { re: /^other\/index\.yaml$/, note: 'other 清单' },
  { re: /^other\/assets\/[A-Za-z0-9._-]+\.(png|svg|csv|md)$/, note: 'other 展示资产' },
]

/**
 * Files that must already exist before a contract file is written.
 *
 * The survey skill says “先定词，再写”, and nothing enforced it: the demo
 * author skipped the glossary step and the words showed it (统治、这一线 came
 * from nowhere). A sequencing rule is a fact check — does the declared input
 * exist — not a style check, so it belongs on the write channel.
 */
/**
 * Fields only the human authors, per contract file.
 *
 * A ruling has one field the model is expected to fill: `accident`, the
 * observation that produced the rule, which is what lets a rule later be retired
 * for having prevented nothing. `quote` and `rule` are the human's; a rewrite
 * that edits them is indistinguishable from a rewrite that does not, unless the
 * comparison is made here. Refusing costs one message; losing the verbatim word
 * costs the guarantee that rulings are not the model's opinions.
 */
export const PRESERVED: Readonly<Record<string, readonly string[]>> = {
  'rulings/rulings.yaml': ['quote', 'rule'],
}

/** Which preserved fields the new content changes, keyed by entry id. */
async function editedFields(absolute: string, content: string, fields: readonly string[]): Promise<string[]> {
  let previous: unknown
  try {
    previous = load(await readFile(absolute, 'utf8'))
  } catch {
    return []
  }
  let next: unknown
  try {
    next = load(content)
  } catch {
    return []
  }
  const rowsOf = (value: unknown): Record<string, unknown>[] => {
    if (typeof value !== 'object' || value === null) return []
    const list = (value as Record<string, unknown>).rulings
    return Array.isArray(list) ? list.filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null) : []
  }
  const before = new Map(rowsOf(previous).map((row) => [String(row.id ?? ''), row]))
  const edited: string[] = []
  for (const row of rowsOf(next)) {
    const old = before.get(String(row.id ?? ''))
    if (old === undefined) continue
    for (const field of fields) {
      if (String(old[field] ?? '') === String(row[field] ?? '')) continue
      edited.push(`${String(row.id ?? '?')}.${field}`)
    }
  }
  return edited
}

export const WRITE_AFTER: Readonly<Record<string, readonly string[]>> = {
  'literature/survey.md': ['other/assets/glossary.md'],
  // A comparison card is only worth writing once the plan it supports exists:
  // otherwise it argues about a claim that has not been made yet.
  'comparisons/_targets.yaml': ['plan.md'],
}

/**
 * Pre-registration freezes itself on the way in.
 *
 * The promise of a prereg is that its thresholds were written before the
 * numbers arrived. Nothing enforced that: the audit could compare a hash, but
 * no code produced one, so `prereg.modified` could only fire on a file a script
 * had stamped. The channel now stamps it:
 *
 * - `status: approved` → stamp `frozen.sha256` with the canonical hash of
 *   everything except `status` and `frozen` (the same hash the audit recomputes).
 * - a changed prereg before any result exists → re-stamp. Tuning a threshold
 *   before running is legitimate; the hash records the version that ran.
 * - a changed prereg after `results.json`/`verdict.md` exist → refuse. Changing
 *   the criterion after seeing the number is the thing freezing exists to
 *   prevent; the sanctioned path is a new experiment id.
 */
const PREREG_PATH_RE = /^experiments\/([a-z0-9][a-z0-9-]{0,63})\/prereg\.yaml$/
const FROZEN_BLOCK_RE = /^frozen:[ \t]*\n(?:[ \t]+.*\n?)*/m

function frozenBlock(sha256: string, at: string): string {
  return `frozen:\n  sha256: ${sha256}\n  at: ${at}\n`
}

/** Put the frozen block in the text without reformatting the rest of the file. */
export function stampFrozen(text: string, sha256: string, at: string): string {
  if (FROZEN_BLOCK_RE.test(text)) return text.replace(FROZEN_BLOCK_RE, frozenBlock(sha256, at))
  return `${text.trimEnd()}\n${frozenBlock(sha256, at)}`
}

/** The freeze decision for one prereg body; `undefined` means "write as given". */
async function freezeDecision(root: string, relative: string, content: string, force = false): Promise<string | undefined> {
  const match = PREREG_PATH_RE.exec(relative)
  if (match === null) return undefined
  let parsed: unknown
  try {
    parsed = load(content)
  } catch {
    return undefined
  }
  if (!isPlainRecord(parsed)) return undefined
  const experiment = match[1] ?? ''
  const sha256 = canonicalYamlHash(parsed, ['status', 'frozen'])
  const previous = isPlainRecord(parsed.frozen) && typeof parsed.frozen.sha256 === 'string' ? parsed.frozen.sha256 : ''
  if (previous === sha256) return undefined
  // The write channel freezes only an approved prereg: a draft is still being
  // written. A run freezes whatever it is about to execute (`force`), because
  // the hash that matters is the one the results were produced under.
  if (!force && previous === '' && parsed.status !== 'approved') return undefined
  const hasResults = await fileExists(resolve(root, `experiments/${experiment}/results.json`))
    || await fileExists(resolve(root, `experiments/${experiment}/verdict.md`))
  if (hasResults) {
    throw new ArtifactError(
      `${relative} 已冻结且这个实验已有结果：改判据等于事后调阈值。新开一个实验 id，或让人类手工改文件并写一条裁决说明`,
      409,
    )
  }
  return stampFrozen(content, sha256, today())
}

async function fileExists(path: string): Promise<boolean> {
  try {
    await lstat(path)
    return true
  } catch {
    return false
  }
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function today(): string {
  return new Date().toISOString().slice(0, 10)
}

/**
 * Freeze one experiment's prereg on disk, if it exists and has no current hash.
 *
 * `research_run` calls this before it hashes its inputs, so a prereg written by
 * hand or by a script is frozen by the act of running it. Without this, a run
 * could produce results for an unfrozen prereg and the audit's
 * `prereg.unfrozen` would be the only trace.
 */
export async function freezePrereg(root: string, experiment: string): Promise<boolean> {
  const relative = `experiments/${experiment}/prereg.yaml`
  const absolute = resolve(root, relative)
  const text = await readFile(absolute, 'utf8').catch(() => null)
  if (text === null) return false
  const next = await freezeDecision(root, relative, text, true).catch(() => undefined)
  if (next === undefined) return false
  await writeFile(absolute, next, 'utf8')
  bumpRevision()
  return true
}

export class ArtifactError extends Error {
  readonly status: number
  constructor(message: string, status = 400) {
    super(message)
    this.status = status
  }
}

/** Normalize a project-relative contract path; rejects anything that escapes. */
export function normalizeArtifactPath(raw: string): string {
  const value = raw.trim().replace(/\\/g, '/').replace(/^\.\/+/, '')
  if (value === '' || value.includes('\0') || isAbsolute(value)) {
    throw new ArtifactError('path 必须是项目内相对路径')
  }
  if (value.split('/').includes('..')) throw new ArtifactError('path 不能包含 ..')
  // The kernel-owned members of the controlled surface (see kernel/surface.ts)
  // are the single exception to this channel: they change only through a
  // decision resolution, a stage advance, or a ledger append.
  const owned = kernelOwnedPattern(value)
  if (owned !== undefined) {
    if (owned === 'project.yaml') throw new ArtifactError('project.yaml 的 stage 只能由 /ros-pass 与 /ros-back 修改')
    throw new ArtifactError(`${owned.replace('/**', '/')} 只能由内核写入`)
  }
  return value
}

export interface WriteArtifactInput {
  readonly path: string
  readonly content: string
  readonly schema?: ArtifactSchema
  readonly project?: string
  readonly skill?: string
  readonly actor?: 'ai' | 'human'
  /** Maintenance turns: the existing file this content was carried over from. */
  readonly rebuiltFrom?: string
  /** File the content was copied out of, when the caller used `source`. */
  readonly source?: string
}

export interface WriteArtifactResult {
  readonly path: string
  readonly bytes: number
  readonly sha256: string
  readonly schema?: ArtifactSchema
  readonly warnings: string[]
  readonly ledgerError?: string
  /** Present when the written path was `plan.md`: how the kernel handled its version. */
  readonly plan?: PlanWriteReport
}

/**
 * What the write channel did to `plan.md`'s version.
 *
 * The plan is the single living document, so its version is the kernel's
 * bookkeeping, not something the model does arithmetic for. `changed` is
 * whether the substance (everything except `version` and `as_of`) differs from
 * the file on disk; `bumped` is whether the version number moved.
 */
export interface PlanWriteReport {
  readonly from: number | null
  readonly to: number
  readonly bumped: boolean
  readonly changed: boolean
}

const PLAN_PATH = 'plan.md'

/** Version and date as they sit in the file today; either may be absent. */
function planStampOf(text: string): { version: number | null; asOf: string | null } {
  const front = splitFrontmatter(text)
  if (!front.present) return { version: null, asOf: null }
  const rawVersion = front.data.version
  const version = typeof rawVersion === 'number' && Number.isInteger(rawVersion) && rawVersion >= 1 ? rawVersion : null
  const rawAsOf = front.data.as_of
  const asOf = typeof rawAsOf === 'string'
    ? rawAsOf
    : rawAsOf instanceof Date && Number.isFinite(rawAsOf.getTime())
      ? rawAsOf.toISOString().slice(0, 10)
      : null
  return { version, asOf }
}

/**
 * The plan minus the two fields the kernel owns.
 *
 * Comparing whole files would make the version line itself a change: saving
 * the same plan again would bump the version, invalidate every claim and mean
 * nothing. Removing `version` and `as_of` from the frontmatter makes "nothing
 * changed" mean nothing changed.
 */
function planSubstance(text: string): string {
  const lines = text.split(/\r?\n/)
  if (lines[0]?.trim() === '---') {
    const close = lines.findIndex((line, index) => index > 0 && line.trim() === '---')
    if (close > 0) {
      return lines
        .filter((line, index) => index === 0 || index >= close || !/^(version|as_of)\s*:/.test(line))
        .join('\n')
        .trim()
    }
  }
  return text.trim()
}

/**
 * Put `version` and `as_of` into the frontmatter without re-serialising it.
 *
 * The plan's frontmatter is a large hand-written YAML block with folded
 * strings. `dump` would reflow all of it, so a plan revision would show up as a
 * whole-file diff; replacing two lines keeps the human's formatting intact.
 */
function stampPlan(text: string, version: number, asOf: string): string {
  const lines = text.split(/\r?\n/)
  if (lines[0]?.trim() !== '---') {
    throw new ArtifactError('plan.md 需要 frontmatter（至少 version）；版本由写入通道管理，不用自己写', 400)
  }
  let close = -1
  for (let index = 1; index < lines.length; index += 1) {
    if (lines[index]!.trim() === '---') {
      close = index
      break
    }
  }
  if (close < 0) throw new ArtifactError('plan.md 的 frontmatter 没有闭合的 ---', 400)
  const put = (key: string, line: string): void => {
    for (let index = 1; index < close; index += 1) {
      if (new RegExp(`^${key}\\s*:`).test(lines[index]!)) {
        lines[index] = line
        return
      }
    }
    lines.splice(close, 0, line)
    close += 1
  }
  put('version', `version: ${String(version)}`)
  put('as_of', `as_of: '${asOf}'`)
  return lines.join('\n')
}

/**
 * Sentence-length baseline measured from the project's example paragraphs.
 *
 * The style rule is "write sentences like the papers you read", so the number
 * has to come from those papers. When the file is missing the receipt says so;
 * it does not fall back to a limit this package invented.
 */
async function voiceBaseline(root: string): Promise<LengthBaseline | undefined> {
  const path = 'other/assets/voice-examples.md'
  const text = await readFile(resolve(root, path), 'utf8').catch(() => null)
  if (text === null) return undefined
  return lengthBaseline(text, path)
}

/** Validate and write one contract file. Invalid content is never written. */
export async function writeArtifact(root: string, input: WriteArtifactInput): Promise<WriteArtifactResult> {
  const relative = normalizeArtifactPath(input.path)
  const allowed = WRITABLE.find((item) => item.re.test(relative))
  if (allowed === undefined) {
    throw new ArtifactError(`不是可写的合同文件：${relative}（允许：${WRITABLE.map((item) => item.note).join('、')}）`)
  }
  const prerequisites = WRITE_AFTER[relative] ?? []
  for (const prerequisite of prerequisites) {
    try {
      await lstat(resolve(root, prerequisite))
    } catch {
      throw new ArtifactError(
        `先写 ${prerequisite}，再写 ${relative}：先定词（从 other/assets/lexicon.yaml 挑 15–25 个词建成用词表），再写正文。跳过这一步的正文，词就没人管了。`,
        409,
      )
    }
  }

  if (input.content === '') throw new ArtifactError('content 不能为空')
  if (Buffer.byteLength(input.content, 'utf8') > MAX_ARTIFACT_BYTES) {
    throw new ArtifactError(`content 超过 ${String(MAX_ARTIFACT_BYTES)} 字节`)
  }

  const schema = input.schema ?? schemaForPath(relative)
  // The plan's version belongs to the kernel. A plan revision is a normal write
  // at any stage: the channel compares the substance with the file on disk,
  // derives the next version, and records the amendment; the stage never moves.
  let content = input.content
  let plan: PlanWriteReport | undefined
  let planAmended = false
  if (relative === PLAN_PATH) {
    if (!splitFrontmatter(content).present) {
      throw new ArtifactError('plan.md 需要 frontmatter；version 与 as_of 由写入通道管理，不用自己写', 400)
    }
    const previousText = await readFile(resolve(root, relative), 'utf8').catch(() => null)
    const previous = previousText === null ? null : planStampOf(previousText)
    const submitted = planStampOf(content)
    const sameSubstance = previousText !== null && planSubstance(previousText) === planSubstance(content)
    const needsStamp = previous === null || previous.version === null
    const changed = !sameSubstance
    const from = previous?.version ?? null
    let to: number
    if (!changed && from !== null) to = from
    else if (from !== null) to = from + 1
    else to = submitted.version ?? 1
    const asOf = changed ? today() : previous?.asOf ?? today()
    if (!changed && from !== null) {
      // Saving the same plan again is not a plan revision: no write, no event,
      // no version bump. The receipt says so instead of pretending otherwise.
      plan = { from, to, bumped: false, changed: false }
      return {
        path: relative,
        bytes: Buffer.byteLength(previousText ?? '', 'utf8'),
        sha256: sha256Text(previousText ?? ''),
        ...(schema === undefined ? {} : { schema }),
        warnings: [`方案内容没有变化：版本保持 v${String(to)}，没有写文件，也没有记改版`],
        plan,
      }
    }
    content = stampPlan(content, to, asOf)
    plan = { from, to, bumped: to !== from, changed: changed || needsStamp }
    planAmended = changed && previousText !== null && to !== from
  }
  // What judged this file, and what it looked like when it was judged. Without
  // the pair, "yesterday's artifact passed, today's does not" has no explanation
  // in the ledger, and a file edited outside the channel looks like one that was
  // never written here.
  const card = cardForPath(relative)
  const cardHash = card === undefined ? undefined : canonicalYamlHash(card)
  const warnings: string[] = []
  if (plan !== undefined && plan.bumped) {
    warnings.push(plan.from === null
      ? `方案版本由写入通道定为 v${String(plan.to)}（之前没有 version）`
      : `方案版本由写入通道从 v${String(plan.from)} 升到 v${String(plan.to)}：立题段文档与 claims 要按 v${String(plan.to)} 重签；实验与证据保留原来的 based_on_plan，不用重跑或清退`)
  }
  if (schema !== undefined) {
    const result = validateText(schema, content)
    if (!result.ok) throw new ArtifactError(`${relative} 不满足 ${schema}：${result.errors.join('；')}`)
  }
  // Pre-registration may be stamped on the way in; everything below (hash,
  // style, the bytes on disk) works on the stamped text, so the ledger hash is
  // the hash of the file that still exists.
  const stamped = await freezeDecision(root, relative, content) ?? content
  content = stamped
  const bytes = Buffer.byteLength(content, 'utf8')
  const digest = sha256Text(content)
  const baseline = isProsePath(relative) ? await voiceBaseline(root) : undefined
  const style = isProsePath(relative)
    ? checkStyle(content, { path: relative, ...(baseline === undefined ? {} : { baseline }) })
    : undefined
  if (style !== undefined && style.issues.length > 0) {
    for (const issue of style.issues.slice(0, 4)) {
      warnings.push(`style ${issue.code} L${String(issue.line)}：${issue.message}；${issue.fix}`)
    }
    if (style.issues.length > 4) {
      warnings.push(`style：还有 ${String(style.issues.length - 4)} 条提醒；跑 scripts/style-check.mjs ${relative}`)
    }
  }
  // The length rule is relative to the example corpus, so the receipt states
  // both distributions. A file with no corpus above it says so rather than
  // passing silently on a limit nobody measured.
  if (style?.lengths !== undefined && style.sentences >= 8) {
    const lengths = style.lengths
    warnings.push(baseline === undefined
      ? `句长：本篇中位 ${String(lengths.median)} 字、p90 ${String(lengths.p90)} 字；项目里还没有示例语料，先摘 2–4 段论文正文进 other/assets/voice-examples.md，句子照它写`
      : `句长：本篇中位 ${String(lengths.median)} 字、p90 ${String(lengths.p90)} 字；示例（${baseline.source}）中位 ${String(baseline.median)}、p90 ${String(baseline.p90)}；超过示例两倍的句子 ${String(lengths.over)} 句`)
  }

  const absolute = resolve(root, relative)
  // A manifest that carries a machine record was produced by a run. Letting the
  // channel rewrite it is how a hand-typed cost and a copied hash get into the
  // ledger; a re-run goes through `research_run`, which writes these fields itself.
  if (/^experiments\/[a-z0-9][a-z0-9-]{0,63}\/run\.yaml$/.test(relative)) {
    const previous = await readFile(absolute, 'utf8').catch(() => null)
    if (previous !== null) {
      try {
        const parsed: unknown = load(previous)
        if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)
          && (parsed as Record<string, unknown>).machine !== undefined) {
          throw new ArtifactError(
            `${relative} 带着 machine 段：这些字段由一次真实运行写出，只能用 research_run 重跑覆盖；要补说明就写 note 类字段`,
            409,
          )
        }
      } catch (error) {
        if (error instanceof ArtifactError) throw error
      }
    }
  }
  const preserved = PRESERVED[relative]
  if (preserved !== undefined) {
    const edited = await editedFields(absolute, content, preserved)
    if (edited.length > 0) {
      throw new ArtifactError(
        `${relative} 的 ${edited.join('、')} 是人的原话，模型不能改：只补 accident 这类分析字段；原话要改，请人重新说一遍并敲 /ros-rule`,
        409,
      )
    }
  }
  try {
    const info = await lstat(absolute)
    if (info.isSymbolicLink()) throw new ArtifactError(`${relative} 是符号链接，拒绝写入`, 409)
    if (info.isDirectory()) throw new ArtifactError(`${relative} 是目录`, 409)
  } catch (error) {
    if (error instanceof ArtifactError) throw error
    // ENOENT is the normal create path.
  }

  await mkdir(dirname(absolute), { recursive: true })
  const temporary = `${absolute}.tmp-${String(process.pid)}`
  try {
    await writeFile(temporary, content, 'utf8')
    await rename(temporary, absolute)
  } catch (error) {
    await unlink(temporary).catch(() => undefined)
    throw new ArtifactError(`写入 ${relative} 失败：${error instanceof Error ? error.message : String(error)}`, 500)
  }

  bumpRevision()
  const ledgerError = await safeAppend(root, {
    type: 'artifact.write',
    actor: input.actor ?? 'ai',
    ...(input.project === undefined ? {} : { project: input.project }),
    ...(input.skill === undefined ? {} : { skill: input.skill }),
    generated: [relative],
    data: {
      ...(schema === undefined ? {} : { schema }),
      ...(style === undefined ? {} : { styleWarnings: style.issues.length }),
      sha256: digest,
      ...(input.rebuiltFrom === undefined ? {} : { rebuiltFrom: input.rebuiltFrom }),
      ...(input.source === undefined ? {} : { source: input.source }),
      ...(cardHash === undefined ? {} : { cardHash }),
      ...(plan === undefined
        ? {}
        : { planVersion: plan.to, planBumped: plan.bumped, planChanged: plan.changed }),
      styleHash: STYLE_RULESET,
    },
  })
  if (ledgerError !== null) warnings.push(`ledger 写入失败：${ledgerError}`)
  if (planAmended && plan !== undefined) {
    const amendError = await safeAppend(root, {
      type: 'plan.amend',
      actor: input.actor ?? 'ai',
      ...(input.project === undefined ? {} : { project: input.project }),
      ...(input.skill === undefined ? {} : { skill: input.skill }),
      generated: [relative],
      data: { from: plan.from, to: plan.to },
    })
    if (amendError !== null) warnings.push(`ledger 写入失败：${amendError}`)
  }
  return {
    path: relative,
    bytes,
    sha256: digest,
    ...(schema === undefined ? {} : { schema }),
    warnings,
    ...(ledgerError === null ? {} : { ledgerError }),
    ...(plan === undefined ? {} : { plan }),
  }
}
