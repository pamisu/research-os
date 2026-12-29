/**
 * Workbench state: the read-only projection handed to the UI and the tools.
 *
 * V3 delegates all judgement to the kernel (`kernel/stage.ts`): this module only
 * assembles artifacts, gates, the three ledgers, experiments, and the ledger
 * tail. It never writes.
 *
 * The three ledgers replaced decision cards: `plan.md` is the one living plan,
 * `rulings/` is what the human said, `lessons/` is what a dead route cost. A
 * killed route is distilled and its files deleted, never archived: `lessons/`
 * holds five fields per route, not its debris. None of the three is an
 * approval — approvals are `/ros-pass` and `/ros-back`, which no projection
 * here can perform.
 */
import { readFile, readdir, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { load } from 'js-yaml';
import { normalizeProjectRoot } from './registry.js';
import { readOther, structureReport } from './adoption.js';
import { STAGES, STAGE_LABELS, checkStage, expandPattern, isStage, listExperiments, nextAction, readStage, stageIntegrity, } from './kernel/stage.js';
import { auditProject, collectLiterature } from './kernel/audit.js';
import { verifyRun } from './kernel/run.js';
import { readEvents } from './kernel/ledger.js';
import { readDigest } from './kernel/digest.js';
import { isActiveRuling, readComparisons, readLessons, readPlanState, readRulings } from './kernel/records.js';
import { splitFrontmatter, validateFile, validateText } from './kernel/schemas.js';
export { STAGES, STAGE_LABELS, isStage, expandPattern };
/** Contract files shown in the workbench (gate patterns are a subset). */
export const ARTIFACTS = [
    'plan.md',
    'claims/claims.yaml',
    'literature/survey.md',
    'literature/novelty.md',
    'literature/search-log.yaml',
    'comparisons/*.yaml',
    'rulings/rulings.yaml',
    'lessons/lessons.yaml',
    'experiments/*/prereg.yaml',
    'experiments/*/results.json',
    'experiments/*/verdict.md',
    'experiments/*/config.yaml',
    'experiments/*/run.py',
    'evidence/frozen.yaml',
    'paper/main.tex',
    'paper/main.pdf',
    'paper/claims-map.yaml',
    'paper/references.bib',
    'reviews/*/comments.md',
    'reviews/*/review.md',
    'reviews/*/responses.yaml',
    'ledger/events.jsonl',
];
async function exists(path) {
    try {
        return (await stat(path)).isFile();
    }
    catch {
        return false;
    }
}
async function readYaml(path) {
    try {
        const value = load(await readFile(path, 'utf8'));
        return value !== null && typeof value === 'object' && !Array.isArray(value)
            ? value : null;
    }
    catch {
        return null;
    }
}
/** Read one stage gate (human-approved lifecycle is the caller's). */
export async function checkGate(dir, stage, options) {
    return checkStage(dir, stage, options);
}
async function readAdoptionSummary(workspacePath, projectId, other, lifecycle) {
    try {
        const text = await readFile(resolve(workspacePath, '.research-os', 'adoption', projectId, 'check.json'), 'utf8');
        const value = JSON.parse(text);
        return {
            pass: value.pass === true,
            unmapped: typeof value.unmapped === 'number' ? value.unmapped : null,
            pending: other.counts.pending,
            invalid: other.counts.invalid,
            errors: Array.isArray(value.errors) ? value.errors.filter((item) => typeof item === 'string') : [],
        };
    }
    catch {
        return {
            pass: lifecycle === 'active' ? true : null,
            unmapped: null,
            pending: other.counts.pending,
            invalid: other.counts.invalid,
            errors: [],
        };
    }
}
async function collectFigureFiles(root) {
    const found = [];
    const add = async (relative, pattern) => {
        const info = await stat(join(root, relative)).catch(() => null);
        if (info === null || !info.isFile())
            return;
        found.push({ path: relative, pattern, size: info.size, mtime: Math.round(info.mtimeMs) });
    };
    try {
        for (const entry of await readdir(join(root, 'paper', 'figures'), { withFileTypes: true })) {
            if (entry.isFile())
                await add(`paper/figures/${entry.name}`, 'paper/figures/*');
        }
    }
    catch {
        // no paper figures
    }
    return found;
}
async function experimentSummaries(root) {
    const ids = await listExperiments(root);
    const summaries = [];
    for (const id of ids) {
        const preregPath = `experiments/${id}/prereg.yaml`;
        const prereg = await validateFile(root, preregPath, 'prereg/v1');
        const results = await exists(join(root, `experiments/${id}/results.json`));
        let metrics = {};
        let perFold = [];
        let foldSplit = '';
        let denominators = {};
        let command;
        let wallSeconds;
        let seed;
        let cost;
        if (results) {
            try {
                const parsed = JSON.parse(await readFile(join(root, `experiments/${id}/results.json`), 'utf8'));
                if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) {
                    const record = parsed;
                    if (record.metrics !== null && typeof record.metrics === 'object' && !Array.isArray(record.metrics)) {
                        for (const [key, value] of Object.entries(record.metrics)) {
                            if (typeof value === 'number' && Number.isFinite(value))
                                metrics[key] = value;
                        }
                    }
                    if (typeof record.seed === 'number' || typeof record.seed === 'string')
                        seed = record.seed;
                    if (Array.isArray(record.per_fold)) {
                        perFold = record.per_fold.filter((value) => typeof value === 'number' && Number.isFinite(value));
                        foldSplit = typeof record.fold_split === 'string' ? record.fold_split.trim() : '';
                    }
                    if (record.denominators !== null && typeof record.denominators === 'object' && !Array.isArray(record.denominators)) {
                        for (const [key, value] of Object.entries(record.denominators)) {
                            if (typeof value === 'number' && Number.isFinite(value))
                                denominators[key] = value;
                        }
                    }
                    if (typeof record.command === 'string')
                        command = record.command;
                    if (record.cost !== null && typeof record.cost === 'object' && !Array.isArray(record.cost)) {
                        cost = {};
                        for (const [key, value] of Object.entries(record.cost)) {
                            if (typeof value === 'number' && Number.isFinite(value))
                                cost[key] = value;
                        }
                        if (typeof cost.wall_seconds === 'number')
                            wallSeconds = cost.wall_seconds;
                    }
                }
            }
            catch {
                // results.json is present but malformed; the gate schema reports it.
            }
        }
        let verdict;
        try {
            const text = await readFile(join(root, `experiments/${id}/verdict.md`), 'utf8');
            const front = splitFrontmatter(text);
            if (typeof front.data.verdict === 'string') {
                verdict = {
                    verdict: front.data.verdict,
                    attribution: Array.isArray(front.data.attribution)
                        ? front.data.attribution.filter((item) => typeof item === 'string')
                        : [],
                    next: typeof front.data.next === 'string' ? front.data.next : '',
                };
            }
        }
        catch {
            // no verdict yet
        }
        const run = await verifyRun(root, id);
        summaries.push({
            id,
            prereg: prereg !== undefined,
            ...(typeof prereg?.data?.status === 'string' ? { preregStatus: prereg.data.status } : {}),
            results,
            ...(verdict === undefined ? {} : { verdict }),
            negative: verdict === undefined ? false : verdict.verdict !== 'support',
            metrics,
            perFold,
            foldSplit,
            denominators,
            ...(command === undefined ? {} : { command }),
            ...(wallSeconds === undefined ? {} : { wallSeconds }),
            ...(seed === undefined ? {} : { seed }),
            ...(cost === undefined ? {} : { cost }),
            run: { present: run.present, verified: run.verified, checked: run.checked, errors: run.errors },
        });
    }
    return summaries;
}
/** Assemble the whole project state for the workbench. */
export async function collectState(workspacePath, entry) {
    let dir;
    try {
        dir = (await normalizeProjectRoot(workspacePath, entry.root)).absolute;
    }
    catch {
        dir = resolve(workspacePath, '.research-os', '__invalid_project_root__');
    }
    const project = await readYaml(join(dir, 'project.yaml'));
    const stage = await readStage(dir);
    const structure = await structureReport(dir);
    const other = await readOther(dir);
    const timeline = await readEvents(dir, 40);
    // 三本账一次读齐：门禁、audit 与工作台共用同一份投影，避免三处各读一遍文件后的
    // "同一份账本三种说法"。
    const planState = await readPlanState(dir);
    const rulings = await readRulings(dir);
    const lessons = await readLessons(dir);
    const comparisons = await readComparisons(dir);
    const expanded = new Map();
    for (const pattern of ARTIFACTS)
        expanded.set(pattern, await expandPattern(dir, pattern));
    const artifacts = ARTIFACTS.map((pattern) => ({
        path: pattern,
        exists: (expanded.get(pattern)?.length ?? 0) > 0,
    }));
    const files = [];
    const seen = new Set();
    for (const pattern of ARTIFACTS) {
        for (const path of expanded.get(pattern) ?? []) {
            if (seen.has(path))
                continue;
            seen.add(path);
            const info = await stat(join(dir, path)).catch(() => null);
            files.push({
                path,
                pattern,
                ...(info === null ? {} : { size: info.size, mtime: Math.round(info.mtimeMs) }),
            });
        }
    }
    for (const figure of await collectFigureFiles(dir)) {
        if (seen.has(figure.path))
            continue;
        seen.add(figure.path);
        files.push(figure);
    }
    // The three gate checks are independent; run them together and reuse the
    // already-read stage instead of re-reading project.yaml three times.
    // No `applyWaivers` any more: a waiver was how a decision used to bypass an
    // audit rule. The replacement is a ruling with a check — if a rule should not
    // apply, it is removed or narrowed at the source, not waived per project.
    const audit = await auditProject(dir, {
        stage,
        plan: planState,
        rulings,
        lessons,
        comparisons,
        ledgerMalformed: timeline.malformed,
    });
    const expandCache = new Map();
    const validateCache = new Map();
    const stageReports = await Promise.all(STAGES.map((candidate) => checkStage(dir, candidate, {
        structure,
        lifecycle: entry.lifecycle,
        currentStage: stage,
        expandCache,
        validateCache,
        ...(candidate === stage ? { audit } : {}),
        ledgerMalformed: timeline.malformed,
    })));
    const gate = stageReports.find((report) => report.stage === stage) ?? stageReports[0];
    const claimsYaml = await readYaml(join(dir, 'claims', 'claims.yaml'));
    let claimsErrors = [];
    const claimsText = await readFile(join(dir, 'claims', 'claims.yaml'), 'utf8').catch(() => null);
    if (claimsText !== null)
        claimsErrors = validateText('claims/v1', claimsText).errors;
    const experiments = await experimentSummaries(dir);
    // The digest is a projection of files the gate already reads; it never adds
    // a new requirement, it only makes the content visible in the workbench.
    const digest = await readDigest(dir, { experiments });
    // 方案版本与失效：待重签与否以当前门禁为准，不在这里重新实现一遍比较逻辑。
    const stalePlan = gate.stale.length > 0;
    const plan = { version: planState.version, asOf: planState.asOf, stale: stalePlan };
    const activeRulings = rulings.rulings.filter(isActiveRuling);
    const rulingsSummary = {
        count: activeRulings.length,
        items: activeRulings.slice(0, 5).map((item) => ({ id: item.id, rule: item.quote, accident: item.accident })),
    };
    const lessonsSummary = {
        count: lessons.lessons.length,
        // YAML 字段叫 revive_if，投影用 camelCase，两侧同名同形（client/types.ts）。
        items: lessons.lessons.slice(0, 5).map((item) => ({
            id: item.id,
            route: item.route,
            why: item.why,
            reviveIf: item.reviveIf,
            salvaged: item.salvaged.map((slot) => slot.to),
        })),
        legacy: lessons.legacy,
    };
    const comparisonSummary = comparisons.cards.map((card) => ({
        id: card.id,
        at: card.at,
        verdict: card.verdict,
        // 没写 based_on_plan 的卡不算待重签：沉默是缺声明，由 audit 报告，不在这里判死。
        stale: card.basedOnPlan !== null && planState.version !== null && card.basedOnPlan < planState.version,
    }));
    return {
        project,
        root: entry.root,
        title: entry.title ?? (typeof project?.title === 'string' ? project.title : entry.id),
        lifecycle: entry.lifecycle,
        structure,
        other,
        adoption: await readAdoptionSummary(workspacePath, entry.id, other, entry.lifecycle),
        stages: STAGES,
        stage,
        gate,
        stageReports,
        artifacts,
        files,
        routes: await readYaml(join(dir, 'routes.yaml')),
        claims: claimsYaml,
        claimsErrors,
        plan,
        rulings: rulingsSummary,
        lessons: lessonsSummary,
        comparisons: comparisonSummary,
        experiments,
        next: nextAction(stage, gate),
        timeline,
        integrity: await stageIntegrity(dir, timeline),
        audit,
        literature: await collectLiterature(dir),
        digest,
    };
}
