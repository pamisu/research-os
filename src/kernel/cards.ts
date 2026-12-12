/**
 * Writing cards — what the model reads *before* it writes.
 *
 * The earlier design checked documents after they were written: byte budgets,
 * twelve style rules, a glossary checker. Every one of those turned a
 * forty-kilobyte draft into a rewrite, and a rewrite is how context grows.
 *
 * A card inverts the order. It names the sections an artifact must have and the
 * shape each section takes: the question it answers, the items it lists, the
 * order of its parts, the terms that section may use, one bad/good pair for the
 * move it performs. The model writes against the card; the card is also what
 * the audit checks afterwards ("did the document follow the card it was given").
 *
 * A card fixes no length. A word quota becomes a compression target as soon as
 * the content outgrows it, and a paper's length belongs to the venue rather than
 * to this package. The paper card carries share ranges as orientation; the
 * project states its own budget in `paper/venue.yaml`; the audit reports a
 * share that falls far outside the range as a warning, never as an error.
 * Structure — section set, order, item count — is the lever that keeps a
 * document bounded without telling the author how to say things.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { load } from 'js-yaml'
import { splitFrontmatter } from './schemas.js'
import type { Stage } from './stage.js'
import type { Venue } from './venue.js'

/** "A fair share of the body" in percent. Used by the paper card only. */
export interface CardShare {
  readonly min: number
  readonly max: number
}

export interface CardItems {
  readonly min: number
  readonly max: number
}

export interface CardPair {
  /** A sentence in the shape the model actually produces. */
  readonly bad: string
  /** One word for what is wrong: 空 / 比喻 / 越界 / 没分母 / 造词. */
  readonly why: string
  /** The same move done right. ⟨…⟩ marks a fact this project must supply. */
  readonly good: string
  /** The condition under which the good sentence is legitimate. */
  readonly when: string
}

export interface CardSection {
  readonly id: string
  readonly title: string
  /** The question this section answers — the thing the model must actually do. */
  readonly ask: string
  /**
   * The shape of the section: how many sentences, in what order, one table with
   * which columns. This replaces a word budget: a section that must be "four
   * sentences in this order" cannot sprawl, and it still may run long when the
   * content genuinely needs it.
   */
  readonly form?: string
  /** Present when the section is a list; `form` then describes one item. */
  readonly items?: CardItems
  /** Percent of the body. Orientation for the paper card; never enforced. */
  readonly share?: CardShare
  /** Other titles the same section may carry: Method / Methodology, Results. */
  readonly aliases?: readonly string[]
  readonly pairs?: readonly CardPair[]
  readonly optional?: boolean
}

export interface Card {
  readonly stage: CardStage
  readonly path: string
  readonly title: string
  readonly purpose: string
  readonly note?: string
  /** How to size the document: the paper card points at the venue budget. */
  readonly guide?: string
  /**
   * Written by the author rather than dictated by the card: sections the card
   * never named are allowed and the order is reported but not enforced.
   * The paper is the only such artifact; every internal contract is strict.
   */
  readonly flexible?: boolean
  /** What the counts mean: Chinese prose in 字, an English paper in words. */
  readonly unit: 'chars' | 'words'
  readonly sections: readonly CardSection[]
}

export interface CardIssue {
  readonly code: string
  readonly severity: 'error' | 'warning'
  readonly message: string
  readonly fix: string
}

export interface CardLoad {
  readonly cards: readonly Card[]
  /** Files that could not be read or parsed; a broken card must be loud. */
  readonly errors: readonly string[]
}

/** The one budget the framework does not invent: the venue's own. */
export interface CardBudget {
  readonly bodyWords: number
  readonly wordsPerPage: number
}

/** `review` and `session` are cross-stage skills: cards without being stages. */
export type CardStage = Stage | 'review' | 'session'

const CARD_STAGES: readonly CardStage[] = ['frame', 'prove', 'present', 'review', 'session']

/** Locate the shipped cards/ directory from the bundled or the tsc layout. */
export function packageCardsDir(): string {
  const override = process.env.RESEARCH_OS_CARDS_DIR
  if (override !== undefined && override.trim() !== '') return resolve(override)
  const here = dirname(fileURLToPath(import.meta.url))
  const candidates = [
    resolve(here, '..', 'cards'),              // <pkg>/lib/index.js
    resolve(here, '..', '..', '..', 'cards'),  // <pkg>/lib/types/kernel/
    resolve(here, '..', '..', 'cards'),        // <pkg>/lib/types/
    resolve(process.cwd(), 'cards'),
  ]
  for (const candidate of candidates) {
    try {
      if (readdirSync(candidate).length > 0) return candidate
    } catch {
      // try the next layout
    }
  }
  return candidates[0] as string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function nonEmpty(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== ''
}

function share(raw: unknown, where: string): CardShare {
  if (!isRecord(raw)) throw new Error(`${where}: share 必须是 {min, max}（百分比）`)
  const min = raw.min
  const max = raw.max
  if (typeof min !== 'number' || typeof max !== 'number' || !Number.isFinite(min) || !Number.isFinite(max)) {
    throw new Error(`${where}: share 的 min/max 必须是数字`)
  }
  if (!(min > 0 && min <= max && max <= 100)) throw new Error(`${where}: share 需要 0 < min ≤ max ≤ 100`)
  return { min, max }
}

function parseSection(raw: unknown, where: string): CardSection {
  if (!isRecord(raw)) throw new Error(`${where}: 必须是映射`)
  if (!nonEmpty(raw.id)) throw new Error(`${where}: id 不能为空`)
  if (!nonEmpty(raw.title)) throw new Error(`${where}: title 不能为空`)
  if (!nonEmpty(raw.ask)) throw new Error(`${where}: ask 不能为空`)
  const id = raw.id.trim()
  if (raw.words !== undefined) {
    throw new Error(`${where}: 写作卡不再写字数。要限长度就限形状：form（几句话、什么顺序）或 items（几条）`)
  }
  const form = nonEmpty(raw.form) ? raw.form.trim() : undefined
  const items = raw.items === undefined ? undefined : ((): CardItems => {
    if (!isRecord(raw.items)) throw new Error(`${where}: items 必须是 {min, max}`)
    const min = raw.items.min
    const max = raw.items.max
    if (typeof min !== 'number' || typeof max !== 'number') throw new Error(`${where}: items 的 min/max 必须是数字`)
    if (min > max || min < 0) throw new Error(`${where}: items 需要 0 ≤ min ≤ max`)
    return { min, max }
  })()
  // The shape is the whole length control now. A section with neither a form
  // nor an item count only says "write something here", which is what the old
  // word budgets were propping up.
  if (form === undefined && items === undefined) {
    throw new Error(`${where}: 每一节要么给 form（写成什么形状），要么给 items（几条）`)
  }
  const aliases = Array.isArray(raw.aliases) ? raw.aliases.map((item, index): string => {
    if (!nonEmpty(item)) throw new Error(`${where}: aliases[${String(index)}] 不能为空`)
    return item.trim()
  }) : undefined
  const pairs = Array.isArray(raw.pairs) ? raw.pairs.map((item, index): CardPair => {
    if (!isRecord(item)) throw new Error(`${where}: pairs[${String(index)}] 必须是映射`)
    if (!nonEmpty(item.bad)) throw new Error(`${where}: pairs[${String(index)}].bad 不能为空`)
    if (!nonEmpty(item.why)) throw new Error(`${where}: pairs[${String(index)}].why 不能为空`)
    if (!nonEmpty(item.good)) throw new Error(`${where}: pairs[${String(index)}].good 不能为空`)
    if (!nonEmpty(item.when)) throw new Error(`${where}: pairs[${String(index)}].when 不能为空`)
    return { bad: item.bad.trim(), why: item.why.trim(), good: item.good.trim(), when: item.when.trim() }
  }) : undefined
  return {
    id,
    title: raw.title.trim(),
    ask: raw.ask.trim(),
    ...(form === undefined ? {} : { form }),
    ...(items === undefined ? {} : { items }),
    ...(raw.share === undefined ? {} : { share: share(raw.share, `${where}.share`) }),
    ...(aliases === undefined || aliases.length === 0 ? {} : { aliases }),
    ...(pairs === undefined || pairs.length === 0 ? {} : { pairs }),
    ...(raw.optional === true ? { optional: true } : {}),
  }
}

/** Parse one card file. Throws with a path-bearing message so a bad card is findable. */
export function parseCard(text: string, file: string): Card {
  const data = load(text)
  if (!isRecord(data)) throw new Error('顶层必须是映射')
  const stage = data.stage
  if (typeof stage !== 'string' || !CARD_STAGES.includes(stage as CardStage)) {
    throw new Error(`stage 必须是 ${CARD_STAGES.join('/')} 之一`)
  }
  if (!nonEmpty(data.path)) throw new Error('path 不能为空')
  if (!nonEmpty(data.title)) throw new Error('title 不能为空')
  if (!nonEmpty(data.purpose)) throw new Error('purpose 不能为空')
  if (!Array.isArray(data.sections) || data.sections.length === 0) throw new Error('sections 不能为空')
  const sections = data.sections.map((item, index) => parseSection(item, `sections[${String(index)}]`))
  const ids = new Set<string>()
  for (const section of sections) {
    if (ids.has(section.id)) throw new Error(`重复的 section id：${section.id}`)
    ids.add(section.id)
  }
  return {
    stage: stage as CardStage,
    path: data.path.trim(),
    title: data.title.trim(),
    purpose: data.purpose.trim(),
    ...(nonEmpty(data.note) ? { note: data.note.trim() } : {}),
    ...(nonEmpty(data.guide) ? { guide: data.guide.trim() } : {}),
    ...(data.flexible === true ? { flexible: true } : {}),
    unit: data.unit === 'words' ? 'words' : 'chars',
    sections,
  }
}

let cached: CardLoad | undefined

/** Load every card once. A malformed card is reported, never thrown: the audit
 *  must keep working when the human is editing a card mid-session. */
export function loadCards(dir = packageCardsDir()): CardLoad {
  if (dir === packageCardsDir() && cached !== undefined) return cached
  const errors: string[] = []
  const cards: Card[] = []
  let files: string[]
  try {
    files = readdirSync(dir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.endsWith('.yaml'))
      .map((entry) => entry.name)
      .sort()
  } catch (error) {
    return { cards: [], errors: [`cards/ 不可读：${error instanceof Error ? error.message : String(error)}`] }
  }
  for (const file of files) {
    try {
      cards.push(parseCard(readFileSync(resolve(dir, file), 'utf8'), file))
    } catch (error) {
      errors.push(`${file}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }
  const result: CardLoad = { cards, errors }
  if (dir === packageCardsDir()) cached = result
  return result
}

/** Drop the cache — tests, after an edit to the cards. */
export function resetCards(): void {
  cached = undefined
}

export function cardsForStage(stage: string, load = loadCards()): readonly Card[] {
  return load.cards.filter((card) => card.stage === stage)
}

/** Match an artifact path against a card, accepting the experiment-wide glob. */
export function cardForPath(path: string, load = loadCards()): Card | undefined {
  const normalized = path.trim().replace(/\\/g, '/').replace(/^\.\/+/, '')
  return load.cards.find((card) => {
    if (card.path === normalized) return true
    if (!card.path.includes('*')) return false
    const pattern = new RegExp(`^${card.path.split('*').map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[^/]+')}$`)
    return pattern.test(normalized)
  })
}

// ── rendering (the feed) ─────────────────────────────────────────────────

function shareLabel(section: CardSection): string {
  if (section.share === undefined) return ''
  return `（约占正文 ${String(section.share.min)}–${String(section.share.max)}%，只作参考）`
}

function aliasLabel(section: CardSection): string {
  if (section.aliases === undefined || section.aliases.length === 0) return ''
  return `　也可叫：${section.aliases.join(' / ')}`
}

export function renderCard(card: Card): string {
  const lines: string[] = []
  lines.push(`【写作卡】${card.title} → ${card.path}`)
  lines.push(`用途：${card.purpose}`)
  lines.push('先定词：每节的用词来自你的项目用词表（other/assets/glossary.md）。遇到没有词的概念，先补一行再写，不要顺手造。')
  lines.push('卡里的例句示范论据怎么摆（数字、分母、对照），不示范句长：句长照 other/assets/voice-examples.md 里的示例段落，你的领域词以项目用词表为准。')
  if (card.note !== undefined) lines.push(`注意：${card.note}`)
  if (card.guide !== undefined) lines.push(`篇幅：${card.guide}`)
  card.sections.forEach((section, index) => {
    const count = section.items === undefined ? '' : `　${String(section.items.min)}–${String(section.items.max)} 条`
    const body = section.items === undefined
      ? `${shareLabel(section)}${aliasLabel(section)}`
      : `${count}${aliasLabel(section)}`
    lines.push('')
    // A strict card's optional section is one the contract lets the author skip;
    // a flexible card's optional section is one the venue or the paper type may
    // not need. The two read differently to a model deciding what to write.
    const skip = section.optional === true ? (card.flexible === true ? '　按投稿可增减' : '　可省') : ''
    lines.push(`■ ${String(index + 1)}. ${section.title}${body}${skip}`)
    lines.push(`  问：${section.ask}`)
    if (section.form !== undefined) lines.push(`  形：${section.form}`)
    for (const pair of section.pairs ?? []) {
      lines.push(`  差：「${pair.bad}」　← ${pair.why}`)
      lines.push(`  好：「${pair.good}」`)
      lines.push(`  能这么写的条件：${pair.when}`)
    }
  })
  return lines.join('\n')
}

export function renderCards(cards: readonly Card[]): string {
  return cards.map(renderCard).join('\n\n')
}

/**
 * One line that turns the card's share ranges into this project's pages.
 *
 * The card says "Introduction is 8–16% of the body"; only the venue says what a
 * body is. The line arrives with the card at skill start, because "about one
 * page" is a thing an author can act on and "8–16%" is a thing they translate in
 * their head, once per section.
 */
export function shareGuide(card: Card, venue: Venue | null): string {
  const sized = card.sections.filter((section) => section.share !== undefined)
  if (sized.length === 0) return ''
  if (venue === null) {
    return '篇幅：还没有 paper/venue.yaml。占比按正文实际词数算；投哪里、正文几页写进 paper/venue.yaml，就能把占比换算成页数。'
  }
  const pages = (percent: number): string => ((venue.bodyWords * percent) / 100 / venue.wordsPerPage).toFixed(1)
  const parts = sized.slice(0, 4).map((section) => {
    const share = section.share as CardShare
    return `${section.title} ${String(share.min)}–${String(share.max)}% ≈ ${pages(share.min)}–${pages(share.max)} 页`
  })
  return `篇幅：${venue.venue} ${String(venue.pages)} 页 ≈ ${String(venue.bodyWords)} 词（每页按 ${String(venue.wordsPerPage)} 词估）。${parts.join('；')}；其余按同一比例。`
}

// ── checking (the safety net, not the mechanism) ─────────────────────────

const HEADING_RE = /^##[ \t]+(.+?)[ \t]*$/gm
/** A paper's sections are `\section{...}`; starred and short-title forms both occur. */
const TEX_HEADING_RE = /^[ \t]*\\section\*?(?:\[[^\]]*\])?\{([^}]*)\}(?:[ \t]*\\label\{[^}]*\})?[ \t]*$/gm
const ITEM_RE = /^\s*(?:[-*+]|\d+[.)])\s+\S/
// The lookahead form would be cleaner, but `replace` needs a match it can strip
// without eating the first character of the item.
const ITEM_MARK_RE = /^\s*(?:[-*+]|\d+[.)]|\\item\b)\s*/

/** Markers that mean the section is a promise, not a paragraph. */
const PLACEHOLDER_RE = /待补|待填|待定|待写|占位|TBD|TODO|⟨/

export interface DocSection {
  readonly title: string
  readonly body: string
}

/** Code-point length: a Chinese character counts as one. */
export function charCount(text: string): number {
  return [...text].length
}

/** English prose is measured in words; Chinese prose in characters. */
export function wordCount(text: string): number {
  return text.split(/\s+/).filter((word) => word !== '').length
}

export function measure(text: string, unit: 'chars' | 'words'): number {
  return unit === 'words' ? wordCount(text) : charCount(text)
}

export function normalizeHeading(raw: string): string {
  return raw
    // Leading numbering, both systems: `1.` / `1)` and 一、 / （一） / 第一、.
    // Without the Chinese half, a survey written as `## 一、问题与威胁模型`
    // reported every section as unknown — the common numbering style in the
    // real documents this framework is for.
    // Arabic numbering may be followed by anything (`3 缺口`); a Chinese
    // numeral must be followed by a separator or whitespace, because `一句话`
    // starts with 一 and is not a heading number. Stripping it turned the card
    // title 「一句话的增量」 into 「句话的增量」 and made the section unmatchable.
    .replace(/^\s*[（(]?\d{1,3}[)）]?[.、)）:：]?\s*/, '')
    .replace(/^\s*[（(]?(?:[一二三四五六七八九十]{1,3}|第[一二三四五六七八九十百]+[章节])[)）]?(?:[.、)）:：]\s*|\s+)/, '')
    .replace(/[\s:：、,，。.]/g, '')
    .trim()
}

/**
 * Split an artifact into its top-level sections.
 *
 * Markdown splits on `##` with the frontmatter excluded; LaTeX splits on
 * `\section{...}`. Subsections stay inside their parent in both cases.
 */
export function docSections(text: string, file = ''): DocSection[] {
  const isTex = /\.tex$/i.test(file)
  const front = isTex ? { present: false, body: text } : splitFrontmatter(text)
  const body = front.present ? front.body : text
  const matches = [...body.matchAll(isTex ? TEX_HEADING_RE : HEADING_RE)]
  return matches.map((match, index) => {
    const start = (match.index ?? 0) + match[0].length
    const end = index + 1 < matches.length ? (matches[index + 1]?.index ?? body.length) : body.length
    return { title: (match[1] ?? '').trim(), body: body.slice(start, end).trim() }
  })
}

/** List items in a section body: bullets, numbered lines, table rows. */
export function sectionItems(body: string): string[] {
  const lines = body.split('\n')
  const items: string[] = []
  let current: string | undefined
  for (const line of lines) {
    if (ITEM_RE.test(line)) {
      if (current !== undefined) items.push(current.trim())
      current = line.replace(ITEM_MARK_RE, '').trim()
      continue
    }
    // A table row is an item; the header and the --- separator are not.
    if (line.trim().startsWith('|') && !/^\s*\|[\s|:-]+\|\s*$/.test(line)) {
      const cells = line.split('|').slice(1, -1).map((cell) => cell.trim())
      if (cells.every((cell) => cell !== '')) {
        if (current !== undefined) items.push(current.trim())
        current = cells.join(' ')
      }
      continue
    }
    if (current !== undefined && line.trim() !== '') current = `${current} ${line.trim()}`
  }
  if (current !== undefined) items.push(current.trim())
  return items.filter((item) => item !== '')
}

function clip(text: string, max: number): string {
  return [...text].length <= max ? text : `${[...text].slice(0, max).join('')}…`
}

/** Matching index: card titles plus every alias, all normalized. */
function titleIndex(card: Card): Map<string, CardSection> {
  const index = new Map<string, CardSection>()
  for (const section of card.sections) {
    index.set(normalizeHeading(section.title), section)
    for (const alias of section.aliases ?? []) index.set(normalizeHeading(alias), section)
  }
  return index
}

/** Card position of every section a document actually has, in document order. */
function matchedOrder(sections: readonly DocSection[], index: Map<string, CardSection>, card: Card): number[] {
  const order = new Map(card.sections.map((section, position) => [section.id, position]))
  return sections
    .map((section) => index.get(normalizeHeading(section.title)))
    .filter((section): section is CardSection => section !== undefined)
    .map((section) => order.get(section.id) ?? -1)
}

function outOfOrder(sequence: readonly number[]): boolean {
  for (let i = 1; i < sequence.length; i += 1) {
    if ((sequence[i] ?? 0) < (sequence[i - 1] ?? 0)) return true
  }
  return false
}

function shareIssues(
  card: Card,
  sections: readonly DocSection[],
  index: Map<string, CardSection>,
  budget: CardBudget | undefined,
): CardIssue[] {
  if (budget === undefined) return []
  const issues: CardIssue[] = []
  const total = sections.reduce((sum, section) => sum + measure(section.body, card.unit), 0)
  if (total === 0) return []
  // A card section may be carried by more than one document section (Background
  // and Related Work both answer to `related`); the share is theirs together.
  const words = new Map<string, number>()
  for (const section of sections) {
    const match = index.get(normalizeHeading(section.title))
    if (match === undefined) continue
    words.set(match.id, (words.get(match.id) ?? 0) + measure(section.body, card.unit))
  }
  for (const section of card.sections) {
    if (section.share === undefined) continue
    const measured = words.get(section.id) ?? 0
    if (measured === 0) continue
    const actual = (measured / total) * 100
    // Generous band on purpose: a share is orientation, and a section at twice
    // the usual weight is a judgement call, not a defect. Only a gross
    // misallocation is worth a sentence.
    if (actual <= section.share.max * 1.5 && actual >= section.share.min / 2) continue
    const u = card.unit === 'words' ? '词' : '字'
    const pages = measured / budget.wordsPerPage
    issues.push({
      code: 'doc.section.share',
      severity: 'warning',
      message: `${section.title} 占正文 ${actual.toFixed(0)}%（${String(measured)} ${u}，约 ${pages.toFixed(1)} 页），常见是 ${String(section.share.min)}–${String(section.share.max)}%`,
      fix: actual > section.share.max
        ? '把放不进这一节的材料删掉或移到附录；篇幅是这一节的问题，不是全文的问题'
        : '这一节承担的是别的节在替它做的事；补上它该回答的那个问题，或者把它并进相邻的节',
    })
  }
  return issues
}

/**
 * Where each section landed, section by section.
 *
 * Returned by the write tool so the next edit can be targeted: without it the
 * model re-reads a four-kilobyte document to learn which section drifted, and
 * re-reading is half the cost of rewriting. This is a receipt, not a quota:
 * the numbers are followed by the shape the section owes, and a problem only
 * appears when the shape is broken.
 */
export function sectionTable(file: string, text: string, card: Card, budget?: CardBudget): string {
  const u = card.unit === 'words' ? '词' : '字'
  const sections = docSections(text, file)
  const index = titleIndex(card)
  const total = sections.reduce((sum, section) => sum + measure(section.body, card.unit), 0)
  const lines = [card.flexible === true ? `节检查（${u}；占比只作参考，不是配额）：` : '节检查：']
  const hit = new Set<string>()
  const showShare = total > 0 && sections.some((section) => index.get(normalizeHeading(section.title))?.share !== undefined)
  for (const section of sections) {
    const match = index.get(normalizeHeading(section.title))
    if (match === undefined) {
      lines.push(card.flexible === true
        ? `- ${section.title}：卡外小节（成稿卡不限制，但 claim 要能在 claims-map 里查到）`
        : `- ${section.title}：卡外小节`)
      continue
    }
    hit.add(match.id)
    const measured = measure(section.body, card.unit)
    const share = showShare && total > 0 ? `，${((measured / total) * 100).toFixed(0)}%` : ''
    const ask = `  问：${clip(match.ask, 70)}`
    const advise = (problem: string): void => {
      lines.push(`  ↳ ${problem}`)
      const pair = match.pairs?.[0]
      if (pair !== undefined) lines.push(`  ↳ 例句 — 差（${pair.why}）：${clip(pair.bad, 55)}｜好：${clip(pair.good, 80)}`)
    }
    if (match.items === undefined) {
      lines.push(`- ${section.title}：${String(measured)} ${u}${share}`)
      lines.push(ask)
      if (match.form !== undefined) lines.push(`  ↳ 形：${clip(match.form, 90)}`)
      if (budget !== undefined && match.share !== undefined) {
        const pages = measured / budget.wordsPerPage
        lines.push(`  ↳ 篇幅：约 ${pages.toFixed(1)} 页（建议占正文 ${String(match.share.min)}–${String(match.share.max)}%）`)
      }
      if (section.body.trim() === '') advise('空节')
      else if (PLACEHOLDER_RE.test(section.body)) advise('还有占位（⟨…⟩ / 待补 / TBD）')
      continue
    }
    const items = sectionItems(section.body)
    lines.push(`- ${section.title}：${String(items.length)} 条（要 ${String(match.items.min)}–${String(match.items.max)} 条）${share}`)
    lines.push(ask)
    if (match.form !== undefined) lines.push(`  ↳ 形（每条）：${clip(match.form, 90)}`)
    if (items.length > match.items.max || items.length < match.items.min) advise(`条数 ${String(items.length)}，卡里要 ${String(match.items.min)}–${String(match.items.max)}`)
    else if (PLACEHOLDER_RE.test(section.body)) advise('还有占位（⟨…⟩ / 待补 / TBD）')
  }
  const sequence = matchedOrder(sections, index, card)
  if (outOfOrder(sequence)) {
    const wanted = card.sections.map((section) => section.title).join(' → ')
    lines.push(`- 顺序：正文的节序和卡不一致；卡里是 ${wanted}`)
  }
  const missing = card.sections.filter((section) => (section.optional !== true) && !hit.has(section.id))
  if (missing.length > 0) lines.push(`- 还没写：${missing.map((section) => section.title).join('、')}`)
  return lines.join('\n')
}

/**
 * Check one artifact against its card.
 *
 * The hard errors are about structure: a section the card never named (strict
 * cards), a required section that is missing, a section with no content at all,
 * and — for internal contracts — broken order. Length is never an error; a
 * share far from the card's range is a warning, and only when the project has
 * declared its own page budget.
 */
export function checkAgainstCard(
  file: string,
  text: string,
  card: Card,
  options: { readonly budget?: CardBudget } = {},
): CardIssue[] {
  const issues: CardIssue[] = []
  const sections = docSections(text, file)
  if (sections.length === 0) {
    issues.push({
      code: 'doc.sections.missing',
      severity: 'error',
      message: `${file} 没有一级小节；写作卡要求 ${String(card.sections.length)} 节：${card.sections.map((item) => item.title).join('、')}`,
      fix: `按写作卡分节，每节一个 ## 标题：${card.sections.map((item) => `## ${item.title}`).join(' / ')}`,
    })
    return issues
  }
  const index = titleIndex(card)
  const seen = new Set<string>()
  const unknown: string[] = []

  for (const section of sections) {
    const match = index.get(normalizeHeading(section.title))
    if (match === undefined) {
      // A paper's section set is the author's call: Background, Limitations,
      // an appendix. An internal contract's section set is the project's
      // interface, and a section outside it is a different stage's work.
      if (card.flexible !== true) unknown.push(section.title)
      continue
    }
    seen.add(match.id)
    if (section.body.trim() === '') {
      issues.push({
        code: 'doc.section.empty',
        severity: 'error',
        message: `${file}「${section.title}」是空节：只有一个标题`,
        fix: `这一节要回答：${match.ask}`,
      })
      continue
    }
    if (PLACEHOLDER_RE.test(section.body)) {
      issues.push({
        code: 'doc.section.placeholder',
        severity: 'warning',
        message: `${file}「${section.title}」还有占位（⟨…⟩ / 待补 / TBD）：这是给下一轮留的记号，不是内容`,
        fix: '把占位换成这个项目的事实，或删掉这一条',
      })
    }
    if (match.items !== undefined) {
      const items = sectionItems(section.body)
      if (items.length < match.items.min || items.length > match.items.max) {
        issues.push({
          code: 'doc.items.count',
          severity: 'warning',
          message: `${file}「${section.title}」有 ${String(items.length)} 条，写作卡要求 ${String(match.items.min)}–${String(match.items.max)} 条`,
          fix: items.length > match.items.max
            ? '条数超了说明没收口：合并同类，或删掉最弱的一条'
            : `少于 ${String(match.items.min)} 条说明这一节还没做完；补齐或说明为什么只有这么多`,
        })
      }
    }
  }

  if (unknown.length > 0) {
    issues.push({
      code: 'doc.section.unknown',
      severity: 'error',
      message: `${file} 有写作卡之外的小节：${unknown.join('、')}`,
      fix: `只写这几节：${card.sections.map((item) => item.title).join('、')}。多出来的是别的阶段的活`,
    })
  }
  const sequence = matchedOrder(sections, index, card)
  if (outOfOrder(sequence) && seen.size > 1) {
    issues.push({
      code: 'doc.section.order',
      severity: card.flexible === true ? 'warning' : 'error',
      message: `${file} 的节序和写作卡不一致；卡里是 ${card.sections.map((item) => item.title).join(' → ')}`,
      fix: `按卡的顺序排：${card.sections.map((item) => item.title).join(' → ')}`,
    })
  }
  const missing = card.sections.filter((section) => section.optional !== true && !seen.has(section.id))
  if (missing.length > 0) {
    issues.push({
      code: 'doc.section.missing',
      severity: 'error',
      message: `${file} 缺少写作卡要求的小节：${missing.map((item) => item.title).join('、')}`,
      fix: `补齐：${missing.map((item) => `## ${item.title}`).join(' / ')}`,
    })
  }
  issues.push(...shareIssues(card, sections, index, options.budget))
  return issues
}
