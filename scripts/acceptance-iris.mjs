#!/usr/bin/env node
/**
 * Repeatable three-stage acceptance walkthrough.
 *
 * It walks one human through the whole contract with no model and no HTTP
 * server: the AI side uses the kernel functions the agent tools call, the human
 * side calls `passStage` / `backStage` with `actor: 'human'` exactly as
 * `/ros-pass` and `/ros-back` do. Every project it touches is a copy, so the
 * walkthrough can be re-run and cannot drift from the shipped path.
 *
 * The seven-stage version of this script walked decision cards and
 * `advanceStage`; both mechanisms are gone from the product (`decisions/`,
 * `/ros-approve`, `/ros-advance`), so the walkthrough now demonstrates the two
 * human actions and the staleness they produce.
 *
 * Usage:
 *   node scripts/acceptance-iris.mjs                     # 临时工作区，跑完自删
 *   node scripts/acceptance-iris.mjs --keep              # 保留临时工作区并打印路径
 *   node scripts/acceptance-iris.mjs --workspace <dir>   # 在指定工作区里跑（会改动项目副本）
 *
 * Exit code 0 means every step reached its expected state.
 */
import { cp, mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { nextAction, backStage, checkStage, passStage, readStage, StageError } from '../lib/types/kernel/stage.js'
import { readPlanState } from '../lib/types/kernel/records.js'
import { readEvents } from '../lib/types/kernel/ledger.js'

const packageRoot = resolve(import.meta.dirname, '..')
const fixtures = join(packageRoot, 'evals', 'fixtures')

function arg(name, fallback) {
  const at = process.argv.indexOf(`--${name}`)
  if (at < 0) return fallback
  const value = process.argv[at + 1]
  return value === undefined ? fallback : value
}

const keep = process.argv.includes('--keep')
const workspace = arg('workspace', '')
const ws = workspace === '' ? await mkdtemp(join(tmpdir(), 'ros-accept-iris-')) : resolve(workspace)
// `stage` names the fixture each project copy is seeded from, so the walkthrough
// starts from a state the skill-eval already proves is reachable.
const projects = [
  { id: 'iris-frame', fixture: 'frame-ready', stage: 'frame' },
  { id: 'iris-prove', fixture: 'prove-ready', stage: 'prove' },
  { id: 'iris-present', fixture: 'present-ready', stage: 'present' },
  { id: 'iris-empty', fixture: 'frame-empty', stage: 'frame' },
]

const steps = []
function record(step, detail) {
  steps.push({ step, detail })
  console.log(`✔ ${step}${detail === undefined ? '' : ` — ${detail}`}`)
}

for (const project of projects) {
  const root = join(ws, 'projects', project.id)
  await cp(join(fixtures, project.fixture), root, { recursive: true })
  project.root = root
}

const byId = (id) => {
  const project = projects.find((item) => item.id === id)
  if (project === undefined) throw new Error(`unknown project ${id}`)
  return project
}

/** One `research_state`-shaped line: stage, gate, what to do next. */
async function stateOf(id) {
  const project = byId(id)
  const stage = await readStage(project.root)
  const gate = await checkStage(project.root, stage)
  const next = nextAction(stage, gate)
  const plan = await readPlanState(project.root)
  return { stage, gate, next, plan }
}

try {
  // ── 1. 每个 fixture 都从它声称的状态开始 ─────────────────────────────────
  {
    const lines = []
    for (const project of projects) {
      const state = await stateOf(project.id)
      const expected = project.fixture.endsWith('-ready')
      if (state.stage !== project.stage) throw new Error(`${project.id}: stage=${state.stage}，期望 ${project.stage}`)
      if (expected && !state.gate.pass) throw new Error(`${project.id}: 门禁应该通过`)
      lines.push(`${project.id}=${state.stage}(${state.gate.pass ? 'pass' : state.next.kind})`)
    }
    record('1 四个项目各自处在 fixture 声称的状态', lines.join(', '))
  }

  // ── 2. 立题段：手续齐全，下一步是让人敲 /ros-pass ────────────────────────
  {
    const state = await stateOf('iris-frame')
    if (state.gate.pass !== true) throw new Error('frame-ready 门禁没过')
    if (state.next.kind !== 'advance') throw new Error(`next 应该是 advance，实际 ${state.next.kind}`)
    if (!state.next.label.includes('/ros-pass') && !state.next.detail.includes('/ros-pass')) {
      throw new Error(`next 应该指出 /ros-pass，实际：${state.next.label} / ${state.next.detail}`)
    }
    record('2 立题手续齐全，next=advance 并指向 /ros-pass', `plan=v${String(state.plan.version)}`)
  }

  // ── 3. 模型不能替人通过：actor=ai 被拒 ───────────────────────────────────
  {
    let refused = false
    try {
      await passStage(byId('iris-frame').root, { project: 'iris-frame', actor: 'ai' })
    } catch (error) {
      if (!(error instanceof StageError) || error.status !== 403) throw error
      refused = true
    }
    if (!refused) throw new Error('AI 竟然通过了阶段')
    if ((await readStage(byId('iris-frame').root)) !== 'frame') throw new Error('被拒之后 stage 不能变')
    record('3 模型调用 passStage：403，阶段不动', 'actor=ai')
  }

  // ── 4. 人要能通过：frame → prove ─────────────────────────────────────────
  {
    const advance = await passStage(byId('iris-frame').root, { project: 'iris-frame', actor: 'human' })
    if (advance.from !== 'frame' || advance.to !== 'prove') throw new Error(`${advance.from} → ${advance.to} 不对`)
    const ledger = await readEvents(byId('iris-frame').root, 100)
    const event = ledger.events.findLast((item) => item.type === 'stage.advance')
    if (event === undefined || event.actor !== 'human') throw new Error('ledger 没有 actor=human 的 stage.advance')
    record('4 /ros-pass 把立题推进到实证', 'stage.advance actor=human')
  }

  // ── 5. 门禁没过时人也不能通过 ────────────────────────────────────────────
  {
    let refused = false
    try {
      await passStage(byId('iris-empty').root, { project: 'iris-empty', actor: 'human' })
    } catch (error) {
      if (!(error instanceof StageError) || error.status !== 409 || !/手续不全/.test(error.message)) throw error
      refused = true
    }
    if (!refused) throw new Error('空项目竟然通过了门禁')
    record('5 空项目立题段：/ros-pass 被门禁拦住', 'frame-empty')
  }

  // ── 6. 实证段：证据冻结后可推进到成稿 ────────────────────────────────────
  {
    const prove = await stateOf('iris-prove')
    if (prove.gate.pass !== true) throw new Error('prove-ready 门禁没过')
    const advance = await passStage(byId('iris-prove').root, { project: 'iris-prove', actor: 'human' })
    if (advance.to !== 'present') throw new Error('实证没有推进到成稿')
    record('6 实证手续齐全，推进到成稿', `frozen=${String(prove.gate.audit.counts.runs ?? 0)} 次运行`)
  }

  // ── 7. 成稿段是最后一段：再通过会被拒 ────────────────────────────────────
  {
    let refused = false
    try {
      await passStage(byId('iris-present').root, { project: 'iris-present', actor: 'human' })
    } catch (error) {
      if (!(error instanceof StageError) || error.status !== 400) throw error
      refused = true
    }
    if (!refused) throw new Error('成稿段竟然还能推进')
    record('7 成稿是最后一段：/ros-pass 被拒', 'present')
  }

  // ── 8. 回退：方案版本不变、下游不因回退过期、原话逐字记入阶段事件、旧产物不动 ──
  {
    const reason = '护栏只记忆不判对象，先把判定对象改对'
    const back = await backStage(byId('iris-prove').root, { project: 'iris-prove', reason, actor: 'human' })
    if (back.to !== 'prove') throw new Error(`回退目标不对：${back.to}`)
    const plan = await readPlanState(byId('iris-prove').root)
    if (plan.version !== 1) throw new Error(`回退不改方案版本，应该是 1，实际 ${String(plan.version)}`)
    const ledger = await readEvents(byId('iris-prove').root, 100)
    if (ledger.events.findLast(e => e.type === 'stage.back')?.data?.reason !== reason) throw new Error('回退事件缺少原话')
    const gate = await checkStage(byId('iris-prove').root, 'prove')
    if (gate.stale.length !== 0) throw new Error('回退不改方案，不应有产物因为回退待重签')
    if ((await readStage(byId('iris-prove').root)) !== 'prove') throw new Error('回退后 stage 应该是 prove')
    record('8 /ros-back 从成稿退回实证：方案版本不变、原话逐字记入阶段事件', `stale=${String(gate.stale.length)}`)
  }

  // ── 9. 回退也要人类、也要理由 ────────────────────────────────────────────
  {
    for (const [input, status] of [
      [{ project: 'iris-prove', reason: '想回去', actor: 'ai' }, 403],
      [{ project: 'iris-prove', reason: '  ', actor: 'human' }, 400],
    ]) {
      let refused = false
      try {
        await backStage(byId('iris-prove').root, input)
      } catch (error) {
        if (!(error instanceof StageError) || error.status !== status) throw error
        refused = true
      }
      if (!refused) throw new Error(`backStage 应该拒绝：${JSON.stringify(input)}`)
    }
    record('9 回退的两种拒绝：AI 调用 403、空理由 400', 'human-only + reason required')
  }

  console.log(`\n${String(steps.length)} 步全部到达预期状态。${keep ? `工作区保留在 ${ws}` : ''}`)
} finally {
  if (!keep && workspace === '') await rm(ws, { recursive: true, force: true })
}
