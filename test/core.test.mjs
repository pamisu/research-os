/**
 * Adoption, registry and the workbench state.
 *
 * 随决策卡机制一起移除的测试（决策卡机制已经删除）：
 * 「the survey gate needs its note and the fixed structure, not a decision」里
 * 关于 question 决策的那两段断言已删除；七阶段门禁阶梯也一并删除，
 * 立题门禁现在从 plan.md 开始。文件里没有别的决策卡测试。
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, readdir, rm, stat, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { applyProject, checkAdoption, readOther, resolveAssetPath, scanProject } from '../lib/types/adoption.js'
import { collectState, checkGate } from '../lib/types/state.js'
import { normalizeProjectRoot, readRegistry, removeProject, writeRegistry } from '../lib/types/registry.js'

async function tempWorkspace() {
  return mkdtemp(join(tmpdir(), 'research-os-test-'))
}

test('scan is read-only and classifies known and unclassified files', async () => {
  const ws = await tempWorkspace()
  try {
    const root = join(ws, 'projects', 'demo')
    await mkdir(join(root, 'paper'), { recursive: true })
    await writeFile(join(root, 'project.yaml'), 'id: demo\ntitle: Demo\nstage: present\n')
    await writeFile(join(root, 'route-card.md'), '# route\n')
    await writeFile(join(root, 'paper', 'main.tex'), 'hello')
    await writeFile(join(root, 'README.md'), '# readme\n')
    await writeFile(join(root, 'data.csv'), 'a,b\n1,2\n')
    const before = await readdir(root, { recursive: true })
    const scan = await scanProject(ws, 'projects/demo')
    const after = await readdir(root, { recursive: true })
    assert.deepEqual(after.sort(), before.sort())
    // README.md is written by the framework's own scaffold, so it is a known
    // file: counting it as user data would copy the folder explanation into
    // other/files/ and leave every adopted project with one unmapped file.
    assert.equal(scan.counts.known, 4)
    assert.equal(scan.counts.unclassified, 1)
    assert.equal(scan.entries.length, 1)
    assert.equal(scan.structure.fixed, false)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('adoption copies unclassified data, keeps originals, and covers every source', async () => {
  const ws = await tempWorkspace()
  try {
    const root = join(ws, 'projects', 'legacy')
    await mkdir(join(root, 'evidence'), { recursive: true })
    await writeFile(join(root, 'README.md'), '# legacy\n')
    await writeFile(join(root, 'evidence', 'raw.jsonl'), '{"x":1}\n')
    await writeFile(join(root, 'plot.png'), 'not a real png')
    const scan = await scanProject(ws, 'projects/legacy')
    const entry = { id: 'legacy', root: 'projects/legacy', title: 'Legacy', lifecycle: 'adopting' }
    const applied = await applyProject(ws, entry, scan)
    assert.equal(applied.added, 2)
    assert.equal(await readFile(join(root, 'README.md'), 'utf8'), '# legacy\n')
    // The framework owns README.md, so adoption leaves it where it is.
    await assert.rejects(() => stat(join(root, 'other', 'files', 'README.md')))
    await stat(join(root, 'other', 'files', 'evidence', 'raw.jsonl'))
    const check = await checkAdoption(ws, entry)
    assert.equal(check.pass, true)
    assert.deepEqual(check.unmapped, [])
    assert.equal(check.other.manifest, 'ok')
    assert.equal(check.structure.fixed, true)

    const state = await collectState(ws, { ...entry, lifecycle: 'active' })
    assert.equal(state.structure.fixed, true)
    assert.equal(state.other.counts.total, 2)
    assert.equal(state.gate.pass, false)
    // 立题门禁从一份带版本的方案开始，不再从调研笔记开始：plan.md 与对照卡
    // 都是立题段的产物，缺一件就不过。
    assert.deepEqual(state.gate.missing, [
      'plan.md',
      'handoff.md',
      'literature/survey.md',
      'literature/novelty.md',
      'claims/claims.yaml',
      'comparisons/*.yaml',
    ])
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('invalid other entries stay visible and block completion', async () => {
  const ws = await tempWorkspace()
  try {
    const root = join(ws, 'projects', 'bad')
    await mkdir(root, { recursive: true })
    const entry = { id: 'bad', root: 'projects/bad', title: 'Bad', lifecycle: 'adopting' }
    await applyProject(ws, entry)
    await writeFile(join(root, 'other', 'index.yaml'), [
      'version: 1',
      'entries:',
      '  - id: bad',
      '    kind: html',
      '    path: ../escape',
      '    description: bad',
      '',
    ].join('\n'))
    const other = await readOther(root)
    assert.equal(other.manifest, 'ok')
    assert.equal(other.counts.invalid, 1)
    assert.equal(other.entries.length, 1)
    assert.ok(other.entries[0].issues.length > 0)
    const check = await checkAdoption(ws, entry)
    assert.equal(check.pass, false)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('large files are registered as external rather than copied', async () => {
  const ws = await tempWorkspace()
  try {
    const root = join(ws, 'projects', 'big')
    await mkdir(root, { recursive: true })
    const big = Buffer.alloc(17 * 1024 * 1024, 1)
    await writeFile(join(root, 'raw.bin'), big)
    const scan = await scanProject(ws, 'projects/big')
    assert.equal(scan.counts.externalFiles, 1)
    assert.equal(scan.counts.copyFiles, 0)
    const entry = { id: 'big', root: 'projects/big', title: 'Big', lifecycle: 'adopting' }
    await applyProject(ws, entry, scan)
    const other = await readOther(root)
    assert.equal(other.entries[0].external, true)
    assert.equal(other.entries[0].path, undefined)
    await stat(join(root, 'raw.bin'))
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('project roots reject traversal and symlink escapes', async () => {
  const ws = await tempWorkspace()
  const outside = await mkdtemp(join(tmpdir(), 'research-os-outside-'))
  try {
    await mkdir(join(ws, 'p'), { recursive: true })
    await writeFile(join(outside, 'secret'), 'x')
    await assert.rejects(() => normalizeProjectRoot(ws, '../outside'))
    await symlink(outside, join(ws, 'escape'), process.platform === 'win32' ? 'junction' : 'dir')
    await assert.rejects(() => normalizeProjectRoot(ws, 'escape'))
  } finally {
    await rm(ws, { recursive: true, force: true })
    await rm(outside, { recursive: true, force: true })
  }
})

test('a bad path from the interface is a client error, not a server fault', async () => {
  const ws = await tempWorkspace()
  try {
    const root = join(ws, 'projects', 'p')
    await mkdir(root, { recursive: true })
    await writeFile(join(root, 'project.yaml'), 'id: p\ntitle: P\nstage: frame\n')
    const entry = { id: 'p', root: 'projects/p', title: 'P', lifecycle: 'active' }
    // A traversal attempt is the request's fault: 400, not 500.
    await assert.rejects(
      () => resolveAssetPath(ws, entry, '../secret.txt'),
      (error) => error.status === 400 && /escapes/.test(error.message),
    )
    await assert.rejects(
      () => resolveAssetPath(ws, entry, 'nope.md'),
      (error) => typeof error.status === 'number',
    )
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('the frame gate checks the fixed structure, and nothing sits between artifacts and the pass', async () => {
  const ws = await tempWorkspace()
  try {
    const root = join(ws, 'projects', 'gate')
    await mkdir(root, { recursive: true })
    await writeFile(join(root, 'literature', 'survey.md'), [
      '---',
      'problem: 一个真实问题',
      '---',
      '# 调研',
      '正文。',
      '',
    ].join('\n'), { flag: 'w' }).catch(async () => {
      await mkdir(join(root, 'literature'), { recursive: true })
      await writeFile(join(root, 'literature', 'survey.md'), '---\nproblem: 一个真实问题\n---\n# 调研\n正文。\n')
    })
    const entry = { id: 'gate', root: 'projects/gate', title: 'Gate', lifecycle: 'active' }
    // The fixed scaffold is half of the gate, and it is checked independently
    // of the artifacts: a gate that only counted files would let a project with
    // no `comparisons/` directory pass on a survey note alone.
    const missingStructure = await checkGate(root, 'frame', { lifecycle: 'active' })
    assert.equal(missingStructure.artifactPass, false)
    assert.equal(missingStructure.pass, false)
    assert.ok(missingStructure.warnings.some((warning) => warning.includes('固定结构')))
    assert.ok(missingStructure.missing.includes('plan.md'))
    await applyProject(ws, entry)
    // There is no decision between artifacts and the pass: the gate itself is
    // the only thing that says yes or no, and a human is the only one who acts.
    const noDecision = await checkGate(root, 'frame', { lifecycle: 'active' })
    assert.equal('decisions' in noDecision, false)
    assert.equal(noDecision.structure.fixed, true)
    assert.equal(noDecision.pass, false, '方案还没写，门禁不能因为结构齐了就通过')
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('legacy registry writes migrate without touching the old file', async () => {
  const ws = await tempWorkspace()
  try {
    await mkdir(join(ws, 'research'), { recursive: true })
    await writeFile(join(ws, 'research', 'projects.yaml'), '- id: old\n  title: Old\n')
    const { readRegistry } = await import('../lib/types/registry.js')
    const read = await readRegistry(ws)
    assert.equal(read.source, 'legacy')
    assert.equal(read.entries[0].root, 'research/old')
    await writeRegistry(ws, read.entries)
    const migrated = await readRegistry(ws)
    assert.equal(migrated.source, 'new')
    assert.equal(migrated.entries[0].legacy, true)
    assert.equal(await readFile(join(ws, 'research', 'projects.yaml'), 'utf8'), '- id: old\n  title: Old\n')
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('malformed registry is marked invalid instead of being silently overwritten', async () => {
  const ws = await tempWorkspace()
  try {
    await mkdir(join(ws, '.research-os'), { recursive: true })
    await writeFile(join(ws, '.research-os', 'registry.yaml'), 'version: 1\nprojects: not-a-list\n')
    const { readRegistry } = await import('../lib/types/registry.js')
    const read = await readRegistry(ws)
    assert.equal(read.valid, false)
    assert.ok(read.warnings.length > 0)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('pre-existing other/ data without a framework index is preserved before scaffolding', async () => {
  const ws = await tempWorkspace()
  try {
    const root = join(ws, 'projects', 'otherdata')
    await mkdir(join(root, 'other'), { recursive: true })
    await writeFile(join(root, 'other', 'legacy.txt'), 'legacy other payload\n')
    const entry = { id: 'otherdata', root: 'projects/otherdata', title: 'Other data', lifecycle: 'adopting' }
    const scan = await scanProject(ws, 'projects/otherdata')
    assert.equal(scan.counts.unclassified, 1)
    await applyProject(ws, entry, scan)
    assert.equal(await readFile(join(root, 'other', 'legacy.txt'), 'utf8'), 'legacy other payload\n')
    await stat(join(root, 'other', 'files', 'other', 'legacy.txt'))
    const check = await checkAdoption(ws, entry)
    assert.equal(check.pass, true)
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('removeProject deletes folder, row and adoption records, and refuses the workspace root', async () => {
  const ws = await tempWorkspace()
  try {
    // A registered project with a folder, a second entry that must survive.
    const root = join(ws, 'projects', 'gone')
    await mkdir(join(root, 'paper'), { recursive: true })
    await writeFile(join(root, 'project.yaml'), 'id: gone\ntitle: G\nstage: frame\n')
    await writeFile(join(root, 'paper', 'main.tex'), 'x')
    const keeper = join(ws, 'projects', 'keep')
    await mkdir(keeper, { recursive: true })
    await writeFile(join(keeper, 'project.yaml'), 'id: keep\ntitle: K\nstage: frame\n')
    await mkdir(join(ws, '.research-os', 'adoption', 'gone'), { recursive: true })
    await writeFile(join(ws, '.research-os', 'adoption', 'gone', 'inventory.json'), '{}')
    const entries = [
      { id: 'gone', root: 'projects/gone', title: 'G', lifecycle: 'active' },
      { id: 'keep', root: 'projects/keep', title: 'K', lifecycle: 'active' },
    ]
    await writeRegistry(ws, entries)

    const removed = await removeProject(ws, entries[0])
    assert.equal(removed.directoryExisted, true)
    assert.equal(removed.files, 2)
    await assert.rejects(() => stat(root))
    await assert.rejects(() => stat(join(ws, '.research-os', 'adoption', 'gone')))
    const after = await readRegistry(ws)
    assert.deepEqual(after.entries.map((item) => item.id), ['keep'])
    await stat(keeper)

    // A folder that is already gone removes the row alone.
    await rm(keeper, { recursive: true, force: true })
    const missing = await removeProject(ws, { id: 'keep', root: 'projects/keep', title: 'K', lifecycle: 'active' })
    assert.equal(missing.directoryExisted, false)
    assert.deepEqual((await readRegistry(ws)).entries, [])

    // The workspace itself is never a deletable root.
    await writeRegistry(ws, [{ id: 'all', root: '.', title: 'All', lifecycle: 'active' }])
    await assert.rejects(() => removeProject(ws, { id: 'all', root: '.', title: 'All', lifecycle: 'active' }), /整个工作区/)

    // A root that no longer resolves the way it was registered refuses and
    // keeps the row: the deletion must never go somewhere the registry cannot see.
    const outside = await mkdtemp(join(tmpdir(), 'research-os-outside-'))
    try {
      await writeFile(join(outside, 'keep-me'), 'x')
      await writeRegistry(ws, [{ id: 'link', root: 'projects/link', title: 'L', lifecycle: 'active' }])
      await symlink(outside, join(ws, 'projects', 'link'), process.platform === 'win32' ? 'junction' : 'dir')
      await assert.rejects(() => removeProject(ws, { id: 'link', root: 'projects/link', title: 'L', lifecycle: 'active' }), /symbolic link/)
      assert.deepEqual((await readRegistry(ws)).entries.map((item) => item.id), ['link'])
      await stat(join(outside, 'keep-me'))
    } finally {
      await rm(outside, { recursive: true, force: true })
    }
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})

test('the per-turn prompt hint stays within its budget', async () => {
  // The hint rides on every turn, so its cost is paid on every turn. Without a
  // cap it grows one helpful sentence at a time; the remedy is to delete a line
  // before adding one.
  const { RESEARCH_OS_HINT } = await import('../lib/types/index.js')
  assert.ok(RESEARCH_OS_HINT.length <= 4100, `提示段 ${String(RESEARCH_OS_HINT.length)} 字，超过 4,100 字预算`)
})

test('state projects the plan version and the three ledgers without re-deriving the gate', async () => {
  const ws = await tempWorkspace()
  try {
    const root = join(ws, 'projects', 'p')
    await mkdir(join(root, 'comparisons'), { recursive: true })
    await mkdir(join(root, 'rulings'), { recursive: true })
    await mkdir(join(root, 'lessons'), { recursive: true })
    await mkdir(join(root, 'literature'), { recursive: true })
    await writeFile(join(root, 'project.yaml'), 'schema: research-os/v1\nid: p\ntitle: P\nstage: frame\ncreated: 2026-01-01\nupdated: 2026-01-01\n')
    await writeFile(join(root, 'plan.md'), '---\nversion: 2\nas_of: 2026-12-07\n---\n# 方案\n正文。\n')
    await writeFile(join(root, 'literature/survey.md'), '---\nbased_on_plan: 1\nproblem: p\nbaselines: [a, b]\nmetrics: [m]\nunexplained: [u]\n---\n# 调研\n正文。\n')
    await writeFile(join(root, 'rulings/rulings.yaml'), 'version: 1\nrulings:\n  - id: R-001\n    quote: 不要拿别人的方法当骨干。\n    rule: 每个组件由一条反例逼出来。\n    check: { kind: audit, ref: plan.component.counterexample.missing }\n    scope: global\n')
    await writeFile(join(root, 'lessons/lessons.yaml'), 'version: 1\nlessons:\n  - id: les-0001\n    route: 把历史窗口加长。\n    why: 主表逃逸率 61% 回到 43%，完成率掉 3pp。\n    cite: r-001\n    revive_if: 若逃逸主要来自窗口过期。\n    salvaged: []\n')
    await writeFile(join(root, 'comparisons/cmp-0001.yaml'), 'version: 1\nid: cmp-0001\nat: 方法\nbased_on_plan: 2\njob: 判定对象选调用还是效果\nverdict: third-way\n')
    await writeFile(join(root, 'comparisons/cmp-0002.yaml'), 'version: 1\nid: cmp-0002\nat: 缺口\nbased_on_plan: 1\njob: 缺口从哪来\nverdict: adopt-common\n')
    const entry = { id: 'p', root: 'projects/p', title: 'P', lifecycle: 'active' }
    await applyProject(ws, entry)
    const state = await collectState(ws, entry)
    try {
      // The workbench reads the same projection the gate read, once.
      assert.deepEqual([...state.stages], ['frame', 'prove', 'present'])
      assert.equal(state.stageReports.length, 3)
      assert.equal(state.plan.version, 2)
      assert.equal(state.plan.stale, true, 'survey 基于 v1，方案已是 v2')
      assert.equal(state.rulings.count, 1)
      assert.deepEqual(state.rulings.items, [{ id: 'R-001', rule: '每个组件由一条反例逼出来。', accident: '' }])
      assert.equal(state.lessons.count, 1)
      assert.equal(state.lessons.legacy, false)
      assert.equal(state.lessons.items[0].route, '把历史窗口加长。')
      assert.equal(state.lessons.items[0].reviveIf, '若逃逸主要来自窗口过期。')
      const cards = state.comparisons.map((card) => [card.id, card.at, card.verdict, card.stale])
      assert.deepEqual(cards, [
        ['cmp-0001', '方法', 'third-way', false],
        ['cmp-0002', '缺口', 'adopt-common', true],
      ])
      assert.ok(state.artifacts.some((item) => item.path === 'comparisons/*.yaml' && item.exists))
      assert.equal(state.gate.stale[0].path, 'literature/survey.md')
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  } finally {
    await rm(ws, { recursive: true, force: true })
  }
})
