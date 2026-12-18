import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Icon } from './icons.js';
import { MarkdownView } from './Markdown.js';
import { backCommand, passCommand } from './labels.js';
import { AuditList } from './AuditList.js';
import { ActivityPanel, AuditPanel, ComparisonCoveragePanel, EvidenceGraphPanel, EvidenceTree, ExperimentsPanel, LessonsPanel, LiteraturePanel, MetricTable, PanelCard, PlanPanel, PrimaryAction, RulingsPanel, StageChecklist, stageMaterials, TimelineFeed, ViewTabs, } from './Dashboard.js';
import { BaselineBars, ClaimMatrix, FigureWall, FoldStrips, FrameworkDiagram, NeighborList, NoveltyMap, PaperCoverage, PlanSheet, PreregSheet, ReviewMatrix, RouteCard, SearchFunnel, Spine, SurveyBrief, digestOf, } from './story.js';
import { artifactDescription, artifactLabel, humanizeText, imageFiles, laterGroups } from './labels.js';
import { OtherView } from './OtherView.js';
import { panelStore } from './store.js';
import { NOOP_VIEW, useViewState } from './viewState.js';
// 三阶段：段内没有审批，段间只有通过（/ros-pass）与回退（/ros-back）。
const STAGE_ORDER = ['frame', 'prove', 'present'];
const STAGE_LABELS = {
    frame: '立题',
    prove: '实证',
    present: '成稿',
};
const STAGE_HINTS = {
    frame: '把问题、主张、洞察、挑战与组件写进一版方案；对照卡要引到原文，账本里每条都要能查。',
    prove: '按预注册执行，保留全部原始结果、失败和成本；每个数字进冻结表，判决写归因。',
    present: '先补齐主张与章节的映射，再写正文；评审意见逐条回应，图与引用先核对。',
};
const STAGE_SKILL = {
    frame: 'ros-frame',
    prove: 'ros-prove',
    present: 'ros-present',
};
const STAGE_ICONS = {
    frame: 'plan',
    prove: 'experiment',
    present: 'writing',
};
function asText(value, fallback = '') {
    return typeof value === 'string' && value.length > 0 ? value : fallback;
}
function asArray(value) {
    const keep = (item) => typeof item === 'object' && item !== null;
    if (Array.isArray(value))
        return value.filter(keep);
    if (value !== null && typeof value === 'object') {
        for (const key of ['routes', 'claims', 'items', 'entries']) {
            const inner = value[key];
            if (Array.isArray(inner))
                return inner.filter(keep);
        }
    }
    return [];
}
function stageLabel(stage) {
    return STAGE_LABELS[stage] ?? stage;
}
function reportFor(state, stage) {
    if (state === null)
        return undefined;
    const reports = state.stageReports ?? [];
    return reports.find((report) => report.stage === stage) ?? (state.gate.stage === stage ? state.gate : undefined);
}
function dotClass(report, current) {
    if (report?.pass === true)
        return 'is-pass';
    if (current)
        return 'is-fail';
    return '';
}
function formatBytes(value) {
    if (typeof value !== 'number')
        return '';
    if (value < 1024)
        return `${String(value)} B`;
    if (value < 1024 * 1024)
        return `${(value / 1024).toFixed(1)} KB`;
    return `${(value / 1024 / 1024).toFixed(1)} MB`;
}
function basename(path) {
    const at = path.lastIndexOf('/');
    return at < 0 ? path : path.slice(at + 1);
}
function nextStageOf(stage) {
    const index = STAGE_ORDER.indexOf(stage);
    return index >= 0 && index < STAGE_ORDER.length - 1 ? STAGE_ORDER[index + 1] : undefined;
}
async function copyText(text) {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    }
    catch {
        // Fall through to the textarea path; some webviews deny the Clipboard API.
    }
    try {
        const area = document.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        const ok = document.execCommand('copy');
        area.remove();
        return ok;
    }
    catch {
        return false;
    }
}
function claimRows(state) {
    const raw = state.claims;
    if (raw === null || typeof raw !== 'object')
        return [];
    const list = raw.claims;
    return Array.isArray(list) ? list.filter((item) => typeof item === 'object' && item !== null) : [];
}
/**
 * V3 removed the long "copy the advance prompt" flow: the kernel injects the
 * project, stage and gate through `research_skill_start`, so the human only
 * needs a short command. This returns exactly that.
 */
function buildPrompt(_root, _projectId, stage, _report) {
    return `用 ${STAGE_SKILL[stage] ?? 'ros'} 继续`;
}
function buildOtherPrompt(_root, _projectId, _state) {
    return '用 ros 整理“其他”页';
}
function currentSessionId() {
    try {
        const raw = window.localStorage.getItem('dsh.sessions.current');
        if (raw === null)
            return '';
        const value = JSON.parse(raw);
        if (value !== null && typeof value === 'object' && typeof value.sessionId === 'string') {
            return value.sessionId;
        }
        return typeof value === 'string' ? value : '';
    }
    catch {
        return '';
    }
}
function ArtifactRow({ file, onFile }) {
    return (_jsxs("div", { className: "ros-atrow", title: file.path, children: [_jsx("span", { className: "ros-artifact-status", children: _jsx(Icon, { name: "file", size: 13 }) }), _jsx("span", { className: "ros-atrow-path", children: artifactLabel(file.path) }), _jsx("span", { className: "ros-atrow-size", children: artifactDescription(file.path) }), _jsx("span", { className: "ros-atrow-state", children: "\u5C31\u7EEA" }), _jsx("button", { type: "button", className: "ros-atrow-action", onClick: () => { onFile(file); }, children: "\u9884\u89C8" })] }));
}
function PatternGroup({ pattern, exists, files, onFile }) {
    // A non-wildcard pattern and its only file are the same path; showing both
    // the pattern header and the file row only duplicates the line.
    if (!pattern.includes('*')) {
        const file = files[0];
        if (file === undefined) {
            return (_jsxs("div", { className: "ros-atrow is-missing", title: pattern, children: [_jsx("span", { className: "ros-artifact-status is-missing", children: _jsx(Icon, { name: "alert", size: 13 }) }), _jsx("span", { className: "ros-atrow-path", children: artifactLabel(pattern) }), _jsx("span", { className: "ros-atrow-size", children: artifactDescription(pattern) }), _jsx("span", { className: "ros-atrow-state is-missing", children: "\u7F3A\u5931" }), _jsx("span", { className: "ros-atrow-action is-off", children: "\u2014" })] }));
        }
        return _jsx(ArtifactRow, { file: file, onFile: onFile });
    }
    return (_jsxs("div", { className: "ros-atgroup", children: [_jsxs("div", { className: `ros-atrow is-head${exists ? '' : ' is-missing'}`, title: pattern, children: [_jsx("span", { className: `ros-artifact-status${exists ? '' : ' is-missing'}`, children: _jsx(Icon, { name: exists ? 'check' : 'alert', size: 13 }) }), _jsx("span", { className: "ros-atrow-path", children: artifactLabel(pattern) }), _jsx("span", { className: "ros-atrow-size", children: files.length > 0 ? `${String(files.length)} 个文件` : '还没有' }), _jsx("span", { className: `ros-atrow-state${exists ? '' : ' is-missing'}`, children: files.length > 0 ? '就绪' : '缺失' }), _jsx("span", { className: "ros-atrow-action is-off", children: "\u2014" })] }), files.map((file) => _jsx(ArtifactRow, { file: file, onFile: onFile }, file.path))] }));
}
const CARDS = [
    {
        id: 'question',
        span: 'ros-span-5',
        title: () => '研究问题',
        count: () => '当前选择',
    },
    {
        id: 'claims',
        span: 'ros-span-7',
        title: () => '主张与证据',
        count: (claims) => `${String(claims)} 条`,
        action: (setTab) => (_jsxs("button", { type: "button", className: "ros-link-btn", onClick: () => { setTab('evidence'); }, children: ["\u5168\u90E8\u8BC1\u636E", _jsx(Icon, { name: "chevron", size: 11 })] })),
    },
    {
        id: 'timeline',
        span: 'ros-span-7',
        title: () => '最近发生',
        count: (_claims, events) => `${String(events)} 条`,
        action: (setTab) => (_jsxs("button", { type: "button", className: "ros-link-btn", onClick: () => { setTab('process'); }, children: ["\u67E5\u770B\u5168\u90E8", _jsx(Icon, { name: "chevron", size: 11 })] })),
    },
    {
        id: 'figures',
        span: 'ros-span-5',
        title: () => '图',
        count: (_claims, _events, figures) => `${String(figures)} 张`,
    },
];
/**
 * A card the human may move and annotate. Both are view state: they live in
 * localStorage and never reach the project directory.
 */
function MovableCard({ id, span, view, children }) {
    const [dragging, setDragging] = useState(false);
    const [editing, setEditing] = useState(false);
    const [draft, setDraft] = useState(() => view.note(id));
    const note = view.note(id);
    return (_jsxs("section", { className: `ros-movable ${span}${dragging ? ' is-dragging' : ''}`, draggable: true, onDragStart: (event) => {
            setDragging(true);
            event.dataTransfer.setData('text/ros-card', id);
            event.dataTransfer.effectAllowed = 'move';
        }, onDragEnd: () => { setDragging(false); }, onDragOver: (event) => { event.preventDefault(); }, onDrop: (event) => {
            const source = event.dataTransfer.getData('text/ros-card');
            if (source !== '')
                view.move(source, id);
        }, children: [_jsxs("div", { className: "ros-movable-bar", children: [_jsx("span", { className: "ros-movable-handle", title: "\u62D6\u52A8\u6392\u5E8F", children: "\u283F" }), _jsx("button", { type: "button", className: "ros-link-btn", onClick: () => { setEditing((value) => !value); setDraft(note); }, children: note === '' ? '加备注' : '改备注' })] }), editing ? (_jsx("input", { className: "ros-input ros-movable-note", autoFocus: true, value: draft, placeholder: "\u8FD9\u6761\u53EA\u5B58\u5728\u672C\u673A\u6D4F\u89C8\u5668\uFF0C\u4E0D\u5199\u5165\u9879\u76EE", onChange: (event) => { setDraft(event.target.value); }, onBlur: () => { view.setNote(id, draft); setEditing(false); }, onKeyDown: (event) => {
                    if (event.key === 'Enter') {
                        view.setNote(id, draft);
                        setEditing(false);
                    }
                    if (event.key === 'Escape') {
                        setEditing(false);
                    }
                } })) : null, note !== '' && !editing ? _jsx("p", { className: "ros-movable-note-text", children: note }) : null, children] }));
}
export function Overview({ state, currentStage, currentReport, workspaceId, projectId, onFile, onCopyPrompt, view = NOOP_VIEW, initialTab = 'overview', imageSrc, }) {
    const [tab, setTab] = useState(initialTab);
    const files = state.files ?? [];
    const claims = claimRows(state);
    const digest = digestOf(state);
    const images = imageFiles(files);
    const srcOf = imageSrc ?? assetSrc(workspaceId, projectId);
    const rows = (currentReport?.required ?? []).length > 0
        ? (currentReport?.required ?? [])
        : state.artifacts.map((artifact) => artifact.path);
    const tabs = [
        { id: 'overview', label: '主线', icon: 'overview' },
        { id: 'evidence', label: '证据', icon: 'idea', count: claims.length },
        { id: 'experiments', label: '实验', icon: 'experiment', count: state.experiments.length },
        { id: 'literature', label: '文献', icon: 'novelty', count: state.literature.entries.length + state.literature.neighbors.length },
        { id: 'process', label: '过程', icon: 'survey', count: state.timeline.total },
    ];
    return (_jsxs("div", { className: "ros-page", children: [_jsx(Spine, { state: state }), _jsxs("section", { className: "ros-section", children: [_jsx(ViewTabs, { tabs: tabs, active: tab, onChange: setTab }), tab === 'overview' ? (_jsxs("div", { className: "ros-overview-grid", children: [_jsx(MovableCard, { id: "claims", span: "ros-span-7", view: view, children: _jsx(PanelCard, { title: "\u4E3B\u5F20 \u00D7 \u8BC1\u636E", count: `${String(claims.length)} 条主张`, className: "ros-card-flat", action: _jsxs("button", { type: "button", className: "ros-link-btn", onClick: () => { setTab('evidence'); }, children: ["\u5168\u90E8\u8BC1\u636E", _jsx(Icon, { name: "chevron", size: 11 })] }), children: _jsx(ClaimMatrix, { state: state }) }) }), _jsx(MovableCard, { id: "metrics", span: "ros-span-5", view: view, children: _jsx(PanelCard, { title: "\u6211\u4EEC vs \u57FA\u7EBF", count: `${String(digest.baselines.length)} 组`, className: "ros-card-flat", children: _jsx(BaselineBars, { pairs: digest.baselines, experiments: state.experiments }) }) }), _jsx(MovableCard, { id: "figures", span: "ros-span-7", view: view, children: _jsx(PanelCard, { title: "\u56FE\u4E0E\u56FE\u6CE8", count: `${String(images.length)} 张`, className: "ros-card-flat", children: _jsx(FigureWall, { files: files, paper: digest.paper, imageSrc: srcOf, onFile: onFile }) }) }), _jsx(MovableCard, { id: "plan", span: "ros-span-5", view: view, children: _jsx(PanelCard, { title: "\u65B9\u6848\u7248\u672C\u4E0E\u5F85\u91CD\u7B7E\u9879", count: state.plan.version === null ? '没有版本号' : `p v${String(state.plan.version)}`, className: "ros-card-flat", children: _jsx(PlanPanel, { plan: state.plan, stale: state.gate.stale }) }) }), _jsx(MovableCard, { id: "comparisons", span: "ros-span-7", view: view, children: _jsx(PanelCard, { title: "\u5BF9\u7167\u8986\u76D6", count: `${String(state.comparisons.length)} 张卡`, className: "ros-card-flat", children: _jsx(ComparisonCoveragePanel, { comparisons: state.comparisons, coverage: state.gate.comparisons }) }) }), _jsx(MovableCard, { id: "rulings", span: "ros-span-6", view: view, children: _jsx(PanelCard, { title: "\u88C1\u51B3\u8D26\uFF08\u53EA\u8BFB\uFF09", count: `${String(state.rulings.count)} 条`, className: "ros-card-flat", children: _jsx(RulingsPanel, { rulings: state.rulings }) }) }), _jsx(MovableCard, { id: "lessons", span: "ros-span-6", view: view, children: _jsx(PanelCard, { title: "\u6559\u8BAD\u8D26\uFF08\u53EA\u8BFB\uFF09", count: `${String(state.lessons.count)} 条`, className: "ros-card-flat", children: _jsx(LessonsPanel, { lessons: state.lessons }) }) })] })) : null, tab === 'evidence' ? (_jsxs("div", { className: "ros-stack-tight", children: [_jsx(PanelCard, { title: "\u4E3B\u5F20 \u00D7 \u8BC1\u636E", count: `${String(claims.length)} 条`, children: _jsx(ClaimMatrix, { state: state, limit: 24 }) }), _jsx(PanelCard, { title: "\u6BCF\u6761\u4E3B\u5F20\u7684\u5224\u51B3\u6761\u4EF6", count: "\u63A8\u7FFB\u5B83\u9700\u8981\u4EC0\u4E48", children: _jsx(EvidenceTree, { claims: claims, experiments: state.experiments }) }), _jsx(PanelCard, { title: "\u8BC1\u636E\u5173\u7CFB", count: "\u4E3B\u5F20 \u2192 \u5B9E\u9A8C / \u6587\u732E", children: _jsx(EvidenceGraphPanel, { claims: claims, experiments: state.experiments }) })] })) : null, tab === 'experiments' ? (_jsxs("div", { className: "ros-stack-tight", children: [_jsx(PanelCard, { title: "\u6211\u4EEC vs \u57FA\u7EBF", count: `${String(digest.baselines.length)} 组成对比较`, children: _jsx(BaselineBars, { pairs: digest.baselines, experiments: state.experiments }) }), _jsx(PanelCard, { title: "\u9010\u6298\u79BB\u6563\u5EA6", count: `${String(state.experiments.length)} 个实验`, children: _jsx(FoldStrips, { experiments: state.experiments }) }), _jsx(PanelCard, { title: "\u5B9E\u9A8C\u4E0E\u5224\u51B3", count: `${String(state.experiments.length)} 个`, children: _jsx(ExperimentsPanel, { experiments: state.experiments }) }), _jsx(PanelCard, { title: "\u5168\u90E8\u6307\u6807", count: "\u6765\u81EA results.json", children: _jsx(MetricTable, { experiments: state.experiments }) })] })) : null, tab === 'literature' ? (_jsxs("div", { className: "ros-stack-tight", children: [_jsx(PanelCard, { title: "\u68C0\u7D22\u6F0F\u6597", count: `${String(state.literature.searchLog.queries)} 条检索式`, children: _jsx(SearchFunnel, { literature: state.literature }) }), _jsxs(PanelCard, { title: "\u589E\u91CF\u5B9A\u4F4D", count: `${String(digest.novelty.neighbors.length)} 个最近邻`, children: [_jsx(NoveltyMap, { novelty: digest.novelty }), _jsx(NeighborList, { novelty: digest.novelty, literature: state.literature })] }), _jsx(PanelCard, { title: "\u6587\u732E\u4E0E\u5F15\u7528", count: `${String(state.literature.bib.entries)} 条参考文献`, children: _jsx(LiteraturePanel, { literature: state.literature }) })] })) : null, tab === 'process' ? (_jsxs("div", { className: "ros-stack-tight", children: [_jsx(PanelCard, { title: "\u6700\u8FD1\u53D1\u751F", count: `${String(state.timeline.total)} 条`, children: _jsx(TimelineFeed, { events: state.timeline.events, limit: 40, total: state.timeline.total }) }), _jsxs("div", { className: "ros-two-col", children: [_jsx(PanelCard, { title: "\u6838\u5BF9", count: `${String(state.audit.errors.length)} 错误 · ${String(state.audit.warnings.length)} 提醒`, children: _jsx(AuditPanel, { state: state, onFile: onFile }) }), _jsx(PanelCard, { title: "\u6D3B\u52A8\u5206\u5E03", count: "\u6309\u4E8B\u4EF6\u7C7B\u578B", children: _jsx(ActivityPanel, { state: state }) })] })] })) : null] }), _jsxs("details", { className: "ros-details", children: [_jsx("summary", { children: "\u672C\u9636\u6BB5\u6750\u6599\u4E0E\u6280\u672F\u8DEF\u5F84" }), _jsx("p", { children: "\u4E3B\u754C\u9762\u53EA\u663E\u793A\u4EBA\u7C7B\u540D\u79F0\uFF1B\u4E0B\u9762\u662F\u5185\u6838\u4F7F\u7528\u7684\u5951\u7EA6\u8DEF\u5F84\uFF0C\u6392\u9519\u65F6\u518D\u770B\u3002" }), _jsxs("div", { className: "ros-atable", children: [_jsxs("div", { className: "ros-athead", children: [_jsx("span", { children: "\u6750\u6599" }), _jsx("span", { children: "\u8BF4\u660E" }), _jsx("span", { children: "\u72B6\u6001" }), _jsx("span", { children: "\u64CD\u4F5C" })] }), rows.map((pattern) => {
                                const exists = state.artifacts.find((artifact) => artifact.path === pattern)?.exists === true;
                                return (_jsx(PatternGroup, { pattern: pattern, exists: exists, files: files.filter((file) => file.pattern === pattern), onFile: onFile }, pattern));
                            })] })] })] }));
}
/** Default asset URL for a project file, shared by the grid and the stage pages. */
function assetSrc(workspaceId, projectId) {
    return (file) => `/research-os/asset?workspace=${encodeURIComponent(workspaceId)}&project=${encodeURIComponent(projectId)}&path=${encodeURIComponent(file.path)}`;
}
export function StageView({ state, stage, report, workspaceId, projectId, onFile, onCopyPrompt, onCopyLine = () => undefined, imageSrc }) {
    const files = state.files ?? [];
    const digest = digestOf(state);
    const srcOf = imageSrc ?? assetSrc(workspaceId, projectId);
    const stageIndex = STAGE_ORDER.indexOf(stage);
    const hint = STAGE_HINTS[stage] ?? '';
    const materialRequired = stageMaterials(report?.required ?? []);
    const present = materialRequired.filter((pattern) => state.artifacts.find((artifact) => artifact.path === pattern)?.exists === true).length;
    return (_jsxs("div", { className: "ros-page", children: [_jsx("header", { className: "ros-page-head", children: _jsxs("div", { className: "ros-page-head-main", children: [_jsxs("h2", { className: "ros-page-head-title", children: [_jsx("span", { className: "ros-stage-mark", children: _jsx(Icon, { name: STAGE_ICONS[stage] ?? 'file', size: 15 }) }), stageLabel(stage), _jsxs("span", { className: "ros-page-head-index", children: ["\u7B2C ", String(Math.max(1, stageIndex + 1)), " / ", String(STAGE_ORDER.length), " \u6B65"] })] }), _jsx("p", { className: "ros-page-head-question", children: hint })] }) }), stage === 'frame' ? (_jsxs(_Fragment, { children: [_jsx(PanelCard, { title: "\u65B9\u6848\uFF1A\u4E3B\u5F20\u3001\u6D1E\u5BDF\u3001\u6311\u6218\u4E0E\u7EC4\u4EF6", count: digest.method.version === undefined ? '来自 plan.md' : `plan.md v${String(digest.method.version)}`, children: _jsx(PlanSheet, { method: digest.method }) }), _jsx(PanelCard, { title: "\u5224\u636E\u3001\u9884\u7B97\u3001\u4EC0\u4E48\u65F6\u5019\u505C", count: "\u6765\u81EA plan.md \u7684 frontmatter", children: _jsx(RouteCard, { route: digest.route }) }), digest.method.framework.length === 0 ? null : (_jsx(PanelCard, { title: "\u65B9\u6848\u91CC\u7684\u6D41\u7A0B", count: `${String(digest.method.framework.length)} 步`, children: _jsx(FrameworkDiagram, { steps: digest.method.framework }) })), _jsx(PanelCard, { title: "\u4E3B\u5F20\u8D26\u672C", count: `${String(claimRows(state).length)} 条主张`, children: _jsx(ClaimMatrix, { state: state, limit: 24 }) }), _jsx(PanelCard, { title: "\u5BF9\u7167\u8986\u76D6", count: `${String(state.comparisons.length)} 张卡`, children: _jsx(ComparisonCoveragePanel, { comparisons: state.comparisons, coverage: report?.comparisons ?? [] }) }), _jsxs("div", { className: "ros-two-col", children: [_jsx(PanelCard, { title: "\u88C1\u51B3\u8D26\uFF08\u53EA\u8BFB\uFF09", count: `${String(state.rulings.count)} 条`, children: _jsx(RulingsPanel, { rulings: state.rulings }) }), _jsx(PanelCard, { title: "\u6559\u8BAD\u8D26\uFF08\u53EA\u8BFB\uFF09", count: `${String(state.lessons.count)} 条`, children: _jsx(LessonsPanel, { lessons: state.lessons }) })] }), _jsx(PanelCard, { title: "\u65B9\u6848\u7248\u672C\u4E0E\u5F85\u91CD\u7B7E\u9879", count: state.plan.version === null ? '没有版本号' : `v${String(state.plan.version)}`, children: _jsx(PlanPanel, { plan: state.plan, stale: report?.stale ?? [] }) }), _jsx(PanelCard, { title: "\u8C03\u7814\u7ED3\u8BBA\uFF1A\u57FA\u7EBF\u3001\u6307\u6807\u3001\u8FD8\u6CA1\u89E3\u91CA\u7684\u73B0\u8C61", count: "\u6765\u81EA literature/survey.md", children: _jsx(SurveyBrief, { survey: digest.survey, literature: state.literature }) }), _jsx(PanelCard, { title: "\u589E\u91CF\u5B9A\u4F4D", count: `${String(digest.novelty.neighbors.length)} 个最近邻`, children: _jsx(NoveltyMap, { novelty: digest.novelty }) }), _jsx(PanelCard, { title: "\u68C0\u7D22\u6F0F\u6597", count: `${String(state.literature.searchLog.hits)} 条命中`, children: _jsx(SearchFunnel, { literature: state.literature }) })] })) : null, stage === 'prove' ? (_jsxs(_Fragment, { children: [_jsx(PanelCard, { title: "\u8DD1\u4E4B\u524D\u5148\u51BB\u7ED3\uFF1A\u9884\u6CE8\u518C", count: `${String(digest.prereg.length)} 个实验`, children: _jsx(PreregSheet, { prereg: digest.prereg }) }), _jsx(PanelCard, { title: "\u6211\u4EEC vs \u57FA\u7EBF", count: `${String(digest.baselines.length)} 组成对比较`, children: _jsx(BaselineBars, { pairs: digest.baselines, experiments: state.experiments }) }), digest.baselines.length === 0 ? null : (_jsx(PanelCard, { title: "\u9010\u6298\u79BB\u6563\u5EA6", count: "\u6BCF\u4E00\u6298\u90FD\u662F\u4E00\u4E2A\u70B9", children: _jsx(FoldStrips, { experiments: state.experiments }) })), _jsx(PanelCard, { title: "\u6BCF\u4E2A\u5B9E\u9A8C\u7684\u5224\u51B3", count: `${String(state.experiments.length)} 个`, children: _jsx(ExperimentsPanel, { experiments: state.experiments }) })] })) : null, stage === 'present' ? (_jsxs(_Fragment, { children: [_jsx(PanelCard, { title: "\u8BBA\u6587\u7ED3\u6784\uFF1A\u6BCF\u6761\u4E3B\u5F20\u843D\u5728\u54EA\u4E00\u8282", count: `${String(digest.paper.sections.length)} 节`, children: _jsx(PaperCoverage, { paper: digest.paper, state: state }) }), _jsx(PanelCard, { title: "\u5BA1\u7A3F\u4E0E\u9010\u6761\u56DE\u5E94", count: digest.review === null ? '还没有评审' : `${String(digest.review.items.length)} 条问题`, children: digest.review === null
                            ? _jsxs("div", { className: "ros-empty-line", children: [_jsx(Icon, { name: "rebuttal", size: 13 }), "\u8FD8\u6CA1\u6709 reviews/\u3002\u8BC4\u5BA1\u7ED3\u679C\u8FDB\u6765\u540E\u4F1A\u5728\u8FD9\u91CC\u9010\u6761\u5BF9\u7167\u56DE\u5E94\u3002"] })
                            : _jsx(ReviewMatrix, { review: digest.review }) }), _jsx(PanelCard, { title: "\u56FE\u4E0E\u56FE\u6CE8", count: `${String(digest.paper.figures.length)} 张有图注`, children: _jsx(FigureWall, { files: files, paper: digest.paper, imageSrc: srcOf, onFile: onFile }) }), _jsx(PanelCard, { title: "\u5199\u8FDB\u8BBA\u6587\u7684\u6570\u5B57", count: "\u6765\u81EA results.json", children: _jsx(BaselineBars, { pairs: digest.baselines, experiments: state.experiments }) })] })) : null, _jsx(GateStrip, { state: state, stage: stage, report: report, present: present, total: materialRequired.length, onFile: onFile, onCopyPrompt: onCopyPrompt, onCopyLine: onCopyLine }), _jsxs("details", { className: "ros-details", children: [_jsx("summary", { children: "\u672C\u9636\u6BB5\u89C4\u5219\u4E0E\u4EA7\u51FA\u8BF4\u660E" }), _jsx("p", { children: hint }), _jsx("p", { children: "\u95E8\u7981\u53EA\u68C0\u67E5\u6750\u6599\u9F50\u4E0D\u9F50\u3001\u6587\u4EF6\u4E4B\u95F4\u5BF9\u4E0D\u5BF9\u5F97\u4E0A\u3002\u5B83\u5224\u4E0D\u4E86\u7814\u7A76\u6210\u7ACB\u4E0E\u5426\uFF1A\u770B\u5230\u300C\u624B\u7EED\u9F50\u5168\u300D\u53EA\u8BF4\u660E\u8FD9\u4E00\u6BB5\u7684\u7EB8\u9762\u5DE5\u4F5C\u505A\u5B8C\u4E86\u3002\u540E\u7EED\u9636\u6BB5\u7684\u6750\u6599\u4F1A\u5217\u51FA\u6765\uFF0C\u4F46\u4E0D\u6321\u672C\u6BB5\u3002" }), _jsxs("p", { children: ["\u9636\u6BB5\u53EA\u6709\u4EBA\u7C7B\u80FD\u79FB\u52A8\uFF1A\u901A\u8FC7\u6572 ", _jsx("code", { children: passCommand() }), "\uFF0C\u56DE\u9000\u6572 ", _jsxs("code", { children: [backCommand(), "<\u7406\u7531>"] }), "\u3002\u56DE\u9000\u53EA\u79FB\u52A8\u9636\u6BB5\uFF0C\u4E0D\u6539\u65B9\u6848\u7248\u672C\uFF1B\u6539\u65B9\u6848\u5C31\u5728\u5F53\u524D\u9636\u6BB5\u5199 ", _jsx("code", { children: "plan.md" }), "\uFF0C\u7248\u672C\u7531\u5199\u5165\u901A\u9053\u52A0\u4E00\u3002"] })] })] }));
}
/**
 * The gate, demoted to one line.
 *
 * A checklist of finished files is the least valuable thing on the page: it
 * says "we have files", not "we found something". It stays one click away for
 * the moment a stage will not advance.
 */
function GateStrip({ state, stage, report, present, total, onFile, onCopyPrompt, onCopyLine }) {
    const pass = report?.pass === true;
    const missing = report?.missing ?? [];
    const auditErrors = report?.audit.errors ?? [];
    const later = report?.later ?? [];
    const behind = report?.behind ?? [];
    const failedSchemas = (report?.schemas ?? []).filter((schema) => !schema.ok);
    // 阻塞项里没有"待批决策"这一格了：段内没有审批，剩下的是待重签、缺对照与核对错误。
    const stale = report?.stale ?? [];
    const uncovered = (report?.comparisons ?? []).filter((slot) => !slot.covered);
    const blockers = missing.length + auditErrors.length + failedSchemas.length + stale.length + uncovered.length;
    const next = nextStageOf(stage);
    return (_jsxs("section", { className: `ros-gate-strip is-${pass ? 'pass' : 'blocked'}`, children: [_jsxs("div", { className: "ros-gate-summary", children: [_jsx(Icon, { name: pass ? 'check' : 'alert', size: 13 }), _jsx("b", { children: pass ? '手续齐全（不判研究）' : '手续不全' }), _jsxs("span", { children: [present, "/", total, " \u9879\u6750\u6599"] }), _jsx("span", { children: blockers === 0 ? '没有阻塞项' : `${String(blockers)} 个阻塞项` }), _jsx("span", { children: pass ? (next === undefined ? '这是最后一个阶段' : `下一步由人类敲 ${passCommand()}，进入「${stageLabel(next)}」`) : '补齐后由人类按 /ros-pass 进入下一段' }), pass && next !== undefined ? (_jsxs("button", { type: "button", className: "ros-btn is-primary", onClick: () => onCopyLine(passCommand()), children: [_jsx(Icon, { name: "copy", size: 13 }), "\u590D\u5236 ", passCommand()] })) : null] }), _jsxs("details", { children: [_jsx("summary", { children: "\u770B\u672C\u9636\u6BB5\u8981\u4EA4\u7684\u6750\u6599\u4E0E\u963B\u585E\u539F\u56E0" }), _jsxs("div", { className: "ros-gate-body", children: [_jsx(StageChecklist, { state: state, required: report?.required ?? [], onFile: onFile, onCopyPrompt: onCopyPrompt }), missing.length === 0 ? null : (_jsxs("div", { className: "ros-gate-missing", children: ["\u7F3A\uFF1A", missing.map((item) => artifactLabel(item)).join('、')] })), failedSchemas.length === 0 ? null : (_jsx("div", { className: "ros-gate-missing", children: failedSchemas.map((schema) => _jsxs("div", { children: [artifactLabel(schema.path), "\uFF1A", humanizeText(schema.errors.join('；'))] }, schema.path)) })), auditErrors.length === 0 ? null : (_jsx(AuditList, { report: report?.audit, onOpen: (path) => {
                                    const file = state.files.find((item) => item.path === path);
                                    if (file !== undefined)
                                        onFile(file);
                                } })), stale.length === 0 ? null : (_jsxs("div", { className: "ros-gate-missing", children: ["\u5F85\u91CD\u7B7E\uFF1A", stale.map((item) => `${artifactLabel(item.path)}（基于 v${String(item.basedOn ?? '?')}，方案已到 v${String(item.current)}）`).join('、')] })), uncovered.length === 0 ? null : (_jsxs("div", { className: "ros-gate-missing", children: ["\u5BF9\u7167\u7F3A\uFF1A", uncovered.map((slot) => slot.at).join('、'), "\u2014\u2014\u8FD9\u4E00\u683C\u53EA\u6709\u6A21\u578B\u81EA\u5DF1\u7684\u5224\u65AD"] })), later.length === 0 ? null : (_jsxs("div", { className: "ros-gate-note", children: ["\u540E\u7EED\u9636\u6BB5\u7684\u6750\u6599 ", later.length, " \u9879\uFF08\u63D0\u524D\u5199\u597D\uFF0C\u4E0D\u6321\u672C\u6BB5\uFF09\uFF1A", laterGroups(later).map((group) => `${group.label}（${String(group.count)}）`).join('、')] })), behind.length === 0 ? null : (_jsxs("div", { className: "ros-gate-note", children: ["\u57FA\u4E8E\u65E7\u7248\u65B9\u6848\u7684\u8BC1\u636E ", behind.length, " \u9879\uFF08\u53EA\u4F5C\u6EAF\u6E90\uFF0C\u4E0D\u6321\u95E8\u7981\uFF09\uFF1A", behind.map((item) => `${artifactLabel(item.path)}（v${String(item.basedOn ?? '?')}）`).join('、')] }))] })] })] }));
}
function PreviewView({ file, preview, loading, error, onBack, onCopyPath }) {
    return (_jsxs("div", { children: [_jsxs("button", { type: "button", className: "ros-preview-back", onClick: onBack, children: [_jsx(Icon, { name: "back", size: 13 }), "\u8FD4\u56DE"] }), _jsxs("div", { className: "ros-preview-head", children: [_jsx(Icon, { name: "file", size: 15 }), _jsx("span", { className: "ros-preview-path", children: file.path }), _jsx("span", { className: "ros-preview-meta", children: formatBytes(preview?.bytes) }), _jsxs("button", { type: "button", className: "ros-btn is-quiet", "aria-label": "\u590D\u5236\u8DEF\u5F84", onClick: onCopyPath, children: [_jsx(Icon, { name: "copy", size: 13 }), "\u590D\u5236\u8DEF\u5F84"] })] }), loading ? (_jsxs("div", { className: "ros-notice", children: [_jsx("span", { className: "ros-spinner" }), " \u8BFB\u53D6\u4E2D\u2026"] })) : error !== null ? (_jsxs("div", { className: "ros-notice", children: [_jsx("strong", { children: "\u8BFB\u53D6\u5931\u8D25" }), _jsx("div", { children: error })] })) : preview?.binary === true ? (_jsxs("div", { className: "ros-notice", children: [_jsx("strong", { children: "\u6B64\u6587\u4EF6\u4E0D\u5728\u9762\u677F\u5185\u9884\u89C8\u3002" }), _jsx("div", { children: "PDF / \u4E8C\u8FDB\u5236\u6587\u4EF6\u4ECD\u53EF\u5728\u6587\u4EF6\u7CFB\u7EDF\u6216\u8BBA\u6587\u89C6\u56FE\u4E2D\u6253\u5F00\u3002" })] })) : (_jsxs(_Fragment, { children: [/\.(md|markdown)$/i.test(file.path)
                        ? _jsx(MarkdownView, { text: preview?.text ?? '' })
                        : _jsx("pre", { className: "ros-pre", children: preview?.text ?? '' }), preview?.truncated === true ? (_jsx("div", { className: "ros-notice", children: "\u6587\u4EF6\u8D85\u8FC7 256KB\uFF0C\u8FD9\u91CC\u53EA\u663E\u793A\u524D 256KB\u3002" })) : null] }))] }));
}
/** Frame-level workbench: workspace, overview, seven stages, other, preview. */
export function Panel() {
    const open = useSyncExternalStore(panelStore.subscribe, panelStore.isExpanded, panelStore.isExpanded);
    const [workspaces, setWorkspaces] = useState([]);
    const [workspaceId, setWorkspaceId] = useState('');
    const [workspaceTitle, setWorkspaceTitle] = useState('');
    const [workspaceLoaded, setWorkspaceLoaded] = useState(false);
    const [projects, setProjects] = useState([]);
    const [projectsLoaded, setProjectsLoaded] = useState(false);
    const [registryNote, setRegistryNote] = useState(null);
    const [projectId, setProjectId] = useState('');
    const [state, setState] = useState(null);
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(false);
    const [selectedStage, setSelectedStage] = useState(null);
    const [selectedOther, setSelectedOther] = useState(false);
    const [selectedFile, setSelectedFile] = useState(null);
    const [preview, setPreview] = useState(null);
    const [previewError, setPreviewError] = useState(null);
    const [previewLoading, setPreviewLoading] = useState(false);
    const [toast, setToast] = useState(null);
    const loadInFlight = useRef(false);
    const toastTimer = useRef(null);
    // Card order and notes are browser-only: see client/viewState.ts.
    const view = useViewState(workspaceId);
    const notify = useCallback((text) => {
        setToast(text);
        if (toastTimer.current !== null)
            window.clearTimeout(toastTimer.current);
        toastTimer.current = window.setTimeout(() => { setToast(null); }, 2600);
    }, []);
    useEffect(() => () => {
        if (toastTimer.current !== null)
            window.clearTimeout(toastTimer.current);
    }, []);
    const load = useCallback(async (silent = false) => {
        if (workspaceId === '' || projectId === '') {
            setState(null);
            setError(null);
            return;
        }
        // A silent poll must not queue behind (or duplicate) an in-flight request.
        if (silent && loadInFlight.current)
            return;
        loadInFlight.current = true;
        if (!silent)
            setLoading(true);
        try {
            // A poll takes the cached projection; an explicit refresh asks for a
            // fresh one, which is what the button promises.
            const response = await fetch(`/research-os/state?workspace=${encodeURIComponent(workspaceId)}&project=${encodeURIComponent(projectId)}${silent ? '' : '&fresh=1'}`, { headers: { accept: 'application/json' } });
            const body = await response.json();
            if (!response.ok)
                throw new Error(body.error ?? `HTTP ${String(response.status)}`);
            setState(body);
            setError(null);
        }
        catch (cause) {
            setError(cause instanceof Error ? cause.message : String(cause));
        }
        finally {
            loadInFlight.current = false;
            if (!silent)
                setLoading(false);
        }
    }, [projectId, workspaceId]);
    // Resolve the DSH workspace from the current session, then fall back to the
    // user's last choice or the first registered workspace.
    useEffect(() => {
        if (!open)
            return;
        let cancelled = false;
        setWorkspaceLoaded(false);
        const session = currentSessionId();
        fetch(`/research-os/workspaces${session === '' ? '' : `?session=${encodeURIComponent(session)}`}`, {
            headers: { accept: 'application/json' },
        })
            .then(async (response) => {
            if (!response.ok)
                throw new Error(`HTTP ${String(response.status)}`);
            return (await response.json());
        })
            .then((body) => {
            if (cancelled)
                return;
            const list = Array.isArray(body.workspaces) ? body.workspaces : [];
            setWorkspaces(list);
            const saved = window.localStorage.getItem('research-os.workspace');
            const next = body.current
                ?? list.find((item) => item.id === saved)?.id
                ?? list[0]?.id
                ?? '';
            setWorkspaceId(next);
            setWorkspaceTitle(list.find((item) => item.id === next)?.title ?? '');
        })
            .catch((cause) => {
            if (!cancelled) {
                setWorkspaces([]);
                setWorkspaceId('');
                setError(cause instanceof Error ? cause.message : String(cause));
            }
        })
            .finally(() => { if (!cancelled)
            setWorkspaceLoaded(true); });
        return () => { cancelled = true; };
    }, [open]);
    useEffect(() => {
        if (!open || workspaceId === '') {
            setProjects([]);
            setProjectsLoaded(false);
            return;
        }
        let cancelled = false;
        setProjectsLoaded(false);
        fetch(`/research-os/projects?workspace=${encodeURIComponent(workspaceId)}`, {
            headers: { accept: 'application/json' },
        })
            .then(async (response) => {
            if (!response.ok)
                throw new Error(`HTTP ${String(response.status)}`);
            return (await response.json());
        })
            .then((body) => {
            if (cancelled)
                return;
            const list = Array.isArray(body.projects) ? body.projects : [];
            setProjects(list);
            setRegistryNote(body.registry?.source === 'legacy'
                ? '旧注册表 research/projects.yaml；新增项目后写入 .research-os/registry.yaml'
                : body.registry?.warnings?.[0] ?? null);
            const saved = window.localStorage.getItem(`research-os.project.${workspaceId}`)
                ?? window.localStorage.getItem('research-os.project');
            setProjectId((previous) => list.find((project) => project.id === saved)?.id
                ?? list.find((project) => project.id === previous)?.id
                ?? list[0]?.id
                ?? '');
        })
            .catch((cause) => {
            if (!cancelled) {
                setProjects([]);
                setRegistryNote(null);
                setError(cause instanceof Error ? cause.message : String(cause));
            }
        })
            .finally(() => { if (!cancelled)
            setProjectsLoaded(true); });
        return () => { cancelled = true; };
    }, [open, workspaceId]);
    useEffect(() => {
        setState(null);
        setSelectedStage(null);
        setSelectedOther(false);
        setSelectedFile(null);
    }, [projectId, workspaceId]);
    useEffect(() => {
        if (!open)
            return;
        void load();
        const timer = window.setInterval(() => {
            // Hidden tabs do not need to poll a 9p-backed workspace. One state read
            // costs ~1.4 s on /mnt/c (audit + seven stage checks), so the interval is
            // deliberately slow: the panel is a reading surface, not a live feed.
            if (!document.hidden)
                void load(true);
        }, 20000);
        return () => { window.clearInterval(timer); };
    }, [open, load]);
    useEffect(() => {
        if (!open)
            return;
        const onKey = (event) => {
            if (event.key !== 'Escape')
                return;
            if (selectedFile !== null) {
                setSelectedFile(null);
                return;
            }
            if (selectedOther) {
                setSelectedOther(false);
                return;
            }
            panelStore.close();
        };
        window.addEventListener('keydown', onKey);
        return () => { window.removeEventListener('keydown', onKey); };
    }, [open, selectedFile, selectedOther]);
    useEffect(() => {
        if (selectedFile === null || workspaceId === '' || projectId === '') {
            setPreview(null);
            setPreviewError(null);
            setPreviewLoading(false);
            return;
        }
        let cancelled = false;
        setPreview(null);
        setPreviewError(null);
        setPreviewLoading(true);
        fetch(`/research-os/file?workspace=${encodeURIComponent(workspaceId)}&project=${encodeURIComponent(projectId)}&path=${encodeURIComponent(selectedFile.path)}`, { headers: { accept: 'application/json' } })
            .then(async (response) => {
            const body = (await response.json());
            if (!response.ok)
                throw new Error(body.error ?? `HTTP ${String(response.status)}`);
            return body;
        })
            .then((body) => { if (!cancelled)
            setPreview(body); })
            .catch((cause) => {
            if (!cancelled)
                setPreviewError(cause instanceof Error ? cause.message : String(cause));
        })
            .finally(() => { if (!cancelled)
            setPreviewLoading(false); });
        return () => { cancelled = true; };
    }, [projectId, selectedFile, workspaceId]);
    const selectedProject = projects.find((project) => project.id === projectId);
    const projectTitle = asText(state?.project?.title, selectedProject?.title ?? 'Research OS');
    const currentStage = asText(state?.project?.stage, selectedProject?.stage ?? 'frame');
    const currentReport = reportFor(state, currentStage);
    const activeStage = selectedStage ?? currentStage;
    const activeReport = reportFor(state, activeStage);
    const projectRoot = state?.root ?? selectedProject?.root ?? projectId;
    const selectWorkspace = useCallback((id) => {
        if (id === workspaceId)
            return;
        window.localStorage.setItem('research-os.workspace', id);
        setWorkspaceId(id);
        setWorkspaceTitle(workspaces.find((item) => item.id === id)?.title ?? '');
        setProjectId('');
        setState(null);
    }, [workspaceId, workspaces]);
    const selectProject = useCallback((id) => {
        if (id === projectId)
            return;
        window.localStorage.setItem(`research-os.project.${workspaceId}`, id);
        setProjectId(id);
    }, [projectId, workspaceId]);
    const selectStage = useCallback((stage) => {
        setSelectedStage(stage);
        setSelectedOther(false);
        setSelectedFile(null);
    }, []);
    const selectOverview = useCallback(() => {
        setSelectedStage(null);
        setSelectedOther(false);
        setSelectedFile(null);
    }, []);
    const selectOther = useCallback(() => {
        setSelectedStage(null);
        setSelectedOther(true);
        setSelectedFile(null);
    }, []);
    const copyPrompt = useCallback(async () => {
        const command = buildPrompt(projectRoot, projectId, activeStage, activeReport);
        const ok = await copyText(command);
        notify(ok ? `已复制短指令「${command}」` : `在会话里输入：${command}`);
    }, [activeReport, activeStage, notify, projectId, projectRoot]);
    const copyOtherPrompt = useCallback(async () => {
        if (state === null)
            return;
        const command = buildOtherPrompt(projectRoot, projectId, state);
        const ok = await copyText(command);
        notify(ok ? `已复制短指令「${command}」` : `在会话里输入：${command}`);
    }, [notify, projectId, projectRoot, state]);
    const copyPath = useCallback(async () => {
        if (selectedFile === null)
            return;
        const ok = await copyText(selectedFile.path);
        notify(ok ? '路径已复制' : '复制失败');
    }, [notify, selectedFile]);
    /**
     * The one primary action: copy the command that moves the project one step.
     *
     * When the gate is open the command is `/ros-pass` — a human keystroke, not a
     * click. The workbench has no approve button any more; it only prints the line,
     * because the authority to leave a stage belongs to the person typing it.
     */
    const primary = useMemo(() => {
        if (state !== null && state.next.kind === 'advance')
            return { line: passCommand(), label: `复制 ${passCommand()}` };
        const skill = selectedStage !== null ? STAGE_SKILL[selectedStage] ?? 'ros' : STAGE_SKILL[currentStage] ?? 'ros';
        return { line: `/${skill} `, label: `复制 /${skill}` };
    }, [currentStage, selectedStage, state]);
    const copyLine = useCallback(async (line) => {
        const ok = await copyText(line);
        notify(ok ? `已复制「${line.trim()}」` : `在会话里输入：${line.trim()}`);
    }, [notify]);
    const title = selectedFile !== null
        ? basename(selectedFile.path)
        : selectedOther
            ? '其他'
            : selectedStage !== null
                ? stageLabel(selectedStage)
                : '总览';
    if (!open)
        return null;
    return (_jsxs("div", { className: "ros-layer", onMouseDown: (event) => {
            if (event.target === event.currentTarget)
                panelStore.close();
        }, children: [_jsx("div", { className: "ros-scrim" }), _jsxs("div", { className: "ros-workbench", role: "dialog", "aria-modal": "true", "aria-label": "Research OS", children: [_jsxs("aside", { className: "ros-side", children: [_jsxs("div", { className: "ros-side-head", children: [_jsx("div", { className: "ros-mark", children: "R" }), _jsx("div", { className: "ros-brand", children: _jsx("div", { className: "ros-brand-title", children: "Research OS" }) })] }), _jsxs("div", { className: "ros-project", children: [_jsx("div", { className: "ros-project-head", children: workspaces.length > 1 ? (_jsx("select", { className: "ros-project-select", value: workspaceId, "aria-label": "\u9009\u62E9\u5DE5\u4F5C\u533A", onChange: (event) => { selectWorkspace(event.target.value); }, children: workspaces.map((workspace) => (_jsx("option", { value: workspace.id, children: workspace.title }, workspace.id))) })) : (_jsx("div", { className: "ros-project-title", children: workspaceTitle || '未识别工作区' })) }), _jsx("div", { className: `ros-project-head ros-project-second${projectTitle === workspaceTitle ? ' is-same' : ''}`, children: projects.length > 1 ? (_jsx("select", { className: "ros-project-select", value: projectId, "aria-label": "\u9009\u62E9\u9879\u76EE", onChange: (event) => { selectProject(event.target.value); }, children: projects.map((project) => (_jsx("option", { value: project.id, children: project.title }, project.id))) })) : (_jsx("div", { className: "ros-project-title", children: projectTitle })) }), _jsx("div", { className: "ros-project-meta", children: projectId === ''
                                            ? '尚未选择项目'
                                            : `${projectRoot}${state?.structure.fixed === false ? ' · 结构待补齐' : state?.lifecycle === 'adopting' ? ' · 接管中' : ''}` }), projectsLoaded && projects.length === 0 ? (
                                    // The button is always visible now, so it must not open a dead end:
                                    // a workspace with no project says how to start one.
                                    _jsxs("div", { className: "ros-empty-project", children: [_jsx("b", { children: "\u8FD9\u4E2A\u5DE5\u4F5C\u533A\u8FD8\u6CA1\u6709\u79D1\u7814\u9879\u76EE" }), _jsx("p", { children: "\u6846\u67B6\u5728\u8FD9\u91CC\u4E0D\u62E6\u4EFB\u4F55\u4E1C\u897F\u3002\u8981\u5F00\u59CB\uFF0C\u5728\u4F1A\u8BDD\u91CC\u6572\uFF1A" }), _jsx("code", { children: "/ros-project new my-proj projects/my-proj \u6211\u7684\u8BFE\u9898" }), _jsx("p", { className: "muted", children: "\u4E09\u4E2A\u8BCD\u662F\uFF1A\u9879\u76EE id\uFF08\u5C0F\u5199\u82F1\u6587\uFF09\u3001\u76F8\u5BF9\u76EE\u5F55\u3001\u663E\u793A\u6807\u9898\u3002" })] })) : null] }), _jsxs("nav", { className: "ros-nav", "aria-label": "Research workbench", children: [_jsxs("button", { type: "button", className: `ros-nav-item${selectedStage === null && selectedFile === null && !selectedOther ? ' is-active' : ''}`, onClick: selectOverview, children: [_jsx("span", { className: "ros-nav-icon", children: _jsx(Icon, { name: "overview", size: 15 }) }), _jsx("span", { className: "ros-nav-text", children: "\u603B\u89C8" })] }), STAGE_ORDER.map((stage) => {
                                        const report = reportFor(state, stage);
                                        const current = stage === currentStage;
                                        return (_jsxs("button", { type: "button", className: `ros-nav-item${selectedStage === stage ? ' is-active' : ''}`, onClick: () => { selectStage(stage); }, children: [_jsx("span", { className: "ros-nav-icon", children: _jsx(Icon, { name: STAGE_ICONS[stage] ?? 'file', size: 15 }) }), _jsx("span", { className: "ros-nav-text", children: stageLabel(stage) }), _jsx("span", { className: `ros-dot ${dotClass(report, current)}` })] }, stage));
                                    }), _jsxs("button", { type: "button", className: `ros-nav-item${selectedOther ? ' is-active' : ''}`, onClick: selectOther, children: [_jsx("span", { className: "ros-nav-icon", children: _jsx(Icon, { name: "other", size: 15 }) }), _jsx("span", { className: "ros-nav-text", children: "\u5176\u4ED6" }), state !== null && state.other.counts.total > 0 ? (_jsx("span", { className: "ros-nav-count", children: state.other.counts.total })) : null] })] })] }), _jsxs("div", { className: "ros-shell", children: [_jsxs("header", { className: "ros-topbar", children: [_jsxs("div", { className: "ros-topbar-main", children: [_jsx("span", { className: "ros-topbar-project", children: projectTitle }), _jsx("span", { className: "ros-crumb", children: title }), state === null ? null : (_jsxs(_Fragment, { children: [_jsx("span", { className: "ros-chip is-accent", children: stageLabel(currentStage) }), _jsxs("span", { className: `ros-badge ${currentReport?.pass === true ? 'is-pass' : 'is-fail'}`, children: [_jsx(Icon, { name: currentReport?.pass === true ? 'check' : 'alert', size: 11 }), currentReport?.pass === true ? '手续齐全' : '手续不全'] })] }))] }), _jsxs("div", { className: "ros-topbar-actions", children: [_jsx(PrimaryAction, { line: primary.line, label: primary.label, onCopy: (line) => { void copyLine(line); } }), _jsxs("button", { type: "button", className: "ros-btn is-quiet", onClick: () => { void load(); }, disabled: loading, children: [_jsx(Icon, { name: "refresh", size: 13 }), loading ? '读取中' : '刷新'] }), _jsxs("button", { type: "button", className: "ros-btn is-quiet", title: "\u6536\u8D77\u5230\u53F3\u4FA7\u62BD\u5C49\uFF0C\u804A\u5929\u4FDD\u6301\u53EF\u89C1", onClick: () => { panelStore.openDock(); }, children: [_jsx(Icon, { name: "chevron", size: 13 }), "\u62BD\u5C49"] }), _jsxs("button", { type: "button", className: "ros-btn is-quiet", onClick: () => { panelStore.close(); }, children: [_jsx(Icon, { name: "close", size: 13 }), "\u5173\u95ED"] })] })] }), _jsxs("div", { className: "ros-content", children: [error !== null ? (_jsxs("div", { className: "ros-notice", children: [_jsx("strong", { children: "\u8BFB\u53D6\u5931\u8D25" }), _jsx("div", { children: error })] })) : null, !workspaceLoaded ? (_jsxs("div", { className: "ros-empty", children: [_jsx("span", { className: "ros-spinner" }), _jsx("div", { children: "\u8BFB\u53D6\u5DE5\u4F5C\u533A\u2026" })] })) : null, workspaceLoaded && workspaces.length === 0 ? (_jsxs("div", { className: "ros-empty", children: [_jsx(Icon, { name: "alert", size: 22 }), _jsx("div", { className: "ros-empty-title", children: "\u6CA1\u6709\u53EF\u7528\u5DE5\u4F5C\u533A" }), _jsx("div", { children: "\u5148\u5728 DSH \u4E2D\u6253\u5F00\u4E00\u4E2A\u5DE5\u4F5C\u533A\uFF0C\u5E76\u5728\u5176\u4E2D\u767B\u8BB0\u79D1\u7814\u9879\u76EE\u3002" })] })) : null, workspaceLoaded && workspaces.length > 0 && !projectsLoaded && state === null && error === null ? (_jsxs("div", { className: "ros-empty", children: [_jsx("span", { className: "ros-spinner" }), _jsx("div", { children: "\u8BFB\u53D6\u9879\u76EE\u5217\u8868\u2026" })] })) : null, projectsLoaded && workspaceId !== '' && projects.length === 0 ? (_jsxs("div", { className: "ros-empty", children: [_jsx(Icon, { name: "file", size: 22 }), _jsx("div", { className: "ros-empty-title", children: "\u8FD8\u6CA1\u6709\u79D1\u7814\u9879\u76EE" }), _jsxs("div", { children: ["\u767B\u8BB0\u5728 ", _jsx("code", { children: ".research-os/registry.yaml" }), "\uFF1B\u8FD9\u91CC\u53EA\u8BFB\uFF0C\u767B\u8BB0\u7531\u6587\u4EF6\u51B3\u5B9A\u3002"] })] })) : null, projectsLoaded && projectId !== '' && state === null && error === null ? (_jsxs("div", { className: "ros-empty", children: [_jsx("span", { className: "ros-spinner" }), _jsx("div", { children: "\u8BFB\u53D6\u9879\u76EE\u72B6\u6001\u2026" })] })) : null, state !== null && state.project === null ? (_jsxs("div", { className: "ros-empty", children: [_jsx(Icon, { name: "file", size: 22 }), _jsx("div", { className: "ros-empty-title", children: "\u9879\u76EE\u6587\u4EF6\u7F3A\u5931" }), _jsxs("div", { children: ["\u5DF2\u767B\u8BB0\uFF0C\u4F46 ", projectRoot, "/project.yaml \u4E0D\u5B58\u5728\u6216\u4E0D\u53EF\u8BFB\u3002\u5728\u4F1A\u8BDD\u8F93\u5165 ", _jsx("code", { children: "/ros \u8865\u9F50\u56FA\u5B9A\u7ED3\u6784" }), "\u3002"] })] })) : null, state !== null && state.project !== null && selectedFile !== null ? (_jsx(PreviewView, { file: selectedFile, preview: preview, loading: previewLoading, error: previewError, onBack: () => { setSelectedFile(null); }, onCopyPath: () => { void copyPath(); } })) : null, state !== null && state.project !== null && selectedFile === null && selectedOther ? (_jsx(OtherView, { workspaceId: workspaceId, projectId: projectId, state: state, onCopyPrompt: () => { void copyOtherPrompt(); } })) : null, state !== null && state.project !== null && selectedFile === null && !selectedOther && selectedStage !== null ? (_jsx(StageView, { state: state, stage: selectedStage, report: activeReport, workspaceId: workspaceId, projectId: projectId, onFile: setSelectedFile, onCopyPrompt: () => { void copyPrompt(); }, onCopyLine: (line) => { void copyLine(line); } })) : null, state !== null && state.project !== null && selectedFile === null && !selectedOther && selectedStage === null ? (_jsx(Overview, { state: state, currentStage: currentStage, currentReport: currentReport, workspaceId: workspaceId, projectId: projectId, onFile: setSelectedFile, onCopyPrompt: () => { void copyPrompt(); }, view: view })) : null] })] }), toast !== null ? _jsx("div", { className: "ros-toast", children: toast }) : null] })] }));
}
