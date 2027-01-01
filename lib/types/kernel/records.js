/**
 * The three ledgers that make up human authority in the three-stage model.
 *
 * A decision card asked the human to pick one of three futures, then recorded a
 * click. That produced fourteen cards in eight days, six "no"s whose reasons
 * lived in a YAML field nobody read, and one card so unreadable the human
 * answered "我看不懂". The replacement splits the same information by lifetime:
 *
 * - `plan.md` — the one living plan, versioned, rewritten freely, and only
 *   about the current plan.
 * - `rulings/` — what the human said, kept forever, each with a check.
 * - `lessons/` — what a route cost us, distilled to five fields, with the
 *   debris deleted. A refusal is not archived: it is summarised, its reusable
 *   parts are moved into an ordinary note, and its files are removed.
 *
 * None of the three is an approval. Approvals are `/ros-pass` and `/ros-back`.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { dump, load } from 'js-yaml';
import { splitFrontmatter } from './schemas.js';
export const PLAN_PATH = 'plan.md';
export const RULINGS_PATH = 'rulings/rulings.yaml';
export const LESSONS_PATH = 'lessons/lessons.yaml';
/** The ledger this one replaced. Read only so a pre-migration project still parses. */
export const LEGACY_REJECTIONS_PATH = 'rejections/rejections.yaml';
export const COMPARISONS_DIR = 'comparisons';
export const TARGETS_PATH = 'comparisons/_targets.yaml';
export function isActiveRuling(ruling) {
    return ruling.dropped === undefined && !ruling.supersededBy && ruling.source !== 'back';
}
export function permitsSeeds(ledger, permit, experiment, count) {
    if (typeof permit !== 'string' || !permit.trim())
        return false;
    const matches = ledger.rulings.filter(r => r.id.toLowerCase() === permit.trim().toLowerCase());
    const ruling = matches.length === 1 ? matches[0] : undefined;
    if (!ruling || !isActiveRuling(ruling))
        return false;
    const grant = /^允许实验 (\S+) 使用至多 (\d+) 个种子$/.exec(ruling.quote);
    return grant?.[1] === experiment && Number.isSafeInteger(Number(grant[2])) && Number(grant[2]) >= count;
}
function isRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
/**
 * A scalar as text. YAML turns an unquoted `as_of: 2026-12-06` into a Date, and
 * a Date silently became an empty string before: the plan then reported no date
 * even though the file had one. Dates are rendered as their calendar day.
 */
function text(value) {
    if (typeof value === 'string')
        return value.trim();
    if (value instanceof Date && Number.isFinite(value.getTime()))
        return value.toISOString().slice(0, 10);
    if (typeof value === 'number' && Number.isFinite(value))
        return String(value);
    return '';
}
function number(value) {
    return typeof value === 'number' && Number.isFinite(value) ? value : null;
}
async function readText(root, relative) {
    try {
        return await readFile(resolve(root, relative), 'utf8');
    }
    catch {
        return null;
    }
}
/** Version, date and presence of the single living plan. */
export async function readPlanState(root) {
    const raw = await readText(root, PLAN_PATH);
    if (raw === null)
        return { version: null, asOf: null, path: null };
    const front = splitFrontmatter(raw);
    if (!front.present)
        return { version: null, asOf: null, path: PLAN_PATH };
    const version = number(front.data.version);
    const asOf = text(front.data.as_of) === '' ? null : text(front.data.as_of);
    return { version, asOf, path: PLAN_PATH };
}
export function parseRulings(data) {
    if (!isRecord(data) || !Array.isArray(data.rulings))
        return [];
    const out = [];
    for (const raw of data.rulings) {
        if (!isRecord(raw))
            continue;
        const id = text(raw.id);
        if (id === '')
            continue;
        const check = isRecord(raw.check) ? raw.check : {};
        const kind = check.kind === 'audit' || check.kind === 'manual' ? check.kind : 'missing';
        out.push({
            id,
            quote: text(raw.quote),
            ...(text(raw.source) ? { source: text(raw.source) } : {}),
            rule: text(raw.rule),
            checkKind: kind,
            checkRef: text(check.ref),
            scope: text(raw.scope) === '' ? 'global' : text(raw.scope),
            accident: text(raw.accident),
            revives: Array.isArray(raw.revives)
                ? raw.revives.filter((item) => typeof item === 'string' && item.trim() !== '').map((item) => item.trim())
                : [],
            clearsStall: raw.clears_stall === true,
            ...(isRecord(raw.dropped)
                ? { dropped: { at: text(raw.dropped.at), reason: text(raw.dropped.reason) } }
                : {}),
            ...(text(raw.superseded_by) === '' ? {} : { supersededBy: text(raw.superseded_by) }),
        });
    }
    return out;
}
/** Rulings are the human's words; a file that will not parse is loud, not silent. */
export async function readRulings(root) {
    const raw = await readText(root, RULINGS_PATH);
    if (raw === null)
        return { rulings: [], parseErrors: 0, present: false };
    try {
        const parsed = load(raw);
        if (!isRecord(parsed))
            return { rulings: [], parseErrors: 1, present: true };
        return { rulings: parseRulings(parsed), parseErrors: 0, present: true };
    }
    catch {
        return { rulings: [], parseErrors: 1, present: true };
    }
}
function parseSalvage(raw) {
    if (!Array.isArray(raw))
        return [];
    const out = [];
    for (const item of raw) {
        if (!isRecord(item))
            continue;
        const to = text(item.to);
        if (to === '')
            continue;
        out.push({ to, what: text(item.what) });
    }
    return out;
}
function parseLessons(data) {
    if (!isRecord(data) || !Array.isArray(data.lessons))
        return [];
    const out = [];
    for (const raw of data.lessons) {
        if (!isRecord(raw))
            continue;
        const id = text(raw.id);
        if (id === '')
            continue;
        out.push({
            id,
            route: text(raw.route),
            why: text(raw.why),
            cite: text(raw.cite),
            reviveIf: text(raw.revive_if),
            retiredPlan: number(raw.retired_plan),
            avoid: Array.isArray(raw.avoid)
                ? raw.avoid.filter((item) => typeof item === 'string' && item.trim() !== '').map((item) => item.trim())
                : [],
            salvaged: parseSalvage(raw.salvaged),
            ...(text(raw.at) === '' ? {} : { at: text(raw.at) }),
        });
    }
    return out;
}
/**
 * The lesson ledger, or the old rejection ledger read as lessons.
 *
 * A pre-migration project must not crash the kernel, and it must not silently
 * report zero lessons either: the fallback marks itself so the UI can say
 * "旧否决账，跑 /ros-project rebuild 迁移".
 */
export async function readLessons(root) {
    const raw = await readText(root, LESSONS_PATH);
    if (raw !== null) {
        try {
            const parsed = load(raw);
            if (!isRecord(parsed))
                return { lessons: [], parseErrors: 1, present: true, legacy: false };
            return { lessons: parseLessons(parsed), parseErrors: 0, present: true, legacy: false };
        }
        catch {
            return { lessons: [], parseErrors: 1, present: true, legacy: false };
        }
    }
    const legacyRaw = await readText(root, LEGACY_REJECTIONS_PATH);
    if (legacyRaw === null)
        return { lessons: [], parseErrors: 0, present: false, legacy: false };
    try {
        const parsed = load(legacyRaw);
        if (!isRecord(parsed) || !Array.isArray(parsed.rejections)) {
            return { lessons: [], parseErrors: 1, present: true, legacy: true };
        }
        const lessons = [];
        for (const item of parsed.rejections) {
            if (!isRecord(item))
                continue;
            const id = text(item.id);
            if (id === '')
                continue;
            lessons.push({
                id,
                route: text(item.what),
                why: text(item.why),
                cite: text(item.ruling),
                reviveIf: text(item.revive_if),
                retiredPlan: null,
                avoid: [],
                salvaged: [],
                ...(text(item.at) === '' ? {} : { at: text(item.at) }),
            });
        }
        return { lessons, parseErrors: 0, present: true, legacy: true };
    }
    catch {
        return { lessons: [], parseErrors: 1, present: true, legacy: true };
    }
}
function parseComparison(raw) {
    if (!isRecord(raw))
        return null;
    const id = text(raw.id);
    if (id === '')
        return null;
    const common = isRecord(raw.common) ? raw.common : {};
    const better = isRecord(raw.better) ? raw.better : {};
    return {
        id,
        at: text(raw.at),
        supports: text(raw.supports),
        basedOnPlan: number(raw.based_on_plan),
        job: text(raw.job),
        commonCite: text(common.cite),
        commonQuote: text(common.quote),
        betterCite: text(better.cite),
        betterQuote: text(better.quote),
        ours: text(raw.ours),
        diff: text(raw.diff),
        check: text(raw.check),
        verdict: text(raw.verdict),
    };
}
/** Every comparison card plus the fixed set of papers they may cite. */
export async function readComparisons(root) {
    const cards = [];
    let parseErrors = 0;
    const dir = resolve(root, COMPARISONS_DIR);
    let names = [];
    try {
        const { readdir } = await import('node:fs/promises');
        names = (await readdir(dir)).filter((name) => name.endsWith('.yaml') && !name.startsWith('_')).sort();
    }
    catch {
        names = [];
    }
    for (const name of names) {
        const raw = await readText(root, `${COMPARISONS_DIR}/${name}`);
        if (raw === null)
            continue;
        try {
            const card = parseComparison(load(raw));
            if (card === null)
                parseErrors += 1;
            else
                cards.push(card);
        }
        catch {
            parseErrors += 1;
        }
    }
    let targets = [];
    const rawTargets = await readText(root, TARGETS_PATH);
    if (rawTargets !== null) {
        try {
            const parsed = load(rawTargets);
            if (isRecord(parsed) && Array.isArray(parsed.works)) {
                targets = parsed.works.map((item) => text(item)).filter((item) => item !== '');
            }
        }
        catch {
            parseErrors += 1;
        }
    }
    return { cards, targets, parseErrors };
}
/** Copy-paste skeletons so an empty ledger is a shape, not a blank page. */
export const RULINGS_TEMPLATE = `version: 1
project: {{project}}
as_of: {{date}}
# 每条裁决：用户原话、一句可执行的规则、检查方式。只增不删；被取代的写 superseded_by。
rulings: []
`;
export const LESSONS_TEMPLATE = `version: 1
project: {{project}}
# 每条教训 = 一条被放弃的路线，只留五行：route / why / cite / revive_if / salvaged。
# 产物本身用 research_retire 删掉；还有用的碎片落进 other/ 的普通文档，路径写进 salvaged。
# 不是垃圾场：超过 25 条要合并同类，被更晚的教训覆盖的直接删。
lessons: []
`;
function nextId(ids, prefix, width) {
    let max = 0;
    const re = new RegExp(`^${prefix}-(\\d{1,6})$`, 'i');
    for (const id of ids) {
        const hit = re.exec(id);
        if (hit === null)
            continue;
        max = Math.max(max, Number(hit[1]));
    }
    return `${prefix}-${String(max + 1).padStart(width, '0')}`;
}
async function readMapping(root, relative) {
    const raw = await readText(root, relative);
    if (raw === null)
        return null;
    try {
        const parsed = load(raw);
        return isRecord(parsed) ? { ...parsed } : null;
    }
    catch {
        return null;
    }
}
async function writeMapping(root, relative, data) {
    await writeFile(resolve(root, relative), dump(data, { lineWidth: 120 }), 'utf8');
}
/**
 * Append one ruling to the human authority ledger.
 *
 * `/ros-back` uses this: the reason a route was dropped is the human's words,
 * and the one thing the framework must not do with them is paraphrase them.
 * Returns the ruling so the caller can cite it in the ledger event.
 */
export async function appendRuling(root, project, entry) {
    const doc = await readMapping(root, RULINGS_PATH) ?? {
        version: 1,
        project,
        as_of: new Date().toISOString().slice(0, 10),
        rulings: [],
    };
    const existing = Array.isArray(doc.rulings) ? doc.rulings.filter(isRecord) : [];
    const ids = existing.map((item) => text(item.id)).filter((id) => id !== '');
    const id = nextId(ids, 'r', 3);
    const at = new Date().toISOString().slice(0, 10);
    const record = {
        id,
        quote: entry.quote,
        rule: entry.rule,
        check: { kind: entry.checkKind, ref: entry.checkRef },
        scope: entry.scope ?? 'global',
        at,
        ...(entry.source === undefined ? {} : { source: entry.source }),
    };
    await writeMapping(root, RULINGS_PATH, { ...doc, rulings: [...existing, record] });
    return {
        id,
        quote: entry.quote,
        rule: entry.rule,
        checkKind: entry.checkKind,
        checkRef: entry.checkRef,
        scope: entry.scope ?? 'global',
        accident: entry.accident ?? '',
        revives: [],
        clearsStall: false,
    };
}
/**
 * Append one distilled lesson. Only `research_retire` calls this, and only
 * after the caller has passed the same checks the audit runs, so the ledger
 * never contains an entry the gate would immediately reject.
 */
export async function appendLesson(root, project, entry) {
    const existingDoc = await readMapping(root, LESSONS_PATH);
    const existing = existingDoc !== null && Array.isArray(existingDoc.lessons)
        ? existingDoc.lessons.filter(isRecord)
        : [];
    // A pre-migration project still has the old ledger. Both are carried into the
    // new file in one write: renaming would keep the ids and drop the entries, and
    // the entries are the whole point of the ledger.
    const legacyDoc = existingDoc === null ? await readMapping(root, LEGACY_REJECTIONS_PATH) : null;
    const legacy = legacyDoc !== null && Array.isArray(legacyDoc.rejections)
        ? legacyDoc.rejections.filter(isRecord).map((item) => ({
            id: text(item.id),
            route: text(item.what),
            why: text(item.why),
            cite: text(item.ruling),
            revive_if: text(item.revive_if),
            avoid: [],
            salvaged: [],
            ...(text(item.at) === '' ? {} : { at: text(item.at) }),
        }))
        : [];
    const doc = existingDoc ?? { version: 1, project };
    const ids = [...existing, ...legacy].map((item) => text(item.id)).filter((id) => id !== '');
    const id = nextId(ids, 'les', 4);
    const at = new Date().toISOString().slice(0, 10);
    const record = {
        id,
        route: entry.route,
        why: entry.why,
        cite: entry.cite,
        revive_if: entry.reviveIf,
        ...(entry.retiredPlan === null ? {} : { retired_plan: entry.retiredPlan }),
        avoid: entry.avoid,
        salvaged: entry.salvaged.map((item) => ({ to: item.to, what: item.what })),
        at,
    };
    await writeMapping(root, LESSONS_PATH, { ...doc, lessons: [...legacy, ...existing, record] });
    return {
        id,
        route: entry.route,
        why: entry.why,
        cite: entry.cite,
        reviveIf: entry.reviveIf,
        retiredPlan: entry.retiredPlan,
        avoid: entry.avoid,
        salvaged: entry.salvaged,
        at,
    };
}
