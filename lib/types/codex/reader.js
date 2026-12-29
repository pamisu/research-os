import { lstat, readFile, realpath } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { join, resolve, relative, isAbsolute, sep } from 'node:path';
import { load } from 'js-yaml';
import { splitFrontmatter } from '../kernel/schemas.js';
import { handoffAge, handoffProgress, readHandoff, HANDOFF_PATH } from '../kernel/handoff.js';
import { MAX_LEDGER_READ, readEvents, LEDGER_PATH } from '../kernel/ledger.js';
import { MAX_HASH_BYTES } from '../kernel/hash.js';
import { createHash } from 'node:crypto';
import { isActiveRuling, PLAN_PATH, readRulings, RULINGS_PATH } from '../kernel/records.js';
import { paperKey } from '../kernel/paper-id.js';
import { pair, recordedPairs } from './pair.js';
import { inspectRebuild, migrationText } from '../kernel/rebuild.js';
export { stageRewrite } from '../kernel/rebuild.js';
export { assertResearchTarget } from './scope.js';
const sources = new Set(['project.yaml', PLAN_PATH, HANDOFF_PATH, LEDGER_PATH,
    RULINGS_PATH, 'claims/claims.yaml', 'lessons/lessons.yaml', 'evidence/frozen.yaml',
    'literature/survey.md', 'literature/novelty.md', 'literature/search-log.yaml']);
const experiment = /^experiments\/([a-zA-Z0-9_-][a-zA-Z0-9_.-]*)\/(results\.json|verdict\.md|prereg\.yaml)$/;
const note = /^other\/assets\/[\p{L}\p{N}_-][\p{L}\p{N}._ -]*\.md$/u;
// Only accept a stable, user-selected directory. Check every component before
// handing a path to a kernel reader, including optional overview sources.
async function checked(root, file, manifest = false, paper = false, internal = false) {
    // A manifest can contain private shell arguments. Only read its output hashes internally.
    if (internal ? !['.research-os/registry.yaml', 'AGENTS.md'].includes(file)
        : manifest ? !/^experiments\/[a-zA-Z0-9_-][a-zA-Z0-9_.-]*\/run\.yaml$/.test(file)
            : paper ? !/^literature\/text\/[a-zA-Z0-9._%()'!~+-]+\.txt$/.test(file)
                : !sources.has(file) && !experiment.test(file) && !note.test(file))
        throw Error('不支持这个材料路径');
    let path = root;
    try {
        for (const part of file.split('/')) {
            path = join(path, part);
            const info = await lstat(path);
            if (info.isSymbolicLink())
                throw Error('材料路径含链接');
            if (path === join(root, file)) {
                if (!info.isFile() || info.nlink !== 1 || info.size > 32 * 1024 * 1024)
                    throw Error('需要独立的普通文件，最大 32 MiB');
            }
            else if (!info.isDirectory())
                throw Error('无效目录');
        }
        return path;
    }
    catch (e) {
        if (e.code === 'ENOENT')
            return null;
        throw e;
    }
}
function excerpt(value, limit = 560) {
    if (typeof value !== 'string')
        return null;
    const text = value.trim();
    if (text.length <= limit)
        return text;
    const prefix = text.slice(0, limit);
    const stop = Math.max(prefix.lastIndexOf('。'), prefix.lastIndexOf('？'), prefix.lastIndexOf('\n'));
    return (stop > 0 ? prefix.slice(0, stop + 1) : prefix + '…') + '（节选）';
}
function mapping(x) {
    return !!x && typeof x === 'object' && !Array.isArray(x);
}
async function locate(base, wanted) {
    let root = base;
    let id = wanted;
    if (!await checked(base, 'project.yaml')) {
        const file = await checked(base, '.research-os/registry.yaml', false, false, true);
        if (!file)
            throw Error('请选择含 project.yaml 的项目目录或含登记表的研究工作区');
        const doc = load(await readFile(file, 'utf8'));
        if (!mapping(doc) || !Array.isArray(doc.projects))
            throw Error('无法读取项目登记表');
        const candidates = doc.projects.filter(mapping).filter(x => x.lifecycle == null || x.lifecycle === 'active')
            .filter(x => !wanted || x.id === wanted);
        if (candidates.length !== 1)
            throw Error('请指定唯一的在用项目。候选为 ' +
                candidates.slice(0, 12).map(x => excerpt(x.id, 60)).join('、'));
        const entry = candidates[0];
        if (typeof entry.root !== 'string' || typeof entry.id !== 'string')
            throw Error('项目登记不完整');
        id = entry.id;
        for (const part of entry.root.split(/[\\/]/)) {
            if (!part || part === '.' || part === '..' || /[:\0]/.test(part))
                throw Error('登记的路径无效');
            root = join(root, part);
            const info = await lstat(root);
            if (!info.isDirectory() || info.isSymbolicLink())
                throw Error('项目路径含链接或不是目录');
        }
        root = await realpath(root);
        const rel = relative(base, root);
        if (!rel || isAbsolute(rel) || rel.split(sep)[0] === '..')
            throw Error('项目必须位于工作区内');
    }
    const project = await checked(root, 'project.yaml');
    if (!project)
        throw Error('登记的项目缺少 project.yaml');
    const info = load(await readFile(project, 'utf8'));
    if (!mapping(info) || typeof info.id !== 'string' || !info.id || (id && info.id !== id))
        throw Error('项目编号与登记不符');
    const guidance = await checked(base, 'AGENTS.md', false, false, true);
    const review = guidance ? (await readFile(guidance, 'utf8')).split(/\r?\n/).flatMap((line, i) => /简单基线.*(?:停止|转为|只有)|转.*评测贡献|放弃.*方向|只读摘要/.test(line)
        ? [{ line: i + 1, text: excerpt(line, 260) }] : []).slice(0, 5) : [];
    return { root, id: info.id, instructionFile: guidance, review };
}
async function section(root, file, title) {
    if (!file.endsWith('.md') || !title.trim())
        throw Error('需要 Markdown 文件名和章节号或标题');
    const path = await checked(root, file);
    if (!path)
        throw Error('该文档不存在');
    const lines = (await readFile(path, 'utf8')).split(/\r?\n/);
    const headings = [];
    let fence = '';
    for (const [i, line] of lines.entries()) {
        const marker = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
        if (marker) {
            if (!fence)
                fence = marker;
            else if (marker.startsWith(fence))
                fence = '';
            continue;
        }
        const heading = /^(#{1,6})\s+(.+)$/.exec(line);
        if (!fence && heading)
            headings.push({ i, level: heading[1].length, text: heading[2].trim() });
    }
    const targets = headings.filter(h => h.text === title || h.text.split(/\s/)[0].replace(/[.、]$/, '') === title);
    if (targets.length !== 1)
        throw Error('请给出唯一章节号或完整标题。可查 ' + headings.slice(0, 25).map(h => excerpt(h.text, 65)).join('、'));
    const target = targets[0];
    const until = headings.find(h => h.i > target.i && h.level <= target.level)?.i ?? lines.length;
    const body = [];
    let length = 0;
    for (let i = target.i; i < until && i < target.i + 60; i++) {
        length += lines[i].length + 1;
        if (length > 10500)
            break;
        body.push(lines[i]);
    }
    if (!body.length)
        throw Error('章节过长，请缩小范围');
    return { file, from: target.i + 1, to: target.i + body.length, lines: body,
        continueAt: target.i + body.length < until ? target.i + body.length + 1 : null };
}
const sha256 = /^[a-f0-9]{64}$/i;
function select(value, pointer) {
    for (const part of pointer.slice(1).split('/')) {
        const key = part.replaceAll('~1', '/').replaceAll('~0', '~');
        if (!value || typeof value !== 'object' || !Object.hasOwn(value, key))
            throw Error('没有这个字段');
        value = value[key];
    }
    return value;
}
// In an experiment with names like small_day, large_day, large_night, detect the
// fourth spelling. This is a prompt to inspect the design, never an inferred run.
function missingCombinations(names) {
    const tokens = names.map(name => name.split(/([_-])/));
    const gaps = new Map();
    for (const [i, base] of tokens.entries()) {
        const variants = tokens.flatMap((other, j) => {
            if (other.length !== base.length || i === j)
                return [];
            const diffs = base.flatMap((word, k) => word === other[k] ? [] : [k]);
            return diffs.length === 1 && diffs[0] % 2 === 0 ? [{ j, k: diffs[0] }] : [];
        });
        for (const a of variants)
            for (const b of variants) {
                if (a.j >= b.j || a.k === b.k)
                    continue;
                const missing = [...base];
                missing[a.k] = tokens[a.j][a.k];
                missing[b.k] = tokens[b.j][b.k];
                const absentName = missing.join('');
                if (!names.includes(absentName))
                    gaps.set(absentName, { observed: [names[i], names[a.j], names[b.j]], absentName });
                if (gaps.size >= 6)
                    return [...gaps.values()];
            }
    }
    return [...gaps.values()];
}
function compare(payload, pointer, prereg) {
    if (!/^\/metrics(?:\/|$)/.test(pointer))
        throw Error('请选择 /metrics 下的方法对照');
    const obj = select(payload, pointer);
    if (!mapping(obj))
        throw Error('请选择包含多个方法的指标组');
    const rows = Object.entries(obj).filter((e) => mapping(e[1]) && Object.values(e[1]).some(Number.isFinite));
    if (rows.length < 2 || rows.length > 40)
        throw Error('请选择含 2 至 40 行数值结果的指标组');
    const names = rows.map(([name]) => name);
    const metrics = [...new Set(rows.flatMap(([, row]) => Object.keys(row).filter(k => Number.isFinite(row[k]))))];
    if (metrics.length > 32 || [...names, ...metrics].some(s => s.length > 160))
        throw Error('请缩小对照范围');
    const cell = (s) => s.replace(/[\r\n]+/g, ' ').replaceAll('|', '\\|');
    const line = (items) => '| ' + items.map(cell).join(' | ') + ' |';
    const table = [line(['方法', ...metrics]), line(['---', ...metrics.map(() => '---:')]),
        ...rows.map(([name, row]) => line([name, ...metrics.map(k => Number.isFinite(row[k]) ? String(row[k]) : '—')]))];
    const registered = [prereg?.methods, prereg?.baselines].flatMap(x => Array.isArray(x) ? x : []);
    const matched = registered.flatMap(entry => {
        const text = typeof entry === 'string' ? entry : mapping(entry) ? entry.description : null;
        const id = mapping(entry) ? entry.id ?? entry.name : typeof text === 'string' ? text.trim().split(/[\s:：]/)[0] : null;
        return typeof id === 'string' && names.includes(id) && typeof text === 'string'
            ? [{ id, description: excerpt(text, 220) }] : [];
    });
    // Bounds for rates under the explicit 0..1 interpretation. Do not parse
    // prose thresholds, assume which method is the baseline or decide a verdict.
    const limits = metrics.flatMap(metric => {
        const direction = /^(tpr|recall|accuracy|precision)(_|$)/i.test(metric) ? 1
            : /^(fpr|fnr|error_rate)(_|$)/i.test(metric) ? -1 : 0;
        if (!direction)
            return [];
        const rates = rows.flatMap(([name, row]) => {
            const value = row[metric];
            return typeof value === 'number' && Number.isFinite(value) ? [{ name, value }] : [];
        });
        if (!rates.length || rates.some(r => r.value < 0 || r.value > 1))
            return [];
        const best = rates.reduce((a, b) => direction * a.value > direction * b.value ? a : b);
        return [{ metric, methods: rates.filter(r => r.value === best.value).map(r => r.name).slice(0, 6),
                observed: best.value, bestPossible: direction === 1 ? 1 : 0,
                maxChangeInPercentagePoints: (direction === 1 ? 1 - best.value : best.value) * 100 }];
    });
    return { pointer, table, nameClues: missingCombinations(names),
        protocol: { source: 'prereg.yaml', support: excerpt(prereg?.support_threshold, 480),
            methodsWithResultRows: matched.slice(0, 14), moreMatches: matched.length > 14 },
        rateLimits: limits.length ? { assumption: '假设这些指标按 0 到 1 记。按列中最优值计算还能改善多少个百分点。请先核对它是否就是原判据指定的对照和分母。', columns: limits.slice(0, 6) } : undefined,
        note: '只列本组有数值的行和列。横线表示没有数值。名称暗示的组合需核对实验设计和别名，不能凭名称断定没有做过。' };
}
async function experimentInfo(root, id, current, pointer, methods) {
    const dir = 'experiments/' + id + '/';
    const warnings = [];
    const verdict = await checked(root, dir + 'verdict.md');
    const front = verdict ? splitFrontmatter(await readFile(verdict, 'utf8')) : null;
    const data = front?.data;
    if (!data || !front?.present || front.errors.length)
        warnings.push('判决缺失或格式有误');
    if (data?.experiment && data.experiment !== id)
        warnings.push('判决中的实验名称与目录不符');
    async function yaml(file) {
        const path = await checked(root, dir + file, file === 'run.yaml');
        if (!path)
            return null;
        try {
            const x = load(await readFile(path, 'utf8'));
            if (mapping(x))
                return x;
        }
        catch { /* Never print YAML excerpts from run commands. */ }
        warnings.push(file + ' 无法解析');
        return null;
    }
    const prereg = await yaml('prereg.yaml');
    if (!prereg)
        warnings.push('未读到预注册');
    if (prereg?.id && prereg.id !== id)
        warnings.push('预注册中的实验名称与目录不符');
    const version = (x) => typeof x === 'number' && Number.isSafeInteger(x) ? x : null;
    const registered = version(prereg?.based_on_plan);
    const judged = version(data?.based_on_plan);
    if (registered !== null && judged !== null && registered !== judged)
        warnings.push('判决和预注册依据的方案版本不同');
    const based = judged ?? registered;
    const run = await yaml('run.yaml');
    const result = dir + 'results.json';
    const outputs = Array.isArray(run?.outputs) ? run.outputs.filter(mapping).filter(o => o.path === result) : [];
    const expected = outputs.length === 1 ? outputs[0].sha256 : null;
    let resultCheck = '运行记录没有唯一可核对的结果指纹';
    let datasetSha256 = null;
    let resultPlan = null;
    let verified;
    const resultPath = await checked(root, result);
    if (!resultPath)
        resultCheck = '结果文件缺失';
    else if (run?.experiment !== id && run?.experiment != null)
        resultCheck = '运行记录中的实验名称与目录不符';
    else if (typeof expected === 'string' && sha256.test(expected)) {
        if ((await lstat(resultPath)).size > MAX_HASH_BYTES)
            resultCheck = '结果文件过大，未核对';
        else {
            // Extract provenance from the same bytes we verified. Never open paths from the manifest.
            const bytes = await readFile(resultPath);
            if (createHash('sha256').update(bytes).digest('hex') !== expected.toLowerCase()) {
                resultCheck = '结果文件与运行记录不符';
            }
            else {
                resultCheck = '结果文件与运行记录一致';
                try {
                    const payload = JSON.parse(bytes.toString('utf8'));
                    if (!mapping(payload) || (payload.experiment != null && payload.experiment !== id)) {
                        warnings.push('结果内容无法对应当前实验');
                    }
                    else {
                        verified = payload;
                        resultPlan = version(payload.based_on_plan);
                        const fingerprint = mapping(payload.data) ? payload.data.dataset_sha256 : null;
                        if (typeof fingerprint === 'string' && sha256.test(fingerprint))
                            datasetSha256 = fingerprint.toLowerCase();
                    }
                }
                catch {
                    warnings.push('结果内容无法解析');
                }
            }
        }
    }
    if (resultPlan !== null && based !== null && resultPlan !== based)
        warnings.push('结果与判决或预注册的方案版本不同');
    if ([based, resultPlan].some(v => v !== null && current !== null && v !== current))
        warnings.push('按原方案解释，当前方案已变化');
    if (run && run.exit_code !== 0)
        warnings.push('运行未成功或缺少退出状态');
    if (pointer && !verified)
        throw Error('无法提取可信对照表，请先用 --experiment 核对结果来源');
    return { id, registered, judged, resultPlan, datasetSha256, question: excerpt(prereg?.question, pointer ? 600 : 260),
        matched: verified && !pointer ? recordedPairs(verified) : undefined,
        comparison: pointer ? methods ? pair(verified, select(verified, pointer), pointer, methods) : compare(verified, pointer, prereg) : undefined,
        verdict: excerpt(data?.verdict, 40), explanation: excerpt(data?.mechanism, 360),
        result, resultCheck, warnings };
}
// Group edits by experiment. A rewritten verdict is not another experiment.
function activity(events) {
    const edits = new Map();
    const runs = new Map();
    const amendments = [];
    for (const e of events) {
        if (e.type === 'plan.amend')
            amendments.push({ ts: e.ts, from: e.data?.from, to: e.data?.to });
        if (e.type === 'run.execute' && typeof e.data?.experiment === 'string') {
            const id = e.data.experiment;
            const row = runs.get(id) ?? { id, attempts: 0, succeeded: 0 };
            row.attempts++;
            if (e.data.exit_code === 0 && !e.data.timed_out)
                row.succeeded++;
            runs.set(id, row);
        }
        for (const file of new Set(e.generated)) {
            const match = experiment.exec(file);
            if (match?.[2] !== 'verdict.md' || e.type !== 'artifact.write')
                continue;
            const id = match[1];
            edits.set(id, { ts: e.ts, generated: [file], writes: (edits.get(id)?.writes ?? 0) + 1 });
        }
    }
    const verdicts = [...edits].sort((a, b) => Date.parse(b[1].ts) - Date.parse(a[1].ts));
    return { verdicts, runs: [...runs.values()], amendments };
}
function sinceTime(value) {
    if (!value || !/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:\d\d)$/.test(value)
        || !Number.isFinite(Date.parse(value)) || new Date(value.slice(0, 10)).toISOString().slice(0, 10) !== value.slice(0, 10))
        throw Error('请给出含时区的起点，例如 2026-12-21T09:00:00+08:00');
    return Date.parse(value);
}
async function overview(root, since, experimentId, pointer, methods) {
    const get = (file) => checked(root, file);
    const project = await get('project.yaml');
    if (!project)
        throw Error('缺少 project.yaml');
    const { stage, id, updated } = load(await readFile(project, 'utf8'));
    if (stage !== 'frame' && stage !== 'prove' && stage !== 'present')
        throw Error('项目阶段无效');
    const plan = await get(PLAN_PATH);
    const front = plan ? splitFrontmatter(await readFile(plan, 'utf8')) : null;
    const version = typeof front?.data.version === 'number' ? front.data.version : null;
    if (experimentId !== undefined)
        return { currentPlan: version, ...await experimentInfo(root, experimentId, version, pointer, methods) };
    const history = await get(LEDGER_PATH) ? await readEvents(root, MAX_LEDGER_READ) : null;
    const warnings = [];
    if (version === null)
        warnings.push('方案缺失或版本无法识别');
    const events = history?.events.filter(e => Number.isFinite(Date.parse(e.ts))) ?? [];
    const incomplete = !history?.exists || history.malformed || !events.length || events.length !== history.total;
    if (incomplete)
        warnings.push('账本缺失或不完整，不能据此确认全部变化');
    if (history && history.total > history.events.length)
        warnings.push('只覆盖账本末尾 ' + history.events.length + ' 条');
    const changes = activity(since === undefined ? events : events.filter(e => Date.parse(e.ts) >= since));
    if (since !== undefined) {
        return { since: new Date(since).toISOString(), currentPlan: version, warnings,
            amendments: changes.amendments, runs: changes.runs,
            verdicts: changes.verdicts.map(([id, edit]) => ({ id, ...edit })) };
    }
    const decisions = await get(RULINGS_PATH) ? await readRulings(root) : null;
    const session = await get(HANDOFF_PATH) ? await readHandoff(root) : null;
    if (decisions?.rulings.some(r => r.source === 'back' && !r.dropped && !r.supersededBy))
        warnings.push('有旧版回退记录待本人核对。请用 ros-rule 查看原话，不沿用旧版派生约束。');
    const h = session?.handoff;
    if (!decisions?.present || decisions.parseErrors)
        warnings.push('裁决记录缺失或无法解析');
    if (!h)
        warnings.push('交接缺失或无法解析');
    const age = h && handoffAge(h, { stage, planVersion: version,
        events: history?.events ?? [], total: history?.total ?? 0 });
    if (age)
        warnings.push(...age.reasons);
    const later = h && history?.events.filter(e => Date.parse(e.ts) > Date.parse(h.at)
        && e.generated?.some(p => p !== HANDOFF_PATH));
    if (later?.length)
        warnings.push('交接后有材料变动，请先核对来源');
    const outdated = !!(incomplete || age?.stale || later?.length || version === null || !h ||
        !Number.isFinite(Date.parse(h.at)) || h.planVersion !== version);
    const recent = changes.verdicts.slice(0, 3);
    const recentExperiments = await Promise.all(recent.map(([id]) => experimentInfo(root, id, version)));
    const datasets = new Map();
    for (const { id, datasetSha256 } of recentExperiments) {
        if (datasetSha256)
            datasets.set(datasetSha256, [...(datasets.get(datasetSha256) ?? []), id]);
    }
    const sharedDatasets = [...datasets.values()].filter(group => group.length > 1);
    if (sharedDatasets.length)
        warnings.push('部分实验记录了相同的数据集指纹。比较方法时可对照，统计独立数据来源时请合并。');
    return {
        'project.yaml': { id, stage, updated },
        [PLAN_PATH]: front && { version, as_of: front.data.as_of, problem: excerpt(front.data.problem),
            claim: excerpt(front.data.claim) },
        [RULINGS_PATH]: decisions && decisions.rulings.filter(isActiveRuling)
            .map(r => ({ scope: r.scope, quote: r.quote })),
        [HANDOFF_PATH]: h ? { at: h.at, plan_version: h.planVersion, stage: h.stage,
            progress: excerpt(handoffProgress(h.text)), open: h.open.slice(0, 4).map(item => excerpt(item, 300)),
            previousSuggestion: outdated ? null : excerpt(h.next) } : null,
        [LEDGER_PATH]: history && recent.map(([, edit]) => edit),
        recentExperiments, sharedDatasets,
        warnings,
    };
}
function offset(value) {
    if (value === undefined)
        return 0;
    if (!/^[1-9]\d{0,7}$/.test(value))
        throw Error('请从 1 开始指定位置');
    return Number(value) - 1;
}
async function paperPath(root, ref) {
    const key = paperKey(ref);
    if (!key || key.length > 210)
        return null;
    return checked(root, 'literature/text/' + key + '.txt', false, true);
}
async function paper(root, ref, start) {
    const path = await paperPath(root, ref);
    if (!path)
        throw Error('缺少可核对的本地文本。先查公开版本，仍缺关键正文时请研究者提供该论文。');
    const text = await readFile(path, 'utf8');
    if (start >= text.length)
        throw Error('起点超出正文或文本为空');
    let end = Math.min(start + 9200, text.length);
    if (end < text.length && /[\uD800-\uDBFF]/.test(text[end - 1]))
        end--;
    return { ref, sha256: createHash('sha256').update(text).digest('hex'), start: start + 1,
        next: end < text.length ? end + 1 : null, text: text.slice(start, end) };
}
// No paths or URLs from a research log are followed. The index is scoped to this
// log and its novelty notes. It does not decide publication or reading status.
async function literature(root, start) {
    const log = await checked(root, 'literature/search-log.yaml');
    const notes = await checked(root, 'literature/novelty.md');
    const survey = await checked(root, 'literature/survey.md');
    const data = log ? load(await readFile(log, 'utf8')) : {};
    if (!mapping(data))
        throw Error('检索记录格式有误');
    const front = async (file) => file ? splitFrontmatter(await readFile(file, 'utf8')).data : {};
    const novelty = await front(notes);
    const baselines = (await front(survey)).baselines;
    const rows = (x) => Array.isArray(x)
        ? x.map(a => typeof a === 'string' ? { ref: a } : a).filter(mapping) : [];
    const included = rows(data.included);
    const queries = rows(data.queries);
    const byKey = new Map();
    const warnings = [];
    if (!log)
        warnings.push('没有检索记录');
    if (data.prior_log || data.prior)
        warnings.push('只统计当前检索记录，未计入更早的轮次');
    for (const entry of [...rows(novelty.neighbors), ...included]) {
        const ref = typeof entry.ref === 'string' ? entry.ref.trim() : '';
        if (!ref || ref.startsWith('literature/'))
            continue;
        const key = paperKey(ref) ?? ref;
        byKey.set(key, { ...byKey.get(key), ...entry });
    }
    const sources = [...new Set([...(Array.isArray(data.sources) ? data.sources : []),
            ...queries.map(x => x.source)].filter(x => typeof x === 'string' && x))];
    if (sources.length && sources.every(s => /^arxiv(?:[- ]api)?$/i.test(s)))
        warnings.push('本轮只记录了 arXiv 检索。按方法和任务另查会议与期刊，逐篇核对发表版本。');
    const items = [...byKey.values()];
    if (start && start >= items.length)
        throw Error('起点超出检索记录');
    const papers = [];
    for (const x of items.slice(start, start + 12)) {
        const ref = String(x.ref).trim();
        const path = await paperPath(root, ref);
        const localText = !!path && (await lstat(path)).size > 0;
        papers.push({ ref: excerpt(ref, 230), title: excerpt(x.title, 190), neighbor: excerpt(x.type, 10),
            loggedDepth: excerpt(x.depth, 24), localText, venueInLog: excerpt(x.venue, 100),
            doiInLog: excerpt(x.doi, 120), needsReading: !localText || x.depth !== 'full' });
    }
    return { sources: sources.slice(0, 20).map(s => excerpt(s, 80)), queries: queries.length,
        included: included.length, loggedFull: included.filter(x => x.depth === 'full').length,
        byOrigin: Object.fromEntries(Object.entries(Object.groupBy(included, row => excerpt(row.source, 80) ?? '未注明'))
            .slice(0, 20).map(([key, rows]) => [key, rows?.length])),
        baselinesInSurvey: Array.isArray(baselines) ? baselines.length : null,
        papers, next: start + papers.length < items.length ? start + papers.length + 1 : null, warnings,
        note: '记录的阅读深度与本地文本分开列出。PDF、旧检索和公开版本需另查。缺关键全文时说明题名、链接和影响判断的具体问题，向研究者索取。' };
}
async function main([dir, file, start, end, ...extra]) {
    if (!dir || (file === '--pair' ? ![2, 3].includes(extra.length) : extra.length))
        throw Error('用法：reader.mjs 材料目录 [文件 [起行 终行 | JSON指针]]');
    const base = resolve(dir);
    if (!(await lstat(base)).isDirectory())
        throw Error('请选择普通目录');
    const root = await realpath(base);
    if (file === undefined)
        return overview(root);
    if (file === '--locate' && end === undefined)
        return locate(root, start);
    if (file === '--rebuild' && end === undefined) {
        const { summary, files } = await inspectRebuild(root);
        if (!start)
            return summary;
        const index = offset(start);
        if (index >= files.length)
            throw Error('起点超过材料数量');
        const items = files.slice(index, index + 32);
        return { items, next: index + items.length < files.length ? index + items.length + 1 : null };
    }
    if (file === '--legacy' && start) {
        const text = await migrationText(root, start);
        const from = offset(end);
        const all = text.split(/\r?\n/);
        if (from >= all.length)
            throw Error('起点超出材料范围');
        const lines = all.slice(from, from + 60);
        while (lines.length > 1 && JSON.stringify(lines).length > 12000)
            lines.pop();
        return { file: start, from: from + 1, lines, next: from + lines.length < all.length ? from + lines.length + 1 : null };
    }
    if (file === '--section' && start && end)
        return section(root, start, end);
    if (file === '--snapshot' && start === undefined) {
        const files = ['project.yaml', PLAN_PATH, HANDOFF_PATH, RULINGS_PATH, 'claims/claims.yaml',
            'evidence/frozen.yaml', LEDGER_PATH];
        const parts = [];
        for (const name of files) {
            const path = await checked(root, name);
            if (path && name === LEDGER_PATH) {
                const lines = (await readFile(path, 'utf8')).split(/\r?\n/).filter(line => {
                    if (!line)
                        return false;
                    try {
                        return JSON.parse(line)?.type !== 'skill.start';
                    }
                    catch {
                        return true;
                    }
                });
                parts.push(createHash('sha256').update(lines.join('\n')).digest('hex'));
            }
            else
                parts.push(path ? createHash('sha256').update(await readFile(path)).digest('hex') : null);
        }
        return { snapshot: createHash('sha256').update(JSON.stringify(parts)).digest('hex') };
    }
    if (file === '--literature' && end === undefined)
        return literature(root, offset(start));
    if (file === '--paper' && start)
        return paper(root, start, offset(end));
    if (file === '--since' && end === undefined)
        return overview(root, sinceTime(start));
    if (file === '--experiment' && start && end === undefined)
        return overview(root, undefined, start);
    if (file === '--compare' && start && end)
        return overview(root, undefined, start, end);
    if (file === '--pair' && start && end)
        return overview(root, undefined, start, end, extra);
    const path = await checked(root, file);
    if (!path)
        throw Error('材料不存在');
    const text = await readFile(path, 'utf8');
    if (file.endsWith('.json') && start?.startsWith('/') && end === undefined) {
        const value = select(JSON.parse(text), start);
        if (value && typeof value === 'object' && JSON.stringify(value, null, 2).length > 13000) {
            const keys = Object.keys(value);
            const children = keys.slice(0, 32).filter(key => key.length <= 120).map(key => {
                const child = value[key];
                const pointer = start + '/' + key.replaceAll('~', '~0').replaceAll('/', '~1');
                return { pointer, entries: child && typeof child === 'object' ? Object.keys(child).length : undefined };
            });
            return { file, pointer: start, indexOnly: true, count: keys.length, children,
                next: '这是字段索引。按子路径读取数值，成组方法用 --compare 实验名 子路径，两种方法用 --pair 实验名 子路径 方法甲 方法乙。' };
        }
        return { file, pointer: start, value };
    }
    const lines = text.split(/\r?\n/);
    const from = Number(start ?? 1);
    const to = Number(end ?? from + 19);
    if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to) || from < 1 || from > lines.length ||
        to < from || to - from >= 60)
        throw Error('请指定有效行号，每次最多 60 行');
    const selected = lines.slice(from - 1, to);
    while (selected.length > 1 && JSON.stringify(selected).length > 12500)
        selected.pop();
    return { file, from, to: from + selected.length - 1, lines: selected,
        continueAt: selected.length < Math.min(lines.length, to) - from + 1 ? from + selected.length : undefined };
}
export async function readMaterial(args) {
    const data = await main(args);
    const result = JSON.stringify(data, null, 2);
    if (result.length > 16000)
        throw Error('内容过长，请缩小行号范围或指定更具体的 JSON 指针');
    return data;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    try {
        console.log(JSON.stringify(await readMaterial(process.argv.slice(2)), null, 2));
    }
    catch (e) {
        console.error(e instanceof Error ? e.message : '材料无法读取');
        process.exitCode = 1;
    }
}
