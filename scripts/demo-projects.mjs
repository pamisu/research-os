#!/usr/bin/env node
/**
 * Build the demo workspace from the eval fixtures.
 *
 * The seven-stage version of this script carried ~1,600 lines of hand-written
 * demo content across survey → idea → novelty → plan → experiment → writing →
 * rebuttal, plus decision cards for every human choice. All of that described a
 * data model that no longer exists, and a second copy of the content would drift
 * from the fixtures the moment either one changed. So the demos are now
 * *materialized from the fixtures*: one source of truth, two demo projects.
 *
 *   demo/agent-guard       ← fixtures/present-ready  成稿完成，等 /ros-pass
 *   demo/retrieval-drift   ← fixtures/frame-stale    方案改版后调研待重签，门禁挡住了
 *
 * The generator owns exactly those two directories; anything else in the
 * workspace is left alone. It wipes and rebuilds its own directories, so a
 * failed half-run cannot leave out-of-stage files behind.
 *
 * Usage:
 *   node scripts/demo-projects.mjs                 # 写进仓库根的 demo/
 *   node scripts/demo-projects.mjs --workspace <dir>
 *   node scripts/demo-projects.mjs --dry           # 只打印不写
 */
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { load as loadYaml } from 'js-yaml'
import { applyProject, ensureProjectReadme } from '../lib/types/adoption.js'
import { readRegistry, writeRegistry } from '../lib/types/registry.js'
import { checkStage, nextAction, readStage } from '../lib/types/kernel/stage.js'

const packageRoot = resolve(import.meta.dirname, '..')
const fixtures = join(packageRoot, 'evals', 'fixtures')

function arg(name, fallback) {
  const at = process.argv.indexOf(`--${name}`)
  if (at < 0) return fallback
  const value = process.argv[at + 1]
  return value === undefined ? fallback : value
}

const workspace = resolve(arg('workspace', process.cwd()))
const dry = process.argv.includes('--dry')

/** The two demos, each seeded from a fixture that the eval suite already proves. */
const DEMOS = [
  {
    id: 'demo-agent-guard',
    root: 'demo/agent-guard',
    title: '动作级判别（成稿完成，等 /ros-pass）',
    fixture: 'present-ready',
    note: '从立题到成稿一条完整链：plan v1、证据冻结、claims-map、评审 WARN 与逐条回应。',
  },
  {
    id: 'demo-retrieval-drift',
    root: 'demo/retrieval-drift',
    title: '检索漂移指标（方案改版后待重签）',
    fixture: 'frame-stale',
    note: '方案内容改到 v2，literature/survey.md 还基于 v1：门禁被 stale 挡住，正是界面上要看到的红灯；实验与冻结表不会被要求清退。',
  },
  {
    id: 'human-test-demo',
    root: 'human-test-demo',
    title: '人工验收（立题已完成，等 /ros-pass）',
    fixture: 'frame-ready',
    note: '给人上手用的项目：手续齐全，敲 /ros-pass 就能看到立题 → 实证的完整反馈。',
  },
]

/** The fixture's own id/title are replaced so the project is the demo, not the fixture. */
async function rewriteProjectYaml(root, demo, stage) {
  const today = new Date().toISOString().slice(0, 10)
  const next = [
    'schema: research-os/v1',
    `id: ${demo.id}`,
    `title: ${demo.title}`,
    `stage: ${stage}`,
    `created: '${today}'`,
    `updated: '${today}'`,
    '',
  ].join('\n')
  await writeFile(join(root, 'project.yaml'), next, 'utf8')
}

async function main() {
  if (!existsSync(fixtures)) throw new Error(`找不到 fixtures 目录：${fixtures}`)
  if (!dry) await mkdir(join(workspace, 'demo'), { recursive: true })

  const registry = dry ? { entries: [] } : await readRegistry(workspace).catch(() => ({ entries: [] }))
  const entries = [...registry.entries]

  for (const demo of DEMOS) {
    console.log(`→ ${demo.id} ← fixtures/${demo.fixture} (${demo.root})`)
    if (dry) {
      const stage = await readStage(join(fixtures, demo.fixture))
      console.log(`  dry: 会写成 stage=${stage} 的项目，不落盘`)
      continue
    }
    const absolute = join(workspace, demo.root)
    // Only the generator's own directories are wiped. A project someone else
    // registered under the same path is a conflict, not something to delete.
    const existing = existsSync(join(absolute, 'project.yaml'))
      ? loadYaml(await readFile(join(absolute, 'project.yaml'), 'utf8'))?.id
      : undefined
    if (typeof existing === 'string' && existing !== demo.id) {
      throw new Error(`${demo.root} 里已有一个项目（id=${existing}），拒绝覆盖；请先人工处理这个目录`)
    }
    await rm(absolute, { recursive: true, force: true })
    await mkdir(absolute, { recursive: true })

    const entry = {
      id: demo.id,
      root: demo.root,
      title: demo.title,
      lifecycle: 'active',
      created: new Date().toISOString().slice(0, 10),
      demo: true,
    }
    await applyProject(workspace, entry)
    await cp(join(fixtures, demo.fixture), absolute, { recursive: true })
    const stage = await readStage(absolute)
    await rewriteProjectYaml(absolute, demo, stage)
    await ensureProjectReadme(absolute)

    const gate = await checkStage(absolute, stage, { lifecycle: 'active' })
    const next = nextAction(stage, gate)
    console.log(`  stage=${stage} gate=${gate.pass ? 'pass' : 'blocked'} next=${next.kind}`)
    if (gate.missing.length > 0) console.log(`  missing: ${gate.missing.join(', ')}`)
    for (const row of gate.schemas.filter((item) => !item.ok)) console.log(`  schema ${row.path}: ${row.errors.join('; ')}`)
    if (gate.stale.length > 0) console.log(`  stale: ${gate.stale.map((row) => `${row.path}@v${String(row.basedOn ?? '?')}`).join(', ')}`)
    if (gate.later.length > 0) console.log(`  later: ${gate.later.join(', ')}`)
    for (const row of gate.audit.errors) console.log(`  audit ${row.code}: ${row.message}`)
    for (const row of gate.audit.warnings.slice(0, 3)) console.log(`  warn ${row.code}: ${row.message}`)
    console.log(`  ${demo.note}`)

    const index = entries.findIndex((item) => item.id === demo.id)
    if (index < 0) entries.push(entry)
    else entries[index] = entry
  }

  if (dry) {
    console.log('dry: 没有写任何文件（也没有改 registry）')
    return
  }
  await writeRegistry(workspace, entries)
  console.log(`registry: ${String(entries.length)} 个项目（${join(workspace, '.research-os/registry.yaml')}）`)
}

main().catch((error) => {
  console.error(`✘ ${error instanceof Error ? error.stack ?? error.message : String(error)}`)
  process.exitCode = 1
})
