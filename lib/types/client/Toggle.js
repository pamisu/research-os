import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useSyncExternalStore } from 'react';
import { kernelStatus, panelStore } from './store.js';
/** Sidebar-footer toggle plus the stale-artifact badge. */
export function Toggle() {
    const open = useSyncExternalStore(panelStore.subscribe, panelStore.isOpen, panelStore.isOpen);
    const status = useSyncExternalStore(kernelStatus.subscribe, kernelStatus.getSnapshot, kernelStatus.getSnapshot);
    // Always here, with a light: hiding the entry made "which workspace am I in?"
    // unanswerable. The light is the answer — grey: never joined, amber: paused by
    // the human, green: enforcing. The framework still does nothing in the first
    // two states; this is the human's view, not the model's.
    const mode = status.mode;
    const label = mode === 'enforced' ? '启用中' : mode === 'paused' ? '已暂停' : '未启用';
    const hint = mode === 'enforced'
        ? '/ros-disable 暂停（项目与文件都留着）'
        : mode === 'paused'
            ? '/ros-enable 恢复'
            : '/ros-project new <id> <目录> [标题] 开始';
    const state = mode === 'enforced'
        ? (status.pending > 0 ? `${String(status.pending)} 项待重签` : '就绪')
        : label;
    const title = `Research OS · ${label}（${hint}）${status.projectTitle || status.project ? ` · ${status.projectTitle || status.project}` : ''}`;
    return (_jsxs("button", { type: "button", className: `ros-toggle ros-mode-${mode}${open ? ' is-open' : ''}`, title: title, onClick: () => panelStore.toggle(), children: [_jsx("span", { className: `ros-toggle-dot is-${mode}`, "aria-hidden": "true" }), _jsx("span", { className: "ros-toggle-label", children: "Research OS" }), status.pending > 0 && mode === 'enforced'
                ? _jsx("span", { className: "ros-toggle-badge", children: status.pending })
                : _jsx("span", { className: "ros-toggle-state", children: status.ready ? state : '' })] }));
}
