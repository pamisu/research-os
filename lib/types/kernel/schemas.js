/**
 * Minimal artifact schema validation for the V3 file contract.
 *
 * Deliberately shallow: the kernel checks that a contract file exists, parses,
 * and carries the fields later stages and the UI rely on. It never judges
 * scientific quality. A schema failure blocks `research_advance`, which is the
 * only hard consequence.
 */
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { dump, load } from 'js-yaml';
export const CLAIM_STATUS = ['pending', 'supported', 'refuted', 'invalidated', 'contested'];
export const FRAMINGS = ['within', 'reframe'];
export const NEXT_CHANGES = ['config', 'implementation', 'scoring', 'method', 'stop', 'minimal_reproduction'];
export const DATA_STRATEGIES = ['public_first', 'independent_oracle', 'self_built'];
export const VERDICTS = ['support', 'refute', 'uncertain'];
export const ATTRIBUTIONS = ['config', 'implementation', 'scoring', 'method'];
export const REVIEW_VERDICTS = ['PASS', 'WARN', 'FAIL'];
export const NOVELTY_TYPES = ['A', 'B', 'C'];
export const PREREG_STATUS = ['draft', 'approved'];
export const RESPONSE_STATUS = ['addressed', 'disputed', 'partial', 'pending'];
export const REVIEWER_ROLES = ['novelty', 'rigor', 'clarity', 'reproducibility'];
/** How much of a paper was actually read; a veto needs `full`. */
export const READ_DEPTHS = ['full', 'abstract', 'title'];
function isRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
/** Split a Markdown file into YAML frontmatter and body. */
export function splitFrontmatter(text) {
    const normalized = text.replace(/^\uFEFF/, '');
    if (!normalized.startsWith('---\n') && !normalized.startsWith('---\r\n')) {
        return { data: {}, body: normalized, errors: [], present: false };
    }
    const lines = normalized.split('\n');
    let end = -1;
    for (let index = 1; index < lines.length; index += 1) {
        const line = lines[index] ?? '';
        if (line.trim() === '---') {
            end = index;
            break;
        }
    }
    if (end < 0) {
        return { data: {}, body: normalized, errors: ['frontmatter 未闭合：缺少结尾 ---'], present: true };
    }
    const yaml = lines.slice(1, end).join('\n');
    const body = lines.slice(end + 1).join('\n');
    let data;
    try {
        data = yaml.trim() === '' ? {} : load(yaml);
    }
    catch (error) {
        return { data: {}, body, errors: [`frontmatter 不是合法 YAML：${error instanceof Error ? error.message : String(error)}`], present: true };
    }
    if (!isRecord(data)) {
        return { data: {}, body, errors: ['frontmatter 必须是映射'], present: true };
    }
    return { data, body, errors: [], present: true };
}
function need(check, key, prefix = '') {
    const value = check.data[key];
    if (value === undefined || value === null || value === '') {
        check.errors.push(`${prefix}${key} 缺失`);
        return undefined;
    }
    return value;
}
function needString(check, key, prefix = '', minLength = 1) {
    const value = need(check, key, prefix);
    if (value === undefined)
        return undefined;
    if (typeof value !== 'string' || value.trim().length < minLength) {
        check.errors.push(`${prefix}${key} 必须是非空字符串`);
        return undefined;
    }
    return value;
}
function needEnum(check, key, allowed, prefix = '') {
    const value = need(check, key, prefix);
    if (value === undefined)
        return undefined;
    if (typeof value !== 'string' || !allowed.includes(value)) {
        check.errors.push(`${prefix}${key} 必须是 ${allowed.join('|')} 之一`);
        return undefined;
    }
    return value;
}
function needArray(check, key, prefix = '', minItems = 1) {
    const value = need(check, key, prefix);
    if (value === undefined)
        return undefined;
    if (!Array.isArray(value) || value.length < minItems) {
        check.errors.push(`${prefix}${key} 必须是至少 ${String(minItems)} 项的数组`);
        return undefined;
    }
    return value;
}
function needRecord(check, key, prefix = '') {
    const value = need(check, key, prefix);
    if (value === undefined)
        return undefined;
    if (!isRecord(value)) {
        check.errors.push(`${prefix}${key} 必须是映射`);
        return undefined;
    }
    return value;
}
function nonEmptyString(value) {
    return typeof value === 'string' && value.trim() !== '';
}
function validateClaims(data) {
    const check = { errors: [], data };
    const claims = needArray(check, 'claims');
    if (claims !== undefined) {
        const seen = new Set();
        // Two claims that say the same sentence are one claim written twice: the
        // second one adds no risk and hides which part is actually unverified.
        const texts = new Map();
        for (const [index, raw] of claims.entries()) {
            const prefix = `claims[${String(index)}].`;
            if (!isRecord(raw)) {
                check.errors.push(`${prefix}必须是映射`);
                continue;
            }
            const inner = { errors: check.errors, data: raw };
            const id = needString(inner, 'id', prefix);
            const text = needString(inner, 'text', prefix);
            const status = needEnum(inner, 'status', CLAIM_STATUS, prefix);
            needString(inner, 'scope', prefix);
            needString(inner, 'kill_condition', prefix);
            if (id !== undefined) {
                if (seen.has(id))
                    check.errors.push(`${prefix}id 重复：${id}`);
                seen.add(id);
            }
            if (typeof text === 'string') {
                const normalized = text.replace(/[\s，。、；：！？（）()「」“”"'’·,.;:!?—_-]/g, '').toLowerCase();
                if (normalized !== '') {
                    const previous = texts.get(normalized);
                    if (previous === undefined)
                        texts.set(normalized, id ?? prefix.slice(0, -1));
                    else
                        check.errors.push(`${prefix}text 与 ${previous} 完全重复：两条主张不能共用一句话，删掉一条或写出不同的可检验内容`);
                }
            }
            const evidence = raw.evidence;
            if (!Array.isArray(evidence)) {
                check.errors.push(`${prefix}evidence 必须是数组（可为空）`);
            }
            else {
                if (status !== undefined && status !== 'pending' && evidence.length === 0) {
                    check.errors.push(`${prefix}status=${status} 时必须有至少一条 evidence`);
                }
                for (const [evIndex, item] of evidence.entries()) {
                    if (!isRecord(item)) {
                        check.errors.push(`${prefix}evidence[${String(evIndex)}] 必须是映射`);
                        continue;
                    }
                    if (item.kind !== 'experiment' && item.kind !== 'paper' && item.kind !== 'analysis') {
                        check.errors.push(`${prefix}evidence[${String(evIndex)}].kind 必须是 experiment|paper|analysis`);
                    }
                    if (!nonEmptyString(item.ref))
                        check.errors.push(`${prefix}evidence[${String(evIndex)}].ref 缺失`);
                    // An optional fingerprint: with it, the support is pinned to a version
                    // of the file; without it, editing the file silently keeps the claim.
                    if (item.sha256 !== undefined && (typeof item.sha256 !== 'string' || !/^[0-9a-f]{64}$/i.test(item.sha256))) {
                        check.errors.push(`${prefix}evidence[${String(evIndex)}].sha256 必须是 64 位十六进制`);
                    }
                    if (item.artifact !== undefined && !nonEmptyString(item.artifact)) {
                        check.errors.push(`${prefix}evidence[${String(evIndex)}].artifact 必须是项目内路径`);
                    }
                }
            }
        }
    }
    return check.errors;
}
function validateRouteCard(data) {
    const check = { errors: [], data };
    for (const key of [
        'problem', 'claim', 'baseline', 'data', 'metric',
        'support_threshold', 'failure_threshold', 'budget', 'stop_condition',
        'delta', 'falsifier',
    ]) {
        needString(check, key);
    }
    needEnum(check, 'framing', FRAMINGS);
    needString(check, 'framing_note');
    const timebox = needRecord(check, 'timebox');
    if (timebox !== undefined) {
        const inner = { errors: check.errors, data: timebox };
        const weeks = timebox.weeks;
        if (typeof weeks !== 'number' || !Number.isFinite(weeks) || weeks <= 0) {
            check.errors.push('timebox.weeks 必须是正数');
        }
        needString(inner, 'mid_gate', 'timebox.');
    }
    const transfer = data.transfer;
    if (transfer !== undefined) {
        if (!isRecord(transfer))
            check.errors.push('transfer 必须是映射');
        else {
            const inner = { errors: check.errors, data: transfer };
            for (const key of [
                'source_field', 'source_mechanism', 'target_bottleneck', 'mapping',
                'failure_conditions', 'in_domain_neighbor', 'cheapest_test',
            ]) {
                needString(inner, key, 'transfer.');
            }
        }
    }
    const redteam = data.redteam;
    if (redteam !== undefined) {
        if (!isRecord(redteam))
            check.errors.push('redteam 必须是映射');
        else {
            const inner = { errors: check.errors, data: redteam };
            for (const key of ['strongest_objection', 'strongest_version', 'cheapest_test']) {
                needString(inner, key, 'redteam.');
            }
        }
    }
    if (data.user_assumptions !== undefined) {
        if (!Array.isArray(data.user_assumptions))
            check.errors.push('user_assumptions 必须是数组');
        else {
            for (const [index, item] of data.user_assumptions.entries()) {
                if (!nonEmptyString(item))
                    check.errors.push(`user_assumptions[${String(index)}] 必须是非空字符串`);
            }
        }
    }
    return check.errors;
}
function validatePrereg(data) {
    const check = { errors: [], data };
    needString(check, 'id');
    needString(check, 'question');
    needString(check, 'hypothesis');
    needArray(check, 'predictions');
    // 每个区分实验写清它分开的是哪两条解释：只写「做了对照」的记录，回答不了
    // 「它排除了哪种解释」，而后者才是实验存在的理由。
    const distinguish = needArray(check, 'distinguish', '', 1);
    if (distinguish !== undefined) {
        for (const [index, item] of distinguish.entries()) {
            const prefix = `distinguish[${String(index)}].`;
            if (!isRecord(item)) {
                check.errors.push(`${prefix}必须是 {pair: [解释 id, 解释 id], how: 一句怎么做}`);
                continue;
            }
            const pair = item.pair;
            if (!Array.isArray(pair) || pair.length !== 2 || pair.some((one) => !nonEmptyString(one)) || pair[0] === pair[1]) {
                check.errors.push(`${prefix}pair 必须是两个不同的解释 id`);
            }
            if (!nonEmptyString(item.how) || String(item.how).trim().length < 8) {
                check.errors.push(`${prefix}how 缺失或太短：写清这个实验怎么把两条解释分开`);
            }
        }
    }
    needRecord(check, 'data');
    needRecord(check, 'split');
    if (data.experiment_type !== undefined) {
        needEnum(check, 'experiment_type', ['collection', 'feasibility', 'diagnostic', 'comparison', 'ablation', 'confirmation']);
    }
    if (data.experiment_type !== 'collection' && data.experiment_type !== 'feasibility')
        needArray(check, 'baselines');
    needArray(check, 'methods');
    needArray(check, 'metrics');
    needString(check, 'support_threshold');
    needString(check, 'failure_threshold');
    needString(check, 'budget');
    needString(check, 'stop_condition');
    needEnum(check, 'status', PREREG_STATUS);
    // Seeds are a budget, not a style choice: one by default, and more only when
    // the human approved a prereg that says so.
    if (data.seeds !== undefined) {
        if (typeof data.seeds !== 'number' || !Number.isInteger(data.seeds) || data.seeds < 1) {
            check.errors.push('seeds 必须是 ≥1 的整数（种子个数）');
        }
    }
    return check.errors;
}
function validateResults(data) {
    const check = { errors: [], data };
    needString(check, 'experiment');
    const seed = data.seeds === undefined ? need(check, 'seed') : data.seed;
    if (data.seeds !== undefined && (!Array.isArray(data.seeds) || !data.seeds.length ||
        data.seeds.some(v => !Number.isSafeInteger(v) && !nonEmptyString(v)))) {
        check.errors.push('seeds 必须是非空种子列表');
    }
    if (seed !== undefined && typeof seed !== 'number' && typeof seed !== 'string') {
        check.errors.push('seed 必须是数字或字符串');
    }
    const metrics = needRecord(check, 'metrics');
    if (metrics !== undefined && Object.keys(metrics).length === 0)
        check.errors.push('metrics 不能为空');
    const perFold = data.per_fold;
    if (perFold !== undefined && !Array.isArray(perFold))
        check.errors.push('per_fold 必须是数组');
    if (Array.isArray(perFold)) {
        if (perFold.length < 2) {
            check.errors.push('per_fold 少于 2 个值：一个点画不出离散度；只有一份数据就把结果写进 metrics');
        }
        for (const [index, value] of perFold.entries()) {
            if (typeof value !== 'number' || !Number.isFinite(value)) {
                check.errors.push(`per_fold[${String(index)}] 必须是有限数字`);
            }
        }
        // A dot strip without a label is decoration: "三折" of what? The split is
        // the part a reader cannot recover from the numbers, so it is required
        // exactly when the numbers exist.
        const split = typeof data.fold_split === 'string' ? data.fold_split.trim() : '';
        if (split.length < 4) {
            check.errors.push('有 per_fold 时必须写 fold_split：一句话说清一折是什么（例如"5 折交叉验证"、"三个任务族各一份"）');
        }
    }
    if (data.versions !== undefined && !isRecord(data.versions))
        check.errors.push('versions 必须是映射');
    if (data.cost !== undefined && !isRecord(data.cost))
        check.errors.push('cost 必须是映射');
    if (data.negative !== undefined && typeof data.negative !== 'boolean')
        check.errors.push('negative 必须是布尔值');
    if (data.run !== undefined && typeof data.run !== 'string')
        check.errors.push('run 必须是字符串');
    if (data.denominators !== undefined) {
        if (!isRecord(data.denominators))
            check.errors.push('denominators 必须是映射');
        else {
            for (const [key, value] of Object.entries(data.denominators)) {
                if (typeof value !== 'number' && typeof value !== 'string') {
                    check.errors.push(`denominators.${key} 必须是数字或字符串`);
                }
            }
        }
    }
    return check.errors;
}
function validateVerdict(data) {
    const check = { errors: [], data };
    needString(check, 'experiment');
    const verdict = needEnum(check, 'verdict', VERDICTS);
    const attribution = needArray(check, 'attribution');
    if (attribution !== undefined) {
        for (const item of attribution) {
            if (typeof item !== 'string' || !ATTRIBUTIONS.includes(item)) {
                check.errors.push(`attribution 的每一项必须是 ${ATTRIBUTIONS.join('|')} 之一`);
                break;
            }
        }
    }
    // A conclusion that cannot point at the file it came from is an opinion.
    const attributionEvidence = needArray(check, 'attribution_evidence');
    if (attributionEvidence !== undefined) {
        for (const [index, item] of attributionEvidence.entries()) {
            if (!nonEmptyString(item))
                check.errors.push(`attribution_evidence[${String(index)}] 必须是非空路径`);
        }
    }
    needEnum(check, 'next_change', NEXT_CHANGES);
    needString(check, 'next_detail');
    if (verdict === 'uncertain')
        needString(check, 'diagnosis');
    // "It worked" is not a conclusion: a support verdict has to name the mechanism
    // that produced it, or the next round has nothing to build on.
    if (verdict === 'support')
        needString(check, 'mechanism');
    if (data.next !== undefined && typeof data.next !== 'string')
        check.errors.push('next 必须是字符串');
    if (data.negative !== undefined && typeof data.negative !== 'boolean')
        check.errors.push('negative 必须是布尔值');
    const positiveRaw = data.positive_signal;
    if (positiveRaw !== undefined) {
        const positive = needRecord(check, 'positive_signal');
        if (positive !== undefined) {
            if (typeof positive.present !== 'boolean')
                check.errors.push('positive_signal.present 必须是布尔值');
            if (positive.present === true) {
                const inner = { errors: check.errors, data: positive };
                needString(inner, 'description', 'positive_signal.');
                needString(inner, 'minimal_repro', 'positive_signal.');
                needString(inner, 'cost', 'positive_signal.');
            }
        }
    }
    return check.errors;
}
function validateSurvey(data) {
    const check = { errors: [], data };
    needString(check, 'problem');
    const baselines = needArray(check, 'baselines', '', 2);
    if (baselines !== undefined) {
        for (const [index, item] of baselines.entries()) {
            if (!nonEmptyString(item))
                check.errors.push(`baselines[${String(index)}] 必须是非空字符串`);
        }
    }
    for (const key of ['metrics', 'unexplained']) {
        const values = needArray(check, key);
        if (values !== undefined) {
            for (const [index, item] of values.entries()) {
                if (!nonEmptyString(item))
                    check.errors.push(`${key}[${String(index)}] 必须是非空字符串`);
            }
        }
    }
    if (data.data_strategy !== undefined) {
        if (typeof data.data_strategy !== 'string' || !DATA_STRATEGIES.includes(data.data_strategy)) {
            check.errors.push(`data_strategy 必须是 ${DATA_STRATEGIES.join('|')} 之一`);
        }
    }
    if (data.semantic_separation !== undefined && typeof data.semantic_separation !== 'string') {
        check.errors.push('semantic_separation 必须是字符串');
    }
    if (data.transfer_candidates !== undefined) {
        if (!Array.isArray(data.transfer_candidates))
            check.errors.push('transfer_candidates 必须是数组');
        else {
            for (const [index, item] of data.transfer_candidates.entries()) {
                if (!nonEmptyString(item))
                    check.errors.push(`transfer_candidates[${String(index)}] 必须是非空字符串`);
            }
        }
    }
    return check.errors;
}
function validateNovelty(data) {
    const check = { errors: [], data };
    const neighbors = needArray(check, 'neighbors');
    if (neighbors !== undefined) {
        for (const [index, raw] of neighbors.entries()) {
            const prefix = `neighbors[${String(index)}].`;
            if (!isRecord(raw)) {
                check.errors.push(`${prefix}必须是映射`);
                continue;
            }
            const inner = { errors: check.errors, data: raw };
            if (!nonEmptyString(raw.ref))
                check.errors.push(`${prefix}ref 缺失`);
            const type = needEnum(inner, 'type', NOVELTY_TYPES, prefix);
            if (type === 'A') {
                needString(inner, 'blocking_evidence', prefix);
                needString(inner, 'why_fully_solved', prefix);
                // A veto is the one decision that can kill a route, so it must separate
                // what the paper claims from what its experiments actually cover.
                needString(inner, 'claim_scope_check', prefix);
            }
            else if (type !== undefined) {
                needString(inner, 'delta', prefix);
                needString(inner, 'falsifier', prefix);
            }
        }
    }
    return check.errors;
}
function validateClaimsMap(data) {
    const check = { errors: [], data };
    const claims = needArray(check, 'claims');
    if (claims !== undefined) {
        for (const [index, raw] of claims.entries()) {
            const prefix = `claims[${String(index)}].`;
            if (!isRecord(raw)) {
                check.errors.push(`${prefix}必须是映射`);
                continue;
            }
            if (!nonEmptyString(raw.claim))
                check.errors.push(`${prefix}claim 缺失`);
            if (raw.sections !== undefined && !Array.isArray(raw.sections))
                check.errors.push(`${prefix}sections 必须是数组`);
            if (raw.figures !== undefined && !Array.isArray(raw.figures))
                check.errors.push(`${prefix}figures 必须是数组`);
            // `numbers` 是支撑这条 claim 的冻结数字名：有了它，"这个数字撑哪句话"
            // 才是文件里的一行，而不是读者从正文里猜出来的意思。
            if (raw.numbers !== undefined && !Array.isArray(raw.numbers))
                check.errors.push(`${prefix}numbers 必须是数组（写冻结表里的 name）`);
        }
    }
    return check.errors;
}
function validateIssueList(raw, errors, prefix) {
    if (raw === undefined)
        return;
    if (!Array.isArray(raw)) {
        errors.push(`${prefix}issues 必须是数组`);
        return;
    }
    for (const [index, item] of raw.entries()) {
        // An issue that is a bare sentence cannot be tracked or answered: it needs an
        // id (responses point at it), a severity, and a fix (otherwise the author
        // reads "unclear" and has nowhere to go).
        if (!isRecord(item)) {
            errors.push(`${prefix}issues[${String(index)}] 必须是映射（id/severity/fix 必填）`);
            continue;
        }
        if (typeof item.id !== 'string' || item.id.trim() === '') {
            errors.push(`${prefix}issues[${String(index)}].id 缺失（回应要指向它）`);
        }
        if (item.severity !== 'major' && item.severity !== 'minor') {
            errors.push(`${prefix}issues[${String(index)}].severity 必须是 major|minor`);
        }
        if (typeof item.fix !== 'string' || item.fix.trim() === '') {
            errors.push(`${prefix}issues[${String(index)}].fix 缺失（说清怎么改）`);
        }
    }
}
function validateReview(data) {
    const check = { errors: [], data };
    needString(check, 'round');
    const verdict = needEnum(check, 'verdict', REVIEW_VERDICTS);
    const reviewers = needArray(check, 'reviewers', '', 2);
    const roles = new Set();
    if (reviewers !== undefined) {
        for (const [index, raw] of reviewers.entries()) {
            const prefix = `reviewers[${String(index)}].`;
            if (!isRecord(raw)) {
                check.errors.push(`${prefix}必须是映射`);
                continue;
            }
            const inner = { errors: check.errors, data: raw };
            const role = needEnum(inner, 'role', REVIEWER_ROLES, prefix);
            if (role !== undefined)
                roles.add(role);
            const reviewerVerdict = needEnum(inner, 'verdict', REVIEW_VERDICTS, prefix);
            if (raw.score !== undefined && (typeof raw.score !== 'number' || raw.score < 0 || raw.score > 10)) {
                check.errors.push(`${prefix}score 必须是 0–10 的数字`);
            }
            if (!Array.isArray(raw.issues)) {
                check.errors.push(`${prefix}issues 必须是数组（可为空）`);
            }
            else {
                validateIssueList(raw.issues, check.errors, prefix);
                if (reviewerVerdict === 'FAIL' && raw.issues.length === 0) {
                    check.errors.push(`${prefix}verdict=FAIL 必须列出至少一个问题`);
                }
            }
        }
    }
    if (!roles.has('rigor'))
        check.errors.push('reviewers 至少需要一个 rigor 角色');
    if (!roles.has('clarity'))
        check.errors.push('reviewers 至少需要一个 clarity 角色');
    const meta = needRecord(check, 'meta');
    if (meta !== undefined) {
        const inner = { errors: check.errors, data: meta };
        const metaVerdict = needEnum(inner, 'verdict', REVIEW_VERDICTS, 'meta.');
        needString(inner, 'strongest_objection', 'meta.');
        needString(inner, 'strongest_version', 'meta.');
        if (metaVerdict !== undefined && verdict !== undefined && metaVerdict !== verdict) {
            check.errors.push(`meta.verdict=${metaVerdict} 与顶层 verdict=${verdict} 不一致`);
        }
    }
    const issues = check.data.issues;
    if (issues !== undefined && !Array.isArray(issues))
        check.errors.push('issues 必须是数组');
    validateIssueList(issues, check.errors, '');
    if (verdict === 'FAIL') {
        const hasTop = Array.isArray(issues) && issues.length > 0;
        const hasReviewer = reviewers?.some((item) => isRecord(item)
            && item.verdict === 'FAIL'
            && Array.isArray(item.issues)
            && item.issues.length > 0) ?? false;
        if (!hasTop && !hasReviewer)
            check.errors.push('verdict=FAIL 必须列出至少一个问题');
    }
    const independence = data.independence;
    if (independence !== undefined) {
        if (!isRecord(independence))
            check.errors.push('independence 必须是映射');
        else {
            if (typeof independence.same_as_proposer !== 'boolean')
                check.errors.push('independence.same_as_proposer 必须是布尔值');
            for (const key of ['context', 'model_family']) {
                if (independence[key] !== undefined && typeof independence[key] !== 'string') {
                    check.errors.push(`independence.${key} 必须是字符串`);
                }
            }
        }
    }
    return check.errors;
}
function validateSearchLog(data) {
    const check = { errors: [], data };
    const queries = needArray(check, 'queries');
    if (queries !== undefined) {
        for (const [index, raw] of queries.entries()) {
            const prefix = `queries[${String(index)}].`;
            if (!isRecord(raw)) {
                check.errors.push(`${prefix}必须是映射`);
                continue;
            }
            if (!nonEmptyString(raw.query))
                check.errors.push(`${prefix}query 缺失`);
            if (raw.hits !== undefined && (typeof raw.hits !== 'number' || raw.hits < 0))
                check.errors.push(`${prefix}hits 必须是非负数`);
        }
    }
    if (data.screening !== undefined) {
        if (!isRecord(data.screening))
            check.errors.push('screening 必须是映射');
        else {
            for (const key of ['identified', 'screened', 'included', 'excluded']) {
                const value = data.screening[key];
                if (value !== undefined && (typeof value !== 'number' || value < 0))
                    check.errors.push(`screening.${key} 必须是非负数`);
            }
        }
    }
    if (data.included !== undefined) {
        if (!Array.isArray(data.included))
            check.errors.push('included 必须是数组');
        else {
            for (const [index, raw] of data.included.entries()) {
                const prefix = `included[${String(index)}]`;
                if (typeof raw === 'string') {
                    if (raw.trim() === '')
                        check.errors.push(`${prefix} 不能为空`);
                    continue;
                }
                if (!isRecord(raw)) {
                    check.errors.push(`${prefix} 必须是字符串或映射（ref/depth/file/url）`);
                    continue;
                }
                if (!nonEmptyString(raw.ref))
                    check.errors.push(`${prefix}.ref 缺失`);
                // `depth` is what the A-class veto rests on; an unrecognised value would
                // silently count as "not read in full" or as "read" depending on the
                // comparison. Say the three words the audit understands.
                if (raw.depth !== undefined && !READ_DEPTHS.includes(valueString(raw.depth))) {
                    check.errors.push(`${prefix}.depth 必须是 ${READ_DEPTHS.join('|')} 之一`);
                }
                for (const key of ['file', 'url', 'why']) {
                    if (raw[key] !== undefined && typeof raw[key] !== 'string')
                        check.errors.push(`${prefix}.${key} 必须是字符串`);
                }
            }
        }
    }
    return check.errors;
}
function validateRun(data) {
    const check = { errors: [], data };
    needString(check, 'experiment');
    needString(check, 'command');
    const started = data.started_at;
    if (!(typeof started === 'string' && started.trim() !== '') && !(started instanceof Date)) {
        check.errors.push('started_at 缺失');
    }
    // Evidence that code ran: the process exit code. A run record without it says
    // "I wrote a script", not "the script worked".
    const exit = data.exit_code;
    if (typeof exit !== 'number' || !Number.isInteger(exit)) {
        check.errors.push('exit_code 缺失（进程退出码，整数）');
    }
    else if (exit !== 0) {
        // A non-zero exit is a failed run. Recording it as an ordinary run hides the
        // failure; the failure list is where the reason goes.
        const failures = Array.isArray(data.failures) ? data.failures : [];
        if (failures.length === 0) {
            check.errors.push(`exit_code=${String(exit)} 但 failures 为空：失败运行要写原因`);
        }
    }
    for (const key of ['inputs', 'outputs']) {
        const rows = data[key];
        if (rows === undefined)
            continue;
        if (!Array.isArray(rows)) {
            check.errors.push(`${key} 必须是数组`);
            continue;
        }
        for (const [index, raw] of rows.entries()) {
            const prefix = `${key}[${String(index)}].`;
            if (!isRecord(raw)) {
                check.errors.push(`${prefix}必须是映射`);
                continue;
            }
            if (!nonEmptyString(raw.path))
                check.errors.push(`${prefix}path 缺失`);
            const hash = typeof raw.sha256 === 'string' ? raw.sha256 : '';
            if (!/^[a-f0-9]{64}$/i.test(hash))
                check.errors.push(`${prefix}sha256 必须是 64 位十六进制`);
        }
    }
    if (data.seeds !== undefined && !Array.isArray(data.seeds))
        check.errors.push('seeds 必须是数组');
    if (data.wall_seconds !== undefined && typeof data.wall_seconds !== 'number')
        check.errors.push('wall_seconds 必须是数字');
    // The machine section is written by `research_run`; a manifest without it is a
    // hand record, and one with it claims the facts came from a process.
    if (data.machine !== undefined) {
        if (!isRecord(data.machine)) {
            check.errors.push('machine 必须是映射（由 research_run 写）');
        }
        else {
            const machine = data.machine;
            if (machine.written_by !== 'research_run')
                check.errors.push('machine.written_by 必须是 research_run');
            if (!nonEmptyString(machine.ran_at))
                check.errors.push('machine.ran_at 缺失');
            if (typeof machine.wall_seconds !== 'number')
                check.errors.push('machine.wall_seconds 必须是数字');
            if (machine.substrate !== undefined && !isRecord(machine.substrate))
                check.errors.push('machine.substrate 必须是映射');
        }
    }
    // "Runs on my machine" is not reproducibility: name the interpreter/library
    // versions the result came from.
    if (!isRecord(data.versions) || Object.keys(data.versions).length === 0) {
        check.errors.push('versions 缺失（至少写明解释器/关键库版本）');
    }
    if (data.cost !== undefined && !isRecord(data.cost))
        check.errors.push('cost 必须是映射');
    if (data.failures !== undefined) {
        if (!Array.isArray(data.failures))
            check.errors.push('failures 必须是数组');
        else {
            // A failed run that is recorded without a reason teaches nothing.
            for (const [index, raw] of data.failures.entries()) {
                if (!isRecord(raw)) {
                    check.errors.push(`failures[${String(index)}] 必须是映射（reason 必填）`);
                    continue;
                }
                if (!nonEmptyString(raw.reason))
                    check.errors.push(`failures[${String(index)}].reason 缺失`);
            }
        }
    }
    return check.errors;
}
function validateResponses(data) {
    const check = { errors: [], data };
    needString(check, 'round');
    const responses = needArray(check, 'responses');
    if (responses !== undefined) {
        for (const [index, raw] of responses.entries()) {
            const prefix = `responses[${String(index)}].`;
            if (!isRecord(raw)) {
                check.errors.push(`${prefix}必须是映射`);
                continue;
            }
            if (!nonEmptyString(raw.id))
                check.errors.push(`${prefix}id 缺失`);
            if (!nonEmptyString(raw.response))
                check.errors.push(`${prefix}response 缺失`);
            if (raw.status !== undefined && !RESPONSE_STATUS.includes(valueString(raw.status))) {
                check.errors.push(`${prefix}status 必须是 ${RESPONSE_STATUS.join('|')} 之一`);
            }
        }
    }
    return check.errors;
}
function valueString(value) {
    return typeof value === 'string' ? value : '';
}
/** Validate an already-parsed YAML/JSON mapping. */
/**
 * The plan is the one living document, so its schema is the old route card plus
 * the three fields the seven-stage pipeline never asked for: a version (for
 * staleness), an insight (the non-obvious fact that makes the method necessary),
 * and a literal reading (what a purely obedient model would have built).
 */
function validatePlan(data) {
    const check = { errors: [], data };
    const version = data.version;
    if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
        check.errors.push('version 必须是 ≥1 的整数（单方案与失效传播靠它）');
    }
    for (const key of [
        'problem', 'claim', 'baseline', 'data', 'metric',
        'support_threshold', 'failure_threshold', 'budget', 'stop_condition',
        'delta', 'falsifier', 'insight', 'literal_reading',
    ]) {
        needString(check, key, '', key === 'insight' ? 24 : 1);
    }
    const insight = typeof data.insight === 'string' ? data.insight.trim() : '';
    const problem = typeof data.problem === 'string' ? data.problem.trim() : '';
    if (insight !== '' && problem !== '' && insight === problem) {
        check.errors.push('insight 与 problem 一字不差：洞察是缺口之外的一句事实，不是缺口的复述');
    }
    needEnum(check, 'framing', FRAMINGS);
    needString(check, 'framing_note');
    // 竞争解释集：方案必须写出这个现象还有哪些解释，每个解释带一个它特有的预测。
    // 2 到 4 条，预测不能相同（相同就是没有区分力），洞察必须押在其中一条上。
    const explanations = needArray(check, 'explanations', '', 2);
    const explanationIds = new Set();
    const predictions = [];
    if (explanations !== undefined) {
        if (explanations.length > 4)
            check.errors.push(`explanations 最多 4 条，现在 ${String(explanations.length)} 条`);
        for (const [index, raw] of explanations.entries()) {
            const prefix = `explanations[${String(index)}].`;
            if (!isRecord(raw)) {
                check.errors.push(`${prefix}必须是映射`);
                continue;
            }
            const inner = { errors: check.errors, data: raw };
            const id = needString(inner, 'id', prefix);
            needString(inner, 'statement', prefix, 12);
            const prediction = needString(inner, 'prediction', prefix, 12);
            if (id !== undefined) {
                if (explanationIds.has(id))
                    check.errors.push(`${prefix}id 重复：${id}`);
                explanationIds.add(id);
            }
            if (prediction !== undefined) {
                const normalized = prediction.replace(/[\s，。、；：！？]/g, '');
                if (predictions.includes(normalized)) {
                    check.errors.push(`${prefix}prediction 与另一条解释相同：两条预测一样，说明没有区分力`);
                }
                predictions.push(normalized);
            }
        }
        const pins = data.insight_pins;
        if (typeof pins !== 'string' || pins.trim() === '') {
            check.errors.push('insight_pins 缺失：洞察要押在一条解释上（写那条的 id）');
        }
        else if (!explanationIds.has(pins.trim())) {
            check.errors.push(`insight_pins=${pins} 指向不存在的解释`);
        }
    }
    const challenges = needArray(check, 'challenges');
    const challengeIds = new Set();
    if (challenges !== undefined) {
        for (const [index, raw] of challenges.entries()) {
            const prefix = `challenges[${String(index)}].`;
            if (!isRecord(raw)) {
                check.errors.push(`${prefix}必须是映射`);
                continue;
            }
            const inner = { errors: check.errors, data: raw };
            const id = needString(inner, 'id', prefix);
            needString(inner, 'statement', prefix);
            if (id !== undefined) {
                if (challengeIds.has(id))
                    check.errors.push(`${prefix}id 重复：${id}`);
                challengeIds.add(id);
            }
        }
    }
    const components = needArray(check, 'components');
    const usedChallenges = new Set();
    if (components !== undefined) {
        for (const [index, raw] of components.entries()) {
            const prefix = `components[${String(index)}].`;
            if (!isRecord(raw)) {
                check.errors.push(`${prefix}必须是映射`);
                continue;
            }
            const inner = { errors: check.errors, data: raw };
            needString(inner, 'id', prefix);
            const motivatedBy = needString(inner, 'motivated_by', prefix);
            needString(inner, 'counterexample', prefix);
            if (motivatedBy !== undefined) {
                if (!challengeIds.has(motivatedBy)) {
                    check.errors.push(`${prefix}motivated_by=${motivatedBy} 指向不存在的挑战：孤儿组件就是装饰，删掉或补一条挑战`);
                }
                usedChallenges.add(motivatedBy);
            }
        }
    }
    for (const id of challengeIds) {
        if (!usedChallenges.has(id)) {
            check.errors.push(`挑战 ${id} 没有任何组件承接：挑战没被回答，等于没提`);
        }
    }
    const timebox = needRecord(check, 'timebox');
    if (timebox !== undefined) {
        const inner = { errors: check.errors, data: timebox };
        const weeks = timebox.weeks;
        if (typeof weeks !== 'number' || !Number.isFinite(weeks) || weeks <= 0) {
            check.errors.push('timebox.weeks 必须是正数');
        }
        needString(inner, 'mid_gate', 'timebox.');
    }
    const transfer = data.transfer;
    if (transfer !== undefined) {
        if (!isRecord(transfer))
            check.errors.push('transfer 必须是映射');
        else {
            const inner = { errors: check.errors, data: transfer };
            for (const key of [
                'source_field', 'source_mechanism', 'target_bottleneck', 'mapping',
                'failure_conditions', 'in_domain_neighbor', 'cheapest_test',
            ])
                needString(inner, key, 'transfer.');
        }
    }
    return check.errors;
}
const COMPARISON_SLOTS = ['缺口', '问题', '洞察', '方法', '实验', '写作', '评审'];
const COMPARISON_VERDICTS = ['adopt-common', 'adopt-better', 'third-way'];
/**
 * A comparison card is the anti-hallucination device: "common practice" and
 * "excellent practice" must each carry a quotable sentence from a real paper,
 * and the quote is checked against the local full text when one exists.
 */
function validateComparison(data) {
    const check = { errors: [], data };
    needString(check, 'id');
    needEnum(check, 'at', COMPARISON_SLOTS);
    needString(check, 'supports');
    needEnum(check, 'verdict', COMPARISON_VERDICTS);
    needString(check, 'job', '', 8);
    needString(check, 'ours', '', 8);
    needString(check, 'diff', '', 8);
    needString(check, 'check', '', 4);
    for (const side of ['common', 'better']) {
        const block = needRecord(check, side);
        if (block === undefined)
            continue;
        const inner = { errors: check.errors, data: block };
        needString(inner, 'cite', `${side}.`);
        needString(inner, 'quote', `${side}.`, 12);
        needString(inner, 'what', `${side}.`, 6);
    }
    return check.errors;
}
function validateFrozen(data) {
    const check = { errors: [], data };
    const numbers = needArray(check, 'numbers', '', 1);
    if (numbers === undefined)
        return check.errors;
    for (const [index, raw] of numbers.entries()) {
        const prefix = `numbers[${String(index)}].`;
        if (!isRecord(raw)) {
            check.errors.push(`${prefix}必须是映射`);
            continue;
        }
        const inner = { errors: check.errors, data: raw };
        for (const key of ['name', 'value', 'source', 'run'])
            needString(inner, key, prefix);
        const value = raw.value;
        if (typeof value !== 'number' && typeof value !== 'string') {
            check.errors.push(`${prefix}value 必须是数字或字符串`);
        }
        // A retired row is the negative result that survived the deletion of its run:
        // the number stays quotable, and the pair says which lesson retired it and
        // when. Both or neither, because a tag without a date cannot be checked.
        const retiredBy = raw.retired_by;
        const retiredAt = raw.retired_at;
        if (retiredBy !== undefined && !nonEmptyString(retiredBy)) {
            check.errors.push(`${prefix}retired_by 必须是教训 id`);
        }
        if (retiredAt !== undefined && (typeof retiredAt !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(retiredAt.trim()))) {
            check.errors.push(`${prefix}retired_at 必须是 YYYY-MM-DD`);
        }
        if ((retiredBy === undefined) !== (retiredAt === undefined)) {
            check.errors.push(`${prefix}retired_by 与 retired_at 必须同时出现：一条只说"已清退"的记录无从核对`);
        }
    }
    return check.errors;
}
function validateRulings(data) {
    const check = { errors: [], data };
    const rulings = needArray(check, 'rulings', '', 0);
    if (rulings === undefined)
        return check.errors;
    const seen = new Set();
    for (const [index, raw] of rulings.entries()) {
        const prefix = `rulings[${String(index)}].`;
        if (!isRecord(raw)) {
            check.errors.push(`${prefix}必须是映射`);
            continue;
        }
        const inner = { errors: check.errors, data: raw };
        const id = needString(inner, 'id', prefix);
        needString(inner, 'quote', prefix, 4);
        needString(inner, 'rule', prefix, 4);
        // 事故出处：这条规则对应哪次真实事故或哪次观测。旧项目记录可带事故出处，模型不得代写；
        // 写完它，一条规则才可能因为"没再发生过"而被删掉。可选，缺了审计只提醒。
        if (raw.accident !== undefined && (typeof raw.accident !== 'string' || raw.accident.trim().length < 10)) {
            check.errors.push(`${prefix}accident 少于 10 个字：写清这条规则对应哪次事故或哪次观测`);
        }
        if (id !== undefined) {
            if (seen.has(id))
                check.errors.push(`${prefix}id 重复：${id}`);
            seen.add(id);
        }
        // The human may retire a rule whose accident can no longer happen. The
        // entry stays: what is retired is the obligation to satisfy its check.
        if (raw.dropped !== undefined) {
            if (!isRecord(raw.dropped)) {
                check.errors.push(`${prefix}dropped 必须是 {at, reason}`);
            }
            else {
                const droppedInner = { errors: check.errors, data: raw.dropped };
                needString(droppedInner, 'reason', `${prefix}dropped.`, 4);
                const at = raw.dropped.at;
                if (typeof at !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(at)) {
                    check.errors.push(`${prefix}dropped.at 必须是 YYYY-MM-DD`);
                }
            }
        }
        if (raw.revives !== undefined) {
            const revives = Array.isArray(raw.revives) ? raw.revives : [raw.revives];
            for (const item of revives) {
                if (typeof item !== 'string' || !/^les-\d{1,6}$/i.test(item.trim())) {
                    check.errors.push(`${prefix}revives 必须是教训 id（les-0001）：这条裁决满足了哪条教训的 revive_if`);
                }
            }
        }
        if (raw.clears_stall !== undefined && typeof raw.clears_stall !== 'boolean') {
            check.errors.push(`${prefix}clears_stall 必须是 true/false`);
        }
        const checkBlock = raw.check;
        if (!isRecord(checkBlock)) {
            check.errors.push(`${prefix}check 缺失：每条裁决必须能追到一次检查或一个人工复核步骤`);
        }
        else {
            const kind = checkBlock.kind;
            if (kind !== 'audit' && kind !== 'manual') {
                check.errors.push(`${prefix}check.kind 必须是 audit 或 manual`);
            }
            if (!nonEmptyString(checkBlock.ref))
                check.errors.push(`${prefix}check.ref 缺失`);
        }
    }
    return check.errors;
}
/**
 * The lesson ledger. Five fields per retired route and nothing else: a field
 * beyond these is material that belongs in the note the salvage points at.
 */
function validateLessons(data) {
    const check = { errors: [], data };
    const lessons = needArray(check, 'lessons', '', 0);
    if (lessons === undefined)
        return check.errors;
    const seen = new Set();
    for (const [index, raw] of lessons.entries()) {
        const prefix = `lessons[${String(index)}].`;
        if (!isRecord(raw)) {
            check.errors.push(`${prefix}必须是映射`);
            continue;
        }
        const inner = { errors: check.errors, data: raw };
        const id = needString(inner, 'id', prefix);
        needString(inner, 'route', prefix, 4);
        needString(inner, 'why', prefix, 6);
        needString(inner, 'cite', prefix, 1);
        needString(inner, 'revive_if', prefix, 4);
        // A lesson is checked against the next plan by these words. Optional only
        // so a migrated ledger keeps parsing; the audit asks for them.
        if (raw.avoid !== undefined) {
            if (!Array.isArray(raw.avoid)) {
                check.errors.push(`${prefix}avoid 必须是列表（2–4 个短语，下一版方案里不应出现）`);
            }
            else {
                const phrases = raw.avoid.filter((item) => typeof item === 'string' && item.trim().length > 0);
                if (phrases.length < 2 || phrases.length > 4) {
                    check.errors.push(`${prefix}avoid 需要 2–4 个短语，现在 ${String(phrases.length)} 个`);
                }
                for (const phrase of phrases) {
                    if (phrase.trim().length < 2)
                        check.errors.push(`${prefix}avoid 里的短语太短：${phrase}`);
                }
            }
        }
        if (id !== undefined) {
            if (seen.has(id))
                check.errors.push(`${prefix}id 重复：${id}`);
            seen.add(id);
        }
        const retire = raw.retired_plan;
        if (retire !== undefined && (typeof retire !== 'number' || !Number.isInteger(retire) || retire < 1)) {
            check.errors.push(`${prefix}retired_plan 必须是该路线淘汰时的方案版本（≥1 的整数）`);
        }
        if (raw.salvaged !== undefined) {
            if (!Array.isArray(raw.salvaged)) {
                check.errors.push(`${prefix}salvaged 必须是列表（没有可留的就写 salvaged: []）`);
            }
            else {
                for (const [slot, item] of raw.salvaged.entries()) {
                    if (!isRecord(item)) {
                        check.errors.push(`${prefix}salvaged[${String(slot)}] 必须是映射`);
                        continue;
                    }
                    const innerSlot = { errors: check.errors, data: item };
                    needString(innerSlot, 'to', `${prefix}salvaged[${String(slot)}].`, 3);
                    needString(innerSlot, 'what', `${prefix}salvaged[${String(slot)}].`, 4);
                }
            }
        }
    }
    return check.errors;
}
/**
 * The venue budget: one place where the paper's length is stated.
 *
 * Only `venue` and `pages` are required. `body_words` overrides the estimate;
 * `words_per_page` is there because a two-column security paper and a single
 * column theory paper hold very different amounts of prose on a page.
 */
function validateVenue(data) {
    const check = { errors: [], data };
    needString(check, 'venue', '', 2);
    const pages = need(check, 'pages');
    if (pages !== undefined && !(typeof pages === 'number' && Number.isInteger(pages) && pages > 0)) {
        check.errors.push('pages 必须是正整数（正文页数上限，不含参考文献与附录）');
    }
    for (const key of ['body_words', 'words_per_page']) {
        const value = data[key];
        if (value === undefined)
            continue;
        if (!(typeof value === 'number' && Number.isInteger(value) && value > 0)) {
            check.errors.push(`${key} 必须是正整数`);
        }
    }
    for (const key of ['template', 'note']) {
        const value = data[key];
        if (value === undefined)
            continue;
        if (!nonEmptyString(value))
            check.errors.push(`${key} 必须是非空字符串`);
    }
    return check.errors;
}
/**
 * The handoff frontmatter: three facts, no prose.
 *
 * `at` is what the ledger is counted from, `stage` and `plan_version` are what
 * the next session compares against the project. The body is prose and is the
 * card's business; validating it here would duplicate the card.
 */
function isinstanceOfDate(value) {
    return value instanceof Date && !Number.isNaN(value.getTime());
}
function validateHandoff(data) {
    const check = { errors: [], data };
    // An unquoted ISO timestamp arrives as a Date; a quoted one as a string.
    const at = data.at;
    const atOk = isinstanceOfDate(at) || (typeof at === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:\d{2})?$/.test(at.trim()));
    if (!atOk)
        check.errors.push('at 必须是 ISO-8601 时间，例如 "2026-12-08T15:40:00+08:00"');
    needEnum(check, 'stage', ['frame', 'prove', 'present']);
    const version = data.plan_version;
    if (version !== undefined && !(typeof version === 'number' && Number.isInteger(version) && version >= 0)) {
        check.errors.push('plan_version 必须是非负整数');
    }
    for (const key of ['session', 'note']) {
        const value = data[key];
        if (value !== undefined && !nonEmptyString(value))
            check.errors.push(`${key} 必须是非空字符串`);
    }
    return check.errors;
}
export function validateData(schema, data) {
    switch (schema) {
        case 'route-card/v1': return validateRouteCard(data);
        case 'claims/v1': return validateClaims(data);
        case 'prereg/v1': return validatePrereg(data);
        case 'results/v1': return validateResults(data);
        case 'verdict/v1': return validateVerdict(data);
        case 'survey/v1': return validateSurvey(data);
        case 'novelty/v1': return validateNovelty(data);
        case 'claims-map/v1': return validateClaimsMap(data);
        case 'venue/v1': return validateVenue(data);
        case 'handoff/v1': return validateHandoff(data);
        case 'review/v1': return validateReview(data);
        case 'search-log/v1': return validateSearchLog(data);
        case 'run/v1': return validateRun(data);
        case 'responses/v1': return validateResponses(data);
        case 'plan/v1': return validatePlan(data);
        case 'comparison/v1': return validateComparison(data);
        case 'frozen/v1': return validateFrozen(data);
        case 'rulings/v1': return validateRulings(data);
        case 'lessons/v1': return validateLessons(data);
        default: return [];
    }
}
const FRONTMATTER_SCHEMAS = new Set(['plan/v1', 'route-card/v1', 'verdict/v1', 'survey/v1', 'novelty/v1', 'review/v1', 'handoff/v1']);
const JSON_SCHEMAS = new Set(['results/v1']);
/** Parse and validate artifact text. */
export function validateText(schema, text) {
    if (FRONTMATTER_SCHEMAS.has(schema)) {
        const front = splitFrontmatter(text);
        const errors = [...front.errors];
        if (!front.present)
            errors.push('缺少 YAML frontmatter');
        if (front.body.trim() === '')
            errors.push('正文为空');
        const dataErrors = front.present && front.errors.length === 0 ? validateData(schema, front.data) : [];
        return { ok: errors.length === 0 && dataErrors.length === 0, errors: [...errors, ...dataErrors], data: front.data };
    }
    let parsed;
    if (JSON_SCHEMAS.has(schema)) {
        try {
            parsed = JSON.parse(text);
        }
        catch (error) {
            return { ok: false, errors: [`JSON 解析失败：${error instanceof Error ? error.message : String(error)}`] };
        }
    }
    else {
        try {
            parsed = load(text);
        }
        catch (error) {
            return { ok: false, errors: [`YAML 解析失败：${error instanceof Error ? error.message : String(error)}`] };
        }
    }
    if (!isRecord(parsed))
        return { ok: false, errors: ['根节点必须是映射'] };
    const errors = validateData(schema, parsed);
    return { ok: errors.length === 0, errors, data: parsed };
}
/** Read one artifact; `undefined` means absent. */
export async function validateFile(root, relative, schema) {
    let text;
    try {
        text = await readFile(resolve(root, relative), 'utf8');
    }
    catch {
        return undefined;
    }
    return validateText(schema, text);
}
/** The schema a fixed contract path must satisfy, when it has one. */
export function schemaForPath(relative) {
    if (relative === 'plan.md')
        return 'plan/v1';
    if (/^comparisons\/[a-z0-9][a-z0-9-]{0,63}\.yaml$/.test(relative))
        return 'comparison/v1';
    if (relative === 'evidence/frozen.yaml')
        return 'frozen/v1';
    if (relative === 'rulings/rulings.yaml')
        return 'rulings/v1';
    if (relative === 'lessons/lessons.yaml')
        return 'lessons/v1';
    if (relative === 'route-card.md')
        return 'route-card/v1';
    if (relative === 'claims/claims.yaml')
        return 'claims/v1';
    if (relative === 'literature/survey.md')
        return 'survey/v1';
    if (relative === 'literature/novelty.md')
        return 'novelty/v1';
    if (relative === 'paper/claims-map.yaml')
        return 'claims-map/v1';
    if (relative === 'paper/venue.yaml')
        return 'venue/v1';
    if (relative === 'handoff.md')
        return 'handoff/v1';
    if (/^experiments\/[^/]+\/prereg\.yaml$/.test(relative))
        return 'prereg/v1';
    if (/^experiments\/[^/]+\/results\.json$/.test(relative))
        return 'results/v1';
    if (/^experiments\/[^/]+\/verdict\.md$/.test(relative))
        return 'verdict/v1';
    if (/^reviews\/[^/]+\/review\.md$/.test(relative))
        return 'review/v1';
    if (relative === 'literature/search-log.yaml')
        return 'search-log/v1';
    if (/^experiments\/[^/]+\/run\.yaml$/.test(relative))
        return 'run/v1';
    if (/^reviews\/[^/]+\/responses\.yaml$/.test(relative))
        return 'responses/v1';
    return undefined;
}
/** Replace a top-level field in a YAML mapping without touching the rest. */
export function patchYamlField(text, field, value) {
    const parsed = load(text);
    if (!isRecord(parsed))
        return text;
    return dump({ ...parsed, [field]: value }, { lineWidth: 120 });
}
