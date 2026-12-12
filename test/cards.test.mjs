import test from 'node:test'
import assert from 'node:assert/strict'
import { parseVenue } from '../lib/types/kernel/venue.js'
import {
  cardForPath,
  cardsForStage,
  charCount,
  checkAgainstCard,
  docSections,
  loadCards,
  parseCard,
  renderCard,
  sectionTable,
  shareGuide,
  sectionItems,
} from '../lib/types/kernel/cards.js'

const CARD = `stage: frame
path: literature/survey.md
title: 调研
purpose: 交出判断
sections:
  - id: threat-model
    title: 问题与威胁模型
    ask: 谁在什么条件下被攻击
    form: 四句按顺序：谁 → 什么条件 → 什么手段 → 什么目的
    pairs:
      - bad: 随着大模型的发展，攻击日益增多
        why: 空
        good: 攻击者只能影响模型读到的文本，150 条样本里 41 次越权走了这条路
        when: 手里有真实样本时
  - id: gaps
    title: 缺口清单
    ask: 每条一个现象一个数字
    items: { min: 2, max: 3 }
    form: 每条两句：现象（数字与分母）→ 现有做法为什么解释不了
    pairs:
      - bad: 仍有提升空间
        why: 空
        good: 三个防御在共同的 7 项注入上安全几乎无差别（0/7 对 1/17）
        when: 有共同测过的注入集时
  - id: sources
    title: 来源
    ask: 读过的东西
    form: 每篇一行：名字 → arXiv 号 → 阅读深度
    optional: true
`

const TEX_CARD = `stage: present
path: paper/main.tex
title: 论文
unit: words
flexible: true
purpose: 正文
sections:
  - id: intro
    title: Introduction
    aliases: [Intro]
    share: { min: 20, max: 40 }
    ask: 为什么现在重要
    form: 四步按顺序：重要性 → 前人做到哪 → 我们做了什么 → 结论与边界
  - id: method
    title: Method
    aliases: [Methodology, Approach]
    share: { min: 30, max: 50 }
    ask: 机制是什么
    form: 每个组件一句：读什么、写什么、省掉哪一步
`

const FRONT = '---\nproblem: p\nbaselines: [a, b]\nmetrics: [m]\nunexplained: [u]\n---\n'

test('a card parses into the feed it will render', () => {
  const card = parseCard(CARD, 'survey.yaml')
  assert.equal(card.stage, 'frame')
  assert.equal(card.sections.length, 3)
  assert.match(card.sections[0].form ?? '', /四句按顺序/)
  assert.deepEqual(card.sections[1].items, { min: 2, max: 3 })
  assert.equal(card.sections[2].optional, true)
  const rendered = renderCard(card)
  assert.match(rendered, /问题与威胁模型/)
  assert.match(rendered, /2–3 条/)
  assert.match(rendered, /形：四句按顺序/)
  assert.match(rendered, /先定词/)
  // No quota anywhere in the feed: the card fixes shape, not length.
  assert.doesNotMatch(rendered, /推荐 \d+|区间 \d+–\d+/)
})

test('a malformed card is refused loudly', () => {
  assert.throws(() => parseCard('stage: frame\n', 'x.yaml'), /path 不能为空/)
  assert.throws(() => parseCard(CARD.replace('ask: 读过的东西', 'ask: ""'), 'x.yaml'), /ask/)
  // Every section must say what shape it takes; "write something here" is not a card.
  assert.throws(() => parseCard(CARD.replace(/    form: 每篇一行.*\n/, ''), 'x.yaml'), /form|items/)
  // The old per-section quota is refused with the replacement spelled out.
  assert.throws(() => parseCard(`${CARD}\n    words: { min: 1, rec: 2, max: 3 }\n`, 'x.yaml'), /不再写字数/)
  assert.throws(() => parseCard(TEX_CARD.replace('share: { min: 20, max: 40 }', 'share: { min: 0, max: 40 }'), 'x.yaml'), /0 < min/)
})

test('the shipped cards load without errors and cover every prose stage', () => {
  const load = loadCards()
  assert.deepEqual(load.errors, [])
  // Nine cards: three stages, plus the two cross-stage skills that have a card
  // without being a stage.
  assert.equal(load.cards.length, 9)
  assert.equal(cardsForStage('frame').length, 4)
  assert.equal(cardsForStage('prove').length, 1)
  assert.equal(cardsForStage('present').length, 2)
  assert.equal(cardsForStage('review').length, 1)
  assert.equal(cardsForStage('session').length, 1)
  // Every stage's main artifact has a card, and only those stages exist.
  assert.ok(cardForPath('plan.md') !== undefined)
  assert.ok(cardForPath('literature/survey.md') !== undefined)
  assert.ok(cardForPath('literature/novelty.md') !== undefined)
  assert.ok(cardForPath('experiments/e1/verdict.md') !== undefined)
  assert.ok(cardForPath('paper/main.tex') !== undefined)
  assert.equal(cardForPath('handoff.md')?.stage, 'session')
  for (const card of load.cards) {
    assert.ok(card.sections.length >= 3, `${card.path} has only ${String(card.sections.length)} sections`)
    for (const section of card.sections) {
      assert.ok(section.ask.length > 5, `${card.path}/${section.id} ask too short`)
      assert.ok(section.form !== undefined || section.items !== undefined, `${card.path}/${section.id} has no shape`)
      assert.equal('words' in section, false, `${card.path}/${section.id} still carries a word budget`)
      // The bad/good pair is the card's whole teaching mechanism: a section
      // without one only says "write more here".
      assert.ok((section.pairs?.length ?? 0) >= 1, `${card.path}/${section.id} has no pair`)
    }
  }
  // The paper is the only flexible card: its section set and order belong to the
  // venue and the author, not to this package.
  assert.deepEqual(load.cards.filter((card) => card.flexible === true).map((card) => card.path), ['paper/main.tex'])
  assert.ok(load.cards.every((card) => card.path === 'paper/main.tex' || !card.sections.some((section) => section.share !== undefined)))
})

test('the plan and comparison cards keep their contracted sections', () => {
  const plan = cardForPath('plan.md')
  assert.ok(plan !== undefined)
  assert.equal(plan.title, '方案')
  // The seven sections of plan.md, in the order the contract names them. There
  // is no change-log section: a plan describes the current route only, and the
  // history lives in the ruling ledger and in the events.
  assert.deepEqual(plan.sections.map((section) => section.id), [
    'gaps', 'insight', 'challenges', 'counterexamples', 'comparison', 'thresholds', 'risks',
  ])
  // No section of the plan is optional: a section you may skip is a section
  // that will be skipped.
  assert.deepEqual(plan.sections.filter((section) => section.optional === true).map((section) => section.id), [])
  const comparison = cardForPath('comparisons/cmp-0001.yaml')
  assert.ok(comparison !== undefined)
  assert.equal(comparison.path, 'comparisons/*.yaml')
  // One section per comparison/v1 field the card is written against.
  assert.deepEqual(comparison.sections.map((section) => section.id), [
    'job', 'common', 'better', 'ours', 'diff', 'check', 'verdict',
  ])
})

test('the paper card orients with shares and aliases, not with quotas', () => {
  const card = cardForPath('paper/main.tex')
  assert.ok(card !== undefined)
  assert.equal(card.flexible, true)
  assert.match(card.guide ?? '', /venue\.yaml/)
  const method = card.sections.find((section) => section.id === 'method')
  assert.ok(method !== undefined)
  assert.ok((method.aliases ?? []).includes('Methodology'))
  assert.deepEqual(method.share, { min: 12, max: 28 })
  const rendered = renderCard(card)
  assert.match(rendered, /约占正文 12–28%/)
  assert.match(rendered, /也可叫：Methodology/)
})

test('sections split on ## only, frontmatter excluded', () => {
  const text = `${FRONT}# 调研\n\n## 一、问题与威胁模型\n\n正文一。\n\n### 子标题\n\n子正文。\n\n## 缺口清单\n\n- 甲\n- 乙\n`
  const sections = docSections(text)
  assert.deepEqual(sections.map((item) => item.title), ['一、问题与威胁模型', '缺口清单'])
  assert.match(sections[0].body, /子标题/)
  assert.equal(sectionItems(sections[1].body).length, 2)
  assert.equal(charCount('中文abc'), 5)
})

test('a document that follows its card produces no issues', () => {
  const card = parseCard(CARD, 'survey.yaml')
  const text = [
    FRONT,
    '# 调研\n',
    '## 问题与威胁模型\n',
    '攻击者在工具返回里注入指令，能力边界是没有文件系统写权限。'.repeat(2),
    '\n## 缺口清单\n',
    '- 三种防御差距全在覆盖：7/32 对 24/32，安全侧几乎无差别。',
    '- 被拦之后的替代达成没有任何一篇报过，分母不明。',
    '\n## 来源\n',
    'ACE，arXiv 2609.28915，全文。',
  ].join('\n')
  assert.deepEqual(checkAgainstCard('literature/survey.md', text, card), [])
})

test('a section the card never named is an error, and a missing one too', () => {
  const card = parseCard(CARD, 'survey.yaml')
  const text = `${FRONT}# 调研\n\n## 问题与威胁模型\n\n${'正文。'.repeat(30)}\n\n## 四个候选问题\n\n${'别的阶段的活。'.repeat(10)}\n`
  const issues = checkAgainstCard('literature/survey.md', text, card)
  const codes = new Set(issues.map((item) => item.code))
  assert.ok(codes.has('doc.section.unknown'), [...codes].join(','))
  assert.ok(codes.has('doc.section.missing'), [...codes].join(','))
  const unknown = issues.find((item) => item.code === 'doc.section.unknown')
  assert.equal(unknown.severity, 'error')
  assert.match(unknown.message, /四个候选问题/)
})

test('an internal document out of card order is an error', () => {
  const card = parseCard(CARD, 'survey.yaml')
  const text = `${FRONT}# 调研\n\n## 缺口清单\n\n- 甲，带分母。\n- 乙，带分母。\n\n## 问题与威胁模型\n\n正文。\n`
  const issues = checkAgainstCard('literature/survey.md', text, card)
  const order = issues.find((item) => item.code === 'doc.section.order')
  assert.ok(order !== undefined, issues.map((item) => item.code).join(','))
  assert.equal(order.severity, 'error')
  assert.match(order.message, /三|问题与威胁模型/)
})

test('there is no upper length limit, and an item count is the only count', () => {
  const card = parseCard(CARD, 'survey.yaml')
  const items = ['甲'.repeat(25), '乙'.repeat(25), '丙'.repeat(25), '丁'.repeat(25)]
  const text = `${FRONT}# 调研\n\n## 问题与威胁模型\n\n${'正文。'.repeat(3000)}\n\n## 缺口清单\n\n${items.map((item) => `- ${item}`).join('\n')}\n`
  const issues = checkAgainstCard('literature/survey.md', text, card)
  const codes = issues.map((item) => item.code)
  // 6,000 characters in one section is no longer an error: the section says what
  // it must contain, and the author decides how much that takes.
  assert.ok(!codes.includes('doc.section.over'), codes.join(','))
  assert.ok(!codes.includes('doc.section.way_over'), codes.join(','))
  assert.ok(codes.includes('doc.items.count'), codes.join(','))
})

test('an empty section is an error; an unfilled placeholder is a warning', () => {
  const card = parseCard(CARD, 'survey.yaml')
  const empty = `${FRONT}# 调研\n\n## 问题与威胁模型\n\n## 缺口清单\n\n- 甲，7/32 对 24/32。\n- 乙，分母不明。\n`
  const emptyIssues = checkAgainstCard('literature/survey.md', empty, card)
  const emptyIssue = emptyIssues.find((item) => item.code === 'doc.section.empty')
  assert.ok(emptyIssue !== undefined, emptyIssues.map((item) => item.code).join(','))
  assert.equal(emptyIssue.severity, 'error')

  const placeholder = `${FRONT}# 调研\n\n## 问题与威胁模型\n\n待补\n\n## 缺口清单\n\n- 甲，7/32 对 24/32。\n- 乙，分母不明。\n`
  const placeholderIssue = checkAgainstCard('literature/survey.md', placeholder, card).find((item) => item.code === 'doc.section.placeholder')
  assert.ok(placeholderIssue !== undefined)
  assert.equal(placeholderIssue.severity, 'warning')
})

test('a LaTeX paper splits on \\section, accepts aliases, and may have extra sections', () => {
  const card = parseCard(TEX_CARD, 'writing.yaml')
  assert.equal(card.unit, 'words')
  assert.equal(card.flexible, true)
  const words = (n) => new Array(n).fill('word').join(' ')
  const fine = `\\section{Introduction}\n${words(25)}\n\\section{Methodology}\n${words(25)}\n`
  assert.deepEqual(checkAgainstCard('paper/main.tex', fine, card), [])
  assert.deepEqual(docSections(fine, 'paper/main.tex').map((item) => item.title), ['Introduction', 'Methodology'])

  // Background, Limitations, an appendix: the venue decides, the card does not.
  const foreign = `${fine}\\section{Appendix}\n${words(25)}\n`
  assert.deepEqual(checkAgainstCard('paper/main.tex', foreign, card), [])

  // Introduction is the one section every paper has; missing it is an error.
  const noIntro = `\\section{Method}\n${words(25)}\n`
  assert.ok(checkAgainstCard('paper/main.tex', noIntro, card).some((item) => item.code === 'doc.section.missing'))

  // Order is a convention here, not a contract: reported, not enforced.
  const reversed = `\\section{Method}\n${words(25)}\n\\section{Introduction}\n${words(25)}\n`
  const order = checkAgainstCard('paper/main.tex', reversed, card).find((item) => item.code === 'doc.section.order')
  assert.ok(order !== undefined)
  assert.equal(order.severity, 'warning')
})

test('a paper share is reported only against a declared venue budget', () => {
  const card = parseCard(TEX_CARD, 'writing.yaml')
  const words = (n) => new Array(n).fill('word').join(' ')
  const text = `\\section{Introduction}\n${words(5)}\n\\section{Method}\n${words(95)}\n`
  assert.deepEqual(checkAgainstCard('paper/main.tex', text, card), [])
  const issue = checkAgainstCard('paper/main.tex', text, card, { budget: { bodyWords: 6000, wordsPerPage: 600 } })
    .find((item) => item.code === 'doc.section.share')
  assert.ok(issue !== undefined)
  assert.equal(issue.severity, 'warning')
  assert.match(issue.message, /占正文 5%/)
})

test('the shipped cards match their artifacts by exact path and by glob', () => {
  assert.equal(cardForPath('plan.md')?.stage, 'frame')
  assert.equal(cardForPath('comparisons/cmp-0001.yaml')?.stage, 'frame')
  assert.equal(cardForPath('experiments/e1/verdict.md')?.stage, 'prove')
  // ros-review runs across stages, so its card is keyed by the skill, not a stage.
  assert.equal(cardForPath('reviews/r1/review.md')?.stage, 'review')
  assert.equal(cardForPath('reviews/r1/comments.md')?.stage, 'present')
  assert.equal(cardForPath('paper/main.tex')?.unit, 'words')
  assert.equal(cardForPath('experiments/e1/results.json'), undefined)
  // plan.md replaced the route card and the method file: no card may still name
  // a retired path, or the audit would check a document nothing writes.
  assert.equal(cardForPath('route-card.md'), undefined)
  assert.equal(cardForPath('method/method.md'), undefined)
})

test('the write result carries a per-section shape table, not a budget', () => {
  const card = parseCard(CARD, 'survey.yaml')
  const text = `${FRONT}# 调研\n\n## 问题与威胁模型\n\n${'字'.repeat(40)}\n\n## 缺口清单\n\n- ${'甲'.repeat(12)}\n- 乙\n`
  const table = sectionTable('literature/survey.md', text, card)
  assert.match(table, /^节检查：/)
  assert.match(table, /问题与威胁模型：40 字/)
  assert.match(table, /缺口清单：2 条（要 2–3 条）/)
  // The ask and the shape ride on every section, not only on a failed one: a
  // count does not remind anyone how to write.
  assert.match(table, /\n  问：谁在什么条件下被攻击/)
  assert.match(table, /\n  ↳ 形：四句按顺序/)
  assert.ok(!table.includes('还没写'), 'an optional section is not reported as missing')
  // A section the card never named is named in the table too, not silently dropped.
  const foreign = sectionTable('literature/survey.md', `${text}\n## 附录\n\n正文。\n`, card)
  assert.match(foreign, /附录：卡外小节/)
  // A section that broke its shape gets the problem and the pair back on the
  // receipt — the feed for the next edit, not a scolding.
  const over = sectionTable('literature/survey.md', `${FRONT}# 调研\n\n## 问题与威胁模型\n\n待补\n\n## 缺口清单\n\n- ${'甲'.repeat(5)}\n- 乙\n`, card)
  assert.match(over, /↳ 还有占位/)
  assert.match(over, /↳ 例句 — 差/)
  const partial = sectionTable('literature/survey.md', `${FRONT}# 调研\n\n## 缺口清单\n\n- 甲\n- 乙\n`, card)
  assert.match(partial, /还没写：问题与威胁模型/)
})

test('the paper receipt turns shares into pages when a budget exists', () => {
  const card = parseCard(TEX_CARD, 'writing.yaml')
  const words = (n) => new Array(n).fill('word').join(' ')
  const text = `\\section{Introduction}\n${words(60)}\n\\section{Method}\n${words(240)}\n`
  const table = sectionTable('paper/main.tex', text, card, { bodyWords: 6000, wordsPerPage: 600 })
  assert.match(table, /节检查（词；占比只作参考，不是配额）：/)
  assert.match(table, /Introduction：60 词，20%/)
  assert.match(table, /篇幅：约 0\.1 页（建议占正文 20–40%）/)
  assert.match(table, /形：四步按顺序/)
})

test('Chinese-numbered headings match their card sections, not "unknown"', () => {
  const card = parseCard(CARD, 'survey.yaml')
  // The common style in real surveys: 一、二、 rather than 1. 2. — every
  // section used to be reported as unknown, which is a false positive on a
  // compliant document.
  const numbered = `${FRONT}# 调研\n\n## 一、问题与威胁模型\n\n${'正文'.repeat(30)}\n\n## （二）缺口清单\n\n- ${'甲'.repeat(12)}\n- ${'乙'.repeat(12)}\n`
  const issues = checkAgainstCard('literature/survey.md', numbered, card)
  assert.ok(!issues.some((item) => item.code === 'doc.section.unknown'), issues.map((i) => i.code).join(','))
  assert.ok(!issues.some((item) => item.code === 'doc.section.missing'), issues.map((i) => i.code).join(','))
  // A real title that begins with a numeral is not eaten by the strip.
  const odd = `${FRONT}# 调研\n\n## 5G 网关上的问题与威胁模型\n\n${'正文'.repeat(30)}\n`
  assert.ok(checkAgainstCard('literature/survey.md', odd, card).some((item) => item.code === 'doc.section.unknown'))
})

test('a placeholder item is reported, a short one is not', () => {
  const card = parseCard(CARD, 'survey.yaml')
  const stub = `${FRONT}# 调研\n\n## 问题与威胁模型\n\n${'正文'.repeat(30)}\n\n## 缺口清单\n\n- 待补\n- 也待补\n`
  const issues = checkAgainstCard('literature/survey.md', stub, card)
  assert.ok(issues.some((item) => item.code === 'doc.section.placeholder'), issues.map((i) => i.code).join(','))
  // Short is not a defect: only an unfilled marker is.
  const brief = `${FRONT}# 调研\n\n## 问题与威胁模型\n\n${'正文'.repeat(30)}\n\n## 缺口清单\n\n- 7/32 对 24/32。\n- 分母不明。\n`
  assert.ok(!checkAgainstCard('literature/survey.md', brief, card).some((item) => item.code === 'doc.section.placeholder'))
})

test('a venue budget is optional, and pages imply a word count', () => {
  const parsed = parseVenue('venue: USENIX Security 2027\npages: 13\n')
  assert.equal(parsed.venue, 'USENIX Security 2027')
  assert.equal(parsed.pages, 13)
  assert.equal(parsed.bodyWords, 13 * 600)
  assert.equal(parsed.wordsPerPage, 600)
  const stated = parseVenue('venue: ACL\npages: 8\nbody_words: 5000\nwords_per_page: 500\n')
  assert.equal(stated.bodyWords, 5000)
  assert.equal(stated.wordsPerPage, 500)
  assert.throws(() => parseVenue('pages: 8\n'), /venue 不能为空/)
  assert.throws(() => parseVenue('venue: ACL\npages: 0\n'), /pages/)
  assert.throws(() => parseVenue('venue: ACL\npages: 8\nbody_words: -1\n'), /body_words/)
})

test('the paper card turns its shares into this venue’s pages', () => {
  const card = cardForPath('paper/main.tex')
  assert.ok(card !== undefined)
  const venue = { venue: 'USENIX Security 2027', pages: 13, bodyWords: 7800, wordsPerPage: 600 }
  const guide = shareGuide(card, venue)
  assert.match(guide, /USENIX Security 2027 13 页 ≈ 7800 词/)
  assert.match(guide, /Introduction 8–16% ≈ [0-9.]+–[0-9.]+ 页/)
  // Without a venue it says what is missing instead of inventing a length.
  assert.match(shareGuide(card, null), /还没有 paper\/venue\.yaml/)
  // Internal cards carry no shares, so they get no line at all.
  const plan = cardForPath('plan.md')
  assert.ok(plan !== undefined)
  assert.equal(shareGuide(plan, venue), '')
})
