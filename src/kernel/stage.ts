/**
 * Stage machine, artifact gate, pass and rollback.
 *
 * Three stages, not seven. The reason is empirical: a real project finished the
 * survey → gap → question → novelty → method chain in a single afternoon, and
 * every one of the four gates in between cost the human a fresh read of a fresh
 * card. What the human actually needs is one checkpoint before spending compute
 * (`frame`), one before spending writing time (`prove`), and a place to stop.
 *
 * Two human actions, and only two: `passStage` (through a stage) and `backStage`
 * (roll it back after passing). There is no reject. A "no" is a sentence in the
 * conversation that becomes a ruling; nothing is deleted and no waiver is asked.
 *
 * The single-plan invariant lives here: every contract artifact declares
 * `based_on_plan: <version>`, `plan.md` owns the version, and any artifact that
 * lags it is `stale`. A rollback bumps the version, which is how the debris of an
 * abandoned route becomes visible instead of surviving a gate it should not pass.
 */
import { readdir, readFile, rename, stat, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { dump, load } from 'js-yaml'
import { structureReport } from '../adoption.js'
import type { StructureReport } from '../adoption.js'
import { ownerStage, stageOrder } from './capability.js'
import type { AuditReport } from './audit.js'
import { EMPTY_AUDIT, auditProject } from './audit.js'
import type { ArtifactSchema } from './schemas.js'
import { schemaForPath, splitFrontmatter, validateFile } from './schemas.js'
import type { Validation } from './schemas.js'
import type { LedgerRead } from './ledger.js'
import { appendEvent, readEvents } from './ledger.js'
import { bumpRevision } from './state-cache.js'
import { expandPattern } from './glob.js'
import type { RulingLedger, LessonLedger, PlanState } from './records.js'
import { appendRuling, readComparisons, readLessons, readPlanState, readRulings } from './records.js'

export const STAGES = ['frame', 'prove', 'present'] as const
export type Stage = (typeof STAGES)[number]

/** Rollbacks out of one stage before the gate says the problem is not the paperwork. */
export const STALL_LIMIT = 3

export const STAGE_LABELS: Record<Stage, string> = {
  frame: '立题',
  prove: '实证',
  present: '成稿',
}

/** The primary human-visible skill that owns each stage. */
export const STAGE_SKILL: Record<Stage, string> = {
  frame: 'ros-frame',
  prove: 'ros-prove',
  present: 'ros-present',
}

/**
 * Stage names from the seven-stage era. A project created before the redesign
 * still says `survey` or `writing` in `project.yaml`; reading it as an unknown
 * stage would silently reset it to the first one, which is a data-loss bug
 * dressed as a default.
 */
export const LEGACY_STAGES: Readonly<Record<string, Stage>> = {
  survey: 'frame',
  idea: 'frame',
  novelty: 'frame',
  plan: 'frame',
  experiment: 'prove',
  writing: 'present',
  rebuttal: 'present',
}

export function isStage(value: unknown): value is Stage {
  return typeof value === 'string' && (STAGES as readonly string[]).includes(value)
}

/** Map a legacy stage name to its three-stage equivalent; `undefined` if unknown. */
export function normalizeStage(value: unknown): Stage | undefined {
  if (isStage(value)) return value
  if (typeof value === 'string') return LEGACY_STAGES[value]
  return undefined
}

export function stageIndex(stage: Stage): number {
  return STAGES.indexOf(stage)
}

export function nextStage(stage: Stage): Stage | undefined {
  return STAGES[stageIndex(stage) + 1]
}

export function previousStage(stage: Stage): Stage | undefined {
  return STAGES[stageIndex(stage) - 1]
}

export interface ArtifactRequirement {
  readonly pattern: string
  readonly note: string
  readonly schema?: ArtifactSchema
  /** Minimum body size for a contract file that has no schema. */
  readonly minBytes?: number
}

export interface SchemaReport {
  readonly path: string
  readonly ok: boolean
  readonly errors: string[]
}

export interface StaleReport {
  readonly path: string
  /** `null` when the file carries no `based_on_plan` at all. */
  readonly basedOn: number | null
  readonly current: number
}

export interface ComparisonCoverage {
  /** The slot the comparison catalogue must cover: 缺口 / 方法 / 小节名. */
  readonly at: string
  readonly covered: boolean
  readonly ids: string[]
}

export interface StageGate {
  readonly stage: Stage
  readonly label: string
  readonly skill: string
  readonly pass: boolean
  /** Artifact existence and schema only. */
  readonly artifactPass: boolean
  readonly missing: string[]
  /** Plan-derived documents (survey / novelty / claims / comparisons) that must be re-declared. */
  readonly stale: StaleReport[]
  /**
   * Artifacts owned by a later stage that are already on disk.
   *
   * These are not stray files: a project that went back a stage keeps what it
   * already produced. They wait for their own stage and never block this one.
   */
  readonly later: string[]
  /**
   * Evidence and other artifacts whose `based_on_plan` names an older plan.
   *
   * Provenance, not a deadline: the experiments were run under that version and
   * stay valid as evidence of what they measured. Only claims and the framing
   * documents are re-declared against the current plan.
   */
  readonly behind: StaleReport[]
  readonly audit: AuditReport
  readonly required: string[]
  readonly schemas: SchemaReport[]
  readonly comparisons: ComparisonCoverage[]
  readonly rulings: RulingLedger
  readonly lessons: LessonLedger
  readonly plan: PlanState
  readonly warnings: string[]
  readonly structure: StructureReport
  readonly lifecycle: string
  /** The stage has been rolled back out of `STALL_LIMIT` times or more. */
  readonly stalled: boolean
  /** How many times the stage was rolled back out of. */
  readonly stalls: number
  readonly next?: Stage
}

const ARTIFACTS: Record<Stage, readonly ArtifactRequirement[]> = {
  frame: [
    { pattern: 'plan.md', note: '方案：问题、主张、洞察、挑战与组件、对照、判据', schema: 'plan/v1' },
    { pattern: 'handoff.md', note: '会话交接：现在在哪、下一步、悬而未决', schema: 'handoff/v1' },
    { pattern: 'literature/survey.md', note: '调研结论：问题起源、最强基线、标准数据/指标、未解释现象', schema: 'survey/v1' },
    { pattern: 'literature/novelty.md', note: 'A/B/C 分类、相对增量、可推翻实验', schema: 'novelty/v1' },
    { pattern: 'claims/claims.yaml', note: '主张账本', schema: 'claims/v1' },
    { pattern: 'comparisons/*.yaml', note: '对照卡：常见做法 vs 优秀做法，带原文引文', schema: 'comparison/v1' },
  ],
  prove: [
    { pattern: 'plan.md', note: '方案', schema: 'plan/v1' },
    { pattern: 'handoff.md', note: '会话交接：现在在哪、下一步、悬而未决', schema: 'handoff/v1' },
    { pattern: 'claims/claims.yaml', note: '主张账本', schema: 'claims/v1' },
    { pattern: 'experiments/*/prereg.yaml', note: '预注册', schema: 'prereg/v1' },
    { pattern: 'experiments/*/results.json', note: '结果', schema: 'results/v1' },
    { pattern: 'experiments/*/verdict.md', note: '判决', schema: 'verdict/v1' },
    { pattern: 'evidence/frozen.yaml', note: '冻结表：每个可引用数字一行', schema: 'frozen/v1' },
  ],
  present: [
    { pattern: 'plan.md', note: '方案', schema: 'plan/v1' },
    { pattern: 'handoff.md', note: '会话交接：现在在哪、下一步、悬而未决', schema: 'handoff/v1' },
    { pattern: 'claims/claims.yaml', note: '主张账本', schema: 'claims/v1' },
    { pattern: 'paper/claims-map.yaml', note: '主张 → 章节映射', schema: 'claims-map/v1' },
    { pattern: 'paper/main.tex', note: '论文正文', minBytes: 200 },
    { pattern: 'reviews/*/review.md', note: '独立上下文评审报告', schema: 'review/v1' },
  ],
}

/** How many experiment slots each stage expects at minimum. */
const EXPERIMENT_SLOTS: Record<Stage, number> = { frame: 0, prove: 1, present: 1 }

/**
 * Comparison coverage the gate requires.
 *
 * A comparison card is the only thing in the framework that forces a claim to be
 * anchored to a real precedent instead of to the model's memory. Requiring the
 * two highest-leverage slots (the gap and the method) is enough to change the
 * shape of a proposal; requiring every slot would turn it into paperwork.
 */
const COMPARISON_SLOTS: Record<Stage, readonly string[]> = {
  frame: ['缺口', '方法'],
  prove: ['实验'],
  present: ['写作'],
}

/** Artifacts that cannot declare the plan version they came from. */
const STALE_EXEMPT: readonly RegExp[] = [
  /^paper\/references\.bib$/,
  /^paper\/figures\//,
  /^experiments\/[^/]+\/figures\//,
  // Handoff pins its own plan version in frontmatter and has its own staleness
  // check against the stage, the plan and the ledger.
  /^handoff\.md$/,
]

/**
 * The documents that argue from the plan, and therefore have to be re-declared
 * when it changes.
 *
 * Evidence is not on this list. A prereg records what was promised under v13
 * and its results record what happened; a later plan does not make that run
 * false, it only makes the claim that cites it need a fresh look. So the
 * version deadline ends at the claim ledger, which is the only place where a
 * plan version is asserted on behalf of a result.
 */
const PLAN_DERIVED: readonly RegExp[] = [
  /^literature\/survey\.md$/,
  /^literature\/novelty\.md$/,
  /^claims\/claims\.yaml$/,
  /^comparisons\/[^/]+\.yaml$/,
]

export function isPlanDerived(path: string): boolean {
  return PLAN_DERIVED.some((re) => re.test(path))
}

async function exists(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isFile()
  } catch {
    return false
  }
}

/** Every file under `dir`, recursively; used to police stage directories. */
async function listFiles(root: string, dir: string, depth = 0): Promise<string[]> {
  if (depth > 4) return []
  let entries
  try {
    entries = await readdir(resolve(root, dir), { withFileTypes: true })
  } catch {
    return []
  }
  const found: string[] = []
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue
    const relative = `${dir}/${entry.name}`
    if (entry.isDirectory()) {
      found.push(...await listFiles(root, relative, depth + 1))
    } else if (entry.isFile()) {
      found.push(relative)
    }
  }
  return found
}

/**
 * Artifacts that belong to a later stage than the project currently has.
 *
 * This used to be `pollution`, and it blocked the gate until the human deleted
 * or retired every such file. That turned a stage boundary into a reason to
 * throw away evidence: a project that went back from prove to frame had to
 * clear its experiments before it could go forward again. Now the list is
 * informational. A later-stage file waits for its own stage; the current gate
 * judges its own deliverables and nothing else.
 */
export async function scanOutOfStage(root: string, stage: Stage): Promise<string[]> {
  const current = stageOrder(stage)
  const found: string[] = []
  const consider = (path: string, fallback?: Stage): void => {
    const owner = ownerStage(path) ?? fallback
    if (owner === undefined) return
    if (stageOrder(owner) > current) found.push(path)
  }

  for (const name of ['plan.md', 'literature/survey.md', 'literature/novelty.md']) {
    if (await exists(resolve(root, name))) consider(name)
  }
  for (const file of await listFiles(root, 'claims')) consider(file, 'frame')
  for (const file of await listFiles(root, 'comparisons')) consider(file, 'frame')
  for (const file of await listFiles(root, 'experiments')) consider(file, 'prove')
  for (const file of await listFiles(root, 'evidence')) consider(file, 'prove')
  for (const file of await listFiles(root, 'paper')) consider(file, 'present')
  for (const file of await listFiles(root, 'reviews')) consider(file, 'present')

  return [...new Set(found)].sort()
}

/** Experiment ids that currently have a prereg file. */
export async function listExperiments(root: string): Promise<string[]> {
  let entries
  try {
    entries = await readdir(resolve(root, 'experiments'), { withFileTypes: true })
  } catch {
    return []
  }
  const ids: string[] = []
  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    if (await exists(resolve(root, 'experiments', entry.name, 'prereg.yaml'))) ids.push(entry.name)
  }
  return ids.sort()
}

async function readNonEmpty(root: string, relative: string, minBytes: number): Promise<boolean> {
  try {
    const text = await readFile(resolve(root, relative), 'utf8')
    return Buffer.byteLength(text.trim(), 'utf8') >= minBytes
  } catch {
    return false
  }
}

async function projectYaml(root: string): Promise<{ stage: Stage; raw: Record<string, unknown> | null; legacy?: string }> {
  try {
    const value = load(await readFile(resolve(root, 'project.yaml'), 'utf8'))
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      const record = value as Record<string, unknown>
      const stage = normalizeStage(record.stage) ?? 'frame'
      const rawStage = typeof record.stage === 'string' ? record.stage : undefined
      const legacy = rawStage !== undefined && rawStage !== stage ? rawStage : undefined
      return { stage, raw: record, ...(legacy === undefined ? {} : { legacy }) }
    }
  } catch {
    // fall through
  }
  return { stage: 'frame', raw: null }
}

/** Read the stage recorded in `project.yaml`, mapping legacy names forward. */
export async function readStage(root: string): Promise<Stage> {
  return (await projectYaml(root)).stage
}

/** The raw stage string, when it is a legacy name the file still carries. */
export async function legacyStageName(root: string): Promise<string | undefined> {
  return (await projectYaml(root)).legacy
}

/**
 * `based_on_plan` of one artifact, or `null` when it declares none.
 *
 * Markdown contract files carry it in frontmatter, YAML contract files at the
 * top level. A file that declares nothing is treated as `null` rather than as
 * current: silence is not evidence that a document was re-derived.
 */
export async function basedOnPlan(root: string, relative: string): Promise<number | null> {
  let text: string
  try {
    text = await readFile(resolve(root, relative), 'utf8')
  } catch {
    return null
  }
  const read = (data: Record<string, unknown>): number | null => {
    const value = data.based_on_plan
    return typeof value === 'number' && Number.isFinite(value) ? value : null
  }
  // LaTeX cannot carry frontmatter, so the heading comment carries the version.
  if (relative.endsWith('.tex')) {
    const match = /^\s*%\s*based_on_plan:\s*(\d+)/m.exec(text.slice(0, 4000))
    return match === null ? null : Number(match[1])
  }
  if (relative.endsWith('.yaml') || relative.endsWith('.json')) {
    try {
      const parsed = load(text)
      if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return read(parsed as Record<string, unknown>)
      }
    } catch {
      return null
    }
    return null
  }
  const front = splitFrontmatter(text)
  return front.present ? read(front.data) : null
}

export interface GateOptions {
  readonly structure?: StructureReport
  readonly lifecycle?: string
  /** The project's stage, when the caller already read it; avoids re-reading project.yaml. */
  readonly currentStage?: Stage
  /** Per-request memo for expandPattern; the UI reads all three gates at once. */
  readonly expandCache?: Map<string, Promise<string[]>>
  /** Per-request memo for validateFile; several stages validate the same artifact. */
  readonly validateCache?: Map<string, Promise<Validation | undefined>>
  /** Precomputed audit for the current stage; avoids re-reading the project per stage. */
  readonly audit?: AuditReport
  /** Malformed ledger lines, already counted by the caller. */
  readonly ledgerMalformed?: number
}

/** Check one stage: artifacts, schemas, staleness, ledgers, comparisons, audit. */
export async function checkStage(root: string, stage: Stage, options?: GateOptions): Promise<StageGate> {
  const specs = ARTIFACTS[stage]
  const structure = options?.structure ?? await structureReport(root)
  const lifecycle = options?.lifecycle ?? 'active'

  const plan = await readPlanState(root)
  const rulings = await readRulings(root)
  const lessons = await readLessons(root)
  const comparisons = await readComparisons(root)

  const missing: string[] = []
  const schemas: SchemaReport[] = []
  const required: string[] = []
  const warnings: string[] = []
  const stale: StaleReport[] = []
  const behind: StaleReport[] = []

  const expand = (pattern: string): Promise<string[]> => {
    const cache = options?.expandCache
    if (cache === undefined) return expandPattern(root, pattern)
    const hit = cache.get(pattern)
    if (hit !== undefined) return hit
    const pending = expandPattern(root, pattern)
    cache.set(pattern, pending)
    return pending
  }
  const validate = (relative: string, schema: ArtifactSchema): Promise<Validation | undefined> => {
    const cache = options?.validateCache
    if (cache === undefined) return validateFile(root, relative, schema)
    const key = `${relative}\u0000${schema}`
    const hit = cache.get(key)
    if (hit !== undefined) return hit
    const pending = validateFile(root, relative, schema)
    cache.set(key, pending)
    return pending
  }

  for (const spec of specs) {
    required.push(spec.pattern)
    const present = await expand(spec.pattern)
    if (present.length === 0) {
      missing.push(spec.pattern)
      continue
    }
    for (const relative of present) {
      if (spec.schema !== undefined) {
        const result = await validate(relative, spec.schema)
        if (result === undefined || !result.ok) {
          schemas.push({ path: relative, ok: false, errors: result?.errors ?? ['文件不可读'] })
        } else {
          schemas.push({ path: relative, ok: true, errors: [] })
        }
      } else if (!(await readNonEmpty(root, relative, spec.minBytes ?? 16))) {
        schemas.push({ path: relative, ok: false, errors: ['合同文件为空或过短'] })
      }
      // `plan.md` is the version holder. The framing documents must name the
      // plan they were derived from; evidence and the manuscript name the plan
      // they were made under, which is provenance and not a deadline. Files
      // that cannot carry a version at all (a bib, a binary figure) are exempt.
      if (relative !== 'plan.md' && plan.version !== null && !STALE_EXEMPT.some((re) => re.test(relative))) {
        const based = await basedOnPlan(root, relative)
        if (isPlanDerived(relative)) {
          if (based === null || based < plan.version) {
            stale.push({ path: relative, basedOn: based, current: plan.version })
          }
        } else if (based !== null && based < plan.version) {
          behind.push({ path: relative, basedOn: based, current: plan.version })
        }
      }
    }
  }

  // Experiment slots: a prereg written under the current plan owes its results
  // and verdict. A prereg from an older version is evidence of what that plan
  // promised; a later plan does not make the experiment incomplete, so it does
  // not block this gate. The claim ledger is where old evidence is re-declared.
  const experiments = await listExperiments(root)
  const slotsNeeded = EXPERIMENT_SLOTS[stage]
  if (slotsNeeded > 0) {
    required.push('experiments/*/prereg.yaml (≥1)')
    if (experiments.length < slotsNeeded) missing.push('experiments/*/prereg.yaml')
    for (const id of experiments) {
      const prereg = await validate(`experiments/${id}/prereg.yaml`, 'prereg/v1')
      if (prereg !== undefined && !prereg.ok) {
        schemas.push({ path: `experiments/${id}/prereg.yaml`, ok: false, errors: prereg.errors })
      }
      const preregBased = await basedOnPlan(root, `experiments/${id}/prereg.yaml`)
      const owesEvidence = preregBased === null || plan.version === null || preregBased >= plan.version
      if (stage !== 'frame' && owesEvidence) {
        for (const [relative, schema] of [
          [`experiments/${id}/results.json`, 'results/v1'],
          [`experiments/${id}/verdict.md`, 'verdict/v1'],
        ] as const) {
          if (!(await exists(resolve(root, relative)))) {
            missing.push(relative)
          } else {
            const result = await validate(relative, schema)
            schemas.push({ path: relative, ok: result?.ok ?? false, errors: result?.errors ?? ['文件不可读'] })
          }
        }
      }
    }
  }

  // Ledgers are contract files: an absent rulings ledger is fine only while the
  // project has not been told anything yet, which the human can see immediately.
  if (rulings.parseErrors > 0) warnings.push(`裁决账有 ${String(rulings.parseErrors)} 条读不出来`)
  if (lessons.parseErrors > 0) warnings.push(`教训账有 ${String(lessons.parseErrors)} 条读不出来`)
  if (lessons.legacy) warnings.push('教训账还是旧否决账格式；跑 /ros-project rebuild 迁移成教训')
  for (const back of []) void back
  if (plan.version === null) warnings.push('plan.md 还没有 version；单方案与失效传播靠它，先补上')

  // Comparison coverage: the slots a stage must argue about with a real precedent.
  const coverage: ComparisonCoverage[] = COMPARISON_SLOTS[stage].map((at) => {
    const ids = comparisons.cards.filter((card) => card.at === at).map((card) => card.id)
    return { at, covered: ids.length > 0, ids }
  })
  for (const slot of coverage) {
    if (!slot.covered) warnings.push(`对照缺 ${slot.at}：这一格只有模型自己的判断，没有同类工作的原文依据`)
  }

  // Claims map may only cite claims that exist; a FAIL review blocks the exit.
  if (stage === 'present') {
    const map = await validate('paper/claims-map.yaml', 'claims-map/v1')
    const claims = await validate('claims/claims.yaml', 'claims/v1')
    if (map?.ok === true && claims?.ok === true) {
      const known = new Set((((claims.data?.claims as unknown[]) ?? []) as Record<string, unknown>[])
        .map((item) => (typeof item.id === 'string' ? item.id : '')))
      for (const row of (map.data?.claims as unknown[]) ?? []) {
        if (typeof row !== 'object' || row === null) continue
        const id = (row as Record<string, unknown>).claim
        if (typeof id === 'string' && !known.has(id)) {
          schemas.push({ path: 'paper/claims-map.yaml', ok: false, errors: [`claims-map 引用了不存在的主张：${id}`] })
        }
      }
    }
    for (const relative of await expand('reviews/*/review.md')) {
      const review = await validate(relative, 'review/v1')
      if (review?.ok === true && review.data?.verdict === 'FAIL') {
        schemas.push({ path: relative, ok: false, errors: ['评审为 FAIL：先修复列出的问题再离开成稿'] })
      }
    }
  }

  // Later-stage artifacts already on disk: informational, never a barrier. Only
  // the current stage is scanned, so a preview of another stage does not call
  // its own files stray.
  const currentStage = options?.currentStage ?? await readStage(root)
  const later = stage === currentStage ? await scanOutOfStage(root, stage) : []
  if (stage === currentStage && plan.version !== null) {
    for (const relative of later) {
      const based = await basedOnPlan(root, relative)
      if (based !== null && based < plan.version) {
        behind.push({ path: relative, basedOn: based, current: plan.version })
      }
    }
  }
  const behindReport = stage === currentStage ? behind : []

  if (structure.missing.length > 0) warnings.push(`固定结构缺少：${structure.missing.join('、')}`)
  if (lifecycle !== 'active') warnings.push('接管未完成：完成 other 完整性检查并转为 active')

  const audit = stage === currentStage
    ? options?.audit ?? await auditProject(root, {
      stage,
      plan,
      rulings,
      lessons,
      comparisons,
      ...(options?.ledgerMalformed === undefined ? {} : { ledgerMalformed: options.ledgerMalformed }),
    })
    : EMPTY_AUDIT
  if (stage === currentStage) {
    for (const issue of audit.warnings.slice(0, 5)) warnings.push(`核对：${issue.message}`)
    if (audit.warnings.length > 5) warnings.push(`核对：另有 ${String(audit.warnings.length - 5)} 条警告`)
  }

  const allSchemasOk = schemas.every((item) => item.ok)
  const artifactOk = missing.length === 0
  const comparisonsOk = coverage.every((slot) => slot.covered)
  // Freshness ends at the claim ledger. Framing documents and claims must name
  // the current plan at every stage; the manuscript is judged by its review and
  // comparison coverage, and evidence is never stale for naming the version it
  // was produced under.
  const staleBlocking = stage === currentStage ? stale : []

  // ── 尝试预算：同一段反复回退，问题多半不在这一段的产物上 ──────────────────
  // A stage that has been abandoned three times is not missing a file. The gate
  // says so, and stops counting keystrokes as progress. Only the human can lift
  // it, by writing a ruling that says "keep going".
  let stalls = 0
  if (stage === currentStage) {
    const events = await readEvents(root, 4000)
    stalls = events.events.filter((event) => {
      if (event.type !== 'stage.back') return false
      const data = event.data
      return data !== null && typeof data === 'object' && (data as Record<string, unknown>).from === stage
    }).length
  }
  const stallCleared = rulings.rulings.some((ruling) => ruling.dropped === undefined && ruling.clearsStall)
  const stalled = !stallCleared && stalls >= STALL_LIMIT
  if (stalled) warnings.push(`这一段已经被回退 ${String(stalls)} 次：问题多半不在产物上，先定方向；要继续得有一条 clears_stall 裁决`)

  return {
    stage,
    label: STAGE_LABELS[stage],
    skill: STAGE_SKILL[stage],
    pass: artifactOk
      && allSchemasOk
      && audit.errors.length === 0
      && structure.fixed
      && lifecycle === 'active'
      && staleBlocking.length === 0
      && comparisonsOk
      && !stalled
      && (stage === 'frame' ? plan.version !== null : true),
    artifactPass: artifactOk,
    missing,
    stale,
    later,
    behind: behindReport,
    audit,
    required,
    schemas,
    comparisons: coverage,
    rulings,
    lessons,
    plan,
    warnings,
    structure,
    lifecycle,
    stalled,
    stalls,
    ...(nextStage(stage) === undefined ? {} : { next: nextStage(stage) }),
  }
}

export interface StageAdvance {
  readonly from: Stage
  readonly to: Stage
  readonly direction: 'forward' | 'back'
  readonly warnings: string[]
  readonly gate?: StageGate
}

export class StageError extends Error {
  readonly status: number
  readonly gate?: StageGate
  constructor(message: string, status = 409, gate?: StageGate) {
    super(message)
    this.status = status
    this.gate = gate
  }
}

function describeGate(gate: StageGate): string {
  const parts: string[] = []
  if (gate.missing.length > 0) parts.push(`缺少 ${gate.missing.join('、')}`)
  const failedSchemas = gate.schemas.filter((item) => !item.ok).map((item) => `${item.path}: ${item.errors.join('; ')}`)
  if (failedSchemas.length > 0) parts.push(`schema 不通过 ${failedSchemas.join(' / ')}`)
  if (gate.stale.length > 0) {
    parts.push(`待按当前方案重签 ${gate.stale.map((item) => `${item.path}（基于 v${String(item.basedOn ?? '?')}，方案已到 v${String(item.current)}）`).join('、')}`)
  }
  if (!gate.structure.fixed) parts.push(`固定结构缺少 ${gate.structure.missing.join('、')}`)
  if (gate.lifecycle !== 'active') parts.push('接管尚未完成')
  if (gate.audit.errors.length > 0) parts.push(`核对错误 ${gate.audit.errors.map((item) => item.code).join('、')}`)
  if (gate.plan.version === null) parts.push('plan.md 缺 version')
  if (gate.stalled) parts.push(`这一段已回退 ${String(gate.stalls)} 次（stalled）：先定方向，或用一条 clears_stall 裁决放行`)
  return parts.join('；')
}

export interface PassInput {
  readonly project: string
  readonly to?: Stage
  /** Only a human may advance; enforced here and at the tool/UI boundary. */
  readonly actor: 'human'
  readonly skill?: string
}

/** Pass the current stage. The only writer of `stage` on the way forward. */
export async function passStage(root: string, input: PassInput): Promise<StageAdvance> {
  if (input.actor !== 'human') throw new StageError('通过阶段只能由人类按 /ros-pass', 403)
  const { stage: from, raw } = await projectYaml(root)
  if (raw === null) throw new StageError('project.yaml 缺失或不可解析，无法通过', 409)

  const to = input.to ?? nextStage(from)
  if (to === undefined) throw new StageError(`${STAGE_LABELS[from]} 已是最后一个阶段`, 400)
  if (!isStage(to)) throw new StageError(`未知阶段：${String(to)}`, 400)
  if (stageIndex(to) !== stageIndex(from) + 1) {
    throw new StageError(`一次只能通过一个阶段：${STAGE_LABELS[from]} → ${STAGE_LABELS[to]} 需要中间阶段先通过`, 400)
  }

  const gate = await checkStage(root, from)
  if (!gate.pass) throw new StageError(`${STAGE_LABELS[from]} 手续不全：${describeGate(gate)}`, 409, gate)

  const today = new Date().toISOString().slice(0, 10)
  const next = { ...raw, stage: to, updated: today }
  await writeProjectYaml(root, next)
  bumpRevision()
  await appendEvent(root, {
    type: 'stage.advance',
    actor: 'human',
    project: input.project,
    ...(input.skill === undefined ? {} : { skill: input.skill }),
    used: ['project.yaml'],
    generated: ['project.yaml'],
    data: { from, to, reason: null },
  })

  return { from, to, direction: 'forward', warnings: [], gate }
}

export interface BackInput {
  readonly project: string
  readonly reason: string
  readonly to?: Stage
  readonly actor: 'human'
}

export interface BackResult extends StageAdvance {
  /** The ruling the rollback reason was transcribed into. */
  readonly ruling?: { readonly id: string }
}

/**
 * Roll a stage back after it passed.
 *
 * This is the only backward action, and it moves the stage only. The plan is a
 * separate document with its own version: a revision bumps it at the moment of
 * writing (the write channel owns the number), so going back a stage is not a
 * plan change and does not invalidate anything by itself. The human's reason is
 * still transcribed verbatim into the ruling ledger, because a reason that only
 * lives in a chat log is lost.
 *
 * A rollback leaves the route's files where they are. Whether a route is dead is
 * decided when the plan is revised or when someone calls `research_retire`, not
 * by the act of moving backwards.
 */
export async function backStage(root: string, input: BackInput): Promise<BackResult> {
  if (input.actor !== 'human') throw new StageError('回退只能由人类按 /ros-back', 403)
  if (input.reason.trim() === '') throw new StageError('回退必须写明理由', 400)
  const { stage: from, raw } = await projectYaml(root)
  if (raw === null) throw new StageError('project.yaml 缺失或不可解析，无法回退', 409)

  const to = input.to ?? previousStage(from) ?? 'frame'
  if (stageIndex(to) >= stageIndex(from)) throw new StageError('回退只能往回走', 400)

  const reason = input.reason.trim()

  // 1. The human's words, verbatim. A rollback reason is a ruling: it constrains
  //    every later version of the plan, so it belongs with the other rulings.
  const ruling = await appendRuling(root, input.project, {
    quote: reason,
    rule: `按人的要求回到「${STAGE_LABELS[from]}」重做；后续方案要按这条理由处理，除非教训账里的 revive_if 成立`,
    checkKind: 'manual',
    checkRef: 'lesson',
    scope: 'route',
    source: 'back',
  })
  const today = new Date().toISOString().slice(0, 10)
  const next = { ...raw, stage: to, updated: today }
  await writeProjectYaml(root, next)
  bumpRevision()
  await appendEvent(root, {
    type: 'stage.back',
    actor: 'human',
    project: input.project,
    used: ['project.yaml'],
    generated: ['project.yaml', 'rulings/rulings.yaml'],
    data: { from, to, reason, ruling: ruling.id },
  })

  return {
    from,
    to,
    direction: 'back',
    warnings: [
      '方案版本没有变：回退只移动阶段。要改方案就在新阶段的命令里直接写 plan.md，版本由写入通道加一',
      `你的原话逐字记进裁决账 ${ruling.id}`,
    ],
    ruling,
  }
}

async function writeProjectYaml(root: string, record: Record<string, unknown>): Promise<void> {
  const file = resolve(root, 'project.yaml')
  const temporary = `${file}.tmp-${String(process.pid)}`
  const payload = dump(record, { lineWidth: 120 })
  try {
    await writeFile(temporary, payload, 'utf8')
    await rename(temporary, file)
  } catch {
    await writeFile(file, payload, 'utf8')
  }
}

export interface StageIntegrity {
  /** null when the ledger has no stage events yet (fresh or migrated project). */
  readonly tracked: boolean | null
  readonly lastAdvance?: string
  readonly current: Stage
  /** The seven-stage name still sitting in project.yaml, if any. */
  readonly legacy?: string
}

/**
 * Compare `project.yaml`'s stage against the last ledger advance. A mismatch
 * means someone edited the file directly; the UI shows it as a warning rather
 * than silently trusting the edit.
 */
export async function stageIntegrity(root: string, ledger?: LedgerRead): Promise<StageIntegrity> {
  const parsed = await projectYaml(root)
  const current = parsed.stage
  const events = ledger ?? await readEvents(root, 4000)
  const stageEvents = events.events.filter((event) => event.type === 'stage.advance' || event.type === 'stage.back')
  const base = parsed.legacy === undefined ? {} : { legacy: parsed.legacy }
  if (stageEvents.length === 0) return { tracked: null, current, ...base }
  const last = stageEvents.at(-1)
  const to = last?.data?.to
  const normalized = normalizeStage(to)
  return {
    tracked: normalized !== undefined ? normalized === current : false,
    ...(normalized === undefined ? {} : { lastAdvance: normalized }),
    current,
    ...base,
  }
}

export type NextActionKind = 'artifact' | 'advance' | 'review' | 'idle'

export interface NextAction {
  readonly kind: NextActionKind
  readonly label: string
  readonly detail: string
  readonly stage: Stage
  readonly skill: string
  readonly missing?: string[]
}

/** One primary next action for the workbench and the router skill. */
export function nextAction(stage: Stage, gate: StageGate): NextAction {
  const skill = STAGE_SKILL[stage]
  // A stalled stage outranks a missing file: another rewrite of the same kind is
  // what the stall is telling you not to do.
  if (gate.stalled) {
    return {
      kind: 'review',
      label: `这一段已回退 ${String(gate.stalls)} 次，先定方向`,
      detail: '把问题说给人类：换方向，或用 /ros-rule 记一条带 clears_stall 的裁决继续这一段。同一份产物再改一遍不解决这个。',
      stage,
      skill,
    }
  }
  const failedSchemas = gate.schemas.filter((item) => !item.ok)
  if (gate.missing.length > 0) {
    return {
      kind: 'artifact',
      label: `补齐${STAGE_LABELS[stage]}产物`,
      detail: `缺少：${gate.missing.join('、')}`,
      stage,
      skill,
      missing: gate.missing,
    }
  }
  if (failedSchemas.length > 0) {
    return {
      kind: 'artifact',
      label: '修正合同文件',
      detail: failedSchemas.map((item) => `${item.path}: ${item.errors.join('; ')}`).join(' / '),
      stage,
      skill,
      missing: failedSchemas.map((item) => item.path),
    }
  }
  if (gate.stale.length > 0) {
    return {
      kind: 'artifact',
      label: '按当前方案重签',
      detail: `这些文件基于旧版方案：${gate.stale.map((item) => `${item.path}（v${String(item.basedOn ?? '?')}）`).join('、')}；方案现在是 v${String(gate.plan.version ?? '?')}。内容没变就只改 based_on_plan；证据（experiments、evidence）保留原版本，不用重跑或清退。`,
      stage,
      skill,
      missing: gate.stale.map((item) => item.path),
    }
  }
  if (gate.audit.errors.length > 0) {
    return {
      kind: 'artifact',
      label: '修复核对错误',
      detail: gate.audit.errors.slice(0, 3).map((item) => `${item.code}: ${item.message}`).join(' / '),
      stage,
      skill,
      missing: [...new Set(gate.audit.errors.flatMap((item) => item.paths))],
    }
  }
  const uncovered = gate.comparisons.filter((slot) => !slot.covered)
  if (uncovered.length > 0) {
    return {
      kind: 'artifact',
      label: '补对照卡',
      detail: `这些环节还没有同类工作的原文依据：${uncovered.map((slot) => slot.at).join('、')}`,
      stage,
      skill,
    }
  }
  if (gate.pass && gate.next !== undefined) {
    return {
      kind: 'advance',
      label: `手续齐全（不判研究），可以按 /ros-pass 进入${STAGE_LABELS[gate.next]}`,
      detail: '手续齐全指本段材料齐、文件互相对得上，不代表结论成立。推进由人类按 /ros-pass 完成。',
      stage,
      skill,
    }
  }
  return { kind: 'idle', label: '当前没有阻塞项', detail: '', stage, skill }
}

export { expandPattern, schemaForPath }
