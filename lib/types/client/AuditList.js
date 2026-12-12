import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/**
 * Cross-artifact audit list: errors first, warnings collapsed behind the count.
 * The component is deliberately dumb — it renders the kernel's AuditReport and
 * delegates opening a path / copying a fix instruction to the parent.
 */
import { Icon } from './icons.js';
import { artifactLabel, auditCodeLabel, humanizeText } from './labels.js';
function IssueRow({ issue, onOpen, onFix }) {
    return (_jsxs("div", { className: `ros-audit-row is-${issue.severity}`, children: [_jsxs("span", { className: "ros-audit-badge", children: [_jsx(Icon, { name: issue.severity === 'error' ? 'alert' : 'info', size: 11 }), issue.severity === 'error' ? '错误' : '注意'] }), _jsx("span", { className: "ros-audit-code", title: issue.code, children: auditCodeLabel(issue.code) }), _jsxs("div", { className: "ros-audit-main", children: [_jsx("div", { className: "ros-audit-msg", children: humanizeText(issue.message) }), _jsxs("div", { className: "ros-audit-meta", children: [issue.waivedBy === undefined ? null : _jsxs("span", { className: "ros-audit-waived", children: ["\u8C41\u514D ", issue.waivedBy] }), issue.paths.map((path) => (onOpen === undefined
                                ? _jsx("code", { children: path }, path)
                                : (_jsx("button", { type: "button", className: "ros-link-btn", title: `技术路径：${path}`, onClick: () => { onOpen(path); }, children: artifactLabel(path) }, path))))] }), issue.fix === '' ? null : _jsxs("div", { className: "ros-audit-fix", children: ["\u4FEE\u6CD5\uFF1A", humanizeText(issue.fix)] })] }), onFix === undefined ? null : (_jsx("button", { type: "button", className: "ros-btn is-quiet ros-audit-action", onClick: () => { onFix(issue); }, children: "\u4FEE\u590D\u6307\u4EE4" }))] }));
}
/** Render an audit report; `compact` hides warnings and truncates rows. */
export function AuditList({ report, onOpen, onFix, compact = false, limit = 3 }) {
    if (report === undefined) {
        return _jsx("div", { className: "ros-empty-inline", children: "\u8FD8\u6CA1\u6709\u6838\u5BF9\u7ED3\u679C" });
    }
    const errors = report.errors;
    const warnings = report.warnings;
    const rows = compact ? errors.slice(0, limit) : [...errors, ...warnings];
    if (rows.length === 0) {
        return (_jsxs("div", { className: "ros-audit-ok", children: [_jsx(Icon, { name: "check", size: 12 }), "\u6838\u5BF9\u901A\u8FC7\uFF1A\u6CA1\u6709\u77DB\u76FE\uFF0C", warnings.length === 0 ? '也没有待办提醒' : `另有 ${String(warnings.length)} 条提醒`] }));
    }
    return (_jsxs("div", { className: "ros-audit", children: [_jsxs("div", { className: "ros-audit-summary", children: [_jsxs("span", { className: `ros-audit-count${errors.length > 0 ? ' is-error' : ''}`, children: [errors.length, " \u9519\u8BEF"] }), _jsxs("span", { className: "ros-audit-count", children: [warnings.length, " \u63D0\u9192"] }), compact && errors.length > rows.length ? _jsxs("span", { className: "ros-audit-more", children: ["\u8FD8\u6709 ", errors.length - rows.length, " \u6761"] }) : null] }), rows.map((issue, index) => (_jsx(IssueRow, { issue: issue, onOpen: onOpen, onFix: onFix }, `${issue.code}-${issue.requirement}-${String(index)}`))), compact && warnings.length > 0 ? (_jsxs("div", { className: "ros-audit-more", children: ["\u53E6\u6709 ", warnings.length, " \u6761\u63D0\u9192\uFF08\u5728 Project \u2192 \u6838\u5BF9 \u67E5\u770B\uFF09"] })) : null] }));
}
