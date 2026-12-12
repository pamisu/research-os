/**
 * Retiring a route: distil it, then delete it.
 *
 * The earlier design kept the debris of an abandoned route and labelled it
 * `archived_at`. Two things went wrong. The next session read the debris as
 * current, because a label is not a filter; and the project grew a second,
 * unreadable layer of files that had to be skimmed past on every turn. A
 * research project is not a filing cabinet: what has to survive is the reason a
 * route died, not the route.
 *
 * So deletion is a kernel operation, not a shell command. `rm` on a contract
 * file is refused by the write gate on purpose: removing evidence is exactly
 * the action that must leave a record. This module performs the removal only
 * after a complete lesson exists — route, why, cite, revive_if, salvaged — and
 * it refuses when a salvage target has not been written yet, because
 * "I meant to keep that bit" is how useful fragments get lost.
 *
 * Order matters and is enforced: write the note, then retire. The audit repeats
 * the same checks afterwards (`lesson.*`), so a hand-edited ledger cannot pass
 * where the tool would have refused.
 */
import { lstat, readFile, rm, unlink, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { dump, load } from 'js-yaml'
import type { Lesson, Salvage } from './records.js'
import { appendLesson, readLessons, readPlanState } from './records.js'
import { basedOnPlan } from './stage.js'
import { appendEvent, readEvents } from './ledger.js'
import { bumpRevision } from './state-cache.js'
import { isControlled, kernelOwnedPattern } from './surface.js'

export interface RetireLessonInput {
  /** The route that is being abandoned, in one line. */
  readonly route: string
  /** Why it died: the number or the observation that killed it. */
  readonly why: string
  /** The ruling, comparison card, experiment id or file the reason rests on. */
  readonly cite: string
  /** What would make it worth trying again. */
  readonly reviveIf: string
  /**
   * 2 to 4 phrases a later plan must not contain, because they are the route
   * being retired. Generated from `route` when the caller does not pass them:
   * the point is that the next plan is checked against the words of this one.
   */
  readonly avoid?: readonly string[]
  /** Still-useful fragments, already written into ordinary documents. */
  readonly salvaged: readonly Salvage[]
}

export interface RetireInput {
  readonly project: string
  readonly lesson: RetireLessonInput
  /** Contract artifacts of the retired route. Directories retire recursively. */
  readonly files: readonly string[]
  readonly skill?: string
}

export interface RetireResult {
  readonly lesson: Lesson
  readonly deleted: string[]
  readonly failed: { readonly path: string; readonly reason: string }[]
  /** Frozen numbers whose provenance was kept because their run was deleted. */
  readonly frozenKept: string[]
  readonly warnings: string[]
}


/** The smallest plan version a rollback retired that no lesson accounts for yet. */
async function unclaimedRetiredVersion(root: string, current: number | null): Promise<number | null> {
  if (current === null) return null
  const events = await readEvents(root, 4000)
  const claimed = new Set(
    (await readLessons(root)).lessons
      .map((lesson) => lesson.retiredPlan)
      .filter((version): version is number => version !== null),
  )
  const retired: number[] = []
  for (const event of events.events) {
    if (event.type !== 'stage.back') continue
    const data = event.data as Record<string, unknown> | undefined
    const bumped = typeof data?.planVersion === 'number' ? data.planVersion : null
    if (bumped === null) continue
    // `/ros-back` bumps v(n-1) to v(n): the route it retired is v(n-1).
    retired.push(bumped - 1)
  }
  const open = retired.filter((version) => version >= 1 && version < current && !claimed.has(version)).sort((a, b) => a - b)
  return open[0] ?? null
}

export class RetireError extends Error {
  readonly status: number
  constructor(message: string, status = 400) {
    super(message)
    this.status = status
  }
}

/** Paths a retired route may never take with it. */
const KEEP = new Set([
  'project.yaml',
  'plan.md',
  'rulings/rulings.yaml',
  'lessons/lessons.yaml',
  'comparisons/_targets.yaml',
])

/** Top-level contract directories: retiring one retires the whole surface. */
const NO_WHOLE_DIR = new Set([
  'claims', 'literature', 'comparisons', 'rulings', 'lessons', 'evidence',
  'experiments', 'reviews', 'paper', 'ledger', 'other', 'decisions',
])

const NOTE_PATH = /\.(md|tex|txt)$/

function normalizeFile(raw: string): string {
  const value = raw.trim().replace(/\\/g, '/').replace(/^\.\/+/, '').replace(/\/+$/, '')
  if (value === '' || value.includes('\0') || value.startsWith('/') || value.split('/').includes('..')) {
    throw new RetireError(`不是项目内相对路径：${raw}`, 400)
  }
  return value
}

function checkLesson(lesson: RetireLessonInput): void {
  if (lesson.route.trim().length < 4) throw new RetireError('lesson.route 太短：一句话写清被放弃的是哪条路线', 400)
  if (lesson.why.trim().length < 6) throw new RetireError('lesson.why 太短：写死因，带上杀死它的那个数或那次观察', 400)
  if (lesson.cite.trim() === '') throw new RetireError('lesson.cite 不能为空：指不到任何证据的死因是记忆，不是理由', 400)
  if (lesson.reviveIf.trim().length < 4) throw new RetireError('lesson.revive_if 太短：写不出复活条件，说明这个否决只是偏好', 400)
  for (const item of lesson.salvaged) {
    if (!NOTE_PATH.test(item.to)) {
      throw new RetireError(`salvaged.to 必须是普通文档（.md/.tex/.txt）：${item.to}；实验产物不进垃圾桶，直接删`, 400)
    }
    if (item.what.trim().length < 4) throw new RetireError(`salvaged（${item.to}）的 what 太短：写清留下了什么`, 400)
  }
}

/**
 * Split a route line into 2 to 4 short phrases a plan can be searched for.
 *
 * Exported because the migration of an old rejection ledger writes the same
 * field: a lesson that arrives without `avoid` would make the audit report
 * `lesson.avoid.missing` for a project the human never touched.
 */
export function avoidFromRoute(route: string, given: readonly string[] = []): string[] {
  const routeText = route
  const kept = given.map((item) => item.trim()).filter((item) => item.length >= 2)
  if (kept.length >= 2) return kept.slice(0, 4)
  const parts = routeText
    .split(/[，,。；;：:\/|、·（）()「」“”"'']/)
    .map((item) => item.trim())
    .filter((item) => item.length >= 4)
  const fallback = [...kept, ...parts]
  const unique: string[] = []
  for (const phrase of fallback) {
    if (unique.some((seen) => seen.includes(phrase) || phrase.includes(seen))) continue
    unique.push(phrase)
    if (unique.length === 4) break
  }
  if (unique.length >= 2) return unique
  const head = routeText.trim().slice(0, 12)
  return head.length >= 4 ? [head, routeText.trim().slice(0, 6)].filter((item, index, all) => item.length >= 4 && all.indexOf(item) === index) : []
}

function avoidPhrases(lesson: RetireLessonInput): string[] {
  return avoidFromRoute(lesson.route, lesson.avoid ?? [])
}

const FROZEN_PATH = 'evidence/frozen.yaml'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function normalizeRef(value: string): string {
  return value.trim().replace(/\\/g, '/').replace(/^\.\/+/, '')
}

/** A frozen row belongs to a deleted target when its source or run is that path or under it. */
function pointsAt(ref: string, targets: readonly string[]): boolean {
  const value = normalizeRef(ref)
  if (value === '') return false
  return targets.some((target) => value === target || value.startsWith(`${target}/`))
}

interface FrozenKeep {
  readonly doc: Record<string, unknown>
  readonly numbers: unknown[]
  readonly targets: readonly string[]
  readonly kept: string[]
}

/**
 * Plan which frozen numbers survive a retirement, before anything is deleted.
 *
 * Deleting a route's files without its numbers turns a checkable negative result
 * into a story: "we tried that, escape came back at 61%" stops being sourceable
 * the moment the run that measured it is gone. So the row stays and is tagged
 * `retired_by`; what the audit then refuses is citing it as support. Parsing
 * happens here, before the lesson is written and before the first deletion: a
 * broken table has to stop the retirement, not be discovered halfway through it.
 */
async function planFrozenKeep(root: string, targets: readonly string[]): Promise<FrozenKeep | null> {
  if (targets.length === 0) return null
  const raw = await readFile(resolve(root, FROZEN_PATH), 'utf8').catch(() => null)
  if (raw === null) return null
  let parsed: unknown
  try {
    parsed = load(raw)
  } catch (error) {
    throw new RetireError(
      `${FROZEN_PATH} 读不出来（${error instanceof Error ? error.message : String(error)}）：先修好冻结表再清退，否则删掉的产物会让这些数字失去出处`,
      409,
    )
  }
  if (!isRecord(parsed)) throw new RetireError(`${FROZEN_PATH} 不是映射：先修好冻结表再清退`, 409)
  const numbers = Array.isArray(parsed.numbers) ? parsed.numbers : []
  const kept: string[] = []
  for (const row of numbers) {
    if (!isRecord(row)) continue
    if (!pointsAt(text(row.source), targets) && !pointsAt(text(row.run), targets)) continue
    const name = text(row.name)
    kept.push(name === '' ? '(未命名)' : name)
  }
  return { doc: parsed, numbers, targets, kept }
}

/** Tag the rows planned above. Called after the lesson exists, so it can name it. */
async function keepFrozenNumbers(root: string, plan: FrozenKeep | null, lessonId: string): Promise<void> {
  if (plan === null || plan.kept.length === 0) return
  const at = new Date().toISOString().slice(0, 10)
  const numbers = plan.numbers.map((row) => {
    if (!isRecord(row)) return row
    if (!pointsAt(text(row.source), plan.targets) && !pointsAt(text(row.run), plan.targets)) return row
    const previous = text(row.retired_by)
    return {
      ...row,
      retired_by: previous === '' ? lessonId : previous,
      retired_at: text(row.retired_at) === '' ? at : text(row.retired_at),
    }
  })
  await writeFile(resolve(root, FROZEN_PATH), dump({ ...plan.doc, numbers }, { lineWidth: 120 }), 'utf8')
}

/**
 * Claims whose evidence points into the deleted set.
 *
 * Not a repair, a warning: the audit already refuses a claim citing a path that
 * is gone (`claim.evidence.unresolved`). Saying it at retirement time is
 * cheaper than letting the next gate run be the place it is discovered.
 */
async function claimsCiting(root: string, targets: readonly string[]): Promise<string[]> {
  if (targets.length === 0) return []
  const raw = await readFile(resolve(root, 'claims/claims.yaml'), 'utf8').catch(() => null)
  if (raw === null) return []
  let parsed: unknown
  try {
    parsed = load(raw)
  } catch {
    return []
  }
  if (!isRecord(parsed) || !Array.isArray(parsed.claims)) return []
  const ids: string[] = []
  for (const claim of parsed.claims) {
    if (!isRecord(claim)) continue
    const id = text(claim.id)
    if (id === '' || !Array.isArray(claim.evidence)) continue
    if (claim.evidence.some((item) => isRecord(item) && pointsAt(text(item.ref), targets))) ids.push(id)
  }
  return ids
}

/**
 * Retire one route: record the lesson, then remove its artifacts.
 *
 * Every refusal here is a case where deleting would lose something the project
 * cannot reconstruct: an unrecorded reason, an unwritten salvage note, a file
 * that still belongs to the current plan.
 */
export async function retireRoute(root: string, input: RetireInput): Promise<RetireResult> {
  checkLesson(input.lesson)
  const warnings: string[] = []

  // 1. Salvage targets must already exist. "I will write it later" is how the
  //    useful half of a dead route disappears with the useless half.
  for (const item of input.lesson.salvaged) {
    const exists = await lstat(resolve(root, item.to)).then(() => true).catch(() => false)
    if (!exists) {
      throw new RetireError(
        `先把碎片写进 ${item.to}，再来清退：文件不存在，说明「还有用的部分」还没落地`,
        409,
      )
    }
  }

  const plan = await readPlanState(root)
  // `retired_plan` is a fact, not a guess: it is the version a rollback actually
  // bumped away from. A route that dies without a rollback (never passed, or
  // dropped during framing) gets `null`, because claiming a version would make
  // the coverage check below read as satisfied when nothing was retired.
  const retiredPlan = await unclaimedRetiredVersion(root, plan.version)

  // 2. Resolve the targets before touching anything: a bad path in the middle of
  //    a delete loop leaves the project half-retired.
  const targets: string[] = []
  for (const raw of input.files) {
    const relative = normalizeFile(raw)
    if (KEEP.has(relative)) throw new RetireError(`${relative} 不能清退：它是现役合同文件`, 409)
    const owned = kernelOwnedPattern(relative)
    if (owned !== undefined) throw new RetireError(`${owned} 由内核管理，不能清退`, 409)
    if (!isControlled(relative)) {
      throw new RetireError(`${relative} 不在受控面：普通文件直接删，research_retire 只处理合同产物`, 400)
    }
    if (NO_WHOLE_DIR.has(relative)) {
      throw new RetireError(`不能整目录清退 ${relative}/：列出这一次要扔的具体产物`, 400)
    }
    const info = await lstat(resolve(root, relative)).catch(() => null)
    if (info === null) {
      warnings.push(`${relative} 已经不存在，跳过`)
      continue
    }
    if (info.isSymbolicLink()) throw new RetireError(`${relative} 是符号链接，拒绝删除`, 409)
    if (info.isDirectory()) {
      // A retired experiment goes whole: its code and data are as dead as its
      // verdict, and keeping half a run is how the next session re-runs it.
      warnings.push(`${relative}/ 整目录删除（含代码与数据）`)
    } else {
      const basedOn = await basedOnPlan(root, relative)
      if (basedOn !== null && plan.version !== null && basedOn >= plan.version) {
        throw new RetireError(
          `${relative} 声明基于当前方案 v${String(basedOn)}：它还是现役证据，不是废弃路线的产物`,
          409,
        )
      }
    }
    targets.push(relative)
  }

  // The frozen table is read before anything is written: a table that cannot be
  // parsed must stop the retirement while all its files are still in place.
  const frozen = await planFrozenKeep(root, targets)
  const orphanClaims = await claimsCiting(root, targets)

  // 3. The lesson first, the files second: a crash between the two leaves a
  //    lesson with nothing deleted (harmless), never files deleted with no
  //    reason (unrecoverable).
  const lesson = await appendLesson(root, input.project, {
    route: input.lesson.route.trim(),
    why: input.lesson.why.trim(),
    cite: input.lesson.cite.trim(),
    reviveIf: input.lesson.reviveIf.trim(),
    retiredPlan,
    avoid: avoidPhrases(input.lesson),
    salvaged: input.lesson.salvaged,
  })
  // A number outlives the run that produced it, tagged with the lesson that
  // retired the route: the negative result stays quotable, the support does not.
  await keepFrozenNumbers(root, frozen, lesson.id)
  const frozenKept = frozen?.kept ?? []
  if (orphanClaims.length > 0) {
    warnings.push(`这些主张的证据指向被删的产物：${orphanClaims.join('、')}；清退后 claim.evidence.unresolved 会报错，把它们改成 invalidated 或删掉那条证据`)
  }
  const deleted: string[] = []
  const failed: { path: string; reason: string }[] = []
  for (const relative of targets) {
    try {
      const absolute = resolve(root, relative)
      const info = await lstat(absolute)
      if (info.isDirectory()) await rm(absolute, { recursive: true, force: true })
      else await unlink(absolute)
      deleted.push(relative)
    } catch (error) {
      failed.push({ path: relative, reason: error instanceof Error ? error.message : String(error) })
    }
  }
  if (failed.length > 0) {
    warnings.push(`有 ${String(failed.length)} 个产物没删掉：${failed.map((item) => item.path).join('、')}；重跑一次 research_retire`)
  }

  // 4. An empty retirement is legitimate (a route can die before it produced
  //    anything) but worth saying out loud: it is also what a no-op looks like.
  if (deleted.length === 0 && failed.length === 0 && input.files.length === 0) {
    warnings.push('这次只记了教训，没有删任何产物：如果旧产物还在，用 files 列出它们')
  }

  const ledger = await readLessons(root)
  if (ledger.lessons.length > 20) {
    warnings.push(`教训账已有 ${String(ledger.lessons.length)} 条：合并同类，删掉被更晚教训覆盖的；超过 25 条审计会报错`)
  }

  bumpRevision()
  await appendEvent(root, {
    type: 'lesson.retire',
    actor: 'ai',
    project: input.project,
    ...(input.skill === undefined ? {} : { skill: input.skill }),
    used: input.lesson.salvaged.map((item) => item.to),
    generated: ['lessons/lessons.yaml'],
    data: { lesson: lesson.id, retiredPlan, deleted, frozen: frozenKept },
  }).catch(() => undefined)

  return { lesson, deleted, failed, frozenKept, warnings }
}
