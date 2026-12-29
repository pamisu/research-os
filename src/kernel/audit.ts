/**
 * Cross-artifact audit for the V4 file contract.
 *
 * V3 answered "does this file exist and parse?". V4 asks "do these files agree
 * with each other?". The audit is read-only, never throws on malformed data,
 * and separates two severities:
 *
 * - `error`: the contract contradicts itself (claim says supported but its
 *   verdict refutes; prereg changed after it was frozen; a cited key is
 *   undefined).
 * - `warning`: a diligence gap that must not stop the researcher (no search log,
 *   no run manifest, unused bibliography entry, unfrozen table missing).
 *
 * There is no waiver any more: a decision card could be waived, a recorded
 * ruling cannot. The three ledgers are read as input, not filtered out here.
 */
import { readdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { load } from 'js-yaml'
import type { Stage } from './stage.js'
import { basedOnPlan, normalizeStage } from './stage.js'
import { ownerStage, stageOrder } from './capability.js'
import type { ComparisonSet, LessonLedger, PlanState, RulingLedger } from './records.js'
import { isActiveRuling, permitsSeeds, LESSONS_PATH, LEGACY_REJECTIONS_PATH } from './records.js'
import { canonicalYamlHash, isInside, sha256Text } from './hash.js'
import { expandPattern } from './glob.js'
import type { BibRead } from './bibtex.js'
import { paperKey, samePaper } from './paper-id.js'
import { bibRefIndex, extractCiteKeys, parseBib, resolveCiteRef } from './bibtex.js'
import { reportedSeeds, verifyRun } from './run.js'
import { readEvents } from './ledger.js'
import { splitFrontmatter, validateText } from './schemas.js'
import { checkAgainstCard, docSections, loadCards, measure, normalizeHeading } from './cards.js'
import { checkStyle, isProsePath, lengthBaseline } from './style.js'
import type { StyleIssue } from './style.js'
import { loadVenue } from './venue.js'
import { HANDOFF_PATH, handoffAge, readHandoff } from './handoff.js'
import {
  COINED_PATH,
  GLOSSARY_PATH,
  REJECTED_PATH,
  TERM_AUDITED_FILES,
  readCoined,
  readProjectGlossary,
  rejectedTermHits,
  unlicensedTerms,
} from './lexicon.js'
import { loadCatalog } from '../skills/registry.js'

export interface AuditIssue {
  readonly code: string
  readonly severity: 'error' | 'warning'
  readonly message: string
  readonly paths: string[]
  /** 规则键，如 `prereg:e1`、`citation:smith2020`；同一规则的同一条账。 */
  readonly requirement: string
  readonly fix: string
  /** 只留兼容：豁免随决策卡一起删了，新报告不再写这个字段。 */
  readonly waivedBy?: string
}

export interface AuditReport {
  readonly errors: AuditIssue[]
  readonly warnings: AuditIssue[]
  readonly checked: string[]
  readonly counts: Readonly<Record<string, number>>
}

export const EMPTY_AUDIT: AuditReport = { errors: [], warnings: [], checked: [], counts: {} }

export interface LiteratureEntry {
  readonly key: string
  readonly title: string
  readonly year: string
  readonly authors?: string
  readonly venue?: string
  readonly doi?: string
  readonly arxiv?: string
}

export interface NoveltyNeighbor {
  readonly ref: string
  readonly type: string
  readonly delta: string
  /** The experiment that would refute a B/C delta; '' for an A row. */
  readonly falsifier: string
  /** What the A-class paper claims versus what its experiments cover; '' when absent. */
  readonly claimScopeCheck: string
  /** The A-class evidence sentence, verbatim when the entry is honest; '' when absent. */
  readonly blockingEvidence: string
}

export interface LiteratureSummary {
  readonly searchLog: {
    readonly present: boolean
    /** Included refs with their recorded reading depth, for the veto check. */
    readonly entries: readonly {
      readonly ref: string
      readonly depth: string
      /** Local copy of the full text, when the reader downloaded it. */
      readonly file?: string
      /** Link that was actually read, when no local copy exists. */
      readonly url?: string
    }[]
    readonly queries: number
    readonly hits: number
    readonly screened: number | null
    readonly included: number
    readonly excluded: number | null
    readonly errors: string[]
  }
  readonly bib: {
    readonly present: boolean
    readonly entries: number
    readonly errors: string[]
  }
  readonly citations: {
    readonly cited: number
    readonly undefined: string[]
    readonly unused: string[]
  }
  readonly noveltyRefs: {
    readonly total: number
    readonly unresolved: string[]
  }
  readonly entries: LiteratureEntry[]
  readonly neighbors: NoveltyNeighbor[]
  readonly queries: string[]
}

const EMPTY_LITERATURE: LiteratureSummary = {
  searchLog: { present: false, entries: [], queries: 0, hits: 0, screened: null, included: 0, excluded: null, errors: [] },
  bib: { present: false, entries: 0, errors: [] },
  citations: { cited: 0, undefined: [], unused: [] },
  noveltyRefs: { total: 0, unresolved: [] },
  entries: [],
  neighbors: [],
  queries: [],
}

/**
 * What a delta or a scope claim must leave behind to be checkable: a number, a
 * table, a figure, a section, or a file. A sentence with none of them says
 * "different" without saying where, which is the shape the comparison cards
 * already refuse.
 */
const DELTA_POINTER = /表|图|节|§|Table|Figure|Fig\.|Section|Appendix|分母|数据集|实验|文件|\.(?:yaml|json|md|txt|csv)|\d/

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

async function readText(root: string, relative: string): Promise<string | null> {
  try {
    return await readFile(resolve(root, relative), 'utf8')
  } catch {
    return null
  }
}

async function readYaml(root: string, relative: string): Promise<Record<string, unknown> | null> {
  const text = await readText(root, relative)
  if (text === null) return null
  try {
    const value = load(text)
    return isRecord(value) ? value : null
  } catch {
    return null
  }
}

async function exists(root: string, relative: string): Promise<boolean> {
  try {
    await readFile(resolve(root, relative))
    return true
  } catch {
    return false
  }
}

async function listDirs(root: string, relative: string): Promise<string[]> {
  try {
    const entries = await readdir(resolve(root, relative), { withFileTypes: true })
    return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort()
  } catch {
    return []
  }
}

interface LocalFullText {
  /** Keep DOI and bibliography keys separate from preprint IDs. */
  readonly ids: readonly string[]
  readonly path: string
}

/** 本地全文按文件名索引；没有全文就只能给"未核验"，不能当作通过。 */
async function listFullTexts(root: string): Promise<LocalFullText[]> {
  let names: string[] = []
  try {
    names = (await readdir(resolve(root, 'literature/text'), { withFileTypes: true }))
      .filter((entry) => entry.isFile() && entry.name.endsWith('.txt'))
      .map((entry) => entry.name)
      .sort()
  } catch {
    return []
  }
  return names.map((name) => ({
    ids: /^(doi|bib)-/.test(name) ? [name.slice(0, -4)]
      : [...name.matchAll(/(?<!\d)\d{4}\.\d{4,5}(?:v\d+)?(?![\dv])/g)].map(match => match[0]),
    path: `literature/text/${name}`,
  }))
}

// 去掉空白与中文标点再比：排版差异不算改字。
function normalizeQuote(text: string): string {
  return text.replace(/[\s\u3000-\u303f\uff00-\uffef]/g, '')
}

/** Verbatim spans a reader put in quotes; a short one is a label, not a sentence. */
function quotedSpans(text: string): string[] {
  const spans: string[] = []
  for (const match of text.matchAll(/[「“"']([^」”"']{12,})[」”"']/g)) {
    const span = match[1]?.trim() ?? ''
    if (span !== '') spans.push(span)
  }
  return spans
}

function arxivIdOf(cite: string): string {
  return /arxiv:\s*([0-9]{4}\.[0-9]{4,5}(?:v\d+)?|[a-z-]+(?:\.[A-Z]{2})?\/[0-9]{7})(?![\dv])/i.exec(cite)?.[1] ?? ''
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

function asStrings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

function idFromExperimentRef(ref: string): string | null {
  const trimmed = ref.trim()
  const direct = /^experiments\/([a-z0-9][a-z0-9-]{0,63})(?:\/.*)?$/.exec(trimmed)
  if (direct !== null) return direct[1]!
  const tagged = /^experiment:([a-z0-9][a-z0-9-]{0,63})$/.exec(trimmed)
  if (tagged !== null) return tagged[1]!
  return /^[a-z0-9][a-z0-9-]{0,63}$/.test(trimmed) ? trimmed : null
}

function digitsOf(round: string): string {
  const digits = round.replace(/\D/g, '')
  return digits === '' ? '1' : digits
}

interface VerdictRead {
  readonly experiment: string
  readonly verdict: string
  /** Files the verdict says its attribution came from. */
  readonly evidence: readonly string[]
  readonly negative: boolean
  readonly nextChange: string
  readonly nextDetail: string
  readonly positiveSignal: { description: string; minimalRepro: string } | null
}

async function readVerdict(root: string, id: string): Promise<VerdictRead | null> {
  const text = await readText(root, `experiments/${id}/verdict.md`)
  if (text === null) return null
  const front = splitFrontmatter(text)
  if (front.errors.length > 0) return null
  const verdict = typeof front.data.verdict === 'string' ? front.data.verdict : ''
  const experiment = typeof front.data.experiment === 'string' ? front.data.experiment : id
  const negative = front.data.negative === true || (verdict !== '' && verdict !== 'support')
  const nextChange = typeof front.data.next_change === 'string' ? front.data.next_change : ''
  const positiveRaw = isRecord(front.data.positive_signal) ? front.data.positive_signal : null
  const positiveSignal = positiveRaw !== null && positiveRaw.present === true
    ? {
        description: typeof positiveRaw.description === 'string' ? positiveRaw.description : '',
        minimalRepro: typeof positiveRaw.minimal_repro === 'string' ? positiveRaw.minimal_repro : '',
      }
    : null
  const evidence = Array.isArray(front.data.attribution_evidence)
    ? front.data.attribution_evidence.filter((item): item is string => typeof item === 'string' && item.trim() !== '')
    : []
  const nextDetail = typeof front.data.next_detail === 'string' ? front.data.next_detail.trim() : ''
  return { experiment, verdict, evidence, negative, nextChange, nextDetail, positiveSignal }
}

/** Everything the workbench can show about literature without re-reading files. */
export async function collectLiterature(root: string): Promise<LiteratureSummary> {
  const searchRaw = await readYaml(root, 'literature/search-log.yaml')
  const searchText = await readText(root, 'literature/search-log.yaml')
  const searchErrors = searchText === null ? [] : validateText('search-log/v1', searchText).errors
  const queries = asArray(searchRaw?.queries)
  const hits = queries.reduce<number>((sum, item) => sum + (isRecord(item) && typeof item.hits === 'number' ? item.hits : 0), 0)
  const screening = isRecord(searchRaw?.screening) ? searchRaw.screening : {}
  const includedRaw = asArray(searchRaw?.included)
  const included = includedRaw.length
  const includedEntries = includedRaw.map((item) => {
    if (typeof item === 'string') return { ref: item.trim(), depth: '' }
    if (!isRecord(item)) return { ref: '', depth: '' }
    const ref = typeof item.ref === 'string' ? item.ref.trim() : ''
    const depth = typeof item.depth === 'string' ? item.depth.trim() : ''
    // `path` is the spelling the lit-search reference used to teach; the schema
    // and this reader call it `file`. Both are read so an older search log keeps
    // its anchor instead of silently losing the "I had the full text" claim.
    const file = typeof item.file === 'string'
      ? item.file.trim()
      : typeof item.path === 'string' ? item.path.trim() : ''
    const url = typeof item.url === 'string' ? item.url.trim() : ''
    return {
      ref,
      depth,
      ...(file === '' ? {} : { file }),
      ...(url === '' ? {} : { url }),
    }
  }).filter((item) => item.ref !== '')
  const bibText = await readText(root, 'paper/references.bib')
  const bib: BibRead = bibText === null ? { entries: new Map(), errors: [] } : parseBib(bibText)
  const mainTex = await readText(root, 'paper/main.tex')
  const keys = mainTex === null ? [] : extractCiteKeys(mainTex)
  const undefinedKeys = keys.filter((key) => !bib.entries.has(key))
  const unused = [...bib.entries.keys()].filter((key) => !keys.includes(key))
  const noveltyText = await readText(root, 'literature/novelty.md')
  const novelty: Record<string, unknown> = noveltyText === null ? {} : splitFrontmatter(noveltyText).data
  const refs = asArray(novelty.neighbors)
    .map((item) => (isRecord(item) && typeof item.ref === 'string' ? item.ref : ''))
    .filter((item) => item !== '')
  const entries = [...bib.entries.values()].slice(0, 30).map((entry) => ({
    key: entry.key,
    title: entry.fields.title ?? '',
    year: entry.fields.year ?? '',
    ...(entry.fields.author === undefined ? {} : { authors: entry.fields.author }),
    ...(entry.fields.journal === undefined && entry.fields.booktitle === undefined
      ? {}
      : { venue: entry.fields.journal ?? entry.fields.booktitle ?? '' }),
    ...(entry.fields.doi === undefined ? {} : { doi: entry.fields.doi }),
    ...(entry.fields.eprint === undefined ? {} : { arxiv: entry.fields.eprint }),
  }))
  const neighbors = asArray(novelty.neighbors).filter(isRecord).map((item) => ({
    ref: typeof item.ref === 'string' ? item.ref : '',
    type: typeof item.type === 'string' ? item.type : '',
    delta: typeof item.delta === 'string' ? item.delta : '',
    falsifier: typeof item.falsifier === 'string' ? item.falsifier : '',
    claimScopeCheck: typeof item.claim_scope_check === 'string' ? item.claim_scope_check : '',
    blockingEvidence: typeof item.blocking_evidence === 'string' ? item.blocking_evidence : '',
  })).filter((item) => item.ref !== '')
  const queryTexts = queries.map((item) => (isRecord(item) && typeof item.query === 'string' ? item.query : '')).filter((item) => item !== '')
  const unresolvedRefs = refs.filter((ref) => {
    // A pointer inside this project (`literature/survey.md#未解释现象`) is not a
    // citation; there is nothing for references.bib to resolve.
    if (!/^arxiv:/i.test(ref) && !/^doi:/i.test(ref)
      && (/^[a-z-]+\//i.test(ref) || ref.includes('#'))) return false
    if (/^arxiv:/i.test(ref) || /^doi:/i.test(ref)) {
      if (bibText === null) return false
      return !resolveCiteRef(ref, bib).ok
    }
    return !bib.entries.has(ref.replace(/^@/, ''))
  })
  return {
    searchLog: {
      present: searchText !== null,
      queries: queries.length,
      hits,
      screened: typeof screening.screened === 'number' ? screening.screened : null,
      included,
      excluded: typeof screening.excluded === 'number' ? screening.excluded : null,
      errors: searchErrors,
      entries: includedEntries,
    },
    bib: { present: bibText !== null, entries: bib.entries.size, errors: bib.errors },
    citations: { cited: keys.length, undefined: undefinedKeys, unused },
    noveltyRefs: { total: refs.length, unresolved: unresolvedRefs },
    entries,
    neighbors,
    queries: queryTexts,
  }
}

interface AuditInput {
  readonly stage: Stage
  /** 唯一活动方案：别的文件靠它的版本判断是否失效。 */
  readonly plan: PlanState
  /** 人的原话与一句可执行规则，永久保留。 */
  readonly rulings: RulingLedger
  /** 被放弃的路线：只留结论与可复用碎片的位置，产物已删。 */
  readonly lessons: LessonLedger
  readonly comparisons: ComparisonSet
  readonly ledgerMalformed?: number
}

function makeIssue(
  code: string,
  severity: 'error' | 'warning',
  message: string,
  paths: string[],
  requirement: string,
  fix: string,
): AuditIssue {
  return { code, severity, message, paths, requirement, fix }
}

/** Expand a card path against the project: `experiments/<id>/verdict.md` -> the files that exist. */
async function filesForCard(root: string, pattern: string): Promise<string[]> {
  if (!pattern.includes('*')) return [pattern]
  return expandPattern(root, pattern)
}

/**
 * Audit one project. The current stage decides which checks are mature enough
 * to be hard errors; earlier stages only see warnings from later checks.
 */
export async function auditProject(root: string, input: AuditInput): Promise<AuditReport> {
  const errors: AuditIssue[] = []
  const warnings: AuditIssue[] = []
  const checked: string[] = []
  const counts: Record<string, number> = {}
  // 下面 18 处仍用旧七阶段名。只在这里映射一次，"早期告警、后期报错"的分寸
  // 才不会因为合段失效：survey|idea|novelty|plan 现在都在 frame，
  // experiment 在 prove，writing|rebuttal 在 present。
  const atLeast = (min: string): boolean => {
    const mapped = normalizeStage(min)
    return mapped !== undefined && stageOrder(input.stage) >= stageOrder(mapped)
  }
  // A later stage's artifact may already be on disk (a project that went back a
  // stage, or one being rebuilt). It is not this stage's work: judging it here
  // is how a paper draft made the frame gate unpassable. Its rules run when the
  // project is in the stage that owns it.
  const ownedLater = (relative: string): boolean => {
    const owner = ownerStage(relative)
    return owner !== undefined && stageOrder(owner) > stageOrder(input.stage)
  }
  const literature = await collectLiterature(root)
  // The listed severity and the list the issue lands in have to agree: `pass`
  // only looks at `errors`, so an "error"-labelled warning would be inert.
  const report = (issue: AuditIssue): void => {
    if (issue.severity === 'error') errors.push(issue)
    else warnings.push(issue)
  }

  // ── 方案：一页，framing 与反方意见 ───────────────────────────────────────
  // plan.md 取代路线卡，redteam 字段跟着搬过来。仍是 error：没写最强反对意见的
  // 方案，评审会替作者把它压小。
  const planText = await readText(root, 'plan.md')
  if (planText !== null && atLeast('idea')) {
    checked.push('plan.redteam')
    const front = splitFrontmatter(planText)
    if (front.present && front.errors.length === 0 && !isRecord(front.data.redteam)) {
      errors.push(makeIssue(
        'route.redteam.missing',
        'error',
        'plan.md 还没有 redteam（最强反对意见 + 最强版本 + 最便宜判别实验）',
        ['plan.md'],
        'plan.redteam',
        '用独立上下文补 redteam；没有它，方案可能被评审单方面压小',
      ))
    }
  }

  // ── writing cards: did the document follow the card it was given? ─────────
  // The card is the mechanism — it is fed before the write (see
  // research_skill_start). This loop is the net: it reports structure, not
  // prose. A document written before its card existed must not be pushed into
  // a rewrite, and a rewrite is exactly the failure the card exists to prevent.
  // Length is judged only against the budget the project itself declared.
  const venue = loadVenue(root)
  if (venue.error !== null) {
    checked.push('paper.venue')
    warnings.push(makeIssue(
      'paper.venue.invalid',
      'warning',
      `paper/venue.yaml 读不出来：${venue.error}`,
      ['paper/venue.yaml'],
      'paper.venue',
      '按 venue/v1 改：venue、pages 必填，body_words 与 words_per_page 可选',
    ))
  }
  const spec = venue.spec
  const budget = spec === null ? undefined : { bodyWords: spec.bodyWords, wordsPerPage: spec.wordsPerPage }
  for (const card of loadCards().cards) {
    for (const file of await filesForCard(root, card.path)) {
      // A card describes prose: markdown headings or LaTeX sections. A YAML
      // contract file's shape is the job of its schema, and running the card
      // over it produced "no level-1 sections" for every comparison card, which
      // made the frame gate impossible to pass.
      if (!/\.(md|tex)$/.test(file)) continue
      if (ownedLater(file)) continue
      const text = await readText(root, file)
      if (text === null) continue
      checked.push(`card:${file}`)
      for (const issue of checkAgainstCard(file, text, card, budget === undefined ? {} : { budget })) {
        report(makeIssue(issue.code, issue.severity, issue.message, [file], 'writing_card', issue.fix))
      }
    }
  }
  // The venue states a page count; the paper can still be over it. That one is
  // a warning, not a gate: a draft over its budget is normal, and the human
  // decides what to cut.
  if (budget !== undefined && spec !== null) {
    const main = await readText(root, 'paper/main.tex')
    if (main !== null) {
      checked.push('paper.length')
      const words = docSections(main, 'paper/main.tex')
        .reduce((sum, section) => sum + measure(section.body, 'words'), 0)
      if (words > budget.bodyWords * 1.05) {
        warnings.push(makeIssue(
          'paper.length.over',
          'warning',
          `正文 ${String(words)} 词，投稿约束是 ${String(budget.bodyWords)} 词（${String(spec.pages)} 页 × ${String(budget.wordsPerPage)}）`,
          ['paper/main.tex', 'paper/venue.yaml'],
          'paper.length',
          '删材料，或把证明与细节移进附录；页数是硬的，节占比是软的',
        ))
      }
    }
  }

  // ── declared outputs: what a skill says it produces has to exist ──────────
  // The manifest is the only place that states what a stage hands over, and
  // until this check half of it was purely declarative: a skill could promise a
  // file nobody ever looked for. Only concrete paths are checked — a glob has to
  // match at least one file, a placeholder is skipped — because guessing what
  // `experiments/<id>` means would be worse than not checking.
  const reportedPaths = new Set<string>()
  for (const issue of [...errors, ...warnings]) for (const path of issue.paths) reportedPaths.add(path)
  for (const skill of loadCatalog().skills.values()) {
    // 技能清单还是旧七阶段名，先映射再比。
    const skillStage = normalizeStage(skill.stage)
    if (skillStage === undefined) continue
    if (stageOrder(input.stage) <= stageOrder(skillStage)) continue
    const missing: string[] = []
    for (const output of skill.outputs) {
      if (output.path.includes('<') || reportedPaths.has(output.path)) continue
      const found = output.path.includes('*')
        ? await filesForCard(root, output.path)
        : ((await readText(root, output.path)) === null ? [] : [output.path])
      if (found.length === 0) missing.push(output.path)
    }
    if (missing.length === 0) continue
    checked.push(`outputs:${skill.name}`)
    warnings.push(makeIssue(
      'outputs.missing',
      'warning',
      `${skill.name} 声明它产出 ${missing.join('、')}，但阶段过了之后这些文件不存在`,
      missing,
      'declared_outputs',
      '要么补上，要么把这条从技能清单里删掉——声明了不生成，就是没人管的那一类',
    ))
  }

  // ── vocabulary: a coined term has to be registered ────────────────────────
  // The feed does the work (the lexicon and the glossary arrive with the skill).
  // This is the cheap half: a word the document itself quoted is a word it is
  // using as a term, and a term nobody registered is a term each later section
  // will spell differently. Three occurrences, not one: a phrase quoted once is
  // emphasis, a phrase quoted three times is nomenclature.
  const glossary = readProjectGlossary(root)
  const registered = new Set(glossary.map((entry) => entry.term))
  const surveyForVocab = await readText(root, 'literature/survey.md')
  if (surveyForVocab !== null) {
    checked.push('vocabulary')
    if (glossary.length === 0) {
      warnings.push(makeIssue(
        'vocab.glossary.missing',
        'warning',
        '调研写完了，但 other/assets/glossary.md 不存在：这篇文章要用的 15–25 个词没有定下来',
        [GLOSSARY_PATH],
        'vocabulary',
        '先写用词表再写正文：概念（英文）｜用词｜一句定义。后面每个阶段都从这张表取词，没有它，同一个概念会有三种叫法',
      ))
    } else if (glossary.length < 8) {
      warnings.push(makeIssue(
        'vocab.glossary.thin',
        'warning',
        `用词表只有 ${String(glossary.length)} 个词，低于 8 个的下限`,
        [GLOSSARY_PATH],
        'vocabulary',
        '把这篇调研里真正的技术名词都收进来；表太薄，后面就得现造词',
      ))
    }
  }
  // Grounding: a term without a source is a term nobody vouches for. The
  // harvest is supposed to carry where each word appeared — a paper reference
  // or 全局词表 for a domain standard — and this is the one fact about the
  // table that can be checked mechanically.
  const unsourced = glossary.filter((entry) => entry.source === undefined || entry.source === '')
  if (glossary.length > 0 && unsourced.length > 0) {
    warnings.push(makeIssue(
      'vocab.source.missing',
      'warning',
      `术语库里有 ${String(unsourced.length)} 个词没有来源（论文名或全局词表）：${unsourced.slice(0, 6).map((entry) => entry.term).join('、')}`,
      [GLOSSARY_PATH],
      'vocabulary',
      '请注明术语所在论文和具体位置，或引用全局词表。',
    ))
  }

  // Quarantine: a term the prose uses as nomenclature (quoted and repeated)
  // must be licensed by the term base or by the coined table. The base is now
  // harvested whole rather than picked, so this finally has something real to
  // check against — with a 15-word table it was pure noise.
  const coined = readCoined(root)
  const licensed = new Set([...glossary.map((entry) => entry.term), ...coined.map((entry) => entry.term)])
  const unlicensed: string[] = []
  for (const file of TERM_AUDITED_FILES) {
    const text = await readText(root, file)
    if (text === null) continue
    unlicensed.push(...unlicensedTerms(root, text, licensed))
  }
  if (unlicensed.length > 0) {
    warnings.push(makeIssue(
      'vocab.coined.unlicensed',
      'warning',
      `正文反复使用、但既不在术语库也不在自创术语表的词：${unlicensed.join('、')}`,
      [GLOSSARY_PATH, COINED_PATH],
      'vocabulary',
      '要么它是真术语——进术语库并补来源；要么是现编的——进 other/assets/coined.md 并写清为什么已有词不够用',
    ))
  }

  // A word the human rejected outranks the term base: the base licenses a
  // concept, this list retires the spelling. Checked in the same prose files,
  // and reported with the count so a habit is visible as a habit.
  const rejected: string[] = []
  for (const file of TERM_AUDITED_FILES) {
    const text = await readText(root, file)
    if (text === null) continue
    rejected.push(...rejectedTermHits(root, text))
  }
  if (rejected.length > 0) {
    warnings.push(makeIssue(
      'vocab.term.rejected',
      'warning',
      `正文用了人类否掉的词：${rejected.join('、')}`,
      [REJECTED_PATH],
      'vocabulary',
      '这条只是内容提醒，不挡门禁：能换就换成词表里的写法或英文原词，并把替换写进 rejected-terms.md',
    ))
  }

  // Coined rows must say why. A coinage without a reason is a habit, not a need.
  const bareCoined = coined.filter((entry) => entry.why.length < 10).map((entry) => entry.term)
  if (bareCoined.length > 0) {
    warnings.push(makeIssue(
      'vocab.coined.bare',
      'warning',
      `自创术语表里有 ${String(bareCoined.length)} 条没写清「为什么已有词不够用」：${bareCoined.slice(0, 6).join('、')}`,
      [COINED_PATH],
      'vocabulary',
      '每条写一句为什么；写不出来的，说明已有词够用，删掉这行改用术语库里的词',
    ))
  }

  // vocab.metaphor (a 19-word carrier list: 会计/账本/墓地/…) was removed the
  // same week it landed. It was a keyword checker: it caught 「效果级账本」
  // only because 账本 happened to be on the list, and any new coinage walked
  // past it. The class abstraction lives on the feed side — the lexicon says
  // what things are called, the glossary says what this project calls them,
  // and coining costs a row. Old documents keep their coinages; nothing hunts
  // them retroactively.

  // A word the project marked as belonging to the field is a nomination for the
  // global table. Promotion is the human's; this only keeps the list visible so
  // an accepted word does not stay buried in one project's glossary.
  const nominated = glossary.filter((entry) => entry.scope === 'field').map((entry) => entry.term)
  if (nominated.length > 0) {
    warnings.push(makeIssue(
      'vocab.promote',
      'warning',
      `这些词在用词表里标成「领域」范围，等着进全局词库：${nominated.slice(0, 8).join('、')}`,
      [GLOSSARY_PATH],
      'vocabulary',
      '攒够一批就由人加进 lexicon/cs-security-ai.yaml（慢，但别一直挂在项目里）；不值得进全局的，把范围改回「本项目」',
    ))
  }

  // The glossary grows as the research does, so "unused" is judged against
  // every prose artifact, not just the survey: a word coined at the writing
  // stage is used if the paper uses it.
  // Every prose artifact counts, not just the five fixed paths: a word coined
  // at the experiment stage (used in the verdict) is used, and a table that
  // ignores the verdict would call it dead weight.
  const prosePatterns = [
    'literature/survey.md', 'literature/novelty.md', 'plan.md',
    'paper/main.tex', 'experiments/*/verdict.md', 'reviews/*/review.md', 'reviews/*/comments.md',
  ]
  let usedText = ''
  for (const pattern of prosePatterns) {
    for (const file of await filesForCard(root, pattern)) {
      const text = await readText(root, file)
      if (text !== null) usedText += `${text}\n`
    }
  }
  const unusedWords = glossary.filter(entry => !entry.historical).map((entry) => entry.term).filter((term) => usedText !== '' && !usedText.includes(term))
  if (usedText !== '' && glossary.length > 0 && unusedWords.length > 0) {
    warnings.push(makeIssue(
      'vocab.term.unused',
      'warning',
      `用词表里有 ${String(unusedWords.length)} 个词在调研正文里一次都没出现：${unusedWords.slice(0, 6).join('、')}`,
      [GLOSSARY_PATH],
      'vocabulary',
      '请核对正文用词。仅供复核旧实验的术语可在范围列标为历史。',
    ))
  }

  // ── 被放弃的路线：只留教训，不留产物 ─────────────────────────────────────
  // A retired route is one entry in the lesson ledger: what was tried, why it
  // died, what condition would revive it, and the files are gone. Retirement is
  // an explicit act (`research_retire`), not a consequence of going back a
  // stage; a rollback moves the stage and leaves the files alone, so these
  // checks no longer count stage.back events.
  const events = await readEvents(root, 4000)
  // ── 会话交接：上一轮的记忆不能烂在上一轮 ──────────────────────────────────
  // 交接是每段门禁的必交产物；审计能说的是盘上那份还对不对得上项目。
  // 落后者比没有更贵，因为下一个会话会照着它干活，所以落后是 error。
  checked.push('handoff')
  const handoffRead = await readHandoff(root)
  if (handoffRead.errors.length > 0) {
    warnings.push(makeIssue(
      'handoff.invalid',
      'warning',
      `handoff.md 读不出来：${handoffRead.errors.join('；')}`,
      [HANDOFF_PATH],
      'handoff',
      '按 cards/handoff.yaml 重写：frontmatter 写 at / stage / plan_version，正文三节「现在在哪 / 下一步 / 悬而未决与坑」',
    ))
  } else if (handoffRead.handoff !== null) {
    const age = handoffAge(handoffRead.handoff, {
      stage: input.stage,
      planVersion: input.plan.version,
      events: events.events,
      total: events.total,
    })
    if (age.stale) {
      errors.push(makeIssue(
        'handoff.stale',
        'error',
        `交接已经落后：${age.reasons.join('；')}`,
        [HANDOFF_PATH],
        'handoff',
        '收工前用 /ros-session 重写一份；下一个会话开工先读它，读到的必须是现在',
      ))
    }
  } else if (events.total >= 30) {
    warnings.push(makeIssue(
      'handoff.missing',
      'warning',
      `项目已经有 ${String(events.total)} 条事件，还没有 handoff.md：下一个会话只能从文件重新推断上下文`,
      [HANDOFF_PATH],
      'handoff',
      '用 /ros-session 记一份交接：三节，一页以内',
    ))
  }
  if (input.lessons.legacy) {
    checked.push('lesson.legacy')
    warnings.push(makeIssue(
      'lesson.legacy',
      'warning',
      `教训账还是旧格式（${LEGACY_REJECTIONS_PATH}）：内容能读，但没有 retired_plan 与 salvaged`,
      [LEGACY_REJECTIONS_PATH, LESSONS_PATH],
      'lesson.migrate',
      '跑 /ros-project rebuild：把旧的否决逐条转成教训，补上它淘汰时的方案版本和碎片去向；旧文件随后删除',
    ))
  }
  if (input.lessons.parseErrors > 0) {
    checked.push('lesson.parse')
    errors.push(makeIssue(
      'lesson.parse.error',
      'error',
      `教训账有 ${String(input.lessons.parseErrors)} 条读不出来：带不进下一轮的教训等于没写`,
      [input.lessons.legacy ? LEGACY_REJECTIONS_PATH : LESSONS_PATH],
      'lesson.parse',
      '修成合法 YAML；一条教训读不出来，这条路线下次就会被重新讨论一遍',
    ))
  }
  // ── scheduling: a duration is evidence only when a run produced it ───────
  // "Survey needs three days", "21 days left, so drop ACE" - the model estimates
  // human pacing for work it does itself. A duration is allowed only as an
  // extrapolation from a recorded run, and then it has to say so.
  const DURATION = /(\d+\s*(?:天|日|周|星期|个月|月|小时)|几周|两周|三周|数周|一周|来不及|时间不够|工期|截稿)/
  const SCHEDULE = /(放弃|不做|只能|安排|排期|优先|砍|缩减|退出|剔除|推迟|先做|后做|可行性|排进)/
  const MEASURED = /(run\.yaml|wall_seconds|实测|上次|已有记录|历史运行|本次运行|\d+\s*(?:秒|s\b)|cost)/i
  // 每个阶段的产物都扫，避免规则只对某一段生效：方案/调研/查新（frame）、
  // 判决（prove）、论文与评审（present）。prereg 的 `budget` 故意豁免：
  // 冻结过的 prereg 是承诺，预算数字属于实验本身。
  const scheduled: [string, string][] = []
  const scan = async (relative: string): Promise<void> => {
    scheduled.push([relative, (await readText(root, relative)) ?? ''])
  }
  await scan('plan.md')
  await scan('literature/survey.md')
  await scan('literature/novelty.md')
  await scan('paper/main.tex')
  for (const id of await listDirs(root, 'experiments')) await scan(`experiments/${id}/verdict.md`)
  for (const round of await listDirs(root, 'reviews')) {
    await scan(`reviews/${round}/review.md`)
    await scan(`reviews/${round}/comments.md`)
    await scan(`reviews/${round}/responses.yaml`)
  }
  for (const [relative, text] of scheduled) {
    if (text.trim() === '') continue
    const body = splitFrontmatter(text).body
    const offending = body
      .split(/(?<=[。！？；\n])/)
      .map((line) => line.trim())
      .filter((line) => line !== '' && DURATION.test(line) && SCHEDULE.test(line) && !MEASURED.test(line))
    if (offending.length === 0) continue
    checked.push('schedule.reasoning')
    warnings.push(makeIssue(
      'plan.calendar_schedule',
      'warning',
      `${relative} 用工期做安排或取舍：${offending[0].slice(0, 60)}`,
      [relative],
      `schedule:${relative}`,
      '排期是人类的事。要写时长，只能从已有运行外推并写出依据（例如 run.yaml 的 wall_seconds × 实验个数）；否则改写资源量。',
    ))
  }

  // ── structure budget: root-level Markdown that is not a contract file ────
  const rootEntries = await readdir(root, { withFileTypes: true }).catch(() => [])
  // 迁移中的项目可能还留着 route-card.md，但它不再是活动文档；根目录豁免
  // plan.md、会话交接与框架写的项目说明。
  const allowedRootDocs = new Set(['README.md', 'plan.md', 'handoff.md', 'AGENTS.md', 'CLAUDE.md'])
  const index = await readYaml(root, 'other/index.yaml')
  if (asArray(index?.entries).filter(isRecord).some(entry => asArray(entry.sources).includes('route-card.md'))) {
    allowedRootDocs.add('route-card.md')
  }
  const strayDocs = rootEntries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md') && !allowedRootDocs.has(entry.name))
    .map((entry) => entry.name)
  if (strayDocs.length > 0) {
    warnings.push(makeIssue(
      'structure.stray_doc',
      'warning',
      `项目根有多余 Markdown：${strayDocs.join('、')}`,
      strayDocs,
      'structure',
      '合并进 plan.md 或 other/index.yaml，或删除；活动文档只有 plan.md 与 other 清单',
    ))
  }

  // ── claims ────────────────────────────────────────────────────────────────
  const claimsFile = await readYaml(root, 'claims/claims.yaml')
  const claims = asArray(claimsFile?.claims).filter(isRecord)
  counts.claims = claims.length
  counts.supported = claims.filter((claim) => claim.status === 'supported').length
  if (atLeast('idea') && claims.length > 0) {
    checked.push('claim.evidence')
    const experimentIds = new Set(await listDirs(root, 'experiments'))
    const knownClaims = new Set(claims.map((claim) => (typeof claim.id === 'string' ? claim.id : '')).filter((id) => id !== ''))
    const bibText = await readText(root, 'paper/references.bib')
    const bib = bibText === null ? null : parseBib(bibText)
    for (const claim of claims) {
      const id = typeof claim.id === 'string' ? claim.id : '(未命名)'
      const status = typeof claim.status === 'string' ? claim.status : ''
      const evidence = asArray(claim.evidence).filter(isRecord)
      if (status === 'supported' && evidence.length === 0) {
        report(makeIssue(
          'claim.supported.no_support',
          atLeast('experiment') ? 'error' : 'warning',
          `claim ${id} 标为 supported，但 evidence 为空`,
          ['claims/claims.yaml'],
          `claim:${id}`,
          `给 ${id} 加一条真实 evidence（experiment/paper），或把 status 改回 pending`,
        ))
      }
      let hasSupport = false
      const supporting: string[] = []
      for (const item of evidence) {
        const kind = typeof item.kind === 'string' ? item.kind : ''
        const ref = typeof item.ref === 'string' ? item.ref : ''
        if (kind === 'experiment') {
          const experimentId = idFromExperimentRef(ref)
          if (experimentId === null || !experimentIds.has(experimentId)) {
            errors.push(makeIssue(
              'claim.evidence.unresolved',
              'error',
              `claim ${id} 的 experiment evidence 指向不存在的实验：${ref || '(空)'}`,
              ['claims/claims.yaml'],
              `claim:${id}`,
              `把 ref 改成存在的 experiments/<id>/...，或删除这条 evidence`,
            ))
            continue
          }
          const verdict = await readVerdict(root, experimentId)
          if (verdict === null) {
            errors.push(makeIssue(
              'claim.evidence.unresolved',
              'error',
              `claim ${id} 的实验 ${experimentId} 还没有 verdict.md`,
              ['claims/claims.yaml', `experiments/${experimentId}/verdict.md`],
              `claim:${id}`,
              `先让 ros-prove 写 verdict，再回写 claim`,
            ))
          } else if (verdict.verdict === 'support') {
            hasSupport = true
            supporting.push(experimentId)
          } else if (status === 'supported') {
            report(makeIssue(
              'claim.supported.no_support',
              atLeast('experiment') ? 'error' : 'warning',
              `claim ${id} 标为 supported，但 ${experimentId} 的 verdict 是 ${verdict.verdict || '未写'}`,
              ['claims/claims.yaml', `experiments/${experimentId}/verdict.md`],
              `claim:${id}`,
              `把 ${id} 改成 refuted/uncertain，或补一个 support 的实验`,
            ))
          }
        } else if (kind === 'paper') {
          const resolution = bib === null ? { ok: false } : resolveCiteRef(ref, bib)
          if (!resolution.ok) {
            // Before the paper exists, an unchecked citation is a to-do. Once the
            // paper is being written, an unresolved one is a claim resting on a
            // source nobody can open.
            report(makeIssue(
              'claim.evidence.literature_unchecked',
              atLeast('writing') ? 'error' : 'warning',
              `claim ${id} 的 paper evidence 未能在 references.bib 中核验：${ref || '(空)'}`,
              ['claims/claims.yaml', 'paper/references.bib'],
              `claim:${id}`,
              `在 references.bib 补上该文献，或把 ref 写成 arxiv:/doi:`,
            ))
          }
        } else if (kind === 'analysis' && ref !== '' && /^[A-Za-z0-9._/-]+$/.test(ref) && !(await exists(root, ref))) {
          warnings.push(makeIssue(
            'claim.evidence.unresolved',
            'warning',
            `claim ${id} 的 analysis 证据文件不存在：${ref}`,
            ['claims/claims.yaml'],
            `claim:${id}`,
            `把 ref 指向 other/ 或项目内真实文件`,
          ))
        }
      }
      // ── 支撑集：一条 claim 挂在哪些文件上，那些文件还是不是当前版本 ──────────
      // Claim-level invalidation: when the evidence a claim rests on went stale or
      // changed, the claim is what has to be re-confirmed, not the whole project.
      // `contested` is the only honest status for that state, and it blocks 成稿.
      if (status === 'supported' || status === 'contested') {
        const staleSupport: string[] = []
        for (const item of evidence) {
          const ref = typeof item.ref === 'string' ? item.ref.trim() : ''
          const artifact = typeof item.artifact === 'string' && item.artifact.trim() !== ''
            ? item.artifact.trim()
            : ref
          if (artifact === '' || !artifact.includes('/')) continue
          const based = await basedOnPlan(root, artifact)
          const declared = typeof item.sha256 === 'string' ? item.sha256 : ''
          if (declared !== '') {
            const text = await readText(root, artifact)
            if (text !== null && sha256Text(text) !== declared.toLowerCase()) {
              errors.push(makeIssue(
                'claim.support.hash_mismatch',
                'error',
                `claim ${id} 的支撑 ${artifact} 内容变了（哈希不符）：这条主张还挂在旧版本上`,
                ['claims/claims.yaml', artifact],
                `claim:${id}`,
                `重读 ${artifact}，确认结论仍成立后更新 sha256；不成立就把 status 改成 contested 或 refuted`,
              ))
            }
          }
          if (input.plan.version !== null && based !== null && based < input.plan.version) {
            staleSupport.push(`${artifact}（v${String(based)}→v${String(input.plan.version)}）`)
          }
        }
        const scopedHistory = claimsFile?.based_on_plan === input.plan.version &&
          typeof claim.scope === 'string' && claim.scope.trim() !== ''
        if (staleSupport.length > 0 && status === 'supported' && !scopedHistory) {
          warnings.push(makeIssue(
            'claim.support.stale',
            'warning',
            `claim ${id} 的支撑基于旧版方案：${staleSupport.join('、')}；证据保留它产生时的版本是正常的，主张本身要按当前方案重新声明；引用时写明数字来自哪一版实验`,
            ['claims/claims.yaml', ...staleSupport.map((item) => item.split('（')[0] ?? item)],
            `claim:${id}`,
            '核对旧实验适用的条件，明确 scope 后再按当前方案重签主张。仍需重做时标为 contested。',
          ))
        }
        if (status === 'contested' && input.stage === 'present') {
          errors.push(makeIssue(
            'claim.contested',
            'error',
            `claim ${id} 是 contested：它的支撑在被重做，带着这条主张进成稿就是把没定的结论写进论文`,
            ['claims/claims.yaml'],
            `claim:${id}`,
            '重做完把 status 定成 supported/refuted，或写清为什么这条主张不进这一版论文',
          ))
        }
      }

      // "Stable" and "general" are claims about variance; one seed cannot support
      // them. Say single-seed, or run a second one.
      const claimText = typeof claim.text === 'string' ? claim.text : ''
      if (status === 'supported' && supporting.length > 0 && /稳定|通用|鲁棒|泛化|robust|generali[sz]/i.test(claimText)) {
        let maxSeeds = 0
        for (const experimentId of supporting) {
          const run = await readYaml(root, `experiments/${experimentId}/run.yaml`)
          const seeds = reportedSeeds(run).length
          maxSeeds = Math.max(maxSeeds, seeds)
        }
        if (maxSeeds <= 1) {
          warnings.push(makeIssue(
            'claim.generality.unsupported',
            'warning',
            `claim ${id} 用了"稳定/通用"一类措辞，但支撑它的实验没有记录多个不同的 seed（${supporting.join('、')}）`,
            ['claims/claims.yaml', ...supporting.map((experimentId) => `experiments/${experimentId}/run.yaml`)],
            `claim:${id}`,
            '把措辞收窄到单 seed 范围，或补第二个 seed 再声称稳定性。',
          ))
        }
      }
      // A claim supported only by literature or by a note the AI wrote itself has
      // no verdict behind it. Those are the two kinds of evidence a lazy pass
      // reaches for, because neither requires running anything.
      if (status === 'supported' && atLeast('experiment') && !evidence.some((item) => item.kind === 'experiment')) {
        errors.push(makeIssue(
          'claim.supported.no_verdict',
          'error',
          `claim ${id} 标为 supported，但没有任何 verdict 支撑（证据只有 literature/analysis）`,
          ['claims/claims.yaml'],
          `claim:${id}`,
          `给 ${id} 挂一个 support 的实验判决，或把 status 改回 pending；文献不能证明你的主张成立。`,
        ))
      }
      counts[`claim.${status || 'unknown'}`] = (counts[`claim.${status || 'unknown'}`] ?? 0) + 1
    }
    counts.claimsKnown = knownClaims.size
  }

  // ── experiments: id consistency, verdict presence, run manifest ───────────
  const experimentIds = await listDirs(root, 'experiments')
  counts.experiments = experimentIds.length
  if (atLeast('experiment')) {
    checked.push('experiment.identity')
    checked.push('run.verify')
    for (const id of experimentIds) {
      const resultsText = await readText(root, `experiments/${id}/results.json`)
      let results: Record<string, unknown> | null = null
      if (resultsText !== null) {
        try {
          const parsed: unknown = JSON.parse(resultsText)
          results = isRecord(parsed) ? parsed : null
        } catch {
          results = null
        }
      }
      const verdict = await readVerdict(root, id)
      if (results !== null) {
        const metrics = isRecord(results.metrics) ? results.metrics : {}
        const denominators = isRecord(results.denominators) ? results.denominators : {}
        const prereg = await readYaml(root, `experiments/${id}/prereg.yaml`)
        const kind = prereg?.experiment_type
        const definitions = isRecord(results.metric_definitions) ? results.metric_definitions : {}
        const positive = (n: unknown) => (typeof n === 'number' || typeof n === 'string') && Number.isFinite(Number(n)) && Number(n) > 0
        const population = ['total', 'n', 'calls', 'samples', 'tasks', 'population']
          .some(key => positive(denominators[key]))
        const keys = Object.entries(metrics).flatMap(([name, value]) =>
          isRecord(value) && Object.keys(value).length ? Object.keys(value).map(metric => name + '.' + metric) : [name])
        const missing = keys.filter(key => {
          const definition = definitions[key]
          if (!isRecord(definition)) return !population && !positive(denominators[key])
          if (definition.kind === 'count' || definition.kind === 'duration') return false
          const ref = definition.denominator
          return typeof ref !== 'string' || !ref.startsWith('denominators.') ||
            !positive(denominators[ref.slice('denominators.'.length)])
        })
        if (missing.length > 0) {
          warnings.push(makeIssue(
            'results.denominator.missing',
            'warning',
            `实验 ${id} 的 metrics 没有分母：${missing.join('、')}`,
            [`experiments/${id}/results.json`],
            `results:${id}`,
            '在 results.json 加 denominators（每个 metric 的 n/测试样本数）；分母决定结论能走多远',
          ))
        }
        const twinned = Object.keys(metrics).filter((key) => key.startsWith('baseline_') && Number.isFinite(metrics[key]) && Number.isFinite(metrics[key.slice('baseline_'.length)]))
        const paired = asArray(results.comparisons).filter(isRecord).some(pair => {
          const { method, baseline, metric } = pair
          if (typeof method !== 'string' || typeof baseline !== 'string' || method === baseline ||
              typeof metric !== 'string') return false
          const a = metrics[method]
          const b = metrics[baseline]
          return isRecord(a) && isRecord(b) && Number.isFinite(a[metric]) && Number.isFinite(b[metric])
        })
        const needsBaseline = kind !== 'collection' && kind !== 'feasibility' &&
          (results.negative !== true || kind === 'comparison' || kind === 'ablation')
        if (!twinned.length && !paired && needsBaseline) {
          warnings.push(makeIssue(
            'results.baseline.missing',
            'warning',
            `实验 ${id} 缺少可核对的成对基线`,
            [`experiments/${id}/results.json`],
            `results:${id}`,
            '请提供成对指标，或用 comparisons 指明方法、基线和共同指标。',
          ))
        }
      }
      if (verdict !== null && verdict.positiveSignal !== null && verdict.nextChange !== 'minimal_reproduction' &&
          !(['config', 'implementation', 'scoring', 'stop'].includes(verdict.nextChange) && verdict.nextDetail && verdict.evidence.length)) {
        warnings.push(makeIssue(
          'verdict.positive_signal.unfollowed',
          'warning',
          `实验 ${id} 报了局部正例，但 next_change=${verdict.nextChange || '未写'}，不是 minimal_reproduction`,
          [`experiments/${id}/verdict.md`],
          `verdict:${id}`,
          '写出最小复现步骤。若先核查配置、实现、评分或决定停止，写明依据和 next_detail。',
        ))
      }
      if (results !== null && typeof results.experiment === 'string' && results.experiment !== id) {
        errors.push(makeIssue(
          'experiment.id.mismatch',
          'error',
          `results.json 的 experiment=${results.experiment} 与目录 ${id} 不一致`,
          [`experiments/${id}/results.json`],
          `experiment:${id}`,
          `把 results.json 的 experiment 改成 ${id}`,
        ))
      }
      if (verdict !== null && verdict.experiment !== id) {
        errors.push(makeIssue(
          'experiment.id.mismatch',
          'error',
          `verdict.md 的 experiment=${verdict.experiment} 与目录 ${id} 不一致`,
          [`experiments/${id}/verdict.md`],
          `experiment:${id}`,
          `把 verdict.md 的 experiment 改成 ${id}`,
        ))
      }
      if (results !== null && verdict === null) {
        warnings.push(makeIssue(
          'experiment.verdict.missing',
          'warning',
          `实验 ${id} 有 results.json，但还没有 verdict.md`,
          [`experiments/${id}/verdict.md`],
          `experiment:${id}`,
          `让 ros-prove 写判决，不要只留结果`,
        ))
      }
      const verdictRead = await readVerdict(root, id)
      if (verdictRead !== null) {
        for (const path of verdictRead.evidence) {
          if (await exists(root, path)) continue
          // A verdict that points at a file nobody can open is an opinion with a
          // citation-shaped string in it. That is the one thing attribution
          // evidence exists to prevent, so it is an error, not a nag.
          errors.push(makeIssue(
            'verdict.evidence_missing',
            'error',
            `实验 ${id} 的判决引用了不存在的证据文件：${path}`,
            [`experiments/${id}/verdict.md`, path],
            `verdict:${id}`,
            '把路径改成真实文件，或删掉这条归因证据。',
          ))
        }
      }
      // ── 种子预算 ──────────────────────────────────────────────────────────
      // 默认一个 seed，多跑要有一条裁决付钱。run.yaml 里光写数字，就是花了没人
      // 答应过的算力，所以许可必须指回裁决 id。
      const runDoc = await readYaml(root, `experiments/${id}/run.yaml`)
      // The result has to be the output of the run. A results.json that no
      // recorded command produced was typed, not measured — and the hashes in
      // run.yaml are the only place that distinction is visible.
      const runOutputs = asArray(runDoc?.outputs)
        .filter(isRecord)
        .map((row) => (typeof row.path === 'string' ? row.path.trim() : ''))
      if (results !== null && runDoc !== null && !runOutputs.includes(`experiments/${id}/results.json`)) {
        errors.push(makeIssue(
          'run.results_untracked',
          'error',
          `实验 ${id} 的 results.json 不在 run.yaml 的 outputs 里：结果不是一次记录过的运行产生的`,
          [`experiments/${id}/run.yaml`, `experiments/${id}/results.json`],
          `run:${id}`,
          '把 results.json 加进 run.yaml 的 outputs 并写真实 sha256；或重新执行脚本，让脚本产出结果。',
        ))
      }
      const tracked = runOutputs.includes(`experiments/${id}/results.json`) && results?.experiment === id
      const seeds = new Set([...reportedSeeds(runDoc), ...reportedSeeds(tracked ? results : null)])
      const seedCount = seeds.size
      if (runDoc && !seedCount) {
        warnings.push(makeIssue(
          'run.seeds.unknown',
          'warning',
          `实验 ${id} ${runDoc.exit_code === 0 ? '未记录实际种子' : '缺少实际种子记录，无法从退出码判断是否派发'}`,
          [`experiments/${id}/run.yaml`],
          `seeds:${id}`,
          '请核对执行回执。预注册只说明计划用量，不能据此补写实际种子。',
        ))
      }
      if (runDoc && seedCount > 1) {
        const permit = typeof runDoc.seed_permit === 'string' ? runDoc.seed_permit.trim() : ''
        if (!permitsSeeds(input.rulings, permit, id, seedCount)) {
          errors.push(makeIssue(
            'run.seeds.unauthorized',
            'error',
            `实验 ${id} 用了 ${String(seedCount)} 个种子，但 run.yaml 里没有可追溯的 seed_permit（裁决 id）`,
            [`experiments/${id}/run.yaml`, 'rulings/rulings.yaml'],
            `seeds:${id}`,
            `默认单 seed。要多种子，请研究者确认预算并记录「允许实验 ${id} 使用至多 ${seedCount} 个种子」，在新实验的预注册中写 seed_permit: R-00x${permit === '' ? '' : `（现在是 ${permit}，未找到匹配实验和预算的有效裁决）`}。`,
          ))
        }
      }
      // Cost is part of the record: an experiment nobody priced cannot be budgeted.
      if (runDoc !== null && !isRecord(runDoc.cost)) {
        warnings.push(makeIssue(
          'run.cost.missing',
          'warning',
          `实验 ${id} 的 run.yaml 没有记录成本（耗时/调用次数）`,
          [`experiments/${id}/run.yaml`],
          `run:${id}`,
          '写 cost: {wall_seconds, api_calls}；下一轮预算才有依据。',
        ))
      }
      const run = await verifyRun(root, id)
      if (run.present) counts.runs = (counts.runs ?? 0) + 1
      if (results !== null && !run.present) {
        warnings.push(makeIssue(
          'run.missing',
          'warning',
          `实验 ${id} 有结果但没有 run.yaml（命令/环境/哈希不可追溯）`,
          [`experiments/${id}/run.yaml`],
          `run:${id}`,
          '让 ros-prove 补 run.yaml（命令、环境、输入输出 sha256）',
        ))
      }
      if (run.present && !run.verified) {
        // Two codes, two call sites: a rule id the counting script cannot see is
        // a rule nobody can enumerate. `run.invalid` is a malformed manifest,
        // `run.hash_mismatch` is a manifest whose files no longer match.
        const invalid = run.errors.some((error) => /schema|缺失|必须|不是|experiment=|不在 experiments/.test(error))
        for (const error of run.errors) {
          const message = `实验 ${id} 的 run.yaml 未通过：${error}`
          const paths = [`experiments/${id}/run.yaml`]
          const requirement = `run:${id}`
          const fix = '修正 run.yaml，或重新生成哈希；不要手改已记录的结果'
          if (invalid) errors.push(makeIssue('run.invalid', 'error', message, paths, requirement, fix))
          else errors.push(makeIssue('run.hash_mismatch', 'error', message, paths, requirement, fix))
        }
      }
      for (const warning of run.warnings) {
        warnings.push(makeIssue('run.unchecked', 'warning', `实验 ${id}：${warning}`, [`experiments/${id}/run.yaml`], `run:${id}`, '检查该文件是否可哈希'))
      }
    }
  }

  if (atLeast('experiment')) {
    const verdicts = await Promise.all(experimentIds.map((id) => readVerdict(root, id)))
    const known = verdicts.filter((item): item is VerdictRead => item !== null)
    if (known.length >= 2 && known.every((item) => item.verdict === 'uncertain')) {
      warnings.push(makeIssue(
        'verdict.all_uncertain',
        'warning',
        `全部 ${String(known.length)} 个实验判决都是 uncertain；没有一条结论被推进`,
        experimentIds.map((id) => `experiments/${id}/verdict.md`),
        'verdict',
        '给每个 uncertain 指名一个能定案的诊断，或明确停止该主张；不要用不确定代替判决',
      ))
    }
  }

  // ── prereg 冻结 ───────────────────────────────────────────────────────────
  // 没有审批了，所以 prereg 自带冻结：去掉 `status`、`frozen` 后的内容哈希。
  // 哈希就是承诺本身；冻结后哈希变了，说明判据被事后改过。
  if (atLeast('plan')) {
    checked.push('prereg.freeze')
    for (const id of experimentIds) {
      const relative = `experiments/${id}/prereg.yaml`
      const parsed = await readYaml(root, relative)
      if (parsed === null) continue
      const frozen = isRecord(parsed.frozen) ? parsed.frozen : null
      const expected = frozen !== null && typeof frozen.sha256 === 'string' ? frozen.sha256 : ''
      const hasResults = await exists(root, `experiments/${id}/results.json`)
      const hasVerdict = await exists(root, `experiments/${id}/verdict.md`)
      if (expected === '') {
        // Running before freezing makes the result unfalsifiable: the threshold
        // could have been chosen after seeing the numbers.
        if (hasResults || hasVerdict) {
          errors.push(makeIssue(
            'prereg.unfrozen',
            'error',
            `实验 ${id} 的 prereg 没有 frozen.sha256，但已经有 results/verdict：先冻结再跑`,
            [relative, `experiments/${id}/results.json`],
            `prereg:${id}`,
            '先写定预测与判据，冻结哈希，再执行；已经跑过的结果要标明是探索性运行，不得写进 verdict',
          ))
        }
        continue
      }
      const actual = canonicalYamlHash(parsed, ['status', 'frozen'])
      if (actual !== expected) {
        errors.push(makeIssue(
          'prereg.modified',
          'error',
          `实验 ${id} 的 prereg 在冻结后被修改（哈希不符）`,
          [relative],
          `prereg:${id}`,
          '恢复冻结时的内容。改判据就新开一个实验 id；确需原地改，由人手工改文件并写一条裁决说明，旧判决保留',
        ))
      }
    }
  }

  // ── claims-map ────────────────────────────────────────────────────────────
  if (atLeast('writing')) {
    checked.push('claims_map')
    const map = await readYaml(root, 'paper/claims-map.yaml')
    if (map !== null) {
      const known = new Set(claims.map((claim) => (typeof claim.id === 'string' ? claim.id : '')).filter((id) => id !== ''))
      const mapped = new Set<string>()
      for (const row of asArray(map.claims).filter(isRecord)) {
        const id = typeof row.claim === 'string' ? row.claim : ''
        if (id !== '') mapped.add(id)
        if (id !== '' && !known.has(id)) {
          errors.push(makeIssue(
            'claims_map.claim_missing',
            'error',
            `claims-map 引用了不存在的 claim：${id}`,
            ['paper/claims-map.yaml', 'claims/claims.yaml'],
            `claim:${id}`,
            `把 ${id} 加进 claims/claims.yaml，或从 claims-map 删掉`,
          ))
        }
        for (const figure of asStrings(row.figures)) {
          const candidates = figure.includes('/') ? [figure] : [`paper/figures/${figure}`, `experiments/${figure}`]
          let found = false
          for (const candidate of candidates) {
            if (isInside(root, candidate) && await exists(root, candidate)) {
              found = true
              break
            }
          }
          if (!found) {
            errors.push(makeIssue(
              'claims_map.figure_missing',
              'error',
              `claims-map 的图不存在：${figure}`,
              ['paper/claims-map.yaml'],
              'claims-map',
              '先生成图，或把 figure 路径改成真实文件',
            ))
          }
        }
      }
      // A claim with a verdict but no section is a result the paper never says.
      for (const claim of claims) {
        const id = typeof claim.id === 'string' ? claim.id : ''
        const status = typeof claim.status === 'string' ? claim.status : ''
        if (id === '' || mapped.has(id)) continue
        if (status !== 'supported' && status !== 'refuted') continue
        warnings.push(makeIssue(
          'claims_map.claim_unmapped',
          'warning',
          `claim ${id}（${status}）没有落到任何章节：claims-map 里没有它`,
          ['paper/claims-map.yaml', 'claims/claims.yaml'],
          `claim:${id}`,
          `在 claims-map 里给它安排章节，或明确说明为什么不写进论文`,
        ))
      }
      // The paper's section set is the author's, not the card's. What is
      // checkable is that the mapping points at sections that exist: a claim
      // mapped to "Experiments" in a paper with no such section is a claim the
      // paper does not actually carry.
      const mainTex = await readText(root, 'paper/main.tex')
      if (mainTex !== null) {
        const present = new Set(docSections(mainTex, 'paper/main.tex').map((section) => normalizeHeading(section.title)))
        const named = new Set<string>()
        for (const row of asArray(map.claims).filter(isRecord)) {
          for (const name of asStrings(row.sections)) named.add(name)
        }
        const missingSections = [...named].filter((name) => !present.has(normalizeHeading(name)))
        if (missingSections.length > 0) {
          errors.push(makeIssue(
            'claims_map.section_missing',
            'error',
            `claims-map 把主张挂到这些章节上，正文里找不到同名小节：${missingSections.join('、')}`,
            ['paper/claims-map.yaml', 'paper/main.tex'],
            'claims-map',
            '按正文的实际标题改 claims-map，或在正文里补上这一节；名字不必照卡，但要是一个真的 \\section',
          ))
        }
      }
    }
  }

  // ── citations ─────────────────────────────────────────────────────────────
  if (atLeast('writing')) {
    checked.push('citation')
    const mainTex = await readText(root, 'paper/main.tex')
    if (mainTex !== null) {
      const keys = extractCiteKeys(mainTex)
      counts.citations = keys.length
      const bibText = await readText(root, 'paper/references.bib')
      if (keys.length > 0 && bibText === null) {
        for (const key of keys.slice(0, 20)) {
          errors.push(makeIssue(
            'citation.undefined',
            'error',
            `\\cite{${key}} 没有 references.bib`,
            ['paper/main.tex', 'paper/references.bib'],
            `citation:${key}`,
            '从 Zotero/Overleaf 导出 paper/references.bib，或删除该引用',
          ))
        }
        warnings.push(makeIssue(
          'bib.missing',
          'warning',
          '论文有引用，但还没有 paper/references.bib',
          ['paper/references.bib'],
          'citation',
          '导出 BibTeX 后重新核对',
        ))
      } else if (bibText !== null) {
        const bib = parseBib(bibText)
        counts.bibEntries = bib.entries.size
        for (const error of bib.errors) {
          warnings.push(makeIssue('bib.parse_error', 'warning', error, ['paper/references.bib'], 'citation', '修正 BibTeX 条目'))
        }
        for (const key of keys) {
          if (!bib.entries.has(key)) {
            errors.push(makeIssue(
              'citation.undefined',
              'error',
              `\\cite{${key}} 不在 references.bib 中`,
              ['paper/main.tex', 'paper/references.bib'],
              `citation:${key}`,
              `补上 ${key} 的 BibTeX 条目，或删掉这个引用`,
            ))
          }
        }
        const unused = [...bib.entries.keys()].filter((key) => !keys.includes(key)).slice(0, 20)
        if (unused.length > 0) {
          warnings.push(makeIssue(
            'citation.unused',
            'warning',
            `references.bib 有未引用条目：${unused.join('、')}`,
            ['paper/references.bib'],
            'citation',
            '删除未引用条目，或确认它们用于附录/补充材料',
          ))
        }
      }
    }
  }

  // ── content-layer conventions ─────────────────────────────────────────────
  // The workbench renders figures only when the paper gives them a caption and
  // the method flow only when method.md declares one. Neither is a contract
  // requirement, but a silently empty card is worse than a warning.
  if (atLeast('writing')) {
    checked.push('figure.caption')
    const mainTexForFigures = await readText(root, 'paper/main.tex')
    if (mainTexForFigures !== null && /\\begin\{figure\*?\}/.test(mainTexForFigures)) {
      if (!/\\caption\{/.test(mainTexForFigures)) {
        warnings.push(makeIssue(
          'paper.caption.missing',
          'warning',
          'main.tex 有 figure 环境但没有 \\caption，工作台的图墙会显示「还没有图注」',
          ['paper/main.tex'],
          'figure.caption',
          '给每个 figure 加一句 \\caption：读者先读图注，再读图',
        ))
      }
    }
  }

  if (atLeast('plan')) {
    checked.push('method.framework')
    const methodText = await readText(root, 'method/method.md')
    if (methodText !== null && methodText.trim() !== '' && !/```framework\b/.test(methodText)) {
      warnings.push(makeIssue(
        'method.framework.missing',
        'warning',
        'method/method.md 没有 framework 步骤块，工作台的「方法框架」只能显示章节提纲',
        ['method/method.md'],
        'method.framework',
        '加一个 ```framework 代码块（steps: [{label, note}]，3–6 步），界面会把它画成流程',
      ))
    }
  }

  // ── anti-laziness: a landscape of one ─────────────────────────────────────
  if (atLeast('novelty') && literature.neighbors.length > 0 && literature.neighbors.length < 2) {
    warnings.push(makeIssue(
      'novelty.neighbors.thin',
      'warning',
      '查新只列了 1 个近邻：一个近邻构不成位置判断（A/B/C 至少要能比）',
      ['literature/novelty.md'],
      'novelty',
      '再补至少一个同问题或同方法的近邻，或写明为什么只有一个相关。',
    ))
  }

  // ── anti-laziness: what a veto may rest on ────────────────────────────────
  // A route may be killed by an A-class neighbour, and that is the one decision
  // that can end a direction. So the neighbour must have been read in full, and
  // the entry has to separate what the paper claims from what it measured.
  if (atLeast('novelty') && literature.neighbors.some((neighbor) => neighbor.type === 'A')) {
    checked.push('novelty.depth')
    const depthOf = (ref: string): string => {
      const hit = literature.searchLog.entries.find(entry => samePaper(entry.ref, ref))
      return hit?.depth ?? ''
    }
    for (const neighbor of literature.neighbors) {
      if (neighbor.type !== 'A') continue
      if (depthOf(neighbor.ref) === 'full') continue
      errors.push(makeIssue(
        'novelty.blocking.abstract_only',
        'error',
        `A 类近邻 ${neighbor.ref} 没有全文阅读记录（search-log 里 depth 不是 full），不能据此否决路线`,
        ['literature/novelty.md', 'literature/search-log.yaml'],
        'novelty',
        '核读全文与消融、分母和局限，再更新阅读记录。缺全文时给出链接，请研究者提供。先保留问题，待证据齐全再判断重合。',
      ))
    }
  }

  // ── anti-laziness: a veto has to say what the paper measured ──────────────
  // The depth check above stops a veto written from an abstract. It cannot stop
  // one written from a full text that was skimmed: "它已经全部解决了" passes any
  // non-empty check. So an A-class entry that names no table, figure, section,
  // or number is not yet a reading of the paper's scope, only an impression of
  // its title. A warning, not an error: the model can still be right, and the
  // human reading the receipt is the one who decides.
  if (atLeast('novelty')) {
    // A structural name (table, figure, section) or a measured value with a unit:
    // what a reading of the paper's scope leaves behind, and what a skim does not.
    const SCOPE_POINTER = /表|图|节|§|Table|Figure|Fig\.|Section|Appendix|\d\s*(?:个|条|例|%|张|组|次)|\d+\.\d+/
    const vetoes = literature.neighbors.filter((neighbor) => neighbor.type === 'A')
    if (vetoes.length > 0) checked.push('novelty.veto_scope')
    for (const neighbor of vetoes) {
      if (SCOPE_POINTER.test(neighbor.claimScopeCheck)) continue
      warnings.push(makeIssue(
        'novelty.veto.unspecified',
        'warning',
        `A 类近邻 ${neighbor.ref} 的 claim_scope_check 没指到它测了什么（没有数字、表、图或节号）`,
        ['literature/novelty.md'],
        'novelty',
        '写清它的哪张表或哪个分母覆盖到我们的问题、哪一部分它没测；指不出来就说明这篇还没读到能否决的程度，降成 B 类把增量写出来。',
      ))
    }
  }

  // ── anti-laziness: a veto must quote the sentence it rests on ─────────────
  // The depth check says the reader had the full text; it cannot say the veto
  // came out of it. "见表 3" points at a table nobody may have opened. So the
  // evidence carries one verbatim sentence, and it is checked against the local
  // full text exactly like a comparison card's quote: present text or it is not
  // a reading. Without a local text the quote is merely unverified, because the
  // reader may have had the PDF open elsewhere.
  if (atLeast('novelty')) {
    const vetoes = literature.neighbors.filter((neighbor) => neighbor.type === 'A')
    if (vetoes.length > 0) {
      checked.push('novelty.evidence')
      const texts = await listFullTexts(root)
      for (const neighbor of vetoes) {
        const quotes = quotedSpans(neighbor.blockingEvidence)
        const key = paperKey(neighbor.ref)
        const local = key ? texts.find(item => item.ids.includes(key)) : undefined
        if (quotes.length === 0) {
          report(makeIssue(
            'novelty.evidence.unquoted',
            local === undefined ? 'warning' : 'error',
            `A 类近邻 ${neighbor.ref} 的 blocking_evidence 里没有一句逐字原文：这条否决没挂在这篇的句子上`,
            ['literature/novelty.md'],
            'novelty',
            '从它的正文或表格里抄一句完整的话（≥12 字，用「」括起），再写它测到哪；只写「见表 2」这类指针不算。',
          ))
          continue
        }
        if (local === undefined) {
          report(makeIssue(
            'novelty.evidence.unverified',
            'warning',
            `A 类近邻 ${neighbor.ref} 的原文没放进 literature/text/：引文未核验`,
            ['literature/novelty.md'],
            'novelty',
            `核对版本后将正文存成 literature/text/${key ?? '<编号>'}.txt。缺全文时向研究者说明需要核对的表和原文链接。`,
          ))
          continue
        }
        const body = await readText(root, local.path)
        if (body === null) continue
        if (quotes.some((quote) => normalizeQuote(body).includes(normalizeQuote(quote)))) continue
        report(makeIssue(
          'novelty.evidence.unverified',
          'error',
          `A 类近邻 ${neighbor.ref} 的引文在 ${local.path} 里找不到：不是逐字原文`,
          ['literature/novelty.md', local.path],
          'novelty',
          '回全文里逐字抄；找不到这句说明这份否决是凭印象写的，降成 B 类或换一篇。',
        ))
      }
    }
  }

  // ── anti-laziness: a delta has to point at something countable ────────────
  // "我们在维度上不同" is a delta shape, not a delta. The comparison card already
  // refuses that sentence; the novelty delta and the plan's own delta are where
  // it hides next.
  // The pair is what has to be checkable, not the delta alone: "判决时刻从动作
  // 移到效果" is a good delta that carries no number, and a concrete falsifier is
  // exactly how it becomes testable. So the warning fires only when neither of
  // the two names anything countable.
  if (atLeast('novelty')) {
    const vague = literature.neighbors.filter((neighbor) => neighbor.type !== 'A'
      && neighbor.delta.trim() !== ''
      && !DELTA_POINTER.test(neighbor.delta)
      && !DELTA_POINTER.test(neighbor.falsifier))
    if (vague.length > 0) checked.push('novelty.delta')
    for (const neighbor of vague) {
      report(makeIssue(
        'novelty.delta.vague',
        'warning',
        `近邻 ${neighbor.ref} 的 delta 与 falsifier 都没指到一个可核对的对象（数、表、图、节、数据或文件）`,
        ['literature/novelty.md'],
        'novelty',
        '至少一处要能核对：差在哪个量上、哪一段它没覆盖，或哪一组实验能推翻这句增量；两处都是「我们不同」，就是把不同当成了增量。',
      ))
    }
  }

  // ── anti-laziness: a veto leaves a record ─────────────────────────────────
  // The plan keeps one route and no history, which is right. The record lives in
  // the novelty file instead, so the narrowing stays visible across rounds: which
  // direction died, to what, and under what condition it comes back.
  const noveltyRaw = atLeast('novelty') ? await readText(root, 'literature/novelty.md') : null
  if (noveltyRaw !== null) {
    const vetoes = literature.neighbors.filter((neighbor) => neighbor.type === 'A')
    if (vetoes.length > 0) {
      checked.push('novelty.veto_record')
      const vetoCard = loadCards().cards.find((card) => card.path === 'literature/novelty.md')
      const recordTitle = normalizeHeading(vetoCard?.sections.find((section) => section.id === 'vetoes')?.title ?? '被否决的方向')
      const hasRecord = docSections(noveltyRaw, 'literature/novelty.md')
        .some((section) => normalizeHeading(section.title) === recordTitle)
      if (!hasRecord) {
        report(makeIssue(
          'novelty.veto.unrecorded',
          'error',
          `查新里有 ${String(vetoes.length)} 条 A 类否决，但没有「被否决的方向」一节：范围收窄没有留下记录`,
          ['literature/novelty.md'],
          'novelty',
          '加一节「被否决的方向」：每条写谁否的（表号或分母）、它没覆盖我们的哪一部分、什么条件下再看；这一轮没有否决也写一行。',
        ))
      }
    }
  }

  // ── anti-laziness: a survey with no transfer candidates ───────────────────
  const surveyText = await readText(root, 'literature/survey.md')
  if (surveyText !== null && atLeast('survey')) {
    const surveyData = splitFrontmatter(surveyText).data
    const transfers = asArray(surveyData.transfer_candidates)
      .filter((item) => typeof item === 'string' && item.trim() !== '')
    if (transfers.length === 0) {
      warnings.push(makeIssue(
        'survey.transfer.empty',
        'warning',
        '调研没有写任何跨领域迁移候选（transfer_candidates 为空）',
        ['literature/survey.md'],
        'survey',
        '至少写一句"考虑过哪些领域的机制、为什么搬不过来"；确实没有可迁移的也写这一句。',
      ))
    }
  }

  // ── novelty refs ──────────────────────────────────────────────────────────
  if (atLeast('novelty') && literature.noveltyRefs.unresolved.length > 0) {
    checked.push('novelty.refs')
    warnings.push(makeIssue(
      'novelty.ref.unchecked',
      'warning',
      `最近邻引用未在 references.bib 中核验：${literature.noveltyRefs.unresolved.join('、')}`,
      ['literature/novelty.md', 'paper/references.bib'],
      'novelty',
      '在参考文献里补上这些近邻，或把 ref 写成 arxiv:/doi:',
    ))
  }

  // ── reviews: panel consistency + response coverage ────────────────────────
  const reviewRounds = await listDirs(root, 'reviews')
  counts.reviews = reviewRounds.length
  interface ReviewRead {
    readonly round: string
    readonly path: string
    readonly verdict: string
    readonly issues: { id: string; text: string }[]
    readonly reviewerFail: boolean
  }
  const reviews: ReviewRead[] = []
  for (const round of reviewRounds) {
    const path = `reviews/${round}/review.md`
    const text = await readText(root, path)
    if (text === null) continue
    const front = splitFrontmatter(text)
    if (front.errors.length > 0) continue
    const reviewerList = asArray(front.data.reviewers).filter(isRecord)
    const reviewerFail = reviewerList.some((reviewer) => reviewer.verdict === 'FAIL')
    const issues: { id: string; text: string }[] = []
    const pushIssue = (raw: unknown, index: number): void => {
      if (typeof raw === 'string') {
        issues.push({ id: `R${digitsOf(round)}.${String(index + 1)}`, text: raw })
        return
      }
      if (!isRecord(raw)) return
      const id = typeof raw.id === 'string' && raw.id !== '' ? raw.id : `R${digitsOf(round)}.${String(index + 1)}`
      const text = typeof raw.problem === 'string' ? raw.problem : typeof raw.issue === 'string' ? raw.issue : ''
      issues.push({ id, text })
    }
    asArray(front.data.issues).forEach(pushIssue)
    for (const reviewer of reviewerList) asArray(reviewer.issues).forEach(pushIssue)
    reviews.push({
      round,
      path,
      verdict: typeof front.data.verdict === 'string' ? front.data.verdict : '',
      issues,
      reviewerFail,
    })
    if (reviewerFail && front.data.verdict !== 'FAIL') {
      warnings.push(makeIssue(
        'review.verdict.inconsistent',
        'warning',
        `评审 ${round} 有 reviewer 判 FAIL，但顶层 verdict 不是 FAIL`,
        [path],
        `review:${round}`,
        '把顶层 verdict 调成 FAIL，或修正 reviewer 结论',
      ))
    }
    counts.reviewIssues = (counts.reviewIssues ?? 0) + issues.length
    // A PASS with no issue at all is not a review, it is a stamp: the strongest
    // objection and the strongest version are required precisely because some
    // objection always exists.
    if (typeof front.data.verdict === 'string' && front.data.verdict === 'PASS' && issues.length === 0) {
      warnings.push(makeIssue(
        'review.rubber_stamp',
        'warning',
        `评审 ${round} 判 PASS 且一个问题都没列：独立评审总能找出至少一条可改进处`,
        [path],
        `review:${round}`,
        '至少写一条 minor 问题（表述、分母、图注、复现步骤都算），或说明为什么确实没有。',
      ))
    }
    const independence = isRecord(front.data.independence) ? front.data.independence : null
    if (independence === null || independence.same_as_proposer !== false) {
      warnings.push(makeIssue(
        'review.independence.missing',
        'warning',
        `评审 ${round} 没有声明独立上下文（independence.same_as_proposer=false）`,
        [path],
        `review:${round}`,
        '在 review.md 写 independence: {context, model_family, same_as_proposer: false}；同上下文评审不算独立',
      ))
    }
  }
  if (atLeast('rebuttal') && reviews.length > 0) {
    checked.push('review.responses')
    const latest = [...reviews].sort((left, right) => Number(digitsOf(left.round)) - Number(digitsOf(right.round))).at(-1)!
    const responseText = await readText(root, `reviews/${latest.round}/responses.yaml`)
    const responseIds = new Set<string>()
    const responseTexts = new Set<string>()
    if (responseText !== null) {
      const parsed = validateText('responses/v1', responseText)
      for (const response of asArray(parsed.data?.responses).filter(isRecord)) {
        if (typeof response.id === 'string') responseIds.add(response.id)
        if (typeof response.issue === 'string') responseTexts.add(response.issue.trim())
        // "已修改" is not an answer. A response has to say what changed and
        // where, or a reviewer cannot tell whether it was read at all.
        const text = typeof response.response === 'string' ? response.response.trim() : ''
        if (response.status !== 'pending' && text.length < 20) {
          warnings.push(makeIssue(
            'review.response.thin',
            'warning',
            `回应 ${typeof response.id === 'string' ? response.id : '(未命名)'} 只有 ${String(text.length)} 字：没有说清改了什么`,
            [`reviews/${latest.round}/responses.yaml`],
            `review:${latest.round}`,
            '写清改了什么、改在哪里（章节/图/实验 id），或为什么不同意。',
          ))
        }
        if (response.status === 'pending') {
          warnings.push(makeIssue(
            'review.response.pending',
            'warning',
            `回应 ${typeof response.id === 'string' ? response.id : '(未命名)'} 仍是 pending`,
            [`reviews/${latest.round}/responses.yaml`],
            `review:${latest.round}`,
            '写完回应，或标成 disputed/partial 并写理由',
          ))
        }
      }
    }
    for (const issue of latest.issues) {
      if (responseIds.has(issue.id) || (issue.text !== '' && responseTexts.has(issue.text.trim()))) continue
      errors.push(makeIssue(
        'review.issue.unaddressed',
        'error',
        `审稿问题 ${issue.id} 没有 response：${issue.text.slice(0, 80) || '(未写正文)'}`,
        [latest.path, `reviews/${latest.round}/responses.yaml`],
        `review:${latest.round}:${issue.id}`,
        `在 responses.yaml 加一条 id=${issue.id} 的回应（可 disputed，但必须写理由）`,
      ))
    }
  }

  // ── search log ────────────────────────────────────────────────────────────
  if (atLeast('survey')) {
    checked.push('search_log')
    if (!literature.searchLog.present) {
      // Once the project is past the survey, "what did you search" is a fact
      // somebody will need; without it the survey cannot be reproduced at all.
      report(makeIssue(
        'search_log.missing',
        atLeast('plan') ? 'error' : 'warning',
        '还没有 literature/search-log.yaml（检索式与筛选过程不可复现）',
        ['literature/search-log.yaml'],
        'search-log',
        '让 ros-frame 记录 queries / hits / included / excluded',
      ))
    } else {
      // A depth claim is a claim about a file: full text means the reader had the
      // full text somewhere. A `full` entry with no local copy and no link is the
      // cheapest way to fake having read a paper.
      for (const entry of literature.searchLog.entries) {
        if (entry.depth !== 'full') continue
        if (entry.file !== undefined || entry.url !== undefined) continue
        warnings.push(makeIssue(
          'search_log.depth_unbacked',
          'warning',
          `${entry.ref} 记为 depth: full，但没有 file 或 url：读全文这件事没有留下位置`,
          ['literature/search-log.yaml'],
          'search-log',
          '把 PDF 放进 other/files/ 并在 included 里写 file: other/files/<文件名>，或写 url: <链接>。',
        ))
      }
    }
    if (literature.searchLog.present && literature.searchLog.errors.length > 0) {
      warnings.push(makeIssue(
        'search_log.invalid',
        'warning',
        `search-log 不通过 schema：${literature.searchLog.errors.join('；')}`,
        ['literature/search-log.yaml'],
        'search-log',
        '修正 search-log.yaml 的字段',
      ))
    }
  }

  // ── prose substance ───────────────────────────────────────────────────────
  // A schema checks that the fields exist; it cannot tell a paragraph from a
  // placeholder. Two cheap proxies: a length floor per contract document, and
  // the words that mean "I will write this later".
  const PLACEHOLDER = /\bTODO\b|\bTBD\b|\bFIXME\b|\bXXX\b|(?:^|[：:\[【<])\s*(?:待补全?|待填|稍后补|占位符|placeholder)(?=\s|$|[。\]】>])|lorem ipsum/im
  // Frontmatter-carried documents are measured whole: the plan's thresholds and
  // the survey's baselines are the substance, not padding around it. Only the
  // LaTeX paper is measured by body, where markup is noise.
  const floors: [string, number][] = [
    ['plan.md', 900],
    ['literature/survey.md', 900],
    ['literature/novelty.md', 700],
    ['paper/main.tex', 600],
  ]
  const historicalVerdicts = new Set<string>()
  for (const id of experimentIds) {
    const file = `experiments/${id}/verdict.md`
    const version = await basedOnPlan(root, file)
    if (version !== null && input.plan.version !== null && version < input.plan.version) historicalVerdicts.add(file)
    else floors.push([file, 500])
  }
  for (const round of reviewRounds) {
    floors.push([`reviews/${round}/review.md`, 700])
    floors.push([`reviews/${round}/comments.md`, 200])
  }
  for (const [relative, floor] of floors) {
    if (ownedLater(relative)) continue
    const text = await readText(root, relative)
    if (text === null) continue
    const body = splitFrontmatter(text).body.trim()
    const measured = relative === 'paper/main.tex' ? body : text
    const bytes = Buffer.byteLength(measured, 'utf8')
    if (body !== '' && bytes < floor) {
      warnings.push(makeIssue(
        'prose.thin',
        'warning',
        `${relative} 的正文只有 ${String(bytes)} 字节（下限 ${String(floor)}）：字段齐了，内容还没写`,
        [relative],
        'prose',
        '把这一阶段要回答的问题写全：结论、依据、分母、下一步；短到只有一句就意味着还没做。',
      ))
    }
    const hit = PLACEHOLDER.exec(text)
    if (hit !== null) {
      // A drafting paper may keep a TODO; a contract file may not. The whole
      // point of the file is that its statements are settled.
      const drafting = relative === 'paper/main.tex'
      const issue = makeIssue(
        'prose.placeholder',
        drafting ? 'warning' : 'error',
        `${relative} 里还留着占位文字「${hit[0]}」：结论文件不能有待办`,
        [relative],
        'prose',
        '把这一处写成真实内容，或删掉；确实做不了就写清"未做，因为…"，不要留 TODO。',
      )
      if (drafting) warnings.push(issue)
      else errors.push(issue)
    }
  }

  // ── ledger ────────────────────────────────────────────────────────────────
  if ((input.ledgerMalformed ?? 0) > 0) {
    warnings.push(makeIssue(
      'ledger.malformed',
      'warning',
      `ledger/events.jsonl 有 ${String(input.ledgerMalformed)} 行不可解析`,
      ['ledger/events.jsonl'],
      'ledger',
      '检查坏行；不要删除中间行',
    ))
  }

  // ── 对照卡：锚在真论文上，不是记忆上 ─────────────────────────────────────
  // 卡的价值全在两句引文真的是原文。所以每条 cite 都要解析到检索记录、本地全文
  // 或 bib；有本地全文就逐字回查——这是"读过"和"编的"之间唯一可查的差别。
  if (atLeast('plan')) {
    checked.push('comparison')
    const fullTexts = await listFullTexts(root)
    const fullTextIds = new Set(fullTexts.flatMap((item) => item.ids))
    const searchRefs = literature.searchLog.entries.map((entry) => entry.ref)
    const bibRaw = await readText(root, 'paper/references.bib')
    const bibIndex = bibRaw === null ? null : parseBib(bibRaw)
    const resolved = (cite: string): boolean => {
      const key = paperKey(cite)
      if (key?.startsWith('doi-')) {
        const ref = 'doi:' + decodeURIComponent(key.slice(4))
        return fullTextIds.has(key) || searchRefs.some(r => samePaper(r, ref))
          || (bibIndex !== null && resolveCiteRef(ref, bibIndex).ok)
      }
      const arxivId = arxivIdOf(cite)
      if (arxivId !== '') {
        return fullTextIds.has(arxivId)
          || searchRefs.some(ref => samePaper(ref, arxivId))
          || (bibIndex !== null && resolveCiteRef('arxiv:' + arxivId, bibIndex).ok)
      }
      if (cite.trim().startsWith('@')) {
        const key = /^@([A-Za-z0-9_:.+-]+)/.exec(cite.trim())?.[1] ?? ''
        return key !== '' && bibIndex !== null && bibIndex.entries.has(key)
      }
      return false
    }
    for (const card of input.comparisons.cards) {
      const relative = `comparisons/${card.id}.yaml`
      const requirement = `comparison:${card.id}`
      for (const [label, cite] of [['常见做法', card.commonCite], ['优秀做法', card.betterCite]] as const) {
        if (resolved(cite)) continue
        report(makeIssue(
          'comparison.cite.unresolved',
          'error',
          `对照卡 ${card.id} 的${label}引用解析不到检索记录或 bib：${cite || '(空)'}`,
          [relative],
          requirement,
          '写成 doi:<编号>、arxiv:<编号> 或 @bibkey，核对检索记录或参考文献。',
        ))
      }
      if (/更好|更全面|更创新|更有效|更先进|优于/.test(card.diff)) {
        report(makeIssue(
          'comparison.diff.vague',
          'warning',
          `对照卡 ${card.id} 的 diff 只写了"更好"一类判断：没有说清差在哪`,
          [relative],
          requirement,
          '把差异写成可核对的一句：在哪个环节、哪个量、差多少；说不出量，就是还没比',
        ))
      }
      if (card.check.trim().length < 4 || !/[0-9]|表|图|fig|table|\.yaml|\.json|\.md|\//.test(card.check)) {
        report(makeIssue(
          'comparison.check.missing',
          'error',
          `对照卡 ${card.id} 的 check 没有指向一个数/表/图/文件：${card.check || '(空)'}`,
          [relative],
          requirement,
          '写"看到什么就算我们做到了"：一个数值、一张表、一张图，或一个文件路径',
        ))
      }
      // A comparison card may only argue against the papers the project fixed
      // for itself. Picking a new baseline per card makes the comparison
      // unfalsifiable, which is the failure the fixed target list exists for.
      if (input.comparisons.targets.length > 0) {
        for (const cite of [card.commonCite, card.betterCite]) {
          const key = paperKey(cite)
          if (!key) continue
          const id = cite.trim().split('§')[0].trim()
          if (input.comparisons.targets.some(target => samePaper(target, cite) || samePaper(target, id))) continue
          report(makeIssue(
            'comparison.target.outside',
            'warning',
            `对照卡 ${card.id} 引用了 ${id}，它不在固定对照对象里：${input.comparisons.targets.join('、')}`,
            [relative, 'comparisons/_targets.yaml'],
            requirement,
            '要么把它加进 _targets.yaml（并说明为什么换掉原来那篇），要么换成固定对象里的一篇；换对照对象要给理由',
          ))
        }
      }
      if (card.basedOnPlan !== null && input.plan.version !== null && card.basedOnPlan < input.plan.version) {
        report(makeIssue(
          'comparison.stale',
          'warning',
          `对照卡 ${card.id} 基于方案 v${String(card.basedOnPlan)}，当前已是 v${String(input.plan.version)}：还没有按新方案重做`,
          [relative, 'plan.md'],
          requirement,
          '按当前方案核对并更新 based_on_plan；只有确定这条对照不再成立时才清退，理由进教训账',
        ))
      }
      for (const [label, cite, quote] of [
        ['常见做法', card.commonCite, card.commonQuote],
        ['优秀做法', card.betterCite, card.betterQuote],
      ] as const) {
        if (quote.length < 12) {
          report(makeIssue(
            'comparison.quote.short',
            'error',
            `对照卡 ${card.id} 的${label}引文只有 ${String(quote.length)} 字：少于 12 字的引文不是原文`,
            [relative],
            requirement,
            '从原文逐字抄一句完整的话（≥12 字）；自己缩写的句子不能当引文',
          ))
        }
        const key = paperKey(cite)
        const local = key ? fullTexts.find(item => item.ids.includes(key)) : undefined
        if (local === undefined) {
          report(makeIssue(
            'comparison.quote.unverified',
            'warning',
            `对照卡 ${card.id} 的${label}引文没有本地全文，引文未核验：${cite || '(未写引用)'}`,
            [relative],
            requirement,
            `请对照原文检查引句。核对版本后可将正文存成 literature/text/${key ?? '<编号>'}.txt。`,
          ))
          continue
        }
        const body = await readText(root, local.path)
        if (body === null) continue
        if (!normalizeQuote(body).includes(normalizeQuote(quote))) {
          report(makeIssue(
            'comparison.quote.unverified',
            'error',
            `对照卡 ${card.id} 的${label}引文在 ${local.path} 里找不到：不是逐字原文`,
            [relative, local.path],
            requirement,
            '回全文里逐字抄；找不到这句就说明这份对照是凭印象写的，换一句真的',
          ))
        }
      }
    }
    if (input.comparisons.targets.length < 2) {
      report(makeIssue(
        'comparison.targets.missing',
        'warning',
        `对照对象只有 ${String(input.comparisons.targets.length)} 篇，少于 2 篇：对照没有固定的参照系`,
        ['comparisons/_targets.yaml'],
        'comparison.targets',
        '把选定的对照论文记入 comparisons/_targets.yaml 的 works，可用 DOI、书目键或 arXiv 编号。',
      ))
    }
  }

  // ── 方案：唯一带版本的文档 ───────────────────────────────────────────────
  // 没有版本号，下游的 `based_on_plan` 就无从判断，全项目说不出哪份证据是新的。
  // insight 也不能抄缺口：抄一遍，读起来就是课程作业。
  const planFront = planText === null ? null : splitFrontmatter(planText)
  const planData = planFront?.data ?? {}
  const insight = typeof planData.insight === 'string' ? planData.insight.trim() : ''
  const problem = typeof planData.problem === 'string' ? planData.problem.trim() : ''
  if (input.plan.version !== null) {
    checked.push('plan.insight')
    if (insight === '') {
      report(makeIssue(
        'plan.insight.missing',
        'error',
        'plan.md 的 insight 为空：方案没有一句可测或可引用的事实',
        ['plan.md'],
        'plan.insight',
        '写一句事实（可测或可引用），并写清它是假的会塌哪一步',
      ))
    } else if (problem !== '' && insight === problem) {
      report(makeIssue(
        'plan.insight.copies_gap',
        'warning',
        'plan.md 的 insight 与 problem 一字不差：洞察成了缺口的复述',
        ['plan.md'],
        'plan.insight',
        '把 insight 写成缺口之外的一句事实——现象侧测到的、或文献里可引用的一句',
      ))
    }
  }
  // 方案的 delta 与 falsifier 里至少一处要能核对：一句「我们不同」撑不起整篇主张，
  // 而一个写得出来的判别实验就够了。
  const planDelta = typeof planData.delta === 'string' ? planData.delta.trim() : ''
  const planFalsifier = typeof planData.falsifier === 'string' ? planData.falsifier.trim() : ''
  if (input.plan.version !== null && planDelta !== ''
    && !DELTA_POINTER.test(planDelta) && !DELTA_POINTER.test(planFalsifier)) {
    checked.push('plan.delta')
    report(makeIssue(
      'plan.delta.vague',
      'warning',
      'plan.md 的 delta 与 falsifier 都没指到一个可核对的对象（数、表、图、节、数据或文件）',
      ['plan.md'],
      'plan.delta',
      '写成一句能核对的话：在哪个量上、差多少，或哪一段它没覆盖；指不出来就是把「不同」当成了增量。',
    ))
  }
  if (input.plan.version === null && (claims.length > 0 || surveyText !== null)) {
    checked.push('plan.version')
    report(makeIssue(
      'plan.version.missing',
      'error',
      '项目已经在写方案（有 claims 或 survey），但 plan.md 没有 version：谁基于哪一版无从判断',
      ['plan.md'],
      'plan.version',
      '在 plan.md frontmatter 写 version: N（≥1）；之后内容改版时写入通道会自动加一，claims 与立题文档按它决定要不要重签',
    ))
  }
  if (input.plan.version !== null) {
    // The write channel only moves the version forward and records each move.
    // A lower number than the last `plan.amend` means the file was changed
    // outside the channel: the one thing that would let an old plan quietly
    // become "current" again.
    const lastAmend = [...events.events].reverse().find((event) => {
      if (event.type !== 'plan.amend') return false
      const data = event.data
      return data !== null && typeof data === 'object' && typeof (data as Record<string, unknown>).to === 'number'
    })
    const lastTo = lastAmend === undefined
      ? null
      : (lastAmend.data as Record<string, unknown>).to
    if (typeof lastTo === 'number' && input.plan.version < lastTo) {
      checked.push('plan.version')
      report(makeIssue(
        'plan.version.regressed',
        'error',
        `plan.md 的 version 是 v${String(input.plan.version)}，账本里最后一次方案改版是 v${String(lastTo)}：方案版本被改小了`,
        ['plan.md', 'ledger/events.jsonl'],
        'plan.version',
        '把 version 改回不低于账本的值；要改方案内容就经写通道写，版本由它往上加',
      ))
    }
  }

  // ── 冻结表：每个可引用的数字都能追回一次运行 ─────────────────────────────
  // 有结果没冻结表，等于没人认领这个数；冻结表记录的版本说明数字是在哪一版
  // 方案下测的，它仍然可以被引用，只是引用时要写清出处。
  const frozenPath = 'evidence/frozen.yaml'
  const frozenRaw = await readYaml(root, frozenPath)
  if (frozenRaw === null) {
    let hasResults = false
    for (const id of experimentIds) {
      if (await exists(root, `experiments/${id}/results.json`)) {
        hasResults = true
        break
      }
    }
    if (hasResults) {
      checked.push('frozen')
      report(makeIssue(
        'frozen.missing',
        'warning',
        'experiments/ 下有结果，但没有 evidence/frozen.yaml：可引用的数字没有冻结',
        [frozenPath],
        'frozen',
        '把每个要引用的数字记进冻结表：value/unit/source/run/seed/based_on_plan；冻结后不许改数，改了就是新版本',
      ))
    }
  } else {
    const map = atLeast('writing') ? await readYaml(root, 'paper/claims-map.yaml') : null
    const cited = new Set(asArray(map?.claims).filter(isRecord)
      .flatMap(row => asArray(row.numbers)).map(name => String(name).trim().toLowerCase()))
    const frozenVersions: number[] = []
    for (const row of asArray(frozenRaw.numbers).filter(isRecord)) {
      if (!cited.has(String(row.name ?? '').trim().toLowerCase())) continue
      const version = row.based_on_plan ?? frozenRaw.based_on_plan
      if (typeof version === 'number') frozenVersions.push(version)
    }
    if (frozenVersions.length > 0 && input.plan.version !== null) {
      const oldest = Math.min(...frozenVersions)
      if (oldest < input.plan.version) {
        checked.push('frozen')
        report(makeIssue(
          'frozen.stale',
          'warning',
          `论文引用的冻结数字基于方案 v${String(oldest)}，当前已是 v${String(input.plan.version)}：表里的数字来自旧方案`,
          [frozenPath, 'plan.md'],
          'frozen',
          '旧数字保留，引用前写清它基于哪一版；数字仍成立就不用因为版本变了重跑或清退',
        ))
      }
    }

    // 已被清退的数字：留着，但不能再当支撑。
    // 正文是自然语言，判不了"引用一个数"和"讲清退原因"的区别，所以这一条只查
    // 结构化的声明处：claims-map 里一条 claim 挂着哪些冻结数字。数字写进正文
    // 讲清这条路线为什么死，是允许的；把它挂成某条 claim 的支撑不行。
    const retiredNumbers = new Map<string, string>()
    for (const row of asArray(frozenRaw.numbers).filter(isRecord)) {
      const by = typeof row.retired_by === 'string' ? row.retired_by.trim() : ''
      const name = typeof row.name === 'string' ? row.name.trim() : ''
      if (by === '' || name === '') continue
      retiredNumbers.set(name.toLowerCase(), by)
    }
    if (retiredNumbers.size > 0) {
      checked.push('frozen.retired')
      for (const row of asArray(map?.claims).filter(isRecord)) {
        const claimId = typeof row.claim === 'string' ? row.claim : '(未命名)'
        for (const raw of asArray(row.numbers)) {
          const name = typeof raw === 'string' ? raw.trim() : ''
          const by = retiredNumbers.get(name.toLowerCase())
          if (by === undefined) continue
          errors.push(makeIssue(
            'frozen.retired.cited',
            'error',
            `claims-map 把已清退路线的数字 ${name} 挂成 claim ${claimId} 的支撑：产出这个数的产物已被 ${by} 清退`,
            ['paper/claims-map.yaml', frozenPath, LESSONS_PATH],
            `frozen.${name}`,
            '从 claims-map 的 numbers 里删掉它，或把这条 claim 改成 invalidated；讲清退原因写在正文里，不当支撑用',
          ))
        }
      }
    }
  }

  // ── 教训账：一条被放弃的路线只能占五行 ──────────────────────────────────
  // 三条硬要求，对应三种会复发的事故：说不清为什么死的（会再试一次）、
  // 说不出凭什么复活的（否决变成偏好）、引用不到任何证据的（理由是自己编的）。
  // salvaged 的路径必须真实存在：碎片"移走"和"打算移走"的区别就在这里。
  // Ids are compared case-insensitively: the ledgers in the wild mix `R-001`
  // and `r-001`, and a citation that fails only on capitalisation would send the
  // model editing a reason that is already correct.
  const fold = (id: string): string => id.trim().toLowerCase()
  const citedRulings = new Set(input.rulings.rulings.map((ruling) => fold(ruling.id)))
  const citedCards = new Set(input.comparisons.cards.map((card) => fold(card.id)))
  const citedExperiments = new Set(experimentIds.map(fold))
  const CALENDAR_ONLY = /(\d+\s*(?:天|日|周|星期|个月|月)|几周|数周|两周|三周|来不及|时间不够|工期|没时间)/
  const RESOURCE_ONLY = /(调用|token|GPU|显存|算力|条数据|样本|标注|配额|批准|授权|依赖|设施|数据源|论文|许可证|预算)/
  const routesSeen = new Map<string, string>()
  for (const lesson of input.lessons.lessons) {
    const requirement = `lesson:${lesson.id}`
    const ledgerPath = input.lessons.legacy ? LEGACY_REJECTIONS_PATH : LESSONS_PATH
    if (lesson.why === '') {
      report(makeIssue(
        'lesson.why.missing',
        'error',
        `教训 ${lesson.id} 没写 why：说不出为什么死，下次会用同样的理由再试一遍`,
        [ledgerPath],
        requirement,
        '一句话写死因，带上杀死它的那个数或那次观察（零点几的召回、哪张表持平、哪个接口不存在）',
      ))
    } else if (CALENDAR_ONLY.test(lesson.why) && !RESOURCE_ONLY.test(lesson.why)) {
      report(makeIssue(
        'lesson.why.calendar',
        'warning',
        `教训 ${lesson.id} 用工期解释放弃，没写资源量：${lesson.why.slice(0, 40)}`,
        [ledgerPath],
        requirement,
        '换成本可以核对的资源：要多少调用/数据/算力、缺谁的一纸授权。模型做这件事比人快，日历不是否决依据',
      ))
    }
    if (lesson.reviveIf === '') {
      report(makeIssue(
        'lesson.revive.missing',
        'error',
        `教训 ${lesson.id} 没有 revive_if：没有复活条件等于这个否决只是偏好`,
        [ledgerPath],
        requirement,
        '写一句「什么条件下值得回头再做」；写不出来，说明它当初就不是被证据否掉的',
      ))
    }
    const cite = lesson.cite.trim()
    if (cite === '') {
      report(makeIssue(
        'lesson.cite.missing',
        'error',
        `教训 ${lesson.id} 没有 cite：没有出处的死因等于自己编的`,
        [ledgerPath],
        requirement,
        '指向裁决 r-N、对照卡 cmp-N、实验 id，或一个存在的文件路径（哪份结果杀死了它）',
      ))
    } else {
      const resolved = citedRulings.has(fold(cite))
        || citedCards.has(fold(cite))
        || citedExperiments.has(fold(cite))
        || (/\.(md|yaml|json|txt|csv|tex)$/.test(cite) && await exists(root, cite))
      if (!resolved) {
        report(makeIssue(
          'lesson.cite.dangling',
          'error',
          `教训 ${lesson.id} 的 cite 指向不存在的对象：${cite}`,
          [ledgerPath],
          requirement,
          '改成真实存在的裁决/对照卡/实验 id 或文件路径；指不到任何东西，这条死因就是记忆',
        ))
      }
    }
    for (const item of lesson.salvaged) {
      if (await exists(root, item.to)) continue
      report(makeIssue(
        'lesson.salvage.dangling',
        'error',
        `教训 ${lesson.id} 说碎片进了 ${item.to}，但那个文件不存在：先写文件，再清退`,
        [ledgerPath, item.to],
        requirement,
        `先把「${item.what.slice(0, 30)}」写进 ${item.to}，再跑 research_retire；顺序反了，碎片就真的丢了`,
      ))
    }
    const routeKey = lesson.route.replace(/\s+/g, '')
    const first = routesSeen.get(routeKey)
    if (first !== undefined) {
      report(makeIssue(
        'lesson.route.duplicate',
        'error',
        `教训 ${lesson.id} 与 ${first} 说的是同一条路线：教训账里出现重复，说明没有洗涤`,
        [ledgerPath],
        requirement,
        '合并成一条（保留更晚的 why 和 revive_if，删掉另一条）；同一条路死两次只说明第一次没写清',
      ))
    } else {
      routesSeen.set(routeKey, lesson.id)
    }
  }
  const LESSON_MAX = 25
  // A lesson is checked against the next plan by its `avoid` phrases. Without
  // them the ledger is a diary: readable, never consulted.
  const revived = new Set(
    input.rulings.rulings
      .filter((ruling) => isActiveRuling(ruling))
      .flatMap((ruling) => ruling.revives)
      .map((id) => id.toLowerCase()),
  )
  // Where a re-proposal would show up: the fields that say what the plan will
  // do. `literal_reading` and `redteam` name the discarded route on purpose, and
  // the 反例表 names controls, so searching them would warn on the plan that
  // correctly refused the route.
  const planDecisionText = (() => {
    const data = planData
    const pieces = [data.claim, data.insight, data.framing_note, data.delta]
    for (const component of asArray(data.components)) {
      if (isRecord(component)) pieces.push(component.counterexample, component.motivated_by)
    }
    return pieces.filter((piece): piece is string => typeof piece === 'string').join('\n')
  })()
  for (const lesson of input.lessons.lessons) {
    const ledgerPath = input.lessons.legacy ? LEGACY_REJECTIONS_PATH : LESSONS_PATH
    if (lesson.avoid.length === 0) {
      checked.push('lesson.avoid')
      report(makeIssue(
        'lesson.avoid.missing',
        'warning',
        `教训 ${lesson.id} 没有 avoid：下一版方案写成什么样，才算又踩上这条死路线，没人知道`,
        [ledgerPath],
        `lesson:${lesson.id}`,
        `补 2–4 个短语（那条路线特有的说法，例如「历史窗口」「400 条」），research_retire 会按 route 生成默认值`,
      ))
      continue
    }
    if (revived.has(lesson.id.toLowerCase())) continue
    const hit = lesson.avoid.find((phrase) => phrase !== '' && planDecisionText.includes(phrase))
    if (hit === undefined) continue
    checked.push('lesson.revived')
    report(makeIssue(
      'lesson.revived',
      'warning',
      `plan.md 里出现了已清退路线 ${lesson.id} 的说法「${hit}」：这条路线死于「${lesson.why.slice(0, 40)}」`,
      ['plan.md', ledgerPath],
      `lesson:${lesson.id}`,
      `改掉这句话，或者用一条裁决写 revives: ${lesson.id}，说明 revive_if 已经成立（「${lesson.reviveIf.slice(0, 40)}」）`,
    ))
  }

  if (input.lessons.lessons.length > LESSON_MAX) {
    report(makeIssue(
      'lesson.ledger.sprawl',
      'error',
      `教训账有 ${String(input.lessons.lessons.length)} 条，超过 ${String(LESSON_MAX)} 条：垃圾桶满了就该倒`,
      [LESSONS_PATH],
      'lesson.sprawl',
      '合并同类教训（同一个死因合一条），删掉已被更晚教训覆盖的；留不下的东西本来也不该留',
    ))
  }

  // Built-in checks come from the kernel. Only a project ruling needs its own reference.
  if (input.rulings.rulings.length > 0) checked.push('ruling.check')
  for (const ruling of input.rulings.rulings) {
    const requirement = `ruling:${ruling.id}`
    // A retired rule keeps its place in the ledger and loses its obligations.
    if (!isActiveRuling(ruling)) continue
    if (ruling.checkKind === 'missing') {
      report(makeIssue(
        'ruling.check.missing',
        'error',
        `裁决 ${ruling.id} 没有 check：说不出它靠哪次检查或谁来复核，这条规则就没落地`,
        ['rulings/rulings.yaml'],
        requirement,
        '补 check: {kind: audit, ref: <审计规则 id>}，或 {kind: manual, ref: <谁来复核什么>}',
      ))
    }
    if (ruling.rule === '' || ruling.quote === '') {
      const absent = [
        ...(ruling.quote === '' ? ['quote（用户原话）'] : []),
        ...(ruling.rule === '' ? ['rule（可执行的规则）'] : []),
      ].join(' 与 ')
      report(makeIssue(
        'ruling.rule.empty',
        'error',
        `裁决 ${ruling.id} 的 ${absent} 为空`,
        ['rulings/rulings.yaml'],
        requirement,
        'quote 逐字抄用户原话，rule 写一句可执行的约束；缺一个，下次就没人知道这条裁决在管什么',
      ))
    }
    // 没有事故出处的规则只会增。写上它防的是哪次观测，日后才有可能因为
    // "那件事再没发生过"而删掉一条；删不掉的规则集，最后没人读。
    if (ruling.accident === '') {
      checked.push('ruling.accident')
      report(makeIssue(
        'ruling.accident.missing',
        'warning',
        `裁决 ${ruling.id} 没有 accident：说不出这条规则对应哪次事故或哪次观测`,
        ['rulings/rulings.yaml'],
        requirement,
        '用 research_write_artifact 给 rulings/rulings.yaml 补一行 accident，写那次观测（哪个数、哪份文件、哪次回退）；quote 与 rule 不能改',
      ))
    }
  }
  const checkGroups = new Set<string>()
  for (const name of checked) {
    const group = name.split(/[.:]/)[0] ?? ''
    // `lesson` is exempt: the source of a lesson ledger is the act of retiring
    // a route, and every entry must cite something (`lesson.cite.missing`), so
    // it still traces back to a specific piece of evidence rather than a rule.
    if (group === '' || group === 'ruling' || group === 'lesson' || group === 'style') continue
    checkGroups.add(group)
  }
  const liveRulings = input.rulings.rulings.filter((ruling) => isActiveRuling(ruling))
  const ruleRefs = liveRulings.map((ruling) => ruling.checkRef).filter((ref) => ref !== '')
  const droppedGroups = new Set(
    input.rulings.rulings
      .filter((ruling) => !isActiveRuling(ruling))
      .map((ruling) => ruling.checkRef.split(/[.:]/)[0] ?? '')
      .filter((group) => group !== ''),
  )
  const missingRefs = liveRulings.filter(r => r.checkKind === 'audit' && !r.checkRef)
  if (missingRefs.length) {
    checked.push('ruling.origin')
    report(makeIssue(
      'rule.origin.unknown',
      'warning',
      '以下裁决要求自动检查，但缺少 check.ref：' + missingRefs.map(r => r.id).join('、'),
      ['rulings/rulings.yaml'],
      'rule.origin',
      '请研究者核对要引用的检查。框架内置检查无需另记裁决。',
    ))
  }
  const retired = [...checkGroups].filter(group => droppedGroups.has(group) &&
    !ruleRefs.some(ref => ref.split(/[.:]/)[0] === group)).sort()
  if (retired.length > 0) {
    report(makeIssue(
      'rule.dropped.uncovered',
      'warning',
      '以下检查组关联的裁决已撤回或被取代：' + retired.join('、'),
      ['rulings/rulings.yaml'],
      'rule.dropped',
      '内置检查仍会执行。请确认当前研究没有继续沿用旧裁决。',
    ))
  }

  // ── 竞争解释集：每个区分实验对准两条解释，每条解释至少被一个实验对准 ─────
  // A plan that names alternatives but is never aimed between them is a list; the
  // prereg pair is what turns it into an experiment.
  if (planText !== null && atLeast('idea')) {
    const explanationIds = new Set(
      asArray(planData.explanations)
        .filter(isRecord)
        .map((row) => (typeof row.id === 'string' ? row.id.trim() : ''))
        .filter((id) => id !== ''),
    )
    if (explanationIds.size > 0) {
      checked.push('plan.explanations')
      const distinguished = new Set<string>()
      for (const id of experimentIds) {
        const prereg = await readYaml(root, `experiments/${id}/prereg.yaml`)
        for (const item of asArray(prereg?.distinguish).filter(isRecord)) {
          const pair = asArray(item.pair).filter((one): one is string => typeof one === 'string' && one.trim() !== '')
          for (const one of pair) {
            if (!explanationIds.has(one.trim())) {
              errors.push(makeIssue(
                'prereg.distinguish.unknown',
                'error',
                `实验 ${id} 的区分对照引用了方案里没有的解释 ${one}：它排除的不是任何一条写下来的解释`,
                [`experiments/${id}/prereg.yaml`, 'plan.md'],
                `prereg:${id}`,
                '把 pair 改成 plan.md 里 explanations 的 id，或在方案里补上这条解释',
              ))
            } else {
              distinguished.add(one.trim())
            }
          }
        }
      }
      if (atLeast('experiment')) {
        for (const one of explanationIds) {
          if (distinguished.has(one)) continue
          warnings.push(makeIssue(
            'plan.explanation.undistinguished',
            'warning',
            `解释 ${one} 没有被任何实验的区分对照指到：它写在方案里，却没有实验能把它和别的解释分开`,
            ['plan.md', ...experimentIds.map((id) => `experiments/${id}/prereg.yaml`)],
            `explanation:${one}`,
            `在一个实验的 distinguish.pair 里写上 ${one}，或把这条解释删掉`,
          ))
        }
      }
    }
  }

  // ── 写通道之外改过的合同文件 ──────────────────────────────────────────────
  // Every write through the channel records the content hash. A file whose hash
  // no longer matches the recorded one was changed by something else: a shell
  // redirect that slipped past the heuristic, a hand edit, a restored backup.
  // Kernel-owned ledgers are skipped: commands rewrite them by design.
  {
    const events = await readEvents(root, 4000)
    const recorded = new Map<string, string>()
    for (const event of events.events) {
      if (event.type !== 'artifact.write') continue
      const path = Array.isArray(event.generated) ? event.generated[0] : undefined
      const data = event.data
      const sha = data !== null && typeof data === 'object' ? (data as Record<string, unknown>).sha256 : undefined
      if (typeof path === 'string' && typeof sha === 'string') recorded.set(path, sha)
    }
    const KERNEL_WRITTEN = ['project.yaml', 'rulings/', 'lessons/', 'ledger/']
    for (const [path, sha] of recorded) {
      if (KERNEL_WRITTEN.some((prefix) => path === prefix || path.startsWith(prefix))) continue
      const text = await readText(root, path)
      if (text === null) continue
      if (sha256Text(text) === sha) continue
      checked.push('artifact.hash')
      errors.push(makeIssue(
        'artifact.hash.drift',
        'error',
        `${path} 的内容与写通道记下的哈希不符：它在上一次写入之后被别的方式改过`,
        [path, 'ledger/events.jsonl'],
        `artifact:${path}`,
        '用 research_write_artifact 重写一次，让账本记下新的哈希；如果改动来自绕过写通道的工具，先查清是谁改的',
      ))
    }
  }

  // ── 文风：软约束，只在 warnings ───────────────────────────────────────────
  // 文风是内容，不是交付物的骨架：它不挡门禁，但也不能写完一次就消失。这里
  // 把写作时那张提示单（样式脚本给的问题）汇总进审计，门禁、工作台与开工简报
  // 都会持续看到它。只报前三个规则族，避免一份草稿把提醒刷成一堵墙。
  {
    const STYLE_PATTERNS = [
      'plan.md',
      'handoff.md',
      'literature/survey.md',
      'literature/novelty.md',
      'experiments/*/verdict.md',
      'paper/main.tex',
      'reviews/*/review.md',
      'reviews/*/comments.md',
      'other/assets/*.md',
    ]
    const examples = await readText(root, 'other/assets/voice-examples.md')
    const baseline = examples === null ? undefined : lengthBaseline(examples, 'other/assets/voice-examples.md')
    const files = new Set<string>()
    for (const pattern of STYLE_PATTERNS) {
      for (const file of await filesForCard(root, pattern)) {
        if (file === 'other/assets/voice-examples.md' || historicalVerdicts.has(file)) continue
        if (isProsePath(file)) files.add(file)
      }
    }
    if (baseline === undefined && files.size > 0) {
      checked.push('style')
      warnings.push(makeIssue(
        'style.baseline.missing',
        'warning',
        examples === null
          ? `项目里已经有 ${String(files.size)} 份正文，还没有 other/assets/voice-examples.md：句长校准没有示例语料`
          : '示例语料较少，暂时无法对照句长分布',
        ['other/assets/voice-examples.md'],
        'style:baseline',
        '可以继续写作。需要比较句长时再补示例。',
      ))
    }
    for (const file of [...files].sort()) {
      const text = await readText(root, file)
      if (text === null) continue
      const report = checkStyle(text, { path: file, ...(baseline === undefined ? {} : { baseline }) })
      if (report.issues.length === 0) continue
      checked.push(`style:${file}`)
      const grouped = new Map<string, { issue: StyleIssue; count: number }>()
      for (const issue of report.issues) {
        const entry = grouped.get(issue.code)
        if (entry === undefined) grouped.set(issue.code, { issue, count: 1 })
        else entry.count += 1
      }
      const rows = [...grouped.values()]
      for (const [index, row] of rows.slice(0, 3).entries()) {
        const more = index === 2 && rows.length > 3 ? `；另有 ${String(rows.length - 3)} 类` : ''
        warnings.push(makeIssue(
          row.issue.code,
          'warning',
          `${file} L${String(row.issue.line)}：${row.issue.message}${row.count > 1 ? `（同类共 ${String(row.count)} 条）` : ''}${more}`,
          [file],
          `style:${file}`,
          row.issue.fix,
        ))
      }
    }
  }

  counts.auditErrors = errors.length
  counts.auditWarnings = warnings.length
  // BibTeX parse errors are already reported by the citation section when a
  // paper exists; without a paper they are still visible in `literature.bib.errors`.
  return { errors, warnings, checked, counts }
}

export { EMPTY_LITERATURE }
