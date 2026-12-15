/**
 * Cross-table consistency: the joins nobody owned.
 *
 * Every table in `kernel/` was tested on its own terms, and the failures that
 * reached a real project lived *between* tables: a location the audit reads but
 * no owner lists, an owner nothing can write to, a requirement whose stage
 * cannot produce it. "It works in its own file" is exactly the shape of a bug
 * that ships.
 *
 * These checks are structural, not behavioural: they cannot prove the framework
 * is right, only that six tables agree about one set of paths.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ARTIFACT_OWNERS, canWrite, isFreePath, ownerStage } from '../lib/types/kernel/capability.js'
import { WRITABLE } from '../lib/types/kernel/write.js'
import { KERNEL_OWNED_PATTERNS } from '../lib/types/kernel/surface.js'

const PKG = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const read = (rel) => readFileSync(join(PKG, rel), 'utf8')
const sample = (pattern) => pattern.replace('*', 'x')

/** Stage requirements, parsed from the gate's own table. */
function stageRequirements() {
  const source = read('src/kernel/stage.ts')
  const block = source.slice(source.indexOf('const ARTIFACTS'), source.indexOf('/** How many experiment slots'))
  return [...block.matchAll(/pattern: '([^']+)'/g)].map((match) => match[1])
}

/** Project-relative file literals the audit reads out of a project. */
function auditPaths() {
  const source = read('src/kernel/audit.ts')
  const paths = new Set()
  for (const match of source.matchAll(/'((?:literature|paper|experiments|evidence|reviews|plan\.md|claims|comparisons|lessons|rulings|other)\/[^']*)'/g)) {
    const value = match[1]
    if (value.includes('*') || value.includes('<') || value.includes(' ') || value.endsWith('/')) continue
    paths.add(value)
  }
  return [...paths]
}

const writable = (p) => WRITABLE.some((item) => item.re.test(p))
/** A directory literal covers every owned file below it. */
const coveredByOwner = (p) => ownerStage(p) !== undefined
  || isFreePath(p)
  || ARTIFACT_OWNERS.some((owner) => owner.pattern.startsWith(`${p}/`))

test('每个阶段的必交产物都写不进去的路径：不存在', () => {
  for (const pattern of stageRequirements()) {
    const path = sample(pattern)
    assert.ok(ownerStage(path) !== undefined, `必交产物没有归属：${pattern}`)
    assert.ok(writable(path), `必交产物写通道拒绝：${pattern}`)
  }
})

test('审计读取的每条路径都有归属，或者落在有归属的目录下', () => {
  const paths = auditPaths()
  assert.ok(paths.length >= 8, `审计路径抽取失败，只找到 ${String(paths.length)} 条`)
  for (const path of paths) {
    assert.ok(coveredByOwner(path), `审计读 ${path}，但没有归属表能覆盖它`)
  }
})

test('有归属的路径都写得进去，内核独有的路径不重叠', () => {
  for (const owner of ARTIFACT_OWNERS) {
    assert.ok(writable(sample(owner.pattern)), `归属表有 ${owner.pattern}，写通道没有`)
  }
  for (const pattern of KERNEL_OWNED_PATTERNS) {
    const probe = pattern.replace('/**', '/x.yaml')
    assert.equal(writable(probe), false, `${pattern} 既归内核又归写通道`)
  }
})

test('必交产物在它自己的阶段写得进，后段产物在早段写不进', () => {
  for (const pattern of stageRequirements()) {
    const path = sample(pattern)
    assert.equal(canWrite('present', path).ok, true, `present 阶段写不到必交产物 ${pattern}`)
  }
  // 一处反例：实证段的必交产物不能在立题段写。
  assert.equal(canWrite('frame', 'experiments/e1/prereg.yaml').ok, false)
})
