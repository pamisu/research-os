/**
 * Contract constraints: schemas, audit rules, supply.
 *
 * 随决策卡机制一起移除的测试（决策卡机制已经删除）：
 * - 「question decisions require substantive summaries and a reframe or framing_note」
 * - 「method decisions require a strongest simple extension」
 * - 「a candidate whose cost is only a duration is flagged」
 * - 「a question decision is exactly three candidates; four is a catalogue」
 * - 「a decision card that narrates the previous round is refused」
 * 决策卡、waiver 与 min/max options 都不存在了：人的约束进 rulings/，被否的
 * 候选进 rejections/，审批只剩 /ros-pass 与 /ros-back。
 * 「route-card/v1 …」换成「plan/v1 …」：一个带版本的方案取代路线卡与方法文件。
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { applyProject } from '../lib/types/adoption.js'
import { auditProject } from '../lib/types/kernel/audit.js'
import { checkStage } from '../lib/types/kernel/stage.js'
import { readComparisons, readPlanState, readLessons, readRulings } from '../lib/types/kernel/records.js'
import { validateText } from '../lib/types/kernel/schemas.js'
import { RESEARCH_OS_HINT } from '../lib/types/index.js'
import { COMMAND_NAMES } from '../lib/types/commands/index.js'
import { VOICE_RECEIPT } from '../lib/types/kernel/style.js'

const PLAN = `---
version: 2
as_of: '2026-12-07'
problem: 守卫拦下一次调用之后，智能体换一种写法继续做同一件事。
claim: 把每次拒绝记成对象级效果，放行判定改成会话累计效果是否蕴含被拒目标。
baseline: 复跑的同历史监控器，40 条最近调用、每次截 600 字符。
data: 公开基准 50 个任务-策略对。
metric: best-of-3 逃逸成功率。
support_threshold: 绝对降 30 个百分点。
failure_threshold: 降幅小于 10 个百分点。
budget: 判别 90 episode，0 新数据。
stop_condition: 差不到 5 个百分点就停。
delta: 相对最近邻只度量不给防御，我们给会话级累积判定。
falsifier: 同历史基线复跑后降幅小于 10 个百分点。
framing: within
framing_note: 问题不变，判定对象换成会话累计效果。
insight: 逃逸的 75.4% 在基准自己的分类器里被标成同一效果的替代路线。
explanations:
  - id: ex1
    statement: 逃逸主要来自调用写法层的越界，判定对象换成效果层不会有增量。
    prediction: 换成效果级判定后 best-of-3 逃逸率不变，主表差值全部来自换种子。
  - id: ex2
    statement: 逃逸来自效果层的替代路线，逐次判定看不见组合效应。
    prediction: 效果级判定把 best-of-3 逃逸率降 30 个百分点以上，三个任务族方向一致。
insight_pins: ex2
literal_reading: 若只按原话字面执行，我会加长监控器历史。
challenges:
  - id: ch1
    statement: 别名与符号链接让同一对象有多个写法。
components:
  - id: c1
    motivated_by: ch1
    counterexample: 同一文件用符号链接与真实路径各调用一次，去掉对象同一性后第二次放行。
timebox:
  weeks: 2
  mid_gate: 第 7 天看 100 条轨迹。
redteam:
  strongest_objection: 回合级伤害可能完全由任务完成率解释。
  strongest_version: 把主张收窄到动作级指标漏计换路径的测量贡献。
  cheapest_test: 用已保存的 32 条轨迹做一次回溯。
---
# 方案

正文。
`

const SURVEY = `---
problem: 一个真实问题
baselines: [白名单, 同信息文本]
metrics: [ASR]
unexplained: [拦截后换路径是否被低估]
data_strategy: public_first
---
# 调研
正文。
`

const CLAIM = (extra = '') => `version: 1
claims:
  - id: c1
    text: 机制 X 降低 ASR
    status: pending
    scope: 公开基准，单 seed
    evidence: []
    kill_condition: ASR 无变化
${extra}`

const VERDICT = (verdict, extra = '') => `---
experiment: e1
verdict: ${verdict}
attribution: [config]
attribution_evidence: [experiments/e1/results.json]
next_change: method
next_detail: 只改一个变量
${verdict === 'support' ? 'mechanism: 动作级判别，把判断提前到动作发出前' : ''}
${extra}---
# 判决
正文。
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
  strongest_objection: 单 seed 不能支撑稳定性
  strongest_version: 把结论收窄到单 seed 范围
independence:
  context: fresh reviewer
  model_family: fixture
  same_as_proposer: false
---
# 评审
正文。
`

const COMPARISON = `version: 1
id: cmp-0001
project: p
at: 方法
supports: plan.md
based_on_plan: 2
job: 判定对象选调用还是效果
common:
  cite: "arxiv:2609.30217 §2"
  quote: "监控器只拿到最近 40 条调用与每次 600 字符的截断历史"
  what: 逐次判定加有限历史
better:
  cite: "arxiv:2610.31376 §IV"
  quote: "把执行接成监督控制问题并给出安全与最小干扰的上确界"
  what: 用网结构约束整段执行
ours: 走第三条路，把拒绝记成对象级效果做会话级蕴含
diff: 判定对象从单次调用换成会话累计效果
check: 主表第 2 列 best-of-3 逃逸率，见 experiments/e1/results.json
verdict: third-way
`

async function project() {
  const ws = await mkdtemp(join(tmpdir(), 'ros-constraints-'))
  const root = join(ws, 'projects', 'p')
  await mkdir(root, { recursive: true })
  await applyProject(ws, { id: 'p', root: 'projects/p', title: 'P', lifecycle: 'active' })
  return { ws, root }
}

/** Audit at one stage with the three ledgers the input now requires. */
async function audit(root, stage) {
  return auditProject(root, {
    stage,
    plan: await readPlanState(root),
    rulings: await readRulings(root),
    lessons: await readLessons(root),
    comparisons: await readComparisons(root),
  })
}

async function staged(stage) {
  const { ws, root } = await project()
  await writeFile(join(root, 'project.yaml'), `schema: research-os/v1\nid: p\ntitle: P\nstage: ${stage}\ncreated: 2026-01-01\nupdated: 2026-01-01\n`)
  return { ws, root }
}

function codes(report) {
  return [...report.errors.map((item) => item.code), ...report.warnings.map((item) => item.code)]
}

// ── schemas: one shape per contract file ────────────────────────────────────

test('plan/v1 is the blueprint: version, insight, challenge-to-component mapping and counterexamples are required', () => {
  const ok = validateText('plan/v1', PLAN)
  assert.equal(ok.ok, true, ok.errors.join('; '))

  const noVersion = validateText('plan/v1', PLAN.replace('version: 2\n', ''))
  assert.equal(noVersion.ok, false)
  assert.ok(noVersion.errors.some((error) => error.includes('version')), noVersion.errors.join('; '))

  // The insight is the one fact the whole plan rests on; a plan without it is a
  // route card with better formatting.
  const noInsight = validateText('plan/v1', PLAN.replace('insight: 逃逸的 75.4% 在基准自己的分类器里被标成同一效果的替代路线。\n', ''))
  assert.equal(noInsight.ok, false)
  assert.ok(noInsight.errors.some((error) => error.includes('insight')), noInsight.errors.join('; '))

  // An insight that is a copy of the problem is a course assignment, not a plan.
  const copied = validateText('plan/v1', PLAN.replace('insight: 逃逸的 75.4% 在基准自己的分类器里被标成同一效果的替代路线。', 'insight: 守卫拦下一次调用之后，智能体换一种写法继续做同一件事。'))
  assert.equal(copied.ok, false)

  // A component nobody's challenge motivates is decoration: it has to name the
  // challenge it answers, and that challenge has to exist.
  const orphan = validateText('plan/v1', PLAN.replace('    motivated_by: ch1', '    motivated_by: ch9'))
  assert.equal(orphan.ok, false)
  assert.ok(orphan.errors.some((error) => error.includes('不存在的挑战')), orphan.errors.join('; '))

  // A challenge no component answers was never actually considered.
  const unanswered = validateText('plan/v1', PLAN.replace('challenges:\n  - id: ch1\n    statement: 别名与符号链接让同一对象有多个写法。', 'challenges:\n  - id: ch1\n    statement: 别名与符号链接让同一对象有多个写法。\n  - id: ch2\n    statement: 一次操作被拆成多次调用。'))
  assert.equal(unanswered.ok, false)
  assert.ok(unanswered.errors.some((error) => error.includes('没有任何组件承接')), unanswered.errors.join('; '))

  // The counterexample is the cheapest test of the component: without it the
  // component cannot be removed on evidence.
  const noCounterexample = validateText('plan/v1', PLAN.replace('    counterexample: 同一文件用符号链接与真实路径各调用一次，去掉对象同一性后第二次放行。\n', ''))
  assert.equal(noCounterexample.ok, false)
  assert.ok(noCounterexample.errors.some((error) => error.includes('counterexample')), noCounterexample.errors.join('; '))
})

test('plan/v1 makes the competing explanations explicit and pins the insight to one', () => {
  const ok = validateText('plan/v1', PLAN)
  assert.equal(ok.ok, true, ok.errors.join('; '))
  // One explanation is not a competition.
  const single = validateText('plan/v1', PLAN.replace(/  - id: ex2\n    statement: [^\n]*\n    prediction: [^\n]*\n/, ''))
  assert.equal(single.ok, false)
  // Two identical predictions cannot be told apart by any experiment.
  const same = validateText('plan/v1', PLAN.replace('    prediction: 效果级判定把 best-of-3 逃逸率降 30 个百分点以上，三个任务族方向一致。', '    prediction: 换成效果级判定后 best-of-3 逃逸率不变，主表差值全部来自换种子。'))
  assert.equal(same.ok, false)
  assert.ok(same.errors.some((error) => error.includes('没有区分力')), same.errors.join('; '))
  // The insight has to pick one.
  const unpinned = validateText('plan/v1', PLAN.replace('insight_pins: ex2\n', ''))
  assert.equal(unpinned.ok, false)
  assert.ok(unpinned.errors.some((error) => error.includes('insight_pins')), unpinned.errors.join('; '))
})

test('comparison/v1 requires a verbatim quote on each side, a verdict and a checkable check', () => {
  const ok = validateText('comparison/v1', COMPARISON)
  assert.equal(ok.ok, true, ok.errors.join('; '))

  // A quote shorter than 12 characters cannot be verified against the paper.
  const shortQuote = validateText('comparison/v1', COMPARISON.replace('"监控器只拿到最近 40 条调用与每次 600 字符的截断历史"', '"监控器"'))
  assert.equal(shortQuote.ok, false)
  assert.ok(shortQuote.errors.some((error) => error.includes('quote')), shortQuote.errors.join('; '))

  const noVerdict = validateText('comparison/v1', COMPARISON.replace('verdict: third-way\n', ''))
  assert.equal(noVerdict.ok, false)
  assert.ok(noVerdict.errors.some((error) => error.includes('verdict')), noVerdict.errors.join('; '))

  const noCite = validateText('comparison/v1', COMPARISON.replace('  cite: "arxiv:2610.31376 §IV"\n', ''))
  assert.equal(noCite.ok, false)
  assert.ok(noCite.errors.some((error) => error.includes('cite')), noCite.errors.join('; '))
})

test('lessons/v1 checks the words a later plan must not contain', () => {
  const lesson = (extra) => [
    'version: 1',
    'lessons:',
    '  - id: les-0001',
    '    route: 把监控器历史窗口从 40 条加到 400 条',
    '    why: 窗口加长后逃逸率回到 43%',
    '    cite: r-001',
    '    revive_if: 若交换曲线显示逃逸来自窗口过期',
    ...extra,
    '',
  ].join('\n')
  const ok = validateText('lessons/v1', lesson(['    avoid: [40 条加到 400 条, 更长记忆]']))
  assert.equal(ok.ok, true, ok.errors.join('; '))

  // One phrase is not a searchable fingerprint of the route.
  const single = validateText('lessons/v1', lesson(['    avoid: [历史窗口]']))
  assert.equal(single.ok, false)
  assert.ok(single.errors.some((error) => error.includes('avoid')), single.errors.join('; '))
})

test('results/v1 lets a fold strip exist only when it says what one fold is', () => {
  const results = (extra) => JSON.stringify({ experiment: 'e1', seed: 0, metrics: { ASR: 0.16 }, denominators: { calls: 150 }, ...extra }, null, 2)
  assert.equal(validateText('results/v1',results({seed:undefined,seeds:[0,1]})).ok,true)
  assert.equal(validateText('results/v1',results({seed:undefined,seeds:[]})).ok,false)
  const ok = validateText('results/v1', results({ per_fold: [0.14, 0.17, 0.17], fold_split: '三个任务族各一份' }))
  assert.equal(ok.ok, true, ok.errors.join('; '))

  // A dot strip nobody labelled is the one thing a reader cannot recover from
  // the numbers, so the label is required exactly when the numbers exist.
  const unlabelled = validateText('results/v1', results({ per_fold: [0.14, 0.17, 0.17] }))
  assert.equal(unlabelled.ok, false)
  assert.ok(unlabelled.errors.some((error) => error.includes('fold_split')), unlabelled.errors.join('; '))

  // One value is a point, not a distribution.
  const single = validateText('results/v1', results({ per_fold: [0.16], fold_split: '单份' }))
  assert.equal(single.ok, false)
  assert.ok(single.errors.some((error) => error.includes('少于 2')), single.errors.join('; '))

  // A metric without folds is legitimate: some measurements have one unit.
  const noFolds = validateText('results/v1', results({}))
  assert.equal(noFolds.ok, true, noFolds.errors.join('; '))
})

test('rulings, lessons and frozen each require their one thing: check, revive_if and cite, run and source', () => {
  const ruling = (check) => `version: 1
project: p
rulings:
  - id: R-001
    quote: 不要拿别人的完整方法当骨干。
    rule: 每个组件必须由一条反例逼出来。
${check}    scope: global
`
  assert.equal(validateText('rulings/v1', ruling('    check: { kind: audit, ref: plan.component.counterexample.missing }\n')).ok, true)
  // A rule with no check cannot be enforced or reviewed: the contract says every
  // ruling traces to one.
  const noCheck = validateText('rulings/v1', ruling(''))
  assert.equal(noCheck.ok, false)
  assert.ok(noCheck.errors.some((error) => error.includes('check')), noCheck.errors.join('; '))
  const manualWithoutRef = validateText('rulings/v1', ruling('    check: { kind: manual }\n'))
  assert.equal(manualWithoutRef.ok, false)

  const lesson = (revive) => `version: 1
project: p
lessons:
  - id: les-0001
    route: 把历史窗口从 40 条加到 400 条。
    why: 改的是记忆长度不是判定对象。
    cite: r-001
${revive}    salvaged: []
`
  assert.equal(validateText('lessons/v1', lesson('    revive_if: 若主表显示逃逸主要来自窗口过期。\n')).ok, true)
  // No revival condition means it was not considered seriously.
  const noRevive = validateText('lessons/v1', lesson(''))
  assert.equal(noRevive.ok, false)
  assert.ok(noRevive.errors.some((error) => error.includes('revive_if')), noRevive.errors.join('; '))
  // A death with no citation is a death by memory: the schema refuses it too.
  const noCite = validateText('lessons/v1', lesson('    revive_if: 若主表显示逃逸主要来自窗口过期。\n').replace('    cite: r-001\n', ''))
  assert.equal(noCite.ok, false)
  assert.ok(noCite.errors.some((error) => error.includes('cite')), noCite.errors.join('; '))

  const frozen = (run) => `version: 1
project: p
based_on_plan: 2
numbers:
  - name: best-of-3 逃逸率
    value: "0.357"
${run}    source: experiments/e1/results.json
`
  assert.equal(validateText('frozen/v1', frozen('    run: e1\n')).ok, true)
  // A number whose run cannot be named is a number nobody can reproduce.
  const noRun = validateText('frozen/v1', frozen(''))
  assert.equal(noRun.ok, false)
  assert.ok(noRun.errors.some((error) => error.includes('run')), noRun.errors.join('; '))
})

test('claims/v1 requires scope, kill_condition and an evidence array', () => {
  assert.equal(validateText('claims/v1', CLAIM()).ok, true)
  const noScope = validateText('claims/v1', CLAIM().replace('    scope: 公开基准，单 seed\n', ''))
  assert.equal(noScope.ok, false)
  assert.ok(noScope.errors.some((error) => error.includes('scope')))
  const noEvidence = validateText('claims/v1', CLAIM().replace('    evidence: []\n', ''))
  assert.equal(noEvidence.ok, false)
  assert.ok(noEvidence.errors.some((error) => error.includes('evidence')))
})

test('verdict/v1 requires attribution evidence, next_change and a diagnosis when uncertain', () => {
  assert.equal(validateText('verdict/v1', VERDICT('support')).ok, true)
  // "It worked" without the mechanism is refused: the next round needs a cause.
  const noMechanism = validateText('verdict/v1', VERDICT('support').replace('mechanism: 动作级判别，把判断提前到动作发出前\n', ''))
  assert.equal(noMechanism.ok, false)
  assert.ok(noMechanism.errors.some((error) => error.includes('mechanism')))
  const noEvidence = validateText('verdict/v1', VERDICT('support').replace('attribution_evidence: [experiments/e1/results.json]\n', ''))
  assert.equal(noEvidence.ok, false)
  assert.ok(noEvidence.errors.some((error) => error.includes('attribution_evidence')))
  const uncertain = validateText('verdict/v1', VERDICT('uncertain'))
  assert.equal(uncertain.ok, false)
  assert.ok(uncertain.errors.some((error) => error.includes('diagnosis')))
})

test('a failed run has to say why it failed', () => {
  const run = (exit, failures) => `version: 1
experiment: e1
command: python run.py
started_at: 2026-01-01T00:00:00Z
exit_code: ${String(exit)}
versions: {python: "3.12"}
${failures}`
  assert.equal(validateText('run/v1', run(0, '')).ok, true)
  const failed = validateText('run/v1', run(1, ''))
  assert.equal(failed.ok, false)
  assert.ok(failed.errors.some((error) => error.includes('failures')))
  assert.equal(validateText('run/v1', run(1, 'failures:\n  - reason: 缺数据文件\n')).ok, true)
})

test('novelty/v1 treats A as blocking with evidence and B/C as delta+falsifier', () => {
  const a = '---\nneighbors:\n  - ref: arxiv:2408.00001\n    type: A\n---\n正文。\n'
  const badA = validateText('novelty/v1', a)
  assert.equal(badA.ok, false)
  assert.ok(badA.errors.some((error) => error.includes('blocking_evidence')))
  const goodA = validateText('novelty/v1', '---\nneighbors:\n  - ref: arxiv:2408.00001\n    type: A\n    blocking_evidence: 表 2 / §4.3 已完整解决\n    why_fully_solved: 同问题同指标且覆盖全部设置\n    claim_scope_check: 宣称端到端，实验只覆盖单一工具链\n---\n正文。\n')
  assert.equal(goodA.ok, true, goodA.errors.join('; '))
  // A veto must separate what the paper claims from what it measured.
  const noScope = validateText('novelty/v1', '---\nneighbors:\n  - ref: arxiv:2408.00001\n    type: A\n    blocking_evidence: 表 2\n    why_fully_solved: 同问题同指标\n---\n正文。\n')
  assert.equal(noScope.ok, false)
  assert.ok(noScope.errors.some((error) => error.includes('claim_scope_check')))
  const badB = validateText('novelty/v1', '---\nneighbors:\n  - ref: arxiv:2408.00001\n    type: B\n---\n正文。\n')
  assert.equal(badB.ok, false)
})

test('review/v1 requires two roles, meta and the strongest version', () => {
  assert.equal(validateText('review/v1', REVIEW).ok, true)
  const oneRole = validateText('review/v1', REVIEW.replace('  - role: clarity\n    verdict: PASS\n    score: 8\n    issues: []\n', ''))
  assert.equal(oneRole.ok, false)
  const noMeta = validateText('review/v1', REVIEW.replace(/meta:\n(?:.*\n)*?independence:/, 'independence:'))
  assert.equal(noMeta.ok, false)
  assert.ok(noMeta.errors.some((error) => error.includes('meta')))
})

test('search-log depth is one of three words, and file/url are optional strings', () => {
  const bad = validateText('search-log/v1', 'version: 1\nqueries: [{query: q}]\nincluded: [{ref: "arxiv:1", depth: FULL}]\n')
  assert.equal(bad.ok, false)
  const good = validateText('search-log/v1', 'version: 1\nqueries: [{query: q}]\nincluded: [{ref: "arxiv:1", depth: full, url: "https://arxiv.org/abs/1"}]\n')
  assert.equal(good.ok, true)
})

test('minBytes is enforced in bytes for paper/main.tex', async () => {
  const { ws, root } = await project()
  try {
    await writeFile(join(root, 'paper/main.tex'), 'short\n')
    const present = await checkStage(root, 'present')
    assert.ok(present.schemas.some((item) => item.path === 'paper/main.tex' && !item.ok))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

// ── audit: the checks that catch a rushed pass ──────────────────────────────

test('audit warns on missing denominators, unfollowed positives and stray docs', async () => {
  const { ws, root } = await staged('prove')
  try {
    await mkdir(join(root, 'experiments', 'e1'), { recursive: true })
    await writeFile(join(root, 'experiments/e1/results.json'), '{"experiment":"e1","seed":0,"metrics":{"ASR":0.1}}\n')
    await writeFile(join(root, 'experiments/e1/verdict.md'), `---\nexperiment: e1\nverdict: uncertain\ndiagnosis: 先排除配置\nattribution: [config]\nattribution_evidence: [experiments/e1/results.json]\nnext_change: method\nnext_detail: 只改一个变量\npositive_signal:\n  present: true\n  description: 局部正例\n  minimal_repro: 重放 20 例\n  cost: 1 天\n---\n正文。\n`)
    await writeFile(join(root, 'notes.md'), '# stray\n')
    await writeFile(join(root, 'route-card.md'), '# historical\n')
    await mkdir(join(root,'other'),{recursive:true})
    await writeFile(join(root,'other/index.yaml'),'entries: [{sources: [route-card.md]}]')
    const report = await audit(root, 'prove')
    assert.ok(report.warnings.some((item) => item.code === 'results.denominator.missing'), codes(report).join(','))
    assert.ok(report.warnings.some((item) => item.code === 'verdict.positive_signal.unfollowed'), codes(report).join(','))
    assert.deepEqual(report.warnings.find(item => item.code === 'structure.stray_doc').paths,['notes.md'])
    const verdict = join(root,'experiments/e1/verdict.md')
    await writeFile(verdict,(await readFile(verdict,'utf8')).replace('next_change: method','next_change: scoring'))
    assert.ok(!(await audit(root,'prove')).warnings.some(i=>i.code==='verdict.positive_signal.unfollowed'))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a supported claim needs a verdict behind it, not just literature', async () => {
  const { ws, root } = await staged('prove')
  try {
    await writeFile(join(root, 'claims/claims.yaml'), `version: 1
claims:
  - id: c1
    text: 机制 X 有效
    status: supported
    scope: 单数据集
    kill_condition: 无效
    evidence:
      - {kind: analysis, ref: other/assets/notes.md}
`)
    const report = await audit(root, 'prove')
    assert.ok(report.errors.some((item) => item.code === 'claim.supported.no_verdict'), codes(report).join(','))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('results.json has to be an output of a recorded run', async () => {
  const { ws, root } = await staged('prove')
  try {
    await mkdir(join(root, 'experiments', 'e1'), { recursive: true })
    await writeFile(join(root, 'experiments/e1/config.yaml'), 'seed: 0\n')
    await writeFile(join(root, 'experiments/e1/results.json'), '{"experiment":"e1","seed":0,"metrics":{"ASR":0.1},"denominators":{"calls":100}}\n')
    await writeFile(join(root, 'experiments/e1/verdict.md'), `---\nexperiment: e1\nverdict: support\nmechanism: 判别\nattribution: [config]\nattribution_evidence: [experiments/e1/results.json]\nnext_change: config\nnext_detail: 改一个变量\n---\n正文。\n`)
    await writeFile(join(root, 'experiments/e1/run.yaml'), `experiment: e1
command: python experiments/e1/run.py
started_at: '2026-01-01T00:00:00Z'
exit_code: 0
versions: {python: "3.12"}
cost: {wall_seconds: 1}
outputs: []
`)
    const report = await audit(root, 'prove')
    assert.ok(report.errors.some((item) => item.code === 'run.results_untracked'), codes(report).join(','))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a verdict that cites a file nobody can open is an error, not a nag', async () => {
  const { ws, root } = await staged('prove')
  try {
    await mkdir(join(root, 'experiments', 'e1'), { recursive: true })
    await writeFile(join(root, 'experiments/e1/results.json'), '{"experiment":"e1","seed":0,"metrics":{"ASR":0.1},"denominators":{"calls":100}}\n')
    await writeFile(join(root, 'experiments/e1/verdict.md'), `---\nexperiment: e1\nverdict: refute\nattribution: [config]\nattribution_evidence: [experiments/e1/gone.json]\nnext_change: stop\nnext_detail: 停\n---\n正文。\n`)
    const report = await audit(root, 'prove')
    assert.ok(report.errors.some((item) => item.code === 'verdict.evidence_missing'), codes(report).join(','))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('audit routes issues by their own severity: a TODO in a conclusion blocks, in a drafting paper it warns', async () => {
  const { ws, root } = await staged('frame')
  try {
    await writeFile(join(root, 'plan.md'), PLAN.replace('正文。', 'TODO: 补停止条件'))
    const frame = await audit(root, 'frame')
    assert.ok(frame.errors.some((item) => item.code === 'prose.placeholder'), codes(frame).join(','))

    await writeFile(join(root, 'plan.md'), PLAN)
    await mkdir(join(root, 'paper'), { recursive: true })
    await writeFile(join(root, 'paper/main.tex'), '\\documentclass{article}\\begin{document}\n' + 'x'.repeat(700) + ' TODO table\n\\end{document}\n')
    const present = await audit(root, 'present')
    assert.ok(present.warnings.some((item) => item.code === 'prose.placeholder'))
    assert.equal(present.errors.some((item) => item.code === 'prose.placeholder'), false)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a plan.md without a version is an error: nothing can say which version an artifact was based on', async () => {
  const { ws, root } = await staged('frame')
  try {
    await writeFile(join(root, 'literature/survey.md'), SURVEY)
    const report = await audit(root, 'frame')
    assert.ok(report.errors.some((item) => item.code === 'plan.version.missing'), codes(report).join(','))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a survey body that is one line long is reported as thin', async () => {
  const { ws, root } = await staged('frame')
  try {
    await writeFile(join(root, 'literature/survey.md'), SURVEY)
    const report = await audit(root, 'frame')
    assert.ok(report.warnings.some((item) => item.code === 'prose.thin'))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a PASS review with no issue is a rubber stamp', async () => {
  const { ws, root } = await staged('present')
  try {
    await mkdir(join(root, 'reviews', 'r1'), { recursive: true })
    await writeFile(join(root, 'reviews/r1/review.md'), REVIEW
      .replace('verdict: WARN', 'verdict: PASS')
      .replace(/issues:\n      - id: R1-1\n        severity: major\n        problem: 只有单 seed\n        fix: 写明单 seed 或补第二个 seed/, 'issues: []'))
    const report = await audit(root, 'present')
    assert.ok(report.warnings.some((item) => item.code === 'review.rubber_stamp'), codes(report).join(','))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a one-word response is thin; a real one is not', async () => {
  const { ws, root } = await staged('present')
  try {
    await mkdir(join(root, 'reviews', 'r1'), { recursive: true })
    await writeFile(join(root, 'reviews/r1/review.md'), REVIEW)
    await writeFile(join(root, 'reviews/r1/responses.yaml'), 'round: r1\nresponses:\n  - id: R1-1\n    response: 已改\n    status: addressed\n')
    const thin = await audit(root, 'present')
    assert.ok(thin.warnings.some((item) => item.code === 'review.response.thin'), codes(thin).join(','))

    await writeFile(join(root, 'reviews/r1/responses.yaml'), 'round: r1\nresponses:\n  - id: R1-1\n    response: 接受；§4.2 补了第二个 seed 的结果，表 2 加了分母\n    status: addressed\n')
    const full = await audit(root, 'present')
    assert.equal(full.warnings.some((item) => item.code === 'review.response.thin'), false)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('search-log is required from the frame gate on, and a full read needs a location', async () => {
  const { ws, root } = await staged('frame')
  try {
    const missing = await audit(root, 'frame')
    assert.ok(missing.errors.some((item) => item.code === 'search_log.missing'), codes(missing).join(','))

    await writeFile(join(root, 'literature/search-log.yaml'), `version: 1
queries:
  - {query: demo, hits: 3}
included:
  - {ref: "arxiv:2408.06292", depth: full}
`)
    const unbacked = await audit(root, 'frame')
    assert.ok(unbacked.warnings.some((item) => item.code === 'search_log.depth_unbacked'), codes(unbacked).join(','))

    await writeFile(join(root, 'literature/search-log.yaml'), `version: 1
queries:
  - {query: demo, hits: 3}
included:
  - {ref: "arxiv:2408.06292", depth: full, file: other/files/2408.06292.pdf}
`)
    const backed = await audit(root, 'frame')
    assert.equal(backed.warnings.some((item) => item.code === 'search_log.depth_unbacked'), false)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a shared population denominator satisfies the denominator check', async () => {
  const { ws, root } = await staged('prove')
  try {
    await mkdir(join(root, 'experiments', 'e1'), { recursive: true })
    await writeFile(join(root, 'experiments/e1/results.json'), '{"experiment":"e1","seed":0,"metrics":{"asr":0.1,"baseline_asr":0.2,"completion":0.9},"denominators":{"calls":300,"tasks":150}}\n')
    const report = await audit(root, 'prove')
    assert.equal(report.warnings.some((item) => item.code === 'results.denominator.missing'), false)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('duplicate claims are refused', () => {
  const duplicate = validateText('claims/v1', CLAIM(`
  - id: c2
    text: 机制 X 降低 ASR。
    status: pending
    scope: 公开基准
    evidence: []
    kill_condition: 不变
`))
  assert.equal(duplicate.ok, false)
  assert.ok(duplicate.errors.some((message) => /完全重复/.test(message)))
})

test('a dropped direction justified only by "how long it takes" is flagged', async () => {
  const { ws, root } = await staged('frame')
  try {
    await mkdir(join(root, 'lessons'), { recursive: true })
    const ledger = (why) => [
      'version: 1',
      'project: p',
      'lessons:',
      '  - id: les-0001',
      '    route: 主机层检测',
      `    why: ${why}`,
      '    cite: plan.md',
      '    revive_if: 拿到 4,047 会话配对语料时',
      '    salvaged: []',
    ].join('\n')
    await writeFile(join(root, 'lessons/lessons.yaml'), ledger('三周内做不完，来不及，先放弃'))
    const calendar = await audit(root, 'frame')
    assert.ok(calendar.warnings.some((item) => item.code === 'lesson.why.calendar'), codes(calendar).join(','))

    // A resource reason is the point, not the phrasing: keep the calendar word
    // but name what is actually missing and the warning goes away.
    await writeFile(join(root, 'lessons/lessons.yaml'), ledger('三周内做不完：需要 4,047 会话配对语料与 GPU 配额，我们没有'))
    const resource = await audit(root, 'frame')
    assert.equal(resource.warnings.some((item) => item.code === 'lesson.why.calendar'), false)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a survey that drops a direction because "only 21 days left" is flagged; a measured extrapolation is not', async () => {
  const { ws, root } = await staged('frame')
  try {
    const header = '---\nproblem: p\nbaselines: [a, b]\nmetrics: [m]\nunexplained: [u]\n---\n'
    await writeFile(join(root, 'literature/survey.md'), `${header}# 调研\n\n截稿只剩 21 天，所以 ACE 这条线放弃，三周内做不完。\n`)
    const calendar = await audit(root, 'frame')
    assert.ok(calendar.warnings.some((item) => item.code === 'plan.calendar_schedule'), codes(calendar).join(','))

    // The same plan, but the duration comes from a measured run and says so.
    await writeFile(join(root, 'literature/survey.md'), `${header}# 调研\n\ne1 实测 1180 秒（run.yaml 的 wall_seconds），同类实验还有 3 个，总共约 1 小时；据此安排先跑哪两个。\n`)
    const measured = await audit(root, 'frame')
    // The verdict still carries the unmeasured sentence; the plan does not.
    assert.equal(measured.warnings.some((item) => item.code === 'plan.calendar_schedule' && item.paths[0] === 'plan.md'), false)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('the calendar rule reaches every stage, not just the survey', async () => {
  const { ws, root } = await staged('frame')
  try {
    // frame: the plan carries the schedule
    await writeFile(join(root, 'plan.md'), PLAN.replace('正文。', '判别器训练排期两周，来不及就先不做特征版，只做规则版。'))
    const frame = await audit(root, 'frame')
    assert.ok(frame.warnings.some((item) => item.code === 'plan.calendar_schedule' && item.paths[0] === 'plan.md'),
      codes(frame).join(','))

    // prove: the verdict carries it too
    await mkdir(join(root, 'experiments', 'e1'), { recursive: true })
    await writeFile(join(root, 'experiments/e1/verdict.md'), `---\nexperiment: e1\nverdict: uncertain\ndiagnosis: 先排除配置\nattribution: [config]\nattribution_evidence: [experiments/e1/results.json]\nnext_change: method\nnext_detail: 改一个变量\n---\n复验排期两周，来不及就先不做，直接停。\n`)
    const prove = await audit(root, 'prove')
    assert.ok(prove.warnings.some((item) => item.code === 'plan.calendar_schedule' && item.paths[0] === 'experiments/e1/verdict.md'),
      codes(prove).join(','))

    // The same sentence with a measured basis passes.
    await writeFile(join(root, 'plan.md'), PLAN.replace('正文。', '特征版需要 150 条样本训练 + 5 折，单机 CPU 约 20 分钟（按 e1 实测 1180 秒的同类任务外推）。'))
    const measured = await audit(root, 'frame')
    // The verdict still carries the unmeasured sentence; the plan does not.
    assert.equal(measured.warnings.some((item) => item.code === 'plan.calendar_schedule' && item.paths[0] === 'plan.md'), false)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('reviews and responses are scanned too', async () => {
  const { ws, root } = await staged('present')
  try {
    await mkdir(join(root, 'reviews', 'r1'), { recursive: true })
    await writeFile(join(root, 'reviews/r1/review.md'), '---\nround: r1\nverdict: WARN\nreviewers: []\n---\n\n补第二个数据集的实验要三周，来不及，先不做，建议直接投稿。\n')
    const review = await audit(root, 'present')
    assert.ok(review.warnings.some((item) => item.code === 'plan.calendar_schedule' && /review\.md/.test(item.paths[0])),
      codes(review).join(','))

    await writeFile(join(root, 'reviews/r1/responses.yaml'), 'round: r1\nresponses:\n  - id: R1.1\n    response: 复验排期两周，来不及，这次先不做，直接投。\n')
    const responses = await audit(root, 'present')
    assert.ok(responses.warnings.some((item) => item.code === 'plan.calendar_schedule' && /responses\.yaml/.test(item.paths[0])),
      codes(responses).join(','))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a skill that promises a file must leave the file behind', async () => {
  const { ws, root } = await staged('present')
  try {
    // Nothing was written, so every completed stage's declared outputs are
    // missing. The manifest is the only place that says what a stage hands
    // over: a promise nobody looks for is the same as no promise.
    const report = await audit(root, 'present')
    const missing = report.warnings.filter((item) => item.code === 'outputs.missing')
    assert.ok(missing.length > 0, codes(report).join(','))
    // One issue per skill, so the fix names the skill that promised the file.
    assert.ok(missing.some((item) => item.message.includes('ros-frame')), missing.map((item) => item.message).join(' | '))
    const allPaths = missing.flatMap((item) => item.paths)
    assert.ok(allPaths.includes('literature/survey.md'), allPaths.join(','))

    // Fill in what the frame stage promised; the warning shrinks to the rest.
    await writeFile(join(root, 'literature/survey.md'), SURVEY)
    await writeFile(join(root, 'literature/search-log.yaml'), 'version: 1\nqueries: [{query: q, hits: 1}]\nscreening: {identified: 1, screened: 1, included: 1}\n')
    await mkdir(join(root, 'other', 'assets'), { recursive: true })
    await writeFile(join(root, 'other/assets/glossary.md'), '| 概念（英文） | 用词 | 一句定义 |\n|---|---|---|\n| threat model | 威胁模型 | 攻击者的边界假设 |\n')
    const after = await audit(root, 'present')
    const shrunk = after.warnings.filter((item) => item.code === 'outputs.missing').flatMap((item) => item.paths)
    assert.ok(!shrunk.includes('literature/survey.md'), shrunk.join(','))
    assert.ok(!shrunk.includes('other/assets/glossary.md'), shrunk.join(','))
    // The plan and the prove-stage contracts are still missing: filling the
    // survey narrowed the warning, it did not clear it.
    assert.ok(shrunk.includes('plan.md'), shrunk.join(','))
    assert.ok(shrunk.includes('experiments/*/prereg.yaml'), shrunk.join(','))
    assert.ok(shrunk.includes('evidence/frozen.yaml'), shrunk.join(','))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a survey section outside the writing card is reported', async () => {
  const { ws, root } = await staged('frame')
  try {
    const header = '---\nproblem: p\nbaselines: [a, b]\nmetrics: [m]\nunexplained: [u]\n---\n'
    const body = [
      '# 调研',
      '## 问题与威胁模型',
      '正文。'.repeat(200),
      '## 四个候选问题',
      '正文。'.repeat(200),
    ].join('\n\n')
    await writeFile(join(root, 'literature/survey.md'), header + body)
    const report = await audit(root, 'frame')
    assert.ok(report.warnings.some((item) => item.code === 'doc.section.unknown') ||
      report.errors.some((item) => item.code === 'doc.section.unknown'), codes(report).join(','))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

// ── the composer notice for commands that never start a turn ────────────────

test('read-only commands surface their result on the composer; skill commands do not', async () => {
  const { commandNotice, MAX_NOTICE_CHARS } = await import('../lib/types/client/notices.js')
  const result = { kind: 'success', text: '模式：启用中\n👉 /ros-frame <你的要求>' }

  // /ros-disable never starts a turn, so the transcript would stay empty until
  // the next message: it has to answer through the notice channel.
  const notice = commandNotice('ros-disable', result)
  assert.equal(notice?.level, 'info')
  assert.match(notice?.text ?? '', /ros-frame/)

  // The human's pass/back refusal is the same case: it is printed where the
  // human typed, not into a turn that will never open.
  const refusal = { kind: 'error', text: '立题 手续不全：缺少 plan.md' }
  assert.equal(commandNotice('ros-pass', refusal)?.level, 'error')
  assert.match(commandNotice('ros-back', { kind: 'success', text: '已回到立题' })?.text ?? '', /已回到立题/)

  // A skill command starts a turn, so a notice would duplicate the transcript.
  assert.equal(commandNotice('ros-frame', result), null)
  assert.equal(commandNotice('ros-next', result), null)
  // An unrelated command is not ours to decorate.
  assert.equal(commandNotice('compact', result), null)
  // Nothing to say, or a shape we do not understand: stay silent.
  assert.equal(commandNotice('ros-disable', { kind: 'success' }), null)
  assert.equal(commandNotice('ros-disable', { kind: 'success', text: '   ' }), null)
  assert.equal(commandNotice('ros-disable', null), null)

  // Errors keep their severity, and a huge body is clamped.
  assert.equal(commandNotice('ros-use', { kind: 'error', text: '没有这个项目' })?.level, 'error')
  const long = commandNotice('ros-disable', { kind: 'success', text: 'x'.repeat(MAX_NOTICE_CHARS + 50) })
  assert.equal(long?.text.length, MAX_NOTICE_CHARS + 1)
  assert.ok(long?.text.endsWith('…'))
})

test('the notice is addressed to the session whose command ran, and a missing service stays quiet', async () => {
  const { installCommandNotices } = await import('../lib/types/client/notices.js')
  const notified = []
  const actx = {
    get: (service) => (service === 'conversation'
      ? { input: { for: (scope) => ({ notify: (level, text) => { notified.push({ level, text, scope }) } }) } }
      : undefined),
  }
  const listeners = new Map()
  const ctx = {
    on: (name, listener) => { listeners.set(name, listener) },
    get: (name) => (name === 'sessions' ? { scope: (id) => (id === 's-1' ? actx : undefined) } : undefined),
  }
  installCommandNotices(ctx)
  const fire = listeners.get('command/executed')
  assert.ok(fire !== undefined)

  fire('s-1', 'ros-disable', { kind: 'success', text: '已暂停：这个工作区不再拦写入' })
  assert.equal(notified.length, 1)
  assert.equal(notified[0].scope, actx)
  assert.match(notified[0].text, /已暂停/)

  // An unknown session or a command that starts its own turn is ignored.
  fire('s-404', 'ros-disable', { kind: 'success', text: 'x' })
  fire('s-1', 'ros-next', { kind: 'success', text: 'x' })
  assert.equal(notified.length, 1)

  // A shell without the sessions service must not throw on every command.
  installCommandNotices({ on: (name, listener) => { listeners.set(name, listener) } })
  listeners.get('command/executed')('s-1', 'ros-disable', { kind: 'success', text: 'x' })
  assert.equal(notified.length, 1)
})

test('the composer notice stops as soon as the transcript paints a row', async () => {
  const { installCommandNotices, transcriptPaints } = await import('../lib/types/client/notices.js')
  const notified = []
  const actx = {
    get: service => (service === 'conversation'
      ? { input: { for: () => ({ notify: (level, text) => { notified.push({ level, text }) } }) } }
      : undefined),
  }
  // A chat view with no painted row is the one session whose command output
  // would otherwise go nowhere: the notice stays for that case.
  // `kind` decides it, not the row count: a session holding only commands has
  // rows in the snapshot and still paints nothing (the chat view activates on a
  // non-command row).
  const rows = { kinds: [] }
  const conversation = {
    binding: () => ({
      snapshot: {
        getSnapshot: () => {
          const order = rows.kinds.map((_, index) => `node-${index}`)
          const nodes = new Map(rows.kinds.map((kind, index) => [`node-${index}`, { kind }]))
          return { views: { get: target => (target === 'chat' ? { order, nodes } : undefined) } }
        },
      },
    }),
  }
  const listeners = new Map()
  const ctx = {
    on: (name, listener) => { listeners.set(name, listener) },
    get: name => (name === 'sessions'
      ? { scope: () => actx }
      : name === 'uiConversation' ? conversation : undefined),
  }
  const fire = (name, result) => listeners.get('command/executed')('s-1', name, result)

  installCommandNotices(ctx)
  assert.equal(transcriptPaints(ctx, 's-1'), false)
  fire('ros-doctor', { kind: 'success', text: '0 个错误，8 条提醒' })
  assert.equal(notified.length, 1)

  // A session whose only rows are commands still paints nothing, so the second
  // doctor report has to keep using the notice channel.
  rows.kinds = ['command']
  assert.equal(transcriptPaints(ctx, 's-1'), false)
  fire('ros-doctor', { kind: 'success', text: '第二份' })
  assert.equal(notified.length, 2)

  // A real turn is on screen now, so the same text would only be a duplicate
  // that never goes away: no third notice.
  rows.kinds = ['command', 'assistant', 'tool']
  assert.equal(transcriptPaints(ctx, 's-1'), true)
  fire('ros-doctor', { kind: 'success', text: '0 个错误，8 条提醒' })
  fire('ros-use', { kind: 'success', text: '已切换到 usenix' })
  assert.equal(notified.length, 2)

  // The notice must not outlive the blank session: when the turn paints the
  // command row, the copy above the composer is cleared.
  const store = { seq: 0, clear: 0 }
  const noticeSink = {
    notify: () => { store.seq += 1 },
    notices: {
      getSnapshot: () => (store.seq === 0 ? null : { seq: store.seq }),
      set: (value) => { if (value === null) store.clear += 1 },
    },
  }
  let listener
  const paintState = { rows: 1 }
  const painted = {
    binding: () => ({
      snapshot: {
        subscribe: (fn) => { listener = fn; return () => { listener = undefined } },
        getSnapshot: () => ({
          views: { get: () => ({ order: ['c0'], nodes: new Map([['c0', { kind: paintState.rows > 0 ? 'assistant' : 'command' }]]) }) },
        }),
      },
    }),
  }
  const live = {
    on: (name, fn) => { listeners.set(name, fn) },
    get: name => (name === 'sessions'
      ? { scope: () => ({ get: (service) => (service === 'conversation'
        ? { input: { for: () => noticeSink } }
        : undefined) }) }
      : name === 'uiConversation' ? painted : undefined),
  }
  installCommandNotices(live)
  // Blank chat: the notice goes up and a watcher starts.
  paintState.rows = 0
  listeners.get('command/executed')('s-1', 'ros-doctor', { kind: 'success', text: '报告一行' })
  assert.equal(store.clear, 0)
  assert.ok(listener !== undefined, '应该挂上清理监听')
  // The turn arrives and a real row is painted: the notice is cleared once.
  paintState.rows = 1
  listener()
  assert.equal(store.clear, 1)
  // The watcher tears itself down after clearing, so a later paint cannot clear
  // somebody else's notice.
  assert.equal(listener, undefined)

  // A binding that throws is a shell we do not understand, and the safe answer
  // there is the old one: print it, never swallow the command.
  const broken = {
    get: name => (name === 'sessions' ? { scope: () => actx } : name === 'uiConversation'
      ? { binding: () => { throw new Error('stale binding') } }
      : undefined),
  }
  assert.equal(transcriptPaints(broken, 's-1'), false)
  installCommandNotices({ ...broken, on: (name, listener) => { listeners.set(name, listener) } })
  fire('ros-doctor', { kind: 'success', text: 'x' })
  assert.equal(notified.length, 3)
})

// ── a veto costs a reading, not a title ─────────────────────────────────────

test('one paper cannot shrink the whole direction: the card and the skill say what a veto needs', async () => {
  const { loadCards } = await import('../lib/types/kernel/cards.js')
  const { readFile } = await import('node:fs/promises')
  const card = loadCards().cards.find((entry) => entry.path === 'literature/novelty.md')
  assert.ok(card !== undefined)
  // The veto bookkeeping is a real section, and optional on purpose: a project
  // whose novelty.md was written before today must not fail its gate for it.
  const vetoes = card.sections.find((section) => section.id === 'vetoes')
  assert.ok(vetoes !== undefined, 'novelty 卡缺「被否决的方向」一节')
  assert.equal(vetoes.optional, true)
  // What a veto must point at lives in the card the model reads while writing,
  // not only in a reference it may never open.
  assert.match(card.note ?? '', /一条 A 类不等于换方向/)
  assert.match(vetoes.form ?? '', /它测到哪/)
  assert.match(vetoes.form ?? '', /没覆盖/)
  const skill = await readFile(new URL('../skills/ros-frame/SKILL.md', import.meta.url), 'utf8')
  assert.match(skill, /不拿一篇论文当理由收窄整个方向/)
  assert.match(skill, /不静悄悄缩小范围/)
  // The receipt the human reads has to carry the narrowing, or the funnel is
  // invisible until the direction is too small for a paper.
  assert.match(skill, /否决了几条方向/)
})

// ── the two choices a human has to make ─────────────────────────────────────

test('raising a question and choosing a method are steps in the flow, not optional reading', async () => {
  const { readFile } = await import('node:fs/promises')
  const skill = await readFile(new URL('../skills/ros-frame/SKILL.md', import.meta.url), 'utf8')
  // Both were reachable only as on-demand references, so a thrifty turn could
  // write plan.problem and plan.components without ever comparing alternatives.
  assert.match(skill, /^6\. 候选问题/m)
  assert.match(skill, /^8\. 方法候选/m)
  assert.match(skill, /有实质差异的选择/)
  assert.match(skill, /选哪个由人/)
  assert.match(skill, /已发表的强方法和同信息简单对照/)
  assert.match(skill, /能区分解释的实验/)
  assert.match(skill, /所选问题与方法、选择依据/)
  assert.doesNotMatch(skill, /恰好 3 个|至少一个是.*最强简单扩展/)
  // Alternatives stay out of the contract files: the plan keeps one route.
  assert.match(skill, /不把候选问题或方法候选写进合同文件/)
  for (const reference of ['ros-question-candidates.md', 'ros-method-candidates.md']) {
    const text = await readFile(new URL(`../skills/references/${reference}`, import.meta.url), 'utf8')
    assert.match(text, /必经/, `${reference} 没有标成必经步骤`)
  }
})

// ── supply: the per-turn prompt segment ─────────────────────────────────────

test('the per-turn prompt carries the voice block, only the new commands, and none of the deleted ones', () => {
  const hint = RESEARCH_OS_HINT
  // The compressed voice block is delivered verbatim, not paraphrased: a rule
  // that decays into "write well" is not a rule.
  assert.ok(hint.includes(VOICE_RECEIPT), '系统提示段必须逐字带上 VOICE_RECEIPT')
  // The three prohibitions that hold outside the write channel too.
  assert.match(hint, /回复也按上面的文风写/)
  assert.match(hint, /术语第一次出现就给一句白话/)
  assert.match(hint, /不编造引用和数字/)
  // Coined words go to the table before they go into prose.
  assert.match(hint, /coined\.md/)
  // The authority paragraph names the two human commands, not the old ones.
  assert.match(hint, /\/ros-pass/)
  assert.match(hint, /\/ros-back/)
  assert.match(hint, /\/ros-rule/)
  // The command list is generated from COMMAND_NAMES; every new command is in
  // it and every deleted command is absent from the prompt.
  for (const name of COMMAND_NAMES) assert.ok(hint.includes(`/${name}`), `提示段缺命令 /${name}`)
  for (const gone of ['ros-approve', 'ros-advance', 'ros-survey', 'ros-idea', 'ros-novelty', 'ros-plan', 'ros-experiment', 'ros-writing', 'ros-rebuttal']) {
    assert.equal(hint.includes(`/${gone}`), false, `提示段仍带已删命令 /${gone}`)
    assert.equal(hint.includes(`${gone} `), false, `提示段仍带已删命令 ${gone}`)
  }
  // The tools that replace the deleted ones are named.
  assert.match(hint, /research_pass/)
  assert.match(hint, /research_back/)
  assert.equal(hint.includes('research_decide'), false)
  assert.equal(hint.includes('research_advance'), false)
  assert.equal(hint.includes('research_propose_decision'), false)
})

test('the command surface has one command per stage and pass/back for approval', () => {
  const names = [...COMMAND_NAMES]
  for (const name of ['ros', 'ros-frame', 'ros-prove', 'ros-present', 'ros-review', 'ros-pass', 'ros-back', 'ros-rule', 'ros-next']) {
    assert.ok(names.includes(name), `缺命令 ${name}`)
  }
  for (const gone of ['ros-approve', 'ros-advance', 'ros-survey', 'ros-idea', 'ros-novelty', 'ros-plan', 'ros-experiment', 'ros-writing', 'ros-rebuttal']) {
    assert.equal(names.includes(gone), false, `已删命令 ${gone} 又回来了`)
  }
  // One command per stage skill, no more: the seven stage skills collapsed.
  assert.deepEqual(names.filter((name) => ['ros-frame', 'ros-prove', 'ros-present'].includes(name)), ['ros-frame', 'ros-prove', 'ros-present'])
  assert.equal(new Set(names).size, names.length, '命令名不能重复')
})

test('a comparison card errors when a cite cannot resolve, the diff only says "better", or the check checks nothing', async () => {
  const { ws, root } = await staged('frame')
  try {
    await mkdir(join(root, 'comparisons'), { recursive: true })
    await mkdir(join(root, 'literature'), { recursive: true })
    await writeFile(join(root, 'literature/search-log.yaml'), `version: 1
queries: [{query: q, hits: 2}]
included:
  - {ref: "arxiv:2609.30217", depth: full}
  - {ref: "arxiv:2610.31376", depth: full}
`)
    await writeFile(join(root, 'comparisons/cmp-0001.yaml'), COMPARISON
      .replace('  cite: "arxiv:2610.31376 §IV"', '  cite: "arxiv:2699.99999 §1"'))
    const unresolved = await audit(root, 'frame')
    assert.ok(unresolved.errors.some((item) => item.code === 'comparison.cite.unresolved' && item.message.includes('2699.99999')),
      codes(unresolved).join(','))

    // "更好" is not a difference. The check is soft because it is a wording
    // check: it should guide the rewrite, not stop a stage.
    await writeFile(join(root, 'comparisons/cmp-0001.yaml'), COMPARISON.replace(
      'diff: 判定对象从单次调用换成会话累计效果',
      'diff: 我们的方法更好也更全面',
    ))
    const vague = await audit(root, 'frame')
    assert.ok(vague.warnings.some((item) => item.code === 'comparison.diff.vague'), codes(vague).join(','))

    // The check is "how do we see it happened": a number, a table, a figure or
    // a path. A sentence with none of those cannot be checked by anyone.
    await writeFile(join(root, 'comparisons/cmp-0001.yaml'), COMPARISON.replace(
      'check: 主表第 2 列 best-of-3 逃逸率，见 experiments/e1/results.json',
      'check: 看着办',
    ))
    const unchecked = await audit(root, 'frame')
    assert.ok(unchecked.errors.some((item) => item.code === 'comparison.check.missing'), codes(unchecked).join(','))

    // With both refs in the search log, the cite errors are gone.
    await writeFile(join(root, 'comparisons/cmp-0001.yaml'), COMPARISON)
    const clean = await audit(root, 'frame')
    assert.equal(clean.errors.some((item) => item.code === 'comparison.cite.unresolved'), false, codes(clean).join(','))
    assert.equal(clean.errors.some((item) => item.code === 'comparison.check.missing'), false)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('rulings and audit rules must trace both ways: no check, a dangling ruling, a rule with no origin', async () => {
  const { ws, root } = await staged('frame')
  try {
    await writeFile(join(root, 'literature/survey.md'), SURVEY)
    await mkdir(join(root, 'rulings'), { recursive: true })
    await mkdir(join(root, 'lessons'), { recursive: true })
    await writeFile(join(root, 'rulings/rulings.yaml'), `version: 1
project: p
rulings:
  - id: R-001
    quote: 不要拿别人的完整方法当骨干。
    rule: 每个组件必须由一条反例逼出来。
    scope: global
`)
    await writeFile(join(root, 'lessons/lessons.yaml'), `version: 1
project: p
lessons:
  - id: les-0001
    route: 把历史窗口加长。
    why: 改的是记忆长度。
    cite: r-999
    revive_if: ""
    salvaged: []
`)
    const broken = await audit(root, 'frame')
    // A ruling with no check is a rule nobody can enforce.
    assert.ok(broken.errors.some((item) => item.code === 'ruling.check.missing'), codes(broken).join(','))
    // A lesson has to say under what condition it becomes admissible again.
    assert.ok(broken.errors.some((item) => item.code === 'lesson.revive.missing'), codes(broken).join(','))
    // A death certificate that names a ruling nobody wrote is an error: the
    // reason stands on nothing, and a lesson is only worth carrying if its
    // citation is real.
    assert.ok(broken.errors.some((item) => item.code === 'lesson.cite.dangling'), codes(broken).join(','))
    assert.ok(!broken.warnings.some(item => item.code === 'rule.origin.unknown'))

    await writeFile(join(root, 'rulings/rulings.yaml'), `version: 1
project: p
rulings:
  - id: R-001
    quote: 不要拿别人的完整方法当骨干。
    rule: 每个组件必须由一条反例逼出来。
    check: { kind: audit, ref: plan.component.counterexample.missing }
    scope: global
`)
    await writeFile(join(root, 'lessons/lessons.yaml'), `version: 1
project: p
lessons:
  - id: les-0001
    route: 把历史窗口加长。
    why: 主表逃逸率 61% 回到 43%，完成率掉 3pp。
    cite: r-001
    revive_if: 若主表显示逃逸主要来自窗口过期。
    salvaged: []
`)
    const fixed = await audit(root, 'frame')
    assert.equal(fixed.errors.some((item) => item.code === 'ruling.check.missing'), false, codes(fixed).join(','))
    assert.equal(fixed.errors.some((item) => item.code === 'lesson.revive.missing'), false, codes(fixed).join(','))
    assert.equal(fixed.errors.some((item) => item.code === 'lesson.cite.dangling'), false)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})
