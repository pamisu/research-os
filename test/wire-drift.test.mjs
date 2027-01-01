/**
 * Drift guard for the wire types.
 *
 * The browser bundle cannot import the kernel (it would pull `node:fs`), so
 * `client/types.ts` restates the projection by hand. Nothing in the compiler
 * connects the two copies: adding a field to `ProjectState` and forgetting the
 * client leaves the UI reading `undefined` at runtime, which is exactly the
 * class of bug this test exists to stop.
 *
 * It compares top-level field names, which is the granularity that drifts in
 * practice (a new projection field, a renamed metric).
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const src = resolve(here, '..', 'src')

/** Interface bodies are top-level in these files; `}` at column 0 ends one. */
function fieldsOf(file, name) {
  const text = readFileSync(join(src, file), 'utf8').replaceAll('\r\n', '\n')
  const start = new RegExp(`export interface ${name} \\{\\n`).exec(text)
  if (start === null) return undefined
  const body = text.slice(start.index + start[0].length)
  const end = body.indexOf('\n}')
  const lines = (end < 0 ? body : body.slice(0, end)).split('\n')
  const fields = new Set()
  for (const line of lines) {
    const match = /^\s{2}(?:readonly\s+)?(\w+)\??\s*:/.exec(line)
    if (match !== null) fields.add(match[1])
  }
  return fields
}

/**
 * Every shape the host route hands to the browser.
 *
 * The three ledgers are here because they replaced the decision card: the plan
 * version, the rulings and the lessons all reach the page, and a field the
 * client forgets is a field the page silently drops.
 */
const PAIRS = [
  ['state.ts', 'ProjectState', 'client/types.ts'],
  ['state.ts', 'ExperimentSummary', 'client/types.ts'],
  ['state.ts', 'ArtifactFile', 'client/types.ts'],
  ['state.ts', 'PlanSummary', 'client/types.ts'],
  ['state.ts', 'RulingsSummary', 'client/types.ts'],
  ['state.ts', 'LessonsSummary', 'client/types.ts'],
  ['state.ts', 'ComparisonSummary', 'client/types.ts'],
  ['kernel/stage.ts', 'StageGate', 'client/types.ts'],
  ['kernel/audit.ts', 'AuditReport', 'client/types.ts'],
  ['kernel/records.ts', 'PlanState', 'client/types.ts'],
  ['kernel/records.ts', 'Ruling', 'client/types.ts'],
  ['kernel/records.ts', 'RulingLedger', 'client/types.ts'],
  ['kernel/records.ts', 'Lesson', 'client/types.ts'],
  ['kernel/records.ts', 'LessonLedger', 'client/types.ts'],
]

test('the client restates every field the host sends', () => {
  const problems = []
  for (const [hostFile, name, clientFile] of PAIRS) {
    const host = fieldsOf(hostFile, name)
    const client = fieldsOf(clientFile, name)
    assert.ok(host !== undefined, `${name} not found in ${hostFile}`)
    assert.ok(client !== undefined, `${name} not found in ${clientFile}`)
    const missingOnClient = [...host].filter((field) => !client.has(field))
    const extraOnClient = [...client].filter((field) => !host.has(field))
    if (missingOnClient.length > 0) problems.push(`${name}: client is missing ${missingOnClient.join(', ')}`)
    if (extraOnClient.length > 0) problems.push(`${name}: client has ${extraOnClient.join(', ')} which the host does not send`)
  }
  assert.deepEqual(problems, [], `wire types drifted:\n${problems.join('\n')}`)
})

test('the digest the workbench reads is defined on both sides', () => {
  for (const name of [
    'Digest', 'RouteDigest', 'SurveyDigest', 'NoveltyNeighborDigest', 'NoveltyDigest',
    'PlanComponentDigest', 'MethodSectionDigest', 'FrameworkStepDigest', 'MethodDigest',
    'PreregDigest', 'PaperFigureDigest', 'ClaimsMapDigest', 'PaperDigest',
    'ReviewItemDigest', 'ReviewRoleDigest', 'ReviewDigest', 'BaselinePairDigest',
  ]) {
    assert.ok(fieldsOf('kernel/digest.ts', name) !== undefined, `kernel digest missing ${name}`)
    assert.ok(fieldsOf('client/types.ts', name) !== undefined, `client types missing ${name}`)
  }
})

test('the decision card is gone from both sides, not just from the host', () => {
  // 随决策卡机制移除。A leftover DecisionRecord on the client would be a type
  // the UI still believes in: the next person adding a card would find half of
  // it already there.
  const client = readFileSync(join(src, 'client', 'types.ts'), 'utf8')
  for (const name of ['DecisionRecord', 'DecisionOption', 'DecisionSummary', 'DecisionLedger']) {
    assert.equal(fieldsOf('client/types.ts', name), undefined, `client still declares ${name}`)
  }
  assert.equal(/decision/i.test(client.replace(/\/\*[\s\S]*?\*\//g, '')), false, 'client types still mention decisions')
})
