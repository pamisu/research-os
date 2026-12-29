/**
 * Workbench state: the read-only projection handed to the UI and the tools.
 *
 * V3 delegates all judgement to the kernel (`kernel/stage.ts`): this module only
 * assembles artifacts, gates, the three ledgers, experiments, and the ledger
 * tail. It never writes.
 *
 * The three ledgers replaced decision cards: `plan.md` is the one living plan,
 * `rulings/` is what the human said, `lessons/` is what a dead route cost. A
 * killed route is distilled and its files deleted, never archived: `lessons/`
 * holds five fields per route, not its debris. None of the three is an
 * approval — approvals are `/ros-pass` and `/ros-back`, which no projection
 * here can perform.
 */
import { readFile, readdir, stat } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { load } from 'js-yaml'
import type { ProjectEntry } from './registry.js'
import { normalizeProjectRoot } from './registry.js'
import type { OtherState, StructureReport } from './adoption.js'
import { readOther, structureReport } from './adoption.js'
import type { NextAction, Stage, StageGate, StageIntegrity } from './kernel/stage.js'
import {
  STAGES,
  STAGE_LABELS,
  checkStage,
  expandPattern,
  isStage,
  listExperiments,
  nextAction,
  readStage,
  stageIntegrity,
} from './kernel/stage.js'
import type { AuditReport } from './kernel/audit.js'
import { auditProject, collectLiterature } from './kernel/audit.js'
import type { LiteratureSummary } from './kernel/audit.js'
import type { RunSummary } from './kernel/run.js'
import { verifyRun } from './kernel/run.js'
import type { LedgerRead } from './kernel/ledger.js'
import { readEvents } from './kernel/ledger.js'
import type { Digest } from './kernel/digest.js'
import { readDigest } from './kernel/digest.js'
import { isActiveRuling, readComparisons, readLessons, readPlanState, readRulings } from './kernel/records.js'
import { splitFrontmatter, validateFile, validateText } from './kernel/schemas.js'

export { STAGES, STAGE_LABELS, isStage, expandPattern }
export type { Stage, StageGate }

/** Backwards-compatible names: V2 called the gate report `GateReport`. */
export type GateReport = StageGate
export type StageReport = StageGate

export interface ArtifactReport {
  readonly path: string
  readonly exists: boolean
}

export interface ArtifactFile {
  readonly path: string
  readonly pattern: string
  readonly size?: number
  readonly mtime?: number
}

export interface AdoptionSummary {
  readonly pass: boolean | null
  readonly unmapped: number | null
  readonly pending: number
  readonly invalid: number
  readonly errors: string[]
}

export interface ExperimentVerdict {
  readonly verdict: string
  readonly attribution: string[]
  readonly next: string
}

export interface ExperimentSummary {
  readonly id: string
  readonly prereg: boolean
  readonly preregStatus?: string
  readonly results: boolean
  readonly verdict?: ExperimentVerdict
  readonly negative: boolean
  readonly metrics: Record<string, number>
  /** Per-fold values from results.json, when the run recorded them. */
  readonly perFold: number[]
  /** 一折是什么，来自 results.json 的 fold_split；空表示还没写。 */
  readonly foldSplit: string
  /** Every denominator the run counted, including refusals. */
  readonly denominators: Record<string, number>
  readonly command?: string
  readonly wallSeconds?: number
  readonly seed?: string | number
  readonly cost?: Record<string, number>
  readonly run: RunSummary
}

/** 方案版本与失效：`stale` 是"立题文档或主张还等着按当前方案重签"的那一位。 */
export interface PlanSummary {
  readonly version: number | null
  readonly asOf: string | null
  readonly stale: boolean
}

/** One row of the rulings ledger, as the workbench lists it. */
export interface RulingSummary {
  readonly id: string
  readonly rule: string
  /** 这条规则防的是哪次事故；空表示还没人补（`ruling.accident.missing` 会提醒）。 */
  readonly accident: string
}

export interface RulingsSummary {
  readonly count: number
  /** First five: the sidebar is a reminder, not the ledger. */
  readonly items: RulingSummary[]
}

/**
 * One retired route, as the workbench lists it.
 *
 * `salvaged` carries the paths so the sidebar can answer the only question a
 * lesson raises: "where did the useful part go". The files themselves are gone;
 * there is deliberately no `files` field for them.
 */
export interface LessonSummary {
  readonly id: string
  readonly route: string
  readonly why: string
  readonly reviveIf: string
  readonly salvaged: readonly string[]
}

export interface LessonsSummary {
  readonly count: number
  readonly items: LessonSummary[]
  readonly legacy: boolean
}

/** One comparison card, flattened for the coverage strip. */
export interface ComparisonSummary {
  readonly id: string
  readonly at: string
  readonly verdict: string
  /** `based_on_plan` lags the current plan version. */
  readonly stale: boolean
}

export interface ProjectState {
  readonly project: Record<string, unknown> | null
  readonly root: string
  readonly title: string
  readonly lifecycle: 'adopting' | 'active'
  readonly structure: StructureReport
  readonly other: OtherState
  readonly adoption: AdoptionSummary
  readonly stages: readonly Stage[]
  readonly stage: Stage
  readonly gate: StageGate
  readonly stageReports: StageGate[]
  readonly artifacts: ArtifactReport[]
  readonly files: ArtifactFile[]
  readonly routes: unknown
  readonly claims: unknown
  readonly claimsErrors: string[]
  readonly plan: PlanSummary
  readonly rulings: RulingsSummary
  readonly lessons: LessonsSummary
  readonly comparisons: ComparisonSummary[]
  readonly experiments: ExperimentSummary[]
  readonly next: NextAction
  readonly timeline: LedgerRead
  readonly integrity: StageIntegrity
  readonly audit: AuditReport
  readonly literature: LiteratureSummary
  /** Parsed content of the artefacts a human should see, not open. */
  readonly digest: Digest
}

/** Contract files shown in the workbench (gate patterns are a subset). */
export const ARTIFACTS = [
  'plan.md',
  'claims/claims.yaml',
  'literature/survey.md',
  'literature/novelty.md',
  'literature/search-log.yaml',
  'comparisons/*.yaml',
  'rulings/rulings.yaml',
  'lessons/lessons.yaml',
  'experiments/*/prereg.yaml',
  'experiments/*/results.json',
  'experiments/*/verdict.md',
  'experiments/*/config.yaml',
  'experiments/*/run.py',
  'evidence/frozen.yaml',
  'paper/main.tex',
  'paper/main.pdf',
  'paper/claims-map.yaml',
  'paper/references.bib',
  'reviews/*/comments.md',
  'reviews/*/review.md',
  'reviews/*/responses.yaml',
  'ledger/events.jsonl',
] as const

async function exists(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isFile()
  } catch {
    return false
  }
}

async function readYaml(path: string): Promise<Record<string, unknown> | null> {
  try {
    const value = load(await readFile(path, 'utf8'))
    return value !== null && typeof value === 'object' && !Array.isArray(value)
      ? value as Record<string, unknown> : null
  } catch {
    return null
  }
}

/** Read one stage gate (human-approved lifecycle is the caller's). */
export async function checkGate(
  dir: string,
  stage: Stage,
  options?: { structure?: StructureReport; lifecycle?: string },
): Promise<StageGate> {
  return checkStage(dir, stage, options)
}

async function readAdoptionSummary(
  workspacePath: string,
  projectId: string,
  other: OtherState,
  lifecycle: 'adopting' | 'active',
): Promise<AdoptionSummary> {
  try {
    const text = await readFile(resolve(workspacePath, '.research-os', 'adoption', projectId, 'check.json'), 'utf8')
    const value = JSON.parse(text) as { pass?: unknown; unmapped?: unknown; errors?: unknown }
    return {
      pass: value.pass === true,
      unmapped: typeof value.unmapped === 'number' ? value.unmapped : null,
      pending: other.counts.pending,
      invalid: other.counts.invalid,
      errors: Array.isArray(value.errors) ? value.errors.filter((item): item is string => typeof item === 'string') : [],
    }
  } catch {
    return {
      pass: lifecycle === 'active' ? true : null,
      unmapped: null,
      pending: other.counts.pending,
      invalid: other.counts.invalid,
      errors: [],
    }
  }
}

async function collectFigureFiles(root: string): Promise<ArtifactFile[]> {
  const found: ArtifactFile[] = []
  const add = async (relative: string, pattern: string): Promise<void> => {
    const info = await stat(join(root, relative)).catch(() => null)
    if (info === null || !info.isFile()) return
    found.push({ path: relative, pattern, size: info.size, mtime: Math.round(info.mtimeMs) })
  }
  try {
    for (const entry of await readdir(join(root, 'paper', 'figures'), { withFileTypes: true })) {
      if (entry.isFile()) await add(`paper/figures/${entry.name}`, 'paper/figures/*')
    }
  } catch {
    // no paper figures
  }
  return found
}

async function experimentSummaries(root: string): Promise<ExperimentSummary[]> {
  const ids = await listExperiments(root)
  const summaries: ExperimentSummary[] = []
  for (const id of ids) {
    const preregPath = `experiments/${id}/prereg.yaml`
    const prereg = await validateFile(root, preregPath, 'prereg/v1')
    const results = await exists(join(root, `experiments/${id}/results.json`))
    let metrics: Record<string, number> = {}
    let perFold: number[] = []
    let foldSplit = ''
    let denominators: Record<string, number> = {}
    let command: string | undefined
    let wallSeconds: number | undefined
    let seed: string | number | undefined
    let cost: Record<string, number> | undefined
    if (results) {
      try {
        const parsed: unknown = JSON.parse(await readFile(join(root, `experiments/${id}/results.json`), 'utf8'))
        if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) {
          const record = parsed as Record<string, unknown>
          if (record.metrics !== null && typeof record.metrics === 'object' && !Array.isArray(record.metrics)) {
            for (const [key, value] of Object.entries(record.metrics as Record<string, unknown>)) {
              if (typeof value === 'number' && Number.isFinite(value)) metrics[key] = value
            }
          }
          if (typeof record.seed === 'number' || typeof record.seed === 'string') seed = record.seed
          if (Array.isArray(record.per_fold)) {
            perFold = record.per_fold.filter((value): value is number => typeof value === 'number' && Number.isFinite(value))
            foldSplit = typeof record.fold_split === 'string' ? record.fold_split.trim() : ''
          }
          if (record.denominators !== null && typeof record.denominators === 'object' && !Array.isArray(record.denominators)) {
            for (const [key, value] of Object.entries(record.denominators as Record<string, unknown>)) {
              if (typeof value === 'number' && Number.isFinite(value)) denominators[key] = value
            }
          }
          if (typeof record.command === 'string') command = record.command
          if (record.cost !== null && typeof record.cost === 'object' && !Array.isArray(record.cost)) {
            cost = {}
            for (const [key, value] of Object.entries(record.cost as Record<string, unknown>)) {
              if (typeof value === 'number' && Number.isFinite(value)) cost[key] = value
            }
            if (typeof cost.wall_seconds === 'number') wallSeconds = cost.wall_seconds
          }
        }
      } catch {
        // results.json is present but malformed; the gate schema reports it.
      }
    }
    let verdict: ExperimentVerdict | undefined
    try {
      const text = await readFile(join(root, `experiments/${id}/verdict.md`), 'utf8')
      const front = splitFrontmatter(text)
      if (typeof front.data.verdict === 'string') {
        verdict = {
          verdict: front.data.verdict,
          attribution: Array.isArray(front.data.attribution)
            ? front.data.attribution.filter((item): item is string => typeof item === 'string')
            : [],
          next: typeof front.data.next === 'string' ? front.data.next : '',
        }
      }
    } catch {
      // no verdict yet
    }
    const run = await verifyRun(root, id)
    summaries.push({
      id,
      prereg: prereg !== undefined,
      ...(typeof prereg?.data?.status === 'string' ? { preregStatus: prereg.data.status } : {}),
      results,
      ...(verdict === undefined ? {} : { verdict }),
      negative: verdict === undefined ? false : verdict.verdict !== 'support',
      metrics,
      perFold,
      foldSplit,
      denominators,
      ...(command === undefined ? {} : { command }),
      ...(wallSeconds === undefined ? {} : { wallSeconds }),
      ...(seed === undefined ? {} : { seed }),
      ...(cost === undefined ? {} : { cost }),
      run: { present: run.present, verified: run.verified, checked: run.checked, errors: run.errors },
    })
  }
  return summaries
}

/** Assemble the whole project state for the workbench. */
export async function collectState(workspacePath: string, entry: ProjectEntry): Promise<ProjectState> {
  let dir: string
  try {
    dir = (await normalizeProjectRoot(workspacePath, entry.root)).absolute
  } catch {
    dir = resolve(workspacePath, '.research-os', '__invalid_project_root__')
  }
  const project = await readYaml(join(dir, 'project.yaml'))
  const stage = await readStage(dir)
  const structure = await structureReport(dir)
  const other = await readOther(dir)
  const timeline = await readEvents(dir, 40)
  // 三本账一次读齐：门禁、audit 与工作台共用同一份投影，避免三处各读一遍文件后的
  // "同一份账本三种说法"。
  const planState = await readPlanState(dir)
  const rulings = await readRulings(dir)
  const lessons = await readLessons(dir)
  const comparisons = await readComparisons(dir)

  const expanded = new Map<string, string[]>()
  for (const pattern of ARTIFACTS) expanded.set(pattern, await expandPattern(dir, pattern))

  const artifacts: ArtifactReport[] = ARTIFACTS.map((pattern) => ({
    path: pattern,
    exists: (expanded.get(pattern)?.length ?? 0) > 0,
  }))

  const files: ArtifactFile[] = []
  const seen = new Set<string>()
  for (const pattern of ARTIFACTS) {
    for (const path of expanded.get(pattern) ?? []) {
      if (seen.has(path)) continue
      seen.add(path)
      const info = await stat(join(dir, path)).catch(() => null)
      files.push({
        path,
        pattern,
        ...(info === null ? {} : { size: info.size, mtime: Math.round(info.mtimeMs) }),
      })
    }
  }

  for (const figure of await collectFigureFiles(dir)) {
    if (seen.has(figure.path)) continue
    seen.add(figure.path)
    files.push(figure)
  }

  // The three gate checks are independent; run them together and reuse the
  // already-read stage instead of re-reading project.yaml three times.
  // No `applyWaivers` any more: a waiver was how a decision used to bypass an
  // audit rule. The replacement is a ruling with a check — if a rule should not
  // apply, it is removed or narrowed at the source, not waived per project.
  const audit = await auditProject(dir, {
    stage,
    plan: planState,
    rulings,
    lessons,
    comparisons,
    ledgerMalformed: timeline.malformed,
  })
  const expandCache = new Map<string, Promise<string[]>>()
  const validateCache = new Map<string, Promise<import('./kernel/schemas.js').Validation | undefined>>()
  const stageReports = await Promise.all(STAGES.map((candidate) => checkStage(dir, candidate, {
    structure,
    lifecycle: entry.lifecycle,
    currentStage: stage,
    expandCache,
    validateCache,
    ...(candidate === stage ? { audit } : {}),
    ledgerMalformed: timeline.malformed,
  })))
  const gate = stageReports.find((report) => report.stage === stage) ?? stageReports[0]!

  const claimsYaml = await readYaml(join(dir, 'claims', 'claims.yaml'))
  let claimsErrors: string[] = []
  const claimsText = await readFile(join(dir, 'claims', 'claims.yaml'), 'utf8').catch(() => null)
  if (claimsText !== null) claimsErrors = validateText('claims/v1', claimsText).errors

  const experiments = await experimentSummaries(dir)
  // The digest is a projection of files the gate already reads; it never adds
  // a new requirement, it only makes the content visible in the workbench.
  const digest = await readDigest(dir, { experiments })

  // 方案版本与失效：待重签与否以当前门禁为准，不在这里重新实现一遍比较逻辑。
  const stalePlan = gate.stale.length > 0
  const plan: PlanSummary = { version: planState.version, asOf: planState.asOf, stale: stalePlan }
  const activeRulings = rulings.rulings.filter(isActiveRuling)
  const rulingsSummary: RulingsSummary = {
    count: activeRulings.length,
    items: activeRulings.slice(0, 5).map((item) => ({ id: item.id, rule: item.quote, accident: item.accident })),
  }
  const lessonsSummary: LessonsSummary = {
    count: lessons.lessons.length,
    // YAML 字段叫 revive_if，投影用 camelCase，两侧同名同形（client/types.ts）。
    items: lessons.lessons.slice(0, 5).map((item) => ({
      id: item.id,
      route: item.route,
      why: item.why,
      reviveIf: item.reviveIf,
      salvaged: item.salvaged.map((slot) => slot.to),
    })),
    legacy: lessons.legacy,
  }
  const comparisonSummary: ComparisonSummary[] = comparisons.cards.map((card) => ({
    id: card.id,
    at: card.at,
    verdict: card.verdict,
    // 没写 based_on_plan 的卡不算待重签：沉默是缺声明，由 audit 报告，不在这里判死。
    stale: card.basedOnPlan !== null && planState.version !== null && card.basedOnPlan < planState.version,
  }))

  return {
    project,
    root: entry.root,
    title: entry.title ?? (typeof project?.title === 'string' ? project.title : entry.id),
    lifecycle: entry.lifecycle,
    structure,
    other,
    adoption: await readAdoptionSummary(workspacePath, entry.id, other, entry.lifecycle),
    stages: STAGES,
    stage,
    gate,
    stageReports,
    artifacts,
    files,
    routes: await readYaml(join(dir, 'routes.yaml')),
    claims: claimsYaml,
    claimsErrors,
    plan,
    rulings: rulingsSummary,
    lessons: lessonsSummary,
    comparisons: comparisonSummary,
    experiments,
    next: nextAction(stage, gate),
    timeline,
    integrity: await stageIntegrity(dir, timeline),
    audit,
    literature: await collectLiterature(dir),
    digest,
  }
}
