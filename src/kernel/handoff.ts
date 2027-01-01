/**
 * The session handoff: what the next session needs to know.
 *
 * A project outlives a conversation. The model that picks the project up
 * tomorrow has the files and the ledger but not the reasoning it took to get
 * here; the handoff is the one page that carries that over. It is a project
 * file, not a chat summary and not a host-side memory: it travels with the
 * repository, survives a model change, and can be read by the next session's
 * first tool call without anyone restating anything.
 *
 * The document has three body sections (see `cards/handoff.yaml`) and a tiny
 * frontmatter: when it was written, at which stage, at which plan version.
 * Everything else is prose. `next` and `open` are read out of the body rather
 * than duplicated into frontmatter — two copies of the same sentence drift, and
 * a handoff that disagrees with itself is worse than none.
 */
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { splitFrontmatter } from './schemas.js'
import { docSections, sectionItems } from './cards.js'
import type { LedgerEvent } from './ledger.js'
import type { Stage } from './stage.js'

export const HANDOFF_PATH = 'handoff.md'

export interface Handoff {
  /** ISO-8601 timestamp written by the model; the ledger is read after it. */
  readonly at: string
  readonly stage: Stage | null
  readonly planVersion: number | null
  /** First line of the 下一步 section: the one action the next session starts with. */
  readonly next: string
  /** Items of 悬而未决与坑, in order; the briefing shows the first two. */
  readonly open: readonly string[]
  readonly text: string
  readonly bytes: number
}

export interface HandoffRead {
  readonly handoff: Handoff | null
  /** Why the file could not be used; `null` when absent or fine. */
  readonly errors: readonly string[]
}

export interface HandoffView extends Handoff {
  /** Ledger events recorded after `at`; capped by the read window. */
  readonly eventsSince: number
  readonly stale: boolean
  readonly reasons: readonly string[]
}

const STAGE_RE = /^(frame|prove|present)$/
const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:\d{2})?$/

/** Which body section carries what. Matched after heading normalization. */
const WHERE = '现在在哪'
const NEXT = '下一步'
const OPEN = '悬而未决与坑'

function normalizeHeading(raw: string): string {
  return raw
    .replace(/^\s*[（(]?\d{1,3}[)）]?[.、)）:：]?\s*/, '')
    .replace(/[\s:：、,，。]/g, '')
    .trim()
}

/** Use the same heading rules for the human-readable progress and validation. */
export function handoffProgress(text: string): string | undefined {
  return docSections(text, HANDOFF_PATH).find(s => normalizeHeading(s.title) === WHERE)?.body
}

function firstSentence(section: string | undefined): string {
  if (section === undefined) return ''
  for (const line of section.split('\n')) {
    const flat = line.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, '').trim()
    if (flat !== '') return flat
  }
  return ''
}

/** Read and parse `handoff.md`. Absent is not an error; malformed is. */
export async function readHandoff(root: string): Promise<HandoffRead> {
  let text: string
  try {
    text = await readFile(resolve(root, HANDOFF_PATH), 'utf8')
  } catch {
    return { handoff: null, errors: [] }
  }
  return parseHandoff(text)
}

export function parseHandoff(text: string): HandoffRead {
  const front = splitFrontmatter(text)
  if (!front.present) {
    return { handoff: null, errors: ['缺少 frontmatter（at / stage / plan_version）'] }
  }
  const errors: string[] = []
  // YAML parses an unquoted ISO timestamp into a Date; a quoted one stays a
  // string. Both are the same instant, so accept both and normalize to a string.
  const rawAt = front.data.at
  const at = rawAt instanceof Date && !Number.isNaN(rawAt.getTime())
    ? rawAt.toISOString()
    : typeof rawAt === 'string' && ISO_RE.test(rawAt.trim()) ? rawAt.trim() : null
  if (at === null) errors.push('at 必须是 ISO-8601 时间，例如 "2026-12-08T15:40:00+08:00"（加引号写本地时间，否则 YAML 会当成 UTC）')
  const rawStage = front.data.stage
  const stage = typeof rawStage === 'string' && STAGE_RE.test(rawStage) ? rawStage as Stage : null
  if (stage === null) errors.push('stage 必须是 frame / prove / present')
  const rawVersion = front.data.plan_version
  const planVersion = typeof rawVersion === 'number' && Number.isInteger(rawVersion) && rawVersion >= 0 ? rawVersion : null
  if (rawVersion !== undefined && planVersion === null) errors.push('plan_version 必须是非负整数')
  const sections = docSections(text, HANDOFF_PATH)
  const where = sections.find((section) => normalizeHeading(section.title) === normalizeHeading(WHERE))
  if (where === undefined) errors.push(`正文缺少「${WHERE}」一节`)
  const nextSection = sections.find((section) => normalizeHeading(section.title) === normalizeHeading(NEXT))
  if (nextSection === undefined) errors.push(`正文缺少「${NEXT}」一节`)
  const openSection = sections.find((section) => normalizeHeading(section.title) === normalizeHeading(OPEN))
  const next = firstSentence(nextSection?.body)
  if (nextSection !== undefined && next === '') errors.push(`「${NEXT}」一节是空的`)
  const open = openSection === undefined
    ? []
    : sectionItems(openSection.body).map((item) => item.replace(/\s+/g, ' ').trim()).filter((item) => item !== '')
  if (errors.length > 0) return { handoff: null, errors }
  return {
    handoff: {
      // `at` is non-null here: a null one pushed an error and the caller never
      // sees a handoff when `errors` is non-empty.
      at: at ?? '',
      stage,
      planVersion,
      next,
      open,
      text,
      bytes: Buffer.byteLength(text, 'utf8'),
    },
    errors: [],
  }
}

/**
 * How far the handoff has fallen behind the project.
 *
 * Two things make it stale. The ledger moved on without it (a write, a run, a
 * stage action happened after `at`), or the two facts it pins down changed
 * under it: the stage and the plan version. A handoff from three sessions ago
 * that still says "下一步：跑 e1" is the most expensive kind of wrong, because
 * the next session trusts it.
 */
export function handoffAge(
  handoff: Handoff,
  current: { readonly stage: Stage; readonly planVersion: number | null; readonly events: readonly LedgerEvent[]; readonly total: number },
): { eventsSince: number; stale: boolean; reasons: string[]; view: HandoffView } {
  const at = Date.parse(handoff.at)
  const after = at === Number.NaN ? [] : current.events.filter((event) => Date.parse(event.ts) > at)
  // The read window holds the tail only. If every event in it is after the
  // handoff, the real count is the ledger's total, not the window size.
  const eventsSince = after.length === current.events.length && current.total > current.events.length
    ? current.total
    : after.length
  const reasons: string[] = []
  if (eventsSince > 20) reasons.push(`交接之后已有 ${String(eventsSince)} 条事件`)
  if (handoff.stage !== null && handoff.stage !== current.stage) {
    reasons.push(`交接写的是 ${handoff.stage} 阶段，现在是 ${current.stage}`)
  }
  if (handoff.planVersion !== null && handoff.planVersion !== (current.planVersion ?? 0)) {
    reasons.push(`交接写的是方案 v${String(handoff.planVersion)}，现在是 ${current.planVersion === null ? '无版本' : `v${String(current.planVersion)}`}`)
  }
  return {
    eventsSince,
    stale: reasons.length > 0,
    reasons,
    view: { ...handoff, eventsSince, stale: reasons.length > 0, reasons },
  }
}

/** Clip one line without breaking the line contract of the briefing. */
function clip(text: string, max: number): string {
  const flat = text.replace(/\s+/g, ' ').trim()
  return flat.length <= max ? flat : `${flat.slice(0, max - 1)}…`
}

/**
 * The lines a skill start gets. Four at most: the briefing is re-read on every
 * long generation and a handoff that turns into a document stops being read.
 */
export function renderHandoffBrief(view: HandoffView): string[] {
  const lines: string[] = []
  // Minute precision is enough for a briefing line; seconds only eat width.
  const when = view.at.slice(0, 16).replace('T', ' ')
  lines.push(`handoff=${when} stage=${view.stage ?? '?'} plan=${view.planVersion === null ? 'v?' : `v${String(view.planVersion)}`} 之后${String(view.eventsSince)}条事件${view.stale ? `（已落后：${view.reasons.join('；')}）` : ''}`)
  lines.push(`  下一步：${clip(view.next, 120)}`)
  if (view.open.length > 0) {
    const shown = view.open.slice(0, 2).map((item) => clip(item, 60))
    lines.push(`  悬而未决 ${String(view.open.length)} 条：${shown.join(' ｜ ')}${view.open.length > shown.length ? ' …' : ''}`)
  }
  return lines
}

/** The one line a project without a handoff gets, instead of four. */
export function noHandoffLine(): string {
  return 'handoff=(无)：这个项目还没有会话交接。收工前让人敲 /ros-save 记一份，下一个会话的开工简报会带上它。'
}
