/**
 * Append-only process ledger (`ledger/events.jsonl`).
 *
 * The ledger records *how* a project moved — skill runs, decision opens and
 * resolutions, artifact writes, stage advances — never the scientific content
 * itself. Files remain the content authority; this is the process trace.
 *
 * Fields are a subset of W3C PROV so a later export can map them:
 * `agent` -> prov:Agent, `used`/`generated` -> prov:used / prov:wasGeneratedBy,
 * `type` -> prov:Activity, `actor` records who was associated with it.
 */
import { appendFile, mkdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

export const LEDGER_DIR = 'ledger'
export const LEDGER_PATH = 'ledger/events.jsonl'
export const MAX_LEDGER_READ = 4000

export type LedgerActor = 'human' | 'ai' | 'kernel'

export interface LedgerAgent {
  /** Skill or tool name that produced the event. */
  readonly name: string
  readonly version?: string
  readonly provider?: string
}

export interface LedgerEvent {
  /** ISO-8601 UTC timestamp. */
  readonly ts: string
  /** Activity type, e.g. `decision.resolve`, `stage.advance`, `artifact.write`. */
  readonly type: string
  readonly actor: LedgerActor
  readonly project?: string
  readonly skill?: string
  readonly agent?: LedgerAgent
  /** Artifacts this activity read. */
  readonly used?: readonly string[]
  /** Artifacts this activity wrote. */
  readonly generated?: readonly string[]
  /** Small activity-specific payload; never a copy of research content. */
  readonly data?: Readonly<Record<string, unknown>>
}

export type LedgerInput = Omit<LedgerEvent, 'ts'> & { ts?: string }

/** Append one event. Throws only when the ledger file itself cannot be written. */
export async function appendEvent(root: string, event: LedgerInput): Promise<LedgerEvent> {
  const record: LedgerEvent = {
    ts: event.ts ?? new Date().toISOString(),
    type: event.type,
    actor: event.actor,
    ...(event.project === undefined ? {} : { project: event.project }),
    ...(event.skill === undefined ? {} : { skill: event.skill }),
    ...(event.agent === undefined ? {} : { agent: event.agent }),
    ...(event.used === undefined || event.used.length === 0 ? {} : { used: event.used }),
    ...(event.generated === undefined || event.generated.length === 0 ? {} : { generated: event.generated }),
    ...(event.data === undefined ? {} : { data: event.data }),
  }
  await mkdir(resolve(root, LEDGER_DIR), { recursive: true })
  await appendFile(resolve(root, LEDGER_PATH), `${JSON.stringify(record)}\n`, 'utf8')
  return record
}

/** Append without letting a ledger failure break the caller; returns the error text. */
export async function safeAppend(root: string, event: LedgerInput): Promise<string | null> {
  try {
    await appendEvent(root, event)
    return null
  } catch (error) {
    return error instanceof Error ? error.message : String(error)
  }
}

export interface LedgerRead {
  readonly events: LedgerEvent[]
  readonly total: number
  readonly malformed: number
  readonly exists: boolean
}

function normalizeEvent(value: unknown): LedgerEvent | null {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return null
  const record = value as Record<string, unknown>
  if (typeof record.type !== 'string' || typeof record.ts !== 'string') return null
  const actor = record.actor === 'human' || record.actor === 'ai' || record.actor === 'kernel'
    ? record.actor
    : 'kernel'
  const agent = record.agent !== null && typeof record.agent === 'object' && !Array.isArray(record.agent)
    && typeof (record.agent as Record<string, unknown>).name === 'string'
    ? record.agent as unknown as LedgerAgent
    : undefined
  return {
    ts: record.ts,
    type: record.type,
    actor,
    ...(typeof record.project === 'string' ? { project: record.project } : {}),
    ...(typeof record.skill === 'string' ? { skill: record.skill } : {}),
    ...(agent === undefined ? {} : { agent }),
    ...(Array.isArray(record.used) ? { used: record.used.filter((item): item is string => typeof item === 'string') } : {}),
    ...(Array.isArray(record.generated) ? { generated: record.generated.filter((item): item is string => typeof item === 'string') } : {}),
    ...(record.data !== null && typeof record.data === 'object' && !Array.isArray(record.data)
      ? { data: record.data as Record<string, unknown> }
      : {}),
  }
}

/** Read the ledger tail, newest last. Malformed lines are counted, never thrown. */
export async function readEvents(root: string, limit = 60): Promise<LedgerRead> {
  let text: string
  try {
    text = await readFile(resolve(root, LEDGER_PATH), 'utf8')
  } catch {
    return { events: [], total: 0, malformed: 0, exists: false }
  }
  return parseEvents(text,limit)
}

export function parseEvents(text:string, limit:number):LedgerRead {
  const lines = text.split('\n').filter((line) => line.trim() !== '')
  const events: LedgerEvent[] = []
  let malformed = 0
  for (const line of lines) {
    let parsed: unknown
    try {
      parsed = JSON.parse(line)
    } catch {
      malformed += 1
      continue
    }
    const event = normalizeEvent(parsed)
    if (event === null) malformed += 1
    else events.push(event)
  }
  const keep = Math.max(0, Math.min(limit, MAX_LEDGER_READ))
  return { events: events.slice(Math.max(0, events.length - keep)), total: events.length, malformed, exists: true }
}
