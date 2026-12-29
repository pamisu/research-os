/**
 * Vocabulary: the field lexicon and the project glossary.
 *
 * The rule this encodes is a range, not a list. A glossary can never be
 * complete — the model will meet a concept it has no word for — so the
 * mechanism is not "write only these words" but "the words come from here":
 *
 * - the field lexicon says what things are called in this field (concept ->
 *   term -> one plain sentence), and it is seeded into the project;
 * - the project glossary is the 15-25 words this project actually uses, and it
 *   is what the other stages read;
 * - a word used inside quotes that is in neither is a coined term, and coining
 *   has a price: register it, or use the existing word.
 *
 * The audit only catches the cheap half (quoted words that were never
 * registered). The feed is what does the work.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { dump, load } from 'js-yaml'

export interface LexiconEntry {
  /** The concept, in the field's own English name. Look things up by this. */
  readonly concept: string
  /** The Chinese word this field uses for it. */
  readonly term: string
  /** One plain sentence a newcomer can follow. */
  readonly definition: string
}

export interface Lexicon {
  readonly field: string
  readonly label: string
  readonly entries: readonly LexiconEntry[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function nonEmpty(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== ''
}

/** Locate the shipped lexicon/ directory from the bundled or the tsc layout. */
export function packageLexiconDir(): string {
  const override = process.env.RESEARCH_OS_LEXICON_DIR
  if (override !== undefined && override.trim() !== '') return resolve(override)
  const here = dirname(fileURLToPath(import.meta.url))
  const candidates = [
    resolve(here, '..', 'lexicon'),
    resolve(here, '..', '..', '..', 'lexicon'),
    resolve(here, '..', '..', 'lexicon'),
    resolve(process.cwd(), 'lexicon'),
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

export function parseLexicon(text: string, file: string): Lexicon {
  const data = load(text)
  if (!isRecord(data)) throw new Error(`${file}: 顶层必须是映射`)
  if (!nonEmpty(data.field)) throw new Error(`${file}: field 不能为空`)
  if (!Array.isArray(data.entries) || data.entries.length === 0) throw new Error(`${file}: entries 不能为空`)
  const entries = data.entries.map((raw, index): LexiconEntry => {
    if (!isRecord(raw)) throw new Error(`${file}: entries[${String(index)}] 必须是映射`)
    if (!nonEmpty(raw.concept)) throw new Error(`${file}: entries[${String(index)}].concept 不能为空`)
    if (!nonEmpty(raw.term)) throw new Error(`${file}: entries[${String(index)}].term 不能为空`)
    if (!nonEmpty(raw.definition)) throw new Error(`${file}: entries[${String(index)}].definition 不能为空`)
    return { concept: raw.concept.trim(), term: raw.term.trim(), definition: raw.definition.trim() }
  })
  return { field: data.field.trim(), label: nonEmpty(data.label) ? data.label.trim() : data.field.trim(), entries }
}

/**
 * The one global lexicon: computer science, security and AI, methods included.
 *
 * It is deliberately broad and deliberately single. A per-project field flag
 * made the human choose a bucket before they knew what the project would need,
 * and it froze a table that should grow. The project's own words live in its
 * glossary, produced at survey; this file is the public vocabulary underneath.
 */
export const GLOBAL_LEXICON = 'cs-security-ai'

let cached: Lexicon | undefined

export function loadLexicon(dir = packageLexiconDir()): Lexicon | undefined {
  if (dir === packageLexiconDir() && cached !== undefined) return cached
  const name = `${GLOBAL_LEXICON}.yaml`
  let lexicon: Lexicon | undefined
  try {
    lexicon = parseLexicon(readFileSync(resolve(dir, name), 'utf8'), name)
  } catch {
    lexicon = undefined
  }
  if (dir === packageLexiconDir()) cached = lexicon
  return lexicon
}

export function resetLexicon(): void {
  cached = undefined
}

/** Serialise a lexicon for the project-owned copy under `other/assets/`. */
export function serializeLexicon(lexicon: Lexicon): string {
  return dump({ field: lexicon.field, label: lexicon.label, entries: lexicon.entries }, { lineWidth: 120 })
}

/** The project's own copy, seeded at scaffold time and editable afterwards. */
export function readProjectLexicon(root: string): Lexicon | undefined {
  try {
    const text = readFileSync(resolve(root, PROJECT_LEXICON), 'utf8')
    return parseLexicon(text, PROJECT_LEXICON)
  } catch {
    return undefined
  }
}

/** Read the glossary; a missing or empty file is not an error here. */
export function readProjectGlossary(root: string): GlossaryEntry[] {
  try {
    return parseGlossary(readFileSync(resolve(root, GLOSSARY_PATH), 'utf8'))
  } catch {
    return []
  }
}

/** The whole lexicon, compactly: one line per concept. */
export function renderLexicon(lexicon: Lexicon): string {
  const lines = [
    `【领域词库】${lexicon.label}（${String(lexicon.entries.length)} 个概念）`,
    '左边是意思，中间是这个领域用的词。写的时候从左边找词，不要从右边猜意思；表里没有就先补一行再写。',
  ]
  for (const entry of lexicon.entries) lines.push(`- ${entry.concept}｜${entry.term}｜${entry.definition}`)
  return lines.join('\n')
}

// ── the project glossary (other/assets/glossary.md) ──────────────────────

export const GLOSSARY_PATH = 'other/assets/glossary.md'
export const PROJECT_LEXICON = 'other/assets/lexicon.yaml'

/** One concept the project decided to use, with the word it settled on. */
export interface GlossaryEntry {
  readonly concept: string
  readonly term: string
  readonly definition: string
  /**
   * `project`: this project's word. `field`: a word the wider field should have,
   * nominated for the global table. Promotion is slow and human-decided, which
   * is the point — the global table changes rarely, the project table often.
   */
  readonly scope: 'project' | 'field'
  readonly historical?: boolean
  /**
   * Where the term actually appeared: a paper reference (arXiv 2609.28915 §3,
   * preferred — the harvest is grounded in what was read) or 全局词表 for a
   * domain-standard word. A term without a source is a term nobody vouches for.
   */
  readonly source?: string
}

const TABLE_ROW = /^\|(.+)\|\s*$/
const SEPARATOR_ROW = /^\|[\s|:-]+\|\s*$/

/**
 * Read the glossary table. The format is fixed because the audit reads it:
 *
 *   | 概念（英文） | 用词 | 一句定义 |
 *   | prompt injection | 提示注入 | 把指令藏进…… |
 */
export function parseGlossary(text: string): GlossaryEntry[] {
  const entries: GlossaryEntry[] = []
  for (const line of text.split('\n')) {
    if (!TABLE_ROW.test(line) || SEPARATOR_ROW.test(line)) continue
    const cells = (line.match(TABLE_ROW)?.[1] ?? '').split('|').map((cell) => cell.trim())
    if (cells.length < 3) continue
    const [concept, term, definition, scopeCell] = cells as [string, string, string, string | undefined]
    // The header row names the columns instead of filling them.
    if (term === '' || /^用词$|^term$/i.test(term)) continue
    if (/^-+$/.test(concept)) continue
    const scope = scopeCell !== undefined && /领域|field/i.test(scopeCell) ? 'field' : 'project'
    const source = cells[4] === undefined ? undefined : cells[4].trim()
    entries.push({ concept: concept === '' ? '(待补)' : concept, term, definition, scope, ...(/^(历史|historical)$/i.test(scopeCell ?? '') ? { historical:true } : {}), ...(source === '' ? {} : { source }) })
  }
  return entries
}

/** The glossary as the model reads it before writing. */
export function renderGlossary(entries: readonly GlossaryEntry[]): string {
  const lines = [
    `【项目用词表】${String(entries.length)} 个词。正文只能用这些词表示对应的概念。`,
    '遇到表里没有的概念：先补一行再写，并在那一行写清为什么现成的词不够用。',
  ]
  for (const entry of entries) {
    const marks = [
      entry.historical ? '仅供复核旧材料' : '',
      entry.scope === 'field' ? '领域词，已提名进全局表' : '',
      entry.source === undefined ? '来源缺失' : entry.source,
    ].filter((part) => part !== '')
    lines.push(`- ${entry.term}（${entry.concept}）：${entry.definition}［${marks.join('；')}］`)
  }
  return lines.join('\n')
}

// ── rejected terms: words the human has turned down (other/assets/rejected-terms.md) ──

/**
 * Words the human refused, one per line. A term the human rejected is rejected
 * everywhere: this is the one list that overrides the glossary, because the
 * glossary licenses a word while this file retires it.
 *
 * The line may carry the replacement after an arrow, `中介 → mediation`; only
 * the part before the arrow is the rejected word.
 */
export const REJECTED_PATH = 'other/assets/rejected-terms.md'

function parseRejected(text: string): string[] {
  const terms: string[] = []
  for (const raw of text.split('\n')) {
    const line = raw.replace(/^[-*+]\s*/, '').trim()
    if (line === '' || line.startsWith('#') || line.startsWith('|')) continue
    // `原词 → 换成` is unambiguous. A bare line counts only when it is one short
    // word with no punctuation: otherwise a sentence explaining the list would
    // be read as a term, which is how "规则" once became a banned word.
    const parts = line.split('→')
    if (parts.length >= 2) {
      const term = (parts[0] ?? '').trim()
      if (term !== '' && [...term].length <= 12) terms.push(term)
      continue
    }
    if (/[：:，,；;。！？、\s]/.test(line)) continue
    if ([...line].length < 1 || [...line].length > 8) continue
    terms.push(line)
  }
  return [...new Set(terms)]
}

export function readRejectedTerms(root: string): string[] {
  try {
    return parseRejected(readFileSync(resolve(root, REJECTED_PATH), 'utf8'))
  } catch {
    return []
  }
}

/** Rejected words that occur in the text, with the count that makes them visible. */
export function rejectedTermHits(root: string, text: string): string[] {
  const found: string[] = []
  for (const term of readRejectedTerms(root)) {
    const uses = text.split(term).length - 1
    if (uses > 0) found.push(`${term}×${String(uses)}`)
  }
  return found
}

// ── coined terms: the quarantine table (other/assets/coined.md) ──────────

export const COINED_PATH = 'other/assets/coined.md'

export interface CoinedEntry {
  /** The coined term. It lives outside the term base until it is grounded. */
  readonly term: string
  /** Why no existing word was enough. Without this the coinage is a habit. */
  readonly why: string
  /** Where it is first used, so a reader can see it in context. */
  readonly where: string
}

export function parseCoined(text: string): CoinedEntry[] {
  const entries: CoinedEntry[] = []
  for (const line of text.split('\n')) {
    if (!TABLE_ROW.test(line) || SEPARATOR_ROW.test(line)) continue
    const cells = (line.match(TABLE_ROW)?.[1] ?? '').split('|').map((cell) => cell.trim())
    if (cells.length < 3) continue
    const [term, why, where] = cells as [string, string, string]
    if (term === '' || /^自创术语$/.test(term)) continue
    if (/^-+$/.test(term)) continue
    if (why === '' || where === '') continue
    entries.push({ term, why, where })
  }
  return entries
}

export function readCoined(root: string): CoinedEntry[] {
  try {
    return parseCoined(readFileSync(resolve(root, COINED_PATH), 'utf8'))
  } catch {
    return []
  }
}

/**
 * Words the document itself marked as terms. A phrase quoted once is emphasis;
 * quoted three times it is nomenclature, and nomenclature must be licensed —
 * the term base or the quarantine table, nothing else.
 */
export function quotedTerms(text: string): string[] {
  const terms = new Set<string>()
  for (const match of text.matchAll(/[“「]([^”」]{2,12})[”」]/g)) {
    const raw = (match[1] ?? '').trim()
    if (raw === '') continue
    if (/[。！？；，、]/.test(raw)) continue
    if (/^\d+$/.test(raw)) continue
    terms.add(raw)
  }
  return [...terms]
}

/**
 * Prose files whose vocabulary the audit and the write receipt both police.
 * Verdicts, reviews and responses are not on the list: there quoting is
 * reporting what someone else wrote, not naming a concept of one's own.
 */
export const TERM_AUDITED_FILES: readonly string[] = [
  'plan.md',
  'literature/survey.md',
  'literature/novelty.md',
  'paper/main.tex',
]

/**
 * Terms the text uses as nomenclature (quoted and repeated) that neither the
 * glossary nor the quarantine table licenses. One home for the rule: the gate
 * reports it from the audit, the write receipt reports it at the point of
 * writing — mid-turn decay is why the receipt needs it too.
 */
export function unlicensedTerms(root: string, text: string, licensed?: ReadonlySet<string>): string[] {
  const allowed = licensed ?? new Set([
    ...readProjectGlossary(root).map((entry) => entry.term),
    ...readCoined(root).map((entry) => entry.term),
  ])
  const found: string[] = []
  for (const term of quotedTerms(text)) {
    if (allowed.has(term)) continue
    // Two-character words get quoted for emphasis all the time, so a
    // quarantine question needs at least three characters to point at.
    if ([...term].length < 3) continue
    const uses = text.split(term).length - 1
    if (uses >= 3) found.push(`「${term}」×${String(uses)}`)
  }
  return found
}
