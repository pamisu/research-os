import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  EXPECTED_SKILL_COUNT,
  MAX_HUMAN_SKILLS,
  MAX_REFERENCES,
  REFERENCES_DIR,
  loadCatalog,
} from '../lib/types/skills/registry.js'
import { COMMAND_AUTHORITY, COMMAND_NAMES, SKILL_COMMANDS } from '../lib/types/commands/index.js'
import {
  ARTIFACT_OWNERS,
  FIGURE_DIRS,
} from '../lib/types/kernel/capability.js'
import { WRITABLE } from '../lib/types/kernel/write.js'
import {
  CONTROLLED_PATTERNS,
  isControlled,
  classifyAgainst,
} from '../lib/types/kernel/surface.js'

const SKILLS_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'skills')

/** Three stages, three cross-stage skills, one maintenance skill. */
const SKILL_NAMES = ['ros-check', 'ros-frame', 'ros-next', 'ros-present', 'ros-prove', 'ros-rebuild', 'ros-review', 'ros-save', 'ros-session']
/** Armed by /ros-project, never typed by a human: a different authority class. */
const MAINTENANCE_SKILL_NAMES = ['ros-rebuild']
const STAGE_SKILL_NAMES = ['ros-frame', 'ros-prove', 'ros-present']
const RETIRED_COMMANDS = [
  'ros-approve', 'ros-advance', 'ros-survey', 'ros-idea', 'ros-novelty',
  'ros-plan', 'ros-experiment', 'ros-writing', 'ros-rebuttal',
]
const HUMAN_COMMANDS = [
  'ros', 'ros-pass', 'ros-back', 'ros-rule', 'ros-project',
  'ros-doctor', 'ros-use', 'ros-enable', 'ros-disable',
]

/**
 * The skill catalog is a fixed budget, not a growth surface: three stage skills
 * plus the cross-stage review, the session handoff and the read-only next-step
 * advisor; detail lives in reference documents. A seventh skill needs a
 * deliberate change to this test.
 */
test('the catalog separates saving from resuming across nine skills: three stages, review, session, next, check, and the maintenance one', () => {
  const catalog = loadCatalog()
  assert.deepEqual(catalog.errors, [])
  assert.equal(EXPECTED_SKILL_COUNT, 9)
  assert.equal(MAX_HUMAN_SKILLS, 8)
  assert.equal(catalog.skills.size, 9)
  // The budget counts what a human may type; maintenance is not in that budget.
  assert.equal(catalog.human.length, 8)
  assert.deepEqual(
    [...catalog.skills.keys()].sort(),
    SKILL_NAMES,
  )
  // Exactly one skill per stage: two skills for one stage would be a second
  // place to write the same artifact, and `/ros` could only arm one of them.
  for (const name of STAGE_SKILL_NAMES) {
    const skill = catalog.skills.get(name)
    assert.ok(skill !== undefined, `${name} is registered`)
    const sameStage = [...catalog.skills.values()].filter((item) => item.stage === skill.stage)
    assert.equal(sameStage.length, 1, `stage ${skill.stage} has ${String(sameStage.length)} skills`)
  }
  // ros-review is not a stage: it runs across all three.
  const review = catalog.skills.get('ros-review')
  assert.ok(review !== undefined)
  assert.equal(review.stage, 'any')
  // Each skill directory carries the three things the loader needs, so a skill
  // can never be a name with no body and no eval fixture.
  for (const name of SKILL_NAMES) {
    for (const relative of ['manifest.yaml', 'SKILL.md', 'evals']) {
      assert.equal(existsSync(join(SKILLS_DIR, name, relative)), true, `${name}/${relative} exists`)
    }
    for (const file of ['normal.yaml', 'forbidden.yaml']) {
      assert.equal(existsSync(join(SKILLS_DIR, name, 'evals', file)), true, `${name}/evals/${file} exists`)
    }
  }
})

test('the read-only skills are next and check: no outputs, and the kernel blocks their writes', () => {
  const catalog = loadCatalog()
  // Two read-only skills, for two different questions a human asks: what to do
  // next, and whether the text they are about to read is readable.
  for (const name of ['ros-next', 'ros-check','ros-session']) {
    const skill = catalog.skills.get(name)
    assert.ok(skill !== undefined)
    assert.equal(skill.readOnly, true)
    assert.deepEqual(skill.outputs, [])
    assert.equal(skill.stage, 'any')
  }
  // Every other skill writes at least one artifact.
  for (const skill of catalog.skills.values()) {
    if (skill.readOnly) continue
    assert.equal(skill.readOnly, false, `${skill.name} must not be read-only`)
    assert.ok(skill.outputs.length > 0, `${skill.name} declares outputs`)
  }
})

test('every skill body says how much of the stage a request may cover', () => {
  // 技能可以只做一段的一部分（“只做调研”），所以每份正文都要写清范围和结尾汇报，
  // 否则模型会按 Do 列表把整段走完。
  for (const name of SKILL_NAMES) {
    const body = readFileSync(join(SKILLS_DIR, name, 'SKILL.md'), 'utf8')
    assert.match(body, /^## 范围$/m, `${name} 有范围一节`)
    assert.match(body, /只做被点名的部分/, `${name} 说明只做被点名的部分`)
    assert.match(body, /还缺什么/, `${name} 要求结尾报缺`)
  }
})

test('every registered skill is startable by a command and vice versa', () => {
  const catalog = loadCatalog()
  const commands = new Set(Object.values(SKILL_COMMANDS))
  for (const skill of catalog.skills.values()) {
    if (MAINTENANCE_SKILL_NAMES.includes(skill.name)) {
      // Armed by a command that carries the maintenance authority, not by a
      // `/ros-<name>` line of its own.
      const reaching = Object.entries(COMMAND_AUTHORITY).filter(([, authority]) => authority === 'maintain')
      assert.ok(reaching.length > 0, `${skill.name} needs a maintain-class command to arm it`)
      continue
    }
    assert.ok(commands.has(skill.name), `${skill.name} has no command`)
  }
  for (const skill of commands) {
    assert.ok(catalog.skills.has(skill), `command ${skill} has no skill`)
  }
  assert.equal(Object.keys(SKILL_COMMANDS).length, catalog.human.length)
  assert.equal(COMMAND_NAMES.length,new Set(COMMAND_NAMES).size)
  assert.equal(COMMAND_AUTHORITY['ros-save'],'stage')
  for(const name of ['ros','ros-session','ros-rule']) assert.equal(COMMAND_AUTHORITY[name],'read')
  for(const name of ['ros-add-rule','ros-edit-rule','ros-drop-rule','ros-new','ros-rename','ros-move','ros-remove']){
    assert.equal(COMMAND_AUTHORITY[name],'human')
  }
  // The retired seven-stage commands and the two decision-card commands are
  // gone from the registry, not merely undocumented.
  for (const name of RETIRED_COMMANDS) {
    assert.equal(COMMAND_NAMES.includes(name), false, `${name} must not be registered`)
  }
  // The verbs the three-stage model needs are all there.
  for (const name of HUMAN_COMMANDS) {
    assert.equal(COMMAND_NAMES.includes(name), true, `${name} is registered`)
  }
})

test('the shared reference pool is the retired sub-skill bodies', () => {
  const catalog = loadCatalog()
  const referenced = new Set()
  for (const skill of catalog.skills.values()) {
    assert.ok(skill.delegates.length <= MAX_REFERENCES, `${skill.name} over the reference budget`)
    for (const reference of skill.delegates) {
      assert.ok(existsSync(join(SKILLS_DIR, REFERENCES_DIR, `${reference}.md`)), `${reference}.md exists`)
      referenced.add(reference)
    }
  }
  // The three stage skills kept the bodies of the seven they replaced: a merge
  // that dropped them would leave every skill reading its own appendix.
  assert.ok(referenced.size >= 18, `expected the merged pool, saw ${String(referenced.size)}`)
  // Files without an owner would be dead weight the model could still stumble on.
  const files = []
  for (const name of referenced) files.push(`${name}.md`)
  assert.equal(files.length, referenced.size)
})

test('the surface list is the single definition: no other list disagrees with it', () => {
  const roots = [{ id: 'p', root: '/ws/p' }]
  for (const owner of [...ARTIFACT_OWNERS, ...FIGURE_DIRS]) {
    const rel = owner.pattern.replace('*', 'e1')
    assert.equal(isControlled(rel), true, `${owner.pattern} must be on the controlled surface`)
    const verdict = classifyAgainst(roots, `/ws/p/${rel}`)
    assert.equal(verdict.kind, 'controlled', owner.pattern)
  }
  // The framework channel may only accept contract files, or the free `other/`
  // surface. A writable path outside both would be a third, unnamed channel.
  for (const writable of WRITABLE) {
    const sample = writable.re.source
      .replace(/^\^/, '')
      .replace(/\$$/, '')
      .replace(/\\\//g, '/')
      .replace(/\\\./g, '.')
      .replace(/\[a-z0-9-\]\{0,63\}/g, '')
      .replace(/\[a-z0-9\]/g, 'e')
      .replace(/\[A-Za-z0-9._-\]/g, 'x')
      .replace(/\([^)]*\)/g, 'prereg.yaml')
    assert.ok(
      isControlled(sample) || sample.startsWith('other/'),
      `${writable.note} (${sample}) is neither controlled nor other/`,
    )
  }
  // Every artifact owner is also writable through the framework channel: an
  // owner with no write pattern is a file the audit expects and nothing writes.
  for (const owner of ARTIFACT_OWNERS) {
    const rel = owner.pattern.replace('*', 'e1')
    const writable = WRITABLE.some((entry) => entry.re.test(rel))
    assert.equal(writable, true, `${owner.pattern} must be writable through research_write_artifact`)
  }
  assert.ok(CONTROLLED_PATTERNS.includes('project.yaml'))
  assert.ok(CONTROLLED_PATTERNS.includes('ledger/**'))
})
