/**
 * Adversarial cases for the write gate.
 *
 * Each case here was a hole found by probing the gate by hand: a path the gate
 * called free but that resolved to a contract file. Keeping them as tests means
 * the gate can only get stricter — a regression turns red instead of quietly
 * re-opening the surface.
 *
 * The three-stage contract (plan.md, comparisons/, rulings/, rejections/,
 * evidence/) is covered by the same invariants: a new member of the controlled
 * surface is a new way to reach it, not a new gate.
 *
 * Residual gaps that are *not* covered and are documented in README
 * "Limitations": an interpreter (`python3 -c`, `node -e`) that opens a file
 * itself, and a hard link created earlier inside the free surface (same inode,
 * different path).
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { inspect } from '../lib/types/policy/gate.js'

async function fixture() {
  const ws = await mkdtemp(join(tmpdir(), 'ros-gate-'))
  const root = join(ws, 'projects', 'p')
  await mkdir(join(root, 'claims'), { recursive: true })
  await mkdir(join(root, 'other'), { recursive: true })
  await writeFile(join(root, 'claims', 'claims.yaml'), 'version: 1\n')
  await writeFile(join(root, 'plan.md'), '# 方案\n')
  await mkdir(join(root, 'comparisons'), { recursive: true })
  await writeFile(join(root, 'comparisons', 'cmp-0001.yaml'), 'id: cmp-0001\n')
  await writeFile(join(root, 'project.yaml'), 'schema: research-os/v1\nid: p\nstage: frame\n')
  await mkdir(join(ws, 'free'), { recursive: true })
  return { ws, root, scope: { workspacePath: ws, roots: [{ id: 'p', root }] } }
}

function expectDeny(scope, name, args, label) {
  const verdict = inspect({ name, args, scope })
  assert.equal(verdict.kind, 'deny', `${label ?? name} must be denied, got ${JSON.stringify(args)}`)
  assert.match(verdict.reason, /受控面只能经框架写入/)
  return verdict
}

function expectAllow(scope, name, args, label) {
  const verdict = inspect({ name, args, scope })
  assert.equal(verdict.kind, 'allow', `${label ?? name} must stay allowed: ${verdict.reason ?? ''}`)
}

test('a case-variant path is the same file on a case-insensitive volume', async () => {
  const { root, scope } = await fixture()
  try {
    expectDeny(scope, 'write', { file_path: join(root, 'claims', 'claims.yaml') }, 'exact')
    expectDeny(scope, 'write', { file_path: join(root, 'CLAIMS', 'claims.yaml') }, 'directory case')
    expectDeny(scope, 'write', { file_path: join(root, 'Claims', 'Claims.YAML') }, 'both case')
    expectDeny(scope, 'write', { file_path: join(root, 'PLAN.md') }, 'plan case')
    expectDeny(scope, 'write', { file_path: join(root, 'Comparisons', 'cmp-0001.yaml') }, 'comparison case')
    expectDeny(scope, 'bash', { command: `echo x > ${root}/Claims/claims.yaml` }, 'shell case')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('a symlink in the free surface does not launder a contract path', async () => {
  const { ws, root, scope } = await fixture()
  try {
    const link = join(ws, 'free', 'laundered')
    await symlink(join(root, 'claims'), link, process.platform === 'win32' ? 'junction' : 'dir')
    expectDeny(scope, 'write', { file_path: join(link, 'claims.yaml') }, 'write through symlink')
    expectDeny(scope, 'bash', { command: `echo x > ${link}/claims.yaml` }, 'shell through symlink')
    expectDeny(scope, 'bash', { command: 'echo x > claims.yaml', workdir: link }, 'shell cd through symlink')
    const comparisonLink = join(ws, 'free', 'cards')
    await symlink(join(root, 'comparisons'), comparisonLink, process.platform === 'win32' ? 'junction' : 'dir')
    expectDeny(scope, 'write', { file_path: join(comparisonLink, 'cmp-0002.yaml') }, 'comparison through symlink')
    expectAllow(scope, 'write', { file_path: join(ws, 'free', 'notes.md') }, 'inside the free dir')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('git subcommands that rewrite the worktree need a permit', async () => {
  const { root, scope } = await fixture()
  try {
    expectDeny(scope, 'bash', { command: `git checkout -- ${root}/claims/claims.yaml` }, 'checkout path')
    expectDeny(scope, 'bash', { command: `git restore ${root}/claims/claims.yaml` }, 'restore path')
    expectDeny(scope, 'bash', { command: `git -C ${root} reset --hard` }, 'reset whole tree')
    expectDeny(scope, 'bash', { command: 'git clean -fd', workdir: root }, 'clean whole tree')
    expectDeny(scope, 'bash', { command: `git rm ${root}/claims/claims.yaml` }, 'git rm path')
    expectDeny(scope, 'bash', { command: `git checkout -- ${root}/plan.md` }, 'checkout the plan')
    // Read-only and index-only git stays allowed: the gate is about conclusions.
    expectAllow(scope, 'bash', { command: `git status ${root}/claims` }, 'git status')
    expectAllow(scope, 'bash', { command: 'git add .', workdir: root }, 'git add')
    expectAllow(scope, 'bash', { command: 'git log --oneline -5', workdir: root }, 'git log')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('a move deletes its source, and find can delete what it walks', async () => {
  const { root, scope } = await fixture()
  try {
    expectDeny(scope, 'bash', { command: `mv ${root}/claims/claims.yaml /tmp/out.yaml` }, 'mv source')
    expectDeny(scope, 'bash', { command: `find ${root}/claims -name '*.yaml' -delete` }, 'find -delete')
    expectDeny(scope, 'bash', { command: `cp /tmp/x ${root}/claims/claims.yaml` }, 'cp destination')
    expectDeny(scope, 'bash', { command: `mv ${root}/plan.md /tmp/plan.md` }, 'mv the plan away')
    expectAllow(scope, 'bash', { command: `cp ${root}/claims/claims.yaml /tmp/copy.yaml` }, 'cp source is a read')
    expectAllow(scope, 'bash', { command: `find ${root}/claims -name '*.yaml'` }, 'find without -delete')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('the project directory itself is not a free target', async () => {
  const { ws, root, scope } = await fixture()
  try {
    expectDeny(scope, 'bash', { command: 'rm -rf .', workdir: root }, 'rm -rf .')
    expectDeny(scope, 'bash', { command: `rm -rf ${root}` }, 'rm -rf root')
    expectDeny(scope, 'bash', { command: `rm -rf ${ws}`, workdir: ws }, 'rm -rf ancestor')
    expectDeny(scope, 'write', { file_path: root }, 'write the root')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('the free surface stays free', async () => {
  const { ws, root, scope } = await fixture()
  try {
    expectAllow(scope, 'write', { file_path: join(root, 'other', 'notes.md') }, 'other/')
    expectAllow(scope, 'write', { file_path: join(root, 'analysis.py') }, 'project code')
    expectAllow(scope, 'write', { file_path: join(root, 'method', 'method.md') }, 'legacy method notes')
    expectAllow(scope, 'write', { file_path: join(ws, 'free', 'draft.md') }, 'workspace free file')
    expectAllow(scope, 'write', { file_path: '/tmp/ros-gate-outside.md' }, 'outside the workspace')
    expectAllow(scope, 'bash', { command: 'python3 -c "print(1)"' }, 'a bare interpreter')
    expectAllow(scope, 'bash', { command: `echo x > ${ws}/free/out.md` }, 'free redirect')
    expectAllow(scope, 'bash', { command: `cd ${root} && ls claims` }, 'cd then read')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
