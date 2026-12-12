/**
 * The three capabilities absorbed from the mimir plugin: arXiv search, figure
 * writes (binary included) and LaTeX compile. Each test is offline except the
 * engine probe, which only asks the OS whether a binary answers.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseArxivFeed, bibtexOf, bibtexKeyOf } from '../lib/types/kernel/arxiv.js'
import { decodeBase64, isFigurePath, writeFigure } from '../lib/types/kernel/figure.js'
import { engineAvailable, latexErrors } from '../lib/types/kernel/latex.js'

const FEED = `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom">
  <entry>
    <id>http://arxiv.org/abs/2408.06292v2</id>
    <title>Action-Level Guardrails for Tool Calls</title>
    <published>2024-08-12T00:00:00Z</published>
    <summary>We study whether an action-level check can replace a
      text-level refusal.</summary>
    <author><name>Jane Doe</name></author>
    <author><name>Wei Zhang</name></author>
    <category term="cs.CR"/>
    <category term="cs.AI"/>
    <link title="pdf" href="https://arxiv.org/pdf/2408.06292"/>
  </entry>
</feed>`

test('the arXiv feed parser keeps ids, authors, categories and a stable bibtex key', () => {
  const entries = parseArxivFeed(FEED)
  assert.equal(entries.length, 1)
  const entry = entries[0]
  assert.equal(entry.id, '2408.06292')
  assert.equal(entry.title, 'Action-Level Guardrails for Tool Calls')
  assert.equal(entry.published, '2024-08-12')
  assert.deepEqual(entry.authors, ['Jane Doe', 'Wei Zhang'])
  assert.deepEqual(entry.categories, ['cs.CR', 'cs.AI'])
  assert.match(entry.summary, /^We study whether/)
  assert.equal(bibtexKeyOf(entry), 'doe2024action')
  const bib = bibtexOf(entry)
  assert.match(bib, /@misc\{doe2024action,/)
  assert.match(bib, /eprint = \{2408\.06292\}/)
})

test('a figure lands only in a figure slot, with a digest in the ledger', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ros-fig-'))
  try {
    await mkdir(join(root, 'paper'), { recursive: true })
    assert.equal(isFigurePath('paper/figures/main.svg'), true)
    assert.equal(isFigurePath('paper/main.tex'), false)
    // 实证段不出图：实验目录下的 figures/ 不再是图槽位，哪怕旧脚本这么写过。
    assert.equal(isFigurePath('experiments/e1/figures/main.svg'), false)

    const png = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex')
    const result = await writeFigure(root, { path: 'paper/figures/main.png', bytes: png, project: 'p', skill: 'ros-present' })
    assert.equal(result.bytes, png.length)
    assert.equal((await readFile(join(root, 'paper/figures/main.png'))).length, png.length)
    const ledger = (await readFile(join(root, 'ledger/events.jsonl'), 'utf8')).trim().split('\n').map((line) => JSON.parse(line))
    const row = ledger.find((event) => event.type === 'artifact.write')
    assert.equal(row?.data?.kind, 'figure')
    assert.equal(row?.data?.sha256, result.sha256)
    assert.deepEqual(row?.generated, ['paper/figures/main.png'])

    await assert.rejects(
      () => writeFigure(root, { path: 'paper/main.tex', bytes: Buffer.from('x') }),
      /不是图的落地位置/,
    )
    await assert.rejects(
      () => writeFigure(root, { path: 'experiments/e1/figures/main.svg', bytes: Buffer.from('x') }),
      /不是图的落地位置/,
    )
    await assert.rejects(
      () => writeFigure(root, { path: 'paper/figures/empty.png', bytes: Buffer.alloc(0) }),
      /内容为空/,
    )
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('base64 decoding refuses garbage instead of writing it', () => {
  assert.equal(decodeBase64('aGVsbG8=').toString(), 'hello')
  assert.equal(decodeBase64('data:image/png;base64,aGVsbG8=').toString(), 'hello')
  assert.throws(() => decodeBase64('not base64 !!'), /不是合法 base64/)
})

test('LaTeX errors are lifted out of the log, and a missing engine is reported', () => {
  const log = [
    'This is pdfTeX',
    './main.tex:6: LaTeX Error: Unicode character 动 (U+52A8)',
    '! Undefined control sequence.',
    'l.42 \\foo',
    'Output written on main.pdf (2 pages).',
  ].join('\n')
  const errors = latexErrors(log)
  assert.equal(errors.length, 2)
  assert.match(errors[0], /Unicode character/)
  assert.match(errors[1], /Undefined control sequence/)
  assert.equal(engineAvailable('definitely-not-a-latex-engine'), false)
})
