import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
/** Characters of the first line worth showing before the summary clips. */
const SUMMARY_MAX = 96;
/** First non-blank line, clipped to the summary width. */
function summaryLine(text) {
    const line = text.split('\n').find(candidate => candidate.trim() !== '') ?? '';
    return line.length > SUMMARY_MAX ? `${line.slice(0, SUMMARY_MAX)}…` : line;
}
/** Non-blank line count, which is the size of what the toggle would open. */
function lineCount(text) {
    return text.split('\n').filter(line => line.trim() !== '').length;
}
/**
 * Render one `/ros-*` command as a collapsed row with its report behind a toggle.
 * @param props - the folded command lifecycle from the chat slot.
 * @returns the command row.
 */
export function RosCommandCard({ node }) {
    const [open, setOpen] = useState(false);
    const text = node.outcome?.text ?? '';
    const state = node.outcome === null ? 'running' : node.outcome.kind === 'error' ? 'error' : 'ok';
    const body = text.includes('\n') ? text : null;
    // A single-line answer is already fully visible as the summary; only a report
    // with line structure has anything left to open.
    const summary = state === 'running'
        ? '运行中…'
        : summaryLine(text) === '' ? (state === 'error' ? '失败' : '已完成') : summaryLine(text);
    const toggle = state === 'running' || body === null ? undefined : (_jsx("span", { className: "ros-cmd-toggle", "aria-hidden": "true", children: open ? '收起' : `${String(lineCount(body))} 行` }));
    const face = (_jsxs(_Fragment, { children: [_jsx("span", { className: "ros-cmd-name", children: node.name ?? 'ros' }), _jsx("span", { className: "ros-cmd-sep", "aria-hidden": "true" }), _jsx("span", { className: "ros-cmd-summary", children: summary }), toggle] }));
    if (body === null) {
        return (_jsx("div", { className: "ros-cmd", "data-state": state, children: _jsx("div", { className: "ros-cmd-head is-static", children: face }) }));
    }
    return (_jsxs("div", { className: "ros-cmd", "data-state": state, children: [_jsx("button", { type: "button", className: "ros-cmd-head", "aria-expanded": open, "aria-label": `${node.name ?? 'ros'}：${open ? '收起报告' : `展开 ${String(lineCount(body))} 行报告`}`, onClick: () => { setOpen(value => !value); }, children: face }), open && _jsx("pre", { className: "ros-cmd-body", children: body })] }));
}
