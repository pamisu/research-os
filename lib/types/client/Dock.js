import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AuditList } from './AuditList.js';
import { artifactLabel, humanizeText, nextActionKindLabel, passCommand } from './labels.js';
import { api, copyText, currentSessionId, focusComposer, sessionCommand } from './api.js';
import { Icon } from './icons.js';
import { OtherView } from './OtherView.js';
import { ProjectTab } from './ProjectTab.js';
import { SkillPalette } from './SkillPalette.js';
import { kernelStatus, panelStore } from './store.js';
import { ComparisonCoveragePanel, LessonsPanel, PlanPanel, RulingsPanel } from './Dashboard.js';
// 三阶段：立题 / 实证 / 成稿。
const STAGE_ORDER = ['frame', 'prove', 'present'];
const STAGE_LABELS = {
    frame: '立题',
    prove: '实证',
    present: '成稿',
};
const STAGE_ICONS = {
    frame: 'plan',
    prove: 'experiment',
    present: 'writing',
};
function stageLabel(stage) {
    return stage === undefined ? '' : STAGE_LABELS[stage] ?? stage;
}
function reportFor(state, stage) {
    if (state === null)
        return undefined;
    return state.stageReports.find((report) => report.stage === stage) ?? (state.gate.stage === stage ? state.gate : undefined);
}
/** 上次离开后发生了什么：写入、账本变更、阶段移动。决策计数随之取消。 */
function digestFor(state, workspaceId, projectId) {
    if (workspaceId === '' || projectId === '')
        return null;
    const key = `research-os.seen.${workspaceId}.${projectId}`;
    const seen = window.localStorage.getItem(key);
    const events = state.timeline.events;
    const latest = events.at(-1)?.ts ?? new Date().toISOString();
    if (seen === null) {
        window.localStorage.setItem(key, latest);
        return null;
    }
    const fresh = events.filter((event) => event.ts > seen);
    if (fresh.length === 0)
        return null;
    const ledgerTypes = ['plan.write', 'ruling.write', 'lesson.retire', 'comparison.write'];
    return {
        writes: fresh.filter((event) => event.type === 'artifact.write').length,
        ledgers: fresh.filter((event) => ledgerTypes.includes(event.type)).length,
        advances: fresh.filter((event) => event.type === 'stage.advance' || event.type === 'stage.back').length,
        total: fresh.length,
        latest,
    };
}
/**
 * Non-modal right drawer.
 *
 * It is the observation/decision plane: it never covers the chat, it never asks
 * the human to write research instructions, and every commitment button calls
 * the same kernel route the chat tool uses.
 */
export function Dock() {
    const view = useSyncExternalStore(panelStore.subscribe, panelStore.view, panelStore.view);
    const open = view === 'dock';
    const [workspaces, setWorkspaces] = useState([]);
    const [workspaceId, setWorkspaceId] = useState('');
    const [projects, setProjects] = useState([]);
    const [projectId, setProjectId] = useState('');
    const [state, setState] = useState(null);
    const [skills, setSkills] = useState(null);
    const [tab, setTab] = useState('now');
    const [error, setError] = useState(null);
    const [toast, setToast] = useState(null);
    const [workspacesLoaded, setWorkspacesLoaded] = useState(false);
    const [projectsLoaded, setProjectsLoaded] = useState(false);
    const [mode, setMode] = useState('unjoined');
    const [digest, setDigest] = useState(null);
    const toastTimer = useRef(null);
    const notify = useCallback((text) => {
        setToast(text);
        if (toastTimer.current !== null)
            window.clearTimeout(toastTimer.current);
        toastTimer.current = window.setTimeout(() => { setToast(null); }, 3200);
    }, []);
    useEffect(() => () => {
        if (toastTimer.current !== null)
            window.clearTimeout(toastTimer.current);
    }, []);
    // Reserve the frame's right edge so the chat stays fully visible; without
    // :has() support the drawer simply overlays the right side instead.
    useEffect(() => {
        const root = document.documentElement;
        if (view === 'dock')
            root.setAttribute('data-ros-dock-open', '');
        else
            root.removeAttribute('data-ros-dock-open');
        return () => { root.removeAttribute('data-ros-dock-open'); };
    }, [view]);
    // ── data loading ──────────────────────────────────────────────────────────
    const loadState = useCallback(async (silent) => {
        if (workspaceId === '' || projectId === '')
            return;
        try {
            setState(await api.state(workspaceId, projectId));
            setError(null);
        }
        catch (cause) {
            setError(cause instanceof Error ? cause.message : String(cause));
            if (!silent)
                setState(null);
        }
    }, [projectId, workspaceId]);
    /**
     * Follow the session's workspace, not the dropdown's.
     *
     * Switching workspaces is a local event: the shell writes the active session to
     * localStorage. Watching that key once a second costs nothing and reacts in
     * about that long, while the network refresh stays on a slow timer for the
     * things only the server knows (a pause or resume from another tab). Adopting
     * `current` only when it changes keeps an explicit dropdown pick intact.
     */
    const followedCurrent = useRef(null);
    const initialised = useRef(false);
    useEffect(() => {
        let cancelled = false;
        const load = () => {
            api.workspaces()
                .then((body) => {
                if (cancelled)
                    return;
                setWorkspaces(body.workspaces);
                setMode(body.mode);
                const current = body.current;
                if (current !== null && current !== followedCurrent.current) {
                    followedCurrent.current = current;
                    setWorkspaceId(current);
                }
                else if (!initialised.current) {
                    const saved = window.localStorage.getItem('research-os.workspace');
                    const next = current ?? body.workspaces.find((item) => item.id === saved)?.id ?? body.workspaces[0]?.id ?? '';
                    if (current !== null)
                        followedCurrent.current = current;
                    setWorkspaceId(next);
                }
                initialised.current = true;
            })
                .catch((cause) => {
                if (!cancelled)
                    setError(cause instanceof Error ? cause.message : String(cause));
            })
                .finally(() => { if (!cancelled)
                setWorkspacesLoaded(true); });
        };
        load();
        // A switch of workspaces changes this key; polling the string locally is a
        // few microseconds and needs no request.
        let lastSession = currentSessionId();
        const watch = window.setInterval(() => {
            if (document.hidden)
                return;
            const session = currentSessionId();
            if (session === lastSession)
                return;
            lastSession = session;
            load();
        }, 1_000);
        // The host announces every command it runs, so a pause or a new project
        // arrives without asking. The timer below is only the safety net for changes
        // nothing here can hear: a registry edited on disk, or this tab reconnecting.
        let source = null;
        try {
            source = new EventSource('/research-os/watch');
            source.onmessage = () => { load(); };
        }
        catch {
            source = null;
        }
        const timer = window.setInterval(() => { if (!document.hidden)
            load(); }, 30_000);
        const onVisible = () => { if (!document.hidden)
            load(); };
        document.addEventListener('visibilitychange', onVisible);
        api.skills().then((body) => { if (!cancelled)
            setSkills(body); }).catch(() => undefined);
        return () => {
            cancelled = true;
            window.clearInterval(watch);
            window.clearInterval(timer);
            source?.close();
            document.removeEventListener('visibilitychange', onVisible);
        };
    }, []);
    useEffect(() => {
        if (workspaceId === '')
            return;
        let cancelled = false;
        api.projects(workspaceId)
            .then((body) => {
            if (cancelled)
                return;
            // The light is driven by the session's workspace (`api.workspaces`), not
            // by this dropdown: two sources for one light is how it went stale.
            setProjects(body.projects);
            const saved = window.localStorage.getItem(`research-os.project.${workspaceId}`);
            const active = body.projects.filter((project) => project.archived !== true);
            const next = body.selected
                ?? active.find((project) => project.id === saved)?.id
                ?? active[0]?.id
                ?? '';
            setProjectId(next);
            // Persist the default. The dropdown can show a project the host has not
            // been told about, and then a slash command in the same workspace answers
            // "multiple projects, pick one" while the panel says it is already
            // showing one. One source of truth, written once, on first load.
            if (body.selected === null || body.selected === undefined) {
                if (next !== '')
                    window.localStorage.setItem(`research-os.project.${workspaceId}`, next);
                if (next !== '')
                    void api.select(workspaceId, next).catch(() => undefined);
            }
        })
            .catch((cause) => {
            if (!cancelled) {
                setProjects([]);
                setError(cause instanceof Error ? cause.message : String(cause));
            }
        })
            .finally(() => { if (!cancelled)
            setProjectsLoaded(true); });
        return () => { cancelled = true; };
    }, [workspaceId]);
    useEffect(() => {
        setState(null);
    }, [projectId, workspaceId]);
    useEffect(() => {
        if (workspaceId === '' || projectId === '')
            return;
        void loadState(true);
        const timer = window.setInterval(() => {
            if (!document.hidden)
                void loadState(true);
        }, open ? 10000 : 30000);
        return () => { window.clearInterval(timer); };
    }, [loadState, open, projectId, workspaceId]);
    useEffect(() => {
        if (!open)
            return;
        const onKey = (event) => {
            if (event.key === 'Escape')
                panelStore.close();
        };
        window.addEventListener('keydown', onKey);
        return () => { window.removeEventListener('keydown', onKey); };
    }, [open]);
    // Publish the badge status for the sidebar footer.
    useEffect(() => {
        if (state === null) {
            kernelStatus.set({
                pending: 0, stage: '', project: '', projectTitle: '', gatePass: false, error,
                projects: projects.filter((item) => item.archived !== true).length,
                mode,
                ready: projectsLoaded,
            });
            return;
        }
        kernelStatus.set({
            // 侧栏角标改成待重签项数：段内没有待批决策了，但"方案改了、主张还是旧版"仍需一眼可见。
            pending: state.gate.stale.length,
            stage: state.stage,
            project: projectId,
            projectTitle: state.title,
            gatePass: state.gate.pass,
            error,
            projects: projects.filter((item) => item.archived !== true).length,
            mode,
            ready: projectsLoaded,
        });
    }, [error, mode, projectId, projects, projectsLoaded, state]);
    // ── actions ───────────────────────────────────────────────────────────────
    const selectProject = useCallback((id) => {
        setProjectId(id);
        window.localStorage.setItem(`research-os.project.${workspaceId}`, id);
        if (workspaceId !== '')
            void api.select(workspaceId, id).catch(() => undefined);
    }, [workspaceId]);
    const selectWorkspace = useCallback((id) => {
        window.localStorage.setItem('research-os.workspace', id);
        setWorkspaceId(id);
        setProjectId('');
        setState(null);
    }, []);
    /**
     * Copy the line the human must type. Sending it as a message would not work:
     * only a keystroke opens the write channel, and a message is not keystrokes.
     */
    const deliver = useCallback(async (command) => {
        const ok = await copyText(command);
        focusComposer();
        notify(ok ? `已复制「${command.trim()}」` : `在会话里输入：${command.trim()}`);
    }, [notify]);
    const startSkill = useCallback(async (skill) => {
        await deliver(sessionCommand(skill));
    }, [deliver]);
    const startPrompt = useCallback(async (text) => {
        await deliver(`/ros ${text}`);
    }, [deliver]);
    const markDigestSeen = useCallback(() => {
        if (digest === null || workspaceId === '' || projectId === '')
            return;
        window.localStorage.setItem(`research-os.seen.${workspaceId}.${projectId}`, digest.latest);
        setDigest(null);
    }, [digest, projectId, workspaceId]);
    /** 工作台不能替人移动阶段；它只复制那一行，人自己敲。 */
    const copyLine = useCallback(async (line) => {
        const ok = await copyText(line);
        focusComposer();
        notify(ok ? `已复制「${line}」` : `在会话里输入：${line}`);
    }, [notify]);
    const copyPass = useCallback(async () => {
        await copyLine(passCommand());
    }, [copyLine]);
    // ── derived ───────────────────────────────────────────────────────────────
    const selectedProject = projects.find((project) => project.id === projectId);
    const title = state?.title ?? selectedProject?.title ?? 'Research OS';
    const stage = state?.stage ?? selectedProject?.stage ?? 'frame';
    const staleCount = state?.gate.stale.length ?? 0;
    if (view !== 'dock')
        return null;
    const gate = state?.gate;
    const nextKind = state?.next.kind ?? 'idle';
    const nextSkill = state?.next.skill ?? 'ros';
    const nextDetail = state?.next.missing !== undefined && state.next.missing.length > 0
        ? `缺：${state.next.missing.map((item) => artifactLabel(item)).join('、')}`
        : humanizeText(state?.next.detail ?? '');
    return (_jsxs("aside", { className: "ros-dock", "aria-label": "Research OS \u5DE5\u4F5C\u53F0", "data-ros-dock": "open", children: [_jsxs("header", { className: "ros-dock-head", children: [_jsxs("div", { className: "ros-dock-brand", children: [_jsx("span", { className: "ros-mark", children: "R" }), _jsxs("div", { className: "ros-dock-brand-text", children: [_jsx("div", { className: "ros-dock-title", children: "Research OS" }), _jsx("div", { className: "ros-dock-sub", children: state === null ? '未连接项目' : `${stageLabel(stage)} · ${gate?.pass === true ? '手续齐全' : '手续不全'}` })] })] }), _jsxs("div", { className: "ros-dock-head-actions", children: [_jsx("button", { type: "button", className: "ros-btn is-quiet ros-icon-btn", "aria-label": "\u5237\u65B0", title: "\u5237\u65B0", onClick: () => { void loadState(false); }, children: _jsx(Icon, { name: "refresh", size: 14 }) }), _jsx("button", { type: "button", className: "ros-btn is-quiet ros-icon-btn", "aria-label": "\u6536\u8D77\u4E3A\u4FA7\u8FB9\u6309\u94AE", title: "\u6536\u8D77", onClick: () => { panelStore.close(); }, children: _jsx(Icon, { name: "close", size: 14 }) })] })] }), _jsxs("button", { type: "button", className: "ros-dock-expand", onClick: () => { panelStore.openExpanded(); }, children: [_jsx(Icon, { name: "overview", size: 14 }), "\u5C55\u5F00\u5168\u5C4F\u5DE5\u4F5C\u53F0", _jsx(Icon, { name: "chevron", size: 12 })] }), digest === null ? null : (_jsxs("div", { className: "ros-digest", role: "status", children: [_jsxs("span", { children: ["\u4E0A\u6B21\u79BB\u5F00\u540E\uFF1A+", digest.writes, " \u5199\u5165 \u00B7 +", digest.ledgers, " \u8D26\u672C \u00B7 +", digest.advances, " \u9636\u6BB5\u79FB\u52A8", digest.total > digest.writes + digest.ledgers + digest.advances ? `（共 ${digest.total} 条事件）` : ''] }), _jsx("button", { type: "button", className: "ros-link-btn", onClick: markDigestSeen, children: "\u6807\u8BB0\u5DF2\u8BFB" })] })), _jsxs("div", { className: "ros-dock-selects", children: [workspaces.length > 1 ? (_jsx("select", { className: "ros-select", value: workspaceId, "aria-label": "\u5DE5\u4F5C\u533A", onChange: (event) => { selectWorkspace(event.target.value); }, children: workspaces.map((workspace) => _jsx("option", { value: workspace.id, children: workspace.title }, workspace.id)) })) : null, projects.length > 0 ? (_jsx("select", { className: "ros-select", value: projectId, "aria-label": "\u9879\u76EE", onChange: (event) => { selectProject(event.target.value); }, children: projects.map((project) => (_jsxs("option", { value: project.id, children: [project.title, project.archived === true ? '（已归档）' : ''] }, project.id))) })) : (_jsx("div", { className: "ros-dock-empty-line", children: workspacesLoaded ? '该工作区还没有登记项目（见 .research-os/registry.yaml）' : '读取工作区…' })), _jsx("div", { className: "ros-dock-stage-strip", "aria-label": "\u4E09\u9636\u6BB5", children: STAGE_ORDER.map((item) => {
                            const report = reportFor(state, item);
                            const current = item === stage;
                            return (_jsx("span", { className: `ros-stage-pip${report?.pass === true ? ' is-pass' : ''}${current ? ' is-current' : ''}`, title: `${stageLabel(item)}：${report?.pass === true ? '通过' : '未通过'}`, children: _jsx(Icon, { name: STAGE_ICONS[item] ?? 'file', size: 12 }) }, item));
                        }) })] }), _jsx("nav", { className: "ros-dock-tabs", "aria-label": "\u5DE5\u4F5C\u53F0\u5206\u9875", children: ['now', 'project', 'other'].map((item) => (_jsxs("button", { type: "button", className: `ros-dock-tab${tab === item ? ' is-active' : ''}`, onClick: () => { setTab(item); }, children: [item === 'now' ? 'Now' : item === 'project' ? 'Project' : 'Other', item === 'now' && staleCount > 0 ? _jsx("span", { className: "ros-dock-tab-badge", children: staleCount }) : null] }, item))) }), _jsxs("div", { className: "ros-dock-body", children: [error === null ? null : _jsx("div", { className: "ros-notice", children: error }), workspacesLoaded && workspaces.length === 0 ? (_jsxs("div", { className: "ros-empty", children: [_jsx(Icon, { name: "alert", size: 20 }), _jsx("div", { children: "\u6CA1\u6709\u53EF\u7528\u5DE5\u4F5C\u533A" })] })) : null, tab === 'now' ? (_jsx(_Fragment, { children: state === null ? (_jsxs("div", { className: "ros-empty", children: [_jsx("span", { className: "ros-spinner" }), _jsx("div", { children: "\u8BFB\u53D6\u9879\u76EE\u72B6\u6001\u2026" })] })) : (_jsxs(_Fragment, { children: [_jsxs("section", { className: "ros-next", children: [_jsxs("div", { className: "ros-next-kicker", children: ["\u4E0B\u4E00\u6B65 \u00B7 ", nextActionKindLabel(nextKind)] }), _jsx("div", { className: "ros-next-label", children: state.next.label }), nextDetail === '' ? null : _jsx("div", { className: "ros-next-detail", children: nextDetail }), _jsxs("div", { className: "ros-next-actions", children: [nextKind === 'artifact' ? (_jsx(_Fragment, { children: _jsxs("button", { type: "button", className: "ros-btn is-primary", onClick: () => { void startSkill(nextSkill); }, children: [_jsx(Icon, { name: "copy", size: 13 }), "\u5728\u4F1A\u8BDD\u4E2D\u5F00\u59CB"] }) })) : null, nextKind === 'advance' ? (_jsxs("button", { type: "button", className: "ros-btn is-primary", onClick: () => { void copyPass(); }, children: [_jsx(Icon, { name: "copy", size: 13 }), passCommand(), "\uFF08\u901A\u8FC7", stageLabel(stage), "\uFF0C\u8FDB\u5165", stageLabel(gate?.next ?? ''), "\uFF09"] })) : null, _jsxs("button", { type: "button", className: "ros-btn", onClick: () => { void startSkill('ros'); }, children: [_jsx(Icon, { name: "spark", size: 13 }), "\u7528 ros \u8BF4\u660E"] })] })] }), _jsxs("section", { className: "ros-dock-section", id: "ros-plan", children: [_jsxs("div", { className: "ros-dock-section-head", children: [_jsx("span", { children: "\u65B9\u6848\u7248\u672C\u4E0E\u5F85\u91CD\u7B7E\u9879" }), _jsx("span", { className: "ros-dock-count", children: state.plan.version === null ? '没有版本号' : `v${String(state.plan.version)}` })] }), _jsx(PlanPanel, { plan: state.plan, stale: gate?.stale ?? [] })] }), _jsxs("section", { className: "ros-dock-section", id: "ros-rulings", children: [_jsxs("div", { className: "ros-dock-section-head", children: [_jsx("span", { children: "\u88C1\u51B3\u8D26\uFF08\u53EA\u8BFB\uFF09" }), _jsx("span", { className: "ros-dock-count", children: state.rulings.count })] }), _jsx(RulingsPanel, { rulings: state.rulings })] }), _jsxs("section", { className: "ros-dock-section", id: "ros-lessons", children: [_jsxs("div", { className: "ros-dock-section-head", children: [_jsx("span", { children: "\u6559\u8BAD\u8D26\uFF08\u53EA\u8BFB\uFF09" }), _jsx("span", { className: "ros-dock-count", children: state.lessons.count })] }), _jsx(LessonsPanel, { lessons: state.lessons })] }), _jsxs("section", { className: "ros-dock-section", id: "ros-comparisons", children: [_jsxs("div", { className: "ros-dock-section-head", children: [_jsx("span", { children: "\u5BF9\u7167\u8986\u76D6" }), _jsx("span", { className: "ros-dock-count", children: state.comparisons.length })] }), _jsx(ComparisonCoveragePanel, { comparisons: state.comparisons, coverage: gate?.comparisons ?? [] })] }), _jsxs("section", { className: "ros-dock-section", id: "ros-gate", children: [_jsxs("div", { className: "ros-dock-section-head", children: [_jsxs("span", { children: ["\u95E8\u7981\uFF08", stageLabel(stage), "\uFF09"] }), _jsx("span", { className: `ros-mini-badge ${gate?.pass === true ? 'is-pass' : 'is-fail'}`, children: gate?.pass === true ? '齐全' : '不全' })] }), gate === undefined ? null : (_jsxs(_Fragment, { children: [gate.missing.length > 0 ? (_jsxs("div", { className: "ros-gate-row is-fail", children: [_jsx("span", { children: "\u7F3A\u5C11" }), _jsx("div", { children: gate.missing.map((item) => _jsx("code", { title: item, children: artifactLabel(item) }, item)) })] })) : null, gate.stale.length > 0 ? (_jsxs("div", { className: "ros-gate-row is-fail", children: [_jsx("span", { children: "\u5F85\u91CD\u7B7E" }), _jsx("div", { children: gate.stale.map((item) => _jsx("code", { title: item.path, children: artifactLabel(item.path) }, item.path)) })] })) : null, gate.comparisons.filter((slot) => !slot.covered).length > 0 ? (_jsxs("div", { className: "ros-gate-row is-fail", children: [_jsx("span", { children: "\u7F3A\u5BF9\u7167" }), _jsx("div", { children: gate.comparisons.filter((slot) => !slot.covered).map((slot) => _jsx("code", { children: slot.at }, slot.at)) })] })) : null, gate.schemas.filter((item) => !item.ok).length > 0 ? (_jsxs("div", { className: "ros-gate-row is-fail", children: [_jsx("span", { children: "schema" }), _jsx("div", { children: gate.schemas.filter((item) => !item.ok).map((item) => (_jsxs("div", { children: [_jsx("code", { title: item.path, children: artifactLabel(item.path) }), " ", humanizeText(item.errors.join('；'))] }, item.path))) })] })) : null, gate.warnings.map((warning) => _jsxs("div", { className: "ros-gate-row is-warn", children: [_jsx("span", { children: "\u6CE8\u610F" }), _jsx("div", { children: humanizeText(warning) })] }, warning)), state.integrity.tracked === false ? (_jsxs("div", { className: "ros-gate-row is-warn", children: [_jsx("span", { children: "\u6CE8\u610F" }), _jsx("div", { children: "project.yaml \u7684 stage \u4E0E ledger \u4E0D\u4E00\u81F4\uFF1B\u9636\u6BB5\u53EF\u80FD\u88AB\u624B\u6539\u8FC7\u3002" })] })) : null, state.structure.fixed ? null : (_jsxs("div", { className: "ros-gate-row is-warn", children: [_jsx("span", { children: "\u7ED3\u6784" }), _jsxs("div", { children: ["\u56FA\u5B9A\u76EE\u5F55\u4E0D\u5B8C\u6574\uFF1B\u5728\u4F1A\u8BDD\u91CC\u8F93\u5165 ", _jsx("code", { children: "/ros \u8865\u9F50\u56FA\u5B9A\u7ED3\u6784" }), "\u3002"] })] }))] }))] }), _jsx(SkillPalette, { skills: skills, stage: stage, onStart: (skill) => { void startSkill(skill); }, onExpand: () => { panelStore.openExpanded(); } }), _jsxs("section", { className: "ros-dock-section", children: [_jsxs("div", { className: "ros-dock-section-head", children: [_jsx("span", { children: "\u6838\u5BF9" }), _jsxs("span", { className: "ros-dock-count", children: [state.audit.errors.length, " \u9519\u8BEF \u00B7 ", state.audit.warnings.length, " \u63D0\u9192"] })] }), _jsx(AuditList, { report: state.audit, compact: true, limit: 3, onFix: (issue) => { void startPrompt(`修复核对错误：${issue.code}（${issue.message}）`); } })] }), _jsxs("section", { className: "ros-dock-section", children: [_jsx("div", { className: "ros-dock-section-head", children: _jsx("span", { children: "\u9879\u76EE" }) }), _jsxs("div", { className: "ros-dock-attrs", children: [_jsxs("div", { children: [_jsx("span", { children: "\u6839\u76EE\u5F55" }), _jsx("code", { children: state.root })] }), _jsxs("div", { children: [_jsx("span", { children: "\u9636\u6BB5" }), _jsx("span", { children: stageLabel(stage) })] }), _jsxs("div", { children: [_jsx("span", { children: "\u63A5\u7BA1" }), _jsx("span", { children: state.lifecycle === 'active' ? '已激活' : '进行中' })] }), _jsxs("div", { children: [_jsx("span", { children: "\u65B9\u6848" }), _jsxs("span", { children: [state.plan.version === null ? '没有版本号' : `v${String(state.plan.version)}`, state.plan.stale ? ' · 有待重签项' : ''] })] }), _jsxs("div", { children: [_jsx("span", { children: "\u8D26\u672C" }), _jsxs("span", { children: ["\u88C1\u51B3 ", state.rulings.count, " \u6761 \u00B7 \u6559\u8BAD ", state.lessons.count, " \u6761 \u00B7 \u5BF9\u7167 ", state.comparisons.length, " \u5F20"] })] }), _jsxs("div", { children: [_jsx("span", { children: "ledger" }), _jsxs("span", { children: [state.timeline.total, " \u6761"] })] })] }), _jsx("p", { className: "ros-hint", children: "\u767B\u8BB0\u7531 `.research-os/registry.yaml` \u51B3\u5B9A\uFF1B\u754C\u9762\u53EA\u8BFB\u3002" })] })] })) })) : null, tab === 'project' && state !== null ? (_jsx(ProjectTab, { state: state, workspaceId: workspaceId, projectId: projectId, onToast: notify })) : null, tab === 'other' && state !== null ? (_jsx(OtherView, { workspaceId: workspaceId, projectId: projectId, state: state, onCopyPrompt: () => { void startSkill('ros'); } })) : null] }), _jsxs("footer", { className: "ros-dock-foot", children: [_jsx("span", { children: title }), _jsx("span", { className: "ros-dock-foot-hint", children: "\u9636\u6BB5\u53EA\u5728\u4F1A\u8BDD\uFF1A/ros-pass \u901A\u8FC7 \u00B7 /ros-back <\u7406\u7531> \u56DE\u9000" })] }), toast === null ? null : _jsx("div", { className: "ros-toast is-dock", children: toast })] }));
}
