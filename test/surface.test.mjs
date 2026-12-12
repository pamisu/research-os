import test from 'node:test'
import assert from 'node:assert/strict'
import {
  CONTROLLED_PATTERNS,
  KERNEL_OWNED_PATTERNS,
  WORKSPACE_CONTROLLED_PATTERNS,
  classify,
  classifyAgainst,
  controlledPattern,
  denialText,
  isControlled,
  isWorkspaceControlled,
  kernelOwnedPattern,
  normalizeRel,
} from '../lib/types/kernel/surface.js'

test('one list, and it is the fifteen contract members, one of them renamed', () => {
  // The list is the contract: plan.md replaces route-card.md, handoff.md carries
  // session memory, and the two ledgers, the comparison cards and the frozen
  // table joined it. `decisions/**` stays controlled on purpose — old projects
  // keep their cards read-only.
  assert.deepEqual([...CONTROLLED_PATTERNS], [
    'project.yaml',
    'plan.md',
    'handoff.md',
    'route-card.md',
    'claims/**',
    'literature/**',
    'comparisons/**',
    'rulings/**',
    'lessons/**',
    'evidence/**',
    'experiments/**',
    'reviews/**',
    'paper/**',
    'decisions/**',
    'ledger/**',
  ])
  // `paper/main.pdf` is the compiled deliverable: only research_compile writes it.
  assert.deepEqual([...KERNEL_OWNED_PATTERNS], ['project.yaml', 'decisions/**', 'ledger/**', 'paper/main.pdf'])
  assert.deepEqual([...WORKSPACE_CONTROLLED_PATTERNS], ['.research-os/**'])
})

test('the controlled surface matches exactly, not by prefix accident', () => {
  for (const path of [
    'project.yaml',
    'plan.md',
    'handoff.md',
    'route-card.md',
    'claims/claims.yaml',
    'literature/survey.md',
    'comparisons/cmp-0001.yaml',
    'comparisons/_targets.yaml',
    'rulings/rulings.yaml',
    'lessons/lessons.yaml',
    'evidence/frozen.yaml',
    'experiments/e1/prereg.yaml',
    'paper/main.tex',
    'paper/figures/plot.png',
    'reviews/r1/review.md',
    'decisions/d-0001-question.yaml',
    'ledger/events.jsonl',
  ]) {
    assert.equal(isControlled(path), true, path)
  }
  // Near misses stay free: materials and process are not conclusions.
  for (const path of [
    'notes.md',
    'other/index.yaml',
    'other/assets/iris.py',
    'scripts/analyse.py',
    'README.md',
    'projects/p/claims-backup/claims.yaml',
    'claimsheet.md',
    'experiment.md',
    'comparison.md',
    'plans/plan.md',
    'plan.md.bak',
    // method/ 不再是合同文件：旧项目里 method/method.md 变成材料，可以自由改。
    'method/method.md',
  ]) {
    assert.equal(isControlled(path), false, path)
  }
  assert.equal(controlledPattern('claims/claims.yaml'), 'claims/**')
  assert.equal(controlledPattern('paper/figures/x.svg'), 'paper/**')
  assert.equal(controlledPattern('project.yaml'), 'project.yaml')
  assert.equal(controlledPattern('plan.md'), 'plan.md')
  assert.equal(controlledPattern('comparisons/_targets.yaml'), 'comparisons/**')
  assert.equal(controlledPattern('evidence/frozen.yaml'), 'evidence/**')
  assert.equal(controlledPattern('method/method.md'), undefined)
  assert.equal(controlledPattern('other/index.yaml'), undefined)
})

test('normalizeRel refuses anything that could escape the project', () => {
  assert.equal(normalizeRel('./claims//claims.yaml'), 'claims/claims.yaml')
  assert.equal(normalizeRel('claims\\claims.yaml'), 'claims/claims.yaml')
  assert.equal(normalizeRel('paper/'), 'paper')
  for (const bad of ['', '   ', '/abs/path', '../claims/claims.yaml', 'claims/../../etc/passwd', 'a\0b']) {
    assert.equal(normalizeRel(bad), null, JSON.stringify(bad))
  }
})

test('classify separates outside, free and controlled for one root', () => {
  const root = '/ws/projects/p'
  assert.equal(classify(root, '/ws/projects/p/claims/claims.yaml').kind, 'controlled')
  assert.equal(classify(root, '/ws/projects/p/plan.md').kind, 'controlled')
  assert.equal(classify(root, '/ws/projects/p/rulings/rulings.yaml').kind, 'controlled')
  assert.equal(classify(root, '/ws/projects/p/method/method.md').kind, 'free')
  assert.equal(classify(root, '/ws/projects/p/other/index.yaml').kind, 'free')
  assert.equal(classify(root, '/ws/projects/p/scripts/run.py').kind, 'free')
  assert.equal(classify(root, '/ws/projects/other-project/claims/claims.yaml').kind, 'outside')
  assert.equal(classify(root, '/ws/projects/p-evil/claims/claims.yaml').kind, 'outside')
  const escaped = classify(root, '/ws/projects/p/../other/x.md')
  assert.equal(escaped.kind, 'outside', 'a .. that leaves the root is not a project file')
  const inside = classify(root, '/ws/projects/p/drafts/../claims/claims.yaml')
  assert.equal(inside.kind, 'controlled', 'a .. that stays inside resolves normally')
})

test('classifyAgainst picks the deepest root and names its project', () => {
  const roots = [
    { id: 'outer', root: '/ws' },
    { id: 'inner', root: '/ws/projects/p' },
  ]
  const controlled = classifyAgainst(roots, '/ws/projects/p/literature/survey.md')
  assert.equal(controlled.kind, 'controlled')
  assert.equal(controlled.project, 'inner')
  assert.equal(controlled.rel, 'literature/survey.md')

  // Outside every project root but inside the workspace: still outside.
  assert.equal(classifyAgainst(roots, '/tmp/scratch.md').kind, 'outside')
  // With only a workspace-level root, the contract sits at the workspace top,
  // so a nested folder is material, not a conclusion.
  const shallow = classifyAgainst([{ id: 'outer', root: '/ws' }], '/ws/projects/p/literature/survey.md')
  assert.equal(shallow.kind, 'free')
  assert.equal(shallow.rel, 'projects/p/literature/survey.md')
  const atTop = classifyAgainst([{ id: 'outer', root: '/ws' }], '/ws/literature/survey.md')
  assert.equal(atTop.kind, 'controlled')
})

test('workspace metadata and kernel-owned members are recognised', () => {
  assert.equal(isWorkspaceControlled('.research-os/registry.yaml'), true)
  assert.equal(isWorkspaceControlled('.research-os/current.json'), true)
  assert.equal(isWorkspaceControlled('projects/p/claims/claims.yaml'), false)
  assert.equal(kernelOwnedPattern('project.yaml'), 'project.yaml')
  assert.equal(kernelOwnedPattern('decisions/d-0001.yaml'), 'decisions/**')
  assert.equal(kernelOwnedPattern('ledger/events.jsonl'), 'ledger/**')
  assert.equal(kernelOwnedPattern('claims/claims.yaml'), undefined)
})

test('the denial text tells the caller what to do instead', () => {
  const text = denialText('claims/claims.yaml')
  assert.match(text, /受控面只能经框架写入：claims\/claims\.yaml/)
  assert.match(text, /请用 \/<skill> 自然语言 发起，由 research_write_artifact 落盘。/)
  assert.equal(text.split('\n').length, 2)
})
