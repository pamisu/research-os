import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { AuditList } from './AuditList.js';
import { MetricBars } from './charts.js';
import { Icon } from './icons.js';
import { artifactLabel, claimStatusLabel, humanEvent, humanizeText, relativeTime, runStatusLabel, verdictLabel, verdictTone } from './labels.js';
import { MarkdownView } from './Markdown.js';
import { api, copyText } from './api.js';
const IMAGE_RE = /\.(png|jpe?g|webp|gif|svg)$/i;
function formatBytes(value) {
    if (typeof value !== 'number')
        return '';
    if (value < 1024)
        return `${String(value)} B`;
    if (value < 1024 * 1024)
        return `${(value / 1024).toFixed(1)} KB`;
    return `${(value / 1024 / 1024).toFixed(1)} MB`;
}
function claimRows(state) {
    const raw = state.claims;
    if (raw === null || typeof raw !== 'object')
        return [];
    const list = raw.claims;
    return Array.isArray(list) ? list.filter((item) => typeof item === 'object' && item !== null) : [];
}
function statusClass(status) {
    if (status === 'supported')
        return 'is-pass';
    if (status === 'refuted' || status === 'invalidated')
        return 'is-fail';
    return 'is-pending';
}
/** Project tab: artifacts, claims, experiments, figures, timeline, issues. */
export function ProjectTab({ state, workspaceId, projectId, onToast }) {
    const [selected, setSelected] = useState(null);
    const [preview, setPreview] = useState(null);
    const [previewError, setPreviewError] = useState(null);
    const [loading, setLoading] = useState(false);
    const openFile = async (file) => {
        setSelected(file);
        setPreview(null);
        setPreviewError(null);
        setLoading(true);
        try {
            setPreview(await api.preview(workspaceId, projectId, file.path));
        }
        catch (cause) {
            setPreviewError(cause instanceof Error ? cause.message : String(cause));
        }
        finally {
            setLoading(false);
        }
    };
    const copyPath = async (path) => {
        const ok = await copyText(path);
        onToast(ok ? `已复制 ${path}` : '复制失败');
    };
    if (selected !== null) {
        return (_jsxs("div", { className: "ros-dock-pane", children: [_jsxs("div", { className: "ros-pane-head", children: [_jsxs("button", { type: "button", className: "ros-btn is-quiet", "aria-label": "\u8FD4\u56DE", onClick: () => { setSelected(null); }, children: [_jsx(Icon, { name: "back", size: 13 }), "\u8FD4\u56DE"] }), _jsx("code", { className: "ros-pane-path", children: selected.path }), _jsxs("button", { type: "button", className: "ros-btn is-quiet", "aria-label": "\u590D\u5236\u8DEF\u5F84", onClick: () => { void copyPath(selected.path); }, children: [_jsx(Icon, { name: "copy", size: 13 }), "\u590D\u5236\u8DEF\u5F84"] })] }), loading ? _jsxs("div", { className: "ros-empty-inline", children: [_jsx("span", { className: "ros-spinner" }), "\u8BFB\u53D6\u4E2D\u2026"] }) : null, previewError === null ? null : _jsx("div", { className: "ros-notice", children: previewError }), preview !== null && preview.binary ? (_jsxs("div", { className: "ros-empty-inline", children: ["\u4E8C\u8FDB\u5236\u6587\u4EF6\uFF08", formatBytes(preview.bytes), "\uFF09\uFF0C\u7528 Inbox \u6253\u5F00\u539F\u6587\u4EF6\u3002"] })) : null, preview !== null && !preview.binary && preview.text !== undefined ? (preview.path.endsWith('.md')
                    ? _jsx("div", { className: "ros-preview", children: _jsx(MarkdownView, { text: preview.text }) })
                    : _jsx("pre", { className: "ros-preview is-mono", children: preview.text })) : null] }));
    }
    const claims = claimRows(state);
    const images = state.files.filter((file) => IMAGE_RE.test(file.path));
    const events = [...state.timeline.events].reverse();
    const reviewFiles = state.files.filter((file) => file.path.startsWith('reviews/'));
    const issues = [
        ...state.claimsErrors,
        ...state.gate.schemas.filter((item) => !item.ok).flatMap((item) => item.errors.map((error) => `${artifactLabel(item.path)}：${error}`)),
        ...(state.integrity.tracked === false ? [`project.yaml 的 stage 与 ledger 不一致（最后推进到 ${state.integrity.lastAdvance ?? '未知'}）`] : []),
    ];
    return (_jsxs("div", { className: "ros-dock-pane", children: [_jsxs("section", { className: "ros-dock-section", children: [_jsxs("div", { className: "ros-dock-section-head", children: [_jsx("span", { children: "\u6838\u5BF9" }), _jsxs("span", { className: "ros-dock-count", children: [state.audit.errors.length, " \u9519\u8BEF \u00B7 ", state.audit.warnings.length, " \u63D0\u9192"] })] }), _jsx(AuditList, { report: state.audit, onOpen: (path) => {
                            const file = state.files.find((item) => item.path === path);
                            if (file !== undefined)
                                void openFile(file);
                        } })] }), _jsxs("section", { className: "ros-dock-section", children: [_jsxs("div", { className: "ros-dock-section-head", children: [_jsx("span", { children: "\u6587\u732E" }), _jsxs("span", { className: "ros-dock-count", children: [state.literature.bib.entries, " \u6761\u53C2\u8003\u6587\u732E"] })] }), _jsxs("div", { className: "ros-lit", children: [_jsxs("div", { className: "ros-lit-row", children: [_jsx("span", { children: "\u68C0\u7D22\u8BB0\u5F55" }), _jsx("span", { children: state.literature.searchLog.present
                                            ? `${String(state.literature.searchLog.queries)} 查询 / ${String(state.literature.searchLog.hits)} 命中 / ${String(state.literature.searchLog.included)} 纳入`
                                            : '未记录' })] }), _jsxs("div", { className: "ros-lit-row", children: [_jsx("span", { children: "\u672A\u5B9A\u4E49\u5F15\u7528" }), _jsx("span", { children: state.literature.citations.undefined.length === 0 ? '无' : state.literature.citations.undefined.join('、') })] }), _jsxs("div", { className: "ros-lit-row", children: [_jsx("span", { children: "\u672A\u5F15\u7528\u6761\u76EE" }), _jsx("span", { children: state.literature.citations.unused.length === 0 ? '无' : `${String(state.literature.citations.unused.length)} 条` })] }), _jsxs("div", { className: "ros-lit-row", children: [_jsx("span", { children: "\u6700\u8FD1\u90BB\u6838\u9A8C" }), _jsx("span", { children: state.literature.noveltyRefs.unresolved.length === 0 ? '全部可追溯' : state.literature.noveltyRefs.unresolved.join('、') })] })] })] }), _jsxs("section", { className: "ros-dock-section", children: [_jsxs("div", { className: "ros-dock-section-head", children: [_jsx("span", { children: "\u6750\u6599" }), _jsx("span", { className: "ros-dock-count", children: state.files.length })] }), state.files.length === 0 ? _jsx("div", { className: "ros-empty-inline", children: "\u8FD8\u6CA1\u6709\u5408\u540C\u6587\u4EF6" }) : null, _jsx("div", { className: "ros-file-list", children: state.files.map((file) => (_jsxs("button", { type: "button", className: "ros-file", onClick: () => { void openFile(file); }, title: file.path, children: [_jsx(Icon, { name: "file", size: 12 }), _jsx("span", { className: "ros-file-path", children: artifactLabel(file.path) }), _jsx("span", { className: "ros-file-meta", children: formatBytes(file.size) })] }, file.path))) })] }), _jsxs("section", { className: "ros-dock-section", children: [_jsxs("div", { className: "ros-dock-section-head", children: [_jsx("span", { children: "\u4E3B\u5F20" }), _jsx("span", { className: "ros-dock-count", children: claims.length })] }), claims.length === 0 ? _jsx("div", { className: "ros-empty-inline", children: "\u8FD8\u6CA1\u6709\u4E3B\u5F20\u8D26\u672C" }) : null, claims.map((claim, index) => (_jsxs("div", { className: "ros-claim", children: [_jsxs("div", { className: "ros-claim-head", children: [_jsx("code", { children: claim.id ?? `#${String(index + 1)}` }), _jsx("span", { className: `ros-mini-badge ${statusClass(claim.status)}`, children: claimStatusLabel(claim.status) })] }), _jsx("div", { className: "ros-claim-text", children: claim.text ?? '（缺 text）' }), claim.kill_condition === undefined ? null : _jsxs("div", { className: "ros-claim-kill", children: ["\u63A8\u7FFB\u6761\u4EF6\uFF1A", claim.kill_condition] }), claim.evidence === undefined || claim.evidence.length === 0 ? null : (_jsx("div", { className: "ros-claim-evidence", children: claim.evidence.map((item, evIndex) => _jsxs("code", { children: [item.kind, ":", item.ref] }, evIndex)) }))] }, claim.id ?? String(index))))] }), _jsxs("section", { className: "ros-dock-section", children: [_jsxs("div", { className: "ros-dock-section-head", children: [_jsx("span", { children: "\u5B9E\u9A8C" }), _jsx("span", { className: "ros-dock-count", children: state.experiments.length })] }), state.experiments.length === 0 ? _jsx("div", { className: "ros-empty-inline", children: "\u8FD8\u6CA1\u6709\u5B9E\u9A8C" }) : null, state.experiments.map((experiment) => (_jsxs("div", { className: "ros-experiment", children: [_jsxs("div", { className: "ros-experiment-head", children: [_jsx("code", { children: experiment.id }), _jsxs("span", { className: `ros-mini-badge ${experiment.prereg === false ? 'is-pending' : 'is-pass'}`, children: ["\u9884\u6CE8\u518C ", experiment.preregStatus ?? (experiment.prereg ? '已写' : '缺失')] }), _jsxs("span", { className: `ros-mini-badge ${experiment.results ? 'is-pass' : 'is-pending'}`, children: ["\u7ED3\u679C", experiment.results ? '已写' : '缺失'] }), _jsx("span", { className: `ros-mini-badge is-${verdictTone(experiment.verdict?.verdict)}`, children: verdictLabel(experiment.verdict?.verdict) }), _jsx("span", { className: `ros-mini-badge is-${experiment.run.present ? experiment.run.verified ? 'pass' : 'fail' : 'pending'}`, children: runStatusLabel(experiment.run) }), experiment.negative ? _jsx("span", { className: "ros-mini-badge is-fail", children: "\u8D1F\u7ED3\u679C" }) : null] }), experiment.run.errors.length === 0 ? null : (_jsxs("div", { className: "ros-experiment-next", children: ["run\uFF1A", experiment.run.errors.join('；')] })), Object.keys(experiment.metrics).length === 0 ? null : _jsx(MetricBars, { experiments: [experiment] }), experiment.verdict === undefined ? null : (_jsxs("div", { className: "ros-experiment-verdict", children: [_jsx("span", { className: `ros-mini-badge is-${verdictTone(experiment.verdict.verdict)}`, children: verdictLabel(experiment.verdict.verdict) }), _jsxs("span", { children: ["\u5F52\u56E0\uFF1A", experiment.verdict.attribution.join('、') || '未写'] }), _jsxs("div", { className: "ros-experiment-next", children: ["\u4E0B\u4E00\u6B65\uFF1A", experiment.verdict.next || '未写'] })] }))] }, experiment.id)))] }), _jsxs("section", { className: "ros-dock-section", children: [_jsxs("div", { className: "ros-dock-section-head", children: [_jsx("span", { children: "\u56FE" }), _jsx("span", { className: "ros-dock-count", children: images.length })] }), images.length === 0 ? _jsx("div", { className: "ros-empty-inline", children: "\u8FD8\u6CA1\u6709\u56FE\u7247" }) : null, _jsx("div", { className: "ros-figure-grid", children: images.map((file) => (_jsxs("button", { type: "button", className: "ros-figure", onClick: () => { void openFile(file); }, title: file.path, children: [_jsx("img", { src: `/research-os/asset?workspace=${encodeURIComponent(workspaceId)}&project=${encodeURIComponent(projectId)}&path=${encodeURIComponent(file.path)}`, alt: file.path, loading: "lazy" }), _jsx("span", { children: file.path.split('/').slice(-1)[0] })] }, file.path))) })] }), _jsxs("section", { className: "ros-dock-section", children: [_jsxs("div", { className: "ros-dock-section-head", children: [_jsx("span", { children: "\u8BC4\u5BA1" }), _jsxs("span", { className: "ros-dock-count", children: [reviewFiles.length, " \u4E2A\u6587\u4EF6"] })] }), reviewFiles.length === 0 ? _jsx("div", { className: "ros-empty-inline", children: "\u8FD8\u6CA1\u6709\u8BC4\u5BA1\u610F\u89C1" }) : null, reviewFiles.map((file) => (_jsxs("button", { type: "button", className: "ros-file", onClick: () => { void openFile(file); }, children: [_jsx(Icon, { name: "file", size: 12 }), _jsx("span", { className: "ros-file-path", children: artifactLabel(file.path) })] }, file.path))), _jsxs("div", { className: "ros-lit-row", children: [_jsx("span", { children: "\u5BA1\u7A3F\u95EE\u9898" }), _jsxs("span", { children: [state.audit.counts.reviewIssues ?? 0, " \u6761\uFF08\u6700\u65B0\u4E00\u8F6E\u9700\u5168\u90E8\u56DE\u5E94\uFF09"] })] })] }), _jsxs("section", { className: "ros-dock-section", children: [_jsxs("div", { className: "ros-dock-section-head", children: [_jsx("span", { children: "\u65F6\u95F4\u7EBF" }), _jsx("span", { className: "ros-dock-count", children: state.timeline.total })] }), events.length === 0 ? _jsx("div", { className: "ros-empty-inline", children: "\u8FD8\u6CA1\u6709\u8FC7\u7A0B\u8BB0\u5F55" }) : null, _jsx("ol", { className: "ros-timeline", children: events.map((event, index) => {
                            const item = humanEvent(event);
                            return (_jsxs("li", { className: `ros-timeline-item is-${event.actor}`, children: [_jsx("span", { className: "ros-timeline-time", children: relativeTime(event.ts) }), _jsx("span", { className: "ros-timeline-type", children: item.title }), _jsx("span", { className: "ros-timeline-skill", children: item.actor })] }, `${event.ts}-${String(index)}`));
                        }) })] }), _jsxs("section", { className: "ros-dock-section", children: [_jsxs("div", { className: "ros-dock-section-head", children: [_jsx("span", { children: "\u95EE\u9898" }), _jsx("span", { className: "ros-dock-count", children: issues.length })] }), issues.length === 0 ? _jsx("div", { className: "ros-empty-inline", children: "\u6CA1\u6709\u53D1\u73B0\u7ED3\u6784/schema \u95EE\u9898" }) : null, issues.map((issue, index) => (_jsx("div", { className: "ros-issue", children: humanizeText(issue) }, index)))] })] }));
}
