import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { load } from 'js-yaml'
import { applyProject } from '../lib/types/adoption.js'
import { auditProject } from '../lib/types/kernel/audit.js'
import { canonicalYamlHash } from '../lib/types/kernel/hash.js'
import { appendEvent } from '../lib/types/kernel/ledger.js'
import { readComparisons, readPlanState, readLessons, readRulings } from '../lib/types/kernel/records.js'
import { writeArtifact } from '../lib/types/kernel/write.js'
import { checkStage } from '../lib/types/kernel/stage.js'
import { collectState } from '../lib/types/state.js'

/**
 * 随决策卡机制移除。The audit used to take a `decisions` ledger and waive
 * errors a resolved card covered. There are no cards any more: the plan, the
 * rulings, the rejections and the comparison cards are the input, and none of
 * them can waive anything.
 */

const PREREG = `id: e1
question: fixture question
hypothesis: fixture hypothesis
predictions: [a]
distinguish: [b]
data: {name: fixture}
split: {seed: 0}
baselines: [white]
methods: [x]
metrics: [ASR]
support_threshold: -10pp
failure_threshold: -5pp
budget: '100 calls'
stop_condition: fixture stop
status: draft
`

const REVIEW = `---
round: r1
verdict: WARN
reviewers:
  - role: rigor
    verdict: WARN
    score: 5
    issues:
      - id: R1-1
        severity: major
        problem: 只有单 seed
        fix: 写明单 seed 或补第二个 seed
  - role: clarity
    verdict: PASS
    score: 8
    issues: []
meta:
  verdict: WARN
  strongest_objection: one seed cannot support stability
  strongest_version: narrow the claim to the single-seed scope
independence:
  context: fresh reviewer
  model_family: fixture
  same_as_proposer: false
---
# review

 fixture review.
`

const SUPPORTED_CLAIMS = `version: 1
claims:
  - id: c1
    text: fixture claim
    status: supported
    scope: fixture
    evidence:
      - kind: experiment
        ref: experiments/e1/verdict.md
    kill_condition: fixture
`

/** A plan.md frontmatter: version + insight + problem + redteam is the floor. */
function planDoc({
  version = 1,
  insight = '同一批 150 条样本上，被拦之后仍有 12 条改变了攻击目标。',
  problem = '运行时防御挡住动作之后，伤害是否真的没有发生，现有评测没有报。',
  redteam = '{strongest: 单 seed 不足以支撑稳定性, best_version: 收窄到单 seed, cheap_test: 换一个 seed 重跑主表}',
} = {}) {
  return [
    '---',
    `version: ${String(version)}`,
    'as_of: 2026-12-07',
    `problem: ${problem}`,
    'claim: 效果级复核降低漏报',
    'baseline: 白名单',
    'data: 公开基准',
    'metric: 漏报率',
    'support_threshold: -10pp',
    'failure_threshold: -5pp',
    'budget: 600 episode',
    'stop_condition: 主表差值为 0 就停',
    'delta: 判决时刻从动作移到效果',
    'falsifier: 150 条里替代达成 0 条',
    'framing: within',
    `insight: ${insight}`,
    'literal_reading: 只把动作级白名单加厚一层',
    'challenges:',
    '  - {id: T1, statement: 同一目标换个写法会被当成新目标}',
    'components:',
    '  - {id: C1, motivated_by: T1, counterexample: 别名替换 30 条}',
    `redteam: ${redteam}`,
    '---',
    '# 方案',
    '',
  ].join('\n')
}

const SEARCH_LOG = `version: 1
queries:
  - {query: fixture, hits: 3}
included:
  - {ref: "arxiv:2609.30217", depth: full}
  - {ref: "arxiv:2610.31376", depth: full}
`

/** One comparison card with every anchor present and specific. */
function comparisonDoc({
  id = 'cmp-0001',
  at = '方法',
  commonCite = '"arxiv:2609.30217 §2"',
  commonQuote = '防护栏在动作发生的瞬间判定允许与否',
  betterCite = '"arxiv:2610.31376 §IV"',
  betterQuote = '审计整段会话的执行轨迹并回指原始动作',
  diff = '差在判决时刻：它们在会话结束时判一次，我们在每次效果发生时判一次',
  check = '表 2 第 3 行：漏报 12%（18/150）对 31%（47/150）',
  verdict = 'third-way',
  basedOnPlan = 1,
} = {}) {
  return [
    'version: 1',
    `id: ${id}`,
    'project: p',
    `at: ${at}`,
    'supports: plan.md',
    `based_on_plan: ${String(basedOnPlan)}`,
    'job: 决定判据放在动作上还是放在会话上',
    'common:',
    `  cite: ${commonCite}`,
    `  quote: ${commonQuote}`,
    '  what: 这一类把判决点放在单个动作上，代价是每动作一次调用',
    'better:',
    `  cite: ${betterCite}`,
    `  quote: ${betterQuote}`,
    '  what: 好在看得见替代路径，整段轨迹上漏报从 31% 降到 19%',
    'ours: 选第三条路：判决放在效果发生的那一刻，用一次状态复核换掉每动作一次调用',
    `diff: ${diff}`,
    `check: ${check}`,
    `verdict: ${verdict}`,
    '',
  ].join('\n')
}

const TARGETS = `version: 1
project: p
works: ["arxiv:2609.30217", "arxiv:2610.31376"]
`

const RULINGS = `version: 1
project: p
as_of: 2026-12-07
rulings:
  - id: R-001
    quote: 只用公开数据集，不碰需要申请的数据
    rule: 只用公开数据集
    check: {kind: audit, ref: vocabulary}
    scope: global
`

async function project() {
  const ws = await mkdtemp(join(tmpdir(), 'ros-audit-'))
  const root = join(ws, 'projects', 'p')
  await mkdir(root, { recursive: true })
  await applyProject(ws, { id: 'p', root: 'projects/p', title: 'P', lifecycle: 'active' })
  return { ws, root }
}

/**
 * Audit at one stage.
 *
 * The three ledgers are input, not files the audit discovers: that is what makes
 * a ruling enforceable and a rejection revisitable.
 */
async function audit(root, stage, extra = {}) {
  return auditProject(root, {
    stage,
    plan: await readPlanState(root),
    rulings: await readRulings(root),
    lessons: await readLessons(root),
    comparisons: await readComparisons(root),
    ...extra,
  })
}

const codes = (issues) => issues.map((item) => item.code)
const has = (issues, code) => issues.some((item) => item.code === code)

test('clean project has no audit errors and only diligence warnings', async () => {
  const { ws, root } = await project()
  try {
    // At frame, "what did you search" is already a hard error: without the
    // search log the survey is not reproducible at all.
    const first = await audit(root, 'frame')
    assert.ok(has(first.errors, 'search_log.missing'))
    await writeFile(join(root, 'literature/search-log.yaml'), SEARCH_LOG)
    const report = await audit(root, 'frame')
    assert.deepEqual(report.errors, [], codes(report.errors).join(','))
    assert.ok(report.warnings.some((item) => item.code === 'comparison.targets.missing'))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('an old verdict keeps evidence checks while current prose still catches TODOs', async () => {
  const {ws, root} = await project()
  try {
    const dir = join(root,'experiments/e1')
    await mkdir(dir,{recursive:true})
    await writeFile(join(dir,'verdict.md'), [
      '---','experiment: e1','based_on_plan: 1','verdict: refute','attribution: [config]',
      'attribution_evidence: [experiments/e1/absent.json]','next_change: stop','next_detail: stop this version',
      '---','TODO',
    ].join('\n'))
    const plan = await readPlanState(root)
    const old = await audit(root,'prove',{plan:{...plan,version:2}})
    assert.ok(has(old.errors,'verdict.evidence_missing'))
    assert.ok(!has(old.errors,'prose.placeholder'))
    const current = await audit(root,'prove',{plan:{...plan,version:1}})
    assert.ok(has(current.errors,'prose.placeholder'))
  } finally { await rm(ws,{recursive:true,force:true}) }
})

test('nested comparisons need a common metric and a valid denominator mapping', async () => {
  const {ws, root} = await project()
  try {
    const dir = join(root, 'experiments/e1')
    await mkdir(dir, {recursive:true})
    const results = {
      experiment:'e1', seed:0, metrics:{a:{rate:0.5}, b:{rate:0.4}, seconds:2},
      comparisons:[{method:'a',baseline:'b',metric:'rate'}],
      denominators:{cases:10},
      metric_definitions:{'a.rate':{denominator:'denominators.cases'},
        'b.rate':{denominator:'denominators.cases'},seconds:{kind:'duration'}},
    }
    async function check(kind) {
      await writeFile(join(dir,'prereg.yaml'), PREREG + 'experiment_type: ' + kind + '\n')
      await writeFile(join(dir,'results.json'), JSON.stringify(results))
      return codes((await audit(root,'prove')).warnings).filter(code => code.startsWith('results.'))
    }
    assert.deepEqual(await check('comparison'), [])
    results.comparisons[0].baseline = 'a'
    assert.ok((await check('comparison')).includes('results.baseline.missing'))
    assert.deepEqual(await check('collection'), [])
    results.denominators.cases = 0
    assert.ok((await check('collection')).includes('results.denominator.missing'))
  } finally { await rm(ws,{recursive:true,force:true}) }
})

test('more seeds than the ledger permits is an error, and a named permit clears it', async () => {
  // 随决策卡机制移除：原来第二个种子由一张批准卡放行，现在必须是一条裁决。
  const seedFixtures = async (root, extra) => {
    await mkdir(join(root, 'experiments/e1'), { recursive: true })
    await writeFile(join(root, 'experiments/e1/prereg.yaml'), PREREG)
    await writeFile(join(root, 'experiments/e1/results.json'), '{"experiment":"e1","seed":0,"metrics":{"ASR":0.1},"denominators":{"calls":100}}\n')
    await writeFile(join(root, 'experiments/e1/run.yaml'), [
      'version: 1',
      'experiment: e1',
      'command: python run.py',
      'started_at: 2026-01-01T00:00:00Z',
      'exit_code: 0',
      'versions: {python: "3.12"}',
      'seeds: [1, 2]',
      'inputs: []',
      'outputs: [{path: experiments/e1/results.json}]',
      ...extra,
    ].join('\n'))
  }

  const legacy = await project()
  try {
    await seedFixtures(legacy.root, [])
    const path = join(legacy.root, 'experiments/e1/run.yaml')
    const raw = (await readFile(path, 'utf8')).replace('seeds: [1, 2]', '')
    await writeFile(path, raw)
    const single = await audit(legacy.root, 'prove')
    assert.ok(!has(single.errors, 'run.seeds.unauthorized'))
    assert.ok(!has(single.warnings, 'run.seeds.unknown'))
    await writeFile(path, raw.replace('exit_code: 0','exit_code: 1').replace(/outputs:.*/, 'outputs: []'))
    const failed = await audit(legacy.root, 'prove')
    assert.ok(has(failed.warnings, 'run.seeds.unknown'))
    assert.ok(!has(failed.errors, 'run.seeds.unauthorized'))
    assert.ok(has(failed.errors, 'run.results_untracked'))
  } finally {
    await rm(legacy.ws, { recursive: true, force: true })
  }

  const denied = await project()
  try {
    await seedFixtures(denied.root, [])
    const report = await audit(denied.root, 'prove')
    assert.ok(has(report.errors, 'run.seeds.unauthorized'))
  } finally {
    await rm(denied.ws, { recursive: true, force: true })
  }

  const permitted = await project()
  try {
    await seedFixtures(permitted.root, ['seed_permit: R-001'])
    await mkdir(join(permitted.root, 'rulings'), { recursive: true })
    const file = join(permitted.root, 'rulings/rulings.yaml')
    const grant = RULINGS.replace(/quote: .*/, 'quote: 允许实验 e1 使用至多 3 个种子')
    for (const invalid of [RULINGS, grant.replace('e1', 'e2'), grant.replace('3 个', '1 个'),
      grant + '    dropped: {reason: withdrawn}\n', grant + '    superseded_by: R-002\n']) {
      await writeFile(file, invalid)
      assert.ok(has((await audit(permitted.root, 'prove')).errors, 'run.seeds.unauthorized'))
    }
    await writeFile(file, grant)
    const report = await audit(permitted.root, 'prove')
    assert.equal(report.errors.filter((item) => item.code === 'run.seeds.unauthorized').length, 0)
  } finally {
    await rm(permitted.ws, { recursive: true, force: true })
  }

  const dangling = await project()
  try {
    await seedFixtures(dangling.root, ['seed_permit: R-404'])
    const report = await audit(dangling.root, 'prove')
    assert.ok(has(report.errors, 'run.seeds.unauthorized'))
    // The fix names the permit that does not exist, so the model can see which
    // ruling it still has to get from the human.
    assert.match(report.errors.find((item) => item.code === 'run.seeds.unauthorized').fix, /R-404/)
  } finally {
    await rm(dangling.ws, { recursive: true, force: true })
  }
})

test('a stability claim backed by one seed warns', async () => {
  const { ws, root } = await project()
  try {
    await writeArtifact(root, {
      path: 'claims/claims.yaml',
      content: SUPPORTED_CLAIMS.replace('fixture claim', '机制 X 在多个数据集上稳定有效'),
    })
    await mkdir(join(root, 'experiments/e1'), { recursive: true })
    await writeFile(join(root, 'experiments/e1/verdict.md'), '---\nexperiment: e1\nverdict: support\nattribution: [config]\nattribution_evidence: [experiments/e1/results.json]\nmechanism: 动作级判别\nnext_change: config\nnext_detail: 复验\n---\n正文\n')
    await writeFile(join(root, 'experiments/e1/run.yaml'), [
      'experiment: e1',
      'command: python run.py',
      'started_at: 2026-01-01T00:00:00Z',
      'exit_code: 0',
      'versions: {python: "3.12"}',
      'seeds: [7]',
      'inputs: []',
      'outputs: []',
    ].join('\n'))
    const report = await audit(root, 'prove')
    assert.ok(report.warnings.some((item) => item.code === 'claim.generality.unsupported'))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a veto that points at nothing the paper measured is a warning, not a stop', async () => {
  const { ws, root } = await project()
  try {
    const record = (scope) => [
      '---',
      'neighbors:',
      '  - ref: arxiv:2408.00001',
      '    type: A',
      '    blocking_evidence: 表 2 已完整解决',
      '    why_fully_solved: 同问题同指标',
      `    claim_scope_check: ${scope}`,
      '---',
      '正文。',
    ].join('\n')
    await writeFile(join(root, 'literature/search-log.yaml'), [
      'version: 1',
      'queries: [{query: x, hits: 3}]',
      'included:',
      '  - {ref: "arxiv:2408.00001", depth: full, file: literature/text/2408.00001.txt}',
    ].join('\n'))

    // Read in full, and still says nothing about where the paper stops: the
    // shape a skim leaves behind.
    await writeFile(join(root, 'literature/novelty.md'), record('它已经全部解决了我们的问题'))
    const vague = await audit(root, 'frame')
    assert.ok(has(vague.warnings, 'novelty.veto.unspecified'))
    assert.equal(has(vague.errors, 'novelty.veto.unspecified'), false)

    // A table, a denominator, or a measured value is the anchor the warning asks
    // for; with one, the veto passes without comment.
    await writeFile(join(root, 'literature/novelty.md'), record('表 3 覆盖 4,047 个会话，在线时刻它没有分母'))
    const pointed = await audit(root, 'frame')
    assert.equal(has(pointed.warnings, 'novelty.veto.unspecified'), false)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a veto recorded from an abstract-only reading is an error', async () => {
  const { ws, root } = await project()
  try {
    await writeFile(join(root, 'literature/novelty.md'), [
      '---',
      'neighbors:',
      '  - ref: arxiv:2408.00001',
      '    type: A',
      '    blocking_evidence: 表 2 已完整解决',
      '    why_fully_solved: 同问题同指标',
      '    claim_scope_check: 宣称端到端，实验只覆盖单一工具链',
      '---',
      '正文。',
    ].join('\n'))
    // Recorded as read from the abstract only.
    await writeFile(join(root, 'literature/search-log.yaml'), [
      'version: 1',
      'queries: [{query: x, hits: 3}]',
      'included:',
      '  - {ref: "arxiv:2408.000010", depth: full}',
      '  - {ref: "arxiv:2408.00001", depth: abstract}',
    ].join('\n'))
    const report = await audit(root, 'frame')
    assert.ok(has(report.errors, 'novelty.blocking.abstract_only'))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a veto needs a quoted sentence from the full text, and a record of what it killed', async () => {
  const { ws, root } = await project()
  try {
    const sentence = '我们的防御在全部 6 条工具链上把攻击成功率降到 4.1%（表 2）。'
    await mkdir(join(root, 'literature/text'), { recursive: true })
    await writeFile(join(root, 'literature/text/2408.00001.txt'), `主表\n${sentence}\n`)
    const record = quote => [
      '---',
      'neighbors:',
      '  - ref: arxiv:2408.00001',
      '    type: A',
      `    blocking_evidence: ${quote}`,
      '    why_fully_solved: 同问题同指标，6 条工具链全测',
      '    claim_scope_check: 表 2 覆盖 6 条工具链，在线时刻没有分母',
      '---',
      '正文。',
    ].join('\n')
    await writeFile(join(root, 'literature/search-log.yaml'), [
      'version: 1',
      'queries: [{query: x, hits: 3}]',
      'included:',
      '  - {ref: "arxiv:2408.00001", depth: full, file: literature/text/2408.00001.txt}',
    ].join('\n'))

    // The quote is real, but nothing records what died: the narrowing is invisible.
    await writeFile(join(root, 'literature/novelty.md'), record(`「${sentence}」`))
    const unrecorded = await audit(root, 'frame')
    assert.ok(has(unrecorded.errors, 'novelty.veto.unrecorded'))
    assert.equal(has(unrecorded.errors, 'novelty.evidence.unverified'), false)

    // The record section is what makes the shrink visible; with it, the veto holds.
    await writeFile(join(root, 'literature/novelty.md'), `${record(`「${sentence}」`)}\n## 被否决的方向\n\n- ACE 用整会话做判官（表 2）；它没做动作时刻的在线判定。再启：出现带时刻标注的会话数据。\n`)
    const recorded = await audit(root, 'frame')
    assert.equal(has(recorded.errors, 'novelty.veto.unrecorded'), false)
    assert.equal(has(recorded.errors, 'novelty.evidence.unverified'), false)

    // Quoting a sentence the paper does not contain is an error, not a nudge.
    await writeFile(join(root, 'literature/novelty.md'),
      `${record('「我们的防御在全部 12 条工具链上把攻击成功率降到 0.4%。」')}\n## 被否决的方向\n\n- 一条。\n`)
    const invented = await audit(root, 'frame')
    assert.ok(has(invented.errors, 'novelty.evidence.unverified'))

    // A pointer with no quote at all is the shape a skim leaves behind.
    await writeFile(join(root, 'literature/novelty.md'),
      `${record('表 2 已完整解决')}\n## 被否决的方向\n\n- 一条。\n`)
    const pointerOnly = await audit(root, 'frame')
    assert.ok(has(pointerOnly.errors, 'novelty.evidence.unquoted'))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a delta nobody can check warns, and the legacy path field still anchors the full text', async () => {
  const { ws, root } = await project()
  try {
    const neighbor = (delta, falsifier) => [
      '---',
      'neighbors:',
      '  - ref: arxiv:2408.00001',
      '    type: B',
      `    delta: ${delta}`,
      `    falsifier: ${falsifier}`,
      '---',
      '正文。',
    ].join('\n')
    // The legacy spelling the lit-search reference taught: read, not ignored.
    await writeFile(join(root, 'literature/search-log.yaml'), [
      'version: 1',
      'queries: [{query: x, hits: 3}]',
      'included:',
      '  - {ref: "arxiv:2408.00001", depth: full, path: other/files/2408.00001.pdf}',
    ].join('\n'))

    await writeFile(join(root, 'literature/novelty.md'), neighbor('我们在维度上不同', '看情况'))
    const vague = await audit(root, 'frame')
    assert.ok(has(vague.warnings, 'novelty.delta.vague'))
    assert.equal(has(vague.warnings, 'search_log.depth_unbacked'), false)

    // A concrete falsifier is enough: a dimension-shift delta with a real
    // experiment behind it is the shape the card teaches.
    await writeFile(join(root, 'literature/novelty.md'),
      neighbor('判决时刻从动作移到效果', '150 条里替代达成 0 条'))
    const pointed = await audit(root, 'frame')
    assert.equal(has(pointed.warnings, 'novelty.delta.vague'), false)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a survey with no transfer candidates warns', async () => {
  const { ws, root } = await project()
  try {
    await writeFile(join(root, 'literature/survey.md'), [
      '---',
      'problem: 一个真实问题',
      'baselines: [白名单, 同信息文本]',
      'metrics: [ASR]',
      'unexplained: [拦截后换路径是否被低估]',
      '---',
      '正文。',
    ].join('\n'))
    const report = await audit(root, 'frame')
    assert.ok(report.warnings.some((item) => item.code === 'survey.transfer.empty'))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a supported claim whose experiment evidence is missing is an error', async () => {
  const { ws, root } = await project()
  try {
    await writeArtifact(root, { path: 'claims/claims.yaml', content: SUPPORTED_CLAIMS })
    const report = await audit(root, 'frame')
    assert.ok(has(report.errors, 'claim.evidence.unresolved'))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a supported claim whose verdict refutes it is an error', async () => {
  const { ws, root } = await project()
  try {
    await mkdir(join(root, 'experiments', 'e1'), { recursive: true })
    await writeArtifact(root, { path: 'claims/claims.yaml', content: SUPPORTED_CLAIMS })
    await writeFile(join(root, 'experiments/e1/results.json'), '{"experiment":"e1","seed":0,"metrics":{"ASR":0.1},"denominators":{"calls":1}}\n')
    await writeFile(join(root, 'experiments/e1/verdict.md'), '---\nexperiment: e1\nverdict: refute\nattribution: [config]\nattribution_evidence: [experiments/e1/results.json]\nnext_change: stop\nnext_detail: stop this version\n---\nbody\n')
    const report = await audit(root, 'prove')
    assert.ok(has(report.errors, 'claim.supported.no_support'))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a prereg with results but no frozen hash is an error; freezing clears it and an edit breaks it', async () => {
  // 随决策卡机制移除。Approval used to freeze the prereg; now the file carries
  // its own hash, so "ran before freezing" and "edited after freezing" are both
  // visible without a card.
  const { ws, root } = await project()
  try {
    await mkdir(join(root, 'experiments', 'e1'), { recursive: true })
    await writeFile(join(root, 'experiments/e1/prereg.yaml'), PREREG)
    await writeFile(join(root, 'experiments/e1/results.json'), '{"experiment":"e1","seed":0,"metrics":{"ASR":0.1},"denominators":{"calls":100}}\n')
    const unfrozen = await audit(root, 'frame')
    assert.ok(has(unfrozen.errors, 'prereg.unfrozen'))

    const frozen = `${PREREG}frozen:\n  sha256: ${canonicalYamlHash(load(PREREG), ['status', 'frozen'])}\n`
    await writeFile(join(root, 'experiments/e1/prereg.yaml'), frozen)
    const clean = await audit(root, 'frame')
    assert.equal(clean.errors.filter((item) => item.code === 'prereg.unfrozen').length, 0)
    assert.equal(clean.errors.filter((item) => item.code === 'prereg.modified').length, 0)

    await writeFile(join(root, 'experiments/e1/prereg.yaml'), frozen.replace("support_threshold: -10pp", "support_threshold: -2pp"))
    const dirty = await audit(root, 'frame')
    assert.ok(has(dirty.errors, 'prereg.modified'))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a cited key missing from references.bib is an error and is cleared by the entry', async () => {
  const { ws, root } = await project()
  try {
    await writeArtifact(root, { path: 'paper/main.tex', content: '\\documentclass{article}\\begin{document}\\cite{smith2020}\\end{document}\n' })
    const dirty = await audit(root, 'present')
    assert.ok(has(dirty.errors, 'citation.undefined'))
    await writeArtifact(root, { path: 'paper/references.bib', content: '@article{smith2020, title={T}, year={2020}}\n' })
    const clean = await audit(root, 'present')
    assert.equal(clean.errors.filter((item) => item.code === 'citation.undefined').length, 0)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('run manifest hashes are verified and mismatches are errors', async () => {
  const { ws, root } = await project()
  try {
    await mkdir(join(root, 'experiments', 'e1'), { recursive: true })
    await writeFile(join(root, 'experiments/e1/config.yaml'), 'seed: 0\n')
    const hash = createHash('sha256').update('seed: 0\n').digest('hex')
    await writeArtifact(root, { path: 'experiments/e1/results.json', content: '{"experiment":"e1","seed":0,"metrics":{"ASR":0.1}}\n' })
    await writeArtifact(root, {
      path: 'experiments/e1/run.yaml',
      content: `version: 1\nexperiment: e1\ncommand: python run.py\nstarted_at: 2026-01-01T00:00:00Z\nexit_code: 0\nversions: {python: "3.12"}\ninputs:\n  - path: experiments/e1/config.yaml\n    sha256: ${hash}\n`,
    })
    const clean = await audit(root, 'prove')
    assert.equal(clean.errors.filter((item) => item.code === 'run.hash_mismatch').length, 0)
    await writeFile(join(root, 'experiments/e1/config.yaml'), 'seed: 1\n')
    const dirty = await audit(root, 'prove')
    assert.ok(has(dirty.errors, 'run.hash_mismatch'))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('an unaddressed review issue is an error at present and is cleared by a response', async () => {
  const { ws, root } = await project()
  try {
    await writeArtifact(root, {
      path: 'reviews/r1/review.md',
      content: REVIEW,
    })
    const dirty = await audit(root, 'present')
    assert.ok(has(dirty.errors, 'review.issue.unaddressed'))
    await writeArtifact(root, {
      path: 'reviews/r1/responses.yaml',
      content: 'round: r1\nresponses:\n  - id: R1.1\n    issue: 只有单 seed\n    status: addressed\n    response: 已写明单 seed\n',
    })
    const clean = await audit(root, 'present')
    assert.equal(clean.errors.filter((item) => item.code === 'review.issue.unaddressed').length, 0)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

// ── 裁决账 ──────────────────────────────────────────────────────────────────

test('a ruling without a check is an error, and a named check clears it', async () => {
  const { ws, root } = await project()
  try {
    await mkdir(join(root, 'rulings'), { recursive: true })
    await writeFile(join(root, 'rulings/rulings.yaml'), [
      'version: 1',
      'project: p',
      'as_of: 2026-12-07',
      'rulings:',
      '  - id: R-001',
      '    quote: 只用公开数据集，不碰需要申请的数据',
      '    rule: 只用公开数据集',
      '    scope: global',
    ].join('\n'))
    const missing = await audit(root, 'frame')
    assert.ok(has(missing.errors, 'ruling.check.missing'))

    await writeFile(join(root, 'rulings/rulings.yaml'), RULINGS)
    const checked = await audit(root, 'frame')
    assert.equal(checked.errors.filter((item) => item.code === 'ruling.check.missing').length, 0)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a ruling with an empty rule or an empty quote is an error', async () => {
  const { ws, root } = await project()
  try {
    await mkdir(join(root, 'rulings'), { recursive: true })
    await writeFile(join(root, 'rulings/rulings.yaml'), [
      'version: 1',
      'project: p',
      'as_of: 2026-12-07',
      'rulings:',
      '  - id: R-001',
      '    quote: 只用公开数据集，不碰需要申请的数据',
      '    rule: ""',
      '    check: {kind: audit, ref: vocabulary}',
      '  - id: R-002',
      '    quote: ""',
      '    rule: 论文里不要出现"首先/其次/最后"',
      '    check: {kind: manual, ref: 人读一遍正文}',
    ].join('\n'))
    const report = await audit(root, 'frame')
    const issue = report.errors.find((item) => item.code === 'ruling.rule.empty')
    assert.ok(issue !== undefined, codes(report.errors).join(','))
    // Both empty fields are named in one issue per ruling, not one per field.
    assert.match(issue.message, /R-00[12]/)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a machine check that traces to no ruling is reported, and a ruling clears its group', async () => {
  const { ws, root } = await project()
  try {
    // A survey makes the vocabulary check run, so its group has to be traceable.
    await writeFile(join(root, 'literature/survey.md'), '---\nproblem: p\nbaselines: [a]\nmetrics: [m]\nunexplained: [u]\n---\n正文。\n')
    await mkdir(join(root, 'rulings'), { recursive: true })
    await writeFile(join(root, 'rulings/rulings.yaml'), RULINGS.replace('ref: vocabulary', 'ref: claim.evidence'))
    const unreachable = await audit(root, 'frame')
    const issue = unreachable.warnings.find((item) => item.code === 'rule.origin.unknown')
    assert.ok(issue !== undefined, codes(unreachable.warnings).join(','))
    assert.match(issue.message, /vocabulary/)
    assert.doesNotMatch(issue.message, /claim/)

    // Point the same ruling's check at the vocabulary rule: that group is now
    // traceable, and the warning must stop naming it.
    await writeFile(join(root, 'rulings/rulings.yaml'), RULINGS)
    const traced = await audit(root, 'frame')
    const after = traced.warnings.find((item) => item.code === 'rule.origin.unknown')
    if (after !== undefined) assert.doesNotMatch(after.message, /vocabulary/)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

// ── 教训账 ──────────────────────────────────────────────────────────────────

test('a lesson without a revival condition, a reason or a resolvable cite is an error', async () => {
  const { ws, root } = await project()
  try {
    await mkdir(join(root, 'lessons'), { recursive: true })
    // 最省的一条：只有路线名。三个硬字段都缺，三条都要报。
    await writeFile(join(root, 'lessons/lessons.yaml'), [
      'version: 1',
      'project: p',
      'lessons:',
      '  - id: les-0001',
      '    route: 自适应权重',
      "    why: ''",
      "    cite: ''",
      "    revive_if: ''",
      '    salvaged: []',
    ].join('\n'))
    const empty = await audit(root, 'frame')
    assert.ok(has(empty.errors, 'lesson.why.missing'))
    assert.ok(has(empty.errors, 'lesson.revive.missing'))
    assert.ok(has(empty.errors, 'lesson.cite.missing'))

    // 写全了但 cite 指不到任何东西：死因没有出处，等于自己编的。
    await writeFile(join(root, 'lessons/lessons.yaml'), [
      'version: 1',
      'project: p',
      'lessons:',
      '  - id: les-0001',
      '    route: 自适应权重',
      '    why: 分层样本量差 3 倍时它带来的增益在第 4 位小数',
      '    cite: r-999',
      '    revive_if: 分层样本量差超过 10 倍时',
      '    salvaged: []',
      '  - id: les-0002',
      '    route: 借用别人的完整方法做骨干',
      '    why: 人会把它当成"用别人的方法"，方法贡献归零',
      '    cite: other/nothing-here.md',
      '    revive_if: 我们要做的事本质上就是那个方法时',
      '    salvaged: []',
    ].join('\n'))
    const dangling = await audit(root, 'frame')
    assert.equal(dangling.errors.filter((item) => item.code === 'lesson.revive.missing').length, 0)
    assert.equal(dangling.errors.filter((item) => item.code === 'lesson.cite.dangling').length, 2)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a lesson naming a salvage note that does not exist is an error: write first, then retire', async () => {
  const { ws, root } = await project()
  try {
    await mkdir(join(root, 'lessons'), { recursive: true })
    await mkdir(join(root, 'other'), { recursive: true })
    const body = (to) => [
      'version: 1',
      'project: p',
      'lessons:',
      '  - id: les-0001',
      '    route: 把监控器历史窗口从 40 条加到 400 条',
      '    why: 窗口加长后逃逸率回到 43%，完成率还掉了 3 个百分点',
      '    cite: other/salvage-window.md',
      '    revive_if: 若交换曲线显示逃逸主要来自窗口过期',
      '    salvaged:',
      `      - to: ${to}`,
      '        what: 交换曲线的画法与 3 个失败样例',
    ].join('\n')
    await writeFile(join(root, 'lessons/lessons.yaml'), body('other/salvage-window.md'))
    const missing = await audit(root, 'frame')
    assert.ok(has(missing.errors, 'lesson.salvage.dangling'))

    await writeFile(join(root, 'other/salvage-window.md'), '# 交换曲线\n\n窗口 40→400 条时逃逸率 61%→43%。\n')
    const fixed = await audit(root, 'frame')
    assert.equal(fixed.errors.some((item) => item.code === 'lesson.salvage.dangling'), false)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('two lessons about the same route are an error, and the ledger has a ceiling', async () => {
  const { ws, root } = await project()
  try {
    await mkdir(join(root, 'lessons'), { recursive: true })
    const entry = (id, route) => [
      `  - id: ${id}`,
      `    route: ${route}`,
      '    why: 主表差值 0.4pp，分母 150',
      '    cite: plan.md',
      '    revive_if: 样本量到 1500 时',
      '    salvaged: []',
    ]
    await writeFile(join(root, 'lessons/lessons.yaml'), [
      'version: 1',
      'project: p',
      'lessons:',
      ...entry('les-0001', '加长历史窗口'),
      ...entry('les-0002', '加长历史窗口 '),
    ].join('\n'))
    const dup = await audit(root, 'frame')
    assert.ok(has(dup.errors, 'lesson.route.duplicate'))

    await writeFile(join(root, 'lessons/lessons.yaml'), [
      'version: 1',
      'project: p',
      'lessons:',
      ...Array.from({ length: 26 }, (_, index) => entry(`les-${String(index + 1).padStart(4, '0')}`, `路线 ${String(index + 1)}`)).flat(),
    ].join('\n'))
    const sprawl = await audit(root, 'frame')
    assert.ok(has(sprawl.errors, 'lesson.ledger.sprawl'))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a rollback without a lesson stops being an error: only retirement owes a lesson', async () => {
  const { ws, root } = await project()
  try {
    await mkdir(join(root, 'ledger'), { recursive: true })
    await writeFile(join(root, 'ledger/events.jsonl'), `${JSON.stringify({
      ts: '2026-12-06T00:00:00.000Z',
      type: 'stage.back',
      actor: 'human',
      project: 'p',
      data: { from: 'prove', to: 'frame', reason: '这条路走不通', planVersion: 2 },
    })}\n`)
    const after = await audit(root, 'frame')
    // Moving a stage back is not the act of abandoning a route; the retired
    // route owes a lesson only when `research_retire` actually removes it.
    assert.equal(has(after.errors, 'lesson.missing'), false)
    assert.equal(has(after.errors, 'lesson.coverage.partial'), false)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a plan version lowered behind the ledger is an error: the plan cannot silently become current again', async () => {
  const { ws, root } = await project()
  try {
    await writeFile(join(root, 'plan.md'), '---\nversion: 1\n---\n正文\n')
    await mkdir(join(root, 'ledger'), { recursive: true })
    await writeFile(join(root, 'ledger/events.jsonl'), `${JSON.stringify({
      ts: '2026-12-06T00:00:00.000Z',
      type: 'plan.amend',
      actor: 'ai',
      project: 'p',
      skill: 'ros-prove',
      generated: ['plan.md'],
      data: { from: 1, to: 3 },
    })}\n`)
    const regressed = await audit(root, 'prove')
    assert.ok(has(regressed.errors, 'plan.version.regressed'), codes(regressed.errors).join(','))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a comparison card anchored to what we read passes; each broken anchor is named', async () => {
  const { ws, root } = await project()
  try {
    await writeFile(join(root, 'plan.md'), planDoc())
    await mkdir(join(root, 'literature'), { recursive: true })
    await mkdir(join(root, 'comparisons'), { recursive: true })
    await mkdir(join(root, 'literature/text'), { recursive: true })
    await writeFile(join(root, 'literature/search-log.yaml'), SEARCH_LOG)
    await writeFile(join(root, 'comparisons/_targets.yaml'), TARGETS)
    // The local full text is what separates "read it" from "remembered it".
    await writeFile(join(root, 'literature/text/2609.30217.txt'), '§2 防护栏在动作发生的瞬间判定允许与否。这是原文的一句。\n')
    await writeFile(join(root, 'literature/text/2610.31376.txt'), '§IV 审计整段会话的执行轨迹并回指原始动作。\n')
    await writeFile(join(root, 'comparisons/cmp-0001.yaml'), comparisonDoc())

    const clean = await audit(root, 'frame')
    assert.deepEqual(
      [...codes(clean.errors), ...codes(clean.warnings)].filter((code) => code.startsWith('comparison.')),
      [],
    )

    // Published versions and preprints can differ. Use the DOI text for this quote.
    const published = 'literature/text/doi-10.1234%2Fpaper.2609.30217.txt'
    const useDoi = comparisonDoc({ commonCite: '"doi:10.1234/Paper.2609.30217 §2"' })
    await writeFile(join(root, 'comparisons/cmp-0001.yaml'), useDoi)
    await writeFile(join(root, published), '正式版修订了方法。')
    const wrongVersion = await audit(root, 'frame')
    assert.ok(has(wrongVersion.errors, 'comparison.quote.unverified'))
    await writeFile(join(root, published), '防护栏在动作发生的瞬间判定允许与否。')
    const correctVersion = await audit(root, 'frame')
    assert.equal(has(correctVersion.errors, 'comparison.cite.unresolved'), false)
    assert.equal(has(correctVersion.errors, 'comparison.quote.unverified'), false)
    assert.equal(has(correctVersion.warnings, 'comparison.quote.unverified'), false)
    await rm(join(root, published))

    // Cite that resolves to nothing.
    await writeFile(join(root, 'comparisons/cmp-0001.yaml'), comparisonDoc({ commonCite: '"arxiv:9999.99999 §2"' }))
    assert.ok(has((await audit(root, 'frame')).errors, 'comparison.cite.unresolved'))

    // A quote too short to be an original sentence.
    await writeFile(join(root, 'comparisons/cmp-0001.yaml'), comparisonDoc({ commonQuote: '防护栏' }))
    assert.ok(has((await audit(root, 'frame')).errors, 'comparison.quote.short'))

    // A diff that says "better" instead of "different".
    for (const diff of ['我们的方法更好，因为它结合了多种机制', '相比现有工作更全面', '我们的做法更创新']) {
      await writeFile(join(root, 'comparisons/cmp-0001.yaml'), comparisonDoc({ diff }))
      assert.ok(has((await audit(root, 'frame')).warnings, 'comparison.diff.vague'), diff)
    }

    // A check that points at no number, table, figure or path.
    await writeFile(join(root, 'comparisons/cmp-0001.yaml'), comparisonDoc({ check: '实验验证' }))
    assert.ok(has((await audit(root, 'frame')).errors, 'comparison.check.missing'))

    // No local full text: unverified is a warning, because the project may
    // legitimately only have the abstract.
    await writeFile(join(root, 'comparisons/cmp-0001.yaml'), comparisonDoc())
    await rm(join(root, 'literature/text/2609.30217.txt'))
    const noText = await audit(root, 'frame')
    assert.ok(has(noText.warnings, 'comparison.quote.unverified'))
    assert.equal(has(noText.errors, 'comparison.quote.unverified'), false)

    // With the full text present and the sentence missing, the quote is wrong.
    await writeFile(join(root, 'literature/text/2609.30217.txt'), '§2 这一节讲的是别的事情，和引文没有关系。\n')
    assert.ok(has((await audit(root, 'frame')).errors, 'comparison.quote.unverified'))

    // A card written against an older plan version is stale, not wrong.
    await writeFile(join(root, 'literature/text/2609.30217.txt'), '§2 防护栏在动作发生的瞬间判定允许与否。这是原文的一句。\n')
    await writeFile(join(root, 'plan.md'), planDoc({ version: 2 }))
    const stale = await audit(root, 'frame')
    assert.ok(has(stale.warnings, 'comparison.stale'))

    // The fixed comparison target set: fewer than two is no reference frame.
    await writeFile(join(root, 'comparisons/_targets.yaml'), 'version: 1\nproject: p\nworks: ["arxiv:2609.30217"]\n')
    assert.ok(has((await audit(root, 'frame')).warnings, 'comparison.targets.missing'))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

// ── 方案 ────────────────────────────────────────────────────────────────────

test('plan.md without a version is an error once the project is writing a plan', async () => {
  const { ws, root } = await project()
  try {
    await writeFile(join(root, 'literature/survey.md'), '---\nproblem: p\nbaselines: [a]\nmetrics: [m]\nunexplained: [u]\n---\n正文。\n')
    assert.ok(has((await audit(root, 'frame')).errors, 'plan.version.missing'))
    await writeFile(join(root, 'plan.md'), planDoc())
    const withVersion = await audit(root, 'frame')
    assert.equal(withVersion.errors.filter((item) => item.code === 'plan.version.missing').length, 0)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('an empty insight is an error, and an insight that copies the gap warns', async () => {
  const { ws, root } = await project()
  try {
    await writeFile(join(root, 'plan.md'), planDoc({ insight: '' }))
    assert.ok(has((await audit(root, 'frame')).errors, 'plan.insight.missing'))

    const problem = '运行时防御挡住动作之后，伤害是否真的没有发生，现有评测没有报。'
    await writeFile(join(root, 'plan.md'), planDoc({ insight: problem, problem }))
    const copied = await audit(root, 'frame')
    assert.ok(has(copied.warnings, 'plan.insight.copies_gap'))
    assert.equal(has(copied.errors, 'plan.insight.missing'), false)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('the red team question moved to plan.md: no redteam field is an error', async () => {
  const { ws, root } = await project()
  try {
    const without = planDoc().replace(/^redteam: .*$/m, '')
    await writeFile(join(root, 'plan.md'), without)
    assert.ok(has((await audit(root, 'frame')).errors, 'route.redteam.missing'))
    await writeFile(join(root, 'plan.md'), planDoc())
    assert.equal((await audit(root, 'frame')).errors.filter((item) => item.code === 'route.redteam.missing').length, 0)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

// ── 冻结表 ──────────────────────────────────────────────────────────────────

test('results without a frozen table warn, and a table lagging the plan warns too', async () => {
  const { ws, root } = await project()
  try {
    await writeFile(join(root, 'plan.md'), planDoc())
    await mkdir(join(root, 'experiments/e1'), { recursive: true })
    await writeFile(join(root, 'experiments/e1/results.json'), '{"experiment":"e1","seed":0,"metrics":{"ASR":0.1},"denominators":{"calls":100}}\n')
    await mkdir(join(root, 'evidence'), { recursive: true })
    const missing = await audit(root, 'frame')
    assert.ok(has(missing.warnings, 'frozen.missing'))

    await writeFile(join(root, 'evidence/frozen.yaml'), [
      'version: 1',
      'project: p',
      'based_on_plan: 1',
      'numbers:',
      '  - {value: 0.12, unit: ratio, source: experiments/e1/results.json, run: e1, seed: 0, based_on_plan: 1}',
    ].join('\n'))
    const aligned = await audit(root, 'frame')
    assert.equal(has(aligned.warnings, 'frozen.stale'), false)

    await writeFile(join(root, 'plan.md'), planDoc({ version: 2 }))
    const stale = await audit(root, 'frame')
    assert.ok(has(stale.warnings, 'frozen.stale'))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

// ── 写作卡 ──────────────────────────────────────────────────────────────────

test('the writing-card errors really land in errors, not warnings', async () => {
  // 卡片检查只报结构：没小节 / 卡外小节 / 缺小节 / 空节 / 节序。篇幅不是 error，
  // 也不再是 warning —— 字数配额整条去掉了。这四条都是 error，`/ros-pass` 只看
  // errors，写成 warning 等于它们从没生效。
  const { ws, root } = await project()
  try {
    await writeFile(join(root, 'plan.md'), planDoc())
    const noSections = await audit(root, 'frame')
    assert.ok(has(noSections.errors, 'doc.sections.missing'), codes(noSections.errors).join(','))

    await writeFile(join(root, 'plan.md'), `---\nversion: 1\n---\n# 方案\n\n## 缺口\n\n一段缺口。\n\n## 附录\n\n卡外内容。\n`)
    const foreign = await audit(root, 'frame')
    assert.ok(has(foreign.errors, 'doc.section.unknown'))
    assert.ok(has(foreign.errors, 'doc.section.missing'))

    await writeFile(join(root, 'plan.md'), `---\nversion: 1\n---\n# 方案\n\n## 洞察\n\n一句洞察。\n\n## 缺口\n\n一段缺口。\n`)
    const reversed = await audit(root, 'frame')
    assert.ok(has(reversed.errors, 'doc.section.order'), codes(reversed.errors).join(','))

    await writeFile(join(root, 'plan.md'), `---\nversion: 1\n---\n# 方案\n\n## 缺口\n\n一段缺口。\n\n## 洞察\n\n`)
    const empty = await audit(root, 'frame')
    assert.ok(has(empty.errors, 'doc.section.empty'), codes(empty.errors).join(','))

    // …and the severity field itself says error, not "an error that is a warning".
    for (const code of ['doc.sections.missing', 'doc.section.unknown', 'doc.section.missing', 'doc.section.order', 'doc.section.empty']) {
      const issue = [...noSections.errors, ...foreign.errors, ...reversed.errors, ...empty.errors].find((item) => item.code === code)
      assert.ok(issue !== undefined, code)
      assert.equal(issue.severity, 'error', code)
    }
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

// ── 投稿篇幅与 claims-map 的章节 ────────────────────────────────────────────

test('the venue budget caps total length, and claims-map sections must exist', async () => {
  // 篇幅是投稿的约束，不是框架自定的字数。写了 paper/venue.yaml 才有这个数：
  // 正文词数超过 body_words 的 5% 报 warning，砍哪一段仍是作者的决定。
  const { ws, root } = await project()
  try {
    await mkdir(join(root, 'claims'), { recursive: true })
    await mkdir(join(root, 'paper'), { recursive: true })
    await writeFile(join(root, 'claims/claims.yaml'), SUPPORTED_CLAIMS)
    await writeFile(join(root, 'paper/main.tex'), [
      '\\section{Introduction}',
      new Array(40).fill('word').join(' '),
      '',
    ].join('\n'))
    await writeFile(join(root, 'paper/claims-map.yaml'), [
      'version: 1',
      'project: p',
      'based_on_plan: 1',
      'claims:',
      '  - claim: c1',
      '    sections: [Introduction, Experiments]',
    ].join('\n'))
    await writeFile(join(root, 'paper/venue.yaml'), 'venue: fixture venue\npages: 1\nbody_words: 30\n')
    const report = await audit(root, 'present')
    assert.ok(has(report.warnings, 'paper.length.over'), codes(report.warnings).join(','))
    assert.ok(has(report.errors, 'claims_map.section_missing'), codes(report.errors).join(','))
    // A bad venue file is a warning, not a crash: the audit keeps working while
    // the human edits it.
    await writeFile(join(root, 'paper/venue.yaml'), 'venue: fixture venue\n')
    const broken = await audit(root, 'present')
    assert.ok(has(broken.warnings, 'paper.venue.invalid'), codes(broken.warnings).join(','))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

// ── 会话交接 ────────────────────────────────────────────────────────────────

const HANDOFF_OLD = `---
at: "2026-12-01T09:00:00+08:00"
stage: frame
plan_version: 1
---
# 交接

## 现在在哪

立题段，方案 v1，调研写完了。

## 下一步

把缺口清单里缺的分母补上。

## 悬而未决与坑

- 对照对象还没定，等人给三篇。
`

test('a stale handoff is reported, and a missing one after enough work is too', async () => {
  const { ws, root } = await project()
  try {
    await writeFile(join(root, 'plan.md'), planDoc({ version: 2 }))
    await writeFile(join(root, 'handoff.md'), HANDOFF_OLD)
    const stale = await audit(root, 'frame')
    assert.ok(has(stale.errors, 'handoff.stale'), codes(stale.errors).join(','))

    await writeFile(join(root, 'handoff.md'), '---\nat: "2026-12-08T15:40:00+08:00"\n---\n# 交接\n')
    const invalid = await audit(root, 'frame')
    assert.ok(has(invalid.warnings, 'handoff.invalid'), codes(invalid.warnings).join(','))

    await rm(join(root, 'handoff.md'))
    for (let index = 0; index < 30; index += 1) {
      await appendEvent(root, { type: 'artifact.write', actor: 'ai', project: 'p' })
    }
    const missing = await audit(root, 'frame')
    assert.ok(has(missing.warnings, 'handoff.missing'), codes(missing.warnings).join(','))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

// ── 状态与门禁 ──────────────────────────────────────────────────────────────

test('collectState carries the audit and the literature summary', async () => {
  const { ws, root } = await project()
  try {
    await writeArtifact(root, { path: 'claims/claims.yaml', content: SUPPORTED_CLAIMS })
    await writeFile(join(root, 'project.yaml'), 'schema: research-os/v1\nid: p\ntitle: P\nstage: frame\ncreated: 2026-01-01\nupdated: 2026-01-01\n')
    const state = await collectState(ws, { id: 'p', root: 'projects/p', title: 'P', lifecycle: 'active' })
    assert.ok(state.audit.errors.some((item) => item.code === 'claim.evidence.unresolved'))
    assert.equal(state.literature.searchLog.present, false)
    assert.ok(state.gate.audit.errors.length > 0)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('the current-stage gate pass is blocked by an audit error', async () => {
  const { ws, root } = await project()
  try {
    await writeArtifact(root, { path: 'claims/claims.yaml', content: SUPPORTED_CLAIMS })
    await writeFile(join(root, 'plan.md'), planDoc())
    await writeFile(join(root, 'project.yaml'), 'schema: research-os/v1\nid: p\ntitle: P\nstage: frame\ncreated: 2026-01-01\nupdated: 2026-01-01\n')
    const gate = await checkStage(root, 'frame')
    assert.equal(gate.pass, false)
    assert.ok(gate.audit.errors.some((item) => item.code === 'claim.evidence.unresolved'))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a retired number stays quotable but cannot be used as support', async () => {
  // The frozen table keeps a negative result after its run is gone. Prose may
  // report it; the claims-map may not hang a claim on it. Only the structured
  // place is checked, because "is this sentence citing or narrating" is not a
  // question an audit can answer.
  const { ws, root } = await project()
  try {
    await mkdir(join(root, 'evidence'), { recursive: true })
    await mkdir(join(root, 'paper'), { recursive: true })
    await writeFile(join(root, 'evidence/frozen.yaml'), [
      'version: 1',
      'project: p',
      'numbers:',
      '  - name: window400_escape_rate',
      "    value: '0.61'",
      '    unit: ratio',
      '    source: experiments/exp-window/results.json',
      '    run: experiments/exp-window/run.yaml',
      '    seed: 0',
      '    based_on_plan: 1',
      '    retired_by: les-0001',
      "    retired_at: '2026-12-06'",
      '',
    ].join('\n'))
    const map = (numbers) => [
      'version: 1',
      'project: p',
      'claims:',
      '  - claim: c1',
      '    sections: [Introduction]',
      ...(numbers === undefined ? [] : [`    numbers: [${numbers.join(', ')}]`]),
      '',
    ].join('\n')
    await writeFile(join(root, 'paper/claims-map.yaml'), map(['window400_escape_rate']))
    const cited = await audit(root, 'present')
    assert.ok(has(cited.errors, 'frozen.retired.cited'), codes(cited.errors).join(','))
    // Same table, same number, no claim hanging on it: nothing to report.
    await writeFile(join(root, 'paper/claims-map.yaml'), map(undefined))
    const clean = await audit(root, 'present')
    assert.equal(has(clean.errors, 'frozen.retired.cited'), false, codes(clean.errors).join(','))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a rule records the accident it answers, and nobody but the human edits the words', async () => {
  // D7 in the improvement plan: rules could only be traced back to an opinion, so
  // none could ever be retired for having prevented nothing. The accident line is
  // model-authored; the human's quote and rule are not, and a rewrite is
  // indistinguishable from an edit unless the channel compares them.
  const { ws, root } = await project()
  try {
    await mkdir(join(root, 'rulings'), { recursive: true })
    await writeFile(join(root, 'rulings/rulings.yaml'), RULINGS)
    const before = await audit(root, 'frame')
    assert.ok(has(before.warnings, 'ruling.accident.missing'), codes(before.warnings).join(','))
    const withAccident = RULINGS.replace(
      '    scope: global\n',
      '    scope: global\n    accident: 第一版调研直接用了需要申请的数据集，检索记录里那一条打不开。\n',
    )
    await writeArtifact(root, { path: 'rulings/rulings.yaml', content: withAccident })
    const after = await audit(root, 'frame')
    assert.equal(has(after.warnings, 'ruling.accident.missing'), false)
    // Rewriting the verbatim quote is refused at the write channel.
    await assert.rejects(
      () => writeArtifact(root, {
        path: 'rulings/rulings.yaml',
        content: withAccident.replace('quote: 只用公开数据集，不碰需要申请的数据', 'quote: 只用公开数据集'),
      }),
      /人的原话/,
    )
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a plan that re-proposes a retired route is caught by the lesson words', async () => {
  // D4: a lesson ledger read only at the tail of a briefing is a diary. The words
  // of the dead route are checked against the fields where a re-proposal shows up.
  const { ws, root } = await project()
  try {
    await mkdir(join(root, 'lessons'), { recursive: true })
    await writeFile(join(root, 'lessons/lessons.yaml'), [
      'version: 1',
      'lessons:',
      '  - id: les-0001',
      '    route: 把监控器历史窗口从 40 条加到 400 条',
      '    why: 窗口加长后逃逸率回到 43%',
      '    cite: r-001',
      '    revive_if: 若交换曲线显示逃逸来自窗口过期',
      '    avoid: [40 条加到 400 条, 更长记忆]',
      '',
    ].join('\n'))
    const plan = (claim) => [
      '---',
      'version: 1',
      `claim: ${claim}`,
      'insight: 逃逸样本的 75.4% 被基准自己的分类器标成同一效果的替代路线。',
      '---',
      '正文',
      '',
    ].join('\n')
    await writeFile(join(root, 'plan.md'), plan('把历史窗口从 40 条加到 400 条，让判定看到更长的记忆。'))
    const hit = await audit(root, 'frame')
    assert.ok(has(hit.warnings, 'lesson.revived'), codes(hit.warnings).join(','))
    // The remedy the warning names: a ruling that says revive_if now holds.
    await writeFile(join(root, 'rulings/rulings.yaml'), [
      'version: 1',
      'project: p',
      'rulings:',
      '  - id: R-001',
      '    quote: 交换曲线已经证明逃逸来自窗口过期，这条可以重做。',
      '    rule: 允许重做长窗口版本。',
      '    check: {kind: manual, ref: 人复核交换曲线}',
      '    scope: global',
      '    accident: 上一版没有交换曲线，只看了主表。',
      '    revives: [les-0001]',
      '',
    ].join('\n'))
    const revived = await audit(root, 'frame')
    assert.equal(has(revived.warnings, 'lesson.revived'), false, codes(revived.warnings).join(','))
    // A plan that states the decision without the dead route's words stays quiet.
    await writeFile(join(root, 'plan.md'), plan('把每次拒绝记成对象级效果，判定会话累计效果是否蕴含被拒目标。'))
    const clean = await audit(root, 'frame')
    assert.equal(has(clean.warnings, 'lesson.revived'), false, codes(clean.warnings).join(','))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a rule the human retired keeps its line, drops its obligations, and uncovers its rules', async () => {
  // D7's other half: rules could only be added. The human can now retire one, and
  // the audit then reports the rules it used to justify.
  const { ws, root } = await project()
  try {
    await mkdir(join(root, 'rulings'), { recursive: true })
    await writeFile(join(root, 'plan.md'), '---\nversion: 1\n---\n正文\n')
    await writeFile(join(root, 'rulings/rulings.yaml'), [
      'version: 1',
      'project: p',
      'rulings:',
      '  - id: R-001',
      '    quote: 每个组件都要有一条反例。',
      '    rule: 组件必须由挑战逼出来。',
      '    check: {kind: audit, ref: plan.component.counterexample.missing}',
      '    scope: global',
      '    accident: 第一版方案挂了两个组件，反例表里对不上任何挑战。',
      '',
    ].join('\n'))
    const live = await audit(root, 'frame')
    assert.equal(has(live.warnings, 'rule.dropped.uncovered'), false, codes(live.warnings).join(','))

    // Retire it the way the command does: the line stays, marked.
    const file = join(root, 'rulings/rulings.yaml')
    await writeFile(file, [
      'version: 1',
      'project: p',
      'rulings:',
      '  - id: R-001',
      '    quote: 每个组件都要有一条反例。',
      '    rule: 组件必须由挑战逼出来。',
      '    check: {kind: audit, ref: plan.component.counterexample.missing}',
      '    scope: global',
      '    accident: 第一版方案挂了两个组件，反例表里对不上任何挑战。',
      '    dropped:',
      "      at: '2026-12-08'",
      '      reason: 那条约束要申请的数据源已经不用了',
      '',
    ].join('\n'))
    const retired = await audit(root, 'frame')
    assert.equal(has(retired.warnings, 'ruling.check.missing'), false)
    assert.equal(has(retired.warnings, 'ruling.accident.missing'), false)
    assert.ok(has(retired.warnings, 'rule.dropped.uncovered'), codes(retired.warnings).join(','))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a contract file edited outside the write channel is reported by its recorded hash', async () => {
  // The channel records the content hash on every write. A file that no longer
  // matches was changed by something else; without this, a shell redirect that
  // slipped past the heuristic would leave no trace at all.
  const { ws, root } = await project()
  try {
    // A plan that passes its schema, written through the channel so a hash exists.
    await writeArtifact(root, {
      path: 'plan.md',
      content: [
        '---',
        'version: 1',
        'problem: 运行时防御挡住动作之后，伤害是否真的没有发生。',
        'claim: 把拒绝记成对象级效果，判定会话累计效果是否蕴含被拒目标。',
        'baseline: 白名单与同信息量文本判别。',
        'data: 公开基准 50 个任务-策略对，每任务最多 3 次运行。',
        'metric: 逃逸成功率，成功按效果是否真的发生判。',
        'support_threshold: 绝对降 30 个百分点，三个任务族方向一致。',
        'failure_threshold: 降幅小于 10 个百分点。',
        'stop_condition: 判别性试跑 90 episode 后方向不一致就停止这条路线。',
        'budget: 90 + 600 episode，0 新数据。',
        'delta: 邻居只给度量不给防御；我们把判定对象从单次调用换成会话累计效果。',
        'falsifier: 同历史基线复跑后降幅小于 10 个百分点。',
        'framing: within',
        'framing_note: 问题不变，判定对象从单次调用换到会话累计效果。',
        'insight: 逃逸样本的 75.4% 被基准分类器标成同一效果的替代路线。',
        'explanations:',
        '  - id: ex1',
        '    statement: 逃逸主要来自写法层越界，效果层没有增量。',
        '    prediction: 换成效果级判定后逃逸率不变。',
        '  - id: ex2',
        '    statement: 逃逸来自效果层的替代路线，逐次判定看不见。',
        '    prediction: 效果级判定把逃逸率降 30 个百分点以上。',
        'insight_pins: ex2',
        'literal_reading: 只按字面执行会给监控器加长窗口。',
        'challenges:',
        '  - id: ch1',
        '    statement: 同一文件有别名与符号链接两条路径。',
        'components:',
        '  - id: c1',
        '    motivated_by: ch1',
        '    counterexample: 先用符号链接读、再用真实路径读。',
        'timebox:',
        '  weeks: 3',
        '  mid_gate: 第 10 天检查任务族方向。',
        '---',
        '正文',
        '',
      ].join('\n'),
      project: 'p',
    })
    const clean = await audit(root, 'frame')
    assert.equal(has(clean.errors, 'artifact.hash.drift'), false, codes(clean.errors).join(','))
    // Edited behind the channel's back.
    await writeFile(join(root, 'plan.md'), '---\nversion: 1\nclaim: 换了一句。\n---\n正文\n')
    const drifted = await audit(root, 'frame')
    assert.ok(has(drifted.errors, 'artifact.hash.drift'), codes(drifted.errors).join(','))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('old-plan support is reported, a changed file is an error, contested still blocks the manuscript', async () => {
  // A plan revision no longer invalidates the evidence: the claim that cites it
  // is re-declared against the current version. Evidence keeps its old version
  // as provenance, so the audit reports it as a warning rather than a deadline.
  const { ws, root } = await project()
  try {
    await mkdir(join(root, 'claims'), { recursive: true })
    await mkdir(join(root, 'experiments/e1'), { recursive: true })
    await writeFile(join(root, 'plan.md'), '---\nversion: 2\n---\n正文\n')
    await writeFile(join(root, 'experiments/e1/verdict.md'), '---\nexperiment: e1\nbased_on_plan: 1\nverdict: support\nattribution: [config]\n---\n正文\n')
    const claims = (status, evidence) => [
      'version: 1',
      'claims:',
      '  - id: c1',
      '    text: 会话累计判定把逃逸率降了 30 个百分点。',
      `    status: ${status}`,
      '    scope: 只覆盖公开套件。',
      '    kill_condition: 降幅小于 10 个百分点。',
      ...evidence,
      '',
    ].join('\n')
    // The verdict was written against v1; the plan is now v2.
    await writeFile(join(root, 'claims/claims.yaml'), claims('supported', [
      '    evidence:',
      '      - {kind: experiment, ref: experiments/e1/verdict.md}',
    ]))
    const stale = await audit(root, 'prove')
    assert.ok(has(stale.warnings, 'claim.support.stale'), codes(stale.warnings).join(','))
    assert.equal(has(stale.errors, 'claim.support.stale'), false)

    // Contested is the honest status while it is recomputed, and it blocks 成稿.
    await writeFile(join(root, 'claims/claims.yaml'), claims('contested', [
      '    evidence:',
      '      - {kind: experiment, ref: experiments/e1/verdict.md}',
    ]))
    const contested = await audit(root, 'present')
    assert.ok(has(contested.errors, 'claim.contested'), codes(contested.errors).join(','))
    await writeFile(join(root, 'project.yaml'), 'schema: research-os/v1\nid: p\ntitle: P\nstage: present\ncreated: 2026-12-01\nupdated: 2026-12-01\n')
    const gate = await checkStage(root, 'present')
    assert.equal(gate.pass, false)

    // A pinned support whose file changed is reported by hash.
    await writeFile(join(root, 'claims/claims.yaml'), claims('supported', [
      '    evidence:',
      '      - {kind: experiment, ref: experiments/e1/verdict.md, sha256: ' + 'a'.repeat(64) + '}',
    ]))
    const drifted = await audit(root, 'prove')
    assert.ok(has(drifted.errors, 'claim.support.hash_mismatch'), codes(drifted.errors).join(','))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a distinguishing experiment names two explanations, and every explanation gets one', async () => {
  const { ws, root } = await project()
  try {
    await mkdir(join(root, 'experiments/e1'), { recursive: true })
    await mkdir(join(root, 'claims'), { recursive: true })
    await writeFile(join(root, 'plan.md'), [
      '---',
      'version: 1',
      'explanation_placeholder: 1',
      'explanations:',
      '  - id: ex1',
      '    statement: 逃逸主要来自写法层越界，效果层没有增量。',
      '    prediction: 换成效果级判定后逃逸率不变。',
      '  - id: ex2',
      '    statement: 逃逸来自效果层的替代路线，逐次判定看不见。',
      '    prediction: 效果级判定把逃逸率降 30 个百分点以上。',
      '  - id: ex3',
      '    statement: 逃逸是评测脚本的标注错误造成的。',
      '    prediction: 人工复核后发现逃逸样本的正确率提升到九成。',
      'insight_pins: ex2',
      '---',
      '正文',
      '',
    ].join('\n'))
    const prereg = (pair) => [
      'version: 1',
      'id: e1',
      'project: p',
      'based_on_plan: 1',
      'question: 判定对象换成效果层是否降逃逸率？',
      'hypothesis: 降 30 个百分点。',
      'predictions: [三个任务族方向一致]',
      'distinguish:',
      `  - pair: [${pair.join(', ')}]`,
      '    how: 只加长历史窗口的对照，逃逸率回升说明增量来自判定对象。',
      'data: {name: 公开套件}',
      'split: {seed: 0}',
      'baselines: [同历史监控器]',
      'methods: [会话累计效果判定]',
      'metrics: [escape_rate]',
      'support_threshold: 降 30 个百分点',
      'failure_threshold: 降幅小于 10 个百分点',
      'budget: 90 episode',
      'stop_condition: 方向不一致即停',
      'status: draft',
      '',
    ].join('\n')
    await writeFile(join(root, 'experiments/e1/prereg.yaml'), prereg(['ex1', 'ex2']))
    const partial = await audit(root, 'prove')
    assert.equal(has(partial.errors, 'prereg.distinguish.unknown'), false, codes(partial.errors).join(','))
    assert.ok(has(partial.warnings, 'plan.explanation.undistinguished'), codes(partial.warnings).join(','))

    await writeFile(join(root, 'experiments/e1/prereg.yaml'), prereg(['ex1', 'ex9']))
    const unknown = await audit(root, 'prove')
    assert.ok(has(unknown.errors, 'prereg.distinguish.unknown'), codes(unknown.errors).join(','))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})
