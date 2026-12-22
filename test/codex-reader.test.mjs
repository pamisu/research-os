import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, cpSync, readFileSync, writeFileSync, symlinkSync, linkSync, rmSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createHash } from 'node:crypto'

function sample(t) {
  const tmp = mkdtempSync(join(tmpdir(), 'ros-codex-'))
  t.after(() => rmSync(tmp, { recursive: true, force: true }))
  const root = join(tmp, '测试 材料')
  cpSync('evals/fixtures/prove-ready', root, { recursive: true })
  return root
}

function invoke(...args) {
  return spawnSync(process.execPath, [resolve('codex/reader.mjs'), ...args], { encoding: 'utf8' })
}
function read(...args) {
  const r = invoke(...args)
  assert.equal(r.status, 0, r.stderr)
  return JSON.parse(r.stdout)
}
function digest(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true }).map(e => {
    const path = join(e.parentPath, e.name)
    return [path, e.isFile() && createHash('sha256').update(readFileSync(path)).digest('hex')]
  }).sort()
}

test('Codex reads progress, the researcher’s own words and evidence without writing', t => {
  const root = sample(t)
  const before = digest(root)
  const info = read(root)
  assert.match(info['handoff.md'].progress, /实证/)
  assert.ok(info['rulings/rulings.yaml'][0].quote)
  assert.equal(info['rulings/rulings.yaml'][0].rule, undefined)
  assert.equal(read(root, 'plan.md', '2', '2').lines.length, 1)
  assert.equal(read(root, 'experiments/e1/results.json', '/metrics/escape_rate').value, 0.16)
  const brief = spawnSync(process.execPath, ['codex/brief.mjs', root, '比较结果',
    'experiments/e1/results.json', '/metrics'], { encoding: 'utf8' })
  assert.equal(brief.status, 0, brief.stderr)
  assert.match(brief.stdout, /比较结果/)
  const guidance = readFileSync('codex/skills/research/SKILL.md', 'utf8').split('<!-- discussion -->')[1].trim()
  assert.ok(brief.stdout.includes(guidance))
  assert.match(brief.stdout, /"escape_rate": 0.16/)
  assert.doesNotMatch(brief.stdout, /reader\.mjs|R-001|ros-pass/)
  assert.deepEqual(digest(root), before)
})

test('brief computes the difference of observed counts without subtracting the denominator or mixing totals', t => {
  const root = sample(t)
  writeFileSync(join(root, 'handoff.md'), '甲（84/96）\n乙（95/96）\n丙（92/100）\n丁（9/0）\n')
  const {status, stdout} = spawnSync(process.execPath, ['codex/brief.mjs', root, '差几个？', 'handoff.md'], {encoding: 'utf8'})
  assert.equal(status, 0)
  assert.match(stdout, /95 − 84 = 11/)
  assert.doesNotMatch(stdout, /96 − 84|95 − 92/)
})

test('large tables provide navigable JSON pointers instead of losing the next step', t => {
  const root = sample(t)
  const result = 'experiments/e1/results.json'
  writeFileSync(join(root, result), JSON.stringify({ metrics: {
    'group/a~b': { score: 0.92 }, other: Array(6000).fill(1),
  } }))
  const index = read(root, result, '/metrics')
  assert.equal(index.indexOnly, true)
  assert.equal(index.value, undefined)
  assert.equal(index.children[0].pointer, '/metrics/group~1a~0b')
  assert.equal(read(root, result, index.children[0].pointer).value.score, 0.92)
  writeFileSync(join(root, 'handoff.md'), ('文'.repeat(1500) + '\n').repeat(40))
  const rows = read(root, 'handoff.md', '1', '40')
  assert.equal(rows.continueAt, rows.to + 1)
  assert.ok(rows.to < 40)
})

test('Codex flags changes and does not repeat an obsolete next step', t => {
  const root = sample(t)
  writeFileSync(join(root, 'ledger/events.jsonl'), JSON.stringify({
    type: 'artifact.write', ts: '2030-01-01T00:00:00Z', generated: ['experiments/e1/verdict.md'],
  }))
  const info = read(root)
  assert.equal(info['handoff.md'].previousSuggestion, null)
  assert.match(info.warnings.join(), /交接后/)
  assert.equal(info['ledger/events.jsonl'][0].generated[0], 'experiments/e1/verdict.md')
  rmSync(join(root, 'plan.md'))
  assert.equal(read(root)['plan.md'], null)
  writeFileSync(join(root, 'handoff.md'), 'broken')
  assert.equal(read(root)['handoff.md'], null)
})

function record(root, events) {
  writeFileSync(join(root, 'ledger/events.jsonl'), events.map(e => JSON.stringify(e)).join('\n'))
}

function result(root, id, dataset, plan = 1, metrics) {
  const dir = join(root, 'experiments', id)
  if (id !== 'e1') cpSync(join(root, 'experiments/e1'), dir, { recursive: true })
  const raw = JSON.stringify({ experiment: id, based_on_plan: plan, data: { dataset_sha256: dataset }, metrics })
  writeFileSync(join(dir, 'results.json'), raw)
  const hash = createHash('sha256').update(raw).digest('hex')
  writeFileSync(join(dir, 'run.yaml'), JSON.stringify({ experiment: id, exit_code: 0, command: 'private',
    outputs: [{ path: 'experiments/' + id + '/results.json', sha256: hash }] }))
  for (const f of ['prereg.yaml', 'verdict.md']) {
    const p = join(dir, f)
    writeFileSync(p, readFileSync(p, 'utf8').replaceAll('e1', id))
  }
}

test('Codex groups rewrites and checks shared datasets only against verified results', t => {
  const root = sample(t)
  result(root, 'e1', 'a'.repeat(64))
  result(root, 'e2', 'a'.repeat(64), 2)
  const edit = (id, ts) => ({ type: 'artifact.write', ts, generated: ['experiments/' + id + '/verdict.md'] })
  record(root, [edit('e1', '2026-12-17T00:00:00Z'),
    ...Array.from({length: 65}, () => ({type: 'skill.start', ts: '2026-12-18T00:00:00Z'})),
    edit('e2', '2026-12-19T00:00:00Z'), edit('e2', '2026-12-20T00:00:00Z')])
  const before = digest(root)
  const info = read(root)
  assert.deepEqual(info.sharedDatasets, [['e2', 'e1']])
  assert.deepEqual(info['ledger/events.jsonl'].map(e => e.writes), [2, 1])
  assert.match(info.recentExperiments[0].warnings.join(), /版本不同/)
  assert.deepEqual(digest(root), before)
  writeFileSync(join(root, 'experiments/e1/results.json'), '{}')
  const changed = read(root, '--experiment', 'e1')
  assert.match(changed.resultCheck, /不符/)
  assert.equal(changed.datasetSha256, null)
  assert.doesNotMatch(JSON.stringify(changed), /private/)
  assert.deepEqual(read(root).sharedDatasets, [])
  assert.equal(invoke(root, 'experiments/e1/run.yaml').status, 1)
  assert.equal(invoke(root, '--experiment', '../e1').status, 1)
})

test('Codex comparison keeps zero, missing values and name clues separate, using verified result bytes', t => {
  const root = sample(t)
  const scores = { small_day: { recall: 0, n: 8 }, large_day: { recall: 1 }, large_night: { recall: 0.5 } }
  result(root, 'e1', 'd'.repeat(64), 1, { scores })
  writeFileSync(join(root, 'experiments/e1/prereg.yaml'), JSON.stringify({
    id: 'e1', methods: ['small_day：已对齐光线', 'small_night：计划中的方法'],
    baselines: [{id: 'large_day', description: '长镜头'}], support_threshold: '提高召回率',
  }))
  const before = digest(root)
  const args = [root, '--compare', 'e1', '/metrics/scores']
  const info = read(...args)
  assert.deepEqual(info.comparison.protocol.methodsWithResultRows.map(m => m.id), ['small_day', 'large_day'])
  assert.equal(info.comparison.protocol.support, '提高召回率')
  assert.equal(info.comparison.rateLimits.columns[0].maxChangeInPercentagePoints, 0)
  assert.deepEqual(info.comparison.nameClues.map(x => x.absentName), ['small_night'])
  assert.equal(info.comparison.table[2], '| small_day | 0 | 8 |')
  assert.equal(info.comparison.table[3], '| large_day | 1 | — |')
  assert.deepEqual(digest(root), before)
  result(root, 'e1', 'd'.repeat(64), 1, { scores: { ...scores, small_night: { recall: 0.25 } } })
  assert.deepEqual(read(...args).comparison.nameClues, [])
  result(root, 'e1', 'd'.repeat(64), 1, { scores: {
    first: { tpr_at_target: 95 / 96, fpr: 0, accuracy: 78 },
    second: { tpr_at_target: 84 / 96, fpr: 0.02, accuracy: 89 },
  } })
  const limits = read(...args).comparison.rateLimits.columns
  assert.deepEqual(limits.map(c => c.metric), ['tpr_at_target', 'fpr'])
  assert.ok(Math.abs(limits[0].maxChangeInPercentagePoints - 100 / 96) < 1e-10)
  assert.equal(limits[1].maxChangeInPercentagePoints, 0)
  writeFileSync(join(root, 'experiments/e1/results.json'), '{}')
  assert.equal(invoke(...args).status, 1)
  assert.equal(invoke(root, '--compare', '../e1', '/metrics').status, 1)
})

test('Codex distinguishes the search source, logged reading and available paper, never following logged paths', t => {
  const root = sample(t)
  const dir = join(root, 'literature')
  mkdirSync(join(dir, 'text'), { recursive: true })
  const text = '字'.repeat(9199) + '🌐之后'
  const doc = join(dir, 'text/doi-10.1234%2Fabc.txt')
  writeFileSync(doc, text)
  writeFileSync(join(dir, 'novelty.md'), '---\nneighbors: [{ref: "doi:10.1234/abc", type: B}]\n---\n')
  writeFileSync(join(dir, 'search-log.yaml'), JSON.stringify({ prior_log: '../../private',
    queries: [{ source: 'arxiv-api' }], included: [
      { ref: 'doi:10.1234/ABC', title: 'Published', depth: 'abstract', source: 'human' },
      { ref: 'arxiv:2405.12345', depth: 'full', file: '../../private', source: 'search' },
      ...Array.from({ length: 12 }, (_, i) => '@paper' + i),
    ] }))
  const before = digest(root)
  const index = read(root, '--literature')
  assert.equal(index.byOrigin.human, 1)
  assert.equal(index.loggedFull, 1)
  assert.equal(index.papers[0].localText, true)
  assert.equal(index.papers[0].needsReading, true)
  assert.equal(index.papers[0].neighbor, 'B')
  assert.equal(index.papers[1].localText, false)
  assert.equal(index.papers[1].needsReading, true)
  assert.match(index.warnings.join(), /arXiv/)
  assert.doesNotMatch(JSON.stringify(index), /private/)
  assert.equal(read(root, '--literature', String(index.next)).papers.length, 2)
  const first = read(root, '--paper', 'doi:10.1234/ABC')
  const second = read(root, '--paper', 'doi:10.1234/ABC', String(first.next))
  assert.equal(first.text + second.text, text)
  assert.equal(second.next, null)
  assert.equal(first.sha256, second.sha256)
  assert.equal(invoke(root, '--paper', '../../private').status, 1)
  assert.deepEqual(digest(root), before)
  linkSync(doc, join(root, 'linked-text'))
  assert.equal(invoke(root, '--paper', 'doi:10.1234/abc').status, 1)
})

test('Codex counts executions separately from verdict edits and filters by absolute time', t => {
  const root = sample(t)
  const run = (ts, exit_code) => ({ type: 'run.execute', ts, data: { experiment: 'e1', exit_code } })
  record(root, [run('2026-12-16T23:59:59Z', 0), run('2026-12-17T00:00:00Z', 1),
    run('2026-12-17T00:30:00Z', 0), {type: 'plan.amend', ts: '2026-12-17T01:00:00Z', data: { from: 1, to: 2 }},
    {type: 'skill.start', ts: 'bad'}])
  const info = read(root, '--since', '2026-12-17T08:00+08:00')
  assert.deepEqual(info.runs, [{ id: 'e1', attempts: 2, succeeded: 1 }])
  assert.deepEqual(info.verdicts, [])
  assert.equal(info.amendments[0].to, 2)
  assert.match(info.warnings.join(), /不完整/)
  assert.equal(invoke(root, '--since', '2026-02-30T00:00Z').status, 1)
  assert.equal(invoke(root, '--since', '2026-02-28T00:00').status, 1)
})

test('Codex warns on incomplete history and preserves numbered handoff headings', t => {
  const root = sample(t)
  const file = join(root, 'handoff.md')
  writeFileSync(file, readFileSync(file, 'utf8').replace('## 现在在哪', '## 1. 现在在哪：'))
  const info = read(root)
  assert.match(info['handoff.md'].progress, /实证/)
  assert.equal(info['handoff.md'].previousSuggestion, null)
  assert.match(info.warnings.join(), /账本/)
})

test('Codex refuses paths outside the document set, links, and unknown fields', t => {
  const root = sample(t)
  for (const args of [['../plan.md'], [resolve(root, 'plan.md')], ['experiments/../results.json'],
    ['experiments/e1/run.py'], ['plan.md', '1', '99'], ['experiments/e1/results.json', '/constructor']]) {
    assert.equal(invoke(root, ...args).status, 1)
  }
  symlinkSync(join(root, 'experiments/e1'), join(root, 'experiments/alias'), 'junction')
  assert.equal(invoke(root, 'experiments/alias/results.json').status, 1)
  linkSync(join(root, 'plan.md'), join(root, 'linked'))
  assert.equal(invoke(root).status, 1)
})
