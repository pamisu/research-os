import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Icon } from './icons.js';
import { PanelCard } from './Dashboard.js';
import { artifactLabel, claimStatusLabel, claimTone, formatMetric, referenceLabel, verdictLabel, verdictTone, } from './labels.js';
/** A complete digest with nothing in it, so a stale host cannot crash the page. */
export const EMPTY_DIGEST = {
    route: { assumptions: [] },
    survey: { baselines: [], metrics: [], unexplained: [], transfers: [] },
    novelty: { neighbors: [], counts: { A: 0, B: 0, C: 0, other: 0 } },
    method: { components: [], sections: [], framework: [] },
    prereg: [],
    paper: { texPresent: false, pdfPresent: false, hasAbstract: false, sections: [], figures: [], claimsMap: [] },
    review: null,
    baselines: [],
};
/**
 * The host sends `digest`; an older host (or a cached bundle during a deploy)
 * does not. Rendering the empty shape keeps the interface readable either way.
 */
export function digestOf(state) {
    return state.digest ?? EMPTY_DIGEST;
}
const METRIC_NAMES = {
    asr: 'ASR（越权执行率）',
    completion: '完成率',
    false_block_per_1k: '每千次误拦',
    auc: 'AUC',
    within_group_asr_gap: '组内 ASR 差',
};
function metricName(key) {
    return METRIC_NAMES[key] ?? key;
}
function clamp(text, limit) {
    const flat = text.replace(/\s+/g, ' ').trim();
    return flat.length <= limit ? flat : `${flat.slice(0, limit)}…`;
}
function claimRows(state) {
    const bag = state.claims;
    return Array.isArray(bag?.claims) ? bag.claims : [];
}
/**
 * 方案在主线里的一句话：优先用 claim，其次 insight，再次第一个组件。
 *
 * 以前这里是"最近一次批准的方法候选"；决策卡删掉后，方案自己就是那句话，
 * 不再需要一个批准动作来让它变成"已选"。
 */
function planHeadline(method) {
    if (method.claim !== undefined)
        return clamp(method.claim, 90);
    if (method.insight !== undefined)
        return clamp(method.insight, 90);
    const first = method.components[0];
    return first === undefined ? undefined : `组件 ${first.id}`;
}
/**
 * Problem → claim → method → experiment → verdict → paper.
 *
 * One line of reading that answers "where is this project, and what is it
 * actually saying" without opening a single file. Numbers come from the same
 * projection the gate reads.
 */
export function Spine({ state }) {
    const claims = claimRows(state);
    const digest = digestOf(state);
    const supported = claims.filter((claim) => claim.status === 'supported').length;
    const refuted = claims.filter((claim) => claim.status === 'refuted' || claim.status === 'invalidated').length;
    const support = state.experiments.filter((experiment) => experiment.verdict?.verdict === 'support').length;
    const refute = state.experiments.filter((experiment) => experiment.verdict?.verdict === 'refute').length;
    const method = planHeadline(digest.method);
    const paper = digest.paper;
    const nodes = [
        {
            key: 'problem',
            label: '问题',
            icon: 'survey',
            head: clamp(digest.route.problem ?? digest.survey.problem ?? '还没写研究问题', 90),
            detail: digest.survey.baselines.length === 0 ? '还没有基线' : `${String(digest.survey.baselines.length)} 个基线要打赢`,
            tone: digest.route.problem === undefined && digest.survey.problem === undefined ? 'empty' : 'done',
        },
        {
            key: 'claim',
            label: '主张',
            icon: 'idea',
            head: claims.length === 0
                ? '还没有主张'
                : clamp(claims[0]?.text ?? '', 96),
            detail: claims.length === 0 ? '立题阶段写入' : `${String(claims.length)} 条 · ${String(supported)} 支持 / ${String(refuted)} 被反驳`,
            tone: claims.length === 0 ? 'empty' : supported > 0 ? 'done' : 'open',
        },
        {
            key: 'method',
            label: '方法',
            icon: 'plan',
            head: method ?? '还没有方案',
            detail: digest.method.components.length === 0
                ? '立题阶段写入'
                : `${String(digest.method.components.length)} 个组件${digest.method.version === undefined ? '' : ` · 方案 v${String(digest.method.version)}`}`,
            tone: method === undefined ? 'empty' : 'done',
        },
        {
            key: 'experiment',
            label: '实验',
            icon: 'experiment',
            head: state.experiments.length === 0
                ? '还没有实验'
                : state.experiments.map((experiment) => `${experiment.id} ${experiment.verdict === undefined ? '待跑' : verdictLabel(experiment.verdict.verdict)}`).join(' · '),
            detail: state.experiments.length === 0 ? '立题阶段写入方案与预注册' : `${String(digest.baselines.length)} 组与基线的直接比较`,
            tone: state.experiments.length === 0 ? 'empty' : 'done',
        },
        {
            key: 'verdict',
            label: '判决',
            icon: 'check',
            head: state.experiments.length === 0 ? '还没有判决' : `${String(support)} 支持 · ${String(refute)} 反驳`,
            detail: digest.review === null ? '还没有评审' : `评审 ${digest.review.verdict ?? '未定'} · ${String(digest.review.answered)}/${String(digest.review.items.length)} 条已回应`,
            tone: state.experiments.length === 0 ? 'empty' : refute > 0 ? 'open' : 'done',
        },
        {
            key: 'paper',
            label: '论文',
            icon: 'writing',
            head: paper.texPresent
                ? `${String(paper.sections.length)} 节 · ${String(paper.figures.length)} 图${paper.words === undefined ? '' : ` · ${String(paper.words)} 词`}`
                : '还没开始写',
            detail: paper.claimsMap.length === 0 ? '还没有主张-章节映射' : `${String(paper.claimsMap.length)} 条主张已落到章节`,
            tone: paper.texPresent ? 'done' : 'empty',
        },
    ];
    return (_jsx("div", { className: "ros-spine", role: "list", "aria-label": "\u7814\u7A76\u4E3B\u7EBF", children: nodes.map((node, index) => (_jsxs("div", { className: `ros-spine-node is-${node.tone}`, role: "listitem", children: [_jsxs("div", { className: "ros-spine-head", children: [_jsx(Icon, { name: node.icon, size: 12 }), node.label] }), _jsx("div", { className: "ros-spine-main", children: node.head }), _jsx("div", { className: "ros-spine-detail", children: node.detail }), index < nodes.length - 1 ? _jsx("span", { className: "ros-spine-link", "aria-hidden": "true" }) : null] }, node.key))) }));
}
/* ── claims × evidence ──────────────────────────────────────────────────── */
function experimentOf(ref) {
    const match = /^experiments\/([a-z0-9][a-z0-9-]*)/.exec(ref);
    if (match?.[1] !== undefined)
        return match[1];
    return /^[a-z0-9][a-z0-9-]{1,63}$/.test(ref) ? ref : null;
}
/**
 * Claim × evidence matrix.
 *
 * Columns are the artefacts that can carry evidence (each experiment, the
 * literature, the paper); a cell is filled only when the claim actually cites
 * that artefact. The last column is the claim's own status, so a mismatch — a
 * supported claim with no filled cell — is visible instead of hidden.
 */
export function ClaimMatrix({ state, limit = 8 }) {
    const claims = claimRows(state);
    const experiments = state.experiments;
    const digest = digestOf(state);
    const neighbors = new Map(digest.novelty.neighbors.map((neighbor) => [neighbor.ref, neighbor]));
    const mapped = new Map(digest.paper.claimsMap.map((entry) => [entry.claim, entry.sections]));
    if (claims.length === 0) {
        return _jsxs("div", { className: "ros-empty-line", children: [_jsx(Icon, { name: "idea", size: 13 }), "\u8FD8\u6CA1\u6709\u4E3B\u5F20\u3002\u7ACB\u9898\u9636\u6BB5\u4F1A\u5199 claims/claims.yaml\u3002"] });
    }
    const cellsOf = (claim) => {
        const cells = {};
        for (const experiment of experiments)
            cells[experiment.id] = 'none';
        cells['文献'] = 'none';
        cells['论文'] = 'none';
        for (const evidence of claim.evidence ?? []) {
            const ref = evidence.ref ?? '';
            if (evidence.kind === 'experiment') {
                const id = experimentOf(ref);
                if (id === null)
                    continue;
                const experiment = experiments.find((item) => item.id === id);
                const mark = experiment?.verdict === undefined
                    ? 'pending'
                    : experiment.verdict.verdict === 'support'
                        ? 'support'
                        : experiment.verdict.verdict === 'refute'
                            ? 'refute'
                            : 'pending';
                cells[id] = mark;
            }
            else if (ref.startsWith('literature/') || ref.startsWith('arxiv:') || /^\d{4}\.\d{4,5}$/.test(ref)) {
                cells['文献'] = 'pending';
            }
            else if (ref.startsWith('paper/')) {
                cells['论文'] = mapped.has(claim.id ?? '') ? 'support' : 'pending';
            }
        }
        return cells;
    };
    const shown = claims.slice(0, limit);
    const columns = [...experiments.map((experiment) => experiment.id), '文献', '论文'];
    return (_jsxs("div", { className: "ros-matrix-wrap", children: [_jsxs("table", { className: "ros-matrix", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { className: "ros-matrix-claim", children: "\u4E3B\u5F20" }), columns.map((column) => {
                                    const experiment = experiments.find((item) => item.id === column);
                                    return (_jsxs("th", { title: experiment?.verdict === undefined ? column : verdictLabel(experiment.verdict.verdict), children: [column, experiment === undefined ? null : (_jsx("span", { className: `ros-matrix-col is-${verdictTone(experiment.verdict?.verdict)}`, children: experiment.verdict === undefined ? '待跑' : verdictLabel(experiment.verdict.verdict) }))] }, column));
                                }), _jsx("th", { children: "\u72B6\u6001" })] }) }), _jsx("tbody", { children: shown.map((claim, index) => {
                            const cells = cellsOf(claim);
                            const tone = claimTone(claim.status);
                            return (_jsxs("tr", { children: [_jsxs("th", { className: "ros-matrix-claim", title: claim.text, children: [_jsx("code", { children: claim.id ?? `c${String(index + 1)}` }), _jsx("span", { children: clamp(claim.text ?? '（未写主张）', 46) })] }), columns.map((column) => {
                                        const mark = cells[column] ?? 'none';
                                        const type = column === '文献'
                                            ? (claim.evidence ?? []).map((evidence) => neighbors.get(evidence.ref ?? '')?.type).find((value) => value !== undefined)
                                            : undefined;
                                        return (_jsx("td", { className: `ros-cell is-${mark}`, children: _jsx("span", { "aria-label": mark === 'none' ? '无证据' : mark === 'support' ? '支持' : mark === 'refute' ? '反驳' : '待验证', children: mark === 'none' ? '·' : mark === 'support' ? '✓' : mark === 'refute' ? '✗' : type ?? '○' }) }, column));
                                    }), _jsx("td", { children: _jsx("span", { className: `ros-mini-badge is-${tone}`, children: claimStatusLabel(claim.status) }) })] }, claim.id ?? String(index)));
                        }) })] }), _jsxs("div", { className: "ros-matrix-foot", children: ["\u683C\u5B50\u53EA\u8868\u793A\u300C\u8FD9\u6761\u4E3B\u5F20\u5F15\u7528\u4E86\u8FD9\u4EFD\u6750\u6599\u300D\uFF0C\u4E0D\u8868\u793A\u6750\u6599\u672C\u8EAB\u6210\u7ACB\uFF1B\u2713 \u53D6\u81EA\u8BE5\u5B9E\u9A8C\u81EA\u5DF1\u7684\u5224\u51B3\u3002", claims.length > shown.length ? ` 只显示前 ${String(shown.length)} 条，其余在「证据」页。` : ''] })] }));
}
/* ── metrics ────────────────────────────────────────────────────────────── */
/** Ours versus the baseline recorded in the same results.json, with the delta. */
export function BaselineBars({ pairs, experiments }) {
    if (pairs.length === 0) {
        return (_jsxs("div", { className: "ros-empty-line", children: [_jsx(Icon, { name: "experiment", size: 13 }), "\u8FD8\u6CA1\u6709\u300C\u6211\u4EEC vs \u57FA\u7EBF\u300D\u7684\u6210\u5BF9\u6570\u5B57\u3002\u5728 results.json \u7684 metrics \u91CC\u540C\u65F6\u5199 `asr` \u4E0E `baseline_asr`\uFF0C\u8FD9\u91CC\u4F1A\u81EA\u52A8\u6210\u5BF9\u6BD4\u8F83\u3002"] }));
    }
    return (_jsxs("div", { className: "ros-deltas", children: [pairs.map((pair) => {
                const max = Math.max(pair.baseline, pair.ours) * 1.15 || 1;
                const key = `${pair.experiment}-${pair.metric}`;
                const down = pair.delta < 0;
                return (_jsxs("div", { className: "ros-delta", children: [_jsxs("div", { className: "ros-delta-head", children: [_jsx("span", { className: "ros-delta-name", children: metricName(pair.metric) }), _jsx("span", { className: "ros-delta-exp", children: pair.experiment }), _jsxs("span", { className: `ros-delta-chip is-${down ? 'down' : 'up'}`, children: [down ? '↓' : '↑', " ", Math.abs(pair.delta).toFixed(1), pair.unit === 'pp' ? 'pp' : ''] })] }), _jsxs("div", { className: "ros-delta-row", children: [_jsx("span", { className: "ros-delta-tag", children: "\u57FA\u7EBF" }), _jsx("span", { className: "ros-delta-track", children: _jsx("span", { className: "ros-delta-fill is-baseline", style: { width: `${(pair.baseline / max) * 100}%` } }) }), _jsx("span", { className: "ros-delta-value", children: formatMetric(pair.baseline) })] }), _jsxs("div", { className: "ros-delta-row", children: [_jsx("span", { className: "ros-delta-tag", children: "\u6211\u4EEC" }), _jsx("span", { className: "ros-delta-track", children: _jsx("span", { className: "ros-delta-fill is-ours", style: { width: `${(pair.ours / max) * 100}%` } }) }), _jsx("span", { className: "ros-delta-value", children: formatMetric(pair.ours) })] })] }, key));
            }), _jsxs("div", { className: "ros-delta-foot", children: ["\u5DEE\u503C\u53EA\u505A\u7B97\u672F\uFF0C\u4E0D\u5224\u65AD\u597D\u574F\uFF1A\u540C\u4E00\u4E2A\u6307\u6807\u8D8A\u4F4E\u8D8A\u597D\u8FD8\u662F\u8D8A\u9AD8\u8D8A\u597D\uFF0C\u7531\u9884\u6CE8\u518C\u91CC\u7684\u6307\u6807\u5B9A\u4E49\u51B3\u5B9A\u3002", ' ', "\u5206\u6BCD\uFF1A", experiments.filter((experiment) => Object.keys(experiment.denominators).length > 0).map((experiment) => `${experiment.id} ${Object.entries(experiment.denominators).map(([key, value]) => `${key} ${String(value)}`).join('/')}`).join('；') || '未记录'] })] }));
}
/** Per-fold values: a strip of dots, so "五个折方向一致" is checkable by eye. */
export function FoldStrips({ experiments }) {
    const withFolds = experiments.filter((experiment) => experiment.perFold.length > 0);
    if (withFolds.length === 0) {
        return _jsxs("div", { className: "ros-empty-line", children: [_jsx(Icon, { name: "experiment", size: 13 }), "\u8FD8\u6CA1\u6709\u9010\u6298\u6570\u5B57\u3002results.json \u91CC\u52A0 `per_fold: [...]` \u540E\u8FD9\u91CC\u4F1A\u753B\u51FA\u79BB\u6563\u5EA6\u3002"] });
    }
    return (_jsx("div", { className: "ros-folds", children: withFolds.map((experiment) => {
            const values = experiment.perFold;
            const min = Math.min(...values);
            const max = Math.max(...values);
            const span = max - min || 1;
            const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
            return (_jsxs("div", { className: "ros-fold", children: [_jsxs("div", { className: "ros-fold-head", children: [_jsx("b", { children: experiment.id }), _jsxs("span", { children: [String(values.length), " \u6298", experiment.foldSplit === '' ? '' : ` · ${experiment.foldSplit}`] }), _jsxs("span", { children: ["\u5747\u503C ", formatMetric(mean)] }), _jsxs("span", { children: ["\u6781\u5DEE ", formatMetric(max - min)] })] }), _jsxs("div", { className: "ros-fold-track", children: [_jsx("span", { className: "ros-fold-mean", style: { left: `${((mean - min) / span) * 100}%` } }), values.map((value, index) => (_jsx("span", { className: "ros-fold-dot", style: { left: `${((value - min) / span) * 100}%` }, title: `折 ${String(index + 1)}：${formatMetric(value)}` }, `${experiment.id}-${String(index)}`)))] }), _jsxs("div", { className: "ros-fold-range", children: [_jsx("span", { children: formatMetric(min) }), _jsx("span", { children: formatMetric(max) })] })] }, experiment.id));
        }) }));
}
/* ── novelty ────────────────────────────────────────────────────────────── */
const QUADRANTS = [
    { key: 'C', label: '异问题 · 同方法', note: '同一接缝，不同用法' },
    { key: 'A', label: '同问题 · 同方法', note: '已被解决，要说明还剩什么' },
    { key: 'D', label: '异问题 · 异方法', note: '不相干' },
    { key: 'B', label: '同问题 · 异方法', note: '可借口径，不能借结论' },
];
/** The A/B/C enum is already a 2×2 position, so draw it as one. */
export function NoveltyMap({ novelty }) {
    const total = novelty.neighbors.length;
    if (total === 0) {
        return _jsxs("div", { className: "ros-empty-line", children: [_jsx(Icon, { name: "novelty", size: 13 }), "\u8FD8\u6CA1\u6709\u6700\u8FD1\u90BB\u3002\u67E5\u65B0\u9636\u6BB5\u5728 literature/novelty.md \u7684 frontmatter \u91CC\u5199 neighbors\u3002"] });
    }
    return (_jsxs("div", { className: "ros-novelty", children: [_jsx("div", { className: "ros-quad", children: QUADRANTS.map((quadrant) => {
                    const items = novelty.neighbors.filter((neighbor) => neighbor.type === quadrant.key);
                    return (_jsxs("div", { className: `ros-quad-cell is-${quadrant.key.toLowerCase()}${items.length === 0 ? ' is-empty' : ''}`, children: [_jsxs("div", { className: "ros-quad-head", children: [_jsx("b", { children: quadrant.label }), _jsx("span", { children: quadrant.note })] }), _jsxs("div", { className: "ros-quad-dots", children: [items.map((item, index) => (_jsx("span", { className: "ros-quad-dot", title: `${item.ref}：${item.delta}`, children: item.ref.replace(/^arxiv:/, '') }, `${item.ref}-${String(index)}`))), items.length === 0 ? _jsx("span", { className: "ros-quad-none", children: "\u2014" }) : null] })] }, quadrant.key));
                }) }), _jsxs("div", { className: "ros-novelty-counts", children: [['A', 'B', 'C'].map((type) => (_jsxs("span", { className: `ros-type is-${type.toLowerCase()}`, children: [type, " ", novelty.counts[type]] }, type))), _jsx("span", { className: "ros-novelty-note", children: "\u6A2A\u8F74\uFF1A\u95EE\u9898\u662F\u5426\u76F8\u540C \u00B7 \u7EB5\u8F74\uFF1A\u65B9\u6CD5\u662F\u5426\u76F8\u540C\u3002\u4F4D\u7F6E\u7531 novelty.md \u91CC\u6BCF\u6761\u90BB\u5C45\u7684 type \u51B3\u5B9A\u3002" })] })] }));
}
/** Neighbour rows: what each one forces us to say, and what would kill our delta. */
export function NeighborList({ novelty, literature }) {
    if (novelty.neighbors.length === 0)
        return null;
    return (_jsx("div", { className: "ros-neighbors-new", children: novelty.neighbors.map((neighbor, index) => (_jsxs("div", { className: "ros-neighbor-new", children: [_jsxs("div", { className: "ros-neighbor-head", children: [_jsx("span", { className: `ros-type is-${neighbor.type.toLowerCase()}`, children: neighbor.type }), _jsx("b", { className: "ros-neighbor-ref-new", children: referenceLabel(neighbor.ref, literature.entries) }), _jsx("code", { children: neighbor.ref })] }), neighbor.solvedBy === undefined ? null : (_jsxs("div", { className: "ros-neighbor-line is-blocking", children: [_jsx("span", { children: "\u4E3A\u4EC0\u4E48\u5DF2\u7ECF\u88AB\u89E3\u51B3" }), neighbor.solvedBy] })), neighbor.blocking === undefined ? null : (_jsxs("div", { className: "ros-neighbor-line is-blocking", children: [_jsx("span", { children: "\u963B\u65AD\u6027\u8BC1\u636E" }), neighbor.blocking] })), _jsxs("div", { className: "ros-neighbor-line", children: [_jsx("span", { children: "\u6211\u4EEC\u7684\u5DEE\u522B" }), neighbor.delta || '未写'] }), _jsxs("div", { className: "ros-neighbor-line is-falsifier", children: [_jsx("span", { children: "\u4EC0\u4E48\u80FD\u63A8\u7FFB" }), neighbor.falsifier || '未写'] })] }, `${neighbor.ref}-${String(index)}`))) }));
}
/* ── method ─────────────────────────────────────────────────────────────── */
/**
 * The mechanism, left to right.
 *
 * Rendered only when method.md declares a ```framework block; otherwise the
 * caller shows the section outline. A diagram the file does not contain would
 * be a drawing of my assumptions, not of the project.
 */
export function FrameworkDiagram({ steps }) {
    if (steps.length === 0)
        return null;
    return (_jsx("div", { className: "ros-flow", role: "img", "aria-label": `方法框架，共 ${String(steps.length)} 步`, children: steps.map((step, index) => (_jsxs("div", { className: "ros-flow-step", children: [_jsx("span", { className: "ros-flow-index", children: String(index + 1) }), _jsx("b", { children: step.label }), step.note === undefined ? null : _jsx("small", { children: step.note }), index < steps.length - 1 ? _jsx("span", { className: "ros-flow-arrow", "aria-hidden": "true" }) : null] }, `${step.label}-${String(index)}`))) }));
}
/**
 * 方案正文：洞察、挑战/组件、各节摘要。
 *
 * 每个组件必须写"去掉它就失败"的输入；没有反例的组件就是个愿望，所以反例
 * 与组件并排显示。旧版这里是"方法候选阶梯 + 你选的哪个"，那个"选"是决策卡
 * 的一部分，已经不存在了。
 */
export function PlanSheet({ method }) {
    const empty = method.claim === undefined && method.insight === undefined && method.components.length === 0;
    if (empty) {
        return _jsxs("div", { className: "ros-empty-line", children: [_jsx(Icon, { name: "plan", size: 13 }), "\u8FD8\u6CA1\u6709\u65B9\u6848\u3002\u7ACB\u9898\u9636\u6BB5\u5199 plan.md\uFF1A\u95EE\u9898\u3001\u4E3B\u5F20\u3001\u6D1E\u5BDF\u3001\u6311\u6218\u4E0E\u7EC4\u4EF6\u3002"] });
    }
    return (_jsxs("div", { className: "ros-method", children: [method.claim === undefined ? null : _jsx("p", { className: "ros-route-claim", children: method.claim }), method.insight === undefined ? null : (_jsxs("div", { className: "ros-brief-row", children: [_jsx("span", { children: "\u6D1E\u5BDF" }), _jsx("div", { children: method.insight })] })), method.components.length === 0 ? (_jsxs("div", { className: "ros-empty-line", children: [_jsx(Icon, { name: "alert", size: 13 }), "\u8FD8\u6CA1\u6709\u7EC4\u4EF6\uFF1A\u65B9\u6848\u91CC\u6CA1\u6709\u80FD\u88AB\u53CD\u4F8B\u6253\u4E2D\u7684\u4E1C\u897F\u3002"] })) : (_jsx("ol", { className: "ros-ladder", children: method.components.map((component) => (_jsxs("li", { className: "ros-ladder-row is-chosen", children: [_jsx("span", { className: "ros-ladder-rank", children: "\u7EC4\u4EF6" }), _jsxs("div", { className: "ros-ladder-body", children: [_jsx("b", { children: component.id }), component.motivatedBy === undefined ? null : _jsxs("p", { children: ["\u5BF9\u5E94\u6311\u6218\uFF1A", component.motivatedBy] }), _jsx("div", { className: "ros-ladder-meta", children: component.counterexample === undefined
                                        ? _jsx("span", { className: "ros-is-warn", children: "\u7F3A\u53CD\u4F8B\uFF1A\u8BF4\u4E0D\u51FA\u4EC0\u4E48\u8F93\u5165\u80FD\u8BA9\u5B83\u5931\u8D25" })
                                        : _jsxs("span", { children: ["\u53CD\u4F8B ", component.counterexample] }) })] })] }, component.id))) })), method.sections.length === 0 ? null : (_jsx("div", { className: "ros-method-sections", children: method.sections.map((section) => (_jsxs("div", { className: "ros-method-section", children: [_jsx("b", { children: section.title }), _jsx("p", { children: clamp(section.text, 160) })] }, section.title))) }))] }));
}
/* ── prereg ─────────────────────────────────────────────────────────────── */
/** Everything a prereg promises, in the order a reader checks it. */
export function PreregSheet({ prereg }) {
    if (prereg.length === 0) {
        return _jsxs("div", { className: "ros-empty-line", children: [_jsx(Icon, { name: "plan", size: 13 }), "\u8FD8\u6CA1\u6709\u9884\u6CE8\u518C\u3002\u8BA1\u5212\u9636\u6BB5\u4E3A\u6BCF\u4E2A\u5B9E\u9A8C\u5199\u4E00\u4EFD\uFF0C\u5199\u597D\u4F1A\u51BB\u7ED3\u54C8\u5E0C\u3002"] });
    }
    return (_jsx("div", { className: "ros-preregs", children: prereg.map((record) => (_jsxs("div", { className: "ros-prereg", children: [_jsxs("div", { className: "ros-prereg-head", children: [_jsx("b", { children: record.id }), record.status === undefined ? null : _jsx("span", { className: "ros-mini-badge is-pass", children: record.status === 'approved' ? '已批准' : record.status }), record.frozen === undefined ? null : _jsxs("code", { title: "\u51BB\u7ED3\u54C8\u5E0C\u7684\u524D 12 \u4F4D", children: ["#", record.frozen] })] }), record.question === undefined ? null : _jsx("p", { className: "ros-prereg-q", children: record.question }), record.hypothesis === undefined ? null : (_jsxs("div", { className: "ros-prereg-line", children: [_jsx("span", { children: "\u5047\u8BBE" }), record.hypothesis] })), record.predictions.length === 0 ? null : (_jsxs("div", { className: "ros-prereg-line", children: [_jsx("span", { children: "\u53EF\u5224\u4F2A\u7684\u9884\u6D4B" }), _jsx("ul", { children: record.predictions.map((prediction) => _jsx("li", { children: prediction }, prediction)) })] })), _jsxs("div", { className: "ros-prereg-grid", children: [record.support === undefined ? null : _jsxs("div", { children: [_jsx("span", { children: "\u652F\u6301\u9608\u503C" }), record.support] }), record.failure === undefined ? null : _jsxs("div", { children: [_jsx("span", { children: "\u5931\u8D25\u9608\u503C" }), record.failure] }), record.stop === undefined ? null : _jsxs("div", { children: [_jsx("span", { children: "\u505C\u6B62\u6761\u4EF6" }), record.stop] }), record.budget === undefined ? null : _jsxs("div", { children: [_jsx("span", { children: "\u9884\u7B97" }), record.budget] })] }), _jsxs("div", { className: "ros-prereg-foot", children: [record.baselines.length === 0 ? null : _jsxs("span", { children: ["\u57FA\u7EBF ", record.baselines.join(' / ')] }), record.metrics.length === 0 ? null : _jsxs("span", { children: ["\u6307\u6807 ", record.metrics.join(' / ')] }), record.dataName === undefined ? null : _jsxs("span", { children: ["\u6570\u636E ", record.dataName, record.dataSize === undefined ? '' : ` · ${record.dataSize}`] })] })] }, record.id))) }));
}
/* ── literature funnel ──────────────────────────────────────────────────── */
/** Query → hits → screened → included: the shape of the search, not its file. */
export function SearchFunnel({ literature }) {
    const log = literature.searchLog;
    if (!log.present) {
        return _jsxs("div", { className: "ros-empty-line", children: [_jsx(Icon, { name: "novelty", size: 13 }), "\u8FD8\u6CA1\u6709\u68C0\u7D22\u8BB0\u5F55\uFF08literature/search-log.yaml\uFF09\u3002"] });
    }
    const steps = [
        { label: '检索式', value: log.queries },
        { label: '命中', value: log.hits },
        { label: '粗筛', value: log.screened ?? log.hits },
        { label: '精读', value: log.included },
        { label: '排除', value: log.excluded ?? 0 },
    ];
    const max = Math.max(...steps.map((step) => step.value), 1);
    return (_jsx("div", { className: "ros-funnel", children: steps.map((step) => (_jsxs("div", { className: "ros-funnel-row", children: [_jsx("span", { className: "ros-funnel-label", children: step.label }), _jsx("span", { className: "ros-funnel-track", children: _jsx("span", { className: `ros-funnel-fill${step.label === '排除' ? ' is-muted' : ''}`, style: { width: `${Math.max(2, (step.value / max) * 100)}%` } }) }), _jsx("span", { className: "ros-funnel-value", children: step.value })] }, step.label))) }));
}
/* ── paper ──────────────────────────────────────────────────────────────── */
/**
 * Which claim is declared to live in which section.
 *
 * The columns are the labels `paper/claims-map.yaml` itself declares, not the
 * `\section{}` titles: the map is a conceptual index, and a project may label a
 * claim with "experiments" while the heading reads "实验". Labels that match no
 * heading (and no abstract) are reported, because a mapping into a section that
 * does not exist is a defect worth seeing.
 */
export function PaperCoverage({ paper, state }) {
    const claims = claimRows(state);
    if (!paper.texPresent) {
        return _jsxs("div", { className: "ros-empty-line", children: [_jsx(Icon, { name: "writing", size: 13 }), "\u8FD8\u6CA1\u6709 paper/main.tex\u3002"] });
    }
    const labels = [];
    for (const entry of paper.claimsMap) {
        for (const section of entry.sections) {
            if (!labels.includes(section))
                labels.push(section);
        }
    }
    const headingOf = (label) => {
        const token = label.toLowerCase();
        if (token === 'abstract' || token === '摘要')
            return paper.hasAbstract;
        return paper.sections.some((section) => section.toLowerCase() === token);
    };
    const orphans = labels.filter((label) => !headingOf(label));
    const rows = claims.filter((claim) => (claim.id ?? '') !== '');
    if (labels.length === 0) {
        return _jsxs("div", { className: "ros-empty-line", children: [_jsx(Icon, { name: "writing", size: 13 }), "claims-map.yaml \u8FD8\u6CA1\u6709\u628A\u4E3B\u5F20\u6620\u5C04\u5230\u7AE0\u8282\u3002"] });
    }
    return (_jsxs("div", { className: "ros-coverage", children: [_jsxs("div", { className: "ros-coverage-head", children: [_jsxs("span", { children: [String(paper.sections.length), " \u8282 \u00B7 ", String(paper.claimsMap.length), " \u6761\u4E3B\u5F20\u5DF2\u6620\u5C04 \u00B7 ", String(labels.length), " \u4E2A\u6807\u7B7E"] }), _jsx("span", { children: paper.pdfPresent ? 'PDF 已编译' : 'PDF 未生成' })] }), _jsxs("div", { className: "ros-coverage-grid", style: { gridTemplateColumns: `minmax(120px, 1fr) repeat(${String(labels.length)}, minmax(0, 1fr))` }, children: [_jsx("span", { className: "ros-coverage-corner" }), labels.map((label) => (_jsx("span", { className: `ros-coverage-col${headingOf(label) ? '' : ' is-orphan'}`, title: headingOf(label) ? '' : '正文里没有对应的 section', children: label }, label))), rows.map((claim) => {
                        const mapped = new Set(paper.claimsMap.find((entry) => entry.claim === claim.id)?.sections ?? []);
                        return [
                            _jsxs("span", { className: "ros-coverage-row", children: [_jsx("code", { children: claim.id }), _jsx("span", { className: `ros-mini-badge is-${claimTone(claim.status)}`, children: claimStatusLabel(claim.status) })] }, `${claim.id ?? ''}-label`),
                            ...labels.map((label) => (_jsx("span", { className: `ros-coverage-cell${mapped.has(label) ? ' is-hit' : ''}`, title: mapped.has(label) ? `${claim.id} 声明出现在「${label}」` : '' }, `${claim.id ?? ''}-${label}`))),
                        ];
                    })] }), _jsxs("div", { className: "ros-coverage-foot", children: ["\u884C\u662F\u4E3B\u5F20\uFF0C\u5217\u662F claims-map \u58F0\u660E\u7684\u7AE0\u8282\u6807\u7B7E\u3002\u6807\u7B7E\u53EA\u8BF4\u660E\u300C\u5199\u5728\u90A3\u4E00\u8282\u300D\uFF0C\u4E0D\u8BF4\u660E\u5B83\u88AB\u652F\u6301\u3002", ' ', "\u6B63\u6587\u6807\u9898\uFF1A", paper.sections.length === 0 ? '（没有 \section）' : paper.sections.join(' · '), orphans.length === 0 ? '' : ` —— ${orphans.join('、')} 在正文里找不到对应章节。`] })] }));
}
/** Figures with the caption the paper gives them, falling back to the file name. */
export function FigureWall({ files, paper, imageSrc, onFile }) {
    const images = files.filter((file) => /\.(png|jpe?g|webp|gif|svg)$/i.test(file.path));
    if (images.length === 0) {
        return _jsxs("div", { className: "ros-empty-line", children: [_jsx(Icon, { name: "image", size: 13 }), "\u8FD8\u6CA1\u6709\u56FE\u3002\u5B9E\u9A8C\u51FA\u56FE\u6216\u8BBA\u6587\u63D2\u56FE\u540E\u4F1A\u51FA\u73B0\u5728\u8FD9\u91CC\uFF0C\u5E76\u5E26\u4E0A\u56FE\u6CE8\u3002"] });
    }
    // LaTeX writes \includegraphics without the extension, so compare stems.
    const stem = (value) => (value.split('/').filter(Boolean).at(-1) ?? value).replace(/\.[a-z0-9]+$/i, '');
    const captionOf = (path) => {
        const found = paper.figures.find((figure) => stem(figure.path) === stem(path) || figure.path === path);
        return found?.caption === '' ? undefined : found?.caption;
    };
    return (_jsx("div", { className: "ros-wall", children: images.map((file) => {
            const caption = captionOf(file.path);
            return (_jsxs("button", { type: "button", className: "ros-wall-card", onClick: () => { onFile(file); }, title: file.path, children: [_jsx("span", { className: "ros-wall-img", children: _jsx("img", { src: imageSrc(file), alt: artifactLabel(file.path), loading: "lazy" }) }), _jsxs("span", { className: "ros-wall-body", children: [_jsx("span", { className: "ros-wall-title", children: file.path.split('/').filter(Boolean).at(-1) ?? file.path }), _jsx("span", { className: "ros-wall-caption", children: caption ?? '还没有图注' })] })] }, file.path));
        }) }));
}
/* ── review ─────────────────────────────────────────────────────────────── */
/** Every reviewer issue against the response that claims to answer it. */
export function ReviewMatrix({ review }) {
    if (review.items.length === 0) {
        return _jsxs("div", { className: "ros-empty-line", children: [_jsx(Icon, { name: "rebuttal", size: 13 }), "\u8FD9\u4E00\u8F6E\u8FD8\u6CA1\u6709\u9010\u6761\u95EE\u9898\u3002"] });
    }
    const tone = review.verdict === 'PASS' ? 'pass' : review.verdict === 'FAIL' ? 'fail' : 'pending';
    return (_jsxs("div", { className: "ros-review", children: [_jsxs("div", { className: "ros-review-head", children: [_jsxs("span", { className: `ros-mini-badge is-${tone}`, children: ["\u8BC4\u5BA1 ", review.verdict ?? '未定'] }), _jsxs("span", { children: [review.round, " \u00B7 ", String(review.roles.length), " \u4F4D\u8BC4\u5BA1 \u00B7 ", String(review.answered), "/", String(review.items.length), " \u6761\u5DF2\u56DE\u5E94"] })] }), review.roles.length === 0 ? null : (_jsx("div", { className: "ros-review-roles", children: review.roles.map((role) => (_jsxs("span", { className: "ros-review-role", children: [role.role, _jsx("b", { children: role.score === undefined ? role.verdict : `${role.verdict} · ${String(role.score)}/10` })] }, role.role))) })), review.objection === undefined ? null : (_jsxs("div", { className: "ros-review-objection", children: [_jsx("span", { children: "\u6700\u5F3A\u53CD\u5BF9\u610F\u89C1" }), review.objection] })), _jsx("div", { className: "ros-review-rows", children: review.items.map((item) => (_jsxs("div", { className: `ros-review-row${item.response === undefined ? ' is-open' : ''}`, children: [_jsx("span", { className: "ros-review-id", children: item.id }), _jsx("span", { className: `ros-review-sev is-${item.severity}`, children: item.severity === 'major' ? '主要' : '次要' }), _jsxs("div", { className: "ros-review-text", children: [_jsx("b", { children: item.text }), _jsx("p", { children: item.response ?? '还没有回应' })] }), _jsx("span", { className: `ros-review-state is-${item.response === undefined ? 'open' : 'done'}`, children: item.response === undefined ? '未回应' : item.action ?? '已回应' })] }, item.id))) })] }));
}
/* ── small containers ───────────────────────────────────────────────────── */
export function StorySection({ title, count, note, children }) {
    return (_jsx(PanelCard, { title: title, ...(count === undefined ? {} : { count }), ...(note === undefined ? {} : { action: _jsx("span", { className: "ros-card-note", children: note }) }), children: children }));
}
/* ── survey & route card ────────────────────────────────────────────────── */
/** What the survey actually established: problem, baselines, metrics, open anomaly. */
export function SurveyBrief({ survey, literature }) {
    const empty = survey.problem === undefined && survey.baselines.length === 0 && survey.unexplained.length === 0;
    if (empty) {
        return _jsxs("div", { className: "ros-empty-line", children: [_jsx(Icon, { name: "survey", size: 13 }), "\u8FD8\u6CA1\u6709\u8C03\u7814\u8BB0\u5F55\uFF08literature/survey.md \u7684 frontmatter\uFF09\u3002"] });
    }
    return (_jsxs("div", { className: "ros-brief", children: [survey.problem === undefined ? null : (_jsxs("div", { className: "ros-brief-row", children: [_jsx("span", { children: "\u8981\u89E3\u51B3\u7684\u95EE\u9898" }), _jsx("div", { children: survey.problem })] })), survey.baselines.length === 0 ? null : (_jsxs("div", { className: "ros-brief-row", children: [_jsx("span", { children: "\u5FC5\u987B\u6253\u8D62\u7684\u57FA\u7EBF" }), _jsx("div", { className: "ros-brief-list", children: survey.baselines.map((item) => _jsx("span", { className: "ros-brief-tag", children: item }, item)) })] })), survey.metrics.length === 0 ? null : (_jsxs("div", { className: "ros-brief-row", children: [_jsx("span", { children: "\u62A5\u54EA\u4E9B\u6307\u6807" }), _jsx("div", { className: "ros-brief-list", children: survey.metrics.map((item) => _jsx("span", { className: "ros-brief-tag", children: item }, item)) })] })), survey.unexplained.length === 0 ? null : (_jsxs("div", { className: "ros-brief-row", children: [_jsx("span", { children: "\u8FD8\u6CA1\u89E3\u91CA\u7684\u73B0\u8C61" }), _jsx("div", { children: survey.unexplained.map((item) => _jsx("p", { className: "ros-brief-para", children: item }, item)) })] })), survey.transfers.length === 0 ? null : (_jsxs("div", { className: "ros-brief-row", children: [_jsx("span", { children: "\u53EF\u79FB\u690D\u5230\u54EA\u91CC" }), _jsx("div", { className: "ros-brief-list", children: survey.transfers.map((item) => _jsx("span", { className: "ros-brief-tag", children: item }, item)) })] })), literature.queries.length === 0 ? null : (_jsxs("div", { className: "ros-brief-row", children: [_jsx("span", { children: "\u68C0\u7D22\u8FC7\u7684\u8BCD" }), _jsx("div", { className: "ros-brief-list", children: literature.queries.map((query) => _jsx("code", { className: "ros-quad-dot", children: query }, query)) })] }))] }));
}
/**
 * 方案梗概：我们主张什么、什么会让我们停。
 *
 * 数据来自 plan.md（旧项目还有 route-card.md，读的时候优先旧文件）。它曾经是
 * "决策面"，现在只是方案的第一屏。
 */
export function RouteCard({ route }) {
    if (route.claim === undefined && route.problem === undefined) {
        return _jsxs("div", { className: "ros-empty-line", children: [_jsx(Icon, { name: "idea", size: 13 }), "\u8FD8\u6CA1\u6709\u65B9\u6848\u3002\u7ACB\u9898\u9636\u6BB5\u5199 plan.md\uFF1A\u95EE\u9898\u3001\u4E3B\u5F20\u3001\u5224\u636E\u4E0E\u9884\u7B97\u3002"] });
    }
    return (_jsxs("div", { className: "ros-brief", children: [route.claim === undefined ? null : _jsx("p", { className: "ros-route-claim", children: route.claim }), _jsxs("div", { className: "ros-route-grid", children: [route.support === undefined ? null : _jsxs("div", { className: "ros-route-cell", children: [_jsx("span", { children: "\u6210\u7ACB\u7684\u95E8\u69DB" }), _jsx("b", { children: route.support })] }), route.failure === undefined ? null : _jsxs("div", { className: "ros-route-cell", children: [_jsx("span", { children: "\u5931\u8D25\u7684\u95E8\u69DB" }), _jsx("b", { children: route.failure })] }), route.stop === undefined ? null : _jsxs("div", { className: "ros-route-cell", children: [_jsx("span", { children: "\u4EC0\u4E48\u65F6\u5019\u505C" }), _jsx("b", { children: route.stop })] }), route.budget === undefined ? null : _jsxs("div", { className: "ros-route-cell", children: [_jsx("span", { children: "\u9884\u7B97" }), _jsx("b", { children: route.budget })] }), route.weeks === undefined ? null : _jsxs("div", { className: "ros-route-cell", children: [_jsx("span", { children: "\u65F6\u95F4\u76D2" }), _jsxs("b", { children: [_jsxs("span", { className: "ros-route-weeks", children: [route.weeks, " \u5468"] }), route.midGate === undefined ? '' : ` · ${route.midGate}`] })] }), route.falsifier === undefined ? null : _jsxs("div", { className: "ros-route-cell", children: [_jsx("span", { children: "\u4EC0\u4E48\u80FD\u63A8\u7FFB\u5B83" }), _jsx("b", { children: route.falsifier })] }), route.delta === undefined ? null : _jsxs("div", { className: "ros-route-cell", children: [_jsx("span", { children: "\u76F8\u5BF9\u5DF2\u6709\u7684\u589E\u91CF" }), _jsx("b", { children: route.delta })] }), route.objection === undefined ? null : _jsxs("div", { className: "ros-route-cell", children: [_jsx("span", { children: "\u6700\u5F3A\u53CD\u5BF9\u610F\u89C1" }), _jsx("b", { children: route.objection })] }), route.cheapestTest === undefined ? null : _jsxs("div", { className: "ros-route-cell", children: [_jsx("span", { children: "\u6700\u4FBF\u5B9C\u7684\u68C0\u9A8C" }), _jsx("b", { children: route.cheapestTest })] })] }), route.assumptions.length === 0 ? null : (_jsxs("div", { className: "ros-brief-row", children: [_jsx("span", { children: "\u4F9D\u8D56\u7684\u7528\u6237\u5047\u8BBE" }), _jsx("div", { className: "ros-brief-list", children: route.assumptions.map((item) => _jsx("span", { className: "ros-brief-tag", children: item }, item)) })] }))] }));
}
