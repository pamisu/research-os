/**
 * 方案修订：任何阶段都能改写 plan.md，版本由写入通道加一。
 *
 * 这条测试守着三件一起成立的事：
 * 1. 改方案不是阶段动作：写 plan.md 不移动 stage，也不新增裁决。
 * 2. 版本只属于内容：相同内容重写不升版；版本由通道改，模型提交的版本会被覆盖。
 * 3. 失效传播到主张为止：改版后 claims 要重签，实验与冻结表保留原版本，
 *    只作为 behind 显示，不挡门禁。
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { checkStage, readStage } from '../lib/types/kernel/stage.js'
import { readPlanState, readRulings } from '../lib/types/kernel/records.js'
import { readEvents } from '../lib/types/kernel/ledger.js'
import { writeArtifact } from '../lib/types/kernel/write.js'

const FIXTURES = join(import.meta.dirname, '..', 'evals', 'fixtures')

async function project(fixture) {
  const ws = await mkdtemp(join(tmpdir(), 'ros-plan-'))
  const root = join(ws, 'projects', 'p')
  await cp(join(FIXTURES, fixture), root, { recursive: true })
  return { ws, root }
}

/** Rewrite a file's only version pin; the content a re-declaration actually changes. */
async function reDeclare(root, relative) {
  const text = await readFile(join(root, relative), 'utf8')
  const next = text.replace(/^based_on_plan: \d+$/m, 'based_on_plan: 2')
  await writeArtifact(root, { path: relative, content: next })
}

test('a plan revision in prove bumps the version, records the amendment, and moves no stage', async () => {
  const { ws, root } = await project('prove-ready')
  try {
    const before = await readPlanState(root)
    assert.equal(before.version, 1)
    const plan = await readFile(join(root, 'plan.md'), 'utf8')
    const revised = plan.replace('framing: within', 'framing: reframe')
    const written = await writeArtifact(root, { path: 'plan.md', content: revised, skill: 'ros-prove' })

    assert.deepEqual(written.plan, { from: 1, to: 2, bumped: true, changed: true })
    assert.equal((await readPlanState(root)).version, 2)
    assert.equal(await readStage(root), 'prove', '方案改版不是阶段动作')
    const events = await readEvents(root, 50)
    const amend = events.events.find((event) => event.type === 'plan.amend')
    assert.equal(amend?.data?.from, 1)
    assert.equal(amend?.data?.to, 2)
    // The human's authority is untouched: no ruling was manufactured, and the
    // stage did not move.
    assert.equal((await readRulings(root)).rulings.some((ruling) => ruling.source === 'back'), false)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('rewriting the same plan or its version line is not a revision: no bump, no event', async () => {
  const { ws, root } = await project('frame-ready')
  try {
    const plan = await readFile(join(root, 'plan.md'), 'utf8')
    const same = await writeArtifact(root, { path: 'plan.md', content: plan, skill: 'ros-frame' })
    assert.equal(same.plan?.bumped, false)
    assert.equal((await readPlanState(root)).version, 1)

    // A manually raised version with the same substance is normalized back: the
    // channel owns the number, so a typo fix does not silently become v9.
    const bumpedOnly = await writeArtifact(root, { path: 'plan.md', content: plan.replace(/^version: 1$/m, 'version: 9'), skill: 'ros-frame' })
    assert.equal(bumpedOnly.plan?.bumped, false)
    assert.equal((await readPlanState(root)).version, 1)
    const events = await readEvents(root, 50)
    assert.equal(events.events.some((event) => event.type === 'plan.amend'), false)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('after a plan revision, claims are re-declared and old evidence stays admissible', async () => {
  const { ws, root } = await project('prove-ready')
  try {
    const plan = await readFile(join(root, 'plan.md'), 'utf8')
    await writeArtifact(root, {
      path: 'plan.md',
      content: plan.replace('framing: within', 'framing: reframe'),
      skill: 'ros-prove',
    })

    const beforeClaims = await checkStage(root, 'prove')
    assert.deepEqual(beforeClaims.stale.map((item) => item.path), ['claims/claims.yaml'])
    assert.equal(beforeClaims.pass, false)

    // Re-declaring the claim ledger against v2 is the whole update; the
    // experiment, its prereg, results, verdict and frozen numbers stay at v1.
    await reDeclare(root, 'claims/claims.yaml')
    await writeFile(join(root, 'handoff.md'), (await readFile(join(root, 'handoff.md'), 'utf8')).replace('plan_version: 1', 'plan_version: 2'))
    const after = await checkStage(root, 'prove')
    assert.deepEqual(after.stale, [])
    assert.equal(after.pass, true, JSON.stringify(after.warnings))
    assert.ok(after.behind.some((item) => item.path.startsWith('experiments/')), JSON.stringify(after.behind))
    // Nothing was deleted for the version change.
    assert.match(await readFile(join(root, 'experiments/e1/prereg.yaml'), 'utf8'), /based_on_plan: 1/)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('the present gate treats claims as the version frontier and leaves the paper version alone', async () => {
  const { ws, root } = await project('present-ready')
  try {
    assert.equal((await checkStage(root, 'present')).pass, true)
    const plan = await readFile(join(root, 'plan.md'), 'utf8')
    await writeArtifact(root, {
      path: 'plan.md',
      content: plan.replace('framing: within', 'framing: reframe'),
      skill: 'ros-present',
    })
    const stale = await checkStage(root, 'present')
    assert.deepEqual(stale.stale.map((item) => item.path), ['claims/claims.yaml'])
    assert.equal(stale.pass, false)
    // The paper may name the old plan version without blocking; evidence is
    // provenance, and the claim ledger is what must be re-declared.
    await reDeclare(root, 'claims/claims.yaml')
    await writeFile(join(root, 'handoff.md'), (await readFile(join(root, 'handoff.md'), 'utf8')).replace('plan_version: 1', 'plan_version: 2'))
    assert.equal((await checkStage(root, 'present')).pass, true)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('later-stage evidence does not block an earlier gate', async () => {
  const { ws, root } = await project('frame-ready')
  try {
    // A project that went back a stage keeps a complete experiment on disk.
    for (const relative of [
      'experiments/e1/prereg.yaml',
      'experiments/e1/results.json',
      'experiments/e1/verdict.md',
      'experiments/e1/run.py',
      'experiments/e1/run.yaml',
      'evidence/frozen.yaml',
    ]) {
      await cp(join(FIXTURES, 'prove-ready', relative), join(root, relative))
    }
    const gate = await checkStage(root, 'frame')
    assert.equal(gate.pass, true, JSON.stringify({ missing: gate.missing, stale: gate.stale, errors: gate.audit.errors.map((item) => item.code) }))
    assert.ok(gate.later.includes('experiments/e1/prereg.yaml'))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})
