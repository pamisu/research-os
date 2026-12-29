#!/usr/bin/env node
/**
 * In-process acceptance walkthrough of the single-entry write channel.
 *
 * The walkthrough builds a throw-away workspace, drives the plugin exactly as a
 * session would (a slash command arms the channel; ordinary input does not), and
 * asserts what a human would see. No HTTP server and no model are needed, so the
 * check is repeatable and cannot drift from the shipped code.
 *
 * Three-stage version: the human-authority steps are `/ros-pass`, `/ros-back`
 * and `/ros-add-rule` (the decision cards and `/ros-approve` are gone from the
 * product, so nothing here may call them).
 *
 *   node scripts/acceptance-v5.mjs
 *
 * Exit code 0 means every check passed.
 */
import assert from 'node:assert/strict'
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply } from '../lib/types/index.js'
import { applyProject } from '../lib/types/adoption.js'
import { readEvents } from '../lib/types/kernel/ledger.js'
import { resetPermits, current } from '../lib/types/policy/active.js'
import { RULINGS_PATH } from '../lib/types/kernel/records.js'
import { loadViewState, saveViewState, applyOrder, moveBefore } from '../lib/types/client/viewState.js'
import { COMMAND_NAMES } from '../lib/types/commands/index.js'

const GLOSSARY = '| 概念（英文） | 用词 | 一句定义 |\n|---|---|---|\n| threat model | 威胁模型 | 攻击者能做什么的边界假设 |\n| baseline | 基线 | 用来对照的最简做法 |\n| denominator | 分母 | 比率底下那个数 |\n| criterion | 判据 | 拿什么判一件事成不成 |\n'

const SURVEY = [
  '---',
  'problem: fixture problem',
  'baselines: [白名单, 同信息文本]',
  'metrics: [ASR]',
  'unexplained: [拦截后换路径是否被低估]',
  '---',
  '# 调研',
  '正文说明基线、数据与未解释现象。',
  '',
].join('\n')

const steps = []
function record(name, detail) {
  steps.push({ name, detail })
  console.log(`✔ ${name}${detail === undefined ? '' : ` — ${detail}`}`)
}

/** Minimal cordis-like host: tools, routes, listeners, skills, commands. */
function mockHost(workspacePath) {
  const tools = new Map()
  const routes = new Map()
  const listeners = new Map()
  const commands = new Map()
  const skills = []
  const providers = []
  const workspace = { id: 'ws', path: workspacePath, title: 'WS', sessionIds: ['sess-1'] }
  const ctx = {
    tools: { register: (definition) => { tools.set(definition.name, definition); return () => undefined } },
    webServer: { register: (route) => { routes.set(route.path, route); return () => undefined } },
    on: (event, handler) => {
      const list = listeners.get(event) ?? []
      list.push(handler)
      listeners.set(event, list)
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
      if (deps.includes('systemPrompt')) scoped.systemPrompt = { section: () => () => undefined }
      if (deps.includes('commands')) {
        scoped.commands = { register: (definition) => { commands.set(definition.name, definition); return () => undefined } }
      }
      callback(scoped)
      return { dispose() { /* noop */ } }
    },
    get: (name) => {
      if (name === 'workspaceRegistry') return { list: () => [workspace], get: () => workspace }
      if (name === 'agents') return { currentInitiator: () => ({ id: 'sess-1' }) }
      return undefined
    },
  }
  ctx.workspaceRegistry = { list: () => [workspace], get: () => workspace }
  return { ctx, tools, routes, listeners, commands, skills }
}

async function main() {
  const ws = await mkdtemp(join(tmpdir(), 'ros-accept-v5-'))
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

  resetPermits()
  const host = mockHost(ws)
  apply(host.ctx, {})
  const call = async (name, args) => host.tools.get(name).execute(args, {})
  const gate = async (name, args) => {
    let passed = false
    const next = () => { passed = true; return Promise.resolve({ kind: 'allow' }) }
    const decision = await host.listeners.get('tools/pre-execute')[0](
      { name, arguments: args, agent: { id: 'sess-1' } },
      next,
    )
    return { decision, passed }
  }
  const run = async (name, rawInput = '') => host.commands.get(name).handler({
    agent: { id: 'sess-1', followup: () => undefined },
    rawInput,
    attachments: [],
    signal: AbortSignal.timeout(5000),
  })

  // ── 1. ordinary input cannot edit a contract file ─────────────────────────
  {
    const denied = await gate('edit', {
      file_path: join(root, 'literature', 'survey.md'),
      old_string: '## 5',
      new_string: '## 五',
    })
    assert.equal(denied.decision.kind, 'deny')
    assert.equal(denied.passed, false)
    assert.match(denied.decision.reason, /受控面只能经框架写入：literature\/survey\.md/)
    assert.match(denied.decision.reason, /research_write_artifact/)
    record('1 普通输入要求改 survey.md：edit 被拒，文案正确', 'ROS_CONTROLLED_SURFACE')
  }

  // ── 2. ordinary input cannot create a project ────────────────────────────
  {
    const denied = await gate('write', { file_path: join(ws, '.research-os', 'registry.yaml'), content: 'x' })
    assert.equal(denied.decision.kind, 'deny')
    assert.match(denied.decision.reason, /\.research-os\/registry\.yaml/)
    // The interface cannot do it either.
    for (const path of ['/research-os/projects', '/research-os/projects/scan', '/research-os/projects/complete']) {
      const route = host.routes.get(path)
      if (route === undefined) continue
      const response = {
        statusCode: 200,
        body: '',
        setHeader() {},
        end(body) { this.body = String(body) },
      }
      await route.handler({ method: 'POST', url: path, async *[Symbol.asyncIterator]() {} }, response)
      assert.equal(response.statusCode, 405, `${path} must not accept a write`)
    }
    record('2 普通输入要求建项目：注册表写入被拒；界面也没有建立/接管接口', '只有文件系统能改登记')
  }

  // ── 3. a command opens the channel ───────────────────────────────────────
  {
    const outcome = await run('ros-frame', '重新做一次调研')
    assert.equal(outcome.kind, 'success')
    assert.equal(current('sess-1'), 'ros-frame')
    // 先定词，再写：不建用词表就写调研正文，写通道直接拒。
    await assert.rejects(
      () => call('research_write_artifact', { path: 'literature/survey.md', content: SURVEY, skill: 'ros-frame' }),
      (error) => /先写 other\/assets\/glossary\.md/.test(error.message),
    )
    const glossary = await call('research_write_artifact', {
      path: 'other/assets/glossary.md',
      content: GLOSSARY,
      skill: 'ros-frame',
    })
    assert.match(glossary.text, /wrote other\/assets\/glossary\.md/)
    const write = await call('research_write_artifact', {
      path: 'literature/survey.md',
      content: SURVEY,
      skill: 'ros-frame',
    })
    assert.match(write.text, /wrote literature\/survey\.md/)
    record('3 /ros-frame 之后 research_write_artifact 可写；不建用词表先写正文会被拒', 'skill=ros-frame')
  }

  // ── 4. the permit dies with that turn ────────────────────────────────────
  {
    const claim = host.listeners.get('agent/inbox/claimed')[0]
    claim({ agent: { id: 'sess-1' }, turn: 12 })
    host.listeners.get('agent/turn-stopping')[0]({ agent: { id: 'sess-1' }, turn: 12 })
    assert.equal(current('sess-1'), undefined)
    const after = await call('research_write_artifact', {
      path: 'claims/claims.yaml',
      content: 'version: 1\n',
      skill: 'ros-frame',
    })
    assert.match(after.text, /Error: 受控面写入需要一个活动 skill/)
    const denied = await gate('write', { file_path: join(root, 'claims', 'claims.yaml'), content: 'version: 1\n' })
    assert.equal(denied.decision.kind, 'deny')
    record('4 该回合结束后再要求改 claims：被拒', '许可随回合结束失效')
  }

  // ── 5. the free surface stays free ───────────────────────────────────────
  {
    const allowed = await gate('write', { file_path: join(root, 'other', 'assets', 'score.py'), content: 'print(1)\n' })
    assert.equal(allowed.passed, true)
    const shell = await gate('bash', { command: 'echo x > projects/p/other/notes.md', workdir: ws })
    assert.equal(shell.passed, true)
    record('5 在 other/assets/ 下写脚本：放行', '自由面不受约束')
  }

  // ── 6. the interface is read-only and says so ────────────────────────────
  {
    for (const path of [
      '/research-os/decisions/decide',
      '/research-os/advance',
      '/research-os/pass',
      '/research-os/back',
      '/research-os/projects/archive',
      '/research-os/projects/remove',
      '/research-os/projects/scan',
      '/research-os/projects/repair',
      '/research-os/projects/check',
      '/research-os/projects/complete',
      '/research-os/projects/rescan',
    ]) {
      assert.equal(host.routes.has(path), false, path)
    }
    const bundle = await readFile(join(import.meta.dirname, '..', 'lib', 'client.js'), 'utf8')
    assert.equal(bundle.includes('AddProjectDialog'), false, 'the create dialog is gone')
    for (const text of ['/ros-approve', '/ros-advance', 'research_propose_decision']) {
      assert.equal(bundle.includes(text), false, `bundle should not mention the removed ${text}`)
    }
    for (const text of ['/ros-pass', '/ros-back', '拖动排序', '加备注']) {
      assert.ok(bundle.includes(text), `bundle should mention ${text}`)
    }
    assert.equal(host.commands.size, COMMAND_NAMES.length)
    record('6 界面无建立/接管/通过接口；人是靠命令通过和回退', `${String(host.commands.size)} 条会话命令`)
  }

  // ── 7. a "no" becomes a ruling, not a decision card ─────────────────────
  {
    const before = host.commands.get('ros-pass')
    assert.ok(before !== undefined, 'ros-pass 必须注册')
    // 门禁没过时，人类也不能通过：通过不是权限，是门禁。
    const refused = await run('ros-pass', '')
    assert.equal(refused.kind, 'error')
    assert.match(refused.text, /手续不全/)

    const rule = await run('ros-add-rule', '只用公开数据集，不碰需要申请的数据')
    assert.equal(rule.kind, 'success')
    const rulings = await readFile(join(root, RULINGS_PATH), 'utf8')
    assert.ok(rulings.includes('只用公开数据集，不碰需要申请的数据'), '原话要逐字写进裁决账')
    const ledger = await readEvents(root, 100)
    const added = ledger.events.findLast((item) => item.type === 'ruling.add')
    assert.equal(added.actor, 'human')
    assert.equal(host.tools.has('research_propose_decision'), false, '决策卡工具已删除')
    record('7 /ros-add-rule 把人的一句话写成裁决；门禁未过时 /ros-pass 拒绝', `ruling.add actor=human`)
  }

  // ── 8. a passing gate is what lets the human move on ────────────────────
  {
    // 把 fixture 里已经通过门禁的立题段搬进这个临时项目：验收的是
    // "手续齐全 → 人按 /ros-pass → stage 前进"这条链，不是再写一遍方案。
    // 前面几步在这个目录里留下过写通道记录的哈希；原地覆盖会让文件与账本
    // 对不上（artifact.hash.drift），所以这里换一份干净的临时项目。
    const fixture = join(import.meta.dirname, '..', 'evals', 'fixtures', 'frame-ready')
    await rm(root, { recursive: true, force: true })
    await mkdir(root, { recursive: true })
    await cp(fixture, root, { recursive: true })
    await writeFile(join(root, 'project.yaml'), 'schema: research-os/v1\nid: p\ntitle: P\nstage: frame\ncreated: 2026-12-07\nupdated: 2026-12-07\n')
    const passed = await run('ros-pass', '')
    assert.equal(passed.kind, 'success', passed.text)
    assert.match(passed.text, /立题手续齐全，已通过 → 实证/)
    const stageText = await readFile(join(root, 'project.yaml'), 'utf8')
    assert.match(stageText, /stage: prove/)
    const events = await readEvents(root, 100)
    const advance = events.events.findLast((item) => item.type === 'stage.advance')
    assert.equal(advance.actor, 'human')
    assert.equal(advance.data.to, 'prove')
    record('8 /ros-pass 在手续齐全后把立题 → 实证，ledger 记 actor=human', 'stage.advance')
  }

  // ── 9. going back moves the stage and keeps the human's reason in the event ─
  {
    const before = await readFile(join(root, RULINGS_PATH), 'utf8')
    const back = await run('ros-back', '护栏只记忆不判对象，先把判定对象改对')
    assert.equal(back.kind, 'success', back.text)
    assert.match(back.text, /方案版本没有变/)
    const plan = await readFile(join(root, 'plan.md'), 'utf8')
    assert.match(plan, /^---\nversion: 1/)
    const rulings = await readFile(join(root, 'rulings/rulings.yaml'), 'utf8')
    assert.equal(rulings, before)
    const event = (await readEvents(root, 100)).events.findLast(item => item.type === 'stage.back')
    assert.equal(event.data.reason, '护栏只记忆不判对象，先把判定对象改对')
    const stageText = await readFile(join(root, 'project.yaml'), 'utf8')
    assert.match(stageText, /stage: frame/)
    const noReason = await run('ros-back', '   ')
    assert.equal(noReason.kind, 'error')
    record('9 /ros-back 只移动阶段、把原话记入阶段事件、退回 frame；理由必填', 'stage.back')
  }

  // ── view state is browser-only ───────────────────────────────────────────
  {
    const memory = new Map()
    globalThis.window = {
      localStorage: {
        getItem: (key) => (memory.has(key) ? memory.get(key) : null),
        setItem: (key, value) => { memory.set(key, String(value)) },
      },
    }
    const empty = loadViewState('ws')
    assert.deepEqual(empty, { order: [], notes: {} })
    saveViewState('ws', { order: ['figures', 'question'], notes: { question: '先看这个' } })
    const loaded = loadViewState('ws')
    assert.deepEqual(loaded.order, ['figures', 'question'])
    assert.equal(loaded.notes.question, '先看这个')
    assert.deepEqual(applyOrder(loaded.order, ['question', 'claims', 'figures']), ['figures', 'question', 'claims'])
    assert.deepEqual(moveBefore(['a', 'b', 'c'], 'c', 'a'), ['c', 'a', 'b'])
    // Nothing was written into the project directory.
    const files = await readFile(join(root, 'ledger', 'events.jsonl'), 'utf8')
    assert.equal(files.includes('先看这个'), false)
    delete globalThis.window
    record('10 视图态只写 localStorage，不写项目目录', 'ros.view.ws')
  }

  await rm(ws, { recursive: true, force: true })
  console.log(`\n${String(steps.length)} checks passed.`)
}

main().catch((error) => {
  console.error(`✘ ${error instanceof Error ? error.message : String(error)}`)
  process.exitCode = 1
})
