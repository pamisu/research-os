/**
 * Stage capability table.
 *
 * Every contract artifact belongs to the stage that produces it. Writing it
 * earlier is an out-of-stage side effect: the write tool refuses it and the
 * gate reports the file as out of stage. This module has no runtime dependency
 * on `stage.ts` (only a type import), so `stage.ts` can import the table without
 * a module cycle.
 */
import type { Stage } from './stage.js'
import { ArtifactError } from './write.js'

/** Same order as `STAGES` in stage.ts; a unit test keeps the two in sync. */
export const STAGE_ORDER: readonly Stage[] = ['frame', 'prove', 'present']

export function stageOrder(stage: Stage): number {
  return STAGE_ORDER.indexOf(stage)
}

export interface ArtifactOwner {
  /** Project-relative glob; at most one `*` segment (experiment id / card id). */
  readonly pattern: string
  /** Earliest stage allowed to produce it. */
  readonly stage: Stage
}

/** File-level artifacts. Kept single-star so `expandPattern` can scan them. */
/**
 * Skills that read and advise, and write nothing.
 *
 * `/ros-next` exists so the model can look at the real project state and say
 * what to do next; a recommendation that quietly edits a file would make the
 * one command people trust for "what is the state" a writer. The mutating tools
 * refuse a turn armed by a read-only skill, so the rule is enforced by the
 * kernel rather than by the skill body.
 */
export const READ_ONLY_SKILLS: ReadonlySet<string> = new Set(['ros-next', 'ros-check', 'ros-session','ros-add-rule'])

export function isReadOnlySkill(name: string): boolean {
  return READ_ONLY_SKILLS.has(name)
}

export const ARTIFACT_OWNERS: readonly ArtifactOwner[] = [
  // ── frame: one plan, its evidence, and the two ledgers ──
  { pattern: 'plan.md', stage: 'frame' },
  // Session memory: written in any stage, so it belongs to the earliest one.
  { pattern: 'handoff.md', stage: 'frame' },
  { pattern: 'literature/survey.md', stage: 'frame' },
  { pattern: 'literature/search-log.yaml', stage: 'frame' },
  { pattern: 'literature/novelty.md', stage: 'frame' },
  // Full-text extracts: a comparison card's quote can only be checked against a
  // local copy, and without this row no authority could write one, so every
  // quote stayed "unverified" forever.
  { pattern: 'literature/text/*.txt', stage: 'frame' },
  { pattern: 'claims/claims.yaml', stage: 'frame' },
  { pattern: 'comparisons/*.yaml', stage: 'frame' },
  { pattern: 'rulings/rulings.yaml', stage: 'frame' },
  { pattern: 'lessons/lessons.yaml', stage: 'frame' },
  // ── prove: the evidence ──
  { pattern: 'experiments/*/prereg.yaml', stage: 'prove' },
  { pattern: 'experiments/*/config.yaml', stage: 'prove' },
  { pattern: 'experiments/*/run.py', stage: 'prove' },
  { pattern: 'experiments/*/run.yaml', stage: 'prove' },
  { pattern: 'experiments/*/results.json', stage: 'prove' },
  { pattern: 'experiments/*/verdict.md', stage: 'prove' },
  { pattern: 'evidence/frozen.yaml', stage: 'prove' },
  // ── present: the deliverable ──
  // A review round is also useful while the plan is being made: `ros-review`
  // declares `stage: any`, so owning review.md alone at present denied the skill
  // its only output in two of three stages (invariant S1 in docs/permission-model.md).
  { pattern: 'reviews/*/review.md', stage: 'frame' },
  // The atomic-issue table a review round is parsed into. It sits next to the
  // review that produced it; without an owner row the write tool refused it.
  { pattern: 'reviews/*/comments.md', stage: 'present' },
  { pattern: 'reviews/*/responses.yaml', stage: 'present' },
  { pattern: 'paper/main.tex', stage: 'present' },
  // 投稿约束：present 段的简报要求交它，审计也读它，但表里一直没有这一行，
  // 于是写工具按「不是可写的合同文件」拒掉。要求、归属、写通道三张表必须同时有。
  { pattern: 'paper/venue.yaml', stage: 'present' },
  { pattern: 'paper/claims-map.yaml', stage: 'present' },
  { pattern: 'paper/references.bib', stage: 'present' },
]

/**
 * Figure directories: a non-empty directory is an artifact of its stage.
 *
 * Figures belong to the deliverable, so they have one home and one stage. A plot
 * made during 实证 would be redone once the venue, the column width and the
 * caption are known; keeping a second figure surface there only made 实证 able to
 * produce deliverable-shaped files early. 实证 stops at the raw numbers: the
 * data it writes is what a figure is drawn from later (see `ros-figure`).
 */
export const FIGURE_DIRS: readonly ArtifactOwner[] = [
  { pattern: 'paper/figures', stage: 'present' },
]

const ID_SEGMENT = '[a-z0-9][a-z0-9-]{0,63}'

function escapeLiteral(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Turn one artifact glob into an anchored regular expression. */
export function patternRegExp(pattern: string): RegExp {
  const body = pattern
    .split('/')
    .map((segment) => {
      // A whole `*` segment is an id: it must not swallow `figures` or `..`.
      if (segment === '*') return ID_SEGMENT
      // A star inside a segment is a filename wildcard (`comparisons/*.yaml`).
      if (segment.includes('*')) return segment.split('*').map(escapeLiteral).join('[^/]*')
      return escapeLiteral(segment)
    })
    .join('/')
  return new RegExp(`^${body}$`)
}

/** Figure files: `paper/figures/x.png`. Only the deliverable carries figures. */
const FIGURE_RULES: readonly { re: RegExp; stage: Stage }[] = [
  { re: /^paper\/figures\/[A-Za-z0-9._-]+\.(png|svg|pdf|csv|md|json)$/, stage: 'present' },
]

const FILE_RULES: readonly { re: RegExp; stage: Stage }[] = [
  ...ARTIFACT_OWNERS.map((owner) => ({ re: patternRegExp(owner.pattern), stage: owner.stage })),
  ...FIGURE_RULES,
]

export interface WriteCapability {
  readonly ok: boolean
  readonly owner?: Stage
  readonly reason?: string
}

/** `other/` is the escape hatch the framework owns and is always writable. */
export function isFreePath(path: string): boolean {
  return path === 'other/index.yaml' || path.startsWith('other/assets/')
}

/** The stage that first produces `path`, or undefined for a non-contract path. */
export function ownerStage(path: string): Stage | undefined {
  return FILE_RULES.find((rule) => rule.re.test(path))?.stage
}

/** Whether `stage` may write `path`; later stages may still write earlier artifacts. */
export function canWrite(stage: Stage, path: string): WriteCapability {
  if (isFreePath(path)) return { ok: true }
  const owner = ownerStage(path)
  if (owner === undefined) {
    return { ok: false, reason: `不是可写的合同文件：${path}` }
  }
  if (stageOrder(stage) >= stageOrder(owner)) return { ok: true, owner }
  return {
    ok: false,
    owner,
    reason: `当前是${stage}阶段，${path} 属于 ${owner} 阶段的产物；先做眼前这一段，或让人按 /ros-pass 进入下一段`,
  }
}

/** Throwing form used by the write tool; 403 marks an authorization failure. */
export function assertCanWrite(stage: Stage, path: string): void {
  const capability = canWrite(stage, path)
  if (!capability.ok) throw new ArtifactError(capability.reason ?? `不允许写入 ${path}`, 403)
}

/**
 * What a permit may do, independent of the stage.
 *
 * `stage` is the ordinary class: one turn writes what its own stage produces.
 * `maintain` is the class `/ros-project adopt|rebuild` arms. Its job is to put a
 * whole project back into the current contract, and a whole project holds files
 * of all three stages, so no stage class can express it. Borrowing a stage skill
 * for that job was the defect: the rebuild turn could not touch two thirds of
 * the tree it was asked to reorganise.
 */
export type Authority = 'stage' | 'maintain'

/** Whether `authority` may write `path` while the project sits at `stage`. */
export function canWriteWith(authority: Authority, stage: Stage, path: string): WriteCapability {
  if (isFreePath(path)) return { ok: true }
  const owner = ownerStage(path)
  if (owner === undefined) return { ok: false, reason: `不是可写的合同文件：${path}` }
  if (authority === 'maintain') return { ok: true, owner }
  return canWrite(stage, path)
}

/**
 * Whether this write reaches past the current stage.
 *
 * Maintenance may write a later stage's artifact, but only when the content is
 * carried over from something that already exists. The caller enforces that by
 * demanding a `rebuilt_from` source; this helper says when to demand it.
 */
export function crossesStage(authority: Authority, stage: Stage, path: string): boolean {
  if (authority !== 'maintain') return false
  const owner = ownerStage(path)
  return owner !== undefined && stageOrder(owner) > stageOrder(stage)
}

/** Throwing form of {@link canWriteWith}. */
export function assertCanWriteWith(authority: Authority, stage: Stage, path: string): void {
  const capability = canWriteWith(authority, stage, path)
  if (!capability.ok) throw new ArtifactError(capability.reason ?? `不允许写入 ${path}`, 403)
}
