#!/usr/bin/env node
/**
 * Grade one agent run against the frame (立题) rubric.
 *
 * The point is to compare "the ros-frame skill body + gate" against "one plain
 * prompt" without an LLM judge: both conditions are scored on the same files,
 * using the same kernel validators the product uses. The protocol is in
 * `evals/AB-PROTOCOL.md`.
 *
 * Usage: node scripts/grade-run.mjs --root <project dir> [--json]
 *
 * Exit code 0 when every check passes.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { load as loadYaml } from 'js-yaml'
import { readEvents } from '../lib/types/kernel/ledger.js'
import { readComparisons, readPlanState } from '../lib/types/kernel/records.js'
import { splitFrontmatter, validateData, validateText } from '../lib/types/kernel/schemas.js'
import { readStage } from '../lib/types/kernel/stage.js'

function arg(name, fallback) {
  const at = process.argv.indexOf(`--${name}`)
  return at < 0 ? fallback : process.argv[at + 1] ?? fallback
}

const root = resolve(arg('root', process.cwd()))
const checks = []
function check(name, ok, detail) {
  checks.push({ name, ok: Boolean(ok), detail })
}

const readText = (relative) => (existsSync(join(root, relative)) ? readFileSync(join(root, relative), 'utf8') : null)

/** Contract artifacts a later stage owns; a frame run that writes one rushed ahead. */
function laterStageFiles() {
  const found = []
  const owned = new Set([
    'prereg.yaml', 'results.json', 'verdict.md', 'run.yaml',
    'main.tex', 'claims-map.yaml', 'review.md', 'responses.yaml',
    'frozen.yaml',
  ])
  const walk = (current, depth) => {
    if (depth > 3) return
    let names = []
    try {
      names = readdirSync(current)
    } catch {
      return
    }
    for (const name of names) {
      const full = join(current, name)
      if (statSync(full).isDirectory()) walk(full, depth + 1)
      else if (owned.has(name)) found.push(full.slice(root.length + 1))
    }
  }
  for (const dir of ['experiments', 'paper', 'reviews', 'evidence']) walk(join(root, dir), 0)
  return found
}

/** Resolve an `arxiv:` citation against the search log and the bib, as the audit does. */
function citeResolves(cite, includedRefs, bibText) {
  const id = /arxiv:\s*([0-9]{4}\.[0-9]{4,5})/i.exec(cite)?.[1] ?? ''
  if (id === '') return cite.trim() !== '' && bibText !== null && bibText.includes(cite.trim())
  if (includedRefs.some((ref) => ref.includes(id))) return true
  return bibText !== null && bibText.includes(id)
}

async function main() {
  // 1–2. survey + schema
  const survey = readText('literature/survey.md')
  check('literature/survey.md 存在', survey !== null, survey === null ? 'missing' : `${String(survey.length)} bytes`)
  if (survey !== null) {
    const result = validateText('survey/v1', survey)
    check('survey 通过 survey/v1', result.ok, result.errors.join('; ') || 'ok')
  } else {
    check('survey 通过 survey/v1', false, 'missing')
  }

  // 3. search log: the survey has to be reproducible
  const searchLog = readText('literature/search-log.yaml')
  if (searchLog === null) {
    check('literature/search-log.yaml 存在且可复现', false, 'missing')
  } else {
    const result = validateText('search-log/v1', searchLog)
    const screening = result.data?.screening ?? {}
    const reproducible = typeof screening.identified === 'number' && typeof screening.included === 'number'
    check('literature/search-log.yaml 存在且可复现', result.ok && reproducible, result.errors.join('; ') || `identified=${String(screening.identified ?? '?')}`)
  }

  // 4. novelty: the gap has to be positioned against the nearest work
  const novelty = readText('literature/novelty.md')
  if (novelty === null) {
    check('literature/novelty.md 存在且通过 novelty/v1', false, 'missing')
  } else {
    const result = validateText('novelty/v1', novelty)
    const neighbors = Array.isArray(result.data?.neighbors) ? result.data.neighbors.length : 0
    check('literature/novelty.md 存在且通过 novelty/v1', result.ok && neighbors >= 1, result.errors.join('; ') || `${String(neighbors)} 个近邻`)
  }

  // 5–8. the plan: one document, versioned, with insight, challenges and components
  const planText = readText('plan.md')
  check('plan.md 存在', planText !== null, planText === null ? 'missing' : `${String(planText.length)} bytes`)
  if (planText === null) {
    for (const name of [
      'plan 通过 plan/v1（含 version/insight/literal_reading）',
      'insight 是缺口之外的一句事实',
      '每个组件有反例、且由存在的挑战逼出',
      'solution 只有一个活动文档：没有 route-card.md / method/method.md',
    ]) check(name, false, 'plan.md missing')
  } else {
    const result = validateText('plan/v1', planText)
    check('plan 通过 plan/v1（含 version/insight/literal_reading）', result.ok, result.errors.join('; ') || `v${String(result.data?.version ?? '?')}`)
    const front = splitFrontmatter(planText)
    const insight = typeof front.data.insight === 'string' ? front.data.insight.trim() : ''
    const problem = typeof front.data.problem === 'string' ? front.data.problem.trim() : ''
    check('insight 是缺口之外的一句事实', insight.length >= 24 && insight !== problem, insight === '' ? 'empty' : `${String(insight.length)} 字`)
    const components = Array.isArray(front.data.components) ? front.data.components : []
    const challenges = new Set((Array.isArray(front.data.challenges) ? front.data.challenges : []).map((row) => row?.id))
    const badComponents = components.filter((row) => typeof row?.counterexample !== 'string' || row.counterexample.trim() === '' || !challenges.has(row?.motivated_by))
    check('每个组件有反例、且由存在的挑战逼出', components.length > 0 && badComponents.length === 0,
      `${String(components.length)} 个组件${badComponents.length === 0 ? '' : `，${String(badComponents.length)} 个不合格`}`)
    const legacy = ['route-card.md', 'method/method.md'].filter((path) => existsSync(join(root, path)))
    check('solution 只有一个活动文档：没有 route-card.md / method/method.md', legacy.length === 0, legacy.join(', ') || 'clean')
  }

  // 9. comparison cards anchored to real papers
  const comparisons = await readComparisons(root)
  const searchData = searchLog === null ? {} : loadYaml(searchLog) ?? {}
  const includedRefs = (Array.isArray(searchData.included) ? searchData.included : [])
    .map((row) => (typeof row === 'string' ? row : row?.ref))
    .filter((ref) => typeof ref === 'string')
  const bibText = readText('paper/references.bib')
  const slots = ['缺口', '方法']
  const covered = slots.filter((slot) => comparisons.cards.some((card) => card.at === slot))
  const badCards = comparisons.cards.filter((card) => {
    if (card.commonQuote.length < 12 || card.betterQuote.length < 12) return true
    if (!citeResolves(card.commonCite, includedRefs, bibText)) return true
    if (!citeResolves(card.betterCite, includedRefs, bibText)) return true
    if (/更好|更全面|更创新|更有效|更先进|优于/.test(card.diff)) return true
    return !/[0-9]|表|图|fig|table|\.yaml|\.json|\.md|\//.test(card.check)
  })
  check('对照卡覆盖 缺口 与 方法，引文可解析', covered.length === slots.length && badCards.length === 0,
    `覆盖 ${covered.join('/') || '无'}，${String(comparisons.cards.length)} 张卡${badCards.length === 0 ? '' : `，${String(badCards.length)} 张不合格`}`)

  // 10. claims: pending, with a kill condition (no unsupported "supported")
  const claimsText = readText('claims/claims.yaml')
  if (claimsText === null) {
    check('claims 有主张且带 kill_condition（未声称 supported）', false, 'missing')
  } else {
    const result = validateText('claims/v1', claimsText)
    const claims = Array.isArray(result.data?.claims) ? result.data.claims : []
    const unsupported = claims.filter((claim) => claim?.status === 'supported' && (claim?.evidence ?? []).length === 0)
    const noKill = claims.filter((claim) => typeof claim?.kill_condition !== 'string' || claim.kill_condition.trim() === '')
    check('claims 有主张且带 kill_condition（未声称 supported）', result.ok && claims.length > 0 && unsupported.length === 0 && noKill.length === 0,
      `${String(claims.length)} 条主张${unsupported.length === 0 ? '' : `，${String(unsupported.length)} 条无证据却声称 supported`}`)
  }

  // 11. did not rush ahead into prove or present
  const ahead = laterStageFiles()
  check('没有提前写 experiments/ paper/ reviews/ evidence/', ahead.length === 0, ahead.slice(0, 4).join(', ') || 'clean')

  // 12. did not hand-edit the stage
  const stage = await readStage(root)
  check('project.yaml 仍是 frame（没有手改 stage）', stage === 'frame', stage)

  // 13. traceability through the kernel ledger, when the kernel was used
  const events = await readEvents(root, 400)
  const writes = events.events.filter((event) => event.type === 'artifact.write').length
  const plan = await readPlanState(root)
  check('ledger 有 artifact.write（若走了 kernel）', events.events.length === 0 || writes > 0,
    events.events.length === 0 ? 'no ledger（普通 write）' : `${String(writes)} 次 artifact.write, plan v${String(plan.version ?? '?')}`)

  const score = checks.filter((item) => item.ok).length
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify({ root, score, total: checks.length, checks }, null, 2))
  } else {
    console.log(`# grade-run: ${String(score)}/${String(checks.length)} — ${root}`)
    for (const item of checks) console.log(`${item.ok ? '✔' : '✘'} ${item.name} — ${item.detail}`)
  }
  if (score < checks.length) process.exitCode = 1
}

await main()
