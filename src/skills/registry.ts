/**
 * Research OS skill runtime.
 *
 * Skills are files, not prompt blobs: `skills/<name>/manifest.yaml` declares
 * routing, references, outputs, decisions and prohibitions, `SKILL.md` is the
 * short body, `references/` holds detail loaded on demand, and `evals/` holds
 * the normal + forbidden cases. The manifest is validated at load time so a
 * broken skill fails loudly instead of silently changing behaviour.
 *
 * The registered catalog is fixed: five stage/cross skills, and nothing
 * else. Detailed procedures live in the shared `skills/references/` pool and
 * are read on demand, so a `delegates` entry names a reference document rather
 * than another skill. `test/skills-count.test.mjs` fails on any addition.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { load } from 'js-yaml'

export const MAX_HUMAN_SKILLS = 7
export const MAX_BODY_LINES = 120
/**
 * The exact registered catalog size; a test locks it.
 *
 * Seven human-invocable skills plus one maintenance skill. `ros-check` joined
 * in 2026-12-10 as a read-only prose check the human fires by hand: it has no
 * output, so it cannot be folded into a stage skill without arming a write.
 * `ros-rebuild` is not
 * typed by a human: `/ros-project rebuild|adopt` arms it, because reorganising a
 * whole project is a different authority class from producing one stage (see
 * docs/permission-model.md). It does not count against MAX_HUMAN_SKILLS.
 */
export const EXPECTED_SKILL_COUNT = 8
/** Shared on-demand procedure documents, outside any skill directory. */
export const REFERENCES_DIR = 'references'
/** A primary skill may point at this many reference documents. */
export const MAX_REFERENCES = 8

/**
 * There is no sub-skill tier: a detail procedure is a reference document, not
 * a skill. `sub` survives in the type only so a stale manifest fails with a
 * clear message instead of a parse error.
 */
export type SkillKind = 'router' | 'primary' | 'sub'
export type SkillStage = 'any' | 'frame' | 'prove' | 'present'

export interface SkillOutput {
  readonly path: string
  readonly schema?: string
}

export interface SkillDecisionSpec {
  readonly type: string
  readonly min_options?: number
  readonly approval?: 'human'
}

export interface SkillInvocation {
  readonly user: boolean
  readonly model: boolean
}

export interface SkillManifest {
  readonly name: string
  readonly version: string
  readonly kind: SkillKind
  readonly stage: SkillStage
  readonly description: string
  readonly whenToUse?: string
  readonly intents: string[]
  readonly requires: string[]
  readonly delegates: string[]
  readonly outputs: SkillOutput[]
  /** A skill that only reads and advises: it declares no outputs and may not write. */
  readonly readOnly: boolean
  readonly decisions: SkillDecisionSpec[]
  readonly forbid: string[]
  readonly next?: string
  readonly invocation: SkillInvocation
  /** Absolute directory holding SKILL.md and references/. */
  readonly dir: string
  /** Markdown body handed to the model. */
  readonly body: string
  readonly bodyLines: number
}

export interface SkillLoadError {
  readonly skill: string
  readonly reason: string
}

export interface SkillCatalog {
  readonly skills: Map<string, SkillManifest>
  readonly errors: SkillLoadError[]
  /** Validated human-visible skills, ordered router → stage → cross-stage. */
  readonly human: SkillManifest[]
}

const STAGE_ORDER: Record<string, number> = {
  any: 0, frame: 1, prove: 2, present: 3,
}

const KIND_ORDER: Record<SkillKind, number> = { router: 0, primary: 1, sub: 2 }

function packageSkillsDir(): string {
  const override = process.env.RESEARCH_OS_SKILLS_DIR
  if (override !== undefined && override.trim() !== '') return resolve(override)
  const here = dirname(fileURLToPath(import.meta.url))
  // The registry is bundled into lib/index.js in the shipped plugin and stays at
  // lib/types/skills/registry.js for `tsc` output and unit tests. Probe the
  // candidates relative to `import.meta.url` and take the first real catalog.
  const candidates = [
    resolve(here, '..', 'skills'),               // <pkg>/lib/index.js
    resolve(here, '..', '..', '..', 'skills'),   // <pkg>/lib/types/skills/
    resolve(here, '..', '..', 'skills'),         // <pkg>/lib/types/
    resolve(process.cwd(), 'skills'),
  ]
  // Probe with whatever the first catalog entry is: naming one skill directory
  // here would make deleting that skill silently empty the catalogue.
  const probe = 'ros-frame'
  for (const candidate of candidates) {
    if (existsSync(resolve(candidate, probe, 'manifest.yaml'))) return candidate
  }
  return candidates[0]!
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

function parseManifest(dir: string, name: string, raw: unknown, body: string): SkillManifest | string {
  if (!isRecord(raw)) return 'manifest 必须是映射'
  if (raw.name !== name) return `manifest.name (${String(raw.name)}) 必须与目录名一致`
  if (typeof raw.version !== 'string' || !/^\d+\.\d+\.\d+$/.test(raw.version)) return 'version 必须是 semver'
  const kind = raw.kind
  if (kind !== 'router' && kind !== 'primary' && kind !== 'sub') return 'kind 必须是 router|primary'
  if (kind === 'sub') return '没有子 skill 层级：把做法写进 skills/references/<name>.md，由父 skill 的 delegates 引用'
  if (typeof raw.description !== 'string' || raw.description.trim() === '') return 'description 缺失'
  const stage = typeof raw.stage === 'string' ? raw.stage : 'any'
  if (!(stage in STAGE_ORDER)) return `未知 stage: ${stage}`
  const invocationRaw = isRecord(raw.invocation) ? raw.invocation : {}
  const invocation: SkillInvocation = {
    user: invocationRaw.user === true,
    model: invocationRaw.model !== false,
  }
  const outputs: SkillOutput[] = Array.isArray(raw.outputs)
    ? raw.outputs.filter(isRecord).map((item) => ({
      path: typeof item.path === 'string' ? item.path : '',
      ...(typeof item.schema === 'string' ? { schema: item.schema } : {}),
    })).filter((item) => item.path !== '')
    : []
  const readOnly = raw.read_only === true
  const decisions: SkillDecisionSpec[] = Array.isArray(raw.decisions)
    ? raw.decisions.filter(isRecord).map((item) => ({
      type: typeof item.type === 'string' ? item.type : '',
      ...(typeof item.min_options === 'number' ? { min_options: item.min_options } : {}),
      approval: 'human' as const,
    })).filter((item) => item.type !== '')
    : []
  return {
    name,
    version: raw.version,
    kind,
    stage: stage as SkillStage,
    description: raw.description.trim(),
    ...(typeof raw.when_to_use === 'string' ? { whenToUse: raw.when_to_use } : {}),
    intents: asStringArray(raw.intents),
    requires: asStringArray(raw.requires),
    delegates: asStringArray(raw.delegates),
    outputs,
    readOnly,
    decisions,
    forbid: asStringArray(raw.forbid),
    ...(typeof raw.next === 'string' ? { next: raw.next } : {}),
    invocation,
    dir,
    body,
    bodyLines: body.split('\n').length,
  }
}

function loadOne(root: string, name: string, errors: SkillLoadError[]): SkillManifest | undefined {
  const dir = resolve(root, name)
  let text: string
  try {
    text = readFileSync(resolve(dir, 'manifest.yaml'), 'utf8')
  } catch {
    errors.push({ skill: name, reason: '缺少 manifest.yaml' })
    return undefined
  }
  let raw: unknown
  try {
    raw = load(text)
  } catch (error) {
    errors.push({ skill: name, reason: `manifest.yaml 不是合法 YAML：${error instanceof Error ? error.message : String(error)}` })
    return undefined
  }
  let body = ''
  try {
    body = readFileSync(resolve(dir, 'SKILL.md'), 'utf8')
  } catch {
    errors.push({ skill: name, reason: '缺少 SKILL.md' })
    return undefined
  }
  const parsed = parseManifest(dir, name, raw, body)
  if (typeof parsed === 'string') {
    errors.push({ skill: name, reason: parsed })
    return undefined
  }
  if (parsed.bodyLines > MAX_BODY_LINES) {
    errors.push({ skill: name, reason: `SKILL.md 超过 ${String(MAX_BODY_LINES)} 行（${String(parsed.bodyLines)}）` })
  }
  try {
    statSync(resolve(dir, 'evals', 'normal.yaml'))
    statSync(resolve(dir, 'evals', 'forbidden.yaml'))
  } catch {
    errors.push({ skill: name, reason: 'evals/ 必须包含 normal.yaml 与 forbidden.yaml' })
  }
  return parsed
}

function validateCatalog(skills: Map<string, SkillManifest>, errors: SkillLoadError[]): SkillManifest[] {
  const human = [...skills.values()]
    .filter((skill) => skill.invocation.user)
    .sort((left, right) => (KIND_ORDER[left.kind] - KIND_ORDER[right.kind])
      || (STAGE_ORDER[left.stage] - STAGE_ORDER[right.stage])
      || left.name.localeCompare(right.name))
  if (human.length > MAX_HUMAN_SKILLS) {
    errors.push({ skill: '(catalog)', reason: `人类可见 skill 超过 ${String(MAX_HUMAN_SKILLS)} 个（${String(human.length)}）` })
  }
  // The stage skills are the catalog: `/ros` routes by stage at the command
  // layer, so a router *skill* would be a second, unreachable copy of the rule.
  for (const stage of ['frame', 'prove', 'present'] as const) {
    if (![...skills.values()].some((skill) => skill.stage === stage)) {
      errors.push({ skill: '(catalog)', reason: `缺少 ${stage} 阶段技能` })
    }
  }
  for (const skill of skills.values()) {
    if (skill.delegates.length > MAX_REFERENCES) {
      errors.push({ skill: skill.name, reason: `delegates 最多 ${String(MAX_REFERENCES)} 个（当前 ${String(skill.delegates.length)}）` })
    }
    for (const delegate of skill.delegates) {
      if (!existsSync(resolve(skill.dir, '..', REFERENCES_DIR, `${delegate}.md`))) {
        errors.push({ skill: skill.name, reason: `delegates 指向不存在的参考文档: ${REFERENCES_DIR}/${delegate}.md` })
      }
    }
    if (skill.readOnly && skill.outputs.length > 0) {
      errors.push({ skill: skill.name, reason: 'read_only skill 不能声明 outputs：只读技能不写合同文件' })
    }
    if (!skill.readOnly && skill.outputs.length === 0) {
      errors.push({ skill: skill.name, reason: '人类可见 skill 必须声明 outputs（只读技能写 read_only: true）' })
    }
    if (skill.forbid.length === 0) errors.push({ skill: skill.name, reason: '必须声明 forbid' })
  }
  return human
}

/** Load and validate every skill under the package `skills/` directory. */
export function loadCatalog(root = packageSkillsDir()): SkillCatalog {
  const errors: SkillLoadError[] = []
  let names: string[]
  try {
    names = readdirSync(root, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && entry.name !== REFERENCES_DIR)
      .map((entry) => entry.name)
      .sort()
  } catch (error) {
    return {
      skills: new Map(),
      errors: [{ skill: '(catalog)', reason: `skills/ 不可读：${error instanceof Error ? error.message : String(error)}` }],
      human: [],
    }
  }
  const skills = new Map<string, SkillManifest>()
  for (const name of names) {
    const skill = loadOne(root, name, errors)
    if (skill !== undefined) skills.set(name, skill)
  }
  const human = validateCatalog(skills, errors)
  return { skills, errors, human }
}

/** One candidate a provider offers for a lookup; the registry passes it back to `get`. */
export interface SkillCandidateLike {
  readonly name: string
  readonly description: string
  readonly whenToUse?: string
  readonly invocation: { readonly modelInvocable: boolean; readonly userInvocable: boolean }
  readonly source: string
  readonly provider: string
  readonly rank: number
  readonly locator: unknown
  readonly metadata?: Readonly<Record<string, unknown>>
}

/** The subset of DSH's `SkillProvider` this package implements. */
export interface SkillProviderLike {
  readonly name: string
  list(options: { readonly cwd?: string | undefined }): Promise<readonly SkillCandidateLike[]>
  get(
    candidate: SkillCandidateLike,
    options: { readonly cwd?: string | undefined },
  ): Promise<(SkillCandidateLike & { readonly content: string }) | undefined>
}

/** The subset of `ctx.skills` the provider path needs. */
export interface SkillProviderRegistryLike {
  registerProvider(
    create: (control: { readonly signal: AbortSignal; readonly invalidate: () => void }) => SkillProviderLike,
  ): () => void
}

/**
 * Whether this folder is inside a research workspace.
 *
 * Walks up from the session's cwd: a session may be opened at the workspace root
 * or inside a project subdirectory, and both should see the skills. The marker is
 * the same `.research-os/registry.yaml` the gate and the prompt read.
 */
export function isResearchWorkspace(cwd: string | undefined, maxDepth = 8): boolean {
  if (cwd === undefined || cwd.trim() === '') return false
  let dir = resolve(cwd)
  for (let depth = 0; depth < maxDepth; depth += 1) {
    if (existsSync(join(dir, '.research-os', 'registry.yaml'))) return true
    const parent = dirname(dir)
    if (parent === dir) break
    dir = parent
  }
  return false
}

/**
 * Register the eight skills as a provider rather than as eight global entries.
 *
 * DSH calls `list()` with the caller's cwd on every catalog read and caches per
 * cwd, so a workspace that never registered a project gets an empty list: no
 * `ros-*` names in that session's catalogue at all. `/ros-project new` calls
 * `invalidate()` so the same session picks them up without a restart.
 */
export function registerSkillProvider(
  registry: SkillProviderRegistryLike,
  catalog: SkillCatalog,
): { invalidate: () => void; dispose: () => void; errors: SkillLoadError[] } {
  let invalidate = (): void => undefined
  const errors = [...catalog.errors]
  const skills = [...catalog.skills.values()]
  const dispose = registry.registerProvider((control) => {
    invalidate = control.invalidate
    const summary = (skill: SkillManifest): SkillCandidateLike => ({
      name: skill.name,
      description: skill.description,
      ...(skill.whenToUse === undefined ? {} : { whenToUse: skill.whenToUse }),
      invocation: { modelInvocable: skill.invocation.model, userInvocable: skill.invocation.user },
      source: 'bundled',
      provider: 'research-os',
      rank: 10,
      locator: skill.name,
      metadata: { version: skill.version, kind: skill.kind, stage: skill.stage },
    })
    return {
      name: 'research-os',
      async list(options) {
        return isResearchWorkspace(options.cwd) ? skills.map(summary) : []
      },
      async get(candidate) {
        const skill = catalog.skills.get(String(candidate.locator))
        if (skill === undefined) return undefined
        return {
          ...summary(skill),
          content: skill.body,
          metadata: {
            version: skill.version,
            kind: skill.kind,
            stage: skill.stage,
            delegates: skill.delegates,
            decisions: skill.decisions.map((item) => item.type),
            forbid: skill.forbid,
          },
        }
      },
    }
  })
  return { invalidate: () => { invalidate() }, dispose, errors }
}

/** Resolve one skill start, enforcing the delegation whitelist. */
export interface SkillStart {
  readonly skill: SkillManifest
  readonly parent?: SkillManifest
}

export class SkillError extends Error {
  readonly status: number
  constructor(message: string, status = 400) {
    super(message)
    this.status = status
  }
}

export function resolveSkillStart(catalog: SkillCatalog, name: string): SkillStart {
  const skill = catalog.skills.get(name)
  if (skill === undefined) {
    const isReference = existsSync(resolve(packageSkillsDir(), REFERENCES_DIR, `${name}.md`))
    throw new SkillError(isReference
      ? `${name} 现在是参考文档（${REFERENCES_DIR}/${name}.md），由父 skill 按需读取，不再是可启动的 skill。`
      : `未知 skill：${name}`)
  }
  return { skill }
}

/** Public summary for `GET /research-os/skills`. */
export function skillSummary(skill: SkillManifest): Record<string, unknown> {
  return {
    name: skill.name,
    version: skill.version,
    kind: skill.kind,
    stage: skill.stage,
    description: skill.description,
    whenToUse: skill.whenToUse ?? null,
    invocation: skill.invocation,
    delegates: skill.delegates,
    decisions: skill.decisions,
    outputs: skill.outputs,
    next: skill.next ?? null,
  }
}
