import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { Icon } from './icons.js';
import { MarkdownView } from './Markdown.js';
const KIND_LABEL = {
    markdown: 'Markdown',
    text: '文本',
    table: '表格',
    image: '图片',
    file: '文件',
};
const KIND_ICON = {
    markdown: 'file',
    text: 'file',
    table: 'plan',
    image: 'overview',
    file: 'file',
};
function formatBytes(value) {
    if (typeof value !== 'number')
        return '';
    if (value < 1024)
        return `${String(value)} B`;
    if (value < 1024 * 1024)
        return `${(value / 1024).toFixed(1)} KB`;
    return `${(value / 1024 / 1024).toFixed(1)} MB`;
}
function fileUrl(workspace, project, path) {
    return `/research-os/file?workspace=${encodeURIComponent(workspace)}&project=${encodeURIComponent(project)}&path=${encodeURIComponent(path)}`;
}
function assetUrl(workspace, project, path) {
    return `/research-os/asset?workspace=${encodeURIComponent(workspace)}&project=${encodeURIComponent(project)}&path=${encodeURIComponent(path)}`;
}
function rawUrl(workspace, project, path) {
    return `/research-os/raw?workspace=${encodeURIComponent(workspace)}&project=${encodeURIComponent(project)}&path=${encodeURIComponent(path)}`;
}
function parseDelimited(text) {
    const rows = [];
    let row = [];
    let field = '';
    let quoted = false;
    for (let index = 0; index < text.length; index += 1) {
        const char = text[index];
        if (quoted) {
            if (char === '"' && text[index + 1] === '"') {
                field += '"';
                index += 1;
            }
            else if (char === '"') {
                quoted = false;
            }
            else {
                field += char;
            }
            continue;
        }
        if (char === '"') {
            quoted = true;
        }
        else if (char === ',' || char === '\t') {
            row.push(field);
            field = '';
        }
        else if (char === '\n') {
            row.push(field);
            rows.push(row);
            row = [];
            field = '';
        }
        else if (char !== '\r') {
            field += char;
        }
    }
    if (field !== '' || row.length > 0) {
        row.push(field);
        rows.push(row);
    }
    return rows;
}
function TextBody({ workspace, project, entry }) {
    const [text, setText] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    useEffect(() => {
        if (entry.path === undefined)
            return;
        let cancelled = false;
        setLoading(true);
        setError(null);
        fetch(fileUrl(workspace, project, entry.path), { headers: { accept: 'application/json' } })
            .then(async (response) => {
            const body = (await response.json());
            if (!response.ok)
                throw new Error(body.error ?? `HTTP ${String(response.status)}`);
            return body;
        })
            .then((body) => { if (!cancelled)
            setText(body.text ?? ''); })
            .catch((cause) => { if (!cancelled)
            setError(cause instanceof Error ? cause.message : String(cause)); })
            .finally(() => { if (!cancelled)
            setLoading(false); });
        return () => { cancelled = true; };
    }, [entry.path, project, workspace]);
    if (loading)
        return _jsx("div", { className: "ros-other-loading", children: "\u8BFB\u53D6\u4E2D\u2026" });
    if (error !== null)
        return _jsx("div", { className: "ros-other-error", children: error });
    return entry.kind === 'markdown'
        ? _jsx(MarkdownView, { text: text })
        : _jsx("pre", { className: "ros-pre ros-other-pre", children: text });
}
function TableBody({ workspace, project, entry }) {
    const [rows, setRows] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    useEffect(() => {
        if (entry.path === undefined)
            return;
        let cancelled = false;
        setLoading(true);
        setError(null);
        fetch(fileUrl(workspace, project, entry.path), { headers: { accept: 'application/json' } })
            .then(async (response) => {
            const body = (await response.json());
            if (!response.ok)
                throw new Error(body.error ?? `HTTP ${String(response.status)}`);
            return body;
        })
            .then((body) => { if (!cancelled)
            setRows(parseDelimited(body.text ?? '')); })
            .catch((cause) => { if (!cancelled)
            setError(cause instanceof Error ? cause.message : String(cause)); })
            .finally(() => { if (!cancelled)
            setLoading(false); });
        return () => { cancelled = true; };
    }, [entry.path, project, workspace]);
    if (loading)
        return _jsx("div", { className: "ros-other-loading", children: "\u8BFB\u53D6\u8868\u683C\u2026" });
    if (error !== null)
        return _jsx("div", { className: "ros-other-error", children: error });
    if (rows === null || rows.length === 0)
        return _jsx("div", { className: "ros-other-empty-line", children: "\u8868\u683C\u4E3A\u7A7A" });
    const head = rows[0] ?? [];
    const body = rows.slice(1, 101);
    return (_jsxs("div", { className: "ros-other-table-wrap", children: [_jsxs("table", { className: "ros-other-table", children: [_jsx("thead", { children: _jsx("tr", { children: head.slice(0, 12).map((cell, index) => _jsx("th", { children: cell }, String(index))) }) }), _jsx("tbody", { children: body.map((row, rowIndex) => (_jsx("tr", { children: row.slice(0, 12).map((cell, cellIndex) => _jsx("td", { children: cell }, String(cellIndex))) }, String(rowIndex)))) })] }), _jsxs("div", { className: "ros-other-table-note", children: ["\u663E\u793A\u524D ", String(Math.min(body.length, 100)), " \u884C / \u524D 12 \u5217\uFF1B\u5B8C\u6574\u6587\u4EF6\u4FDD\u7559\u5728 original path\u3002"] })] }));
}
function ImageBody({ workspace, project, entry }) {
    const [failed, setFailed] = useState(false);
    if (entry.path === undefined || failed) {
        return (_jsxs("div", { className: "ros-other-fallback", children: [_jsx(Icon, { name: "alert", size: 14 }), _jsxs("div", { children: [_jsx("div", { children: "\u56FE\u7247\u65E0\u6CD5\u5185\u8054\u5C55\u793A\uFF1B\u6587\u4EF6\u4ECD\u4FDD\u7559\u3002" }), entry.path !== undefined ? _jsx("code", { children: entry.path }) : null] })] }));
    }
    return (_jsx("img", { className: "ros-other-image", src: assetUrl(workspace, project, entry.path), alt: entry.title, loading: "lazy", onError: () => { setFailed(true); } }));
}
function EntryCard({ workspace, project, entry, }) {
    const [openText, setOpenText] = useState(false);
    const [openTable, setOpenTable] = useState(false);
    const hasPath = entry.path !== undefined;
    const rawSources = entry.sources.length > 0 ? entry.sources : entry.path === undefined ? [] : [entry.path];
    return (_jsxs("section", { className: `ros-other-card${entry.issues.length > 0 ? ' is-invalid' : ''}`, children: [_jsxs("div", { className: "ros-other-card-head", children: [_jsxs("span", { className: "ros-other-kind", children: [_jsx(Icon, { name: KIND_ICON[entry.kind] ?? 'file', size: 13 }), KIND_LABEL[entry.kind] ?? entry.kind] }), _jsx("h3", { className: "ros-other-title", children: entry.title }), entry.pending ? _jsx("span", { className: "ros-other-flag is-pending", children: "\u5F85\u8BF4\u660E" }) : null, entry.missing ? _jsx("span", { className: "ros-other-flag is-missing", children: "\u6587\u4EF6\u7F3A\u5931" }) : null, entry.external ? _jsx("span", { className: "ros-other-flag", children: "\u4EC5\u767B\u8BB0" }) : null] }), _jsx("p", { className: "ros-other-desc", children: entry.description.trim() === '' ? '（暂未填写描述）' : entry.description }), entry.issues.length > 0 ? (_jsxs("div", { className: "ros-other-issues", children: [_jsx(Icon, { name: "alert", size: 13 }), _jsx("span", { children: entry.issues.join('；') })] })) : null, entry.kind === 'image' ? _jsx(ImageBody, { workspace: workspace, project: project, entry: entry }) : null, entry.kind === 'markdown' || entry.kind === 'text' ? (_jsx("div", { className: "ros-other-actions", children: hasPath ? (_jsxs("button", { type: "button", className: "ros-btn", onClick: () => { setOpenText((value) => !value); }, children: [_jsx(Icon, { name: "file", size: 12 }), openText ? '收起内容' : '读取内容'] })) : _jsx("span", { className: "ros-other-empty-line", children: "\u6CA1\u6709\u53EF\u8BFB\u53D6\u7684 path" }) })) : null, openText && hasPath ? _jsx("div", { className: "ros-other-body", children: _jsx(TextBody, { workspace: workspace, project: project, entry: entry }) }) : null, entry.kind === 'table' ? (_jsx("div", { className: "ros-other-actions", children: hasPath ? (_jsxs("button", { type: "button", className: "ros-btn", onClick: () => { setOpenTable((value) => !value); }, children: [_jsx(Icon, { name: "plan", size: 12 }), openTable ? '收起表格' : '展开表格'] })) : _jsx("span", { className: "ros-other-empty-line", children: "\u6CA1\u6709\u53EF\u8BFB\u53D6\u7684 path" }) })) : null, openTable && hasPath ? _jsx("div", { className: "ros-other-body", children: _jsx(TableBody, { workspace: workspace, project: project, entry: entry }) }) : null, _jsxs("div", { className: "ros-other-foot", children: [_jsx("div", { className: "ros-other-meta", children: [formatBytes(entry.size), entry.external ? '未复制' : 'other/ 副本'].filter(Boolean).join(' · ') }), rawSources.length > 0 ? (_jsxs("div", { className: "ros-other-sources", children: [_jsx("span", { className: "ros-other-sources-label", children: "\u6765\u6E90" }), rawSources.map((source) => (_jsx("a", { className: "ros-other-source", href: rawUrl(workspace, project, source), target: "_blank", rel: "noreferrer", title: source, children: source }, source)))] })) : null] })] }));
}
/** Fixed "其他" page. The manifest is the only content contract. */
export function OtherView({ workspaceId, projectId, state, onCopyPrompt, }) {
    const { other, structure, lifecycle, adoption } = state;
    const entries = other.entries;
    const groups = new Map();
    for (const entry of entries) {
        const key = entry.group ?? '未分组';
        const list = groups.get(key) ?? [];
        list.push(entry);
        groups.set(key, list);
    }
    const structureMissing = !structure.fixed;
    const pending = other.counts.pending;
    const invalid = other.counts.invalid;
    const unmapped = adoption.unmapped;
    return (_jsxs("div", { children: [_jsxs("section", { className: `ros-other-hero${lifecycle === 'adopting' ? ' is-adopting' : ''}`, children: [_jsxs("div", { children: [_jsx("div", { className: "ros-eyebrow", children: "Other / non-contract data" }), _jsx("h2", { className: "ros-other-hero-title", children: "\u5176\u4ED6" }), _jsxs("p", { className: "ros-other-hero-copy", children: ["\u6846\u67B6\u65E0\u6CD5\u5F52\u7C7B\u7684\u6570\u636E\u56FA\u5B9A\u653E\u5728 ", _jsx("code", { children: "other/" }), "\uFF1B\u8FD9\u91CC\u53EA\u5C55\u793A manifest \u4E2D\u767B\u8BB0\u7684\u5185\u5BB9\u3002 AI \u53EF\u4EE5\u8865\u63CF\u8FF0\u3001\u5206\u7EC4\u6216\u751F\u6210\u56FE\u8868\uFF0C\u4F46\u4E0D\u80FD\u65B0\u589E\u76EE\u5F55\u3001\u4FA7\u680F\u6216\u7B2C\u4E8C\u5957 schema\u3002"] })] }), _jsxs("div", { className: "ros-other-stats", children: [_jsxs("div", { children: [_jsx("strong", { children: String(other.counts.total) }), _jsx("span", { children: "\u6761\u76EE" })] }), _jsxs("div", { children: [_jsx("strong", { children: String(other.counts.files) }), _jsx("span", { children: "\u6765\u6E90" })] }), _jsxs("div", { children: [_jsx("strong", { className: pending > 0 ? 'is-warn' : '', children: String(pending) }), _jsx("span", { children: "\u5F85\u8BF4\u660E" })] })] })] }), structureMissing ? (_jsxs("div", { className: "ros-notice", children: [_jsx("strong", { children: "\u56FA\u5B9A\u7ED3\u6784\u672A\u8865\u9F50" }), _jsxs("div", { children: ["\u7F3A\u5C11\uFF1A", structure.missing.join('、'), "\u3002\u5728\u4F1A\u8BDD\u8F93\u5165 ", _jsx("code", { children: "/ros \u8865\u9F50\u56FA\u5B9A\u7ED3\u6784" }), "\u3002"] })] })) : null, lifecycle === 'adopting' ? (_jsxs("div", { className: "ros-notice is-warning", children: [_jsx("strong", { children: "\u63A5\u7BA1\u4E2D" }), _jsxs("div", { children: [unmapped === null ? '尚未运行完整性检查' : `未登记 ${String(unmapped)} 项`, ' · ', "\u5F85\u8BF4\u660E ", String(pending), " \u9879", invalid > 0 ? ` · 非法条目 ${String(invalid)} 项` : ''] }), adoption.errors.length > 0 ? _jsx("div", { children: adoption.errors.slice(0, 3).join('；') }) : null, _jsxs("div", { className: "ros-other-actions", children: [_jsxs("button", { type: "button", className: "ros-btn", onClick: onCopyPrompt, children: [_jsx(Icon, { name: "copy", size: 13 }), "\u590D\u5236\u6574\u7406\u6307\u4EE4"] }), _jsxs("span", { className: "ros-hint", children: ["\u63A5\u7BA1\u4E0E\u68C0\u67E5\u5728\u4F1A\u8BDD\u91CC\u505A\uFF1A", _jsx("code", { children: "/ros \u5B8C\u6210\u63A5\u7BA1" })] })] })] })) : null, other.manifest === 'invalid' || invalid > 0 ? (_jsxs("div", { className: "ros-notice is-error", children: [_jsx("strong", { children: "other/index.yaml \u6709\u975E\u6CD5\u6761\u76EE" }), _jsx("div", { children: other.invalid.slice(0, 4).map((item) => `#${String(item.index + 1)} ${item.reason}`).join('；') }), _jsx("div", { children: "\u4FEE\u6B63 manifest \u540E\u91CD\u65B0\u68C0\u67E5\uFF1B\u975E\u6CD5\u6761\u76EE\u4ECD\u4F1A\u4EE5\u56DE\u9000\u5361\u7247\u4FDD\u7559\u3002" })] })) : null, _jsxs("div", { className: "ros-other-toolbar", children: [_jsxs("button", { type: "button", className: "ros-btn", onClick: onCopyPrompt, children: [_jsx(Icon, { name: "copy", size: 13 }), "\u590D\u5236\u6574\u7406\u6307\u4EE4"] }), _jsx("span", { className: "ros-other-toolbar-note", children: "\u6750\u6599\u968F\u4FBF\u5199\uFF1B`other/` \u4E0E\u9879\u76EE\u5916\u8DEF\u5F84\u4E0D\u53D7\u6846\u67B6\u7EA6\u675F" })] }), entries.length === 0 ? (_jsxs("div", { className: "ros-empty", children: [_jsx(Icon, { name: "other", size: 22 }), _jsx("div", { className: "ros-empty-title", children: "\u6682\u65E0\u672A\u5206\u7C7B\u4FE1\u606F" }), _jsx("div", { children: "\u6846\u67B6\u6CA1\u6709\u5728 other/ \u4E2D\u627E\u5230\u9700\u8981\u5C55\u793A\u7684\u6761\u76EE\uFF1B\u539F\u59CB\u6587\u4EF6\u4ECD\u5728\u9879\u76EE\u6839\u4E2D\u3002" })] })) : (Array.from(groups.entries()).map(([group, items]) => (_jsxs("section", { className: "ros-other-group", children: [_jsxs("div", { className: "ros-other-group-head", children: [_jsx("span", { children: group }), _jsxs("span", { children: [String(items.length), " \u6761"] })] }), _jsx("div", { className: "ros-other-grid", children: items.map((entry) => (_jsx(EntryCard, { workspace: workspaceId, project: projectId, entry: entry }, entry.id))) })] }, group))))] }));
}
