import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/** Stacked status bar (claims, gate checks, review issues). */
export function StatusBar({ segments, empty = '还没有数据' }) {
    const total = segments.reduce((sum, item) => sum + item.count, 0);
    if (total === 0)
        return _jsx("div", { className: "ros-empty-line", children: empty });
    return (_jsxs("div", { className: "ros-statusbar-wrap", children: [_jsx("div", { className: "ros-statusbar", role: "img", "aria-label": segments.map((item) => `${item.label} ${String(item.count)}`).join('，'), children: segments.filter((item) => item.count > 0).map((item) => (_jsx("span", { className: `ros-statusbar-seg is-${item.tone}`, style: { flexGrow: item.count }, title: `${item.label}：${String(item.count)}` }, item.label))) }), _jsx("div", { className: "ros-legend", children: segments.map((item) => (_jsxs("span", { className: "ros-legend-item", children: [_jsx("span", { className: `ros-legend-dot is-${item.tone}` }), item.label, " ", item.count] }, item.label))) })] }));
}
function formatMetric(value) {
    if (!Number.isFinite(value))
        return '—';
    if (Math.abs(value) >= 100)
        return value.toFixed(0);
    if (Math.abs(value) >= 10)
        return value.toFixed(1);
    if (Math.abs(value) >= 1)
        return value.toFixed(2);
    return value.toFixed(3);
}
/** Per-metric horizontal bars; each metric is scaled across the experiments that recorded it. */
export function MetricBars({ experiments }) {
    const withMetrics = experiments.filter((experiment) => Object.keys(experiment.metrics).length > 0);
    if (withMetrics.length === 0) {
        return _jsx("div", { className: "ros-empty-line", children: "\u8FD8\u6CA1\u6709\u6570\u503C\u6307\u6807\u3002\u8FD0\u884C\u5B9E\u9A8C\u540E\u5728 results.json \u7684 metrics \u91CC\u5199\u6570\u5B57\u3002" });
    }
    const keys = [...new Set(withMetrics.flatMap((experiment) => Object.keys(experiment.metrics)))];
    return (_jsx("div", { className: "ros-metrics", children: keys.map((key) => {
            const max = Math.max(...withMetrics.map((experiment) => experiment.metrics[key] ?? 0), Number.EPSILON);
            const denominator = max <= 1 ? 1 : max;
            return (_jsxs("div", { className: "ros-metric-group", children: [_jsx("div", { className: "ros-metric-name", children: key }), withMetrics.map((experiment) => {
                        const value = experiment.metrics[key];
                        if (value === undefined)
                            return null;
                        return (_jsxs("div", { className: "ros-metric-row", children: [_jsx("span", { className: "ros-metric-exp", children: experiment.id }), _jsx("span", { className: "ros-metric-track", children: _jsx("span", { className: "ros-metric-fill", style: { width: `${Math.max(2, (value / denominator) * 100)}%` } }) }), _jsx("span", { className: "ros-metric-value", children: formatMetric(value) })] }, `${key}-${experiment.id}`));
                    })] }, key));
        }) }));
}
function eventGroup(type) {
    if (type === 'artifact.write')
        return { key: 'write', label: '写产物', tone: 'pass' };
    if (type.startsWith('plan.') || type.startsWith('ruling.') || type.startsWith('lesson.'))
        return { key: 'ledger', label: '账本', tone: 'pending' };
    if (type === 'stage.advance' || type === 'stage.back')
        return { key: 'stage', label: '阶段', tone: 'pass' };
    if (type === 'skill.start')
        return { key: 'skill', label: 'skill', tone: 'neutral' };
    if (type === 'guard.deny')
        return { key: 'deny', label: '拦截', tone: 'fail' };
    return { key: 'other', label: '其他', tone: 'neutral' };
}
/** Last N ledger events grouped into a compact activity chart. */
export function ActivityBars({ events, limit = 24 }) {
    const recent = events.slice(-limit);
    if (recent.length === 0)
        return _jsx("div", { className: "ros-empty-line", children: "\u8FD8\u6CA1\u6709\u8FC7\u7A0B\u8BB0\u5F55" });
    const groups = new Map();
    for (const event of recent) {
        const group = eventGroup(event.type);
        const current = groups.get(group.key) ?? { label: group.label, tone: group.tone, count: 0 };
        current.count += 1;
        groups.set(group.key, current);
    }
    const max = Math.max(...[...groups.values()].map((group) => group.count), 1);
    return (_jsx("div", { className: "ros-activity", children: [...groups.entries()].map(([key, group]) => (_jsxs("div", { className: "ros-activity-row", children: [_jsx("span", { className: "ros-activity-label", children: group.label }), _jsx("span", { className: "ros-activity-track", children: _jsx("span", { className: `ros-activity-fill is-${group.tone}`, style: { width: `${Math.max(4, (group.count / max) * 100)}%` } }) }), _jsx("span", { className: "ros-activity-count", children: group.count })] }, key))) }));
}
function experimentIdOf(ref) {
    const direct = /^experiments\/([a-z0-9][a-z0-9-]*)/.exec(ref);
    if (direct !== null)
        return direct[1];
    return /^[a-z0-9][a-z0-9-]{1,63}$/.test(ref) ? ref : null;
}
function claimTone(status) {
    if (status === 'supported')
        return 'pass';
    if (status === 'refuted' || status === 'invalidated')
        return 'fail';
    return 'pending';
}
function verdictTone(experiment) {
    if (experiment.verdict === undefined)
        return 'neutral';
    if (experiment.verdict.verdict === 'support')
        return 'pass';
    if (experiment.verdict.verdict === 'refute')
        return 'fail';
    return 'pending';
}
/**
 * Bipartite claim → evidence graph: claims on the left, experiments and papers
 * on the right, one edge per evidence item. Capped so a project with 30 claims
 * still reads as a diagram rather than a hairball.
 */
export function EvidenceGraph({ claims, experiments }) {
    const shownClaims = claims.slice(0, 8);
    const shownExperiments = experiments.slice(0, 8);
    const papers = new Map();
    for (const claim of shownClaims) {
        for (const evidence of claim.evidence ?? []) {
            if (evidence.kind === 'paper' && typeof evidence.ref === 'string' && evidence.ref !== '') {
                papers.set(evidence.ref, evidence.ref);
            }
        }
    }
    const shownPapers = [...papers.keys()].slice(0, 6);
    if (shownClaims.length === 0 && shownExperiments.length === 0) {
        return _jsx("div", { className: "ros-empty-line", children: "\u8FD8\u6CA1\u6709\u4E3B\u5F20\u6216\u5B9E\u9A8C\uFF0C\u5173\u7CFB\u56FE\u4F1A\u5728\u6709\u8BC1\u636E\u540E\u51FA\u73B0\u3002" });
    }
    const rowGap = 44;
    const height = Math.max(shownClaims.length * rowGap, (shownExperiments.length + shownPapers.length) * rowGap, 120) + 40;
    const nodes = [];
    shownClaims.forEach((claim, index) => {
        nodes.push({
            id: `claim:${claim.id ?? String(index)}`,
            label: claim.id ?? `c${String(index + 1)}`,
            detail: claim.text ?? '',
            tone: claimTone(claim.status),
            column: 0,
            y: 30 + index * rowGap,
        });
    });
    shownExperiments.forEach((experiment, index) => {
        nodes.push({
            id: `exp:${experiment.id}`,
            label: experiment.id,
            detail: experiment.verdict === undefined ? '还没有判决' : `判决 ${experiment.verdict.verdict}`,
            tone: verdictTone(experiment),
            column: 1,
            y: 30 + index * rowGap,
        });
    });
    shownPapers.forEach((ref, index) => {
        nodes.push({
            id: `paper:${ref}`,
            label: ref.replace(/^@/, ''),
            detail: '文献证据',
            tone: 'neutral',
            column: 2,
            y: 30 + (shownExperiments.length + index) * rowGap,
        });
    });
    const byId = new Map(nodes.map((node) => [node.id, node]));
    const edges = [];
    for (const claim of shownClaims) {
        const claimId = `claim:${claim.id ?? ''}`;
        if (byId.get(claimId) === undefined)
            continue;
        for (const evidence of claim.evidence ?? []) {
            const ref = evidence.ref ?? '';
            if (evidence.kind === 'experiment') {
                const id = experimentIdOf(ref);
                const target = id === null ? undefined : byId.get(`exp:${id}`);
                if (target !== undefined)
                    edges.push({ from: claimId, to: target.id, dashed: false });
            }
            else if (evidence.kind === 'paper') {
                const target = byId.get(`paper:${ref}`);
                if (target !== undefined)
                    edges.push({ from: claimId, to: target.id, dashed: true });
            }
        }
    }
    const columns = [70, 330, 590];
    const width = 720;
    return (_jsxs("div", { className: "ros-graph", children: [_jsxs("svg", { viewBox: `0 0 ${String(width)} ${String(height)}`, role: "img", "aria-label": "\u4E3B\u5F20\u4E0E\u8BC1\u636E\u5173\u7CFB\u56FE", children: [edges.map((edge, index) => {
                        const from = byId.get(edge.from);
                        const to = byId.get(edge.to);
                        if (from === undefined || to === undefined)
                            return null;
                        const x1 = columns[from.column] + 16;
                        const x2 = columns[to.column] - 16;
                        return (_jsx("path", { d: `M ${String(x1)} ${String(from.y)} C ${String(x1 + 70)} ${String(from.y)}, ${String(x2 - 70)} ${String(to.y)}, ${String(x2)} ${String(to.y)}`, className: `ros-graph-edge${edge.dashed ? ' is-dashed' : ''}` }, `${edge.from}-${edge.to}-${String(index)}`));
                    }), nodes.map((node) => (_jsxs("g", { transform: `translate(${String(columns[node.column])}, ${String(node.y)})`, children: [_jsx("title", { children: node.detail === '' ? node.label : `${node.label}：${node.detail}` }), _jsx("rect", { className: `ros-graph-node is-${node.tone}`, x: -16, y: -12, width: 32, height: 24, rx: 7 }), _jsx("text", { className: "ros-graph-label", x: 0, y: 4, textAnchor: "middle", children: node.label.length > 8 ? `${node.label.slice(0, 7)}…` : node.label })] }, node.id)))] }), claims.length > shownClaims.length || experiments.length > shownExperiments.length ? (_jsx("div", { className: "ros-graph-note", children: "\u53EA\u663E\u793A\u524D 8 \u6761\u4E3B\u5F20 / 8 \u4E2A\u5B9E\u9A8C\uFF1B\u5B8C\u6574\u6570\u636E\u5728 Project \u2192 \u4E3B\u5F20 / \u5B9E\u9A8C\u3002" })) : null] }));
}
