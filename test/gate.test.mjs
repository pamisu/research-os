import test from 'node:test'
import assert from 'node:assert/strict'
import { inspect, inspectPath, shellWriteTargets } from '../lib/types/policy/gate.js'

const WS = '/ws'
const SCOPE = {
  workspacePath: WS,
  roots: [
    { id: 'p', root: '/ws/projects/p' },
    { id: 'q', root: '/ws/projects/q' },
  ],
}

function allow(name, args) {
  const verdict = inspect({ name, args, scope: SCOPE })
  assert.equal(verdict.kind, 'allow', `${name} ${JSON.stringify(args)} -> ${verdict.reason ?? ''}`)
}

function deny(name, args, pattern) {
  const verdict = inspect({ name, args, scope: SCOPE })
  assert.equal(verdict.kind, 'deny', `${name} ${JSON.stringify(args)} must be denied`)
  assert.match(verdict.reason, /受控面只能经框架写入/)
  assert.match(verdict.reason, /research_write_artifact/)
  if (pattern !== undefined) assert.match(verdict.reason, pattern)
  return verdict
}

test('write and edit are refused on the controlled surface, absolute or relative', () => {
  deny('write', { file_path: '/ws/projects/p/literature/survey.md' }, /literature\/survey\.md/)
  deny('write', { path: '/ws/projects/p/claims/claims.yaml' })
  deny('edit', { file_path: '/ws/projects/p/route-card.md' })
  deny('write', { file_path: '/ws/projects/p/project.yaml' })
  deny('write', { file_path: '/ws/projects/p/experiments/e1/prereg.yaml' })
  deny('write', { file_path: '/ws/projects/q/paper/main.tex' })
  deny('write', { file_path: '/ws/projects/p/paper/figures/plot.png' })

  // The three-stage contract: the plan replaces the route card, and the two
  // ledgers, the comparison cards and the frozen table are conclusions too.
  deny('edit', { file_path: '/ws/projects/p/plan.md' }, /plan\.md/)
  deny('write', { file_path: '/ws/projects/p/comparisons/cmp-0001.yaml' }, /comparisons\/cmp-0001\.yaml/)
  deny('write', { file_path: '/ws/projects/p/rulings/rulings.yaml' })
  deny('write', { file_path: '/ws/projects/p/lessons/lessons.yaml' })
  deny('write', { file_path: '/ws/projects/p/evidence/frozen.yaml' })
})

test('the free surface and everything outside a project pass through', () => {
  allow('write', { file_path: '/ws/projects/p/other/assets/iris.py' })
  allow('write', { file_path: '/ws/projects/p/other/index.yaml' })
  allow('write', { file_path: '/ws/projects/p/notes.md' })
  allow('write', { file_path: '/ws/projects/p/scripts/score.py' })
  // method/ is no longer a contract file: an old project keeps the notes there
  // as material, and the gate must not freeze them.
  allow('write', { file_path: '/ws/projects/p/method/method.md' })
  allow('write', { file_path: '/ws/projects/p/plans/plan.md' })
  allow('write', { file_path: '/tmp/scratch.md' })
  allow('write', { file_path: '/home/other-repo/src/x.ts' })
  // A path outside our roots that merely looks like a contract file.
  allow('write', { file_path: '/ws/elsewhere/claims/claims.yaml' })
})

test('workspace metadata is closed to raw tools as well', () => {
  deny('write', { file_path: '/ws/.research-os/registry.yaml' }, /\.research-os\/registry\.yaml/)
  deny('edit', { file_path: '/ws/.research-os/current.json' })
})

test('a call without a path cannot be judged and is left alone', () => {
  allow('write', {})
  allow('write', { content: 'x' })
  allow('read', { file_path: '/ws/projects/p/claims/claims.yaml' })
  allow('grep', { pattern: 'claims' })
  allow('research_write_artifact', { path: 'claims/claims.yaml' })
})

test('a path that climbs out of the project is not a project file', () => {
  // resolve() collapses the `..` before classification, so this lands outside.
  allow('write', { file_path: '/ws/projects/p/../../../etc/passwd' })
  // A `..` that stays inside still points at the contract and is refused.
  deny('write', { file_path: '/ws/projects/p/drafts/../claims/claims.yaml' })
})

test('shellWriteTargets reads redirects, verbs and in-place flags', () => {
  assert.deepEqual(shellWriteTargets('echo hi > a.md'), ['a.md'])
  assert.deepEqual(shellWriteTargets('echo hi >> a.md'), ['a.md'])
  assert.deepEqual(shellWriteTargets('cat x | tee a.md b.md'), ['a.md', 'b.md'])
  assert.deepEqual(shellWriteTargets('sed -i s/a/b/ a.md'), ['a.md'])
  assert.deepEqual(shellWriteTargets('sed -n s/a/b/ a.md'), [], 'a read-only sed writes nothing')
  assert.deepEqual(shellWriteTargets('rm -rf experiments/e1'), ['experiments/e1'])
  assert.deepEqual(shellWriteTargets('cp src.md dest.md'), ['dest.md'], 'only the destination is written')
  assert.deepEqual(shellWriteTargets('cp claims/claims.yaml /tmp/x'), ['/tmp/x'])
  assert.deepEqual(shellWriteTargets('dd if=x of=a.md'), ['a.md'])
  assert.deepEqual(shellWriteTargets('ls -la && git status'), [])
  assert.deepEqual(shellWriteTargets('python -c "print(1)"'), [], 'a bare interpreter is not a write')
  assert.deepEqual(shellWriteTargets('FOO=1 sudo tee a.md < /dev/null'), ['a.md'])
})

test('shell writes to the controlled surface are refused', () => {
  const cases = [
    ['echo x > projects/p/literature/survey.md'],
    ['echo x >> /ws/projects/p/claims/claims.yaml'],
    ['cat seed > projects/p/route-card.md'],
    ['echo x > projects/p/plan.md'],
    ['echo x > projects/p/comparisons/cmp-0001.yaml'],
    ['echo x > projects/p/rulings/rulings.yaml'],
    ['echo x > projects/p/evidence/frozen.yaml'],
    ['sed -i s/a/b/ projects/p/literature/survey.md'],
    ['rm -rf projects/p/experiments/e1'],
    ['mkdir projects/p/paper/figures'],
    ['cp draft.md projects/p/claims/claims.yaml'],
    ['cd projects/p && echo x > claims/claims.yaml'],
    ['cd /ws/projects/p && rm -rf literature'],
    ['echo x > /ws/projects/p/project.yaml'],
    ['echo x > /ws/.research-os/registry.yaml'],
  ]
  for (const [command] of cases) {
    const verdict = inspect({ name: 'bash', args: { command, workdir: '/ws' }, scope: SCOPE })
    assert.equal(verdict.kind, 'deny', command)
    assert.equal(verdict.code, 'ROS_CONTROLLED_SHELL')
  }
  // pwsh is the same seam.
  const pwsh = inspect({ name: 'pwsh', args: { command: 'Set-Content claims/claims.yaml x', workdir: '/ws/projects/p' }, scope: SCOPE })
  assert.equal(pwsh.kind, 'deny')
})

test('shell reads and free-surface writes stay allowed', () => {
  const allowed = [
    'cat projects/p/literature/survey.md',
    'head -40 projects/p/paper/main.tex',
    'grep -rn claims projects/p',
    'wc -l projects/p/ledger/events.jsonl',
    'ls projects/p/claims',
    'cp projects/p/literature/survey.md /tmp/backup.md',
    'echo x > projects/p/other/assets/notes.md',
    'echo x > projects/p/method/method.md',
    'echo x > /tmp/out.md',
    'python scripts/analyse.py > projects/p/other/result.md',
    'node -e "console.log(1)"',
  ]
  for (const command of allowed) {
    const verdict = inspect({ name: 'bash', args: { command, workdir: '/ws' }, scope: SCOPE })
    assert.equal(verdict.kind, 'allow', `${command} -> ${verdict.reason ?? ''}`)
  }
  // A cwd inside the contract still only matters when the command writes.
  const readOnly = inspect({ name: 'bash', args: { command: 'cat prereg.yaml', workdir: '/ws/projects/p/experiments/e1' }, scope: SCOPE })
  assert.equal(readOnly.kind, 'allow')
  const writesThere = inspect({ name: 'bash', args: { command: 'echo x > prereg.yaml', workdir: '/ws/projects/p/experiments/e1' }, scope: SCOPE })
  assert.equal(writesThere.kind, 'deny')
})

test('an unresolvable shell target is refused rather than guessed', () => {
  const verdict = inspect({ name: 'bash', args: { command: 'echo x > $TARGET' }, scope: SCOPE })
  assert.equal(verdict.kind, 'deny')
  assert.match(verdict.reason, /\$TARGET/)
  // The refusal has to name the real reason: the path is unknown, not the project.
  assert.match(verdict.reason, /路径无法确定/)
  assert.doesNotMatch(verdict.reason, /受控面只能经框架写入/)
})

test('a variable the command itself assigns is expanded, not guessed around', () => {
  const run = (command, workdir = '/ws') => inspect({ name: 'bash', args: { command, workdir }, scope: SCOPE })
  // The shape from the field: assign, then delete through the variable.
  assert.equal(run('TARGET=/ws/projects/p/experiments/e1; rm -rf "$TARGET"').kind, 'deny')
  assert.equal(run('TARGET=/tmp/ros-cache; rm -rf "$TARGET"').kind, 'allow')
  assert.equal(run('DIR=/tmp/x; cd "$DIR"; rm -rf out').kind, 'allow')
  assert.equal(run('TARGET=/tmp/x; rm -rf "${TARGET}/sub"').kind, 'allow')
  // Still refused: values that need expanding, unset names, substitution.
  assert.equal(run('TARGET=$HOME/x; rm -rf "$TARGET"').kind, 'deny')
  assert.equal(run('TARGET=/tmp/x; rm -rf "$OTHER"').kind, 'deny')
  assert.equal(run('rm -rf "$(pwd)/x"').kind, 'deny')
  assert.equal(run('rm -rf ~/cache').kind, 'deny')
  // An assignment applies to later segments, never to its own command.
  assert.equal(run('OTHER=x rm -rf "$OTHER"').kind, 'deny')
})

test('inspectPath is usable on its own', () => {
  assert.equal(inspectPath(SCOPE, '/ws/projects/p/claims/claims.yaml').kind, 'deny')
  assert.equal(inspectPath(SCOPE, '/ws/projects/p/other/x.md').kind, 'allow')
  // The root itself is the whole surface: `rm -rf .` must not be free.
  assert.equal(inspectPath(SCOPE, '/ws/projects/p').kind, 'deny')
  assert.equal(inspectPath(SCOPE, '/ws/projects').kind, 'deny')
})
