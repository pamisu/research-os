#!/usr/bin/env node
/**
 * Deterministic audit demo for the three-stage model.
 *
 * The demo starts from `evals/fixtures/prove-ready` — a project whose audit is
 * clean — seeds one defect per rule family, prints what the kernel catches, then
 * fixes each defect by restoring the fixture file and prints the clean report.
 *
 * This is the counterpart of `research_gate`: the gate says "not yet"; the audit
 * says which sentence in which file is the reason. No model and no server are
 * involved, so the demo cannot drift from the shipped checks.
 *
 * Usage: node scripts/audit-demo.mjs
 */
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { auditProject } from '../lib/types/kernel/audit.js'
import { readComparisons, readLessons, readPlanState, readRulings } from '../lib/types/kernel/records.js'
import { writeArtifact } from '../lib/types/kernel/write.js'

const packageRoot = resolve(import.meta.dirname, '..')
const fixture = join(packageRoot, 'evals', 'fixtures', 'prove-ready')
const ws = await mkdtemp(join(tmpdir(), 'ros-audit-demo-'))
const root = join(ws, 'projects', 'demo')
await cp(fixture, root, { recursive: true })

/** Audit with the same inputs the gate passes: the plan decides what is stale. */
async function audit() {
  return auditProject(root, {
    stage: 'prove',
    plan: await readPlanState(root),
    rulings: await readRulings(root),
    lessons: await readLessons(root),
    comparisons: await readComparisons(root),
  })
}

function show(label, report) {
  console.log(`\n${label}`)
  console.log(`  errors: ${String(report.errors.length)}`)
  for (const item of report.errors) console.log(`  ✘ ${item.code}: ${item.message}`)
  console.log(`  warnings: ${String(report.warnings.length)}`)
  for (const item of report.warnings.slice(0, 4)) console.log(`  · ${item.code}: ${item.message}`)
}

async function edit(relative, from, to) {
  const { readFile } = await import('node:fs/promises')
  const path = join(root, relative)
  const text = await readFile(path, 'utf8')
  if (!text.includes(from)) throw new Error(`demo setup: ${relative} 里找不到 ${from.slice(0, 40)}`)
  await writeFile(path, text.replace(from, to), 'utf8')
}

async function dropLine(relative, line) {
  const { readFile } = await import('node:fs/promises')
  const path = join(root, relative)
  const text = await readFile(path, 'utf8')
  if (!text.includes(line)) throw new Error(`demo setup: ${relative} 里找不到 ${line}`)
  await writeFile(path, text.split('\n').filter((row) => !row.includes(line)).join('\n'), 'utf8')
}

const baseline = await audit()
show('0) 起点：prove-ready fixture（审计干净）', baseline)
if (baseline.errors.length > 0) {
  console.error('demo failed: the fixture baseline should be clean')
  process.exitCode = 1
}

// ── 种下七处缺陷，一处一个规则家族 ────────────────────────────────────────
// 1. 方案没有洞察：insight 只写了缺口的复述，等于没有事实。
await edit('plan.md', 'insight: >-', 'insight_note: >-')
// 2. 预注册在冻结之后被改：判据可以事后改，就没有可推翻的预测。
await edit('experiments/e1/prereg.yaml',
  'support_threshold: 逃逸率降 30 个百分点，完成率降幅不超过 5 个百分点',
  'support_threshold: 逃逸率降 2 个百分点，完成率降幅不超过 5 个百分点')
// 3. 输入在运行之后被改：结果不是一次记录过的运行产生的。
await edit('experiments/e1/config.yaml', 'seed: 0', 'seed: 1')
// 4. 主张指向一个不存在的实验。
await writeArtifact(root, {
  path: 'claims/claims.yaml',
  content: `version: 1
project: prove-ready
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
// 5. 对照卡的引文解析不到：这张卡是凭印象写的。
await edit('comparisons/cmp-0001.yaml', 'cite: "arxiv:2610.31376 §IV"', 'cite: "arxiv:9999.99999 §IV"')
// 6. 裁决没有 check：说不出它靠哪次检查落地。
await dropLine('rulings/rulings.yaml', 'check: {kind: audit, ref: plan.component.counterexample.missing}')
// 7. 教训没有 revive_if：没有复活条件等于没认真考虑过。
await dropLine('lessons/lessons.yaml', 'revive_if: 若交换曲线显示逃逸主要来自窗口过期而不是语义改写，值得重做这一版')

const dirty = await audit()
show('1) 有缺陷的项目', dirty)
const expected = [
  'plan.insight.missing',
  'prereg.modified',
  'run.hash_mismatch',
  'claim.evidence.unresolved',
  'comparison.cite.unresolved',
  'ruling.check.missing',
  'lesson.revive.missing',
]
const caught = new Set(dirty.errors.map((item) => item.code))
const missed = expected.filter((code) => !caught.has(code))
if (missed.length > 0) {
  console.error(`demo failed: 这些规则没抓到：${missed.join(', ')}`)
  process.exitCode = 1
}

// ── 逐项修复：从 fixture 恢复被改坏的文件 ─────────────────────────────────
// 修复走的是"回到 fixture 里那份正确内容"，而不是另写一份：另写一份会让 demo
// 和 fixture 各自漂移，最后没人知道哪份是真的。
const restore = [
  'plan.md',
  'experiments/e1/prereg.yaml',
  'experiments/e1/config.yaml',
  'comparisons/cmp-0001.yaml',
  'rulings/rulings.yaml',
  'lessons/lessons.yaml',
]
for (const relative of restore) {
  await cp(join(fixture, relative), join(root, relative))
}
// claims was written through the channel in the defect phase, so restoring it
// by copy would leave the ledger hash stale; it goes back through the channel.
await writeArtifact(root, {
  path: 'claims/claims.yaml',
  content: await readFile(join(fixture, 'claims/claims.yaml'), 'utf8'),
})

const clean = await audit()
show('2) 修复后', clean)
if (clean.errors.length > 0) {
  console.error('demo failed: errors remain after the fixes')
  process.exitCode = 1
}

await rm(ws, { recursive: true, force: true })
if (process.exitCode !== 1) {
  console.log(`\n✓ ${String(expected.length)} 类缺陷全部被审计抓到，修复后回到 0 error。`)
}
process.exitCode = process.exitCode === 1 ? 1 : 0
