/**
 * The permission model, checked instead of described.
 *
 * `docs/permission-model.md` states I1–I7; this file turns the cheap ones into
 * assertions so a future command or skill cannot quietly break them. The rules
 * that need a running turn (provenance on a real write, gate soundness) live in
 * `tools.test.mjs`, next to the mock host.
 */
import test from 'node:test'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import {
  ARTIFACT_OWNERS,
  canWrite,
  canWriteWith,
  isFreePath,
  ownerStage,
} from '../lib/types/kernel/capability.js'
import { COMMAND_AUTHORITY, COMMAND_NAMES } from '../lib/types/commands/index.js'
import { loadCatalog } from '../lib/types/skills/registry.js'

test('research decisions use only the current Harness session', () => {
  // An extra transport in the authority adapter must fail the release checks.
  const source = readFileSync('src/codex/confirmation.ts','utf8')
  assert.deepEqual([...source.matchAll(/from ['"]([^'"]+)['"]/g)].map(m=>m[1]).sort(),
    ['./host.js','./proposal.js','node:crypto','node:path','node:readline'])
  assert.doesNotMatch(source,/\b(?:require|import|fetch|eval|Function|WebSocket)\s*\(|process\.(?:env|getBuiltinModule|binding)/)
  const config = JSON.parse(readFileSync('codex/.mcp.json','utf8'))
  assert.deepEqual(Object.keys(config.mcpServers),['research_os'])
  assert.equal(config.mcpServers.research_os.command,'node')
  assert.deepEqual(config.mcpServers.research_os.args,['./runtime/ros.mjs','--mcp'])
})

const STAGES = ['frame', 'prove', 'present']
/** Skills armed with the maintenance authority instead of a stage one. */
const MAINTENANCE_SKILLS = new Set(['ros-rebuild'])

test('I7 权限表是命令的全函数：每个命令恰有一行', () => {
  for (const name of COMMAND_NAMES) {
    assert.ok(name in COMMAND_AUTHORITY, `${name} 没有权限行`)
  }
  assert.equal(Object.keys(COMMAND_AUTHORITY).length, COMMAND_NAMES.length)
  // 维护权限只给项目身份命令，阶段技能不许自己升权。
  const maintain = Object.entries(COMMAND_AUTHORITY).filter(([, authority]) => authority === 'maintain')
  assert.deepEqual(maintain.map(([name]) => name), ['ros-adopt','ros-rebuild','ros-project'])
})

test('I1 归属完备：每条合同路径都能判出归属', () => {
  for (const owner of ARTIFACT_OWNERS) {
    const sample = owner.pattern.replace('*', 'x')
    assert.equal(ownerStage(sample), owner.stage, `${sample} 归属不上 ${owner.stage}`)
  }
})

test('S1 够用：技能声明的产物，在它声明能跑的每个阶段都写得进去', () => {
  const catalog = loadCatalog()
  assert.deepEqual(catalog.errors, [])
  for (const skill of catalog.skills.values()) {
    if (skill.outputs.length === 0) continue
    const authority = MAINTENANCE_SKILLS.has(skill.name) ? 'maintain' : 'stage'
    const stages = skill.stage === 'any' ? STAGES : [skill.stage]
    for (const output of skill.outputs) {
      const path = output.path.replace('*', 'x')
      for (const stage of stages) {
        const capability = canWriteWith(authority, stage, path)
        assert.equal(
          capability.ok,
          true,
          `${skill.name} 声明产出 ${output.path}，但在 ${stage} 阶段写不进去：${String(capability.reason)}`,
        )
      }
    }
  }
})

test('I2 阶段写健全：阶段回合写不到后段产物', () => {
  assert.equal(canWrite('frame', 'experiments/e1/prereg.yaml').ok, false)
  assert.equal(canWrite('frame', 'paper/main.tex').ok, false)
  assert.equal(canWrite('prove', 'paper/main.tex').ok, false)
  // 后段可以补写前段：同一份材料在实证段被引用时不用另起一份。
  assert.equal(canWrite('prove', 'plan.md').ok, true)
  assert.equal(canWrite('present', 'plan.md').ok, true)
})

test('维护权限是阶段权限的严格上界，自由路径谁都能写', () => {
  for (const stage of STAGES) {
    for (const owner of ARTIFACT_OWNERS) {
      const path = owner.pattern.replace('*', 'x')
      if (!canWrite(stage, path).ok) continue
      assert.equal(canWriteWith('maintain', stage, path).ok, true, `维护权限漏了 ${path}`)
    }
  }
  // 立题段的维护回合能碰实证段的文件：这正是借阶段技能做不到的那一格。
  assert.equal(canWriteWith('maintain', 'frame', 'paper/main.tex').ok, true)
  // 全文抽取：对照卡的引文只能对本地全文核，这条路径过去任何权限都写不进去。
  assert.equal(canWrite('frame', 'literature/text/2610.24055.txt').ok, true)
  assert.equal(canWriteWith('maintain', 'prove', 'literature/text/2610.24055.txt').ok, true)
  for (const stage of STAGES) {
    assert.equal(canWriteWith('maintain', stage, 'other/assets/note.md').ok, true)
    assert.equal(isFreePath('other/assets/note.md'), true)
  }
})
