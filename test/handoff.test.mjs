import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  handoffAge,
  noHandoffLine,
  readHandoff,
  renderHandoffBrief,
} from '../lib/types/kernel/handoff.js'
import { writeArtifact } from '../lib/types/kernel/write.js'
import { applyProject } from '../lib/types/adoption.js'
import { resolveRouterSkill } from '../lib/types/commands/index.js'
import { buildContext } from '../lib/types/kernel/context.js'
import { validateText } from '../lib/types/kernel/schemas.js'

const HANDOFF = `---
at: "2026-12-08T15:40:00+08:00"
stage: prove
plan_version: 3
---
# 交接

## 现在在哪

实证段第 2 轮，方案 v3。e1 跑完，判决 supported；e2 的基线还没定。

## 下一步

先把 e2 的基线定下来再跑，从 experiments/e2/prereg.yaml 的 baselines 开始。

## 悬而未决与坑

- e2 的基线等人定：CaMeL 要求能力标注，会改变对照的信息量。
- 跑 e1 时环境变量漏进了 seed；现在 run.py 只读 config.yaml。
`

async function temp() {
  return mkdtemp(join(tmpdir(), 'ros-handoff-'))
}

test('a handoff reads into the four facts a briefing needs', async () => {
  const root = await temp()
  try {
    await writeFile(join(root, 'handoff.md'), HANDOFF)
    const read = await readHandoff(root)
    assert.deepEqual(read.errors, [])
    const handoff = read.handoff
    assert.ok(handoff !== null)
    assert.equal(handoff.at, '2026-12-08T15:40:00+08:00')
    assert.equal(handoff.stage, 'prove')
    assert.equal(handoff.planVersion, 3)
    assert.match(handoff.next, /先把 e2 的基线定下来/)
    assert.equal(handoff.open.length, 2)
    assert.match(handoff.open[0], /CaMeL/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('a handoff without its frontmatter or a section is reported, not half-read', async () => {
  const root = await temp()
  try {
    await writeFile(join(root, 'handoff.md'), '# 交接\n\n## 下一步\n\n做一件事。\n')
    assert.match((await readHandoff(root)).errors.join('；'), /frontmatter/)
    await writeFile(join(root, 'handoff.md'), HANDOFF.replace('## 下一步', '## 计划'))
    assert.match((await readHandoff(root)).errors.join('；'), /下一步/)
    await writeFile(join(root, 'handoff.md'), HANDOFF.replace('at: "2026-12-08T15:40:00+08:00"', 'at: 昨天'))
    assert.match((await readHandoff(root)).errors.join('；'), /ISO-8601/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('age is counted from the handoff timestamp and the two facts it pins', async () => {
  const root = await temp()
  try {
    await writeFile(join(root, 'handoff.md'), HANDOFF)
    const handoff = (await readHandoff(root)).handoff
    assert.ok(handoff !== null)
    const events = [
      { ts: '2026-12-08T06:00:00.000Z', type: 'artifact.write' },
      { ts: '2026-12-08T16:00:00.000Z', type: 'artifact.write' },
      { ts: '2026-12-08T17:00:00.000Z', type: 'run.execute' },
    ]
    const fresh = handoffAge(handoff, { stage: 'prove', planVersion: 3, events, total: 3 })
    assert.equal(fresh.eventsSince, 2)
    assert.equal(fresh.stale, false)
    assert.deepEqual(fresh.view.reasons, [])

    const drifted = handoffAge(handoff, { stage: 'present', planVersion: 4, events, total: 3 })
    assert.equal(drifted.stale, true)
    assert.match(drifted.view.reasons.join('；'), /方案 v3.*v4/)
    assert.match(drifted.view.reasons.join('；'), /prove 阶段.*present/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('more than twenty events after the handoff make it stale', async () => {
  const root = await temp()
  try {
    await writeFile(join(root, 'handoff.md'), HANDOFF)
    const handoff = (await readHandoff(root)).handoff
    assert.ok(handoff !== null)
    const events = new Array(21).fill(null).map((_, index) => ({
      ts: new Date(Date.parse('2026-12-08T16:00:00Z') + index * 60_000).toISOString(),
      type: 'artifact.write',
    }))
    const age = handoffAge(handoff, { stage: 'prove', planVersion: 3, events, total: events.length })
    assert.equal(age.eventsSince, 21)
    assert.equal(age.stale, true)
    assert.match(age.view.reasons.join('；'), /21 条事件/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('the briefing carries four lines at most, and a missing handoff says so', async () => {
  const root = await temp()
  try {
    await writeFile(join(root, 'handoff.md'), HANDOFF)
    const handoff = (await readHandoff(root)).handoff
    assert.ok(handoff !== null)
    const lines = renderHandoffBrief({
      ...handoff,
      eventsSince: 2,
      stale: true,
      reasons: ['交接之后已有 2 条事件'],
    })
    assert.equal(lines.length, 3)
    assert.match(lines[0], /^handoff=2026-12-08 15:40 stage=prove plan=v3 之后2条事件（已落后：/)
    assert.match(lines[1], /下一步：先把 e2 的基线定下来/)
    assert.match(lines[2], /悬而未决 2 条：/)
    assert.match(noHandoffLine(), /\/ros-session/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('the write channel accepts a handoff and refuses one that cannot be read', async () => {
  const root = await temp()
  try {
    const result = await writeArtifact(root, { path: 'handoff.md', content: HANDOFF })
    assert.equal(result.path, 'handoff.md')
    assert.equal(result.schema, 'handoff/v1')
    assert.equal(await readFile(join(root, 'handoff.md'), 'utf8'), HANDOFF)
    assert.deepEqual(validateText('handoff/v1', HANDOFF).errors, [])
    await assert.rejects(
      writeArtifact(root, { path: 'handoff.md', content: '# 交接\n\n没有 frontmatter。\n' }),
      /frontmatter|at|stage/,
    )
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('every skill start carries the handoff, not only /ros-session', async () => {
  const ws = await mkdtemp(join(tmpdir(), 'ros-handoff-ctx-'))
  try {
    await mkdir(join(ws, 'projects', 'p'), { recursive: true })
    await applyProject(ws, { id: 'p', root: 'projects/p', title: 'P', lifecycle: 'active' })
    const root = join(ws, 'projects', 'p')
    await writeFile(join(root, 'handoff.md'), HANDOFF)
    const context = await buildContext(
      { id: 'w', path: ws, title: 'W' },
      { id: 'p', root: 'projects/p', title: 'P', lifecycle: 'active' },
    )
    assert.match(context.text, /handoff=2026-12-08 15:40 stage=prove plan=v3/)
    assert.match(context.text, /下一步：先把 e2 的基线定下来/)
    assert.ok(context.handoff !== null)
    assert.equal(context.handoff?.open.length, 2)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('/ros routes the plain words about a handoff to the session skill', () => {
  assert.equal(resolveRouterSkill('记一下交接', 'prove'), 'ros-session')
  assert.equal(resolveRouterSkill('新会话，接手看看', 'present'), 'ros-session')
  assert.equal(resolveRouterSkill('把调研补完', 'frame'), 'ros-frame')
})
