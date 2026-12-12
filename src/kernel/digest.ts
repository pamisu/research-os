/**
 * Content digest: the part of a project that a human needs to *see*, not to
 * open. Everything here is a parsed projection of contract files that already
 * exist — the plan, survey, novelty, prereg, paper, reviews.
 *
 * Why it lives in the kernel and not in the browser: the workbench must not
 * read files by itself (the interface is read-only and has no write channel),
 * so the host parses once per state request and ships plain numbers and short
 * strings. A digest field is never invented: if a file does not have it, the
 * field is absent and the UI says so.
 */
import { readFile, readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { load } from 'js-yaml'
import { PLAN_PATH } from './records.js'
import { splitFrontmatter } from './schemas.js'

export interface RouteDigest {
  problem?: string
  claim?: string
  delta?: string
  falsifier?: string
  support?: string
  failure?: string
  stop?: string
  budget?: string
  framing?: string
  objection?: string
  cheapestTest?: string
  weeks?: number
  midGate?: string
  assumptions: string[]
}

export interface SurveyDigest {
  problem?: string
  baselines: string[]
  metrics: string[]
  unexplained: string[]
  transfers: string[]
  dataStrategy?: string
  separation?: string
}

export interface NoveltyNeighborDigest {
  ref: string
  type: string
  delta: string
  falsifier: string
  blocking?: string
  solvedBy?: string
}

export interface NoveltyDigest {
  neighbors: NoveltyNeighborDigest[]
  counts: { A: number; B: number; C: number; other: number }
}

/**
 * One component of the plan: what carries the work, which challenge motivates
 * it, and the input that breaks it. A component without a counterexample is a
 * promise, not a design, so the workbench shows the counterexample inline.
 */
export interface PlanComponentDigest {
  id: string
  motivatedBy?: string
  counterexample?: string
}

export interface MethodSectionDigest {
  title: string
  text: string
}

export interface FrameworkStepDigest {
  label: string
  note?: string
}

/**
 * The single living plan, projected for reading.
 *
 * The name stays `MethodDigest` on purpose: the digest keys are restated by hand
 * in `client/types.ts`, so renaming the key in the same change that replaces its
 * source would give two surfaces a chance to drift instead of one. The content
 * is `plan.md`, which replaced both `route-card.md` and `method/method.md`.
 */
export interface MethodDigest {
  /** `plan.md` frontmatter version; absent when the file or the field is missing. */
  version?: number
  claim?: string
  insight?: string
  components: PlanComponentDigest[]
  sections: MethodSectionDigest[]
  /** Optional pipeline the plan declares in a ```framework block. */
  framework: FrameworkStepDigest[]
}

export interface PreregDigest {
  id: string
  question?: string
  hypothesis?: string
  predictions: string[]
  baselines: string[]
  metrics: string[]
  support?: string
  failure?: string
  stop?: string
  budget?: string
  dataName?: string
  dataSize?: string
  splitSeed?: string
  status?: string
  frozen?: string
}

export interface PaperFigureDigest {
  path: string
  caption: string
  section?: string
}

export interface ClaimsMapDigest {
  claim: string
  sections: string[]
}

export interface PaperDigest {
  texPresent: boolean
  pdfPresent: boolean
  hasAbstract: boolean
  sections: string[]
  figures: PaperFigureDigest[]
  claimsMap: ClaimsMapDigest[]
  words?: number
}

export interface ReviewItemDigest {
  id: string
  severity: string
  text: string
  response?: string
  action?: string
}

export interface ReviewRoleDigest {
  role: string
  verdict: string
  score?: number
  issues: { id: string; severity: string; text: string }[]
}

export interface ReviewDigest {
  round: string
  verdict?: string
  roles: ReviewRoleDigest[]
  objection?: string
  items: ReviewItemDigest[]
  answered: number
}

/** One metric compared against the baseline twin recorded in the same results.json. */
export interface BaselinePairDigest {
  experiment: string
  metric: string
  ours: number
  baseline: number
  delta: number
  /** Percentage points for a ratio metric (0–1), absolute otherwise. */
  unit: 'pp' | 'abs'
}

export interface Digest {
  route: RouteDigest
  survey: SurveyDigest
  novelty: NoveltyDigest
  method: MethodDigest
  prereg: PreregDigest[]
  paper: PaperDigest
  review: ReviewDigest | null
  baselines: BaselinePairDigest[]
}

function text(value: unknown): string | undefined {
  if (typeof value === 'string' && value.trim() !== '') return value.trim()
  return undefined
}

function strings(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter((item) => item !== '')
}

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {}
}

async function exists(path: string): Promise<boolean> {
  try {
    const info = await stat(path)
    return info.isFile()
  } catch {
    return false
  }
}

async function readText(path: string): Promise<string | null> {
  try {
    return await readFile(path, 'utf8')
  } catch {
    return null
  }
}

/** Markdown `## heading` sections with their first paragraph, flattened for the UI. */
export function markdownSections(body: string, limit = 3): MethodSectionDigest[] {
  const out: MethodSectionDigest[] = []
  let title: string | null = null
  let buffer: string[] = []
  const flush = (): void => {
    if (title === null) return
    const paragraph = buffer
      .map((line) => line.trim())
      .filter((line) => line !== '' && !line.startsWith('#') && !line.startsWith('|') && !line.startsWith('>') && !line.startsWith('- ') && !/^\d+\./.test(line))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()
    if (paragraph !== '') out.push({ title, text: paragraph })
    buffer = []
  }
  let fenced = false
  for (const line of body.split('\n')) {
    // A fenced block is data for the diagram, not prose: keep it out of the
    // paragraph that summarises the section.
    if (line.trimStart().startsWith('```')) {
      fenced = !fenced
      continue
    }
    if (fenced) continue
    const heading = /^##\s+(.+?)\s*$/.exec(line)
    if (heading !== null) {
      flush()
      title = heading[1] ?? ''
      continue
    }
    if (line.startsWith('# ')) {
      flush()
      title = null
      continue
    }
    buffer.push(line)
  }
  flush()
  return out.slice(0, limit)
}

async function readRoute(dir: string): Promise<RouteDigest> {
  // plan.md 取代了 route-card.md。先读旧文件再读方案，是为了让迁移中的项目两边都能
  // 显示，而不是因为路线卡还有权威：新项目只会有 plan.md。
  const raw = await readText(join(dir, 'route-card.md')) ?? await readText(join(dir, 'plan.md'))
  if (raw === null) return { assumptions: [] }
  const front = record(splitFrontmatter(raw).data)
  const timebox = record(front.timebox)
  const redteam = record(front.redteam)
  const weeks = typeof timebox.weeks === 'number' && Number.isFinite(timebox.weeks) ? timebox.weeks : undefined
  return {
    ...maybe('problem', text(front.problem)),
    ...maybe('claim', text(front.claim)),
    ...maybe('delta', text(front.delta)),
    ...maybe('falsifier', text(front.falsifier)),
    ...maybe('support', text(front.support_threshold)),
    ...maybe('failure', text(front.failure_threshold)),
    ...maybe('stop', text(front.stop_condition)),
    ...maybe('budget', text(front.budget)),
    ...maybe('framing', text(front.framing)),
    ...maybe('objection', text(redteam.strongest_objection)),
    ...maybe('cheapestTest', text(redteam.cheapest_test)),
    ...maybe('weeks', weeks),
    ...maybe('midGate', text(timebox.mid_gate)),
    assumptions: strings(front.user_assumptions),
  }
}

async function readSurvey(dir: string): Promise<SurveyDigest> {
  const raw = await readText(join(dir, 'literature', 'survey.md'))
  if (raw === null) {
    return { baselines: [], metrics: [], unexplained: [], transfers: [] }
  }
  const front = record(splitFrontmatter(raw).data)
  return {
    ...maybe('problem', text(front.problem)),
    baselines: strings(front.baselines),
    metrics: strings(front.metrics),
    unexplained: strings(front.unexplained),
    transfers: strings(front.transfer_candidates),
    ...maybe('dataStrategy', text(front.data_strategy)),
    ...maybe('separation', text(front.semantic_separation)),
  }
}

async function readNovelty(dir: string): Promise<NoveltyDigest> {
  const raw = await readText(join(dir, 'literature', 'novelty.md'))
  const counts = { A: 0, B: 0, C: 0, other: 0 }
  if (raw === null) return { neighbors: [], counts }
  const front = record(splitFrontmatter(raw).data)
  const list = Array.isArray(front.neighbors) ? front.neighbors : []
  const neighbors: NoveltyNeighborDigest[] = []
  for (const item of list) {
    const entry = record(item)
    const ref = text(entry.ref)
    if (ref === undefined) continue
    const type = (text(entry.type) ?? '?').toUpperCase()
    if (type === 'A' || type === 'B' || type === 'C') counts[type] += 1
    else counts.other += 1
    neighbors.push({
      ref,
      type,
      delta: text(entry.delta) ?? '',
      falsifier: text(entry.falsifier) ?? '',
      ...maybe('blocking', text(entry.blocking_evidence)),
      ...maybe('solvedBy', text(entry.why_fully_solved)),
    })
  }
  return { neighbors, counts }
}

/**
 * A method's mechanism as a pipeline, read from an optional fenced block:
 *
 * ```framework
 * steps:
 *   - {label: 动作 + 参数, note: 不看模型自述的理由}
 * ```
 *
 * The block is a convention of the method artefact, not a new file: a project
 * without it gets the section outline instead, and the UI says which one it is
 * showing.
 */
export function frameworkSteps(body: string): FrameworkStepDigest[] {
  const match = /```framework\s*\n([\s\S]*?)```/.exec(body)
  if (match === null || match[1] === undefined) return []
  let parsed: unknown
  try {
    parsed = load(match[1])
  } catch {
    return []
  }
  const steps = record(parsed).steps
  if (!Array.isArray(steps)) return []
  const out: FrameworkStepDigest[] = []
  for (const item of steps) {
    const entry = record(item)
    const label = text(entry.label)
    if (label === undefined) continue
    out.push({ label, ...maybe('note', text(entry.note)) })
  }
  return out
}

/**
 * The plan as the workbench reads it: 主张、洞察、挑战/组件，加正文小节摘要。
 *
 * 唯一方案是 `plan.md`（`plan/v1`）。这里只取每节第一段，是因为侧栏要回答"这版方案
 * 说了什么"，而不是替人把方案读一遍；完整正文在文件的预览里。
 */
async function readPlanDigest(dir: string): Promise<MethodDigest> {
  const raw = await readText(join(dir, PLAN_PATH))
  if (raw === null) return { components: [], sections: [], framework: [] }
  const front = splitFrontmatter(raw)
  const data = record(front.data)
  const version = typeof data.version === 'number' && Number.isFinite(data.version) ? data.version : undefined
  const components: PlanComponentDigest[] = []
  for (const item of Array.isArray(data.components) ? data.components : []) {
    const entry = record(item)
    const id = text(entry.id)
    if (id === undefined) continue
    // 组件在 YAML 里写 `motivated_by`；这里两种拼法都认，免得作者按客户端字段名写就丢。
    components.push({
      id,
      ...maybe('motivatedBy', text(entry.motivated_by) ?? text(entry.motivatedBy)),
      ...maybe('counterexample', text(entry.counterexample)),
    })
  }
  return {
    ...maybe('version', version),
    ...maybe('claim', text(data.claim)),
    ...maybe('insight', text(data.insight)),
    components,
    sections: markdownSections(front.body, 4),
    framework: frameworkSteps(front.body),
  }
}

async function readPrereg(dir: string, experiments: readonly { id: string; prereg: boolean }[]): Promise<PreregDigest[]> {
  const out: PreregDigest[] = []
  for (const experiment of experiments) {
    if (!experiment.prereg) continue
    const raw = await readText(join(dir, 'experiments', experiment.id, 'prereg.yaml'))
    if (raw === null) continue
    const parsed = safeYaml(raw)
    const dataBlock = record(parsed.data)
    const split = record(parsed.split)
    const frozen = record(parsed.frozen)
    out.push({
      id: experiment.id,
      ...maybe('question', text(parsed.question)),
      ...maybe('hypothesis', text(parsed.hypothesis)),
      predictions: strings(parsed.predictions),
      baselines: strings(parsed.baselines),
      metrics: strings(parsed.metrics),
      ...maybe('support', text(parsed.support_threshold)),
      ...maybe('failure', text(parsed.failure_threshold)),
      ...maybe('stop', text(parsed.stop_condition)),
      ...maybe('budget', text(parsed.budget)),
      ...maybe('dataName', text(dataBlock.name)),
      ...maybe('dataSize', text(dataBlock.size)),
      ...maybe('splitSeed', text(split.seed) ?? text(split.unit)),
      ...maybe('status', text(parsed.status)),
      ...maybe('frozen', text(frozen.sha256)?.slice(0, 12) ?? undefined),
    })
  }
  return out
}

/** Plain-YAML files (prereg, claims-map, responses) are not frontmatter documents. */
function safeYaml(raw: string): Record<string, unknown> {
  try {
    return record(load(raw))
  } catch {
    return {}
  }
}

/** Count words in a LaTeX body: prose only, commands and math stripped. */
function texWords(tex: string): number {
  return tex
    .replace(/\\[a-zA-Z@]+\*?(?:\[[^\]]*\])?(?:\{[^{}]*\})?/g, ' ')
    .replace(/[${}]/g, ' ')
    .split(/\s+/)
    .filter((token) => token !== '')
    .length
}

function texSections(tex: string): string[] {
  const out: string[] = []
  for (const match of tex.matchAll(/\\section\{([^{}]*)\}/g)) {
    const title = match[1]
    if (typeof title === 'string' && title.trim() !== '') out.push(title.trim())
  }
  return out
}

function texFigures(tex: string): PaperFigureDigest[] {
  const out: PaperFigureDigest[] = []
  let section: string | undefined
  const pattern = /\\section\{([^{}]*)\}|\\begin\{(figure\*?)\}(?:\[[^\]]*\])?([\s\S]*?)\\end\{\2\}/g
  for (const match of tex.matchAll(pattern)) {
    if (typeof match[1] === 'string') {
      section = match[1].trim()
      continue
    }
    const body = match[3] ?? ''
    const include = /\\includegraphics(?:\[[^\]]*\])?\{([^{}]*)\}/.exec(body)
    const caption = /\\caption\{([\s\S]*?)\}/.exec(body)
    if (include === null || include[1] === undefined) continue
    const path = include[1].trim().replace(/^\.\//, '')
    out.push({
      path,
      caption: (caption?.[1] ?? '').replace(/\s+/g, ' ').trim(),
      ...maybe('section', section),
    })
  }
  return out
}

async function readPaper(dir: string): Promise<PaperDigest> {
  const tex = await readText(join(dir, 'paper', 'main.tex'))
  const pdf = await exists(join(dir, 'paper', 'main.pdf'))
  const claimsMapRaw = await readText(join(dir, 'paper', 'claims-map.yaml'))
  const claimsMap: ClaimsMapDigest[] = []
  if (claimsMapRaw !== null) {
    const parsed = safeYaml(claimsMapRaw)
    const list = Array.isArray(parsed.claims) ? parsed.claims as unknown[] : []
    for (const item of list) {
      const entry = record(item)
      const claim = text(entry.claim)
      if (claim === undefined) continue
      claimsMap.push({ claim, sections: strings(entry.sections) })
    }
  }
  if (tex === null) {
    return { texPresent: false, pdfPresent: pdf, hasAbstract: false, sections: [], figures: [], claimsMap }
  }
  return {
    texPresent: true,
    pdfPresent: pdf,
    hasAbstract: /\\begin\{abstract\}/.test(tex),
    sections: texSections(tex),
    figures: texFigures(tex),
    claimsMap,
    words: texWords(tex),
  }
}

function maybe<K extends string, V>(key: K, value: V | undefined): Record<K, V> | Record<string, never> {
  return value === undefined ? {} : { [key]: value } as Record<K, V>
}

async function readReview(dir: string): Promise<ReviewDigest | null> {
  let rounds: string[] = []
  try {
    rounds = (await readdir(join(dir, 'reviews'), { withFileTypes: true }))
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort()
  } catch {
    return null
  }
  const round = rounds.at(-1)
  if (round === undefined) return null
  const raw = await readText(join(dir, 'reviews', round, 'review.md'))
  const responsesRaw = await readText(join(dir, 'reviews', round, 'responses.yaml'))
  const responses = new Map<string, { response?: string; action?: string }>()
  if (responsesRaw !== null) {
    const parsed = safeYaml(responsesRaw)
    const list = Array.isArray(parsed.responses) ? parsed.responses as unknown[] : []
    for (const item of list) {
      const entry = record(item)
      const id = text(entry.id)
      if (id === undefined) continue
      responses.set(id, {
        ...maybe('response', text(entry.response)),
        ...maybe('action', text(entry.action)),
      })
    }
  }
  if (raw === null) {
    return responses.size === 0 ? null : { round, roles: [], items: [], answered: responses.size }
  }
  const front = record(splitFrontmatter(raw).data)
  const meta = record(front.meta)
  const roles: ReviewRoleDigest[] = []
  const items: ReviewItemDigest[] = []
  for (const roleEntry of Array.isArray(front.reviewers) ? front.reviewers : []) {
    const role = record(roleEntry)
    const name = text(role.role) ?? 'reviewer'
    const issues: { id: string; severity: string; text: string }[] = []
    for (const issueEntry of Array.isArray(role.issues) ? role.issues : []) {
      const issue = record(issueEntry)
      const id = text(issue.id) ?? `${name}-?`
      const body = text(issue.text) ?? ''
      const severity = text(issue.severity) ?? 'minor'
      issues.push({ id, severity, text: body })
      items.push({
        id,
        severity,
        text: body,
        ...maybe('response', responses.get(id)?.response),
        ...maybe('action', responses.get(id)?.action),
      })
    }
    roles.push({
      role: name,
      verdict: text(role.verdict) ?? '?',
      ...maybe('score', typeof role.score === 'number' ? role.score : undefined),
      issues,
    })
  }
  return {
    round,
    ...maybe('verdict', text(front.verdict)),
    roles,
    ...maybe('objection', text(meta.strongest_objection)),
    items,
    answered: items.filter((item) => item.response !== undefined).length,
  }
}

/** `baseline_asr` next to `asr` in the same results.json is a paired comparison. */
export function baselinePairs(experiments: readonly {
  id: string
  metrics: Record<string, number>
}[]): BaselinePairDigest[] {
  const out: BaselinePairDigest[] = []
  for (const experiment of experiments) {
    for (const [key, value] of Object.entries(experiment.metrics)) {
      if (!key.startsWith('baseline_')) continue
      const twin = key.slice('baseline_'.length)
      const ours = experiment.metrics[twin]
      if (ours === undefined) continue
      const ratio = Math.abs(value) <= 1 && Math.abs(ours) <= 1
      out.push({
        experiment: experiment.id,
        metric: twin,
        ours,
        baseline: value,
        delta: ratio ? Math.round((ours - value) * 1000) / 10 : Math.round((ours - value) * 1000) / 1000,
        unit: ratio ? 'pp' : 'abs',
      })
    }
  }
  return out
}

export async function readDigest(dir: string, context: {
  experiments: readonly { id: string; prereg: boolean; metrics: Record<string, number> }[]
}): Promise<Digest> {
  const [route, survey, novelty, method, prereg, paper, review] = await Promise.all([
    readRoute(dir),
    readSurvey(dir),
    readNovelty(dir),
    readPlanDigest(dir),
    readPrereg(dir, context.experiments),
    readPaper(dir),
    readReview(dir),
  ])
  return { route, survey, novelty, method, prereg, paper, review, baselines: baselinePairs(context.experiments) }
}
