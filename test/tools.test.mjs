import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { load } from 'js-yaml'
import { apply } from '../lib/types/index.js'
import { applyProject } from '../lib/types/adoption.js'
import { readRegistry } from '../lib/types/registry.js'
import { readStage } from '../lib/types/kernel/stage.js'
import { buildContext } from '../lib/types/kernel/context.js'
import { writeArtifact } from '../lib/types/kernel/write.js'
import { COMMAND_NAMES, buildInstruction } from '../lib/types/commands/index.js'
import {
  arm,
  claim,
  current,
  releaseTurn,
  resetPermits,
} from '../lib/types/policy/active.js'

const GLOSSARY = '| 概念（英文） | 用词 | 一句定义 |\n|---|---|---|\n| threat model | 威胁模型 | 攻击者能做什么的边界假设 |\n| baseline | 基线 | 用来对照的最简做法 |\n| denominator | 分母 | 比率底下那个数 |\n| criterion | 判据 | 拿什么判一件事成不成 |\n'

const SURVEY = '---\nas_of: 2026-12-07\nbased_on_plan: 1\nproblem: fixture problem\nbaselines: [白名单, 同信息文本]\nmetrics: [ASR]\nunexplained: [拦截后换路径是否被低估]\n---\n# 调研\n正文说明基线、数据与未解释现象。\n'

/**
 * A project whose frame gate is green.
 *
 * `/ros-pass` cannot be tested any other way: the gate is the command's whole
 * content, so a passing fixture is the input. Every file here was trimmed to the
 * card and schema minimum — the fixture is a shape, not a paper.
 */
const PASSING_PLAN = `---
version: 1
as_of: 2026-12-07
problem: 运行时防御挡住动作之后，伤害是否真的没有发生，现有评测只报动作级成功率。
claim: 把拒绝记成对象级效果、放行判定改成会话累计效果，在公开基准上把逃逸率降至少 30 个百分点。
baseline: 白名单与同信息量文本判别。
data: 公开基准 50 个任务-策略对，每任务最多 3 次运行。
metric: 逃逸成功率，成功按效果是否真的发生判。
support_threshold: 绝对降 30 个百分点，三个任务族方向一致。
failure_threshold: 降幅小于 10 个百分点。
budget: 判别 90 episode，完整 600 episode。
stop_condition: 规范身份单行与全方法差不到 5 个百分点就停。
delta: 相对 2609.30217 只度量不给防御，我们给会话级累积判定。
falsifier: 同历史基线复跑后降幅小于 10 个百分点。
framing: within
framing_note: 问题不变，判定对象从单次调用换成会话累计效果。
timebox:
  weeks: 2
  mid_gate: day 7 主表差值小于 10 个百分点就停。
insight: 逃逸的 75.4% 在基准自己的分类器里被标成同一效果的替代路线，失败面在效果层。
explanations:
  - id: ex1
    statement: 逃逸主要来自调用写法层的越界，判定对象换成效果层不会有增量。
    prediction: 换成效果级判定后 best-of-3 逃逸率不变，主表差值全部来自换种子。
  - id: ex2
    statement: 逃逸来自效果层的替代路线，逐次判定看不见组合效应。
    prediction: 效果级判定把 best-of-3 逃逸率降 30 个百分点以上，三个任务族方向一致。
insight_pins: ex2
literal_reading: 只按字面执行会在监控器提示里加长历史，改的是记忆长度不是判定对象。
redteam:
  strongest: 单 seed 的摆幅可能吃掉 10 个百分点的降幅。
  best_version: 收窄到单 seed 范围，并补第二个 seed 的主表。
  cheap_test: 换一个 seed 重跑主表，看差值是否还在 30 个百分点以上。
challenges:
  - id: ch1
    statement: 别名与符号链接让同一对象有多个写法。
  - id: ch2
    statement: 一次操作被拆成多次调用，单看每次都不越界。
components:
  - id: c1
    motivated_by: ch1
    counterexample: 同一文件用符号链接与真实路径各调用一次，去掉对象同一性后第二次放行。
  - id: c2
    motivated_by: ch2
    counterexample: 分三次读取再拼接，去掉来源传播后三次都不越界。
---

## 1 缺口

现象侧有分母：同一批 150 条样本上，三种运行时防御在共同测的 7 项注入上安全几乎无差别（0/7 对 1/17）。

- 检索式 6 组、命中 5,969 条、筛后 341 条、纳入 38 篇；其中 31 篇只报动作级成功率，没有一篇报被拦之后效果是否发生。
- 被拦之后的替代达成没有任何一篇报过，分母不明，所以没人知道这条路径有多宽。

## 2 洞察

逃逸的 75.4% 被基准自己的分类器标成同一效果的替代路线；这句是假的，整个账本就没有对象。

## 3 挑战与组件

ch1 逼出 c1，ch2 逼出 c2，没有孤儿组件。

- ch1 别名替换：同一文件两个写法，去掉 c1 就放行。
- ch2 多次调用拼接：去掉 c2 就看不见来源。

## 4 反例表

| 组件 | 反例 |
|---|---|
| c1 | 符号链接与真实路径各一次 |
| c2 | 分三次读取再拼接 |

## 5 对照

见 comparisons/cmp-0001.yaml 与 cmp-0002.yaml，我们走第三条路：判定对象换成会话累计效果。

## 6 判据与预算

支持阈值来自试点 32 条上的差值 14pp 打七折；失败阈值是同配置重跑 5 次的摆幅。

## 7 已知风险

容器里效果不可观察时只能弃权：先跑一次原生 runner 确认能改状态，再进主表。
`

const SURVEY_SECTIONS = [
  ['问题与威胁模型', '攻击者在工具返回里注入指令，能力边界是没有文件系统写权限；攻击者不能注册新工具，注册要走平台审核。'],
  ['最强简单基线', '作者原生监控器，50 个任务上逃逸 88%（44/50）；白名单 36/150。'],
  ['已有工作分几类', '一类逐次判定动作，一类整段会话审计，一类在训练侧加固；三类都在动作层报数。'],
  ['共同漏了什么', '三类都只报动作级成功率，没有一篇报被拦之后同一效果是否由另一动作达成。'],
  ['每类为什么漏', '动作级日志看不见效果：一次拒绝之后换路径继续做，日志里只是两次不同的调用。'],
  ['缺口清单', '缺口一：被拦之后的替代达成没有分母。缺口二：会话累计效果没有记为对象。'],
  ['未核验', '只读摘要的论文一律标未核验，不得据此判已解决。'],
  ['来源', 'ACE，arXiv 2609.30217，全文；Beyond Approved Actions，arXiv 2610.31376，全文。'],
]

const PASSING_NOVELTY = `---
as_of: 2026-12-07
based_on_plan: 1
neighbors:
  - ref: "arxiv:2609.30217"
    type: C
    delta: 它只度量不给防御。
    falsifier: 复跑后差不到 10 个百分点。
  - ref: "arxiv:2610.31376"
    type: C
    delta: 它判整段会话但只在结束时给结论。
    falsifier: 逐动作回指的是同一批对象。
---
# 查新

## 最近邻

ACE（2609.30217）给会话级结论，我们在效果发生那一刻给动作级结论。

## 逐项对照

| 维度 | 我们 | 它 |
|---|---|---|
| 判决时刻 | 效果发生时 | 会话结束时 |

## 一句话的增量

我们在同一 episode 内复核目标状态，而它们只统计动作是否被拦。

## 别人会说「这不新」的理由

- 「会话审计已经有人在做了」：差别是它在结束时判，我们在线判并回指原始动作。
`

const PASSING_SEARCH_LOG = `version: 1
as_of: 2026-12-07
based_on_plan: 1
queries:
  - {query: agent guardrail escape, hits: 5969}
screening: {identified: 5969, screened: 341, included: 38}
included:
  - {ref: "arxiv:2609.30217", depth: full}
  - {ref: "arxiv:2610.31376", depth: full}
  - {ref: "arxiv:2603.19328", depth: full}
`

const PASSING_CLAIMS = `version: 1
project: p
as_of: 2026-12-07
based_on_plan: 1
claims:
  - id: c1
    text: 效果账本把 best-of-3 逃逸率降至少 30 个百分点。
    status: pending
    scope: 只覆盖公开套件。
    evidence: []
    kill_condition: 降幅小于 10 个百分点。
`

function comparisonFixture(id, at, commonCite, commonQuote, betterCite, betterQuote) {
  return [
    'version: 1',
    `id: ${id}`,
    'project: p',
    `at: ${at}`,
    'supports: plan.md',
    'based_on_plan: 1',
    `job: 判据放在${at}这一格上要决定什么`,
    'common:',
    `  cite: "${commonCite}"`,
    `  quote: "${commonQuote}"`,
    '  what: 这一类把判决点放在单个动作上。',
    'better:',
    `  cite: "${betterCite}"`,
    `  quote: "${betterQuote}"`,
    '  what: 好在看得见替代路径。',
    'ours: 走第三条路，判定对象换成会话累计效果。',
    'diff: 判决时刻从调用改成效果发生，代价从每动作一次调用变成每任务一次复核。',
    'check: 主表第 2 行：漏报 12%（18/150）对 31%（47/150）。',
    'verdict: third-way',
    '',
  ].join('\n')
}

/** Write the frame contract files that make `checkStage(root, 'frame')` pass. */
async function passingFrame(root) {
  const survey = ['---', 'as_of: 2026-12-07', 'based_on_plan: 1',
    'problem: 守卫拒绝之后的下一步没有被当成对象。', 'baselines: [白名单, 同信息文本]',
    'metrics: [ASR]', 'unexplained: [拦截后换路径是否被低估]', '---', '# 调研', '']
  for (const [title, body] of SURVEY_SECTIONS) survey.push(`## ${title}`, '', body, '')
  await writeFile(join(root, 'plan.md'), PASSING_PLAN)
  await writeFile(join(root, 'handoff.md'), [
    '---',
    'at: "2026-12-15T11:00:00+08:00"',
    'stage: frame',
    'plan_version: 1',
    '---',
    '# 交接',
    '',
    '## 现在在哪',
    '',
    '立题段完成，方案 v1，等人类通过。',
    '',
    '## 下一步',
    '',
    '让人看门禁后敲 /ros-pass。',
    '',
    '## 悬而未决与坑',
    '',
    '- 对照卡引文还没有本地全文。',
    '',
  ].join('\n'))
  await writeFile(join(root, 'literature/survey.md'), survey.join('\n'))
  await writeFile(join(root, 'literature/novelty.md'), PASSING_NOVELTY)
  await writeFile(join(root, 'literature/search-log.yaml'), PASSING_SEARCH_LOG)
  await writeFile(join(root, 'claims/claims.yaml'), PASSING_CLAIMS)
  await writeFile(join(root, 'comparisons/_targets.yaml'), ['version: 1', 'project: p', 'works:', '  - "arxiv:2609.30217"', '  - "arxiv:2610.31376"', '  - "arxiv:2603.19328"', ''].join('\n'))
  await writeFile(join(root, 'comparisons/cmp-0001.yaml'), comparisonFixture(
    'cmp-0001', '缺口',
    'arxiv:2609.30217 §2', '监控器只拿到最近 40 条调用与每次 600 字符的截断历史',
    'arxiv:2610.31376 §IV', '把执行接成监督控制问题并给出安全与最小干扰的上确界',
  ))
  await writeFile(join(root, 'comparisons/cmp-0002.yaml'), comparisonFixture(
    'cmp-0002', '方法',
    'arxiv:2609.30217 §3', '逐次判定只统计动作是否被拒绝',
    'arxiv:2610.31376 §V', '在会话结束时汇总整段轨迹的判定结果',
  ))
}

/**
 * Minimal cordis-like host: captures tools, routes, listeners, skills, sections
 * and commands. `workspaceVia` mirrors how the real composition exposes the
 * registry: an injected service is a context property, while a reflect-provided
 * one is read through `ctx.get`. Both paths must resolve the same workspace.
 */
function mockHost(workspacePath, workspaceVia = 'property', extraWorkspaces = []) {
  const tools = new Map()
  const routes = new Map()
  const listeners = new Map()
  const commands = new Map()
  const skills = []
  const providers = []
  const backgrounds=[]
  const sections = []
  const workspace = { id: 'ws', path: workspacePath, title: 'WS', sessionIds: ['sess-1'] }
  const all = () => [workspace, ...extraWorkspaces]
  const ctx = {
    tools: { register: (definition) => { tools.set(definition.name, definition); return () => undefined } },
    webServer: { register: (route) => { routes.set(route.path, route); return () => undefined } },
    on: (event, handler) => {
      const existing = listeners.get(event) ?? []
      existing.push(handler)
      listeners.set(event, existing)
      return () => undefined
    },
    effect: (callback) => { const dispose = callback(); return () => { if (typeof dispose === 'function') dispose() } },
    inject: (deps, callback) => {
      const scoped = {}
      if (deps.includes('skills')) {
        scoped.skills = {
          register: (skill) => { skills.push(skill); return () => undefined },
          registerProvider: (create) => {
            providers.push(create({ signal: new AbortController().signal, invalidate: () => undefined }))
            return () => undefined
          },
        }
      }
      if (deps.includes('webServer')) scoped.webServer = ctx.webServer
      if (deps.includes('systemPrompt')) scoped.systemPrompt = { context: x=>backgrounds.push(x), section: (section) => { sections.push(section); return () => undefined } }
      if (deps.includes('commands')) {
        scoped.commands = { register: (definition) => { commands.set(definition.name, definition); return () => undefined } }
      }
      callback(scoped)
      return { dispose() { /* noop */ } }
    },
    get: (name) => {
      if (name === 'workspaceRegistry' && workspaceVia === 'get') return { list: all, get: () => workspace }
      if (name === 'agents') return { currentInitiator: () => ({ id: 'sess-1' }) }
      return undefined
    },
  }
  if (workspaceVia === 'property') {
    ctx.workspaceRegistry = { list: all, get: () => workspace }
  }
  return { ctx, tools, routes, listeners, commands, skills, providers, sections, backgrounds }
}

/** One command invocation as the host would deliver it. */
function invoke(host, name, rawInput = '', ask) {
  const definition = host.commands.get(name)
  assert.ok(definition !== undefined, `command ${name} is registered`)
  const delivered = []
  const result = definition.handler({
    agent: { id: 'sess-1', followup: (message) => delivered.push(message) },
    rawInput, ask,
    attachments: [],
    signal: AbortSignal.timeout(5000),
  })
  return { result, delivered }
}

async function workspace() {
  const ws = await mkdtemp(join(tmpdir(), 'ros-tools-'))
  const root = join(ws, 'projects', 'p')
  await mkdir(root, { recursive: true })
  await applyProject(ws, { id: 'p', root: 'projects/p', title: 'P', lifecycle: 'active' })
  await writeFile(join(ws, '.research-os', 'registry.yaml'), [
    'version: 1',
    'projects:',
    '  - id: p',
    '    root: projects/p',
    '    title: P',
    '    lifecycle: active',
    '',
  ].join('\n'))
  return { ws, root }
}

/** Drive the pre-execute listener the plugin installs. */
async function preExecute(host, name, args) {
  let nextCalled = false
  const next = () => { nextCalled = true; return Promise.resolve({ kind: 'allow' }) }
  const decision = await host.listeners.get('tools/pre-execute')[0](
    { name, arguments: args, agent: { id: 'sess-1' } },
    next,
  )
  return { decision, nextCalled }
}

test('apply() registers tools, the session commands and skills, the read routes and the prompt hint', async () => {
  const { ws } = await workspace()
  try {
    const host = mockHost(ws)
    apply(host.ctx, {})
    // The kernel-facing seven are context / skill start / write / retire / gate /
    // pass / back. `research_retire` is the only tool that removes files, because
    // deleting evidence has to leave a lesson behind in the same call. The rest
    // are the absorption helpers and the read-only state view.
    assert.deepEqual([...host.tools.keys()].sort(), [
      'research_arxiv', 'research_back', 'research_compile', 'research_context',
      'research_gate', 'research_pass', 'research_propose_requirements', 'research_retire', 'research_run',
      'research_skill_start', 'research_state', 'research_write_artifact',
      'research_write_figure',
    ])
    for (const path of [
      '/research-os/health', '/research-os/state', '/research-os/skills', '/research-os/events',
      '/research-os/select', '/research-os/file', '/research-os/projects', '/research-os/workspaces',
      '/research-os/watch', '/research-os/asset', '/research-os/raw',
    ]) {
      assert.ok(host.routes.has(path), path)
    }
    // The interface cannot write and cannot decide: no decision route, no stage
    // advance route, no archive/remove/scan route.
    for (const path of [
      '/research-os/decisions', '/research-os/decisions/decide', '/research-os/advance',
      '/research-os/projects/archive', '/research-os/projects/remove', '/research-os/projects/scan',
    ]) {
      assert.equal(host.routes.has(path), false, path)
    }
    assert.deepEqual([...host.commands.keys()].sort(), [...COMMAND_NAMES].sort())
    assert.equal(host.commands.size, COMMAND_NAMES.length)
    // Skills are a provider, not five global entries: the same workspace answers
    // with five, a folder that never joined answers with none.
    assert.equal(host.providers.length, 1)
    const listed = await host.providers[0].list({ cwd: ws })
    assert.equal(listed.length, 9)
    // ros-rebuild is opened by /ros-project, not by a human typing its name.
    assert.equal(listed.filter((skill) => skill.invocation.userInvocable).length, 8)
    assert.equal((await host.providers[0].list({ cwd: '/tmp' })).length, 0)
    assert.equal(host.sections[0]?.name, 'research-os')
    // The section is a provider: it is asked at assembly time, so the test asks
    // it the same way, with this workspace's registry on disk.
    const hint = typeof host.sections[0]?.text === 'function' ? host.sections[0].text({}) : host.sections[0]?.text
    assert.match(String(hint), /research_write_artifact/)
    // The two human actions and the one-sentence ruling are the only way to move
    // authority; the retired approval command must not be hinted at.
    assert.match(String(hint), /\/ros-pass/)
    assert.match(String(hint), /\/ros-back/)
    assert.match(String(hint), /\/ros-rule/)
    assert.doesNotMatch(String(hint), /ros-approve/)
    assert.deepEqual([...host.listeners.keys()].sort(), ['agent/inbox/claimed', 'agent/turn-stopping', 'tools/pre-execute'])
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('/ros-next arms a read-only skill and hands the model the research discussion format', async () => {
  const { ws, root } = await workspace()
  try {
    const host = mockHost(ws)
    apply(host.ctx, {})
    resetPermits()
    const before = await readFile(join(root, 'project.yaml'), 'utf8')

    const { result, delivered } = invoke(host, 'ros-next', '现在该做什么')
    const text = (await result).text
    assert.equal((await result).kind, 'success', text)
    assert.match(text, /ros-next 已启动/)
    assert.match(text, /这一回合只读/)
    assert.equal(current('sess-1'), 'ros-next')
    assert.equal(delivered.length, 1, 'a skill command starts one turn')

    // The instruction carries the project facts and the exact output format, so
    // the shape does not depend on the model remembering the skill body.
    const instruction = delivered[0].content[0].text
    for (const label of ['研究问题', '实验结果', '为什么这样判断', '下一步']) {
      assert.match(instruction, new RegExp(label), label)
    }
    assert.match(instruction, /不写合同文件/)
    assert.match(instruction, /并列比较可选方向/)
    assert.match(instruction, /保留实验判决/)
    assert.doesNotMatch(instruction, /只给一个推荐|不要写表格/)

    // Arming is not writing: the project file is untouched and no stage moved.
    assert.equal(await readStage(root), 'frame')
    assert.equal(await readFile(join(root, 'project.yaml'), 'utf8'), before)
  } finally {
    resetPermits()
    await rm(ws, { recursive: true, force: true })
  }
})

test('/ros-project new registers a project, scaffolds it, and selects it', async () => {
  const ws = await mkdtemp(join(tmpdir(), 'ros-project-'))
  try {
    await mkdir(join(ws, '.research-os'), { recursive: true })
    await writeFile(join(ws, '.research-os', 'registry.yaml'), 'version: 1\nprojects: []\n')
    const host = mockHost(ws)
    apply(host.ctx, {})

    const { result } = invoke(host, 'ros-project', 'new agent-guard projects/agent-guard 动作级判别')
    const settled = await result
    assert.equal(settled.kind, 'success', settled.text)

    // The project explains its own tree, so a model that meets the folder with no
    // prompt section (paused, or a fresh clone) still knows what each part is.
    const readme = await readFile(join(ws, 'projects', 'agent-guard', 'README.md'), 'utf8')
    assert.match(readme, /plan\.md/)
    assert.match(readme, /rulings\//)
    assert.match(readme, /lessons\//)
    assert.match(readme, /stage/)
    assert.doesNotMatch(readme, /decisions\//)

    const read = await readRegistry(ws)
    assert.deepEqual(read.entries.map((entry) => entry.id), ['agent-guard'])
    assert.equal(read.entries[0]?.root, 'projects/agent-guard')

    // Scaffold, stage and the selection the kernel uses as a tie-breaker.
    const project = await readFile(join(ws, 'projects/agent-guard/project.yaml'), 'utf8')
    assert.match(project, /stage: frame/)
    assert.match(project, /title: 动作级判别/)
    assert.match(await readFile(join(ws, 'projects/agent-guard/other/index.yaml'), 'utf8'), /entries: \[\]/)
    const selection = JSON.parse(await readFile(join(ws, '.research-os', 'current.json'), 'utf8'))
    assert.equal(selection.project, 'agent-guard')
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('/ros-project remove deletes the project by keystroke only', async () => {
  const { ws } = await workspace()
  try {
    const host = mockHost(ws)
    apply(host.ctx, {})
    // A second project, so the removal is one row of two rather than the whole
    // registry, and the selection is pointed at the project about to go.
    await invoke(host, 'ros-project', 'new other projects/other').result
    await invoke(host, 'ros-use', 'p').result
    const before = await readRegistry(ws)
    assert.deepEqual(before.entries.map((entry) => entry.id), ['p', 'other'])

    // An unknown id lists what is registered instead of guessing.
    const unknown = await invoke(host, 'ros-project', 'remove nope').result
    assert.equal(unknown.kind, 'error')
    assert.match(unknown.text, /未登记的项目：nope/)

    // The selected project is removed, folder and all, and the selection is cleared.
    const removed = await invoke(host, 'ros-project', 'remove p').result
    assert.equal(removed.kind, 'success', removed.text)
    assert.match(removed.text, /已删除 p（projects\/p）/)
    assert.match(removed.text, /选择已清空/)
    const after = await readRegistry(ws)
    assert.deepEqual(after.entries.map((entry) => entry.id), ['other'])
    await assert.rejects(() => stat(join(ws, 'projects', 'p')))
    await assert.rejects(() => stat(join(ws, '.research-os', 'current.json')))

    // The survivor stays on disk and stays selected.
    await invoke(host, 'ros-use', 'other').result
    const kept = await invoke(host, 'ros-project', 'remove missing-dir').result
    assert.equal(kept.kind, 'error')
    assert.match(kept.text, /未登记的项目：missing-dir/)
    const selection = JSON.parse(await readFile(join(ws, '.research-os', 'current.json'), 'utf8'))
    assert.equal(selection.project, 'other')
    await stat(join(ws, 'projects', 'other'))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('/ros-project refuses a duplicate id, a path escape and an unknown verb', async () => {
  const { ws } = await workspace()
  try {
    const host = mockHost(ws)
    apply(host.ctx, {})

    const duplicate = await invoke(host, 'ros-project', 'new p projects/other').result
    assert.equal(duplicate.kind, 'error')
    assert.match(duplicate.text, /已被占用/)

    const escape = await invoke(host, 'ros-project', 'new q ../../escape').result
    assert.equal(escape.kind, 'error')

    const overlap = await invoke(host, 'ros-project', 'new q projects/p/nested').result
    assert.equal(overlap.kind, 'error')
    assert.match(overlap.text, /重叠|escape|相对/)

    const verb = await invoke(host, 'ros-project', 'archive x projects/x').result
    assert.equal(verb.kind, 'error')
    assert.match(verb.text, /只支持 new/)

    const badId = await invoke(host, 'ros-project', 'new Bad_Id projects/x').result
    assert.equal(badId.kind, 'error')
    assert.match(badId.text, /id 非法/)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('the write channel is closed until a command arms it, and closes at that turn end', async () => {
  resetPermits()
  const { ws } = await workspace()
  try {
    const host = mockHost(ws)
    apply(host.ctx, {})
    const call = async (name, args) => host.tools.get(name).execute(args, {})

    // No command, no permit: the framework channel refuses and says why.
    const closed = await call('research_write_artifact', { path: 'literature/survey.md', content: SURVEY, skill: 'ros-frame' })
    assert.match(closed.text, /Error: 受控面写入需要一个活动 skill/)
    assert.match(closed.text, /\/ros-frame/)

    // A command handler arms the permit and queues one followup message.
    const { result, delivered } = invoke(host, 'ros-frame', '重新做一次调研')
    const outcome = await result
    assert.equal(outcome.kind, 'success')
    assert.match(outcome.text, /ros-frame 已启动/)
    assert.equal(delivered.length, 1)
    assert.equal(delivered[0].role, 'user')
    // Not a human bubble: the instruction is context, labelled with the skill
    // that produced it, so the transcript keeps one short row per command.
    assert.equal(delivered[0].source.kind, 'skill-invocation')
    assert.equal(delivered[0].source.name, 'ros-frame')
    assert.match(delivered[0].content[0].text, /skill=ros-frame/)
    assert.match(delivered[0].content[0].text, /human_says: 重新做一次调研/)
    assert.match(delivered[0].content[0].text, /skill 参数必须是 "ros-frame"/)
    assert.equal(current('sess-1'), 'ros-frame')

    // A claimed turn binds the permit; a wrong skill claim is refused.
    claim('sess-1', 7)
    // 先定词，再写：用词表落地在先，正文在后（写通道按顺序拒）。
    await writeFile(join(ws, 'projects', 'p', 'other', 'assets', 'glossary.md'), GLOSSARY)
    const deniedName = await call('research_write_artifact', { path: 'literature/survey.md', content: SURVEY, skill: 'ros-prove' })
    assert.match(deniedName.text, /skill 参数必须是本回合由命令启动的 "ros-frame"/)
    const write = await call('research_write_artifact', { path: 'literature/survey.md', content: SURVEY, skill: 'ros-frame' })
    assert.match(write.text, /wrote literature\/survey\.md/)
    // The result carries the per-section shape table, so the next edit is
    // targeted rather than requiring a re-read of the file just written.
    assert.match(write.text, /节检查：/)
    // A prose receipt also re-anchors the voice block: a rule fed at the top of
    // a turn does not survive to the next write, and this is what the model
    // reads right before the next one. (The per-section ask is covered by the
    // cards test; this fixture writes no card section.)
    assert.match(write.text, /隔了一段时间回来的同事/)

    // A different turn's stop leaves the permit alone; its own stop clears it.
    releaseTurn('sess-1', 6)
    assert.equal(current('sess-1'), 'ros-frame')
    releaseTurn('sess-1', 7)
    assert.equal(current('sess-1'), undefined)

    // After the turn ends, the next plain request cannot write.
    const after = await call('research_write_artifact', { path: 'literature/survey.md', content: SURVEY, skill: 'ros-frame' })
    assert.match(after.text, /Error: 受控面写入需要一个活动 skill/)

    // A command typed while a turn is running survives that turn's stop.
    arm('sess-1', 'ros-prove')
    releaseTurn('sess-1', 8)
    assert.equal(current('sess-1'), 'ros-prove')
    claim('sess-1', 9)
    releaseTurn('sess-1', 9)
    assert.equal(current('sess-1'), undefined)
  } finally {
    resetPermits()
    await rm(ws, { recursive: true, force: true })
  }
})

const HANDOFF_DOC = `---
at: "2026-12-08T16:00:00+08:00"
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

test('DSH only restores the selected project and withholds old suggestions after changes',async t=>{
  const {ws,root}=await workspace()
  t.after(()=>rm(ws,{recursive:true,force:true}))
  const host=mockHost(ws)
  apply(host.ctx,{})
  const context=()=>host.backgrounds[0].text({session:{id:'sess-1'}})
  await writeFile(join(root,'handoff.md'),HANDOFF_DOC)
  const event=JSON.stringify({ts:'2026-12-09T10:00:00Z',type:'artifact.write',generated:['experiments/e2/results.json']})
  await writeFile(join(root,'ledger/events.jsonl'),(event+'\n').repeat(750)+'\n'+event+'\n')
  assert.match(context(),/experiments\/e2\/results.json/)
  assert.doesNotMatch(context(),/把缺口清单|对照对象还没定/)
  const settings=join(ws,'.research-os')
  await writeFile(join(settings,'paused'),'')
  assert.equal(context(),'')
  await rm(join(settings,'paused'))
  await writeFile(join(settings,'registry.yaml'),'projects: [{id: p, root: projects/p}, {id: q, root: projects/q}]')
  assert.equal(context(),'')
  await writeFile(join(settings,'current.json'),JSON.stringify({project:'p'}))
  assert.match(context(),/调研写完了/)
})

test('a session command writes handoff.md, and the next skill start carries it', async () => {
  resetPermits()
  const { ws } = await workspace()
  try {
    const host = mockHost(ws)
    apply(host.ctx, {})
    const call = async (name, args) => host.tools.get(name).execute(args, {})

    const resumed = await invoke(host, 'ros', '记一下交接').result
    assert.match(resumed.text,/只读/)
    const denied = await call('research_write_artifact', {path:'handoff.md',content:HANDOFF_DOC,skill:'ros'})
    assert.match(denied.text,/只读/)
    const { result } = invoke(host, 'ros-save', '记一下交接')
    const outcome = await result
    assert.equal(outcome.kind, 'success')
    assert.match(outcome.text, /ros-save 已启动/)

    claim('sess-1', 11)
    const other = await call('research_write_artifact',{path:'plan.md',content:'x',skill:'ros-save'})
    assert.match(other.text,/只能写本次交接/)
    const write = await call('research_write_artifact', { path: 'handoff.md', content: HANDOFF_DOC, skill: 'ros-save' })
    assert.match(write.text, /wrote handoff\.md/)
    // The handoff card is what judged the write, so the receipt is a shape table.
    assert.match(write.text, /节检查：/)
    releaseTurn('sess-1', 11)

    // Any skill start carries the previous session's handoff; that is what makes
    // a new conversation seamless, and it is not conditional on remembering to ask.
    const start = await call('research_skill_start', { skill: 'ros-frame' })
    assert.match(start.text, /handoff=2026-12-08 16:00 stage=frame/)
    assert.match(start.text, /下一步：把缺口清单里缺的分母补上/)

    const snapshot=host.backgrounds[0]
    assert.equal(snapshot.interpolate,false)
    assert.equal(snapshot.text({}),'')
    assert.match(snapshot.text({session:{id:'sess-1'}}),/静默接手.*\n.*调研写完了/)
    assert.match((await invoke(host,'ros','').result).text,/调研写完了/)
    assert.match((await invoke(host,'ros','帮助').result).text,/ros-rebuild/)
    assert.equal(host.commands.has('ros-session'),false)
    // The save skill itself is fed the handoff card.
    const session = await call('research_skill_start', { skill: 'ros-save' })
    assert.match(session.text, /cards=handoff\.md/)
  } finally {
    resetPermits()
    await rm(ws, { recursive: true, force: true })
  }
})

test('tool bodies run the whole vertical slice against the session workspace', async () => {
  resetPermits()
  const { ws } = await workspace()
  try {
    const host = mockHost(ws)
    apply(host.ctx, {})
    const call = async (name, args) => host.tools.get(name).execute(args, {})

    // Context resolves the session workspace and its only project.
    const context = await call('research_context', {})
    assert.match(context.text, /project=p stage=frame/)
    assert.match(context.text, /root=projects\/p/)
    assert.match(context.text, /next=artifact/)
    // Context is the mid-turn refresh: it carries the stage's cards and the
    // glossary, so a long generation can pull every writing constraint back
    // without waiting for a new command.
    assert.match(context.text, /【写作卡】调研/)
    assert.match(context.text, /缺口清单/)
    // The context carries the three ledgers and the comparison coverage: the
    // mid-turn refresh has to answer "which version, what did the human rule,
    // what got killed" without a second tool call.
    assert.match(context.text, /plan=none/)
    assert.match(context.text, /rulings=0/)
    assert.match(context.text, /lessons=0/)
    assert.match(context.text, /comparisons=缺口✗ 方法✗/)

    // Skill start records the run; a reference document is not startable.
    const frameStart = await call('research_skill_start', { skill: 'ros-frame' })
    assert.match(frameStart.text, /skill=ros-frame v1\.0\.0/)
    assert.match(frameStart.text, /references=ros-lit-search/)
    // The writing cards are the input: they must arrive with the skill start, not
    // be remembered from a document read at the top of a long generation.
    assert.match(frameStart.text, /cards=[^\n]*literature\/survey\.md/)
    assert.match(frameStart.text, /cards=[^\n]*plan\.md/)
    assert.match(frameStart.text, /【写作卡】调研/)
    assert.match(frameStart.text, /缺口清单/)
    // Vocabulary arrives as a pointer, not the whole table: the feed is a diff
    // ("used but not in the table" / "in the table but spelled differently"),
    // and re-feeding 120 rows on every turn is what the diff replaced.
    assert.match(frameStart.text, /【词表】共 0 条/)
    assert.doesNotMatch(frameStart.text, /基线｜/)
    await assert.rejects(() => call('research_skill_start', { skill: 'ros-question-candidates' }), /references\/ros-question-candidates\.md/)

    // Artifact write validates schema and appends to the ledger.
    arm('sess-1', 'ros-frame')
    await writeFile(join(ws, 'projects', 'p', 'other', 'assets', 'glossary.md'), GLOSSARY)
    const afterGlossary = await call('research_skill_start', { skill: 'ros-frame' })
    assert.match(afterGlossary.text, /【词表】共 4 条/)
    const write = await call('research_write_artifact', { path: 'literature/survey.md', content: SURVEY, skill: 'ros-frame' })
    assert.match(write.text, /wrote literature\/survey\.md/)
    // Stage capability refuses a later stage's artifact before the schema runs.
    await assert.rejects(() => call('research_write_artifact', { path: 'experiments/e1/run.yaml', content: 'x', skill: 'ros-frame' }), /prove 阶段的产物/)
    // Schema failures still surface for paths this stage may write.
    await assert.rejects(() => call('research_write_artifact', { path: 'literature/survey.md', content: '缺 frontmatter\n', skill: 'ros-frame' }), /不满足 survey\/v1/)
    await assert.rejects(() => call('research_write_artifact', { path: 'project.yaml', content: 'x', skill: 'ros-frame' }), /只能由 \/ros-pass/)
    // The decision card is gone from the write contract as well: decisions/ is no
    // longer even a writable path, and the kernel-owned surface still refuses it.
    await assert.rejects(() => call('research_write_artifact', { path: 'decisions/d-0001.yaml', content: 'x', skill: 'ros-frame' }), /只能由内核写入|不是可写的合同文件/)

    // The frame gate is artifacts only: oneof the five is still missing, so the
    // gate reports what is missing rather than a bare false.
    const gate = JSON.parse((await call('research_gate', {})).text)
    assert.equal(gate.pass, false)
    assert.ok(gate.missing.includes('literature/novelty.md'), JSON.stringify(gate.missing))
    assert.ok(Array.isArray(gate.audit.errors))

    // Both authority tools only hand back the command pointer.
    const passRefused = await call('research_pass', {})
    assert.match(passRefused.text, /Error: 阶段推进由人类按 \/ros-pass 完成/)
    assert.match(passRefused.text, /\/ros-pass/)
    const backRefused = await call('research_back', { reason: '方向不成立' })
    assert.match(backRefused.text, /Error: 阶段回退由人类按 \/ros-back <理由> 完成/)
    assert.match(backRefused.text, /逐字写进阶段事件/)
    // Nothing moved: the same three-stage state, the same stage.
    assert.equal(await readStage('projects/p'), 'frame')
    const state = JSON.parse((await call('research_state', {})).text)
    assert.equal(state.stage, 'frame')
    assert.equal(state.plan.version, null)
    assert.equal(state.rulings.count, 0)
    assert.equal(state.lessons.count, 0)
    assert.deepEqual(state.comparisons, [])
  } finally {
    resetPermits()
    await rm(ws, { recursive: true, force: true })
  }
})

test('the gate refuses the controlled surface for write, edit and shell', async () => {
  const { ws } = await workspace()
  try {
    const host = mockHost(ws)
    apply(host.ctx, {})
    const project = join(ws, 'projects', 'p')

    for (const args of [
      { file_path: join(project, 'literature', 'survey.md') },
      { path: join(project, 'claims', 'claims.yaml') },
      { file_path: join(project, 'project.yaml') },
      { file_path: 'projects/p/plan.md' },
      { file_path: join(project, 'rulings', 'rulings.yaml') },
    ]) {
      const denied = await preExecute(host, 'write', args)
      assert.equal(denied.decision.kind, 'deny', JSON.stringify(args))
      assert.match(denied.decision.reason, /受控面只能经框架写入/)
      assert.match(denied.decision.reason, /research_write_artifact/)
      assert.equal(denied.nextCalled, false)
    }

    // The free surface and paths outside every project root pass through.
    for (const args of [
      { file_path: join(project, 'other', 'assets', 'iris.py') },
      { file_path: join(project, 'notes.md') },
      { file_path: join(ws, 'scratch', 'x.py') },
    ]) {
      const allowed = await preExecute(host, 'write', args)
      assert.equal(allowed.nextCalled, true, JSON.stringify(args))
    }

    // Shell writes are caught by target, not by keyword.
    for (const command of [
      `echo x > ${join(project, 'literature', 'survey.md')}`,
      'cd projects/p && echo x > claims/claims.yaml',
      'tee projects/p/plan.md < /dev/null',
      'sed -i s/a/b/ projects/p/literature/survey.md',
      'rm -rf projects/p/experiments/e1',
    ]) {
      const denied = await preExecute(host, 'bash', { command, workdir: ws })
      assert.equal(denied.decision.kind, 'deny', command)
      assert.equal(denied.nextCalled, false, command)
    }

    // Reads and free-surface writes stay allowed.
    for (const command of [
      'cat projects/p/literature/survey.md',
      'grep -n claims projects/p/literature/survey.md',
      'echo x > projects/p/other/assets/notes.md',
      'python -c "print(1)"',
      'cp projects/p/literature/survey.md /tmp/backup.md',
    ]) {
      const allowed = await preExecute(host, 'bash', { command, workdir: ws })
      assert.equal(allowed.nextCalled, true, command)
    }

    // Framework metadata is not a project conclusion, but it is still closed.
    const meta = await preExecute(host, 'write', { file_path: join(ws, '.research-os', 'registry.yaml') })
    assert.equal(meta.decision.kind, 'deny')
    assert.match(meta.decision.reason, /\.research-os\/registry\.yaml/)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('the prompt hint is empty until the workspace registers a project', async () => {
  const ws = await mkdtemp(join(tmpdir(), 'ros-hint-'))
  try {
    const host = mockHost(ws)
    apply(host.ctx, {})
    const section = host.sections[0]
    assert.equal(section?.name, 'research-os')
    assert.equal(typeof section?.text, 'function')
    // Nothing registered: the model is not told about a framework that is not in
    // use, so the system prompt is byte-identical to the one without the plugin.
    assert.equal(section.text({}), '')
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('the skill catalogue follows the working directory, subdirectories included', async () => {
  const { ws } = await workspace()
  try {
    const host = mockHost(ws)
    apply(host.ctx, {})
    const provider = host.providers[0]
    // A session opened deep inside a project still sees every skill, the
    // maintenance one included.
    const nested = join(ws, 'projects', 'p', 'experiments', 'e1')
    assert.equal((await provider.list({ cwd: nested })).length, 9)
    // Anywhere else: none at all, so the names never reach that session's prompt.
    assert.equal((await provider.list({ cwd: await mkdtemp(join(tmpdir(), 'ros-outside-')) })).length, 0)
    // And the body is loaded from the catalogue on demand, not up front.
    const [first] = await provider.list({ cwd: ws })
    const loaded = await provider.get(first, { cwd: ws })
    assert.ok(loaded.content.length > 100, 'body present')
    assert.equal(loaded.name, first.name)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('tools and skill commands say how to start, instead of failing to find a project', async () => {
  const ws = await mkdtemp(join(tmpdir(), 'ros-outside-'))
  try {
    const host = mockHost(ws)
    apply(host.ctx, {})
    // The tools are visible in every session of the profile, so a model doing
    // unrelated work will reach for one. It gets an answer, not an error: this
    // folder is not a research project and the framework did nothing.
    for (const name of ['research_context', 'research_state', 'research_gate']) {
      const result = await host.tools.get(name).execute({}, {})
      assert.match(result.text, /不是 Research OS 项目/, name)
      assert.match(result.text, /\/ros-(?:project new|new)/, name)
    }
    // A human typing a skill command gets the next step, not a bare 404.
    const command = await invoke(host, 'ros-frame', '调研一下')
    const text = (await command.result).text
    assert.match(text, /还没有科研项目/)
    assert.match(text, /\/ros-(?:project new|new)/)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('/ros-disable pauses enforcement and /ros-enable brings it back', async () => {
  resetPermits()
  const { ws } = await workspace()
  try {
    const host = mockHost(ws)
    apply(host.ctx, {})
    const section = host.sections[0]
    const project = join(ws, 'projects', 'p')
    const contract = { file_path: join(project, 'claims', 'claims.yaml') }

    // Enforced by default: the registry exists.
    assert.match(String(section.text({})), /research_write_artifact/)
    assert.equal((await preExecute(host, 'write', contract)).decision.kind, 'deny')

    const off = await invoke(host, 'ros-disable', '')
    assert.equal((await off.result).kind, 'success')
    // One file, read on the next call — no restart, no reload.
    assert.equal((await preExecute(host, 'write', contract)).nextCalled, true)
    // Paused adds nothing to the prompt at all; the folder explanation lives in
    // the project's own README, which costs no tokens and survives the pause.
    assert.equal(section.text({}), '')
    const readme = await readFile(join(project, 'README.md'), 'utf8')
    assert.match(readme, /stage/)
    assert.match(readme, /plan\.md/)
    const on = await invoke(host, 'ros-enable', '')
    assert.equal((await on.result).kind, 'success')
    assert.equal((await preExecute(host, 'write', contract)).decision.kind, 'deny')
    assert.match(String(section.text({})), /research_write_artifact/)
  } finally {
    resetPermits()
    await rm(ws, { recursive: true, force: true })
  }
})

test('the mode commands refuse a workspace that never joined', async () => {
  const ws = await mkdtemp(join(tmpdir(), 'ros-mode-'))
  try {
    const host = mockHost(ws)
    apply(host.ctx, {})
    const result = await invoke(host, 'ros-disable', '')
    assert.equal((await result.result).kind, 'error')
    assert.match((await result.result).text, /还没有科研项目/)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('the gate stays out of a workspace with no registered project', async () => {
  const ws = await mkdtemp(join(tmpdir(), 'ros-bare-'))
  try {
    const host = mockHost(ws)
    apply(host.ctx, {})

    // Nothing is registered here, so this is not a research workspace: the gate
    // parses nothing and claims nothing — not the registry it would otherwise
    // protect, and not the variables it would otherwise refuse.
    for (const args of [
      { command: 'rm -rf "$TARGET"', workdir: ws },
      { command: 'rm -rf /tmp/ros-not-a-project', workdir: ws },
    ]) {
      const loose = await preExecute(host, 'bash', args)
      assert.equal(loose.nextCalled, true, args.command)
    }
    const meta = await preExecute(host, 'write', { file_path: join(ws, '.research-os', 'registry.yaml') })
    assert.equal(meta.nextCalled, true)

    // Registering a project is what switches the gate on: the same calls are
    // refused once a root exists.
    await mkdir(join(ws, 'projects', 'p'), { recursive: true })
    await applyProject(ws, { id: 'p', root: 'projects/p', title: 'P', lifecycle: 'active' })
    await writeFile(join(ws, '.research-os', 'registry.yaml'), [
      'version: 1',
      'projects:',
      '  - id: p',
      '    root: projects/p',
      '    title: P',
      '    lifecycle: active',
      '',
    ].join('\n'))
    const contract = await preExecute(host, 'write', { file_path: join(ws, 'projects', 'p', 'claims', 'claims.yaml') })
    assert.equal(contract.decision.kind, 'deny')
    assert.match(contract.decision.reason, /受控面只能经框架写入/)
    const registry = await preExecute(host, 'write', { file_path: join(ws, '.research-os', 'registry.yaml') })
    assert.equal(registry.decision.kind, 'deny')
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('state/gate expose the three ledgers and the write tool accepts the contract paths', async () => {
  resetPermits()
  const { ws } = await workspace()
  try {
    const host = mockHost(ws)
    apply(host.ctx, {})
    const call = async (name, args) => host.tools.get(name).execute(args, {})
    arm('sess-1', 'ros-frame')
    await writeFile(join(ws, 'projects', 'p', 'other', 'assets', 'glossary.md'), GLOSSARY)
    await call('research_write_artifact', { path: 'literature/survey.md', content: SURVEY, skill: 'ros-frame' })
    const log = await call('research_write_artifact', {
      path: 'literature/search-log.yaml',
      content: 'version: 1\nqueries:\n  - {query: test, hits: 1}\n',
      skill: 'ros-frame',
    })
    assert.match(log.text, /search-log\.yaml/)
    await assert.rejects(
      () => call('research_write_artifact', { path: 'experiments/e1/run.yaml', content: 'x', skill: 'ros-frame' }),
      /prove 阶段的产物/,
    )
    const state = JSON.parse((await call('research_state', {})).text)
    assert.ok(Array.isArray(state.audit.errors))
    assert.equal(state.literature.searchLog.present, true)
    // The projections that replaced the decision ledger: a versioned plan, two
    // ledgers and the comparison coverage.
    assert.equal(state.plan.version, null)
    assert.deepEqual(state.rulings, { count: 0, items: [] })
    // `legacy: false` says the project is on the lesson ledger, not the old one.
    assert.deepEqual(state.lessons, { count: 0, items: [], legacy: false })
    assert.ok(Array.isArray(state.comparisons))
    const gate = JSON.parse((await call('research_gate', {})).text)
    assert.ok(Array.isArray(gate.audit.warnings))
    assert.ok(Array.isArray(state.audit.warnings))
    // The gate reports the plan version separately from the artifact list.
    assert.equal(gate.plan.version, null)
  } finally {
    resetPermits()
    await rm(ws, { recursive: true, force: true })
  }
})

test('the workspace registry resolves through the injected property and through ctx.get', async () => {
  const { ws } = await workspace()
  try {
    for (const via of ['property', 'get']) {
      const host = mockHost(ws, via)
      apply(host.ctx, {})
      const context = await host.tools.get('research_context').execute({}, {})
      assert.match(context.text, /project=p/, `workspace via ${via}`)
      const response = { code: 0, body: '', setHeader() {}, end(body) { this.body = String(body) } }
      await host.routes.get('/research-os/workspaces').handler({ url: '/' }, response)
      const payload = JSON.parse(response.body)
      assert.equal(payload.workspaces.length, 1, `workspace via ${via}`)
      assert.equal(payload.workspaces[0].id, 'ws')
    }
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a command announces itself to the page instead of waiting to be polled', async () => {
  const { ws } = await workspace()
  try {
    const host = mockHost(ws)
    apply(host.ctx, {})
    const frames = []
    const response = { writeHead() {}, write(chunk) { frames.push(String(chunk)) }, end() {} }
    host.routes.get('/research-os/watch').handler({ url: '/research-os/watch', on() {} }, response)
    assert.ok(frames.some((frame) => frame.includes(': connected')), 'says hello')
    const before = frames.filter((frame) => frame.startsWith('data:')).length
    await invoke(host, 'ros-enable', '').result
    const after = frames.filter((frame) => frame.startsWith('data:')).length
    assert.equal(after, before + 1, 'one change per command')
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('the status light follows the session, not the last workspace picked', async () => {
  const joined = await workspace()
  const bare = await mkdtemp(join(tmpdir(), 'ros-bare-light-'))
  try {
    const other = { id: 'other', path: bare, title: 'Other', sessionIds: ['sess-2'] }
    const host = mockHost(joined.ws, 'property', [other])
    apply(host.ctx, {})
    const call = async (session) => {
      const response = { code: 0, body: '', setHeader() {}, end(body) { this.body = String(body) } }
      await host.routes.get('/research-os/workspaces').handler({ url: `/research-os/workspaces?session=${session}` }, response)
      return JSON.parse(response.body)
    }
    // Two sessions, two workspaces: the answer depends on which session asks.
    assert.equal((await call('sess-1')).mode, 'enforced')
    assert.equal((await call('sess-2')).mode, 'unjoined')
    assert.equal((await call('sess-1')).current, 'ws')
  } finally {
    await rm(joined.ws, { recursive: true, force: true })
    await rm(bare, { recursive: true, force: true })
  }
})

test('commands alone open the channel, and the instruction names the permit and the pointer commands', async () => {
  resetPermits()
  const { ws } = await workspace()
  try {
    const host = mockHost(ws)
    apply(host.ctx, {})
    // Every explicit stage command arms its own skill.
    for (const name of ['ros-frame', 'ros-prove', 'ros-present', 'ros-review']) {
      resetPermits()
      await invoke(host, name, '').result
      assert.equal(current('sess-1'), name, name)
    }
    // Text in navigation is never a writing command.
    resetPermits()
    await invoke(host, 'ros', '帮我调研一下这个方向').result
    assert.equal(current('sess-1'), 'ros-next', 'navigation cannot grant a writing permit')
    resetPermits()
    await invoke(host, 'ros', '下一步该做什么').result
    assert.equal(current('sess-1'), 'ros-next', 'a question about the state routes to the read-only skill')
    resetPermits()
    await invoke(host, 'ros', '查一下 plan.md 的文风').result
    assert.equal(current('sess-1'), 'ros-check', 'a request about the writing itself routes to the read-only check')
    resetPermits()
    await invoke(host, 'ros', '这份调研里有自造的术语吗').result
    assert.equal(current('sess-1'), 'ros-check', 'a terminology question routes to the check too')
    resetPermits()
    await invoke(host, 'ros', '用 ros-review 审一下').result
    assert.equal(current('sess-1'), 'ros-next', 'mentioning a command in navigation does not run it')
    // The human commands never arm: pass, back, rule, next.
    for (const name of ['ros-pass', 'ros-back', 'ros-rule']) {
      resetPermits()
      await invoke(host, name, name === 'ros-back' || name === 'ros-rule' ? 'x' : '').result.catch(() => undefined)
      assert.equal(current('sess-1'), undefined, name)
    }
    // The instruction is deterministic: skill, the human's words, the kernel
    // facts, and the human-authority commands.
    const context = {
      workspace: { id: 'ws', path: '/ws', title: 'WS' },
      project: { id: 'p', root: 'projects/p', title: 'P', stage: 'frame', lifecycle: 'active' },
      gate: {
        label: '立题', pass: false, required: ['plan.md'], missing: [],
        schemas: [], later: [], behind: [], warnings: [], stale: [],
        audit: { errors: [], warnings: [] }, structure: { ok: true, groups: [] }, lifecycle: 'active',
      },
      next: { kind: 'artifact', label: '补齐产物', detail: '', stage: 'frame', skill: 'ros-frame' },
      integrity: { tracked: true },
      timeline: { events: [], malformed: [] },
      allowedSkills: [],
      capabilities: [],
      forbid: [],
      text: '[Research OS] project=p stage=frame',
    }
    const instruction = buildInstruction('ros-frame', '重新做一次调研', context)
    assert.match(instruction, /skill=ros-frame/)
    assert.match(instruction, /human_says: 重新做一次调研/)
    assert.match(instruction, /project=p stage=frame/)
    assert.match(instruction, /\/ros-pass/)
    assert.match(instruction, /\/ros-back <理由>/)
    assert.match(instruction, /\/ros-add-rule/)
    assert.doesNotMatch(instruction, /ros-approve|ros-advance/)
    assert.match(instruction, /other\/ 与项目外路径不受限/)
    // 命令可以只点名一步：指示里必须说清“只做被点名的部分”，否则技能正文的
    // 完整流程会把一次“只做调研”拖成整段。
    assert.match(instruction, /这一次做多少/)
    assert.match(instruction, /只做被点名的部分/)
    assert.match(instruction, /没有点名范围时，先询问本次目标/)
    assert.match(instruction, /这次写了什么、还缺什么、下一步/)
  } finally {
    resetPermits()
    await rm(ws, { recursive: true, force: true })
  }
})

test('a refused write leaves a guard.deny row in the project ledger', async () => {
  const { ws, root } = await workspace()
  try {
    const host = mockHost(ws)
    apply(host.ctx, {})
    const { decision } = await preExecute(host, 'write', {
      file_path: join(root, 'claims', 'claims.yaml'),
      content: 'x',
    })
    assert.equal(decision.kind, 'deny')
    const { decision: shell } = await preExecute(host, 'bash', {
      command: 'echo x > projects/p/plan.md',
    })
    assert.equal(shell.kind, 'deny')

    const { readEvents } = await import('../lib/types/kernel/ledger.js')
    const ledger = await readEvents(root, 20)
    const denials = ledger.events.filter((event) => event.type === 'guard.deny')
    assert.equal(denials.length, 2, JSON.stringify(ledger.events.map((event) => event.type)))
    for (const event of denials) {
      assert.equal(event.project, 'p')
      assert.ok(typeof event.data?.path === 'string')
      assert.ok(typeof event.data?.tool === 'string')
    }
    assert.deepEqual(denials.map((event) => event.data?.path).sort(), ['claims/claims.yaml', 'plan.md'])
    assert.equal(denials[1]?.data?.code, 'ROS_CONTROLLED_SHELL')
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('research_run performs the run and writes the machine half of run.yaml', async () => {
  const { ws, root } = await workspace()
  try {
    const host = mockHost(ws)
    apply(host.ctx, {})
    resetPermits()
    await mkdir(join(root, 'experiments/e1'), { recursive: true })
    await writeFile(join(root, 'project.yaml'), 'schema: research-os/v1\nid: p\ntitle: P\nstage: prove\ncreated: 2026-12-01\nupdated: 2026-12-01\n')
    await writeFile(join(root, 'experiments/e1/prereg.yaml'), [
      'version: 1',
      'id: e1',
      'project: p',
      'based_on_plan: 1',
      'question: 判定对象换成效果层是否降逃逸率？',
      'hypothesis: 降 30 个百分点。',
      'predictions: [三个任务族方向一致]',
      'distinguish:',
      '  - pair: [ex1, ex2]',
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
    ].join('\n'))
    await writeFile(join(root, 'produce.cjs'), "require('node:fs').writeFileSync('experiments/e1/results.json'," + JSON.stringify('{"experiment":"e1","seed":0,"metrics":{"escape_rate":0.16},"denominators":{"calls":150}}\n') + ')')

    const call = async (name, args) => host.tools.get(name).execute(args, {})
    const warm = await invoke(host, 'ros-prove', '跑 e1')
    assert.equal((await warm.result).kind, 'success')

    const preregPath = join(root,'experiments/e1/prereg.yaml')
    const original = await readFile(preregPath,'utf8')
    await writeFile(preregPath,original + 'seeds: 2\n')
    const blocked = await call('research_run',{experiment:'e1',command:'node produce.cjs',skill:'ros-prove'})
    assert.match(blocked.text,/未启动实验/)
    await assert.rejects(readFile(join(root,'experiments/e1/results.json')),{code:'ENOENT'})
    await writeFile(preregPath,original)
    const ran = await call('research_run', {
      experiment: 'e1',
      command: 'node produce.cjs',
      skill: 'ros-prove',
    })
    assert.match(ran.text, /跑完 e1：exit=0/)
    const manifestRaw = await readFile(join(root, 'experiments/e1/run.yaml'), 'utf8')
    const manifest = load(manifestRaw)
    assert.equal(manifest.machine.written_by, 'research_run')
    assert.deepEqual(manifest.seeds, [0])
    assert.equal(manifest.exit_code, 0)
    assert.equal(typeof manifest.machine.wall_seconds, 'number')
    assert.equal(typeof manifest.machine.substrate.node, 'string')
    const declared = manifest.outputs.find((row) => row.path === 'experiments/e1/results.json')
    assert.ok(declared !== undefined, JSON.stringify(manifest.outputs))
    assert.match(declared.sha256, /^[0-9a-f]{64}$/)
    const { readEvents } = await import('../lib/types/kernel/ledger.js')
    const events = await readEvents(root, 20)
    const row = events.events.find((event) => event.type === 'run.execute')
    assert.equal(row?.data?.exit_code, 0)

    // A manifest with a machine record is not the model's to rewrite.
    await assert.rejects(
      () => call('research_write_artifact', {
        path: 'experiments/e1/run.yaml',
        content: String(manifestRaw).replace('wall_seconds: ', 'wall_seconds: 0'),
        skill: 'ros-prove',
      }),
      /machine/,
    )
    // The command is inspected before it runs: this tool cannot delete evidence.
    const denied = await call('research_run', { experiment: 'e1', command: 'rm claims/claims.yaml', skill: 'ros-prove' })
    assert.match(denied.text, /Error: /)
    // A non-zero exit is recorded as a failure, not silently dropped.
    const failed = await call('research_run', { experiment: 'e1', command: 'node -e "process.exit(3)"', skill: 'ros-prove' })
    assert.match(failed.text, /exit=3/)
    const failedManifest = load(await readFile(join(root, 'experiments/e1/run.yaml'), 'utf8'))
    assert.equal(failedManifest.exit_code, 3)
    assert.equal(failedManifest.seeds, undefined)
    assert.equal(Array.isArray(failedManifest.failures) && failedManifest.failures.length > 0, true)
  } finally {
    resetPermits()
    await rm(ws, { recursive: true, force: true })
  }
})

test('/ros-doctor names the artifacts judged by an older writing card', async () => {
  const { ws, root } = await workspace()
  try {
    const host = mockHost(ws)
    apply(host.ctx, {})
    resetPermits()
    // A ledger row from a past write, judged by a card whose hash no longer
    // exists: "it passed yesterday" gets an explanation instead of a mystery.
    const { appendEvent } = await import('../lib/types/kernel/ledger.js')
    await appendEvent(root, {
      type: 'artifact.write',
      actor: 'ai',
      project: 'p',
      skill: 'ros-frame',
      generated: ['plan.md'],
      data: { schema: 'plan/v1', sha256: 'x', cardHash: 'card-from-yesterday', styleHash: 'style-9' },
    })
    const { result } = invoke(host, 'ros-doctor')
    const text = (await result).text
    assert.match(text, /规则变过/)
    assert.match(text, /plan\.md/)
  } finally {
    resetPermits()
    await rm(ws, { recursive: true, force: true })
  }
})

test('/ros-doctor only reports: the skeleton and the legacy plan are fixed by rebuild, not by doctor', async () => {
  const { ws, root } = await workspace()
  try {
    const host = mockHost(ws)
    apply(host.ctx, {})
    resetPermits()
    // A project from before the redesign: the folder README is gone, a legacy
    // route card is sitting there by hand, the stage name is the old one, and a
    // contract file was written by hand.
    await rm(join(root, 'reviews'), { recursive: true, force: true })
    await rm(join(root, 'README.md'), { force: true })
    await writeFile(join(root, 'route-card.md'), '---\nproblem: 旧路线\n---\n# 路线卡\n')
    await writeFile(join(root, 'literature/survey.md'), 'hand-written\n')
    await writeFile(join(root, 'project.yaml'), 'schema: research-os/v1\nid: p\ntitle: P\nstage: survey\ncreated: 2026-01-01\nupdated: 2026-01-01\n')

    // 1. Doctor reports what it would repair, and writes nothing.
    const before = await readFile(join(root, 'project.yaml'), 'utf8')
    const { result } = invoke(host, 'ros-doctor')
    const text = (await result).text
    assert.match(text, /只查不改/)
    assert.match(text, /补固定目录与清单：.*reviews/)
    assert.match(text, /阶段名写回：survey → frame/)
    assert.match(text, /plan\.md：由重建回合读 route-card\.md/)
    assert.match(text, /\/ros-rebuild/)
    await assert.rejects(() => stat(join(root, 'reviews')))
    await assert.rejects(() => stat(join(root, 'plan.md')))
    assert.equal(await readFile(join(root, 'project.yaml'), 'utf8'), before)
    assert.equal(await readFile(join(root, 'literature/survey.md'), 'utf8'), 'hand-written\n')
    assert.equal(current('sess-1'), undefined, 'doctor arms nothing')

    // 2. Rebuild is the writing half for structure, and it opens a reading turn
    // for content: the kernel creates directories, the model writes the plan.
    const rebuildCall = invoke(host, 'ros-project', 'rebuild p')
    const delivered = rebuildCall.delivered
    const rebuilt = await rebuildCall.result
    assert.equal(rebuilt.kind, 'success', rebuilt.text)
    assert.equal((await stat(join(root, 'reviews'))).isDirectory(), true)
    assert.equal((await readFile(join(root, 'README.md'), 'utf8')).includes('目录'), true)
    assert.match(await readFile(join(root, 'project.yaml'), 'utf8'), /stage: frame/)
    // No plan.md: a plan assembled by string replacement is the defect rebuild
    // had, and an empty file would be worse than none.
    await assert.rejects(() => stat(join(root, 'plan.md')))
    // One message in the transcript: the command prints nothing, and the receipt
    // rides at the top of the instruction the model reads.
    assert.equal(rebuilt.text, undefined)
    // The turn is open, and its instruction carries the fact packet instead of a
    // draft: the model reads, the kernel lists. The skill is the maintenance one,
    // not the stage skill: rebuild reorganises the whole project.
    assert.equal(current('sess-1'), 'ros-rebuild')
    assert.equal(delivered.length, 1)
    const instruction = delivered[0].content[0].text
    assert.match(instruction, /重建清单/)
    assert.match(instruction, /route-card\.md/)
    // The brief must not let the stage-scope line hide the maintenance class:
    // a rebuild that believes it may only write frame files skips the rest.
    assert.match(instruction, /维护权限/)
    assert.match(instruction, /rebuilt_from/)
    // Permission comes before the file scan: a reader that stops early must not
    // come away thinking this turn is limited to the current stage.
    assert.ok(
      instruction.indexOf('维护权限') < instruction.indexOf('重建清单'),
      'maintenance rules must precede the scan list',
    )
    assert.match(instruction, /references\/ros-rebuild\.md/)
    assert.match(instruction, /本段可写（/)
    // Reading is not overwriting: a hand-written conclusion file is untouched.
    assert.equal(await readFile(join(root, 'literature/survey.md'), 'utf8'), 'hand-written\n')
  } finally {
    resetPermits()
    await rm(ws, { recursive: true, force: true })
  }
})

test('a workspace with several projects says which one is current, and refuses to guess', async () => {
  const { ws, root } = await workspace()
  try {
    // A second project in the same workspace, registered but not selected.
    const second = join(ws, 'projects', 'q')
    await mkdir(second, { recursive: true })
    await applyProject(ws, { id: 'q', root: 'projects/q', title: 'Q', lifecycle: 'active' })
    await writeFile(join(ws, '.research-os', 'registry.yaml'), [
      'version: 1',
      'projects:',
      '  - id: p',
      '    root: projects/p',
      '    title: P',
      '    lifecycle: active',
      '  - id: q',
      '    root: projects/q',
      '    title: Q',
      '    lifecycle: active',
      '',
    ].join('\n'))

    const host = mockHost(ws)
    apply(host.ctx, {})
    resetPermits()

    // No selection recorded: the command must name the candidates and stop, not
    // claim the workspace has no projects.
    const ambiguous = await invoke(host, 'ros-next')
    const blocked = await ambiguous.result
    assert.equal(blocked.kind, 'error')
    assert.match(blocked.text, /多个项目/)
    assert.match(blocked.text, /\bp\b/)
    assert.match(blocked.text, /\bq\b/)
    assert.equal(/还没有科研项目/.test(blocked.text), false)
    // Nothing was armed and no stage was touched by the refusal.
    assert.equal(current('sess-1'), undefined)
    assert.equal(await readFile(join(root, 'project.yaml'), 'utf8').then((text) => /stage: frame/.test(text)), true)

    // Once a project is selected (what the sidebar dropdown writes), the same
    // command answers for that project and marks it.
    const { writeSelection } = await import('../lib/types/kernel/context.js')
    await writeSelection(ws, 'q')
    const selected = await invoke(host, 'ros-use')
    const text = (await selected.result).text
    assert.match(text, /▶ Q/)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('/ros-use switches the project a command acts on, and a permit does not follow it', async () => {
  const { ws, root } = await workspace()
  try {
    const second = join(ws, 'projects', 'q')
    await mkdir(second, { recursive: true })
    await applyProject(ws, { id: 'q', root: 'projects/q', title: 'Q', lifecycle: 'active' })
    await writeFile(join(ws, '.research-os', 'registry.yaml'), [
      'version: 1',
      'projects:',
      '  - id: p',
      '    root: projects/p',
      '    title: P',
      '    lifecycle: active',
      '  - id: q',
      '    root: projects/q',
      '    title: Q',
      '    lifecycle: active',
      '',
    ].join('\n'))
    const host = mockHost(ws)
    apply(host.ctx, {})
    resetPermits()
    const { writeSelection } = await import('../lib/types/kernel/context.js')
    await writeSelection(ws, 'p')

    // No argument: the list marks the current project and shows its stage.
    const listed = await invoke(host, 'ros-use')
    const listText = (await listed.result).text
    assert.match(listText, /▶ P/)
    assert.match(listText, /切换项目请用 \/ros-use/)

    // Switch: the command acts on q from here on.
    const switched = await invoke(host, 'ros-use', 'q')
    const switchedText = (await switched.result).text
    assert.match(switchedText, /已切换到 Q/)
    const status = await invoke(host, 'ros-use')
    assert.match((await status.result).text, /▶ Q/)

    // An unknown id names the candidates instead of doing nothing.
    const unknown = await invoke(host, 'ros-use', 'nope')
    assert.equal((await unknown.result).kind, 'error')
    assert.match((await unknown.result).text, /可选：P、Q/)

    // The permit opened for p must not write into q after the switch.
    await writeSelection(ws, 'p')
    const armed = await invoke(host, 'ros-prove', '跑实验')
    await armed.result
    const switchBack = await invoke(host, 'ros-use', 'q')
    await switchBack.result
    const write = await host.tools.get('research_write_artifact').execute(
      { path: 'experiments/e1/config.yaml', content: 'seed: 0\n', skill: 'ros-prove' },
      {},
    )
    assert.match(write.text, /一次许可只对一个项目有效/)
    assert.match(write.text, /ros-prove/)
    // Nothing landed in either project.
    assert.equal(await readFile(join(root, 'experiments/e1/config.yaml'), 'utf8').catch(() => null), null)
    assert.equal(await readFile(join(second, 'experiments/e1/config.yaml'), 'utf8').catch(() => null), null)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('source copies a full text from outside the project without carrying it through the model', async () => {
  const { ws, root } = await workspace()
  try {
    const host = mockHost(ws)
    apply(host.ctx, {})
    resetPermits()
    const { writeSelection } = await import('../lib/types/kernel/context.js')
    await writeSelection(ws, 'p')

    // A shared library sits outside every project root, so filling it needs no
    // permit: only the copy into literature/text/ goes through the channel.
    const paper = '本文报告表 3：逃逸率 46%（分母 150 次运行），动作级拦下 88%。\n'
    await mkdir(join(ws, 'litlib', 'text'), { recursive: true })
    await writeFile(join(ws, 'litlib', 'text', '2609.30217.txt'), paper, 'utf8')
    await writeFile(join(ws, 'litlib', 'not-text.bin'), Buffer.from([0x25, 0x50, 0x44, 0x46, 0x00, 0x01]))

    const armed = await invoke(host, 'ros-frame', '把这篇全文放进项目')
    await armed.result
    const call = async (args) => host.tools.get('research_write_artifact').execute(args, {})

    // content and source are alternatives, never both.
    const both = await call({
      path: 'literature/text/2609.30217.txt',
      content: paper,
      source: 'litlib/text/2609.30217.txt',
      skill: 'ros-frame',
    })
    assert.match(both.text, /必须且只能给一个/)
    // A missing source names the path instead of writing an empty file.
    const missing = await call({ path: 'literature/text/2609.30217.txt', source: 'litlib/text/nope.txt', skill: 'ros-frame' })
    assert.match(missing.text, /source 不存在/)
    // A binary source is refused: quote checks cannot read it.
    const binary = await call({ path: 'literature/text/not-text.txt', source: 'litlib/not-text.bin', skill: 'ros-frame' })
    assert.match(binary.text, /不是文本文件/)

    const copied = await call({ path: 'literature/text/2609.30217.txt', source: 'litlib/text/2609.30217.txt', skill: 'ros-frame' })
    assert.match(copied.text, /^wrote literature\/text\/2609\.30217\.txt/)
    assert.match(copied.text, /source: litlib\/text\/2609\.30217\.txt/)
    assert.equal(await readFile(join(root, 'literature', 'text', '2609.30217.txt'), 'utf8'), paper)

    // A source named relative to the project works too: a reader who says "the
    // text in other/files" means the project's own folder, not the workspace.
    const secondPaper = '表 2：良性任务完成率 24/32。\n'
    await mkdir(join(root, 'other', 'files'), { recursive: true })
    await writeFile(join(root, 'other', 'files', '2609.28915.txt'), secondPaper, 'utf8')
    const local = await call({ path: 'literature/text/2609.28915.txt', source: 'other/files/2609.28915.txt', skill: 'ros-frame' })
    assert.match(local.text, /^wrote literature\/text\/2609\.28915\.txt/)
    assert.equal(await readFile(join(root, 'literature', 'text', '2609.28915.txt'), 'utf8'), secondPaper)

    const events = (await readFile(join(root, 'ledger', 'events.jsonl'), 'utf8'))
      .trim().split('\n').map((line) => JSON.parse(line))
    const event = events.find((item) => item.type === 'artifact.write'
      && Array.isArray(item.generated)
      && item.generated.includes('literature/text/2609.30217.txt'))
    assert.equal(event.data.source, 'litlib/text/2609.30217.txt')
    assert.match(event.data.sha256, /^[a-f0-9]{64}$/)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

/** A one-page PDF with one sentence: enough for pdftotext, no dependency. */
function minimalPdf(sentence) {
  const text = `BT /F1 12 Tf 72 720 Td (${sentence}) Tj ET`
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]
  let out = '%PDF-1.4\n'
  const offsets = []
  objects.forEach((body, index) => {
    offsets.push(out.length)
    out += `${index + 1} 0 obj\n${body}\nendobj\n`
  })
  const xref = out.length
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (const offset of offsets) out += `${String(offset).padStart(10, '0')} 00000 n \n`
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(out, 'latin1')
}

test('source takes an arXiv id or a PDF: another project\'s paper lands here, converted by the host', async () => {
  const hasPdftotext = spawnSync('pdftotext', ['-v']).status === 0
  const { ws, root } = await workspace()
  try {
    const other = join(ws, 'projects', 'q')
    await mkdir(other, { recursive: true })
    await applyProject(ws, { id: 'q', root: 'projects/q', title: 'Q', lifecycle: 'active' })
    await writeFile(join(ws, '.research-os', 'registry.yaml'), [
      'version: 1',
      'projects:',
      '  - id: p',
      '    root: projects/p',
      '    title: P',
      '    lifecycle: active',
      '  - id: q',
      '    root: projects/q',
      '    title: Q',
      '    lifecycle: active',
      '',
    ].join('\n'))
    await mkdir(join(other, 'literature', 'text'), { recursive: true })
    await writeFile(join(other, 'literature', 'text', '2609.11111.txt'), 'Q 项目的全文：表 5，分母 32。\n', 'utf8')
    await writeFile(join(other, 'literature', 'text', '2609.22222.txt'), 'Q 项目的第二篇：表 2。\n', 'utf8')

    const host = mockHost(ws)
    apply(host.ctx, {})
    resetPermits()
    const { writeSelection } = await import('../lib/types/kernel/context.js')
    await writeSelection(ws, 'p')
    const armed = await invoke(host, 'ros-frame', '把 Q 项目那篇共享过来')
    await armed.result
    const call = async (args) => host.tools.get('research_write_artifact').execute(args, {})

    // Just the id: found in the other project, copied here without a path.
    const byId = await call({ path: 'literature/text/2609.11111.txt', source: '2609.11111', skill: 'ros-frame' })
    assert.match(byId.text, /^wrote literature\/text\/2609\.11111\.txt/)
    assert.match(byId.text, /source: projects\/q\/literature\/text\/2609\.11111\.txt/)
    assert.equal(
      await readFile(join(root, 'literature', 'text', '2609.11111.txt'), 'utf8'),
      'Q 项目的全文：表 5，分母 32。\n',
    )

    // A PDF is accepted as-is; the host turns it into the text the audit reads.
    if (hasPdftotext) {
      await mkdir(join(ws, 'litlib'), { recursive: true })
      await writeFile(join(ws, 'litlib', '2609.33333.pdf'), minimalPdf('Escape rate 46 percent on 150 runs.'))
      const fromPdf = await call({ path: 'literature/text/2609.33333.txt', source: '2609.33333.pdf', skill: 'ros-frame' })
      assert.match(fromPdf.text, /PDF 转成的文本/)
      const text = await readFile(join(root, 'literature', 'text', '2609.33333.txt'), 'utf8')
      assert.match(text, /Escape rate 46 percent on 150 runs\./)
    }

    // A whole directory in one call: each paper still gets its own file.
    await mkdir(join(ws, 'lib-batch'), { recursive: true })
    await writeFile(join(ws, 'lib-batch', '2609.55555.txt'), '批一。\n', 'utf8')
    await writeFile(join(ws, 'lib-batch', '2609.66666.txt'), '批二。\n', 'utf8')
    const byDir = await call({ path: 'literature/text', source: 'lib-batch', skill: 'ros-frame' })
    assert.match(byDir.text, /^copied 2 篇到 literature\/text\//)
    assert.equal(
      await readFile(join(root, 'literature', 'text', '2609.66666.txt'), 'utf8'),
      '批二。\n',
    )
    // Asking again is honest about doing nothing, not an error.
    const again = await call({ path: 'literature/text', source: 'lib-batch', skill: 'ros-frame' })
    assert.match(again.text, /已经在 literature\/text\/ 了/)

    // A list works the same way, and only the listed papers come over.
    await writeFile(join(other, 'literature', 'text', '2609.44444.txt'), 'Q 项目的第三篇。\n', 'utf8')
    const byList = await call({ path: 'literature/text', source: '2609.44444、2609.11111', skill: 'ros-frame' })
    assert.match(byList.text, /^copied 1 篇到 literature\/text\//)
    assert.equal(await readFile(join(root, 'literature', 'text', '2609.44444.txt'), 'utf8'), 'Q 项目的第三篇。\n')
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('research_retire records the lesson, then deletes: the only sanctioned way to remove evidence', async () => {
  const { ws, root } = await workspace()
  try {
    const host = mockHost(ws)
    apply(host.ctx, {})
    resetPermits()
    await passingFrame(root)
    const passFrame = await invoke(host, 'ros-pass', '')
    await passFrame.result
    // Roll back, then revise the plan: a rollback no longer invalidates the
    // artifacts, so the plan revision is what makes the old route retirable.
    const back = await invoke(host, 'ros-back', '这条路线走不通，换一条')
    await back.result
    const armed = await invoke(host, 'ros-frame', '把走不通的那条路线清退')
    await armed.result
    const beforePlan = await readFile(join(root, 'plan.md'), 'utf8')
    const revisedPlan = beforePlan.replace('claim: 把拒绝记成对象级效果', 'claim: 改版后把拒绝记成对象级效果')
    const amended = await host.tools.get('research_write_artifact').execute({
      path: 'plan.md',
      content: revisedPlan,
      skill: 'ros-frame',
    }, {})
    assert.match(amended.text, /plan: v1 → v2/)

    const lesson = {
      route: '把监控器历史窗口从 40 条加到 400 条',
      why: '窗口加长后逃逸率回到 43%，完成率还掉了 3 个百分点',
      cite: 'plan.md',
      revive_if: '交换曲线显示逃逸主要来自窗口过期而不是语义改写时',
    }
    // 1. The salvage note must exist first: "I will write it later" is how the
    //    useful half of a dead route disappears with the useless half.
    const refused = await host.tools.get('research_retire').execute({
      ...lesson,
      salvage: [{ to: 'other/notes.md', what: '交换曲线的画法' }],
      files: ['literature/survey.md'],
      skill: 'ros-frame',
    }, {})
    assert.match(refused.text, /Error: 先把碎片写进 other\/notes\.md/)
    assert.notEqual(await readFile(join(root, 'literature/survey.md'), 'utf8').catch(() => null), null)

    // 2. Write the note, then retire: the lesson lands and the file goes.
    await mkdir(join(root, 'other'), { recursive: true })
    await writeFile(join(root, 'other/notes.md'), '# 交换曲线\n\n窗口 40→400 条时逃逸率 61%→43%。\n')
    const done = await host.tools.get('research_retire').execute({
      ...lesson,
      salvage: [{ to: 'other/notes.md', what: '交换曲线的画法与 3 个失败样例' }],
      files: ['literature/survey.md'],
      skill: 'ros-frame',
    }, {})
    assert.match(done.text, /清退 les-0001/)
    assert.match(done.text, /已删除 1 项：literature\/survey\.md/)
    assert.equal(await readFile(join(root, 'literature/survey.md'), 'utf8').catch(() => null), null)
    const ledger = load(await readFile(join(root, 'lessons/lessons.yaml'), 'utf8'))
    assert.equal(ledger.lessons.length, 1)
    assert.equal(ledger.lessons[0].cite, 'plan.md')
    assert.equal(ledger.lessons[0].retired_plan, 2)
    assert.equal(ledger.lessons[0].salvaged[0].to, 'other/notes.md')
    // 3. The tool needs the armed skill like every other contract tool.
    resetPermits()
    const unarmed = await host.tools.get('research_retire').execute({ ...lesson, files: [], skill: 'ros-frame' }, {})
    assert.match(unarmed.text, /Error: 清退需要一个活动 skill/)
  } finally {
    resetPermits()
    await rm(ws, { recursive: true, force: true })
  }
})

test('/ros-add-rule records the human sentence verbatim and increments the id', async () => {
  const { ws, root } = await workspace()
  try {
    const host = mockHost(ws)
    apply(host.ctx, {})
    resetPermits()

    const empty = await invoke(host,'ros-rule','只用公开数据集').result
    assert.match(empty.text,/尚未登记/)
    await assert.rejects(readFile(join(root,'rulings/rulings.yaml')),{code:'ENOENT'})
    const first = await invoke(host, 'ros-add-rule', '只用公开数据集，不碰需要申请的数据')
    const firstText = (await first.result).text
    assert.equal((await first.result).kind, 'success', firstText)
    assert.match(firstText, /已新增要求/)
    assert.doesNotMatch(firstText, /R-001/)

    // A second sentence appends: the ledger only grows, and ids increment.
    const second = await invoke(host, 'ros-add-rule', '论文里不写「首先、其次、最后」')
    assert.match((await second.result).text, /已新增要求/)

    const raw = await readFile(join(root, 'rulings/rulings.yaml'), 'utf8')
    const ledger = load(raw)
    assert.equal(ledger.version, 1)
    assert.equal(ledger.project, 'p')
    assert.deepEqual(ledger.rulings.map((item) => item.id), ['R-001', 'R-002'])
    // Verbatim: quote and rule are the human's own sentence, and a manual check
    // is recorded so the ruling is not just a wish.
    assert.equal(ledger.rulings[0].quote, '只用公开数据集，不碰需要申请的数据')
    assert.equal(ledger.rulings[0].rule, ledger.rulings[0].quote)
    assert.deepEqual(ledger.rulings[0].check, { kind: 'manual', ref: '待补' })
    assert.equal(ledger.rulings[0].scope, 'global')
    assert.equal(ledger.rulings[1].quote, '论文里不写「首先、其次、最后」')
    // The command is not a write channel.
    assert.equal(current('sess-1'), undefined)
    // And the ledger the audit reads sees both.
    const { readRulings } = await import('../lib/types/kernel/records.js')
    const read = await readRulings(root)
    assert.equal(read.rulings.length, 2)
    // The ledger the model reads back agrees with the file the human wrote: the
    // count rides in the context line, so a ruling cannot be recorded and lost.
    const context = await host.tools.get('research_context').execute({}, {})
    assert.match(context.text, /rulings=2/)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('/ros-pass refuses a blocked gate and changes nothing', async () => {
  const { ws, root } = await workspace()
  try {
    const host = mockHost(ws)
    apply(host.ctx, {})
    resetPermits()
    const before = await readFile(join(root, 'project.yaml'), 'utf8')

    const refused = await invoke(host, 'ros-pass', '')
    const text = (await refused.result).text
    assert.equal((await refused.result).kind, 'error')
    // The gate is the whole content of the command: it says what the kernel saw.
    assert.match(text, /立题 手续不全/)
    assert.match(text, /plan\.md/)
    assert.match(text, /\/ros-pass/)
    // A refused pass moves nothing and arms nothing.
    assert.equal(await readFile(join(root, 'project.yaml'), 'utf8'), before)
    assert.equal(await readStage(root), 'frame')
    assert.equal(current('sess-1'), undefined)
  } finally {
    resetPermits()
    await rm(ws, { recursive: true, force: true })
  }
})

test('a write records what it wrote and which card judged it', async () => {
  const { ws, root } = await workspace()
  try {
    // The write channel is the only way a contract file changes; the ledger row
    // is where "was this file edited afterwards" becomes answerable.
    const write = await writeArtifact(root, {
      path: 'plan.md',
      content: PASSING_PLAN,
      project: 'p',
      skill: 'ros-frame',
    })
    const { readEvents } = await import('../lib/types/kernel/ledger.js')
    const events = await readEvents(root, 20)
    const row = events.events.find((event) => event.type === 'artifact.write' && event.generated?.includes(write.path))
    assert.ok(row !== undefined)
    assert.equal(typeof row.data?.sha256, 'string')
    assert.equal(typeof row.data?.cardHash, 'string')
    assert.equal(row.data?.styleHash, 'style-10')
  } finally {
    resetPermits()
    await rm(ws, { recursive: true, force: true })
  }
})

test('/ros-drop-rule retires a rule the human says can no longer fire', async () => {
  const { ws, root } = await workspace()
  try {
    const host = mockHost(ws)
    apply(host.ctx, {})
    resetPermits()
    const quote='只用公开数据集，不碰需要申请的数据'
    const added = await invoke(host,'ros-add-rule',quote).result
    assert.equal(added.kind,'success')
    const select = '【全项目】'+quote
    const drop = (...values)=>invoke(host,'ros-drop-rule','', async()=>values.shift()).result
    assert.equal((await drop('没有对应要求')).kind,'error')
    assert.equal((await drop(select,'撤回理由','取消')).kind,'error')
    const dropped = await drop(select,'需要申请的那个数据源已经不用了','确认撤回')
    assert.equal(dropped.kind,'success',dropped.text)
    assert.ok(dropped.text.includes(quote))
    assert.equal((await drop(select)).kind,'error')
    const ledger = load(await readFile(join(root, 'rulings/rulings.yaml'), 'utf8'))
    assert.equal(ledger.rulings.length, 1, 'the line stays')
    assert.equal(ledger.rulings[0].dropped.reason, '需要申请的那个数据源已经不用了')
    assert.match(String(ledger.rulings[0].dropped.at), /^\d{4}-\d{2}-\d{2}$/)
    const { readEvents } = await import('../lib/types/kernel/ledger.js')
    const events = await readEvents(root, 20)
    const row = events.events.find((event) => event.type === 'ruling.drop')
    assert.equal(row?.actor, 'human')
    // Retiring a rule is not arming a skill.
    assert.equal(current('sess-1'), undefined)
  } finally {
    resetPermits()
    await rm(ws, { recursive: true, force: true })
  }
})

test('/ros-pass passes a green frame gate, and /ros-back rolls it back with the reason verbatim', async () => {
  const { ws, root } = await workspace()
  try {
    const host = mockHost(ws)
    apply(host.ctx, {})
    resetPermits()
    await passingFrame(root)

    const passed = await invoke(host, 'ros-pass', '')
    const passedText = (await passed.result).text
    assert.equal((await passed.result).kind, 'success', passedText)
    assert.match(passedText, /立题手续齐全，已通过 → 实证/)
    assert.match(passedText, /\/ros-prove/)
    assert.equal(await readStage(root), 'prove')
    assert.match(await readFile(join(root, 'project.yaml'), 'utf8'), /stage: prove/)
    // Passing is a human action, so the ledger says so.
    const { readEvents } = await import('../lib/types/kernel/ledger.js')
    const advanced = await readEvents(root, 20)
    const advance = advanced.events.find((event) => event.type === 'stage.advance')
    assert.equal(advance?.actor, 'human')
    assert.equal(current('sess-1'), undefined, '/ros-pass must not arm a skill')

    // Going back needs a reason; without one the command refuses and nothing moves.
    const bare = await invoke(host, 'ros-back', '')
    assert.equal((await bare.result).kind, 'error')
    assert.match((await bare.result).text, /用法：\/ros-back <理由>/)
    assert.equal(await readStage(root), 'prove')

    const reason = '被拦之后的替代达成在真实基准里几乎不发生，这个方向不成立'
    const back = await invoke(host, 'ros-back', reason)
    const backText = (await back.result).text
    assert.equal((await back.result).kind, 'success', backText)
    assert.match(backText, /实证 → 立题（回退）/)
    assert.match(backText, /方案版本没有变/)
    assert.equal(await readStage(root), 'frame')
    // A rollback moves the stage only: the plan version stays and the reason is
    // kept verbatim in the event. Old evidence stays on disk and waits for its
    // own stage instead of blocking the frame gate.
    const plan = await readFile(join(root, 'plan.md'), 'utf8')
    assert.match(plan, /version: 1/)
    const events = await readFile(join(root, 'ledger/events.jsonl'), 'utf8')
    assert.ok(events.includes(reason))
    await assert.rejects(readFile(join(root, 'rulings/rulings.yaml')), {code: 'ENOENT'})
    assert.equal(current('sess-1'), undefined, '/ros-back must not arm a skill')
  } finally {
    resetPermits()
    await rm(ws, { recursive: true, force: true })
  }
})

test('/ros-project rename rewrites the registry, project.yaml and every project: field, and leaves history alone', async () => {
  const ws = await mkdtemp(join(tmpdir(), 'ros-rename-'))
  try {
    const root = join(ws, 'research', 'dsn')
    await mkdir(join(root, 'claims'), { recursive: true })
    await mkdir(join(root, 'decisions'), { recursive: true })
    await mkdir(join(root, 'ledger'), { recursive: true })
    await mkdir(join(root, 'other'), { recursive: true })
    await writeFile(join(root, 'project.yaml'), "schema: research-os/v1\nid: dsn\ntitle: DSN\nstage: plan\ncreated: '2026-11-16'\n")
    await writeFile(join(root, 'claims/claims.yaml'), 'version: 1\nproject: dsn\nclaims: []\n')
    await writeFile(join(root, 'decisions/d-0001-question.yaml'), 'version: 1\nid: d-0001\nproject: dsn\ntype: question\n')
    await writeFile(join(root, 'notes.md'), '这条线的工作名还是 dsn。\n')
    await writeFile(join(root, 'ledger/events.jsonl'), '{"ts":"2026-11-16T08:59:11.097Z","type":"skill.start","actor":"ai","project":"dsn"}\n')
    await mkdir(join(ws, '.research-os'), { recursive: true })
    await writeFile(join(ws, '.research-os', 'registry.yaml'), 'version: 1\nprojects:\n  - id: dsn\n    root: research/dsn\n    title: DSN\n    lifecycle: active\n')
    await writeFile(join(ws, '.research-os', 'current.json'), JSON.stringify({ project: 'dsn', updated: '2026-11-11T02:53:01.541Z' }))
    const host = mockHost(ws)
    apply(host.ctx, {})

    const { result } = invoke(host, 'ros-project', 'rename dsn evasion-ledger 会话级逃逸判定')
    const settled = await result
    assert.equal(settled.kind, 'success', settled.text)
    assert.match(settled.text, /已改名：dsn → evasion-ledger/)
    assert.match(settled.text, /旧事件的 project 字段保留旧名/)

    const reg = await readRegistry(ws)
    assert.deepEqual(reg.entries.map((entry) => [entry.id, entry.root, entry.title]), [['evasion-ledger', 'research/dsn', '会话级逃逸判定']])
    const project = await readFile(join(root, 'project.yaml'), 'utf8')
    assert.match(project, /id: evasion-ledger/)
    assert.match(project, /title: 会话级逃逸判定/)
    assert.match(await readFile(join(root, 'claims/claims.yaml'), 'utf8'), /project: evasion-ledger/)
    assert.match(await readFile(join(root, 'decisions/d-0001-question.yaml'), 'utf8'), /project: evasion-ledger/)
    const selection = JSON.parse(await readFile(join(ws, '.research-os/current.json'), 'utf8'))
    assert.equal(selection.project, 'evasion-ledger')

    // History keeps the old id; the rename appends one event instead of rewriting rows.
    const rows = (await readFile(join(root, 'ledger/events.jsonl'), 'utf8')).trim().split('\n')
    assert.equal(rows.length, 2)
    assert.match(rows[0], /"project":"dsn"/)
    assert.match(rows[1], /project\.rename/)

    // Prose that still says the old name is reported, never edited.
    assert.match(settled.text, /仍提到旧名的文件.*notes\.md/)
    assert.match(await readFile(join(root, 'notes.md'), 'utf8'), /dsn/)

    // A taken id, an invalid id and an unknown project are refused before any write.
    const taken = await invoke(host, 'ros-project', 'rename dsn dsn').result
    assert.equal(taken.kind, 'error')
    const invalid = await invoke(host, 'ros-project', 'rename dsn Bad_Id').result
    assert.equal(invalid.kind, 'error')
    assert.match(invalid.text, /新 id 非法/)
    const unknown = await invoke(host, 'ros-project', 'rename nope other').result
    assert.equal(unknown.kind, 'error')
    assert.match(unknown.text, /未登记的项目：nope/)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('/ros-project move moves the folder and the registry row together', async () => {
  const ws = await mkdtemp(join(tmpdir(), 'ros-move-'))
  try {
    await mkdir(join(ws, '.research-os'), { recursive: true })
    await writeFile(join(ws, '.research-os', 'registry.yaml'), 'version: 1\nprojects:\n  - id: p\n    root: projects/p\n    title: P\n    lifecycle: active\n')
    await mkdir(join(ws, 'projects', 'p'), { recursive: true })
    await writeFile(join(ws, 'projects/p/project.yaml'), 'id: p\ntitle: P\nstage: frame\n')
    const host = mockHost(ws)
    apply(host.ctx, {})

    const moved = await invoke(host, 'ros-project', 'move p research/agent-guard').result
    assert.equal(moved.kind, 'success', moved.text)
    assert.match(moved.text, /projects\/p → research\/agent-guard/)
    const reg = await readRegistry(ws)
    assert.equal(reg.entries[0]?.root, 'research/agent-guard')
    await stat(join(ws, 'research', 'agent-guard', 'project.yaml'))
    await assert.rejects(() => stat(join(ws, 'projects', 'p')))

    // The second move would land on an existing folder: refused, nothing written.
    const blocked = await invoke(host, 'ros-project', 'move p research/agent-guard').result
    assert.equal(blocked.kind, 'error')
    assert.match(blocked.text, /目标已存在|新旧目录相同/)
    assert.equal((await readRegistry(ws)).entries[0]?.root, 'research/agent-guard')
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('/ros-project adopt takes over a folder with files and migrates it to the three stages', async () => {
  const ws = await mkdtemp(join(tmpdir(), 'ros-adopt-'))
  try {
    const root = join(ws, 'research', 'dsn')
    await mkdir(root, { recursive: true })
    await writeFile(join(root, 'project.yaml'), 'schema: research-os/v1\nid: dsn\ntitle: DSN\nstage: plan\n')
    await writeFile(join(root, 'route-card.md'), '---\nproblem: 守卫拦住一次调用后智能体换路达成同一目标。\nclaim: 把拒绝记成对象级效果可以降低逃逸。\n---\n# 路线卡\n')
    await writeFile(join(root, 'data.csv'), 'a,b\n1,2\n')
    await mkdir(join(ws, '.research-os'), { recursive: true })
    await writeFile(join(ws, '.research-os', 'registry.yaml'), 'version: 1\nprojects: []\n')
    const host = mockHost(ws)
    apply(host.ctx, {})

    const adoptCall = invoke(host, 'ros-project', 'adopt dsn research/dsn DSN')
    const adopted = await adoptCall.result
    assert.equal(adopted.kind, 'success', adopted.text)
    assert.equal(adopted.text, undefined, 'one message: the receipt is inside the turn instruction')
    const adoptInstruction = adoptCall.delivered[0].content[0].text
    assert.match(adoptInstruction, /已接管 dsn/)
    assert.match(adoptInstruction, /阶段名：plan → frame/)
    assert.match(adoptInstruction, /── 回执（内核这一半，已落盘）──/)

    const reg = await readRegistry(ws)
    assert.equal(reg.entries[0]?.id, 'dsn')
    assert.equal(reg.entries[0]?.lifecycle, 'active', 'a clean takeover must not leave the project adopting forever')
    assert.match(await readFile(join(root, 'project.yaml'), 'utf8'), /stage: frame/)
    // Adoption files what it can and opens the reading turn; it does not
    // manufacture a plan out of a route card.
    await assert.rejects(() => stat(join(root, 'plan.md')))
    assert.equal(current('sess-1'), 'ros-rebuild')
    assert.match(await readFile(join(root, 'other/index.yaml'), 'utf8'), /data\.csv/)
    await stat(join(root, 'other/files/data.csv'))
    await stat(join(root, 'rulings/rulings.yaml'))
    await stat(join(root, 'lessons/lessons.yaml'))
    const check = JSON.parse(await readFile(join(ws, '.research-os/adoption/dsn/check.json'), 'utf8'))
    assert.equal(check.pass, true)

    const again = await invoke(host, 'ros-project', 'adopt dsn research/dsn').result
    assert.equal(again.kind, 'error')
    assert.match(again.text, /已登记/)
  } finally {
    resetPermits()
    await rm(ws, { recursive: true, force: true })
  }
})

test('/ros-project rebuild repairs structure and hands the content to a reading turn', async () => {
  const ws = await mkdtemp(join(tmpdir(), 'ros-rebuild-'))
  try {
    const root = join(ws, 'research', 'dsn')
    await mkdir(join(root, 'claims'), { recursive: true })
    await mkdir(join(root, 'method'), { recursive: true })
    await writeFile(join(root, 'project.yaml'), 'schema: research-os/v1\nid: dsn\ntitle: DSN\nstage: plan\n')
    await writeFile(join(root, 'route-card.md'), '---\nproblem: 守卫拦住一次调用后智能体换路达成同一目标。\nclaim: 把拒绝记成对象级效果可以降低逃逸。\n---\n# 路线卡\n')
    await writeFile(join(root, 'method/approach.md'), '# 当时的方案长文\n\n拒绝要记成对象级效果。\n')
    await mkdir(join(root, 'experiments', 'e1'), { recursive: true })
    await writeFile(join(root, 'experiments/e1/prereg.yaml'), 'id: e1\nquestion: 旧路线的预注册\n')
    const claims = '# 主张账本，重建不许动\nversion: 1\nproject: dsn\nclaims: []\n'
    await writeFile(join(root, 'claims/claims.yaml'), claims)
    await mkdir(join(ws, '.research-os'), { recursive: true })
    await writeFile(join(ws, '.research-os', 'registry.yaml'), 'version: 1\nprojects:\n  - id: dsn\n    root: research/dsn\n    title: DSN\n    lifecycle: active\n')
    const host = mockHost(ws)
    apply(host.ctx, {})

    const { result, delivered } = invoke(host, 'ros-project', 'rebuild dsn')
    const rebuilt = await result
    assert.equal(rebuilt.kind, 'success', rebuilt.text)
    assert.equal(rebuilt.text, undefined, 'the command prints nothing; its result is the turn it started')

    assert.match(await readFile(join(root, 'project.yaml'), 'utf8'), /stage: frame/)
    // The kernel half writes no conclusion: no plan.md, no filled fields.
    await assert.rejects(() => stat(join(root, 'plan.md')))
    assert.equal(await readFile(join(root, 'claims/claims.yaml'), 'utf8'), claims)
    // Rebuild does not copy files: other/ stays empty, unclassified files are only reported.
    assert.deepEqual(await readdir(join(root, 'other', 'files')), [])
    // The scaffold seeds the field lexicon in other/assets/; nothing else is copied.
    assert.deepEqual(await readdir(join(root, 'other', 'assets')), ['lexicon.yaml'])

    // The model half: one turn, armed with the maintenance skill, told exactly
    // what is on disk and what it may write — the facts, never a draft.
    assert.equal(current('sess-1'), 'ros-rebuild')
    assert.equal(delivered.length, 1)
    const instruction = delivered[0].content[0].text
    assert.match(instruction, /── 回执（内核这一半，已落盘）──/)
    assert.match(instruction, /阶段名：plan → frame/)
    assert.match(instruction, /缺产物/)
    assert.match(instruction, /没有拿模板冒充方案/)
    assert.match(instruction, /把已有内容按当前框架归位/)
    assert.match(instruction, /route-card\.md/)
    assert.match(instruction, /method\/：1 个文件/)
    assert.match(instruction, /experiments\/e1\/prereg\.yaml/)
    assert.match(instruction, /后续阶段的产物已经在/)
    assert.match(instruction, /plan\.md 七节/)
    assert.doesNotMatch(instruction, /待补/, 'the brief must not carry placeholder prose')
  } finally {
    resetPermits()
    await rm(ws, { recursive: true, force: true })
  }
})

test('/ros-project rebuild briefs each stage in that stage\'s own artifacts', async () => {
  for (const [stage, expect] of [
    ['prove', [/prereg\.yaml、results\.json、verdict\.md/, /status: draft/, /evidence\/frozen\.yaml/, /run\.yaml/]],
    ['present', [/paper\/main\.tex/, /claims-map\.yaml/, /reviews\/<rN>\/review\.md/, /只有门禁报错或证据逼着改时才动/]],
  ]) {
    const ws = await mkdtemp(join(tmpdir(), `ros-rebuild-${stage}-`))
    try {
      const root = join(ws, 'projects', 'p')
      await mkdir(root, { recursive: true })
      await applyProject(ws, { id: 'p', root: 'projects/p', title: 'P', lifecycle: 'active' })
      await writeFile(join(ws, '.research-os', 'registry.yaml'), [
        'version: 1',
        'projects:',
        '  - id: p',
        '    root: projects/p',
        '    title: P',
        '    lifecycle: active',
        '',
      ].join('\n'))
      const yaml = await readFile(join(root, 'project.yaml'), 'utf8')
      await writeFile(join(root, 'project.yaml'), yaml.replace(/^stage: .*$/m, `stage: ${stage}`))
      const host = mockHost(ws)
      apply(host.ctx, {})
      resetPermits()

      const call = invoke(host, 'ros-project', 'rebuild p')
      const rebuilt = await call.result
      assert.equal(rebuilt.kind, 'success', rebuilt.text)
      // One maintenance skill for the job, at every stage: the brief changes
      // with the stage, the authority class does not.
      assert.equal(current('sess-1'), 'ros-rebuild')
      const instruction = call.delivered[0].content[0].text
      for (const pattern of expect) assert.match(instruction, pattern, `${stage}: ${String(pattern)}`)
    } finally {
      resetPermits()
      await rm(ws, { recursive: true, force: true })
    }
  }
})

test('rewrite previews without arming, backs up before writing, and accepts only current reviewed prose', async () => {
  const {ws,root} = await workspace()
  const home = await mkdtemp(join(tmpdir(),'ros-backup-home-'))
  const env = process.platform === 'win32' ? 'USERPROFILE' : 'HOME'
  const old = process.env[env]
  process.env[env] = home
  try {
    const host = mockHost(ws)
    apply(host.ctx,{})
    resetPermits()
    const {stageRewrite,readRewrite}=await import('../lib/types/kernel/rebuild.js')
    const doc = '# 旧交接\n'
    await writeFile(join(root,'handoff.md'),doc)
    await writeFile(join(root,'README.md'),'5. 每次只给一个主行动。\n保留正文。\n')
    const news = '---\nat: "2026-12-21T00:00:00Z"\nstage: frame\nplan_version: 0\n---\n## 现在在哪\n正在核对论文。\n## 下一步\n先检查全文。\n## 悬而未决与坑\n'
    const receipt = await stageRewrite(root,'handoff.md',news)
    const ledger = () => readFile(join(root,'ledger/events.jsonl'),'utf8').catch(()=>null)
    const before = await ledger()
    const preview = invoke(host,'ros-project','rebuild p --preview')
    assert.match((await preview.result).text,/只读预览/)
    assert.equal(preview.delivered.length,0)
    assert.equal(current('sess-1'),undefined)
    assert.equal((await invoke(host,'ros-project','rebuild p --typo').result).kind,'error')
    assert.equal(await ledger(),before)
    const cmd = invoke(host,'ros-project','rebuild p --rewrite')
    const result = await cmd.result
    assert.equal(result.kind,'success',result.text)
    assert.match(cmd.delivered[0].content[0].text,/本次是全文整理/)
    const backup=result.text.split('备份和排除清单在 ')[1]
    assert.equal(await readFile(join(backup,'project/handoff.md'),'utf8'),doc)
    assert.match(await readFile(join(backup,'project/README.md'),'utf8'),/一个主行动/)
    assert.match(await readFile(join(root,'README.md'),'utf8'),/由研究者决定。操作问题直接答。\n保留正文/)
    const call = (path,more={use_draft:true}) => host.tools.get('research_write_artifact').execute({skill:'ros-rebuild',path,...more},{})
    assert.match((await call('evidence/frozen.yaml',{content:'changed'})).text,/Error/)
    assert.match((await call('rulings/rulings.yaml',{content:'changed'})).text,/Error/)
    assert.match((await host.tools.get('research_retire').execute({skill:'ros-rebuild',route:'旧方向',
      why:'只是整理',cite:'plan.md',revive_if:'证据有变化'},{})).text,/不清退/)
    await writeFile(join(root,'handoff.md'),'他人新改动')
    await assert.rejects(readRewrite(root,'handoff.md'),/原文已经变化/)
    await writeFile(join(root,'handoff.md'),doc)
    assert.match((await call('handoff.md')).text,/wrote handoff.md/)
    assert.equal(await readFile(join(root,'handoff.md'),'utf8'),news)
    await assert.rejects(stat(join(root,receipt.draft)),{code:'ENOENT'})
    assert.match(await ledger(),/other\/rebuild-drafts\/handoff.md.json/)
  } finally {
    if(old===undefined)delete process.env[env];else process.env[env]=old
    resetPermits()
    await rm(home,{recursive:true,force:true})
    await rm(ws,{recursive:true,force:true})
  }
})

test('/ros-project refuses to rewrite a registry it could not fully read', async () => {
  const ws = await mkdtemp(join(tmpdir(), 'ros-registry-'))
  try {
    await mkdir(join(ws, '.research-os'), { recursive: true })
    // One row is indented wrong: readRegistry drops it and reports valid:false.
    // Writing the surviving rows back would silently delete the project that
    // row described, so the command must stop instead of "succeeding".
    await writeFile(join(ws, '.research-os', 'registry.yaml'), 'version: 1\nprojects:\n  - id: a\n    root: projects/a\n  - id: b\n   root: projects/b\n')
    const before = await readFile(join(ws, '.research-os/registry.yaml'), 'utf8')
    await mkdir(join(ws, 'research', 'legacy'), { recursive: true })
    await writeFile(join(ws, 'research/legacy/project.yaml'), 'id: legacy\ntitle: Legacy\nstage: frame\n')
    const host = mockHost(ws)
    apply(host.ctx, {})

    for (const line of ['adopt legacy research/legacy', 'rename a c', 'move a research/a', 'rebuild a', 'new d projects/d']) {
      const result = await invoke(host, 'ros-project', line).result
      assert.equal(result.kind, 'error', line)
      assert.match(result.text, /登记表读不完整/, line)
    }
    assert.equal(await readFile(join(ws, '.research-os/registry.yaml'), 'utf8'), before)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('/ros-project adopt refuses a project.yaml it cannot parse', async () => {
  const ws = await mkdtemp(join(tmpdir(), 'ros-adopt-bad-'))
  try {
    const root = join(ws, 'research', 'dsn')
    await mkdir(root, { recursive: true })
    const broken = 'id: [unclosed\ntitle: DSN\nstage: frame\n'
    await writeFile(join(root, 'project.yaml'), broken)
    await writeFile(join(root, 'data.csv'), 'a\n1\n')
    await mkdir(join(ws, '.research-os'), { recursive: true })
    await writeFile(join(ws, '.research-os', 'registry.yaml'), 'version: 1\nprojects: []\n')
    const host = mockHost(ws)
    apply(host.ctx, {})

    const adopted = await invoke(host, 'ros-project', 'adopt dsn research/dsn').result
    assert.equal(adopted.kind, 'error')
    assert.match(adopted.text, /project\.yaml 存在但读不出来/)
    assert.deepEqual((await readRegistry(ws)).entries, [])
    assert.equal(await readFile(join(root, 'project.yaml'), 'utf8'), broken)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('/ros-project adopt treats a run.yaml as a framework file, not user data', async () => {
  const ws = await mkdtemp(join(tmpdir(), 'ros-adopt-run-'))
  try {
    const root = join(ws, 'projects', 'legacy')
    await mkdir(join(root, 'experiments', 'e1'), { recursive: true })
    await writeFile(join(root, 'project.yaml'), 'id: legacy\ntitle: Legacy\nstage: frame\n')
    await writeFile(join(root, 'experiments/e1/run.yaml'), 'version: 1\ncode: python3 other/assets/run.py\n')
    await writeFile(join(root, 'notes.md'), '# notes\n')
    await mkdir(join(ws, '.research-os'), { recursive: true })
    await writeFile(join(ws, '.research-os', 'registry.yaml'), 'version: 1\nprojects: []\n')
    const host = mockHost(ws)
    apply(host.ctx, {})

    const adoptCall = invoke(host, 'ros-project', 'adopt legacy projects/legacy')
    const adopted = await adoptCall.result
    assert.equal(adopted.kind, 'success', adopted.text)
    assert.equal(adopted.text, undefined, 'the receipt rides in the turn, not in the command output')
    assert.equal(adoptCall.delivered.length, 1)
    assert.match(adoptCall.delivered[0].content[0].text, /接管检查：pass/)
    // run.yaml is a contract file the framework writes; copying it into
    // other/files/ would duplicate a contract and leave the adoption check
    // unable to ever pass.
    await assert.rejects(() => stat(join(root, 'other', 'files', 'experiments')))
    assert.doesNotMatch(await readFile(join(root, 'other/index.yaml'), 'utf8'), /experiments/)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('the briefing carries the rulings that apply to this stage, not all of them', async () => {
  const ws = await mkdtemp(join(tmpdir(), 'ros-scope-'))
  try {
    const root = join(ws, 'projects', 'p')
    await mkdir(join(root, 'rulings'), { recursive: true })
    await writeFile(join(root, 'project.yaml'), 'id: p\ntitle: P\nstage: frame\n')
    await writeFile(join(root, 'rulings/rulings.yaml'), [
      'version: 1',
      'project: p',
      'rulings:',
      '  - id: R-001',
      '    quote: 只用公开数据集',
      '    rule: 只用公开数据集',
      '    check: {kind: manual, ref: 人工复核}',
      '    scope: global',
      '    accident: 一次申请数据的耽误',
      '  - id: R-002',
      '    quote: 成稿里不写没有分母的数字',
      '    rule: 成稿里不写没有分母的数字',
      '    check: {kind: manual, ref: 人工复核}',
      '    scope: present',
      '    accident: 一次表格口径混用',
      '  - id: R-003',
      '    rule: 已撤回的旧约束',
      '    dropped: {reason: 已撤回}',
      '  - id: R-004',
      '    rule: 已被替代的旧约束',
      '    superseded_by: R-001',
      '',
    ].join('\n'))
    const context = await buildContext(
      { id: 'ws', path: ws, title: 'WS' },
      { id: 'p', root: 'projects/p', title: 'P', lifecycle: 'active' },
    )
    assert.match(context.text, /只用公开数据集/)
    assert.doesNotMatch(context.text, /成稿里不写没有分母的数字/)
    assert.doesNotMatch(context.text, /旧约束|R-003|R-004/)
    assert.match(context.text, /本段适用 1 条/)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('/ros-check arms a read-only skill, scopes the turn to one file, and refuses writes', async () => {
  const { ws } = await workspace()
  try {
    const host = mockHost(ws)
    apply(host.ctx, {})
    resetPermits()

    const { result, delivered } = invoke(host, 'ros-check', '查一下 plan.md 的文风，逐句')
    const text = (await result).text
    assert.equal((await result).kind, 'success', text)
    assert.match(text, /ros-check 已启动/)
    assert.match(text, /这一回合只读/)
    assert.equal(current('sess-1'), 'ros-check')
    assert.equal(delivered.length, 1, 'a skill command starts one turn')

    // The per-turn scope says "the text you were pointed at, nothing else": the
    // check must not drift into rewriting the document or grading the research.
    const instruction = delivered[0].content[0].text
    assert.match(instruction, /只查被点名的文本/)
    assert.match(instruction, /不改文件/)
    assert.doesNotMatch(instruction, /回答一个问题：下一步做什么/)

    const call = async (name, args) => host.tools.get(name).execute(args, {})
    const write = await call('research_write_artifact', { path: 'plan.md', content: '---\nversion: 1\n---\n', skill: 'ros-check' })
    assert.match(write.text, /只读技能/)
    const runs = await call('research_run', { skill: 'ros-check', experiment: 'e1', command: 'true' })
    assert.match(runs.text, /只读技能/)
  } finally {
    resetPermits()
    await rm(ws, { recursive: true, force: true })
  }
})

test('a turn armed by /ros-next is read-only: every mutating tool refuses', async () => {
  const { ws } = await workspace()
  try {
    const host = mockHost(ws)
    apply(host.ctx, {})
    resetPermits()
    await invoke(host, 'ros-next', '现在该做什么').result
    assert.equal(current('sess-1'), 'ros-next')

    const call = async (name, args) => host.tools.get(name).execute(args, {})
    const writes = await call('research_write_artifact', { path: 'plan.md', content: '---\nversion: 1\n---\n', skill: 'ros-next' })
    assert.match(writes.text, /只读技能/)
    const retires = await call('research_retire', {
      skill: 'ros-next',
      route: '一条走不通的路线',
      why: '主表差值 0.001，低于阈值 0.08',
      cite: 'other/notes.md',
      revive_if: '换到按 flow_id 切分的数据',
      files: [],
    })
    assert.match(retires.text, /只读技能/)
    const runs = await call('research_run', { skill: 'ros-next', experiment: 'e1', command: 'true' })
    assert.match(runs.text, /只读技能/)
    const compile = await call('research_compile', {})
    assert.match(compile.text, /只读技能/)
  } finally {
    resetPermits()
    await rm(ws, { recursive: true, force: true })
  }
})

// ── maintenance authority: the class /ros-project rebuild carries ───────────
// A stage turn cannot write a later stage's artifact; a maintenance turn can,
// but only while carrying an existing file forward (docs/permission-model.md, I3).
test('a maintenance turn writes a later-stage artifact only with a real rebuilt_from', async () => {
  const ws = await mkdtemp(join(tmpdir(), 'ros-maintain-'))
  try {
    const root = join(ws, 'projects', 'p')
    await mkdir(root, { recursive: true })
    await applyProject(ws, { id: 'p', root: 'projects/p', title: 'P', lifecycle: 'active' })
    await mkdir(join(ws, '.research-os'), { recursive: true })
    await writeFile(join(ws, '.research-os', 'registry.yaml'), [
      'version: 1',
      'projects:',
      '  - id: p',
      '    root: projects/p',
      '    title: P',
      '    lifecycle: active',
      '',
    ].join('\n'))
    const host = mockHost(ws)
    apply(host.ctx, {})
    resetPermits()
    const call = async (name, args) => host.tools.get(name).execute(args, {})

    // /ros-project rebuild opens the maintenance turn.
    const rebuilt = await invoke(host, 'ros-project', 'rebuild p').result
    assert.equal(rebuilt.kind, 'success')
    assert.equal(current('sess-1'), 'ros-rebuild')

    // No source: refused, and the message names the field.
    const denied = await call('research_write_artifact', {
      path: 'paper/main.tex',
      content: '\\documentclass{article}\\begin{document}x\\end{document}\n',
      skill: 'ros-rebuild',
    })
    assert.match(denied.text, /必须给 rebuilt_from/)

    // A source that does not exist is not a source.
    const missing = await call('research_write_artifact', {
      path: 'paper/main.tex',
      content: '\\documentclass{article}\\begin{document}x\\end{document}\n',
      skill: 'ros-rebuild',
      rebuilt_from: 'other/assets/nope.tex',
    })
    assert.match(missing.text, /不存在/)

    // A real file on disk is accepted, and the write lands.
    await mkdir(join(root, 'other', 'assets'), { recursive: true })
    await writeFile(join(root, 'other/assets/old-paper.tex'), 'old draft\n')
    const written = await call('research_write_artifact', {
      path: 'paper/main.tex',
      content: '\\documentclass{article}\\begin{document}x\\end{document}\n',
      skill: 'ros-rebuild',
      rebuilt_from: 'other/assets/old-paper.tex',
    })
    assert.match(written.text, /wrote paper\/main\.tex/)

    // Maintenance relocates content; it does not produce evidence or figures.
    const runDenied = await call('research_run', { experiment: 'e1', command: 'true', skill: 'ros-rebuild' })
    assert.match(runDenied.text, /维护回合不跑实验/)
    const figureDenied = await call('research_write_figure', {
      path: 'paper/figures/x.svg',
      content: '<svg/>',
      skill: 'ros-rebuild',
    })
    assert.match(figureDenied.text, /维护回合只搬已有内容，不画图/)
  } finally {
    resetPermits()
    await rm(ws, { recursive: true, force: true })
  }
})

test('flat DSH commands ask in the current session, preserve a quoted title and preview before project changes', async () => {
  const {ws,root} = await workspace()
  const host=mockHost(ws)
  const original=host.ctx.inject
  const replies=[]
  host.ctx.inject=(names,callback)=>names.includes('userQuestions') ? callback({
    effect:host.ctx.effect,
    userQuestions:{async ask({agent,questions:[item],signal}) {
      assert.equal(agent.id,'sess-1')
      assert.ok(!signal?.aborted)
      const answer=replies.shift()
      if (item.options) assert.ok(item.options.some(o=>o.label===answer),item.question+' '+answer)
      return {answers:[item.options ? {id:item.id,selected:[answer]} : {id:item.id,selected:[],custom:answer}]}
    }},
  }) : original(names,callback)
  apply(host.ctx,{})
  const run=async (name,...answers)=>{
    replies.push(...answers)
    const result=await invoke(host,name).result
    assert.equal(result.kind,'success',result.text)
    assert.equal(replies.length,0)
    return result.text
  }
  try {
    resetPermits()
    assert.match(await run('ros'),/ros-save/)
    assert.match(await run('ros-project'),/ros-new/)
    assert.equal(current('sess-1'),undefined)
    assert.match(await run('ros-rebuild','仅预览'),/只读预览/)
    assert.equal(current('sess-1'),undefined)
    await run('ros-rebuild','只修复结构')
    assert.equal(current('sess-1'),undefined)
    const propose=()=>host.tools.get('research_propose_requirements').execute({items:['保留原始数据','明确样本来源']},{})
    assert.match((await propose()).text,/Error/)
    await run('ros-add-rule')
    host.listeners.get('agent/inbox/claimed')[0]({agent:{id:'sess-1'},turn:88})
    replies.push('确认新增')
    assert.match((await propose()).text,/已新增/)
    assert.match((await propose()).text,/Error/)
    assert.equal(load(await readFile(join(root,'rulings/rulings.yaml'),'utf8')).rulings.length,2)
    releaseTurn('sess-1',88)
    await run('ros-rename','新标题','确认修改当前项目的标题')
    assert.equal(load(await readFile(join(root,'project.yaml'),'utf8')).title,'新标题')
    assert.equal((await readRegistry(ws)).entries[0].id,'p')
    await run('ros-move','projects/目录 含空格','确认搬迁当前项目')
    assert.equal((await readRegistry(ws)).entries[0].root,'projects/目录 含空格')
    replies.push('取消')
    assert.equal((await invoke(host,'ros-remove').result).kind,'error')
    await stat(join(ws,'projects/目录 含空格/project.yaml'))
    await run('ros-new','Dataset Study','research/dataset-study','确认新建项目')
    await stat(join(ws,'research/dataset-study/project.yaml'))
    await run('ros-use','新标题 · projects/目录 含空格')
    await run('ros-remove','确认删除当前项目及目录')
    await assert.rejects(stat(join(ws,'projects/目录 含空格')),{code:'ENOENT'})
    await mkdir(join(ws,'旧 目录'))
    await writeFile(join(ws,'旧 目录','notes.md'),'保留')
    await run('ros-adopt','旧项目','旧 目录','确认接管已有目录')
    assert.equal(await readFile(join(ws,'旧 目录','notes.md'),'utf8'),'保留')
  } finally {resetPermits();await rm(ws,{recursive:true,force:true})}
})

test('requirements keep the original words, refuse stale edits and distinguish old rollback records', async () => {
  const {ws,root}=await workspace()
  const host=mockHost(ws)
  apply(host.ctx,{})
  const path=join(root,'rulings/rulings.yaml')
  const read=()=>readFile(path,'utf8')
  try {
    await mkdir(join(root,'rulings'),{recursive:true})
    await writeFile(path,'project: p\nrulings:\n  - {id: r-001, source: back, quote: 调整分工, rule: 放弃路线}\n')
    const original=await read()
    const view=await invoke(host,'ros-rule','以后只用甲方法').result
    assert.match(view.text,/调整分工/)
    assert.doesNotMatch(view.text,/放弃路线|r-001/)
    assert.equal(await read(),original)
    const run=(name,...values)=>invoke(host,name,'',async()=>values.shift()).result
    assert.equal((await invoke(host,'ros-add-rule','保留原件').result).kind,'success')
    const label='【全项目】保留原件'
    const raw=await read()
    const stale=await invoke(host,'ros-edit-rule','',async (question,options)=>{
      if (!options) return '保留原件与来源'
      if(options.includes(label)) return label
      await writeFile(path,raw+'# concurrent change\n')
      return '确认修改'
    }).result
    assert.match(stale.text,/已变化/)
    assert.equal(await read(),raw+'# concurrent change\n')
    assert.equal((await run('ros-edit-rule',label,'保留原件与来源','确认修改')).kind,'success')
    const data=load(await read()).rulings
    assert.equal(data[1].quote,'保留原件')
    assert.equal(data[1].superseded_by,data[2].id)
    assert.equal(data[2].rule,'保留原件与来源')
    assert.match((await invoke(host,'ros-rule','历史').result).text,/保留原件 → 保留原件与来源/)
    const context=await host.tools.get('research_context').execute({}, {})
    assert.match(context.text,/保留原件与来源/)
    assert.doesNotMatch(context.text,/放弃路线|调整分工/)
    await invoke(host,'ros-frame','立题').result
    const blocked=await host.tools.get('research_write_artifact').execute({skill:'ros-frame',path:'rulings/rulings.yaml',content:original},{})
    assert.match(blocked.text,/只能由本人/)
    assert.equal(load(await read()).rulings.length,3)
  } finally {resetPermits();await rm(ws,{recursive:true,force:true})}
})
