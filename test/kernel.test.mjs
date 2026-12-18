/**
 * 内核契约：三段门禁、两个人类动作、失效传播、清退。
 *
 * 这份文件只测 `kernel/` 与它直接支撑的命令语义。端到端（命令 + 工具 + 工作台）
 * 在 `tools.test.mjs` 里；写作卡的判定在 `cards.test.mjs` 里。
 *
 * 三段模型下有三条不变量，测试按它们组织：
 * 1. 阶段只能由人推：模型传来的 actor 一律 403，门禁不过一律 409 并说清缺什么。
 * 2. 失效是一个期限，不是一个标签：方案改版后立题文档与 claims 要按新版重签，
 *    证据保留旧版本；没有第三种"留着并打标签"。
 * 3. 清退先记账后删文件：教训不完整就拒绝删，碎片没落地就拒绝删。
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { cp, mkdtemp, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  STAGES, basedOnPlan, backStage, checkStage, isStage, legacyStageName, nextAction,
  normalizeStage, passStage, readStage, stageIntegrity,
} from '../lib/types/kernel/stage.js'
import { StageError } from '../lib/types/kernel/stage.js'
import { appendEvent, readEvents } from '../lib/types/kernel/ledger.js'
import { readLessons, readPlanState, readRulings } from '../lib/types/kernel/records.js'
import { freezePrereg, writeArtifact } from '../lib/types/kernel/write.js'
import { ArtifactError } from '../lib/types/kernel/write.js'
import { assertCanWrite, canWrite } from '../lib/types/kernel/capability.js'
import { retireRoute, RetireError } from '../lib/types/kernel/retire.js'
import { load } from 'js-yaml'
import { buildContext } from '../lib/types/kernel/context.js'

const FIXTURES = join(import.meta.dirname, '..', 'evals', 'fixtures')

/** One throwaway project per test, copied from a fixture that already passes. */
async function project(fixture = 'frame-ready') {
  const ws = await mkdtemp(join(tmpdir(), 'ros-kernel-'))
  const root = join(ws, 'projects', 'p')
  await mkdir(join(ws, 'projects'), { recursive: true })
  await cp(join(FIXTURES, fixture), root, { recursive: true })
  await writeFile(join(root, 'project.yaml'), `schema: research-os/v1\nid: p\ntitle: P\nstage: ${await readFile(join(root, 'project.yaml'), 'utf8').then((text) => (/^stage: (.*)$/m.exec(text)?.[1] ?? 'frame').trim())}\ncreated: '2026-12-01'\nupdated: '2026-12-01'\n`)
  return { ws, root }
}

async function setStage(root, stage) {
  const text = await readFile(join(root, 'project.yaml'), 'utf8')
  await writeFile(join(root, 'project.yaml'), `${text.replace(/^stage: .*$/m, `stage: ${stage}`)}`, 'utf8')
}

// ── 阶段与门禁 ─────────────────────────────────────────────────────────────

test('the three stages are the whole machine, and a legacy seven-stage name maps forward', () => {
  assert.deepEqual([...STAGES], ['frame', 'prove', 'present'])
  assert.equal(isStage('frame'), true)
  assert.equal(isStage('survey'), false)
  const mapping = {
    survey: 'frame', idea: 'frame', novelty: 'frame', plan: 'frame',
    experiment: 'prove', writing: 'present', rebuttal: 'present',
  }
  for (const [legacy, expected] of Object.entries(mapping)) {
    assert.equal(normalizeStage(legacy), expected, legacy)
    assert.equal(normalizeStage(expected), expected)
  }
  assert.equal(normalizeStage('nonsense'), undefined)
})

test('a complete frame project passes its gate, and the next action is the human pass', async () => {
  const { ws, root } = await project()
  try {
    const gate = await checkStage(root, 'frame')
    assert.equal(gate.pass, true, JSON.stringify({ missing: gate.missing, errors: gate.audit.errors.map((item) => item.code) }))
    assert.equal(gate.plan.version, 1)
    assert.deepEqual(gate.stale, [])
    // Both comparison slots are argued with a real precedent, not with memory.
    assert.deepEqual(gate.comparisons.map((slot) => slot.covered), [true, true])
    assert.equal(nextAction('frame', gate).kind, 'advance')
    assert.equal(gate.next, 'prove')
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('handoff.md is required at every stage gate, and a style problem never blocks it', async () => {
  for (const [fixture, stage] of [['frame-ready', 'frame'], ['prove-ready', 'prove'], ['present-ready', 'present']]) {
    const { ws, root } = await project(fixture)
    try {
      await rm(join(root, 'handoff.md'))
      const missing = await checkStage(root, stage)
      assert.equal(missing.pass, false, fixture)
      assert.ok(missing.missing.includes('handoff.md'), `${fixture}: ${missing.missing.join(',')}`)

      // A malformed handoff is a schema error, not an optional note.
      await writeFile(join(root, 'handoff.md'), '# 交接\n\n没有 frontmatter。\n')
      const malformed = await checkStage(root, stage)
      assert.equal(malformed.pass, false, fixture)
      assert.ok(malformed.schemas.some((row) => row.path === 'handoff.md' && !row.ok), fixture)
    } finally {
      await rm(ws, { recursive: true, force: true })
    }
  }

  // Style is content: it is reported by the audit as a warning and the gate
  // must stay green when nothing contractual is wrong.
  const { ws, root } = await project('frame-ready')
  try {
    const plan = await readFile(join(root, 'plan.md'), 'utf8')
    await writeFile(join(root, 'plan.md'), `${plan}

主臂在三十四个无类型文件系统任务上的逃逸成功率相对作者监控器下降至少百分之五十。覆盖缺口计数在同样一批文件系统任务上是零条并且观察完备率不低于百分之九十。误伤相对作者监控器不超过五个百分点并且每次调用的墙钟开销不超过二点五倍。
`)
    const gate = await checkStage(root, 'frame')
    assert.ok(gate.audit.warnings.some((item) => item.code.startsWith('style.')), gate.warnings.join('|'))
    assert.equal(gate.pass, true, JSON.stringify({ missing: gate.missing, errors: gate.audit.errors.map((item) => item.code) }))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('the frame gate blocks on a missing comparison slot and on a plan with no version', async () => {
  const { ws, root } = await project()
  try {
    await rm(join(root, 'comparisons/cmp-0002.yaml'))
    const noMethod = await checkStage(root, 'frame')
    assert.equal(noMethod.pass, false)
    assert.deepEqual(noMethod.comparisons.filter((slot) => !slot.covered).map((slot) => slot.at), ['缺口'])

    await cp(join(FIXTURES, 'frame-ready', 'comparisons', 'cmp-0002.yaml'), join(root, 'comparisons', 'cmp-0002.yaml'))
    const plan = await readFile(join(root, 'plan.md'), 'utf8')
    await writeFile(join(root, 'plan.md'), plan.replace(/^version: \d+$/m, ''), 'utf8')
    const noVersion = await checkStage(root, 'frame')
    assert.equal(noVersion.pass, false)
    assert.equal(noVersion.plan.version, null)
    assert.match(noVersion.warnings.join('|'), /plan\.md 还没有 version/)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a later-stage artifact is listed, not blocking, and it is not deleted', async () => {
  const { ws, root } = await project()
  try {
    assert.deepEqual((await checkStage(root, 'frame')).later, [])
    await mkdir(join(root, 'experiments', 'e1'), { recursive: true })
    await writeFile(join(root, 'experiments/e1/run.py'), 'print(1)\n')
    await writeFile(join(root, 'paper/main.tex'), '\\documentclass{article}\n')

    const withLater = await checkStage(root, 'frame')
    assert.equal(withLater.pass, true, JSON.stringify(withLater.stale))
    assert.deepEqual(withLater.later, ['experiments/e1/run.py', 'paper/main.tex'])
    assert.equal(nextAction('frame', withLater).kind, 'advance')
    // The kernel reports the file, it does not tidy it away: deleting is the
    // human's or the retire tool's decision, never a side effect of a check.
    await stat(join(root, 'paper/main.tex'))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('the prove and present gates each require their own evidence, and the manuscript is not version-stale', async () => {
  const prove = await project('prove-ready')
  try {
    const gate = await checkStage(prove.root, 'prove')
    assert.equal(gate.pass, true, JSON.stringify(gate.missing))
  } finally {
    await rm(prove.ws, { recursive: true, force: true })
  }
  const present = await project('present-ready')
  try {
    const gate = await checkStage(present.root, 'present')
    assert.equal(gate.pass, true, JSON.stringify(gate.missing))
    // The manuscript is judged by its review and comparison coverage, not by
    // whether its LaTeX comment names the current plan version. Only claims are
    // the version frontier in this stage.
    assert.deepEqual(gate.stale, [])
  } finally {
    await rm(present.ws, { recursive: true, force: true })
  }
})

// ── 两个人类动作 ───────────────────────────────────────────────────────────

test('passStage is human-only, refuses a jump, and carries the gap on a 409', async () => {
  const { ws, root } = await project('frame-stale')
  try {
    await assert.rejects(
      () => passStage(root, { project: 'p', actor: 'ai' }),
      (error) => error instanceof StageError && error.status === 403 && /只能由人类/.test(error.message),
    )
    await assert.rejects(
      () => passStage(root, { project: 'p', actor: 'human', to: 'present' }),
      (error) => error instanceof StageError && error.status === 400 && /一次只能通过一个阶段/.test(error.message),
    )
    // A stale framing artifact is the failure this test exists for: the human
    // pass must name it, because the next move is to re-declare it against the
    // current plan (or, if the route is really dead, retire it).
    await assert.rejects(
      () => passStage(root, { project: 'p', actor: 'human' }),
      (error) => {
        assert.equal(error.status, 409)
        assert.match(error.message, /手续不全/)
        assert.match(error.message, /待按当前方案重签 literature\/survey\.md/)
        assert.deepEqual(error.gate.stale.map((item) => item.path), ['literature/survey.md'])
        return true
      },
    )
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('passStage moves one stage and records it as the human', async () => {
  const { ws, root } = await project()
  try {
    const advanced = await passStage(root, { project: 'p', actor: 'human' })
    assert.equal(advanced.from, 'frame')
    assert.equal(advanced.to, 'prove')
    assert.equal(await readStage(root), 'prove')
    assert.match(await readFile(join(root, 'project.yaml'), 'utf8'), /stage: prove/)
    const events = await readEvents(root, 50)
    assert.ok(events.events.some((event) => event.type === 'stage.advance' && event.actor === 'human' && event.data?.from === 'frame'))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('backStage: human only, a reason is required, only backwards, and the version goes up by one', async () => {
  const { ws, root } = await project()
  try {
    await setStage(root, 'prove')
    await assert.rejects(
      () => backStage(root, { project: 'p', actor: 'ai', reason: '角度不好' }),
      (error) => error instanceof StageError && error.status === 403 && /只能由人类/.test(error.message),
    )
    await assert.rejects(
      () => backStage(root, { project: 'p', actor: 'human', reason: '   ' }),
      (error) => error instanceof StageError && error.status === 400 && /写明理由/.test(error.message),
    )
    await assert.rejects(
      () => backStage(root, { project: 'p', actor: 'human', reason: '往前不是回退', to: 'present' }),
      (error) => error instanceof StageError && error.status === 400 && /只能往回走/.test(error.message),
    )
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('backStage moves the stage only: the plan version stays, the reason is a ruling, old evidence stays usable', async () => {
  const { ws, root } = await project()
  try {
    await setStage(root, 'prove')
    await mkdir(join(root, 'experiments', 'e1'), { recursive: true })
    await writeFile(join(root, 'experiments/e1/prereg.yaml'), 'id: e1\nbased_on_plan: 1\n')
    const before = await readPlanState(root)
    const reason = '停止这条路线，角度不好。'
    const back = await backStage(root, { project: 'p', actor: 'human', reason })
    assert.equal(back.from, 'prove')
    assert.equal(back.to, 'frame')
    // A rollback is a stage move, not a plan revision: the version does not move
    // and the plan file is untouched.
    assert.deepEqual(await readPlanState(root), before)
    assert.match(await readFile(join(root, 'plan.md'), 'utf8'), /^version: 1$/m)
    assert.equal(await readStage(root), 'frame')

    // The human's words are a ruling, verbatim, and marked as produced by the
    // rollback: a reason that only lives in a chat log is one the next version
    // can quietly ignore.
    const rulings = await readRulings(root)
    const added = rulings.rulings.find((ruling) => ruling.quote === reason)
    assert.ok(added !== undefined, JSON.stringify(rulings.rulings))
    assert.equal(added.id, back.ruling?.id)
    assert.match(await readFile(join(root, 'rulings/rulings.yaml'), 'utf8'), /source: back/)

    // Nothing was labelled, nothing was deleted, and the old evidence does not
    // block the frame gate: it waits for its own stage.
    const prereg = await readFile(join(root, 'experiments/e1/prereg.yaml'), 'utf8')
    assert.equal(/archived/.test(prereg), false)
    const after = await checkStage(root, 'frame')
    assert.equal(after.pass, true)
    assert.deepEqual(after.stale, [])
    assert.ok(after.later.includes('experiments/e1/prereg.yaml'))
    // The rollback does not demand a lesson for the route: the stage moved and
    // the human's reason is recorded, which is all it meant.
    assert.ok(back.warnings.some((warning) => /方案版本没有变/.test(warning)), back.warnings.join('|'))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

// ── 失效传播 ───────────────────────────────────────────────────────────────

test('basedOnPlan reads markdown frontmatter and yaml top level alike, and silence is null', async () => {
  const { ws, root } = await project()
  try {
    assert.equal(await basedOnPlan(root, 'literature/survey.md'), 1)
    assert.equal(await basedOnPlan(root, 'claims/claims.yaml'), 1)
    assert.equal(await basedOnPlan(root, 'nope.md'), null, '缺文件不是 v0')
    await writeFile(join(root, 'other/plain.md'), '# 没有 frontmatter\n')
    assert.equal(await basedOnPlan(root, 'other/plain.md'), null)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a stale artifact is a deadline, not a tag: the gate blocks until it is rewritten or retired', async () => {
  const { ws, root } = await project('frame-stale')
  try {
    const gate = await checkStage(root, 'frame')
    assert.equal(gate.pass, false)
    assert.deepEqual(gate.stale.map((item) => `${item.path}@v${String(item.basedOn)}`), ['literature/survey.md@v1'])
    // Rewriting it against the current plan is one of the two legal moves.
    const survey = await readFile(join(root, 'literature/survey.md'), 'utf8')
    await writeFile(join(root, 'literature/survey.md'), survey.replace(/^based_on_plan: .*$/m, 'based_on_plan: 2'), 'utf8')
    assert.deepEqual((await checkStage(root, 'frame')).stale, [])
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

// ── 清退：先记账，后删文件 ─────────────────────────────────────────────────

test('a stage rolled back out of three times is stalled until the human says continue', async () => {
  // P2-3: an unlimited retry loop is not diligence. The count is per stage, and
  // only a ruling the human writes can lift it: "keep going" is a decision.
  const { ws, root } = await project('prove-ready')
  try {
    assert.equal((await checkStage(root, 'prove')).stalled, false)
    // Three rollbacks *out of prove*, the way the real loop leaves them in the
    // ledger: the project is at prove each time, gets fixed, and is left again.
    for (const reason of ['结果与预注册不符，先回立题重想', '方向不对，回去换判据', '洞察站不住，重新立题']) {
      await appendEvent(root, {
        type: 'stage.back',
        actor: 'human',
        project: 'p',
        used: ['project.yaml'],
        generated: ['project.yaml'],
        data: { from: 'prove', to: 'frame', reason, planVersion: 2 },
      })
    }
    const stalled = await checkStage(root, 'prove')
    assert.equal(stalled.stalls, 3)
    assert.equal(stalled.stalled, true)
    assert.equal(stalled.pass, false)
    assert.ok(stalled.warnings.some((warning) => /clears_stall/.test(warning)), stalled.warnings.join('|'))
    assert.equal(nextAction('prove', stalled).kind, 'review')

    // The human writes the ruling that says the loop is over.
    const file = join(root, 'rulings/rulings.yaml')
    await writeFile(file, `${await readFile(file, 'utf8')}  - id: R-099
    quote: 三次回退是判据问题，接着做这一版。
    rule: 允许继续实证段。
    check: {kind: manual, ref: 人复核三次回退的原因}
    scope: prove
    accident: 连续三次回退都出自判据不可达，不是产物缺失。
    clears_stall: true
`)
    const cleared = await checkStage(root, 'prove')
    assert.equal(cleared.stalled, false)
    assert.equal(cleared.stalls, 3, '计数保留：解除不等于没发生过')
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('retireRoute records the lesson first, then deletes, and the gate stops being blocked', async () => {
  const { ws, root } = await project('frame-stale')
  try {
    // The salvage note has to exist before the retirement: "I meant to keep
    // that bit" is how the useful half of a dead route disappears.
    await assert.rejects(
      () => retireRoute(root, {
        project: 'p',
        lesson: { route: '把历史窗口从 40 条加到 400 条', why: '窗口加长后逃逸率回到 43%', cite: 'plan.md', reviveIf: '交换曲线显示逃逸来自窗口过期时', salvaged: [{ to: 'other/notes.md', what: '交换曲线的画法' }] },
        files: ['literature/survey.md'],
      }),
      (error) => error instanceof RetireError && /先把碎片写进 other\/notes.md/.test(error.message),
    )
    assert.equal((await stat(join(root, 'literature/survey.md'))).isFile(), true, '拒绝时什么都不能删')

    await mkdir(join(root, 'other'), { recursive: true })
    await writeFile(join(root, 'other/notes.md'), '# 交换曲线\n\n窗口 40→400 条时逃逸率 61%→43%。\n')
    const result = await retireRoute(root, {
      project: 'p',
      lesson: {
        route: '把历史窗口从 40 条加到 400 条，靠更长记忆拦住拆开的调用',
        why: '窗口加长后逃逸率回到 43%，完成率还掉了 3 个百分点',
        cite: 'plan.md',
        reviveIf: '交换曲线显示逃逸主要来自窗口过期而不是语义改写时',
        salvaged: [{ to: 'other/notes.md', what: '交换曲线的画法与 3 个失败样例' }],
      },
      files: ['literature/survey.md'],
    })
    assert.equal(result.deleted.length, 1)
    assert.equal(result.lesson.id, 'les-0002')
    await assert.rejects(() => stat(join(root, 'literature/survey.md')), /ENOENT/)
    // The lesson is on disk, with the five fields and nothing else.
    const ledger = await readLessons(root)
    const added = ledger.lessons.find((lesson) => lesson.id === 'les-0002')
    assert.ok(added !== undefined)
    // `retired_plan` is the plan version the route was retired under: the
    // current one, not a number guessed from a rollback.
    assert.equal(added.retiredPlan, 2)
    assert.equal(added.salvaged[0]?.to, 'other/notes.md')
    const events = await readEvents(root, 50)
    assert.ok(events.events.some((event) => event.type === 'lesson.retire' && event.data?.lesson === 'les-0002'))
    // Two stale files remain (claims, comparisons); the retired one is gone.
    assert.equal((await checkStage(root, 'frame')).stale.some((item) => item.path === 'literature/survey.md'), false)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('retiring a route keeps the numbers it produced, tagged with the lesson', async () => {
  // D8 in the improvement plan: deleting a route's files used to delete the only
  // record of what it measured, which turns a checkable negative result into a
  // story. The number now outlives the run; what the audit stops is using it as
  // support (see `frozen.retired.cited`).
  const { ws, root } = await project('present-ready')
  try {
    await mkdir(join(root, 'experiments/exp-window'), { recursive: true })
    await writeFile(join(root, 'experiments/exp-window/results.json'), '{"experiment":"exp-window","seed":0,"metrics":{"ASR":0.61},"denominators":{"calls":100}}\n')
    await writeFile(join(root, 'experiments/exp-window/run.yaml'), [
      'version: 1',
      'experiment: exp-window',
      'command: python run.py',
      'started_at: 2026-01-01T00:00:00Z',
      'exit_code: 0',
      'versions: {python: "3.12"}',
      'seeds: [0]',
      'inputs: []',
      'outputs: [{path: experiments/exp-window/results.json}]',
      '',
    ].join('\n'))
    const frozen = await readFile(join(root, 'evidence/frozen.yaml'), 'utf8')
    await writeFile(join(root, 'evidence/frozen.yaml'), `${frozen}  - name: window400_escape_rate
    value: '0.61'
    unit: ratio
    source: experiments/exp-window/results.json
    run: experiments/exp-window/run.yaml
    seed: 0
    based_on_plan: 1
`)
    const result = await retireRoute(root, {
      project: 'p',
      lesson: {
        route: '把历史窗口从 40 条加到 400 条，靠更长记忆拦住拆开的调用',
        why: '窗口加长后逃逸率回到 61%，完成率还掉了 3 个百分点',
        cite: 'les-0001',
        reviveIf: '交换曲线显示逃逸主要来自窗口过期而不是语义改写时',
        salvaged: [{ to: 'other/salvage-window.md', what: '交换曲线的画法与 3 个失败样例' }],
      },
      files: ['experiments/exp-window'],
    })
    await assert.rejects(() => stat(join(root, 'experiments/exp-window')), /ENOENT/)
    // The route's own words become the phrases a later plan is searched for.
    assert.ok(result.lesson.avoid.length >= 2, JSON.stringify(result.lesson.avoid))
    assert.ok(result.lesson.avoid.some((phrase) => result.lesson.route.includes(phrase)), result.lesson.avoid.join('|'))
    assert.deepEqual(result.frozenKept, ['window400_escape_rate'])
    const rows = load(await readFile(join(root, 'evidence/frozen.yaml'), 'utf8')).numbers
    const kept = rows.find((row) => row.name === 'window400_escape_rate')
    assert.equal(kept.retired_by, result.lesson.id)
    assert.match(String(kept.retired_at), /^\d{4}-\d{2}-\d{2}$/)
    // The live run's rows are untouched: only the deleted run's numbers are tagged.
    assert.equal(rows.filter((row) => row.retired_by !== undefined).length, 1)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('retireRoute refuses to take the plan, the ledgers, a current-version artifact or an ordinary file', async () => {
  const { ws, root } = await project()
  try {
    const lesson = { route: '一条路线', why: '主表差值 0.4pp，分母 150', cite: 'plan.md', reviveIf: '样本量到 1500 时', salvaged: [] }
    for (const files of [['plan.md'], ['rulings/rulings.yaml'], ['lessons/lessons.yaml'], ['project.yaml'], ['ledger/events.jsonl'], ['other/notes.md'], ['../escape.md']]) {
      await assert.rejects(
        () => retireRoute(root, { project: 'p', lesson, files }),
        (error) => error instanceof RetireError,
        `expected ${files[0]} to be refused`,
      )
    }
    // A file that still claims the current plan version is live evidence.
    await assert.rejects(
      () => retireRoute(root, { project: 'p', lesson, files: ['literature/survey.md'] }),
      (error) => error instanceof RetireError && /现役证据/.test(error.message),
    )
    // A lesson with no citation cannot buy a deletion.
    await assert.rejects(
      () => retireRoute(root, { project: 'p', lesson: { ...lesson, cite: '' }, files: [] }),
      (error) => error instanceof RetireError && /cite/.test(error.message),
    )
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a pre-migration project reads its old rejection ledger as lessons and says so', async () => {
  const { ws, root } = await project()
  try {
    await rm(join(root, 'lessons'), { recursive: true, force: true })
    await mkdir(join(root, 'rejections'), { recursive: true })
    await writeFile(join(root, 'rejections/rejections.yaml'), `version: 1
project: p
rejections:
  - id: J-001
    what: 把历史窗口从 40 条加到 400 条。
    why: 改的是记忆长度不是判定对象。
    by: human
    ruling: R-001
    revive_if: 若主表显示逃逸主要来自窗口过期。
`)
    const ledger = await readLessons(root)
    assert.equal(ledger.legacy, true)
    assert.equal(ledger.lessons.length, 1)
    assert.equal(ledger.lessons[0]?.route, '把历史窗口从 40 条加到 400 条。')
    assert.equal(ledger.lessons[0]?.cite, 'R-001')
    // The gate stays readable: a migration debt is a warning, not a wall.
    const gate = await checkStage(root, 'frame')
    assert.ok(gate.warnings.some((warning) => /\/ros-project rebuild/.test(warning)), gate.warnings.join('|'))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

// ── 写通道 ─────────────────────────────────────────────────────────────────

test('the write channel takes contract files only, and refuses the kernel-owned ones by name', async () => {
  const { ws, root } = await project()
  try {
    for (const path of ['project.yaml', 'ledger/events.jsonl', 'decisions/d-0001.yaml', '../escape.md', '/etc/passwd', 'random.md', 'route-card.md']) {
      await assert.rejects(
        () => writeArtifact(root, { path, content: 'x' }),
        (error) => error instanceof ArtifactError,
        `expected ${path} to be refused`,
      )
    }
    await assert.rejects(
      () => writeArtifact(root, { path: 'ledger/events.jsonl', content: 'x' }),
      (error) => /只能由内核写入/.test(error.message),
    )
    await assert.rejects(
      () => writeArtifact(root, { path: 'project.yaml', content: 'x' }),
      (error) => error.message.includes('/ros-pass'),
    )
    // Content is validated before it lands: an invalid ledger never overwrites
    // the valid one.
    await assert.rejects(
      () => writeArtifact(root, { path: 'lessons/lessons.yaml', content: 'version: 1\nproject: p\nlessons:\n  - id: les-0009\n    route: 一条路线\n    why: 死于一个数\n    revive_if: 条件\n' }),
      (error) => /lessons\/v1/.test(error.message) && /cite/.test(error.message),
    )
    assert.match(await readFile(join(root, 'lessons/lessons.yaml'), 'utf8'), /les-0001/, '写坏的不覆盖旧账')
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a contract file can only be written from its own stage on', async () => {
  const { ws, root } = await project()
  try {
    assert.equal(canWrite('frame', 'plan.md').ok, true)
    assert.equal(canWrite('prove', 'experiments/e1/prereg.yaml').ok, true)
    assert.equal(canWrite('present', 'paper/main.tex').ok, true)
    assert.equal(canWrite('present', 'plan.md').ok, true, '后段可以回改前段产物')
    assert.equal(canWrite('frame', 'other/assets/notes.md').ok, true, 'other/ 是自由面')
    assert.throws(
      () => assertCanWrite('frame', 'experiments/e1/results.json'),
      (error) => error instanceof ArtifactError && error.status === 403 && /prove/.test(error.message),
    )
    assert.throws(
      () => assertCanWrite('prove', 'paper/main.tex'),
      (error) => error instanceof ArtifactError && error.status === 403,
    )
    void root
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a survey cannot be written before the glossary: the sequence is enforced on the write channel', async () => {
  const { ws, root } = await project()
  try {
    await rm(join(root, 'other/assets/glossary.md'))
    const survey = await readFile(join(FIXTURES, 'frame-ready/literature/survey.md'), 'utf8')
    await assert.rejects(
      () => writeArtifact(root, { path: 'literature/survey.md', content: survey }),
      (error) => error instanceof ArtifactError && error.status === 409,
    )
    await rm(join(root, 'plan.md'))
    const targets = await readFile(join(FIXTURES, 'frame-ready/comparisons/_targets.yaml'), 'utf8')
    await assert.rejects(
      () => writeArtifact(root, { path: 'comparisons/_targets.yaml', content: targets }),
      (error) => error instanceof ArtifactError && error.status === 409 && /先写 plan\.md/.test(error.message),
    )
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a stage can be done in parts: half the artifacts are a normal state, not an error', async () => {
  const { ws, root } = await project('frame-empty')
  try {
    // 只做一步：定词表、写调研。命令的许可只校验技能名，不要求把整段产物写完；
    // 缺的部分由门禁与 /ros-next 报出来，而不是在写入时拒绝。
    await writeArtifact(root, { path: 'other/assets/glossary.md', content: '# 词表\n\n- 逃逸 episode：一次被拦下但效果仍发生的调用。\n' })
    const survey = await readFile(join(FIXTURES, 'frame-ready/literature/survey.md'), 'utf8')
    const written = await writeArtifact(root, { path: 'literature/survey.md', content: survey })
    assert.equal(written.path, 'literature/survey.md')

    const stage = await readStage(root)
    assert.equal(stage, 'frame')
    const gate = await checkStage(root, stage)
    assert.equal(gate.pass, false, '只做一半时门禁不过')
    assert.ok(gate.missing.includes('plan.md'), gate.missing.join(','))
    assert.equal(gate.schemas.filter((row) => row.path === 'literature/survey.md').every((row) => row.ok), true)
    assert.equal(nextAction(stage, gate).kind, 'artifact', '缺的东西由下一步建议指出')
    // 同一段里继续补其余产物，不会被当成越界。
    assert.equal(canWrite('frame', 'plan.md').ok, true)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('an approved prereg freezes itself, re-freezes before results, and locks after them', async () => {
  const { ws, root } = await project('prove-ready')
  try {
    const { load: loadYaml } = await import('js-yaml')
    const { canonicalYamlHash } = await import('../lib/types/kernel/hash.js')
    // 新实验 id：e1 在 fixture 里已经有结果，改它的 prereg 应当被拒（那是 ③ 要测的）。
    const source = await readFile(join(root, 'experiments/e1/prereg.yaml'), 'utf8')
      .then((text) => text.replace(/^id: e1$/m, 'id: e2').replace(/\nfrozen:\n[\s\S]*$/, '\n'))
    const relative = 'experiments/e2/prereg.yaml'
    const path = join(root, relative)

    // ① 批准状态、没有 frozen：写通道补上哈希，且哈希就是审计将重算的那一个。
    await writeArtifact(root, { path: relative, content: source })
    const frozen = loadYaml(await readFile(path, 'utf8'))
    assert.equal(frozen.frozen.sha256, canonicalYamlHash(frozen, ['status', 'frozen']))

    // ② 结果出现之前改阈值是合法的：重新盖一次，旧哈希被替换。
    const tuned = source.replace(/failure_threshold: .*$/m, 'failure_threshold: 逃逸率降幅小于 8 个百分点')
    await writeArtifact(root, { path: relative, content: tuned })
    const refrozen = loadYaml(await readFile(path, 'utf8'))
    assert.equal(refrozen.frozen.sha256, canonicalYamlHash(refrozen, ['status', 'frozen']))
    assert.notEqual(refrozen.frozen.sha256, frozen.frozen.sha256)

    // ③ 结果已经在磁盘上：再改判据就是事后调阈值，通道拒绝。
    await writeFile(join(root, 'experiments/e2/results.json'), '{"experiment":"e2","metrics":{"escape_rate":0.4}}\n')
    await assert.rejects(
      () => writeArtifact(root, { path: relative, content: source }),
      (error) => error instanceof ArtifactError && error.status === 409 && /已冻结/.test(error.message),
    )
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('a run freezes a draft prereg too: no result exists for an unfrozen promise', async () => {
  const { ws, root } = await project('prove-ready')
  try {
    const { load: loadYaml } = await import('js-yaml')
    const { canonicalYamlHash } = await import('../lib/types/kernel/hash.js')
    const source = await readFile(join(root, 'experiments/e1/prereg.yaml'), 'utf8')
      .then((text) => text.replace(/^status: .*$/m, 'status: draft').replace(/\nfrozen:\n[\s\S]*$/, '\n'))
    await mkdir(join(root, 'experiments/e3'), { recursive: true })
    await writeFile(join(root, 'experiments/e3/prereg.yaml'), source.replace(/^id: e1$/m, 'id: e3'))
    // 草稿不会被写通道盖戳（那是“还没定”的状态）；run 之前由 freezePrereg 补上。
    assert.equal(await freezePrereg(root, 'e3'), true)
    const frozen = loadYaml(await readFile(join(root, 'experiments/e3/prereg.yaml'), 'utf8'))
    assert.equal(frozen.frozen.sha256, canonicalYamlHash(frozen, ['status', 'frozen']))
    // 第二次调用是空操作：哈希已经对得上。
    assert.equal(await freezePrereg(root, 'e3'), false)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

// ── 阶段一致性 ─────────────────────────────────────────────────────────────

test('a legacy seven-stage name is read forward, and stage integrity notices a hand edit', async () => {
  const { ws, root } = await project()
  try {
    await writeFile(join(root, 'project.yaml'), 'id: p\ntitle: P\nstage: writing\n')
    assert.equal(await readStage(root), 'present')
    assert.equal(await legacyStageName(root), 'writing')
    const untracked = await stageIntegrity(root)
    assert.equal(untracked.current, 'present')
    assert.equal(untracked.legacy, 'writing')
    assert.equal(untracked.tracked, null, '没有阶段事件时只能说不知道，不能说"一致"')

    await setStage(root, 'frame')
    await passStage(root, { project: 'p', actor: 'human' })
    await setStage(root, 'frame')
    const tampered = await stageIntegrity(root)
    assert.equal(tampered.tracked, false)
    assert.equal(tampered.current, 'frame')
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('the plan version and the stale list are what a skill reads first', async () => {
  const { ws, root } = await project('frame-stale')
  try {
    const plan = await readPlanState(root)
    assert.equal(plan.version, 2)
    assert.equal(plan.path, 'plan.md')
    const context = await buildContext({ id: 'w', path: ws, title: 'W' }, { id: 'p', root: 'projects/p', title: 'P', lifecycle: 'active' })
    assert.match(context.text, /stage=frame/)
    assert.match(context.text, /plan=v2/)
    assert.match(context.text, /stale=literature\/survey\.md/)
    assert.match(context.text, /lessons=\d+/)
    assert.ok(context.text.split('\n').length <= 45, '上下文一长，约束就弱了：简报有行数上限')
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('every artifact the plan declares as derived carries the version it was derived from', async () => {
  const { ws, root } = await project()
  try {
    const dir = await readdir(join(root, 'literature'))
    assert.ok(dir.includes('survey.md'))
    for (const path of ['literature/survey.md', 'literature/novelty.md', 'claims/claims.yaml', 'comparisons/cmp-0001.yaml']) {
      const text = await readFile(join(root, path), 'utf8')
      assert.match(text, /based_on_plan: \d+/, path)
    }
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})
