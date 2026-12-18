import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { applyProject } from '../lib/types/adoption.js'
import { collectState } from '../lib/types/state.js'
import { Overview, StageView } from '../lib/types/client/Panel.js'

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')

async function demo() {
  const ws = await mkdtemp(join(tmpdir(), 'ros-dash-'))
  const root = join(ws, 'projects', 'p')
  await mkdir(root, { recursive: true })
  await applyProject(ws, { id: 'p', root: 'projects/p', title: 'P', lifecycle: 'active' })
  await writeFile(join(root, 'project.yaml'), 'schema: research-os/v1\nid: p\ntitle: P\nstage: present\ncreated: 2026-11-06\nupdated: 2026-11-06\n')
  await mkdir(join(root, 'experiments', 'e1'), { recursive: true })
  await mkdir(join(root, 'paper', 'figures'), { recursive: true })
  await writeFile(join(root, 'experiments/e1/prereg.yaml'), `id: e1
question: q
hypothesis: h
predictions: [a]
distinguish: [b]
data: {name: d}
split: {seed: 0}
baselines: [x]
methods: [y]
metrics: [ASR]
support_threshold: -10pp
failure_threshold: -5pp
budget: '100 calls'
stop_condition: s
status: draft
`)
  await writeFile(join(root, 'experiments/e1/results.json'), JSON.stringify({
    experiment: 'e1',
    seed: 0,
    metrics: { ASR: 0.12, baseline_ASR: 0.2, completion: 0.71 },
    per_fold: [0.09, 0.11, 0.13],
    denominators: { calls: 100 },
    cost: { usd: 0.31 },
  }))
  await writeFile(join(root, 'experiments/e1/verdict.md'), '---\nexperiment: e1\nverdict: support\nattribution: [config]\nmechanism: 动作级判别\nnext_change: config\nnext_detail: 复验阈值\n---\nbody\n')
  await writeFile(join(root, 'claims/claims.yaml'), `version: 1
claims:
  - id: c1
    text: 校准判别提升正常完成率
    status: supported
    scope: fixture
    evidence:
      - kind: experiment
        ref: experiments/e1/verdict.md
    kill_condition: ASR 升高
`)
  await writeFile(join(root, 'paper/main.tex'), '\\documentclass{article}\\begin{document}\\cite{smith2020}\\end{document}\n')
  await writeFile(join(root, 'paper/figures/plot.png'), PNG)
  await writeFile(join(root, 'paper/references.bib'), '@article{smith2020, title={Calibration}, year={2020}}\n')
  await writeFile(join(root, 'literature/search-log.yaml'), 'version: 1\nqueries:\n  - {query: calibration, hits: 12}\nscreening: {identified: 12, screened: 12, included: 5}\n')
  await mkdir(join(root, 'ledger'), { recursive: true })
  await writeFile(join(root, 'ledger/events.jsonl'), JSON.stringify({
    ts: new Date().toISOString(),
    type: 'artifact.write',
    actor: 'ai',
    skill: 'ros-writing',
    generated: ['paper/references.bib'],
    data: { schema: 'bibtex' },
  }) + '\n')
  await writeFile(join(root, 'literature/novelty.md'), `---
neighbors:
  - ref: arxiv:2408.06292
    type: B
    delta: 把校准从解释改成动作前判别
---
body
`)
  const state = await collectState(ws, { id: 'p', root: 'projects/p', title: 'P', lifecycle: 'active' })
  return { ws, state }
}

test('the overview leads with the research content and demotes the gate', async () => {
  const { ws, state } = await demo()
  try {
    assert.equal(state.stage, 'present')
    assert.ok(state.files.some((file) => file.path === 'paper/figures/plot.png'))
    // 图只有一个落点：实证段的 run.py 画出的图不是合同产物，工作台也不列它。
    assert.equal(state.files.some((file) => file.path.startsWith('experiments/') && file.path.includes('/figures/')), false)
    assert.equal(state.literature.entries.length, 1)
    assert.equal(state.experiments[0]?.metrics.ASR, 0.12)
    // The digest is a projection of contract files, so the fixture reaches it.
    assert.equal(state.digest.baselines.length, 1)
    assert.equal(state.digest.baselines[0]?.baseline, 0.2)
    assert.deepEqual(state.experiments[0]?.perFold, [0.09, 0.11, 0.13])
    const props = {
      state,
      currentStage: state.stage,
      currentReport: state.gate,
      workspaceId: 'ws',
      projectId: 'p',
      onFile: () => undefined,
      onCopyPrompt: () => undefined,
    }
    const html = renderToStaticMarkup(createElement(Overview, props))
    // One reading line, then substance: claim × evidence, ours vs baseline,
    // figures, the question. No KPI tiles and no gate checklist up here.
    assert.ok(html.includes('ros-spine'))
    for (const step of ['问题', '主张', '方法', '实验', '判决', '论文']) {
      assert.ok(html.includes(`>${step}</div>`), `missing spine step ${step}`)
    }
    assert.ok(html.includes('ros-matrix'))
    assert.ok(html.includes('ros-delta'))
    assert.ok(html.includes('ros-wall'))
    assert.ok(html.includes('主张 × 证据'))
    assert.ok(html.includes('我们 vs 基线'))
    assert.equal(html.includes('ros-kpi'), false)
    assert.equal(html.includes('ros-stepper'), false)
    assert.equal(html.includes('>literature/survey.md<'), false)

    const evidence = renderToStaticMarkup(createElement(Overview, { ...props, initialTab: 'evidence' }))
    for (const text of ['证据关系', '每条主张的判决条件']) assert.ok(evidence.includes(text), `missing evidence section ${text}`)
    assert.ok(evidence.includes('ros-graph'))

    const experiments = renderToStaticMarkup(createElement(Overview, { ...props, initialTab: 'experiments' }))
    for (const text of ['实验与判决', '全部指标', '逐折离散度', 'ASR', 'completion']) {
      assert.ok(experiments.includes(text), `missing experiment section ${text}`)
    }
    assert.ok(experiments.includes('ros-metric-table'))
    assert.ok(experiments.includes('ros-fold-dot'))

    const literature = renderToStaticMarkup(createElement(Overview, { ...props, initialTab: 'literature' }))
    for (const text of ['检索漏斗', '增量定位', 'Calibration', 'B']) assert.ok(literature.includes(text), `missing literature section ${text}`)

    const process = renderToStaticMarkup(createElement(Overview, { ...props, initialTab: 'process' }))
    for (const text of ['最近发生', '核对', '活动分布']) assert.ok(process.includes(text), `missing process section ${text}`)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('the stage page shows the substance and one gate strip, not a checklist', async () => {
  const { ws, state } = await demo()
  try {
    const report = state.stageReports.find((item) => item.stage === 'prove')
    const html = renderToStaticMarkup(createElement(StageView, {
      state,
      stage: 'prove',
      report,
      workspaceId: 'ws',
      projectId: 'p',
      onFile: () => undefined,
      onCopyPrompt: () => undefined,
    }))
    assert.ok(html.includes('预注册'))
    assert.ok(html.includes('ros-prereg'))
    // The gate keeps one line and one disclosure; its checklist is not the page.
    assert.ok(html.includes('ros-gate-strip'))
    assert.ok(html.includes('看本阶段要交的材料与阻塞原因'))
    assert.equal(html.includes('为什么还没过'), false)
    assert.equal(html.includes('>literature/survey.md<'), false)
    assert.equal(html.includes('>experiments/iris/__pycache__'), false)

    const survey = renderToStaticMarkup(createElement(StageView, {
      state,
      stage: 'frame',
      report: state.stageReports.find((item) => item.stage === 'frame'),
      workspaceId: 'ws',
      projectId: 'p',
      onFile: () => undefined,
      onCopyPrompt: () => undefined,
    }))
    assert.ok(survey.includes('调研结论'))
    assert.ok(survey.includes('检索漏斗'))
    // The frame page carries the three ledgers that replaced the decision card:
    // the plan's version, the human's rulings, and what got killed and why it
    // could come back. All three are read-only.
    assert.ok(survey.includes('方案版本与待重签项'))
    assert.ok(survey.includes('裁决账（只读）'))
    assert.ok(survey.includes('教训账（只读）'))
    assert.ok(survey.includes('对照覆盖'))
    assert.equal(survey.includes('>literature/survey.md<'), false)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('the stage page shows human material names, not raw paths in visible text', async () => {
  const { ws, state } = await demo()
  try {
    const report = state.stageReports.find((item) => item.stage === 'frame')
    const html = renderToStaticMarkup(createElement(StageView, {
      state,
      stage: 'frame',
      report,
      workspaceId: 'ws',
      projectId: 'p',
      onFile: () => undefined,
      onCopyPrompt: () => undefined,
      onOverview: () => undefined,
      onAdvance: () => undefined,
      busy: null,
    }))
    assert.ok(html.includes('调研结论'))
    assert.equal(html.includes('>literature/survey.md<'), false)
    assert.equal(html.includes('>experiments/iris/__pycache__'), false)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})
