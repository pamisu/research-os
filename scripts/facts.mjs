#!/usr/bin/env node
/**
 * The one source for every number a document quotes about this package.
 *
 * Every count is read from the built `lib/types/*` (the `tsc` output the scripts
 * and tests run against), never from `src/`: a document quoting a number has to
 * quote what actually ships.
 *
 * Docs drift because counts change with the code. This script counts the real
 * things, so a document only needs to say "numbers come from `pnpm run facts`"
 * instead of carrying a measurement that goes stale.
 *
 * Usage: node scripts/facts.mjs [--json]
 * Import: `collectFacts()` returns the same object without printing.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pathToFileURL } from 'node:url'
import { COMMAND_NAMES } from '../lib/types/commands/index.js'
import { loadCatalog } from '../lib/types/skills/registry.js'
import { RESEARCH_OS_HINT } from '../lib/types/index.js'

const here = dirname(fileURLToPath(import.meta.url))
const pkg = resolve(here, '..')
const src = (relative) => readFileSync(join(pkg, relative), 'utf8')

function dirBytes(relative) {
  return readdirSync(join(pkg, relative))
    .reduce((total, name) => total + statSync(join(pkg, relative, name)).size, 0)
}

/** Distinct style codes, read from the built checker so it cannot lie. */
function styleCodes() {
  const found = new Set()
  for (const match of src('lib/types/kernel/style.js').matchAll(/'(style\.[a-z_]+)'/g)) found.add(match[1])
  return [...found].sort()
}

/**
 * The six contract tools the three-stage redesign names, as opposed to the
 * auxiliary readers (state/arxiv/figure/compile). Both numbers are facts; the
 * contract seven is the one the design document quotes.
 */
const CONTRACT_TOOLS = [
  'research_context', 'research_skill_start', 'research_write_artifact', 'research_retire',
  'research_gate', 'research_pass', 'research_back',
]

/** Every `research_*` tool registered by the built plugin. */
function toolNames() {
  const found = new Set()
  for (const match of src('lib/types/index.js').matchAll(/name: '(research_[a-z_]+)'/g)) found.add(match[1])
  return [...found].sort()
}

/** Distinct audit rule ids, read from the built audit so a doc cannot round them. */
function auditRules() {
  const found = new Set()
  for (const match of src('lib/types/kernel/audit.js').matchAll(/makeIssue\('([a-z][a-z0-9_]*(?:\.[a-z0-9_]+)+)'/g)) found.add(match[1])
  // Card checks emit their own codes (`doc.section.unknown` …) from a shared
  // function, so they never appear as a literal first argument. They are audit
  // rules like any other: a document that breaks its card is reported by them.
  for (const match of src('lib/types/kernel/cards.js').matchAll(/'((?:doc)\.[a-z0-9_]+(?:\.[a-z0-9_]+)+)'/g)) found.add(match[1])
  return found.size
}

/** Test cases: every top-level `test(` in test/*.test.mjs. */
function testCases() {
  let count = 0
  for (const name of readdirSync(join(pkg, 'test'))) {
    if (!name.endsWith('.test.mjs')) continue
    for (const line of src(`test/${name}`).split('\n')) {
      if (/^\s*test\(/.test(line)) count += 1
    }
  }
  return count
}

/**
 * Count every number a document quotes, from the built package.
 * @returns the facts object, also printed by the CLI.
 */
export function collectFacts() {
  const catalog = loadCatalog()
  const skills = [...catalog.skills.values()]
  const lexiconLines = src('lexicon/cs-security-ai.yaml').split('\n')
    .filter((line) => /^\s*-\s*\{?\s*concept:/.test(line)).length

  const tools = toolNames()
  return {
    commands: COMMAND_NAMES.length,
    tools: tools.length,
    contractTools: CONTRACT_TOOLS.filter((name) => tools.includes(name)).length,
    skills: skills.length,
    humanSkills: skills.filter((skill) => skill.invocation.user).length,
    references: readdirSync(join(pkg, 'skills/references')).filter((name) => name.endsWith('.md')).length,
    cards: readdirSync(join(pkg, 'cards')).filter((name) => name.endsWith('.yaml')).length,
    cardBytes: dirBytes('cards'),
    referenceBytes: dirBytes('skills/references'),
    lexiconEntries: lexiconLines,
    styleRules: styleCodes().length,
    auditRules: auditRules(),
    tests: testCases(),
    promptHintChars: RESEARCH_OS_HINT.length,
  }
}

/** The package root these counts describe. */
export const PACKAGE_ROOT = pkg

if (process.argv[1] !== undefined && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const facts = collectFacts()
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(facts, null, 2))
  } else {
    const rows = [
      ['commands', `${String(facts.commands)} 条 /ros-* 会话命令`],
      ['tools', `${String(facts.tools)} 个 research_* 工具（其中契约工具 ${String(facts.contractTools)}：context/skill_start/write_artifact/retire/gate/pass/back）`],
      ['skills', `${String(facts.skills)} 个技能（人类可见 ${String(facts.humanSkills)}）`],
      ['references', `${String(facts.references)} 篇参考资料（${String(Math.round(facts.referenceBytes / 1024))}KB）`],
      ['cards', `${String(facts.cards)} 张写作卡（${String(Math.round(facts.cardBytes / 1024))}KB）`],
      ['lexicon', `${String(facts.lexiconEntries)} 个全局词表概念`],
      ['style', `${String(facts.styleRules)} 条风格规则`],
      ['audit', `${String(facts.auditRules)} 条审计规则`],
      ['tests', `${String(facts.tests)} 个测试用例`],
      ['prompt', `提示段 ${String(facts.promptHintChars)} 字`],
    ]
    for (const [key, value] of rows) console.log(`${key.padEnd(12)} ${value}`)
  }
}
