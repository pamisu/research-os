import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { applyProject, ensureScaffold } from '../lib/types/adoption.js'
import { readComparisons, readPlanState, readLessons, readRulings } from '../lib/types/kernel/records.js'
import { auditProject } from '../lib/types/kernel/audit.js'
import {
  COINED_PATH,
  GLOBAL_LEXICON,
  TERM_AUDITED_FILES,
  loadLexicon,
  parseCoined,
  quotedTerms,
  parseGlossary,
  parseLexicon,
  readProjectGlossary,
  readCoined,
  readProjectLexicon,
  renderGlossary,
  renderLexicon,
  readRejectedTerms,
  rejectedTermHits,
  serializeLexicon,
  unlicensedTerms,
} from '../lib/types/kernel/lexicon.js'

const LEXICON = `field: demo
label: 演示领域
entries:
  - {concept: threat model, term: 威胁模型, definition: 攻击者能做什么的边界假设}
  - {concept: tool call, term: 工具调用, definition: 模型请求执行一个工具}
`

const GLOSSARY = `# 用词表

| 概念（英文） | 用词 | 一句定义 |
|---|---|---|
| threat model | 威胁模型 | 攻击者能做什么的边界假设 |
| tool call | 工具调用 | 模型请求执行一个工具 |
| baseline | 基线 | 用来对照的最简做法 |
`

test('the global lexicon is one broad table, not a per-topic menu', () => {
  const lexicon = loadLexicon()
  assert.ok(lexicon !== undefined, 'lexicon/cs-security-ai.yaml must load')
  assert.equal(lexicon.field, GLOBAL_LEXICON)
  assert.ok(lexicon.entries.length >= 120, `only ${String(lexicon.entries.length)} entries`)
  const terms = lexicon.entries.map((entry) => entry.term)
  assert.equal(new Set(terms).size, terms.length, 'duplicate Chinese term in the global table')
  for (const entry of lexicon.entries) {
    assert.ok(entry.concept.length > 2, entry.concept)
    assert.ok(entry.definition.length >= 8, `${entry.term} needs a plain sentence`)
  }
  // It spans the three fields the human named, not just one of them.
  for (const term of ['基线', '提示注入', '包长序列']) {
    assert.ok(terms.includes(term), `global table is missing ${term}`)
  }
  const rendered = renderLexicon(lexicon)
  assert.match(rendered, /领域词库】计算机 · 网络安全 · 人工智能/)
})

test('a malformed lexicon is refused with the offending entry', () => {
  assert.throws(() => parseLexicon('field: x\nentries: []\n', 'x.yaml'), /entries 不能为空/)
  assert.throws(() => parseLexicon('label: x\nentries: [{concept: a, term: b, definition: c}]', 'x.yaml'), /field/)
  assert.throws(
    () => parseLexicon('field: x\nentries: [{concept: a, term: b}]', 'x.yaml'),
    /definition 不能为空/,
  )
  const round = parseLexicon(serializeLexicon(parseLexicon(LEXICON, 'x.yaml')), 'x.yaml')
  assert.equal(round.entries.length, 2)
  assert.equal(round.entries[1].term, '工具调用')
})

test('the glossary table is read by position, and the header is not an entry', () => {
  const entries = parseGlossary(GLOSSARY)
  assert.deepEqual(entries.map((entry) => entry.term), ['威胁模型', '工具调用', '基线'])
  assert.equal(entries[0].concept, 'threat model')
  assert.deepEqual(parseGlossary('not a table'), [])
  const rendered = renderGlossary(entries)
  assert.match(rendered, /项目用词表/)
  assert.match(rendered, /基线（baseline）/)
})



test('the scaffold seeds the global table, and the project may replace it', async () => {
  const ws = await mkdtemp(join(tmpdir(), 'ros-lex-'))
  try {
    const root = join(ws, 'projects', 'p')
    await mkdir(root, { recursive: true })
    await applyProject(ws, { id: 'p', root: 'projects/p', title: 'P', lifecycle: 'active' })
    const seeded = readProjectLexicon(root)
    assert.ok(seeded !== undefined, 'scaffold must seed other/assets/lexicon.yaml')
    assert.equal(seeded.field, GLOBAL_LEXICON)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

async function project() {
  const ws = await mkdtemp(join(tmpdir(), 'ros-vocab-'))
  const root = join(ws, 'projects', 'p')
  await mkdir(root, { recursive: true })
  await applyProject(ws, { id: 'p', root: 'projects/p', title: 'P', lifecycle: 'active' })
  return { ws, root }
}

/** Audit at one stage, reading the three ledgers the audit now takes as input. */
async function audit(root, stage) {
  return auditProject(root, {
    stage,
    plan: await readPlanState(root),
    rulings: await readRulings(root),
    lessons: await readLessons(root),
    comparisons: await readComparisons(root),
  })
}

const SURVEY_HEAD = `---
problem: p
baselines: [a, b]
metrics: [m]
unexplained: [u]
---
# 调研

## 问题与威胁模型
威胁模型限定在工具调用这一层，攻击者不能改工具模式。（占位正文）

## 缺口清单
- 甲
- 乙
`

test('a survey without a glossary is reported, and one with a decorative glossary too', async () => {
  const { ws, root } = await project()
  try {
    await writeFile(join(root, 'literature/survey.md'), SURVEY_HEAD)
    const missing = await audit(root, 'frame')
    assert.ok(missing.warnings.some((item) => item.code === 'vocab.glossary.missing'))

    // Two words appear in the survey, the third does not: a glossary the text
    // does not use is decoration, and the warning says which words are unused.
    await writeFile(join(root, 'other/assets/glossary.md'), GLOSSARY)
    const partial = await audit(root, 'frame')
    assert.deepEqual(readProjectGlossary(root).map((entry) => entry.term).sort(), ['威胁模型', '基线', '工具调用'].sort())
    const unused = partial.warnings.find((item) => item.code === 'vocab.term.unused')
    assert.ok(unused !== undefined)
    assert.match(unused.message, /基线/)
    assert.doesNotMatch(unused.message, /威胁模型/)
    await writeFile(join(root,'other/assets/glossary.md'),GLOSSARY.replace('最简做法 |','最简做法 | 历史 |'))
    assert.ok(!(await audit(root,'frame')).warnings.some(i=>i.code==='vocab.term.unused'))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})



test('every vocabulary check survives: missing, thin, unused, promote', async () => {
  // vocab.promote was once deleted by mistake and nothing noticed, because no
  // test held it in place. A check without a test is a check that can vanish.
  const ws = await mkdtemp(join(tmpdir(), 'ros-vocab-all-'))
  const root = join(ws, 'projects', 'p')
  try {
    await mkdir(root, { recursive: true })
    await applyProject(ws, { id: 'p', root: 'projects/p', title: 'P', lifecycle: 'active' })
    await writeFile(join(root, 'literature/survey.md'), SURVEY_HEAD)
    let report = await audit(root, 'frame')
    assert.ok(report.warnings.some((item) => item.code === 'vocab.glossary.missing'))

    await writeFile(join(root, 'other/assets/glossary.md'), GLOSSARY)
    report = await audit(root, 'frame')
    const codes = report.warnings.map((item) => item.code)
    assert.ok(!codes.includes('vocab.glossary.missing'))
    assert.ok(codes.includes('vocab.term.unused'), codes.join(','))

    await writeFile(join(root, 'other/assets/glossary.md'), `${GLOSSARY.slice(0, GLOSSARY.lastIndexOf('\n'))}\n| post-block substitution | 被拦后替代达成 | 动作被拒后同一效果由另一动作达成 | 领域 |\n`)
    report = await audit(root, 'frame')
    assert.ok(report.warnings.some((item) => item.code === 'vocab.promote'))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('the term base is grounded and the quarantine is separate', async () => {
  const ws = await mkdtemp(join(tmpdir(), 'ros-terms-'))
  const root = join(ws, 'projects', 'p')
  try {
    await mkdir(root, { recursive: true })
    await applyProject(ws, { id: 'p', root: 'projects/p', title: 'P', lifecycle: 'active' })

    // A base with one sourced row and one unsourced row: the audit asks for the
    // source of every word — a term nobody vouches for is a term nobody read.
    await writeFile(join(root, 'other/assets/glossary.md'),
      '| 概念（英文） | 用词 | 一句定义 | 范围 | 来源 |\n|---|---|---|---|---|\n'
      + '| threat model | 威胁模型 | 攻击者能做什么的边界假设 | 本项目 | arXiv 2408.06292 §3 |\n'
      + '| hand-wave | 空转 | 说不清来源的词 | 本项目 | |\n')
    await writeFile(join(root, 'literature/survey.md'), SURVEY_HEAD)
    let report = await audit(root, 'frame')
    assert.ok(report.warnings.some((item) => item.code === 'vocab.source.missing'))
    assert.match(report.warnings.find((item) => item.code === 'vocab.source.missing').message, /空转/)

    // A word the prose uses as nomenclature (quoted, three times, 3+ chars)
    // must be licensed by the base or the quarantine — anything else is a
    // coinage that slipped into the text.
    await writeFile(join(root, 'literature/survey.md'), SURVEY_HEAD + '\n「被拦后转写」出现了，「被拦后转写」又出现，「被拦后转写」第三次出现。\n')
    report = await audit(root, 'frame')
    const unlicensed = report.warnings.find((item) => item.code === 'vocab.coined.unlicensed')
    assert.ok(unlicensed !== undefined, report.warnings.map((item) => item.code).join(','))
    assert.match(unlicensed.message, /被拦后转写/)

    // Two-char quotes are emphasis, not nomenclature: no license needed.
    await writeFile(join(root, 'literature/survey.md'), SURVEY_HEAD + '\n「效果」是一，「效果」是二，「效果」是三。\n')
    report = await audit(root, 'frame')
    assert.ok(!report.warnings.some((item) => item.code === 'vocab.coined.unlicensed'))

    // A coinage licensed by the quarantine table with a reason is clean; a
    // bare coinage (no why) is flagged.
    await writeFile(join(root, 'other/assets/coined.md'),
      '| 自创术语 | 为什么已有词不够用 | 首次用在 |\n|---|---|---|\n'
      + '| 被拦后转写 | 已有词只说被拦，不说被拦之后同一效果由另一动作达成 | literature/survey.md |\n')
    await writeFile(join(root, 'literature/survey.md'), SURVEY_HEAD + '\n「被拦后转写」出现了，「被拦后转写」又出现，「被拦后转写」第三次出现。\n')
    report = await audit(root, 'frame')
    assert.ok(!report.warnings.some((item) => item.code === 'vocab.coined.unlicensed'))

    await writeFile(join(root, 'other/assets/coined.md'),
      '| 自创术语 | 为什么已有词不够用 | 首次用在 |\n|---|---|---|\n| 被拦后转写 | 太短 | literature/survey.md |\n')
    report = await audit(root, 'frame')
    assert.ok(report.warnings.some((item) => item.code === 'vocab.coined.bare'))

    // The parser pieces.
    const coined = parseCoined('| 自创术语 | 为什么已有词不够用 | 首次用在 |\n|---|---|---|\n| 甲 | 乙 | 丙 |\n')
    assert.deepEqual(coined, [{ term: '甲', why: '乙', where: '丙' }])
    assert.deepEqual(parseCoined('# 空'), [])
    assert.deepEqual(quotedTerms('「被拦后转写」和“效果”都在'), ['被拦后转写', '效果'])
    assert.equal(COINED_PATH, 'other/assets/coined.md')
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('unlicensedTerms is the one rule the gate and the receipt both call', async () => {
  const ws = await mkdtemp(join(tmpdir(), 'ros-terms-'))
  const root = join(ws, 'projects', 'p')
  await mkdir(join(root, 'other', 'assets'), { recursive: true })
  await writeFile(join(root, 'other', 'assets', 'glossary.md'), GLOSSARY)
  await writeFile(join(root, 'other', 'assets', 'coined.md'),
    '| 自创术语 | 为什么已有词不够用 | 首次用在 |\n|---|---|---|\n| 被拦后转写 | 已有词只说被拦不说后果 | literature/survey.md |\n')
  try {
    // Quoted three times, three characters, no license: reported, with the count.
    const text = '「动作级守卫」一次，「动作级守卫」两次，「动作级守卫」三次。'
    assert.deepEqual(unlicensedTerms(root, text), ['「动作级守卫」×3'])
    // Licensed by the glossary or by the quarantine table: clean.
    const licensed = '「威胁模型」一次，「威胁模型」两次，「威胁模型」三次，「被拦后转写」也说了三次，「被拦后转写」。'
    assert.deepEqual(unlicensedTerms(root, licensed), [])
    // Two characters quoted repeatedly is emphasis, not nomenclature.
    assert.deepEqual(unlicensedTerms(root, '「效果」是「效果」还是「效果」。'), [])
    // A precomputed license set answers the same as a fresh read.
    const set = new Set(['动作级守卫'])
    assert.deepEqual(unlicensedTerms(root, text, set), [])
    // The audited list is the prose where nomenclature settles; verdicts and
    // reviews quote other people's phrasing and stay off it.
    assert.deepEqual(TERM_AUDITED_FILES, [
      'plan.md',
      'literature/survey.md',
      'literature/novelty.md',
      'paper/main.tex',
    ])
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a term the human rejected is caught everywhere, not only in quotes', async () => {
  const ws = await mkdtemp(join(tmpdir(), 'ros-rejected-'))
  const root = join(ws, 'projects', 'p')
  try {
    await mkdir(join(root, 'other', 'assets'), { recursive: true })
    // The file is the human's words: one rejected word per line, optional
    // replacement after an arrow, comments and bullets ignored.
    await writeFile(join(root, 'other/assets/rejected-terms.md'),
      '# 人类否掉的词\n- 中介 → mediation\n头条 → headline number\n\n| 剂量曲线 | dose curve |\n')
    assert.deepEqual(readRejectedTerms(root), ['中介', '头条'])
    assert.deepEqual(rejectedTermHits(root, '中介出现了两次，中介又出现了一次，头条出现一次。'), ['中介×2', '头条×1'])
    // The same word repeated is counted, not deduplicated: the count is what
    // makes a habit visible.
    assert.deepEqual(rejectedTermHits(root, '中介 中介 中介'), ['中介×3'])
    assert.deepEqual(rejectedTermHits(root, '没有出现被否掉的词'), [])
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('the gate reports a word the human rejected, with its count', async () => {
  const { ws, root } = await project()
  try {
    await writeFile(join(root, 'other/assets/glossary.md'), GLOSSARY)
    await writeFile(join(root, 'other/assets/rejected-terms.md'), '- 中介 → mediation\n')
    // The word is unquoted and only two characters: the quoted-nomenclature
    // check cannot see it, which is exactly how it reached the plan last time.
    await writeFile(join(root, 'literature/survey.md'), SURVEY_HEAD + '\n中介完整性这句话出现了两次，中介又出现了一次。\n')
    const report = await audit(root, 'frame')
    const issue = report.warnings.find((item) => item.code === 'vocab.term.rejected')
    assert.ok(issue !== undefined, report.warnings.map((item) => item.code).join(','))
    assert.match(issue.message, /中介×2/)
    assert.match(issue.fix, /英文原词/)

    // Retiring the rejection retires the warning: the list is the human's, and
    // editing it is how a word comes back.
    await writeFile(join(root, 'other/assets/rejected-terms.md'), '# 空\n')
    const clean = await audit(root, 'frame')
    assert.ok(!clean.warnings.some((item) => item.code === 'vocab.term.rejected'))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})
