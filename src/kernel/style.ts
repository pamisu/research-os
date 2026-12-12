/**
 * Deterministic style checks for research prose.
 *
 * The checker is deliberately conservative: it flags the mechanical patterns
 * that make AI-assisted research writing hard to read (defensive chains, vague
 * attribution, false balance, absolute+disclaimer pairs, long sentences,
 * jargon runs, term drift, duplicated sentences, missing connectives, vague
 * quantifiers, hedge density, fake causal connectives, abstraction without an
 * action). It never claims to judge scientific quality, and every issue is a
 * warning that the author/reviewer can accept or override.
 *
 * The rules are heuristics, not a grammar checker. They are tuned for Chinese
 * research prose with English terms; LaTeX commands and YAML frontmatter are
 * stripped before matching so a paper's markup does not create false positives.
 */

export type StyleSeverity = 'warning' | 'info'

export interface StyleIssue {
  readonly code: string
  readonly severity: StyleSeverity
  /** 1-based line in the original text. */
  readonly line: number
  readonly message: string
  readonly excerpt: string
  readonly fix: string
}

/** Sentence-length distribution of the example paragraphs the prose imitates. */
export interface LengthBaseline {
  readonly median: number
  readonly p90: number
  /** Where the numbers came from, so a receipt can name the corpus. */
  readonly source: string
}

export interface LengthProfile {
  readonly median: number
  readonly p90: number
  readonly max: number
  /** Sentences longer than twice the baseline p90, when a baseline exists. */
  readonly over: number
}

export interface StyleReport {
  readonly issues: StyleIssue[]
  readonly counts: Readonly<Record<string, number>>
  readonly paragraphs: number
  readonly sentences: number
  /** Measured sentence lengths, so a receipt can compare against the examples. */
  readonly lengths?: LengthProfile
}

export interface StyleOptions {
  readonly path?: string
  readonly lang?: 'zh' | 'en' | 'auto'
  /**
   * The sentence-length distribution measured from the paper paragraphs the
   * author imitates. Absent means the project has no example corpus yet, and
   * the check says so instead of inventing a fixed limit.
   */
  readonly baseline?: LengthBaseline
}

const DEFENSIVE = /不代表|不构成|不意味着|不应视为|不表示|不认定|不保证|不能保证|不排除|不应被理解为/
const DISCLAIMER = /不构成|不代表|不意味着|不应视为|不表示|不认定|不保证|不能保证|不排除|不应被理解为/
const ABSOLUTE = /全面解决|彻底解决|显著提升|有效保障|必然|根治|消除|guaranteed|always|never|彻底/i
const VAGUE_ATTRIBUTION = /相关研究|研究表明|业内|普遍认为|数据显示|实践证明|有学者|某平台|某企业|某机构|众所周知|一般认为/
const FALSE_BALANCE = /但也要看到|不能一概而论|同时也要注意|需结合实际情况|另一方面|话虽如此|然而也需要/
const CONNECTIVE = /因为|由于|所以|因此|但是|但|然而|不过|可是|而|如果|若|虽然|尽管|于是|接着|然后|也就是说|换句话说|具体来说|比如|例如|这说明|这意味着|可见|总之|另外|同时|此外|反而|其实|既然|只要|除非/
const CONCLUSION = /因此|所以|结论|我们选择|取舍|下一步|在本工作中|我们采用|最终|这表明|这说明|综上|我们的判断/
const CAUSAL_PREMISE = /因为|由于|基于|鉴于|既然|由[^。]{0,20}导致|来自|源自/
const CAUSAL_CONNECTIVE = /因此|从而|所以/
const VAGUE_QUANTIFIER = /显著|明显|大幅|较好|较强|一定程度上|若干|一些|较多|较少/
const ACTION = /测|跑|比较|记录|复现|调用|读取|写入|删除|阈值|分母|样本|表\s*\d|图\s*\d|路径|命令|脚本|实验|数据|指标|基线|预算|n\s*=|p\s*[<=]/
const ABSTRACT = /(?:[\u4e00-\u9fff]{1,4})(?:性|化|度|面|层|域|机制|体系|框架|路径|范式|表征|对齐|收敛|赋能|闭环|抓手)/
const SOURCE = /\\cite|arxiv|doi|https?:\/\/|et al|20\d{2}|《|》|表\s*\d|图\s*\d|n\s*=|p\s*[<=]|置信|CI|数据集|报告|§/i
const EVIDENCE = /%|pp|p\s*[<=]|CI|置信|检验|n\s*=|表\s*\d|图\s*\d|\d/
const LIST_LINE = /^\s*(?:[-*+]\s|\d+[.)]\s|\||#{1,6}\s|```)/

function countMatches(text: string, pattern: RegExp): number {
  const global = pattern.global ? pattern : new RegExp(pattern.source, `${pattern.flags}g`)
  return [...text.matchAll(global)].length
}

function chineseChars(text: string): number {
  return [...text].filter((char) => /[\u4e00-\u9fff]/.test(char)).length
}

function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length
}

function excerpt(text: string, limit = 100): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length <= limit ? clean : `${clean.slice(0, limit)}…`
}

function lineAt(text: string, index: number): number {
  let line = 1
  for (let cursor = 0; cursor < index && cursor < text.length; cursor += 1) {
    if (text[cursor] === '\n') line += 1
  }
  return line
}

interface Chunk {
  readonly text: string
  readonly line: number
}

const LIST_ITEM_START = /^\s*(?:[-*+]\s|\d+[.)]\s)/

function splitParagraphs(text: string): Chunk[] {
  const chunks: Chunk[] = []
  const lines = text.split('\n')
  let buffer: string[] = []
  let bufferLine = 1
  const flush = (): void => {
    const body = buffer.join('\n')
    if (body.trim() !== '') chunks.push({ text: body, line: bufferLine })
    buffer = []
  }
  for (const [index, current] of lines.entries()) {
    // A heading is not prose and never merges with the list under it. Without
    // this cut, `## x` and the first bullet formed one paragraph, and the
    // whole section was judged as a single block - which is how a heading
    // came to be flagged for connectives it did not contain.
    if (/^#{1,6}\s/.test(current)) {
      flush()
      continue
    }
    if (current.trim() === '') {
      flush()
      continue
    }
    // A list item is the unit, the same way a card budgets per item rather
    // than per section: three candidates glued into one paragraph tripped
    // fake_causal on connectives that were three separate "so"s.
    if (LIST_ITEM_START.test(current) && buffer.length > 0) {
      flush()
    }
    if (buffer.length === 0) bufferLine = index + 1
    buffer.push(current)
  }
  flush()
  return chunks
}

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[。！？!?；;])|\n+/)
    .map((item) => item.trim())
    .filter((item) => item !== '' && !/^#{1,6}\s/.test(item) && !/^\|/.test(item))
}

/** Nearest-rank percentile on a sorted copy; 0.9 gives the 90th percentile. */
function percentile(values: readonly number[], at: number): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((left, right) => left - right)
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(at * sorted.length) - 1))
  return sorted[index] ?? 0
}

function profileOf(values: readonly number[]): LengthProfile {
  return {
    median: percentile(values, 0.5),
    p90: percentile(values, 0.9),
    max: values.length === 0 ? 0 : Math.max(...values),
    over: 0,
  }
}

/**
 * Chinese-character length of every prose sentence in a text. Exported because
 * the example corpus is measured with the same ruler as the draft: a limit taken
 * from a paper paragraph and a limit taken from the draft's own median are only
 * comparable when both are counted the same way.
 */
export function sentenceLengths(text: string, path?: string): number[] {
  const source = stripMarkup(text, path)
  const lengths: number[] = []
  for (const paragraph of splitParagraphs(source)) {
    for (const sentence of splitSentences(paragraph.text)) {
      const zh = chineseChars(sentence)
      if (zh > 0) lengths.push(zh)
    }
  }
  return lengths
}

/** Distribution of a text's sentence lengths, for the example corpus. */
export function lengthBaseline(text: string, source: string, path?: string): LengthBaseline | undefined {
  const lengths = sentenceLengths(text, path)
  // Fewer than eight sentences is not a distribution; it is a quote.
  if (lengths.length < 8) return undefined
  const profile = profileOf(lengths)
  return { median: profile.median, p90: profile.p90, source }
}

function isList(text: string): boolean {
  const lines = text.split('\n').filter((line) => line.trim() !== '')
  return lines.length > 0 && lines.filter((line) => LIST_LINE.test(line)).length >= Math.ceil(lines.length * 0.6)
}

function bigrams(text: string): Set<string> {
  const normalized = text.replace(/[^\u4e00-\u9fffA-Za-z0-9]/g, '').toLowerCase()
  const grams = new Set<string>()
  for (let index = 0; index + 1 < normalized.length; index += 1) grams.add(normalized.slice(index, index + 2))
  return grams
}

function jaccard(left: Set<string>, right: Set<string>): number {
  if (left.size === 0 || right.size === 0) return 0
  let intersection = 0
  for (const gram of left) if (right.has(gram)) intersection += 1
  return intersection / (left.size + right.size - intersection)
}

function stripMarkup(text: string, path?: string): string {
  let value = text
  // YAML frontmatter: drop the keys and the fences, keep the block scalars.
  // plan.md carries its argument in `problem: >-`, `claim: >-` and the
  // threshold blocks, and stripping the whole frontmatter was how the densest
  // prose in the project escaped every check. An indented continuation line is
  // prose and is kept; a `key: value` line is not a sentence and is blanked.
  // Line count is preserved so reported lines still point at the file.
  if (value.startsWith('---\n')) {
    const end = value.indexOf('\n---', 3)
    if (end >= 0) {
      const head = value.slice(0, end + 5).split('\n')
      const kept = head.map((line) => {
        if (line.trim() === '---') return ''
        if (/^[A-Za-z_][\w-]*:/.test(line)) return ''
        return line
      })
      value = kept.join('\n') + value.slice(end + 5)
    }
  }
  // Fenced code blocks and inline code.
  value = value.replace(/```[\s\S]*?```/g, (match) => '\n'.repeat((match.match(/\n/g) ?? []).length))
  value = value.replace(/`[^`\n]+`/g, ' code ')
  if (path?.endsWith('.tex') === true) {
    value = value.replace(/(^|[^\\])%.*/g, '$1')
    value = value.replace(/\\(?:begin|end)\{[^}]+\}/g, '\n')
    value = value.replace(/\\cite[a-zA-Z]*\*?(?:\[[^\]]*\])?\{[^}]*\}/g, ' [cite] ')
    value = value.replace(/\\[a-zA-Z]+\*?(?:\[[^\]]*\])?\{([^{}]*)\}/g, '$1')
    value = value.replace(/\\[a-zA-Z]+/g, ' ')
    value = value.replace(/\$[^$]*\$/g, ' math ')
    value = value.replace(/\\\[[\s\S]*?\\\]/g, ' math ')
  }
  return value
}

function push(
  issues: StyleIssue[],
  counts: Record<string, number>,
  source: string,
  code: string,
  line: number,
  message: string,
  fix: string,
  at = 0,
): void {
  issues.push({
    code,
    severity: 'warning',
    line,
    message,
    excerpt: excerpt(source.slice(Math.max(0, at), at + 160)),
    fix,
  })
  counts[code] = (counts[code] ?? 0) + 1
}

/**
 * Check one prose file. `path` only changes LaTeX handling; it is not used to
 * whitelist rules. The returned issues are sorted by line.
 */
export function checkStyle(text: string, options: StyleOptions = {}): StyleReport {
  const source = stripMarkup(text, options.path)
  const issues: StyleIssue[] = []
  const counts: Record<string, number> = {}
  const paragraphs = splitParagraphs(source)
  let sentenceTotal = 0
  const allLengths: number[] = []

  for (const paragraph of paragraphs) {
    const body = paragraph.text
    if (body.trim().length < 20) continue
    const list = isList(body)
    const sentences = splitSentences(body)
    sentenceTotal += sentences.length
    const startLine = paragraph.line

    // 1. Defensive chains: repeated "does not mean / does not constitute" in one paragraph.
    const defensive = countMatches(body, DEFENSIVE)
    if (defensive >= 3) {
      push(issues, counts, body, 'style.defensive_chain', startLine,
        `防御性否定密集（${String(defensive)} 处）`,
        '只保留与主张直接相关的一条；其余改成范围、条件或可测指标，不要连续否定。')
    }

    // 2. Vague attribution without a source in the same sentence.
    for (const sentence of sentences) {
      if (VAGUE_ATTRIBUTION.test(sentence) && !SOURCE.test(sentence)) {
        push(issues, counts, sentence, 'style.vague_attribution', startLine,
          '模糊归因：没有作者/年份/表号/数据路径',
          '补作者-年份-表号/DOI/数据路径；查不到就删掉或写“未核验”。')
        break
      }
    }

    // 3. False balance without a conclusion.
    if (FALSE_BALANCE.test(body) && !CONCLUSION.test(body)) {
      push(issues, counts, body, 'style.false_balance', startLine,
        '过度平衡：只列“另一方面/不能一概而论”，没有取舍',
        '落到一个判断：因此我们选 X，不选 Y；把限制写成适用范围。')
    }

    // 4. Absolute claim + disclaimer in the same paragraph.
    if (ABSOLUTE.test(body) && DISCLAIMER.test(body)) {
      push(issues, counts, body, 'style.absolute_disclaimer', startLine,
        '绝对化与免责并存',
        '把绝对化词改成范围 + 条件 + 可测指标；“不构成保证”不能替代证据。')
    }

    // 5. Sentence length / clause density.
    // This is an outer guard for the pathological sentence, not the style rule.
    // The rule is the distribution against the example paragraphs (5b): a fixed
    // character limit invented by the framework would raise or lower the bar on
    // a project whose papers are written differently.
    let longSentences = 0
    for (const sentence of sentences) {
      const zh = chineseChars(sentence)
      if (zh > 0) allLengths.push(zh)
      const clauses = countMatches(sentence, /由于|因为|因此|但是|然而|并且|同时|以及|如果|为了|从而|使得|在[^。]{0,20}下/g)
      const long = zh > 90 || (zh === 0 && wordCount(sentence) > 55) || clauses >= 5
      if (!long) continue
      longSentences += 1
      if (longSentences > 2) continue
      push(issues, counts, sentence, 'style.sentence_too_long', startLine,
        `句子过长/从句过多（${String(zh)} 字，${String(clauses)} 个从句标记）`,
        '照示例段落拆：一句一个判断，背景、条件、例外各自成句。')
    }

    // 6. Jargon runs + abstraction without an action.
    // A count alone is not the defect: a technical paragraph uses seven abstract
    // nouns and is still concrete when it carries figures. Fire only when there
    // is no figure to stand on - an action verb ("构建") does not ground a claim.
    const abstract = countMatches(body, ABSTRACT)
    const grounded = EVIDENCE.test(body)
    if (!grounded && (abstract >= 7 || (abstract >= 4 && chineseChars(body) > 100))) {
      push(issues, counts, body, 'style.jargon_run', startLine,
        `抽象术语密集（${String(abstract)} 个），缺少具体动作/数字`,
        '每个术语给一句定义或一个例子；加一个动作、数字、路径或对照。')
    }

    // 7. Sentences cut apart with no stated relation.
    // The 2026-11-13 version fired on any four sentences in a row and would
    // flag a terse list that reads perfectly well. This version fires only when
    // the sentences are long enough that a reader cannot guess the relation
    // from adjacency: three or more in a row, each at least 20 Chinese
    // characters, none carrying a connective. A relation is what turns a stack
    // of assertions into an argument, and it is the one thing a reader cannot
    // reconstruct without the author.
    let run: string[] = []
    const flushRun = (): void => {
      if (run.length >= 3) {
        push(issues, counts, run.join(' / '), 'style.no_connective', startLine,
          `连续 ${String(run.length)} 句没有关系词（每句 ≥20 字）`,
          '补一个关系词（因为、所以、但是、例如、也就是说）或拆段；读者不该自己猜这两句是什么关系。')
      }
      run = []
    }
    for (const sentence of sentences) {
      const zh = chineseChars(sentence)
      if (zh >= 20 && !CONNECTIVE.test(sentence)) {
        run.push(sentence)
      } else {
        flushRun()
      }
    }
    flushRun()

    // 8. Vague quantifiers without a number/denominator.
    for (const sentence of sentences) {
      if (VAGUE_QUANTIFIER.test(sentence) && !EVIDENCE.test(sentence)) {
        push(issues, counts, sentence, 'style.vague_quantifier', startLine,
          '模糊量词：没有数字/分母/阈值',
          '换成数字、百分点、分母或阈值；没有测量就写“未测量”。')
        break
      }
    }

    // 10. Fake causal chains: several "therefore" without a premise.
    const causal = countMatches(body, CAUSAL_CONNECTIVE)
    if (causal >= 3 && !CAUSAL_PREMISE.test(body)) {
      push(issues, counts, body, 'style.fake_causal', startLine,
        `因果连接词过多（${String(causal)} 处）且没有前提`,
        '补“因为/由于/基于”的前提，或删掉“因此/从而”。')
    }

    // 11. Adjacent duplicate / paraphrase.
    let duplicates = 0
    for (let index = 1; index < sentences.length; index += 1) {
      const left = sentences[index - 1] ?? ''
      const right = sentences[index] ?? ''
      if (left.length < 15 || right.length < 15) continue
      if (jaccard(bigrams(left), bigrams(right)) < 0.6) continue
      duplicates += 1
      if (duplicates > 2) continue
      push(issues, counts, `${left} / ${right}`, 'style.duplicate_sentence', startLine,
        '相邻句高度重复/同义改写',
        '合并成一句，或删掉一句；同一概念不要换词重复。')
    }
  }

  // 12. Term drift is gone: a hardcoded synonym list cannot know this project's
  // words, and other/assets/glossary.md now says which word each concept uses.

  // 13. AI tics (em-dash runs, clause-pivot colons, the "not X but Y" formula,
  // filler openers) are deliberately NOT checked here. Counting punctuation is
  // the stiff kind of rule this framework rejected: the check would fire on
  // the tic without teaching the voice, and the tic is a habit, not a fact.
  // It belongs to the feed — the measured densities and the bad/good pairs in
  // skills/references/ros-voice.md, read before writing — the same way the
  // cards carry structure and the lexicon carries words.

  // 5b. The length rule that replaces a fixed character limit: the draft's
  // distribution is compared with the paragraphs the author imitates. A paper
  // with long sentences licenses long sentences; a paper with short ones does
  // not. The number comes from the corpus, never from this file.
  const profile = profileOf(allLengths)
  const over = options.baseline === undefined
    ? 0
    : allLengths.filter((length) => length > options.baseline!.p90 * 2).length
  if (options.baseline !== undefined && allLengths.length >= 8) {
    if (profile.p90 > options.baseline.p90 * 1.5) {
      push(issues, counts, source, 'style.length_drift', 1,
        `句长分布超出示例段落（本篇 p90 ${String(profile.p90)} 字，示例 p90 ${String(options.baseline.p90)} 字，示例来自 ${options.baseline.source}）`,
        '照示例段落写：把最长的几句拆开，或补连接词让读者一遍读得懂。')
    }
  }

  issues.sort((left, right) => left.line - right.line)
  return {
    issues,
    counts,
    paragraphs: paragraphs.length,
    sentences: sentenceTotal,
    lengths: { ...profile, over },
  }
}

/** Whether a contract path carries prose that should be style-checked. */
export function isProsePath(path: string): boolean {
  // plan.md and handoff.md are the two files a human rereads most; leaving them
  // out was how the densest text in the project escaped every check.
  return /^(plan|handoff)\.md$/.test(path)
    || /^route-card\.md$/.test(path)
    || /^literature\/(survey|novelty)\.md$/.test(path)
    || /^method\/method\.md$/.test(path)
    || /^experiments\/[a-z0-9][a-z0-9-]{0,63}\/verdict\.md$/.test(path)
    || /^paper\/main\.tex$/.test(path)
    || /^reviews\/[a-z0-9][a-z0-9-]{0,63}\/(review|comments)\.md$/.test(path)
    || /^other\/assets\/[A-Za-z0-9._-]+\.md$/.test(path)
}

/**
 * The compact voice block every prose receipt carries. A rule read at the top
 * of a turn does not survive to section seven, and the receipt is the last
 * thing read before the next write — so the density rules ride on it as a
 * three-line compression. The one home for the full rules, the measured
 * densities and the bad/good pairs is skills/references/ros-voice.md.
 */
/**
 * A stable fingerprint of the rule set, so a write can record which rules judged
 * it. The rules themselves stay named in the check functions; this is the version
 * a ledger row can point at.
 */
export const STYLE_RULESET = 'style-9'

export const VOICE_RECEIPT = [
  '文风（plan、调研、交接、回复，凡是人读到的都算）：句子照 other/assets/voice-examples.md 里的示例段落写，句长和推进都照它，没有示例就先摘两段中文示例；',
  '判断之间的关系用连接词写出来（因为、所以、但是、例如），连续三句没有关系词就补一个或拆段；破折号插叙改括号，冒号只用在列表标签后，「不是X，而是Y」一篇最多一处，开头不写「值得注意的是」；',
  '术语用读过的论文里的词，有公认中译写中文、没有就写英文原词（如 complete mediation），自造中译不许，新词先进 other/assets/coined.md，第一次出现给一句白话。',
].join('')
