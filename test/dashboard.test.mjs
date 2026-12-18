import test from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { EvidenceGraph, StatusBar } from '../lib/types/client/charts.js'
import {
  artifactLabel,
  backCommand,
  claimStatusLabel,
  comparisonVerdictLabel,
  humanEvent,
  humanizeText,
  passCommand,
  laterGroups,
  lessonByLabel,
  relativeTime,
  rulingCheckLabel,
  skillLabel,
  stageLabel,
  verdictLabel,
} from '../lib/types/client/labels.js'
import {
  ComparisonCoveragePanel,
  PlanPanel,
  LessonsPanel,
  RulingsPanel,
  stageMaterials,
} from '../lib/types/client/Dashboard.js'

test('contract paths get human labels and raw paths are humanized', () => {
  assert.equal(artifactLabel('plan.md'), '方案')
  assert.equal(artifactLabel('literature/survey.md'), '调研结论')
  assert.equal(artifactLabel('experiments/e1/verdict.md'), '实验判决（e1）')
  assert.equal(artifactLabel('reviews/r1/review.md'), '评审意见（r1）')
  assert.equal(artifactLabel('experiments/*/prereg.yaml'), '预注册')
  // The three ledgers that replaced the decision card are named like files, not
  // like internals: the human reads "裁决账", not `rulings/rulings.yaml`.
  assert.equal(artifactLabel('rulings/rulings.yaml'), '裁决账')
  assert.equal(artifactLabel('lessons/lessons.yaml'), '教训账')
  assert.equal(artifactLabel('comparisons/cmp-0001.yaml'), '对照卡（cmp-0001）')
  assert.equal(artifactLabel('evidence/frozen.yaml'), '冻结表')
  // Old projects still hold retired files; they keep a label instead of the path.
  assert.equal(artifactLabel('route-card.md'), '路线卡（旧）')
  assert.match(humanizeText('缺 literature/survey.md；越界 experiments/e1/run.py'), /调研结论/)
  assert.doesNotMatch(humanizeText('缺 literature/survey.md'), /literature\/survey\.md/)
  assert.match(humanizeText('plan.md 还没有 version'), /方案 还没有 version/)
})

test('later-stage paths are grouped into human buckets', () => {
  const groups = laterGroups([
    'experiments/iris/__pycache__/run.cpython-312.pyc',
    'experiments/iris/outputs/REPORT.md',
    'paper/main.tex',
  ])
  assert.equal(groups.find((group) => group.key === 'cache')?.count, 1)
  assert.equal(groups.find((group) => group.key === 'outputs')?.count, 1)
  assert.equal(groups.find((group) => group.key === 'paper')?.count, 1)
})

test('status bar, relation graph and the three ledger panels render without a browser', () => {
  const bar = renderToStaticMarkup(createElement(StatusBar, {
    segments: [
      { label: '已支持', count: 2, tone: 'pass' },
      { label: '待验证', count: 1, tone: 'pending' },
    ],
  }))
  assert.match(bar, /ros-statusbar/)
  const graph = renderToStaticMarkup(createElement(EvidenceGraph, {
    claims: [{ id: 'c1', status: 'supported', text: 'x', evidence: [{ kind: 'experiment', ref: 'experiments/e1/verdict.md' }] }],
    experiments: [{
      id: 'e1',
      prereg: true,
      preregStatus: 'draft',
      results: true,
      negative: false,
      metrics: {},
      perFold: [],
      denominators: {},
      run: { present: false, verified: false, checked: 0, errors: [] },
      verdict: { verdict: 'support', attribution: [], next: '' },
    }],
  }))
  assert.match(graph, /ros-graph/)

  // The plan panel leads with the version, because every other file's staleness
  // is derived from it.
  const plan = renderToStaticMarkup(createElement(PlanPanel, {
    plan: { version: 3, asOf: '2026-12-07', stale: true },
    stale: [{ path: 'literature/survey.md', basedOn: 2, current: 3 }],
  }))
  assert.match(plan, /方案 v3/)
  assert.match(plan, /1 项待重签/)
  assert.match(plan, /基于 v2/)
  assert.match(plan, /调研结论/)
  const noVersion = renderToStaticMarkup(createElement(PlanPanel, {
    plan: { version: null, asOf: null, stale: false },
    stale: [],
  }))
  assert.match(noVersion, /没有版本号/)

  // Rulings are the human's own words with a check; the panel is read-only.
  const rulings = renderToStaticMarkup(createElement(RulingsPanel, {
    rulings: { count: 1, items: [{ id: 'R-001', rule: '只用公开数据集' }] },
  }))
  assert.match(rulings, /R-001/)
  assert.match(rulings, /只用公开数据集/)
  assert.match(renderToStaticMarkup(createElement(RulingsPanel, { rulings: { count: 0, items: [] } })), /还没有裁决/)

  // A lesson carries the reason a route died, the condition that would revive
  // it, and where its still-useful parts went. The panel is the only place a
  // human can see the difference between "we tried this and it failed" and
  // "nobody remembers".
  const lessons = renderToStaticMarkup(createElement(LessonsPanel, {
    lessons: {
      count: 1,
      legacy: false,
      items: [{
        id: 'les-0001',
        route: '自适应权重',
        why: '分层样本量差 3 倍时它在第 4 位小数',
        reviveIf: '样本量差超过 10 倍',
        salvaged: ['other/notes.md'],
      }],
    },
  }))
  assert.match(lessons, /les-0001/)
  assert.match(lessons, /自适应权重/)
  assert.match(lessons, /复活条件：样本量差超过 10 倍/)
  assert.match(lessons, /other\/notes\.md/)
  assert.match(
    renderToStaticMarkup(createElement(LessonsPanel, { lessons: { count: 0, items: [], legacy: false } })),
    /还没有清退过路线/,
  )
  // A project that never migrated says so instead of showing an empty ledger.
  assert.match(
    renderToStaticMarkup(createElement(LessonsPanel, { lessons: { count: 0, items: [], legacy: true } })),
    /ros-project rebuild/,
  )

  // Comparison coverage: one badge per slot the stage has to argue about, and
  // the cards themselves with our verdict and their staleness.
  const comparison = renderToStaticMarkup(createElement(ComparisonCoveragePanel, {
    comparisons: [{ id: 'cmp-0001', at: '方法', verdict: 'third-way', stale: true }],
    coverage: [
      { at: '缺口', covered: true, ids: ['cmp-0001'] },
      { at: '方法', covered: false, ids: [] },
    ],
  }))
  assert.match(comparison, /cmp-0001/)
  assert.match(comparison, /走第三条路/)
  assert.match(comparison, /基于旧版方案/)
  assert.match(comparison, /缺口 已有 1 张/)
  assert.match(comparison, /方法 缺/)
})

test('ledger events are translated into human sentences', () => {
  const now = Date.parse('2026-11-06T12:00:00Z')
  const write = humanEvent({
    ts: '2026-11-06T11:55:00Z', type: 'artifact.write', actor: 'ai', skill: 'ros-frame',
    generated: ['plan.md'],
  })
  assert.equal(write.title, '写好「方案」')
  assert.equal(write.actor, 'AI')
  const advance = humanEvent({ ts: '2026-11-06T11:00:00Z', type: 'stage.advance', actor: 'human', data: { from: 'frame', to: 'prove' } })
  assert.equal(advance.title, '进入「实证」')
  // The rollback keeps the human's reason verbatim: it is the only record of
  // why a route was dropped.
  const back = humanEvent({ type: 'stage.back', actor: 'human', data: { from: 'prove', to: 'frame', reason: '方向不成立' } })
  assert.equal(back.title, '退回「立题」')
  assert.equal(back.detail, '方向不成立')
  assert.equal(back.tone, 'fail')
  // A plan revision is its own event; it shows the version transition and that
  // the stage did not move.
  const amend = humanEvent({ type: 'plan.amend', actor: 'ai', skill: 'ros-prove', data: { from: 1, to: 2 } })
  assert.equal(amend.title, '方案改到 v2')
  assert.match(amend.detail, /从 v1 改版/)
  const skill = humanEvent({ ts: '2026-11-06T10:00:00Z', type: 'skill.start', actor: 'ai', skill: 'ros-present', data: { stage: 'present' } })
  assert.equal(skill.title, '开始「成稿」')
  assert.equal(relativeTime('2026-11-06T10:00:00Z', now), '2 小时前')
})

test('a decision card event from an old ledger is not translated into a fake approval', () => {
  // 随决策卡机制移除。Old ledgers still contain `decision.resolve` rows. They
  // must fall through to the raw event type: re-reading them as "你批准了" would
  // invent an authority the three-stage model does not have.
  const legacy = humanEvent({
    ts: '2026-11-06T11:50:00Z', type: 'decision.resolve', actor: 'human',
    data: { id: 'd-0001', decision: 'approved', choice: 'q1' },
  })
  assert.equal(legacy.title, 'decision.resolve')
  assert.doesNotMatch(legacy.title, /批准/)
  assert.doesNotMatch(legacy.detail, /批准/)
})

test('non-file gate requirements are hidden from the material checklist', () => {
  assert.deepEqual(
    stageMaterials(['paper/main.tex', 'experiments/*/prereg.yaml (≥1 approved)', 'reviews/*/review.md']),
    ['paper/main.tex', 'reviews/*/review.md'],
  )
  assert.equal(artifactLabel('experiments/*/prereg.yaml (≥1 approved)'), '预注册')
  assert.equal(skillLabel('ros-prove'), '实证')
  // Retired skill names stay labelled: they only ever appear in old ledger rows.
  assert.equal(skillLabel('ros-experiment'), '实证')
  assert.equal(stageLabel('present'), '成稿')
  assert.equal(claimStatusLabel('supported'), '已支持')
  assert.equal(verdictLabel('refute'), '反驳')
  assert.equal(comparisonVerdictLabel('adopt-better'), '跟随优秀做法')
  assert.equal(rulingCheckLabel('missing'), '没写检查')
  assert.equal(lessonByLabel('human'), '你否决')
  assert.equal(passCommand(), '/ros-pass')
  assert.equal(backCommand(), '/ros-back ')
})
