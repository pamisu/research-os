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
import { appendFile, mkdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
export const LEDGER_DIR = 'ledger';
export const LEDGER_PATH = 'ledger/events.jsonl';
export const MAX_LEDGER_READ = 4000;
/** Append one event. Throws only when the ledger file itself cannot be written. */
export async function appendEvent(root, event) {
    const record = {
        ts: event.ts ?? new Date().toISOString(),
        type: event.type,
        actor: event.actor,
        ...(event.project === undefined ? {} : { project: event.project }),
        ...(event.skill === undefined ? {} : { skill: event.skill }),
        ...(event.agent === undefined ? {} : { agent: event.agent }),
        ...(event.used === undefined || event.used.length === 0 ? {} : { used: event.used }),
        ...(event.generated === undefined || event.generated.length === 0 ? {} : { generated: event.generated }),
        ...(event.data === undefined ? {} : { data: event.data }),
    };
    await mkdir(resolve(root, LEDGER_DIR), { recursive: true });
    await appendFile(resolve(root, LEDGER_PATH), `${JSON.stringify(record)}\n`, 'utf8');
    return record;
}
/** Append without letting a ledger failure break the caller; returns the error text. */
export async function safeAppend(root, event) {
    try {
        await appendEvent(root, event);
        return null;
    }
    catch (error) {
        return error instanceof Error ? error.message : String(error);
    }
}
function normalizeEvent(value) {
    if (value === null || typeof value !== 'object' || Array.isArray(value))
        return null;
    const record = value;
    if (typeof record.type !== 'string' || typeof record.ts !== 'string')
        return null;
    const actor = record.actor === 'human' || record.actor === 'ai' || record.actor === 'kernel'
        ? record.actor
        : 'kernel';
    const agent = record.agent !== null && typeof record.agent === 'object' && !Array.isArray(record.agent)
        && typeof record.agent.name === 'string'
        ? record.agent
        : undefined;
    return {
        ts: record.ts,
        type: record.type,
        actor,
        ...(typeof record.project === 'string' ? { project: record.project } : {}),
        ...(typeof record.skill === 'string' ? { skill: record.skill } : {}),
        ...(agent === undefined ? {} : { agent }),
        ...(Array.isArray(record.used) ? { used: record.used.filter((item) => typeof item === 'string') } : {}),
        ...(Array.isArray(record.generated) ? { generated: record.generated.filter((item) => typeof item === 'string') } : {}),
        ...(record.data !== null && typeof record.data === 'object' && !Array.isArray(record.data)
            ? { data: record.data }
            : {}),
    };
}
/** Read the ledger tail, newest last. Malformed lines are counted, never thrown. */
export async function readEvents(root, limit = 60) {
    let text;
    try {
        text = await readFile(resolve(root, LEDGER_PATH), 'utf8');
    }
    catch {
        return { events: [], total: 0, malformed: 0, exists: false };
    }
    return parseEvents(text, limit);
}
export function parseEvents(text, limit) {
    const lines = text.split('\n').filter((line) => line.trim() !== '');
    const events = [];
    let malformed = 0;
    for (const line of lines) {
        let parsed;
        try {
            parsed = JSON.parse(line);
        }
        catch {
            malformed += 1;
            continue;
        }
        const event = normalizeEvent(parsed);
        if (event === null)
            malformed += 1;
        else
            events.push(event);
    }
    const keep = Math.max(0, Math.min(limit, MAX_LEDGER_READ));
    return { events: events.slice(Math.max(0, events.length - keep)), total: events.length, malformed, exists: true };
}
