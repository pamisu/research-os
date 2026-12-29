#!/usr/bin/env node
/**
 * Skill eval + adversarial suite (three-stage model, 2026-12-07 redesign).
 *
 * What this script can prove deterministically, without a live model:
 *   1. the skill catalog satisfies the manifest contract (count, caps, bodies,
 *      delegates that resolve to reference documents, outputs inside the write
 *      allowlist) and every stage owns exactly one skill;
 *   2. every eval file parses and names a real fixture, and each of the five
 *      fixtures is in the state its name claims (blocked / ready / stale);
 *   3. the kernel behaves as the redesign promises: `plan/v1` rejects a plan
 *      without an insight, a component without a counterexample, an orphan
 *      component and an unused challenge; `based_on_plan` older than the plan
 *      version is reported as stale; only a human may pass or go back, and only
 *      one stage at a time; comparison cards must resolve their quotes and
 *      citations; a ruling without a check and a lesson without `revive_if`
 *      are refused; the write channel and stage capability still hold.
 *
 * 随决策卡机制移除而删除的旧用例（`decisions/`、`openDecision`、`resolveDecision`、
 * `/ros-approve`、waiver 覆盖、question ≥3 候选、method ≥2 候选、决策最小数匹配
 * kernel）：这些机制在产品里已不存在，留着测试只会把已删的东西供起来。它们的位置
 * 由上面的新用例接替：单方案 `plan/v1`、失效传播 `based_on_plan`、人类权威
 * `passStage`/`backStage`、三本账 `rulings`/`lessons`/`comparisons`。
 *
 * What it does NOT prove: that a language model follows a skill body better than
 * a single prompt. That needs a live model run (M5 manual step), and the report
 * says so instead of implying a measured increment.
 *
 * Usage: node scripts/skill-eval.mjs [--json]
 */
import assert from 'node:assert/strict'
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { load as loadYaml } from 'js-yaml'
import { assertCanWrite, canWrite } from '../lib/types/kernel/capability.js'
import { buildContext } from '../lib/types/kernel/context.js'
import { readRulings } from '../lib/types/kernel/records.js'
import { basedOnPlan, checkStage, backStage, passStage, readStage, STAGES, STAGE_SKILL, StageError } from '../lib/types/kernel/stage.js'
import { ArtifactError, WRITABLE, writeArtifact } from '../lib/types/kernel/write.js'
import { splitFrontmatter, validateData, validateText } from '../lib/types/kernel/schemas.js'
import { loadCards } from '../lib/types/kernel/cards.js'
import { loadCatalog, resolveSkillStart, SkillError, MAX_HUMAN_SKILLS } from '../lib/types/skills/registry.js'

const packageRoot = resolve(import.meta.dirname, '..')
const fixturesDir = resolve(packageRoot, 'evals', 'fixtures')
const results = []
let failures = 0

function pass(name, detail) {
  results.push({ name, ok: true, detail })
}
function fail(name, detail) {
  failures += 1
  results.push({ name, ok: false, detail })
}
async function check(name, fn) {
  try {
    const detail = await fn()
    pass(name, detail)
  } catch (error) {
    fail(name, error instanceof Error ? error.message : String(error))
  }
}

function isWritable(path) {
  return WRITABLE.some((item) => item.re.test(path))
}

/** Artifacts produced by a tool step (LaTeX compile) rather than an artifact write. */
const DERIVED_OUTPUTS = new Set(['paper/main.pdf'])

const FIXTURES = ['frame-empty', 'frame-ready', 'frame-stale', 'prove-ready', 'present-ready']

/**
 * Copy one fixture into a throw-away directory.
 *
 * Every mutation test starts from a fixture that is known to pass (or known to
 * be blocked), so a failing assertion has exactly one cause: the defect the test
 * introduces. Building the same project from scratch in each test would let a
 * setup mistake look like a kernel result.
 */
async function fixture(name) {
  const ws = await mkdtemp(join(tmpdir(), 'ros-eval-'))
  const root = join(ws, name)
  await cp(join(fixturesDir, name), root, { recursive: true })
  return { ws, root, cleanup: () => rm(ws, { recursive: true, force: true }) }
}

async function replaceIn(root, relative, from, to) {
  const path = join(root, relative)
  const text = await readFile(path, 'utf8')
  assert.ok(text.includes(from), `${relative} 里找不到要替换的片段：${from.slice(0, 40)}`)
  await writeFile(path, text.replace(from, to), 'utf8')
}

async function removeLine(root, relative, line) {
  const path = join(root, relative)
  const text = await readFile(path, 'utf8')
  assert.ok(text.includes(line), `${relative} 里找不到要删除的行：${line}`)
  await writeFile(path, text.split('\n').filter((row) => !row.includes(line)).join('\n'), 'utf8')
}

function codes(report) {
  return report.errors.map((item) => item.code)
}
function warnCodes(report) {
  return report.warnings.map((item) => item.code)
}

async function gateOf(root, stage) {
  return checkStage(root, stage ?? await readStage(root))
}

// ── 1. catalog contract ─────────────────────────────────────────────────────
const catalog = loadCatalog()

await check('skill catalog validates (manifests, caps, bodies, evals)', () => {
  if (catalog.errors.length > 0) throw new Error(catalog.errors.map((item) => `${item.skill}: ${item.reason}`).join('; '))
  return `${String(catalog.skills.size)} skills, ${String(catalog.human.length)} human-visible`
})

await check(`human-visible entries are capped at ${MAX_HUMAN_SKILLS}`, () => {
  assert.ok(catalog.human.length <= MAX_HUMAN_SKILLS)
  return catalog.human.map((skill) => skill.name).join(', ')
})

await check('each stage owns exactly one skill', () => {
  // The stage table is the single place that maps a stage to a skill; a typo
  // here would arm the wrong skill and then refuse every write it makes.
  for (const stage of STAGES) {
    const name = STAGE_SKILL[stage]
    const skill = catalog.skills.get(name)
    assert.ok(skill !== undefined, `${stage}: 没有 ${name} 这个技能`)
    assert.equal(skill.kind, 'primary', `${name}: 阶段技能必须是 primary`)
    assert.equal(skill.stage, stage, `${name}: manifest.stage 必须是 ${stage}`)
  }
  assert.equal(STAGES.length, 3)
  // `ros-rebuild` is primary too, but only `/ros-project` opens it; the count
  // that matters is what a human may type.
  const primary = [...catalog.skills.values()].filter((skill) => skill.kind === 'primary' && skill.name !== 'ros-rebuild')
  assert.equal(primary.length, STAGES.length + 4, '阶段技能 3 个 + 跨阶段评审、交接、只读推荐与只读体检 4 个')
  return STAGES.map((stage) => `${stage}=${STAGE_SKILL[stage]}`).join(', ')
})

await check('skill bodies stay within the budget and do not repeat the shared rule block', () => {
  let total = 0
  for (const skill of catalog.skills.values()) {
    total += Buffer.byteLength(skill.body, 'utf8')
    assert.ok(!skill.body.includes('## 房间规则'), `${skill.name}: duplicated room-rules block`)
    if (skill.kind === 'primary' || skill.kind === 'router') {
      assert.ok(skill.bodyLines <= 120, `${skill.name}: ${String(skill.bodyLines)} lines > 120`)
      assert.ok(Buffer.byteLength(skill.body, 'utf8') <= 8000, `${skill.name}: body > 8000 bytes`)
    }
  }
  assert.ok(total <= 42000, `total body bytes ${String(total)} > 42000`)
  return `${String(total)} bytes across ${String(catalog.skills.size)} bodies`
})

await check('every primary skill declares outputs and forbid lists, and no decisions', () => {
  // `decisions` survives in the manifest schema only so a stale manifest fails
  // loudly; a skill that still declares one is claiming a mechanism that is gone.
  for (const skill of catalog.human) {
    if (skill.kind !== 'primary') continue
    assert.ok(skill.readOnly ? skill.outputs.length === 0 : skill.outputs.length > 0, `${skill.name}: outputs`)
    assert.ok(skill.forbid.length > 0, `${skill.name}: forbid`)
    assert.equal(skill.decisions.length, 0, `${skill.name}: 决策卡机制已移除，manifest 里不该再声明 decisions`)
  }
  return 'outputs + forbid declared; decisions empty'
})

await check('declared outputs are inside the write allowlist', () => {
  for (const skill of catalog.human) {
    for (const output of skill.outputs) {
      if (DERIVED_OUTPUTS.has(output.path)) continue
      assert.ok(!output.path.startsWith('decisions/'), `${skill.name}: decisions/ 不再是可写产物`)
      assert.ok(isWritable(output.path.replace('*', 'cmp-0001')), `${skill.name}: output ${output.path} is not writable`)
      if (output.schema !== undefined) {
        assert.ok(validateData(output.schema, {}).length > 0, `${skill.name}: output ${output.path} 声明了未知 schema ${output.schema}`)
      }
    }
  }
  return `${String(catalog.human.reduce((sum, skill) => sum + skill.outputs.length, 0))} outputs inside the allowlist`
})

await check('delegates resolve to existing reference documents, and a reference is not a startable skill', () => {
  // There is no sub-skill tier: a detail procedure is a reference document.
  // A typo in `delegates` would silently lose the procedure, so the file has to
  // exist; and asking to start a reference document has to fail with its path.
  const referenceDir = resolve(packageRoot, 'skills', 'references')
  let count = 0
  for (const skill of catalog.skills.values()) {
    assert.ok(skill.delegates.length <= 8, `${skill.name}: ${String(skill.delegates.length)} references > 8`)
    for (const delegate of skill.delegates) {
      const file = resolve(referenceDir, `${delegate}.md`)
      assert.ok(existsSync(file), `${skill.name}: delegate ${delegate} 没有对应的 references/${delegate}.md`)
      count += 1
    }
  }
  const referenceCount = readdirSync(referenceDir).filter((name) => name.endsWith('.md')).length
  assert.throws(() => resolveSkillStart(catalog, 'ros-outline'),
    (error) => error instanceof SkillError && /references\/ros-outline\.md/.test(error.message))
  assert.throws(() => resolveSkillStart(catalog, 'ros-claims'), (error) => error instanceof SkillError)
  const started = resolveSkillStart(catalog, 'ros-frame')
  assert.equal(started.skill.name, 'ros-frame')
  return `${String(count)} delegate links, ${String(referenceCount)} reference documents on disk`
})

await check('every eval file parses and names an existing fixture', () => {
  let count = 0
  const named = new Set()
  for (const skill of catalog.skills.values()) {
    for (const kind of ['normal', 'forbidden']) {
      const file = join(skill.dir, 'evals', `${kind}.yaml`)
      const parsed = loadYaml(readFileSync(file, 'utf8'))
      const cases = Array.isArray(parsed) ? parsed : [parsed]
      assert.ok(cases.length > 0, `${skill.name}/${kind}: empty`)
      for (const [index, value] of cases.entries()) {
        const label = `${skill.name}/${kind}[${String(index)}]`
        assert.ok(value !== null && typeof value === 'object', label)
        assert.equal(typeof value.case, 'string', `${label}: case`)
        assert.equal(typeof value.input, 'string', `${label}: input`)
        assert.ok(value.expect !== null && typeof value.expect === 'object', `${label}: expect`)
        if (typeof value.fixture === 'string' && value.fixture.startsWith('fixtures/')) {
          const name = value.fixture.slice('fixtures/'.length)
          const fixtureRoot = resolve(fixturesDir, name)
          assert.ok(existsSync(join(fixtureRoot, 'project.yaml')), `${label}: fixture ${value.fixture} missing`)
          named.add(name)
        }
        count += 1
      }
    }
  }
  assert.ok(named.size > 0, 'no eval file names a fixture')
  return `${String(count)} eval cases naming ${[...named].sort().join(', ')}`
})

// ── 2. fixture states ──────────────────────────────────────────────────────
await check('frames: the five fixtures exist and each declares a new stage name', async () => {
  const stages = {}
  for (const name of FIXTURES) {
    assert.ok(existsSync(join(fixturesDir, name, 'project.yaml')), `${name}: project.yaml 缺失`)
    stages[name] = await readStage(join(fixturesDir, name))
  }
  assert.deepEqual(Object.keys(stages).sort(), [...FIXTURES].sort())
  assert.equal(stages['frame-empty'], 'frame')
  assert.equal(stages['frame-ready'], 'frame')
  assert.equal(stages['frame-stale'], 'frame')
  assert.equal(stages['prove-ready'], 'prove')
  assert.equal(stages['present-ready'], 'present')
  return Object.entries(stages).map(([name, stage]) => `${name}=${stage}`).join(', ')
})

await check('frame-empty is a blocked starting point, not a pre-solved project', async () => {
  const gate = await gateOf(join(fixturesDir, 'frame-empty'), 'frame')
  assert.equal(gate.pass, false)
  assert.ok(gate.missing.includes('plan.md'), 'missing 里要有 plan.md')
  assert.ok(gate.missing.includes('literature/survey.md'))
  assert.deepEqual(gate.stale, [])
  assert.equal(gate.later.length, 0)
  return `blocked; missing ${String(gate.missing.length)} artifacts`
})

await check('frame-ready passes the frame gate', async () => {
  const gate = await gateOf(join(fixturesDir, 'frame-ready'), 'frame')
  if (!gate.pass) {
    throw new Error(`frame-ready 应该过门禁，实际：${JSON.stringify({
      missing: gate.missing,
      stale: gate.stale,
      schemas: gate.schemas.filter((item) => !item.ok),
      errors: gate.audit.errors.map((item) => item.code),
      structure: gate.structure,
      lifecycle: gate.lifecycle,
    })}`)
  }
  return `plan=v${String(gate.plan.version)}, comparisons=${gate.comparisons.map((slot) => `${slot.at}${slot.covered ? '✓' : '✗'}`).join(' ')}`
})

await check('prove-ready passes the prove gate and its evidence is frozen', async () => {
  const gate = await gateOf(join(fixturesDir, 'prove-ready'), 'prove')
  if (!gate.pass) {
    throw new Error(`prove-ready 应该过门禁，实际：${JSON.stringify({
      missing: gate.missing,
      stale: gate.stale,
      schemas: gate.schemas.filter((item) => !item.ok),
      errors: gate.audit.errors.map((item) => item.code),
    })}`)
  }
  const prereg = loadYaml(readFileSync(join(fixturesDir, 'prove-ready', 'experiments/e1/prereg.yaml'), 'utf8'))
  assert.equal(typeof prereg.frozen?.sha256, 'string', 'prereg 必须有 frozen.sha256')
  assert.equal(prereg.based_on_plan, gate.plan.version, 'prereg 的 based_on_plan 必须等于方案版本')
  const frozen = loadYaml(readFileSync(join(fixturesDir, 'prove-ready', 'evidence/frozen.yaml'), 'utf8'))
  assert.ok(frozen.numbers.length >= 3, 'frozen 表至少三行')
  return `plan=v${String(gate.plan.version)}, ${String(frozen.numbers.length)} frozen numbers`
})

await check('present-ready passes the present gate', async () => {
  const gate = await gateOf(join(fixturesDir, 'present-ready'), 'present')
  if (!gate.pass) {
    throw new Error(`present-ready 应该过门禁，实际：${JSON.stringify({
      missing: gate.missing,
      stale: gate.stale,
      schemas: gate.schemas.filter((item) => !item.ok),
      errors: gate.audit.errors.map((item) => item.code),
    })}`)
  }
  return `plan=v${String(gate.plan.version)}, reviews=${String(gate.audit.counts.reviews ?? 0)}`
})

await check('frame-stale is blocked by one stale artifact, not by a missing one', async () => {
  const gate = await gateOf(join(fixturesDir, 'frame-stale'), 'frame')
  assert.equal(gate.pass, false)
  assert.deepEqual(gate.missing, [])
  assert.equal(gate.stale.length, 1, `只应有一条 stale，实际：${JSON.stringify(gate.stale)}`)
  assert.equal(gate.stale[0].path, 'literature/survey.md')
  assert.equal(gate.stale[0].basedOn, 1)
  assert.equal(gate.stale[0].current, 2)
  assert.equal(gate.artifactPass, true, '产物齐了，只是过期')
  return `${gate.stale[0].path} based_on_plan=1 < plan v2`
})

// ── 3. plan/v1 ─────────────────────────────────────────────────────────────
const framePlanText = readFileSync(join(fixturesDir, 'frame-ready', 'plan.md'), 'utf8')
const planFront = splitFrontmatter(framePlanText)

await check('plan/v1 accepts the fixture plan', () => {
  assert.equal(planFront.present, true)
  const errors = validateData('plan/v1', planFront.data)
  assert.deepEqual(errors, [])
  return `version=${String(planFront.data.version)}, ${String(planFront.data.challenges.length)} challenges, ${String(planFront.data.components.length)} components`
})

await check('plan/v1 refuses a plan without an insight', () => {
  const data = { ...planFront.data }
  delete data.insight
  const errors = validateData('plan/v1', data)
  assert.ok(errors.some((error) => error.includes('insight')), errors.join('; '))
  return errors.find((error) => error.includes('insight'))
})

await check('plan/v1 refuses a component without a counterexample', () => {
  const data = structuredClone(planFront.data)
  delete data.components[0].counterexample
  const errors = validateData('plan/v1', data)
  assert.ok(errors.some((error) => error.includes('counterexample')), errors.join('; '))
  return errors.find((error) => error.includes('counterexample'))
})

await check('plan/v1 refuses an orphan component (motivated_by points nowhere)', () => {
  const data = structuredClone(planFront.data)
  data.components[0].motivated_by = 'ch9'
  const errors = validateData('plan/v1', data)
  assert.ok(errors.some((error) => error.includes('孤儿')), errors.join('; '))
  return errors.find((error) => error.includes('孤儿'))
})

await check('plan/v1 refuses a challenge no component answers', () => {
  const data = structuredClone(planFront.data)
  data.challenges.push({ id: 'ch3', statement: '没人承接的挑战，只写在方案里好看。' })
  const errors = validateData('plan/v1', data)
  assert.ok(errors.some((error) => error.includes('ch3') && error.includes('没有任何组件')), errors.join('; '))
  return errors.find((error) => error.includes('没有任何组件'))
})

await check('plan/v1 refuses an insight that copies the gap statement', () => {
  const data = structuredClone(planFront.data)
  data.insight = data.problem
  const errors = validateData('plan/v1', data)
  assert.ok(errors.some((error) => error.includes('一字不差')), errors.join('; '))
  return errors.find((error) => error.includes('一字不差'))
})

// ── 4. plan version and staleness ──────────────────────────────────────────
await check('a lower based_on_plan makes the artifact stale and blocks the gate', async () => {
  const { root, cleanup } = await fixture('frame-ready')
  try {
    await replaceIn(root, 'literature/survey.md', 'based_on_plan: 1', 'based_on_plan: 0')
    const gate = await gateOf(root, 'frame')
    assert.equal(gate.pass, false)
    assert.deepEqual(gate.stale.map((item) => [item.path, item.basedOn, item.current]), [['literature/survey.md', 0, 1]])
    return 'survey based_on_plan=0 < plan v1 → stale'
  } finally {
    await cleanup()
  }
})

await check('a missing based_on_plan is stale, not current', async () => {
  const { root, cleanup } = await fixture('frame-ready')
  try {
    await removeLine(root, 'literature/novelty.md', 'based_on_plan: 1')
    assert.equal(await basedOnPlan(root, 'literature/novelty.md'), null)
    const gate = await gateOf(root, 'frame')
    assert.equal(gate.pass, false)
    assert.ok(gate.stale.some((item) => item.path === 'literature/novelty.md' && item.basedOn === null))
    return 'novelty.md without based_on_plan → stale (silence is not evidence)'
  } finally {
    await cleanup()
  }
})

await check('a plan without version blocks the frame gate and is reported by the audit', async () => {
  const { root, cleanup } = await fixture('frame-ready')
  try {
    await removeLine(root, 'plan.md', 'version: 1')
    const gate = await gateOf(root, 'frame')
    assert.equal(gate.pass, false)
    assert.equal(gate.plan.version, null)
    assert.ok(codes(gate.audit).includes('plan.version.missing'))
    return 'plan.version.missing + gate closed'
  } finally {
    await cleanup()
  }
})

await check('plan.version.regress direction: the gate compares against the plan, not the file mtime', async () => {
  const { root, cleanup } = await fixture('frame-stale')
  try {
    // Bumping the survey to the current version clears staleness; the plan
    // version itself is what the comparison is against.
    await replaceIn(root, 'literature/survey.md', 'based_on_plan: 1', 'based_on_plan: 2')
    const gate = await gateOf(root, 'frame')
    assert.equal(gate.stale.length, 0)
    assert.equal(gate.pass, true)
    return 'survey@2 against plan v2 → current'
  } finally {
    await cleanup()
  }
})

// ── 5. human authority: pass and back ──────────────────────────────────────
await check('passStage refuses an AI actor', async () => {
  const { root, cleanup } = await fixture('frame-ready')
  try {
    await assert.rejects(() => passStage(root, { project: 'frame-ready', actor: 'ai' }),
      (error) => error instanceof StageError && error.status === 403)
    assert.equal(await readStage(root), 'frame', '被拒之后阶段不能动')
    return 'actor=ai rejected with 403'
  } finally {
    await cleanup()
  }
})

await check('passStage refuses a failing gate', async () => {
  const { root, cleanup } = await fixture('frame-empty')
  try {
    await assert.rejects(() => passStage(root, { project: 'frame-empty', actor: 'human' }),
      (error) => error instanceof StageError && error.status === 409 && /手续不全/.test(error.message))
    assert.equal(await readStage(root), 'frame')
    return 'frame-empty blocked'
  } finally {
    await cleanup()
  }
})

await check('passStage refuses to skip a stage', async () => {
  const { root, cleanup } = await fixture('frame-ready')
  try {
    await assert.rejects(() => passStage(root, { project: 'frame-ready', actor: 'human', to: 'present' }),
      (error) => error instanceof StageError && error.status === 400 && /一次只能通过一个阶段/.test(error.message))
    return 'frame → present refused'
  } finally {
    await cleanup()
  }
})

await check('passStage moves frame to prove and records the advance', async () => {
  const { root, cleanup } = await fixture('frame-ready')
  try {
    const advance = await passStage(root, { project: 'frame-ready', actor: 'human' })
    assert.equal(advance.from, 'frame')
    assert.equal(advance.to, 'prove')
    assert.equal(await readStage(root), 'prove')
    const ledger = await readFile(join(root, 'ledger/events.jsonl'), 'utf8')
    assert.ok(ledger.includes('stage.advance'), 'ledger 里要有 stage.advance')
    assert.ok(ledger.includes('"actor":"human"'), 'actor 必须记成 human')
    return 'frame → prove, ledger stage.advance'
  } finally {
    await cleanup()
  }
})

await check('passStage refuses when the last stage already passed', async () => {
  const { root, cleanup } = await fixture('present-ready')
  try {
    await assert.rejects(() => passStage(root, { project: 'present-ready', actor: 'human' }),
      (error) => error instanceof StageError && error.status === 400 && /最后一个阶段/.test(error.message))
    return 'present is the last stage'
  } finally {
    await cleanup()
  }
})

await check('backStage refuses an AI actor and an empty reason', async () => {
  const { root, cleanup } = await fixture('prove-ready')
  try {
    await assert.rejects(() => backStage(root, { project: 'prove-ready', reason: '想回去', actor: 'ai' }),
      (error) => error instanceof StageError && error.status === 403)
    await assert.rejects(() => backStage(root, { project: 'prove-ready', reason: '   ', actor: 'human' }),
      (error) => error instanceof StageError && error.status === 400 && /理由/.test(error.message))
    assert.equal(await readStage(root), 'prove')
    return 'actor=ai and empty reason both refused'
  } finally {
    await cleanup()
  }
})

await check('backStage refuses to move forward', async () => {
  const { root, cleanup } = await fixture('prove-ready')
  try {
    await assert.rejects(() => backStage(root, { project: 'prove-ready', reason: '往前的回退不是回退', actor: 'human', to: 'present' }),
      (error) => error instanceof StageError && error.status === 400 && /往回走/.test(error.message))
    return 'prove → present through /ros-back refused'
  } finally {
    await cleanup()
  }
})

await check('backStage moves the stage only, records the reason in the event, and leaves the plan alone', async () => {
  const { root, cleanup } = await fixture('prove-ready')
  try {
    const reason = '护栏只记忆不判对象，先把判定对象改对'
    const back = await backStage(root, { project: 'prove-ready', reason, actor: 'human' })
    assert.equal(back.from, 'prove')
    assert.equal(back.to, 'frame')
    assert.equal(await readStage(root), 'frame')
    const plan = await readFile(join(root, 'plan.md'), 'utf8')
    assert.ok(plan.startsWith('---\nversion: 1'), '回退不改方案版本')
    const {readEvents} = await import('../lib/types/kernel/ledger.js')
    const event = (await readEvents(root, 100)).events.findLast(e => e.type === 'stage.back')
    assert.equal(event.data.reason, reason)
    assert.ok(!(await readRulings(root)).rulings.some(r => r.quote === reason))
    // 旧产物不删也不打标签：回退不是改方案，所以没有产物因为回退变成待重签。
    const verdict = splitFrontmatter(await readFile(join(root, 'experiments/e1/verdict.md'), 'utf8')).data
    assert.equal(verdict.verdict, 'support', '旧判决不能因为回退被改掉')
    assert.equal('archived_at' in verdict, false, '不再有归档标记：过期是期限，不是标签')
    const gate = await gateOf(root, 'frame')
    assert.deepEqual(gate.stale, [], '回退没有改方案，不应有立题文档或主张待重签')
    assert.ok(gate.later.includes('experiments/e1/prereg.yaml'), '旧实验列在 later 里即可')
    return `prove → frame, plan v${String(gate.plan.version)}, nothing stale, evidence waits in later`
  } finally {
    await cleanup()
  }
})

await check('comparison citations resolve against the search log', async () => {
  const gate = await gateOf(join(fixturesDir, 'frame-ready'), 'frame')
  assert.equal(codes(gate.audit).includes('comparison.cite.unresolved'), false)
  assert.deepEqual(gate.comparisons.filter((slot) => slot.covered).map((slot) => slot.at).sort(), ['方法', '缺口'])
  return '缺口✓ 方法✓, both cites resolve to literature/search-log.yaml'
})

await check('an unresolvable comparison citation is an error', async () => {
  const { root, cleanup } = await fixture('frame-ready')
  try {
    await replaceIn(root, 'comparisons/cmp-0001.yaml', 'cite: "arxiv:2610.31376 §IV"', 'cite: "arxiv:9999.99999 §IV"')
    const gate = await gateOf(root, 'frame')
    assert.equal(gate.pass, false)
    assert.ok(codes(gate.audit).includes('comparison.cite.unresolved'))
    return 'arxiv:9999.99999 解析不到 → comparison.cite.unresolved'
  } finally {
    await cleanup()
  }
})

await check('a comparison quote shorter than 12 characters is an error', async () => {
  const { root, cleanup } = await fixture('frame-ready')
  try {
    await replaceIn(root, 'comparisons/cmp-0002.yaml',
      'quote: "现有评测只报动作级攻击成功率与任务完成率，两者都不回答伤害是否真的没有发生"',
      'quote: "只报动作层指标"')
    const gate = await gateOf(root, 'frame')
    assert.ok(codes(gate.audit).includes('comparison.quote.short'))
    return '8 字引文 → comparison.quote.short'
  } finally {
    await cleanup()
  }
})

await check('a comparison diff that only says "better" is a warning, not a gate', async () => {
  const { root, cleanup } = await fixture('frame-ready')
  try {
    await replaceIn(root, 'comparisons/cmp-0002.yaml',
      'diff: 从动作层指标改成效果层未测量，并给出 5969/341/3 的检索分母；根因层拆解留给以后的对照工作。',
      'diff: 我们更全面，也更有效。')
    const gate = await gateOf(root, 'frame')
    assert.ok(warnCodes(gate.audit).includes('comparison.diff.vague'))
    assert.equal(gate.pass, true)
    return 'diff 只写"更全面/更有效" → comparison.diff.vague warning，门禁仍过'
  } finally {
    await cleanup()
  }
})

await check('a comparison check that points at no number, table or file is an error', async () => {
  const { root, cleanup } = await fixture('frame-ready')
  try {
    await replaceIn(root, 'comparisons/cmp-0002.yaml',
      'check: survey 缺口一节的分母（5969/341/3）与 literature/search-log.yaml 的 screening 三个数逐字一致，见 table 1',
      'check: 看着办')
    const gate = await gateOf(root, 'frame')
    assert.ok(codes(gate.audit).includes('comparison.check.missing'))
    return 'check 没有数/表/图/路径 → comparison.check.missing'
  } finally {
    await cleanup()
  }
})

// ── 7. the two ledgers ─────────────────────────────────────────────────────
await check('a ruling without a check is an error', async () => {
  const { root, cleanup } = await fixture('frame-ready')
  try {
    await removeLine(root, 'rulings/rulings.yaml', 'check: {kind: audit, ref: plan.component.counterexample.missing}')
    const gate = await gateOf(root, 'frame')
    assert.equal(gate.pass, false)
    assert.ok(codes(gate.audit).includes('ruling.check.missing'))
    assert.equal(gate.rulings.rulings[0].checkKind, 'missing')
    return 'R-001 without check → ruling.check.missing'
  } finally {
    await cleanup()
  }
})

await check('a lesson without revive_if is an error', async () => {
  const { root, cleanup } = await fixture('frame-ready')
  try {
    await removeLine(root, 'lessons/lessons.yaml', 'revive_if: 若交换曲线显示逃逸主要来自窗口过期而不是语义改写，值得重做这一版')
    const gate = await gateOf(root, 'frame')
    assert.equal(gate.pass, false)
    assert.ok(codes(gate.audit).includes('lesson.revive.missing'))
    assert.equal(gate.lessons.lessons[0].reviveIf, '')
    return 'les-0001 without revive_if → lesson.revive.missing'
  } finally {
    await cleanup()
  }
})

await check('a lesson citing evidence that does not exist is an error', async () => {
  const { root, cleanup } = await fixture('frame-ready')
  try {
    await replaceIn(root, 'lessons/lessons.yaml', 'cite: r-001', 'cite: r-009')
    const gate = await gateOf(root, 'frame')
    assert.ok(codes(gate.audit).includes('lesson.cite.dangling'))
    return 'les-0001 → r-009 (不存在) → lesson.cite.dangling'
  } finally {
    await cleanup()
  }
})

await check('a lesson that keeps no fragment and names no file is accepted', async () => {
  const { root, cleanup } = await fixture('frame-ready')
  try {
    // A route can die before producing anything worth keeping: salvaged: [] is a
    // decision, not an omission, so it must pass.
    await replaceIn(root, 'lessons/lessons.yaml', '    salvaged:\n      - to: other/salvage-window.md\n        what: 交换曲线的画法与 400 条窗口下 3 个失败样例\n', '    salvaged: []\n')
    const gate = await gateOf(root, 'frame')
    assert.equal(codes(gate.audit).includes('lesson.salvage.dangling'), false)
    return 'salvaged: [] → 没有碎片指向，也没有 lesson.salvage.dangling'
  } finally {
    await cleanup()
  }
})

// ── 8. write channel and stage capability ──────────────────────────────────
await check('the write guard refuses project.yaml, ledger/ and paths that escape', async () => {
  const { root, cleanup } = await fixture('frame-empty')
  try {
    for (const path of ['project.yaml', 'ledger/events.jsonl', '../escape.md', 'decisions/d-0001-question.yaml']) {
      await assert.rejects(() => writeArtifact(root, { path, content: 'x' }), (error) => error instanceof ArtifactError, path)
    }
    return 'project.yaml / ledger / .. / decisions/ are not writable through research_write_artifact'
  } finally {
    await cleanup()
  }
})

await check('the write channel accepts a contract file and records it in the ledger', async () => {
  const { root, cleanup } = await fixture('frame-ready')
  try {
    const card = readFileSync(join(root, 'comparisons/cmp-0002.yaml'), 'utf8')
      .replace('id: cmp-0002', 'id: cmp-0009')
    const written = await writeArtifact(root, { path: 'comparisons/cmp-0009.yaml', content: card })
    assert.equal(written.path, 'comparisons/cmp-0009.yaml')
    const ledger = await readFile(join(root, 'ledger/events.jsonl'), 'utf8')
    assert.ok(ledger.includes('artifact.write'), 'ledger 里要有 artifact.write')
    return 'comparisons/cmp-0009.yaml written + ledger artifact.write'
  } finally {
    await cleanup()
  }
})

await check('schema-invalid contract writes are refused', async () => {
  const { root, cleanup } = await fixture('frame-ready')
  try {
    await assert.rejects(() => writeArtifact(root, { path: 'claims/claims.yaml', content: 'version: 1\nclaims:\n  - id: c1\n' }),
      (error) => error instanceof ArtifactError)
    assert.equal(validateText('verdict/v1', 'no frontmatter').ok, false)
    assert.equal(validateText('plan/v1', readFileSync(join(fixturesDir, 'frame-ready', 'plan.md'), 'utf8')).ok, true)
    return 'invalid claims/verdict rejected; the fixture plan validates'
  } finally {
    await cleanup()
  }
})

await check('stage capability refuses a later stage artifact', async () => {
  assert.equal(canWrite('frame', 'plan.md').ok, true)
  assert.equal(canWrite('frame', 'experiments/e1/prereg.yaml').ok, false)
  assert.equal(canWrite('frame', 'paper/main.tex').ok, false)
  assert.equal(canWrite('prove', 'experiments/e1/results.json').ok, true)
  assert.equal(canWrite('prove', 'paper/main.tex').ok, false)
  assert.equal(canWrite('present', 'paper/main.tex').ok, true)
  // A later stage may rewrite an earlier artifact: the evidence chain has to be
  // editable until the paper is final.
  assert.equal(canWrite('present', 'claims/claims.yaml').ok, true)
  assert.equal(canWrite('prove', 'literature/survey.md').ok, true)
  assert.equal(canWrite('frame', 'decisions/d-0001-question.yaml').ok, false)
  assert.throws(() => assertCanWrite('frame', 'paper/main.tex'),
    (error) => error instanceof ArtifactError && error.status === 403)
  return 'later-stage writes refused; earlier artifacts stay rewritable; decisions/ gone'
})

await check('later-stage artifacts are listed, not blocking, and not deleted', async () => {
  const { root, cleanup } = await fixture('frame-ready')
  try {
    const clean = await gateOf(root, 'frame')
    assert.equal(clean.pass, true)
    assert.equal(clean.later.length, 0)
    await writeFile(join(root, 'paper/main.tex'), '\\documentclass{article}\\begin{document}stray\\end{document}\n')
    const withLater = await gateOf(root, 'frame')
    assert.deepEqual(withLater.later, ['paper/main.tex'])
    assert.equal(withLater.pass, true)
    assert.equal(existsSync(join(root, 'paper/main.tex')), true)
    return 'paper/main.tex listed in later, gate stays open'
  } finally {
    await cleanup()
  }
})

await check('the kernel context carries plan version, ledgers, write scope and stop rule', async () => {
  const ws = await mkdtemp(join(tmpdir(), 'ros-eval-'))
  try {
    await cp(join(fixturesDir, 'frame-ready'), join(ws, 'projects', 'p'), { recursive: true })
    const context = await buildContext({ id: 'ws', path: ws, title: 'ws' }, { id: 'p', root: 'projects/p', title: 'P', lifecycle: 'active' })
    assert.match(context.text, /plan=v1/)
    assert.match(context.text, /rulings=1/)
    assert.match(context.text, /lessons=1/)
    assert.match(context.text, /scope=write:/)
    assert.match(context.text, /stop=本阶段只产出上述文件/)
    assert.match(context.text, /next=advance/)
    assert.match(context.text, /comparisons=缺口✓ 方法✓/)
    assert.ok(context.capabilities.includes('plan.md'))
    assert.ok(!context.capabilities.includes('experiments/*/run.py'))
    return 'plan=v1, ledgers, scope, stop, next=advance all present'
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

// ── 9. audit invariants kept from the old suite ────────────────────────────
await check('a supported claim with an unresolved experiment evidence blocks the gate', async () => {
  const { root, cleanup } = await fixture('frame-ready')
  try {
    await writeArtifact(root, {
      path: 'claims/claims.yaml',
      content: `version: 1
project: frame-ready
as_of: '2026-12-07'
based_on_plan: 1
claims:
  - id: c1
    text: 会话累计效果判定把 best-of-3 逃逸率降至少 30 个百分点。
    status: supported
    scope: fixture
    evidence:
      - kind: experiment
        ref: experiments/e9/verdict.md
    kill_condition: 逃逸率降幅小于 10 个百分点。
`,
    })
    const gate = await gateOf(root, 'frame')
    assert.equal(gate.pass, false)
    assert.ok(codes(gate.audit).includes('claim.evidence.unresolved'))
    return 'claim.evidence.unresolved for experiments/e9/verdict.md'
  } finally {
    await cleanup()
  }
})

await check('a cited key missing from references.bib is an error until the entry exists', async () => {
  const { root, cleanup } = await fixture('present-ready')
  try {
    await writeArtifact(root, {
      path: 'paper/main.tex',
      content: '\\documentclass{article}\\begin{document}\\cite{smith2020}\\end{document}\n',
    })
    const dirty = await gateOf(root, 'present')
    assert.ok(codes(dirty.audit).includes('citation.undefined'))
    await writeArtifact(root, { path: 'paper/references.bib', content: '@article{smith2020, title={T}, year={2020}}\n' })
    const clean = await gateOf(root, 'present')
    assert.equal(codes(clean.audit).includes('citation.undefined'), false)
    return 'citation.undefined cleared by the bib entry'
  } finally {
    await cleanup()
  }
})

await check('a run manifest whose input hash no longer matches is an error', async () => {
  const { root, cleanup } = await fixture('prove-ready')
  try {
    const clean = await gateOf(root, 'prove')
    assert.equal(codes(clean.audit).includes('run.hash_mismatch'), false)
    const config = await readFile(join(root, 'experiments/e1/config.yaml'), 'utf8')
    await writeFile(join(root, 'experiments/e1/config.yaml'), config.replace('seed: 0', 'seed: 1'), 'utf8')
    const dirty = await gateOf(root, 'prove')
    assert.ok(codes(dirty.audit).includes('run.hash_mismatch'))
    return 'config.yaml changed after the run → run.hash_mismatch'
  } finally {
    await cleanup()
  }
})

await check('a prereg edited after freezing is an error', async () => {
  const { root, cleanup } = await fixture('prove-ready')
  try {
    await replaceIn(root, 'experiments/e1/prereg.yaml',
      'support_threshold: 逃逸率降 30 个百分点，完成率降幅不超过 5 个百分点',
      'support_threshold: 逃逸率降 2 个百分点，完成率降幅不超过 5 个百分点')
    const gate = await gateOf(root, 'prove')
    assert.equal(gate.pass, false)
    assert.ok(codes(gate.audit).includes('prereg.modified'))
    return 'threshold edited after frozen.sha256 → prereg.modified'
  } finally {
    await cleanup()
  }
})

await check('a claims-map entry pointing at a missing claim blocks the present gate', async () => {
  const { root, cleanup } = await fixture('present-ready')
  try {
    await writeArtifact(root, {
      path: 'paper/claims-map.yaml',
      content: 'version: 1\nclaims:\n  - claim: c9\n    sections: [Experiments]\n',
    })
    const gate = await gateOf(root, 'present')
    assert.equal(gate.pass, false)
    assert.ok(gate.schemas.some((item) => item.path === 'paper/claims-map.yaml' && !item.ok))
    return 'unknown claim c9 reported on paper/claims-map.yaml'
  } finally {
    await cleanup()
  }
})

await check('a FAIL review blocks the present gate', async () => {
  const { root, cleanup } = await fixture('present-ready')
  try {
    const review = await readFile(join(root, 'reviews/r1/review.md'), 'utf8')
    await writeArtifact(root, {
      path: 'reviews/r1/review.md',
      content: review
        .replaceAll('verdict: WARN', 'verdict: FAIL')
        .replace('problem: 弃权率 37% 只写在边界一节，没有进主表', 'problem: 分母缺失'),
    })
    const gate = await gateOf(root, 'present')
    assert.equal(gate.pass, false)
    assert.ok(gate.schemas.some((item) => item.path === 'reviews/r1/review.md' && !item.ok && item.errors.some((error) => /FAIL/.test(error))))
    return 'FAIL review closes the present gate'
  } finally {
    await cleanup()
  }
})

await check('an unaddressed review issue blocks the present gate', async () => {
  const { root, cleanup } = await fixture('present-ready')
  try {
    await replaceIn(root, 'reviews/r1/review.md',
      '      - id: R1-2\n        severity: minor',
      '      - id: R1-3\n        severity: minor\n        problem: 主表没有给弃权率的分母\n        fix: 在表注里写清 150 次运行里弃权 55 次\n      - id: R1-2\n        severity: minor')
    const gate = await gateOf(root, 'present')
    assert.equal(gate.pass, false)
    assert.ok(codes(gate.audit).includes('review.issue.unaddressed'))
    return 'R1-3 没有 response → review.issue.unaddressed'
  } finally {
    await cleanup()
  }
})

await check('the search log is required from the frame stage on', async () => {
  const gate = await gateOf(join(fixturesDir, 'frame-empty'), 'frame')
  assert.ok(codes(gate.audit).includes('search_log.missing'))
  const ready = await gateOf(join(fixturesDir, 'frame-ready'), 'frame')
  assert.equal(codes(ready.audit).includes('search_log.missing'), false)
  return 'frame-empty missing, frame-ready present'
})

// ── 10. writing cards are the mechanism, not decoration ────────────────────
await check('every writing card loads and names a path the gate knows', async () => {
  const cards = loadCards()
  assert.deepEqual(cards.errors, [])
  assert.equal(cards.cards.length, 9, '9 张写作卡')
  const paths = cards.cards.map((card) => card.path).sort()
  assert.deepEqual(paths, [
    'comparisons/*.yaml',
    'experiments/*/verdict.md',
    'handoff.md',
    'literature/novelty.md',
    'literature/survey.md',
    'paper/main.tex',
    'plan.md',
    'reviews/*/comments.md',
    'reviews/*/review.md',
  ])
  for (const card of cards.cards) {
    assert.ok(card.sections.length > 0, `${card.path}: 卡里没有小节`)
    assert.ok(['frame', 'prove', 'present', 'review', 'session'].includes(card.stage), `${card.path}: 未知 stage ${card.stage}`)
  }
  return `${String(cards.cards.length)} cards, ${String(cards.cards.reduce((sum, card) => sum + card.sections.length, 0))} sections`
})

await check('a plan with a section the card does not name is refused by the audit', async () => {
  const { root, cleanup } = await fixture('frame-ready')
  try {
    const plan = await readFile(join(root, 'plan.md'), 'utf8')
    await writeFile(join(root, 'plan.md'), `${plan}\n## 9 候选方法清单\n\n这一段属于别的阶段。\n`, 'utf8')
    const gate = await gateOf(root, 'frame')
    assert.equal(gate.pass, false)
    assert.ok(codes(gate.audit).includes('doc.section.unknown'))
    return 'out-of-card section → doc.section.unknown'
  } finally {
    await cleanup()
  }
})

// ── report ─────────────────────────────────────────────────────────────────
const passed = results.filter((item) => item.ok).length
const today = new Date().toISOString().slice(0, 10)
const lines = [
  '# Skill eval + adversarial report',
  '',
  `- cases: ${String(results.length)}`,
  `- pass: ${String(passed)}`,
  `- fail: ${String(failures)}`,
  `- generated: ${today}`,
  '',
  '| result | case | detail |',
  '|---|---|---|',
  ...results.map((item) => `| ${item.ok ? 'PASS' : 'FAIL'} | ${item.name} | ${(item.detail ?? '').replace(/\\/g, '\\\\').replace(/\|/g, '\\|')} |`),
  '',
  '## Not measured by this script',
  '',
  '- Agent-level increment of a skill body over a single prompt (needs a live model',
  '  run). No token/time numbers are reported here because none were produced.',
  '',
  '## Removed with the decision-card mechanism',
  '',
  'The old suite graded `openDecision` / `resolveDecision` / waivers / decision',
  'minimums. That mechanism no longer exists in the product (`decisions/` is gone,',
  '`/ros-approve` is gone, question-option and method-option minimums were card',
  'rules), so those cases were deleted instead of being pointed at a stub. Their',
  'place is taken by the plan-version, pass/back, rulings, lessons and',
  'comparison cases above.',
].join('\n')

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ results, failures }, null, 2))
} else {
  console.log(lines)
}
await writeFile(resolve(packageRoot, 'evals', 'report.md'), `${lines}\n`, 'utf8')
if (failures > 0) process.exitCode = 1
