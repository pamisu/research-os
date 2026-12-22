#!/usr/bin/env node
/**
 * Documentation/code alignment report for the three-stage model.
 *
 * The point is not to fail a build: docs are written by a different hand than
 * the code, and a docs pass that lands one commit later must not look like a
 * broken package. So this script
 *
 *   1. counts the real things from `lib/types/*` (the `tsc` output the scripts
 *      and tests run against) and prints every number;
 *   2. compares them with `docs/architecture.md` and prints
 *      `OK` / `MISMATCH` / `UNSTATED` — a mismatch is information, not an
 *      exception;
 *   3. checks the numbers `docs/framework.md` keeps in tables (test cases per
 *      file, source lines per file, skill body lines) and every markdown link;
 *   4. checks the route table and the command coverage the README promises.
 *
 * `--fix` rewrites only the numeric cells of those three framework.md tables.
 * Prose is never rewritten: a stale sentence needs a person, a stale count does
 * not.
 *
 * Usage: node scripts/check-alignment.mjs [--fix]
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { COMMAND_NAMES } from '../lib/types/commands/index.js'
import { loadCatalog, MAX_HUMAN_SKILLS } from '../lib/types/skills/registry.js'
import { loadCards } from '../lib/types/kernel/cards.js'
import { STAGES } from '../lib/types/index.js'
import { collectFacts } from './facts.mjs'

const root = resolve(import.meta.dirname, '..')
const fix = process.argv.includes('--fix')
const read = (path) => readFileSync(join(root, path), 'utf8')
const has = (path) => existsSync(join(root, path))

const facts = collectFacts()
const catalog = loadCatalog()
const cards = loadCards()

/** Every `research_*` tool the built plugin registers. */
function toolNames() {
  const found = new Set()
  for (const match of read('lib/types/index.js').matchAll(/name: '(research_[a-z_]+)'/g)) found.add(match[1])
  return [...found].sort()
}

/** Distinct style rule codes, read from the built checker. */
function styleCodes() {
  const found = new Set()
  for (const match of read('lib/types/kernel/style.js').matchAll(/'(style\.[a-z_]+)'/g)) found.add(match[1])
  return [...found].sort()
}

function routePaths() {
  const found = new Set()
  for (const match of read('lib/types/index.js').matchAll(/path: '(\/research-os\/[a-z]+)'/g)) found.add(match[1])
  return [...found].sort()
}

/** Test cases per file, the same rule `facts.mjs` totals. */
function testCasesByFile() {
  const counts = new Map()
  for (const name of readdirSync(join(root, 'test'))) {
    if (!name.endsWith('.test.mjs')) continue
    let count = 0
    for (const line of read(`test/${name}`).split('\n')) if (/^\s*test\(/.test(line)) count += 1
    counts.set(name, count)
  }
  return counts
}

const tools = toolNames()
const style = styleCodes()
const routes = routePaths()
const testsByFile = testCasesByFile()

const CONTRACT_TOOLS = [
  'research_context', 'research_skill_start', 'research_write_artifact', 'research_retire',
  'research_gate', 'research_pass', 'research_back',
]
const DELETED_TOOLS = ['research_propose_decision', 'research_decide', 'research_advance']

/**
 * One count a document may quote.
 *
 * `floor` marks a documented minimum (the prompt hint is quoted as "at least
 * N characters"), where the code is allowed to be larger than the prose.
 */
const quotedFacts = [
  { key: '阶段', value: STAGES.length, label: `${String(STAGES.length)} 阶段`, patterns: [/(\d+)\s*个?\s*阶段/] },
  { key: '命令', value: COMMAND_NAMES.length, label: `${String(COMMAND_NAMES.length)} 命令`, patterns: [/(\d+)\s*条?\s*命令/, /命令\s*[:：]?\s*(\d+)/] },
  { key: '工具', value: tools.length, label: `${String(tools.length)} 个 research_* 工具`, patterns: [/(\d+)\s*个?\s*(?:research_\*?\s*)?工具/] },
  { key: '技能', value: catalog.skills.size, label: `${String(catalog.skills.size)} 技能`, patterns: [/(\d+)\s*个?\s*技能/] },
  { key: '写作卡', value: cards.cards.length, label: `${String(cards.cards.length)} 张写作卡`, patterns: [/(\d+)\s*张\s*(?:写作)?卡/] },
  { key: '参考文档', value: facts.references, label: `${String(facts.references)} 篇参考`, patterns: [/(\d+)\s*篇\s*参考/] },
  { key: '全局词表概念', value: facts.lexiconEntries, label: `${String(facts.lexiconEntries)} 概念`, patterns: [/(\d+)\s*个?\s*(?:全局)?(?:词表)?概念/] },
  { key: '审计规则', value: facts.auditRules, label: `${String(facts.auditRules)} 条审计规则`, patterns: [/(\d+)\s*条\s*审计规则/] },
  { key: '风格规则', value: facts.styleRules, label: `${String(facts.styleRules)} 条风格规则`, patterns: [/(\d+)\s*条\s*风格/] },
  { key: '测试用例', value: facts.tests, label: `${String(facts.tests)} 个测试`, patterns: [/(\d+)\s*个?\s*测试/] },
  { key: '提示段', value: facts.promptHintChars, label: `提示段 ${String(facts.promptHintChars)} 字`, patterns: [/提示段[^\n]{0,24}?([\d,，]+)\s*字/], floor: true },
]

const arch = has('docs/architecture.md') ? read('docs/architecture.md') : ''
if (arch === '') console.log('MISSING docs/architecture.md（文档还没写或路径改了）')

console.log('代码里数出来的数字（来源：lib/types/* 与包内文件）')
for (const fact of quotedFacts) console.log(`  ${fact.label}`)
console.log(`  工具共注册 ${String(tools.length)} 个：${tools.join(', ')}`)
const contractPresent = CONTRACT_TOOLS.filter((name) => tools.includes(name))
console.log(`  契约工具 ${String(contractPresent.length)}/${String(CONTRACT_TOOLS.length)} 在位：${contractPresent.join(', ')}`)
console.log(`  契约工具外的辅助工具：${tools.filter((name) => !CONTRACT_TOOLS.includes(name)).join(', ')}`)
console.log(`  已删除的工具仍在注册表里：${DELETED_TOOLS.filter((name) => tools.includes(name)).join(', ') || '无'}`)
console.log(`  路由 ${String(routes.length)} 条`)

// ── 1. code numbers vs docs/architecture.md ────────────────────────────────
console.log('\ndocs/architecture.md 对齐（MISMATCH 只报告，不抛错）')
let mismatches = 0
for (const fact of quotedFacts) {
  let stated
  for (const pattern of fact.patterns) {
    const match = pattern.exec(arch)
    if (match !== null) {
      stated = Number(match[1].replace(/[,，]/g, ''))
      break
    }
  }
  if (stated === undefined) {
    console.log(`  UNSTATED  ${fact.label}（文档没写这个数）`)
    continue
  }
  const ok = fact.floor === true ? fact.value >= stated : fact.value === stated
  if (!ok) mismatches += 1
  console.log(`  ${ok ? 'OK       ' : 'MISMATCH '} ${fact.label}（文档写 ${String(stated)}，代码 ${String(fact.value)}）`)
}
console.log(mismatches === 0 ? '  OK 架构文档里的数字全部一致' : `  MISMATCH ${String(mismatches)} 个数要改（这份文档写的是数字，不是范围）`)

// ── 2. the three numeric tables in docs/framework.md ──────────────────────
console.log('\ndocs/framework.md 表格数字')
const frameworkPath = has('docs/framework.md') ? 'docs/framework.md' : ''
let framework = frameworkPath === '' ? '' : read(frameworkPath)
let frameworkEdits = 0

/** Rewrite one numeric cell, keeping the table's alignment and separators. */
function setCell(match, value, label) {
  const original = match[0]
  const formatted = value >= 1000 ? value.toLocaleString('en-US') : String(value)
  const next = original.replace(/^(\|\s*[^|]*\|\s*)([\d,]+)(\s*\|)/, `$1${formatted}$3`)
  if (next === original) return original
  frameworkEdits += 1
  void label
  return next
}

if (framework !== '') {
  // 2a. test cases per file: `| \`audit.test.mjs\` | 35 | … |`
  let missingTestRows = 0
  for (const [name, count] of [...testsByFile].sort(([a], [b]) => a.localeCompare(b))) {
    const row = new RegExp(`^\\|\\s*\`${name.replaceAll('.', '\\.')}\`\\s*\\|\\s*[\\d,]+\\s*\\|`, 'm')
    const match = row.exec(framework)
    if (match === null) { missingTestRows += 1; continue }
    framework = framework.replace(row, (line) => setCell([line], count, name))
  }
  // 2b. the total in the verification table: `| N 条，M 个文件 |`
  const total = /\|\s*([\d,]+)\s*条，\s*([\d,]+)\s*个文件\s*\|/g
  framework = framework.replace(total, (line) => {
    const next = line
      .replace(/(\|\s*)([\d,]+)(\s*条，)/, (whole, head, _n, tail) => `${head}${facts.tests.toLocaleString('en-US')}${tail}`)
      .replace(/(，\s*)([\d,]+)(\s*个文件)/, (whole, head, _n, tail) => `${head}${String(testsByFile.size)}${tail}`)
    if (next !== line) frameworkEdits += 1
    return next
  })
  // 2c. skill body lines: `| \`ros-frame\` | frame | … | 56 |`
  for (const skill of catalog.skills.values()) {
    const row = new RegExp(`^\\|\\s*\`${skill.name}\`\\s*\\|.*\\|\\s*([\\d,]+)\\s*\\|\\s*$`, 'm')
    const match = row.exec(framework)
    if (match === null) continue
    const lines = skill.body.split('\n').filter((line) => line.trim() !== '').length
    framework = framework.replace(row, line => {
      const next = line.replace(/[\d,]+(?=\s*\|\s*$)/, String(lines))
      if (next !== line) frameworkEdits += 1
      return next
    })
  }
  // 2d. line counts in the file index (`## 22 文件索引`), for every path row.
  const indexStart = framework.indexOf('## 22 文件索引')
  if (indexStart !== -1) {
    const head = framework.slice(0, indexStart)
    let index = framework.slice(indexStart)
    index = index.replace(/^\|\s*`([^`]+)`\s*\|\s*([\d,]+)\s*\|/gm, (line, path, count) => {
      if (!has(path)) return line
      const actual = read(path).split('\n').length
      if (Number(count.replaceAll(',', '')) === actual) return line
      frameworkEdits += 1
      const formatted = actual.toLocaleString('en-US')
      return line.replace(/(\|\s*`[^`]+`\s*\|\s*)([\d,]+)(\s*\|)/, `$1${formatted}$3`)
    })
    framework = head + index
  }
  if (frameworkPath !== '' && frameworkEdits > 0 && fix) writeFileSync(join(root, frameworkPath), framework)
  console.log(fix
    ? `  ${frameworkEdits === 0 ? 'OK' : 'FIXED'} ${String(frameworkEdits)} 个数字单元格`
    : `  ${frameworkEdits === 0 ? 'OK 表格数字全部一致' : `STALE ${String(frameworkEdits)} 个数字单元格（npm run align -- --fix 可修）`}`)
  if (missingTestRows > 0) console.log(`  MISSING ${String(missingTestRows)} 个测试文件没有在框架文档里列行`)
}

// ── 3. links, route table, command coverage ───────────────────────────────
console.log('\n文档结构')
const docFiles = [
  'README.md', 'AGENTS.md', 'docs/README.md', 'docs/architecture.md', 'docs/framework.md',
  'docs/USER-GUIDE.md', 'docs/STYLE.md', 'docs/DEFERRED.md', 'docs/permission-model.md',
].filter((file) => has(file))
let broken = 0
for (const file of docFiles) {
  for (const match of read(file).matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
    const target = decodeURIComponent(match[1].split('#')[0].trim())
    if (target === '' || /^[a-z]+:\/\//.test(target)) continue
    if (!existsSync(resolve(root, dirname(file), target))) {
      console.log(`  BROKEN LINK ${file} -> ${target}`)
      broken += 1
    }
  }
}
console.log(broken === 0 ? '  OK 文档链接全部存在' : `  BROKEN ${String(broken)} 个链接`)

const registered = [...read('src/index.ts').matchAll(/path: '(\/research-os\/[a-z]+)'/g)].map((match) => match[1])
for (const file of ['README.md', 'AGENTS.md', 'docs/architecture.md', 'docs/framework.md']) {
  if (!has(file)) continue
  const table = [...read(file).matchAll(/\| (?:GET|POST) \| `(\/research-os\/[a-z]+)(?:\?[^`]*)?`/g)]
  if (table.length === 0) continue
  const paths = table.map((match) => match[1])
  const absent = registered.filter((path) => !paths.includes(path))
  const stale = paths.filter((path) => !registered.includes(path))
  console.log(absent.length === 0 && stale.length === 0
    ? `  OK ${file} 路由表与代码一致（${String(registered.length)} 条）`
    : `  MISMATCH ${file} 路由表：代码有文档无 ${absent.join(',') || '-'}；文档有代码无 ${stale.join(',') || '-'}`)
}

for (const file of ['docs/USER-GUIDE.md', 'README.md', 'docs/framework.md']) {
  if (!has(file)) continue
  const text = read(file)
  const missing = COMMAND_NAMES.filter((name) => !text.includes(`/${name}`))
  console.log(missing.length === 0
    ? `  OK ${file} 覆盖全部 ${String(COMMAND_NAMES.length)} 条命令`
    : `  MISSING ${file}: ${missing.join(',')}`)
}

// README layout: every path in the 仓库结构 code block must exist.
const readme = has('README.md') ? read('README.md') : ''
const layoutStart = readme.indexOf('## 仓库结构')
const layoutEnd = layoutStart === -1 ? -1 : readme.indexOf('\n## ', layoutStart + 1)
const layoutBlock = layoutStart === -1 ? '' : readme.slice(layoutStart, layoutEnd === -1 ? undefined : layoutEnd)
let missingLayout = 0
for (const match of layoutBlock.matchAll(/^([a-zA-Z][a-zA-Z0-9._/-]*\/)/gm)) {
  if (!has(match[1])) { console.log(`  MISSING LAYOUT ${match[1]}`); missingLayout += 1 }
}
if (missingLayout === 0) console.log('  OK README 提到的目录都存在')

// ── 4. package-level shape: bodies and cards are files, not promises ──────
const referenceBytes = readdirSync(join(root, 'skills/references'))
  .reduce((total, name) => total + readFileSync(join(root, 'skills/references', name)).length, 0)
const cardBytes = readdirSync(join(root, 'cards'))
  .reduce((total, name) => total + readFileSync(join(root, 'cards', name)).length, 0)
console.log('\n包内文件')
console.log(`  OK 参考文档 ${String(facts.references)} 篇（${String(Math.round(referenceBytes / 1024))}KB）`)
console.log(`  OK 写作卡 ${String(cards.cards.length)} 张（${String(Math.round(cardBytes / 1024))}KB）`)
console.log(`  OK 技能正文 ${String([...catalog.skills.values()].reduce((sum, skill) => sum + Buffer.byteLength(skill.body, 'utf8'), 0))} 字节`)
console.log(`  OK 人可见技能 ${String(catalog.human.length)} 个（上限 ${MAX_HUMAN_SKILLS}）`)
if (catalog.errors.length > 0) {
  for (const error of catalog.errors) console.log(`  BROKEN SKILL ${error.skill}: ${error.reason}`)
}
