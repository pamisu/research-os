import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Icon } from './icons.js';
import { ActivityBars, EvidenceGraph, MetricBars, StatusBar } from './charts.js';
import { AuditList } from './AuditList.js';
import { artifactDescription, artifactLabel, claimStatusLabel, claimTone, comparisonVerdictLabel, formatMetric, humanEvent, humanizeText, referenceLabel, relativeTime, runStatusLabel, runTone, stageLabel, verdictLabel, verdictTone, } from './labels.js';
function countClaims(claims, statuses) {
    return claims.filter((claim) => statuses.includes(claim.status ?? '')).length;
}
function experimentIdOf(ref) {
    const direct = /^experiments\/([a-z0-9][a-z0-9-]*)/.exec(ref);
    if (direct !== null)
        return direct[1];
    return /^[a-z0-9][a-z0-9-]{1,63}$/.test(ref) ? ref : null;
}
export function PanelCard({ title, count, action, children, className = '' }) {
    return (_jsxs("section", { className: `ros-card ${className}`.trim(), children: [_jsxs("div", { className: "ros-card-head", children: [_jsx("span", { className: "ros-card-title", children: title }), count === undefined ? null : _jsx("span", { className: "ros-card-count", children: count }), action === undefined ? null : _jsx("span", { className: "ros-card-action", children: action })] }), children] }));
}
/**
 * The page head: one compact line of orientation, no card and no shadow.
 *
 * It answers three questions in the top 88 pixels — which stage, whether the
 * gate is open, and what the plan actually says. The primary action is not
 * here; it lives in the top bar, because a page may have only one.
 */
export function PageHead({ state, currentStage, currentReport, claims }) {
    const passCount = state.stageReports.filter((report) => report.pass).length;
    const pass = currentReport?.pass === true;
    const version = state.plan.version === null ? '还没写版本' : `方案 v${String(state.plan.version)}`;
    // 方案的说法优先于门禁的说法：人在这里要读的是"这版方案在说什么"，不是"缺几个文件"。
    const headline = state.digest.method.claim
        ?? state.digest.route.claim
        ?? state.digest.route.problem
        ?? (state.next.kind === 'idle' ? '当前没有阻塞项。' : state.next.label);
    return (_jsxs("header", { className: "ros-page-head", children: [_jsxs("div", { className: "ros-page-head-main", children: [_jsxs("h2", { className: "ros-page-head-title", children: [stageLabel(currentStage), _jsxs("span", { className: "ros-page-head-index", children: ["\u7B2C ", String(Math.max(1, state.stages.indexOf(currentStage) + 1)), " / ", String(state.stages.length), " \u6B65"] })] }), _jsx("p", { className: "ros-page-head-question", children: headline })] }), _jsxs("div", { className: "ros-page-head-meta", children: [_jsxs("span", { className: "ros-page-head-stat", children: [stageLabel(currentStage), " \u00B7 \u624B\u7EED\u9F50\u5168 ", passCount, "/", state.stages.length] }), _jsxs("span", { className: "ros-page-head-stat", children: [version, state.plan.stale ? ' · 有待重签项' : ''] }), _jsxs("span", { className: "ros-page-head-stat", children: [claims.length, " \u6761\u4E3B\u5F20"] }), pass ? null : _jsx("span", { className: "ros-page-head-stat is-pending", children: "\u4E0B\u4E00\u6B65\u89C1\u53F3\u4E0A\u547D\u4EE4" })] })] }));
}
/** The single primary action: copy the one command that moves the project on. */
export function PrimaryAction({ line, label, onCopy }) {
    return (_jsxs("button", { type: "button", className: "ros-btn is-primary", onClick: () => { onCopy(line); }, title: line, children: [_jsx(Icon, { name: "copy", size: 13 }), label] }));
}
export function ViewTabs({ tabs, active, onChange }) {
    return (_jsx("div", { className: "ros-tabs", role: "tablist", "aria-label": "\u603B\u89C8\u5206\u533A", children: tabs.map((tab) => (_jsxs("button", { type: "button", role: "tab", "aria-selected": active === tab.id, className: `ros-tab${active === tab.id ? ' is-active' : ''}`, onClick: () => { onChange(tab.id); }, children: [_jsx(Icon, { name: tab.icon, size: 14 }), _jsx("span", { children: tab.label }), tab.count === undefined ? null : _jsx("b", { children: tab.count })] }, tab.id))) }));
}
/**
 * 方案版本与待重签项。
 *
 * 单方案是这一版的硬约束：`plan.md` 带版本号，其它合同文件写 `based_on_plan`。
 * 待重签项放在版本旁边而不是藏进核对页，因为"方案改了、主张还是旧版"是最
 * 容易被忘掉的事；它不是错误，是主张要说一句"仍然适用"。证据的旧版本只作
 * 溯源，不在这里算过期。
 */
export function PlanPanel({ plan, stale }) {
    const version = plan.version === null ? '没有版本号' : `v${String(plan.version)}`;
    return (_jsxs("div", { className: "ros-plan-panel", children: [_jsxs("div", { className: "ros-plan-head", children: [_jsxs("span", { className: "ros-plan-version", children: ["\u65B9\u6848 ", version] }), plan.asOf === null ? null : _jsxs("span", { className: "ros-plan-date", children: ["\u66F4\u65B0\u4E8E ", plan.asOf] }), _jsx("span", { className: `ros-mini-badge ${plan.stale ? 'is-fail' : 'is-pass'}`, children: plan.stale ? `${String(stale.length)} 项待重签` : '没有待重签项' })] }), plan.version === null ? (_jsxs("div", { className: "ros-empty-line", children: [_jsx(Icon, { name: "alert", size: 13 }), "plan.md \u7684 frontmatter \u8FD8\u6CA1\u6709 version\uFF1B\u5931\u6548\u4F20\u64AD\u9760\u5B83\uFF0C\u5148\u8865\u4E0A\u518D\u8C08\u901A\u8FC7\u3002"] })) : null, stale.length === 0 ? (_jsxs("div", { className: "ros-empty-line", children: [_jsx(Icon, { name: "check", size: 13 }), "\u7ACB\u9898\u6587\u6863\u4E0E\u4E3B\u5F20\u90FD\u57FA\u4E8E\u5F53\u524D\u7248\u672C\u3002"] })) : (_jsx("ul", { className: "ros-stale-list", children: stale.map((item) => (_jsxs("li", { children: [_jsx("span", { className: "ros-stale-name", children: artifactLabel(item.path) }), _jsxs("code", { children: [item.basedOn === null ? '没写基于哪版' : `基于 v${String(item.basedOn)}`, " \u2192 \u65B9\u6848 v", String(item.current)] })] }, item.path))) })), _jsx("p", { className: "ros-hint", children: "\u5185\u5BB9\u6CA1\u53D8\u5C31\u53EA\u6539 based_on_plan\uFF1B\u5B9E\u9A8C\u4E0E\u51BB\u7ED3\u8868\u4FDD\u7559\u4EA7\u751F\u5B83\u4EEC\u65F6\u7684\u7248\u672C\uFF0C\u4E0D\u7528\u91CD\u8DD1\u6216\u6E05\u9000\u3002" })] }));
}
/**
 * 裁决账，只读。
 *
 * 一条裁决 = 你那句原话 + 一句可执行规则 + 一个检查方式。它取代了决策卡：
 * 卡是"请你选一个未来"，裁决是"你说过什么，我照做"。界面不给修改入口，
 * 是因为改约束这件事只有你在会话里说了才算。
 */
export function RulingsPanel({ rulings }) {
    if (rulings.count === 0) {
        return _jsx(EmptyHint, { text: "\u8FD8\u6CA1\u6709\u88C1\u51B3\u3002\u4F60\u5728\u4F1A\u8BDD\u91CC\u8BF4\u8FC7\u7684\u7EA6\u675F\u4F1A\u8BB0\u8FDB rulings/rulings.yaml\uFF0C\u6BCF\u6761\u5E26\u4E00\u4E2A\u68C0\u67E5\u65B9\u5F0F\u3002" });
    }
    return (_jsxs("div", { className: "ros-ledger", children: [rulings.items.map((ruling) => (_jsxs("div", { className: "ros-ledger-row", children: [_jsx("code", { className: "ros-ledger-id", children: ruling.id }), _jsxs("span", { className: "ros-ledger-text", children: [ruling.rule === '' ? '（还没写规则）' : ruling.rule, ruling.accident === '' ? null : _jsx("span", { className: "ros-hint", children: `防的是：${ruling.accident}` })] })] }, ruling.id))), rulings.count > rulings.items.length ? (_jsxs("div", { className: "ros-tree-more", children: ["\u53EA\u663E\u793A\u524D ", String(rulings.items.length), " \u6761\uFF1B\u8D26\u4E0A\u5171 ", String(rulings.count), " \u6761\u3002"] })) : null, _jsx("p", { className: "ros-hint", children: "\u53EA\u8BFB\u5217\u8868\u3002\u8981\u6539\u7EA6\u675F\uFF0C\u5728\u4F1A\u8BDD\u91CC\u8BF4\u4E00\u53E5\uFF0C\u6A21\u578B\u628A\u5B83\u8F6C\u5F55\u6210\u4E00\u6761\u65B0\u88C1\u51B3\u3002" })] }));
}
/**
 * 教训账，只读。
 *
 * 一条教训只留五个字段：被放弃的路线、死因、引文、复活条件、碎片去处。产物
 * 已经删掉，所以这里没有文件列表；`legacy` 为真说明旧否决账还没迁移。
 */
export function LessonsPanel({ lessons }) {
    const legacyHint = (_jsx("p", { className: "ros-hint", children: "\u65E7\u5426\u51B3\u8D26\u8FD8\u6CA1\u8FC1\u79FB\uFF1A\u8DD1 /ros-project rebuild \u8F6C\u6210\u6559\u8BAD\u8D26" }));
    if (lessons.count === 0) {
        return lessons.legacy
            ? legacyHint
            : _jsx(EmptyHint, { text: "\u8FD8\u6CA1\u6709\u6E05\u9000\u8FC7\u8DEF\u7EBF\u3002\u8D70\u4E0D\u901A\u7684\u8DEF\u7EBF\u5148\u5199\u6559\u8BAD\uFF08route / why / cite / revive_if\uFF09\uFF0C\u518D\u7528 research_retire \u8FDE\u4EA7\u7269\u4E00\u8D77\u5220\u3002" });
    }
    return (_jsxs("div", { className: "ros-ledger", children: [lessons.items.map((lesson) => (_jsxs("div", { className: "ros-ledger-row", children: [_jsx("code", { className: "ros-ledger-id", children: lesson.id }), _jsxs("span", { className: "ros-ledger-text", children: [lesson.route === '' ? '（还没写被放弃的路线）' : lesson.route, _jsx("span", { className: "ros-ledger-meta", children: lesson.why }), _jsx("span", { className: "ros-ledger-meta", children: lesson.reviveIf === '' ? '缺复活条件' : `复活条件：${lesson.reviveIf}` }), lesson.salvaged.length === 0
                                ? null
                                : _jsxs("span", { className: "ros-ledger-meta", children: ["\u788E\u7247\u5728\uFF1A", lesson.salvaged.join('、')] })] })] }, lesson.id))), lessons.count > lessons.items.length ? (_jsxs("div", { className: "ros-tree-more", children: ["\u53EA\u663E\u793A\u524D ", String(lessons.items.length), " \u6761\uFF1B\u8D26\u4E0A\u5171 ", String(lessons.count), " \u6761\u3002"] })) : null, lessons.legacy ? legacyHint : _jsx("p", { className: "ros-hint", children: "\u53EA\u8BFB\u5217\u8868\u3002\u4EA7\u7269\u5DF2\u7ECF\u5220\u9664\uFF0C\u8FD9\u91CC\u53EA\u7559\u6559\u8BAD\u3002" })] }));
}
/**
 * 对照覆盖。
 *
 * 一张对照卡是这个框架里唯一强制"主张必须挂在真实先例上"的东西。上半段说
 * 每个环节这一格有没有卡，下半段列出每张卡选了我们选哪边。
 */
export function ComparisonCoveragePanel({ comparisons, coverage }) {
    return (_jsxs("div", { className: "ros-comparisons", children: [_jsx("div", { className: "ros-compare-slots", children: coverage.map((slot) => (_jsxs("span", { className: `ros-mini-badge ${slot.covered ? 'is-pass' : 'is-pending'}`, children: [slot.at, " ", slot.covered ? `已有 ${String(slot.ids.length)} 张` : '缺'] }, slot.at))) }), comparisons.length === 0 ? (_jsx(EmptyHint, { text: "\u8FD8\u6CA1\u6709\u5BF9\u7167\u5361\u3002\u7ACB\u9898\u65F6\u5199 comparisons/*.yaml\uFF1A\u5E38\u89C1\u505A\u6CD5 vs \u4F18\u79C0\u505A\u6CD5\uFF0C\u5404\u5E26\u4E00\u53E5\u539F\u6587\u5F15\u6587\u3002" })) : (_jsx("div", { className: "ros-compare-cards", children: comparisons.map((card) => (_jsxs("div", { className: `ros-compare-card${card.stale ? ' is-stale' : ''}`, children: [_jsx("code", { className: "ros-ledger-id", children: card.id }), _jsx("span", { className: "ros-compare-at", children: card.at === '' ? '未写环节' : card.at }), _jsx("span", { className: "ros-compare-verdict", children: comparisonVerdictLabel(card.verdict) }), card.stale ? _jsx("span", { className: "ros-mini-badge is-fail", children: "\u57FA\u4E8E\u65E7\u7248\u65B9\u6848" }) : null] }, card.id))) }))] }));
}
/** Nested claim → evidence tree; the readable counterpart of the graph. */
export function EvidenceTree({ claims, experiments, limit = 8 }) {
    if (claims.length === 0) {
        return _jsx(EmptyHint, { text: "\u8FD8\u6CA1\u6709\u4E3B\u5F20\u3002\u7ACB\u9898\u9636\u6BB5\u4F1A\u5199 claims/claims.yaml\uFF0C\u4E4B\u540E\u6BCF\u6761\u5B9E\u9A8C\u8BC1\u636E\u90FD\u4F1A\u6302\u5728\u8FD9\u91CC\u3002" });
    }
    const byExperiment = new Map(experiments.map((experiment) => [experiment.id, experiment]));
    const shown = claims.slice(0, limit);
    return (_jsxs("div", { className: "ros-tree", children: [shown.map((claim, index) => {
                const tone = claimTone(claim.status);
                return (_jsxs("div", { className: "ros-tree-node", children: [_jsxs("div", { className: "ros-tree-row", children: [_jsx("span", { className: `ros-tree-dot is-${tone}` }), _jsx("code", { className: "ros-tree-id", children: claim.id ?? `c${String(index + 1)}` }), _jsx("span", { className: `ros-mini-badge is-${tone}`, children: claimStatusLabel(claim.status) }), _jsx("span", { className: "ros-tree-text", children: claim.text ?? '（未写主张）' })] }), claim.kill_condition === undefined || claim.kill_condition === '' ? null : (_jsxs("div", { className: "ros-tree-kill", children: ["\u63A8\u7FFB\u6761\u4EF6\uFF1A", claim.kill_condition] })), (claim.evidence ?? []).length === 0 ? (_jsx("div", { className: "ros-tree-child is-muted", children: "\u8FD8\u6CA1\u6709\u8BC1\u636E\uFF1B\u5148\u8DD1\u5B9E\u9A8C\u6216\u8865\u6587\u732E\u3002" })) : ((claim.evidence ?? []).map((evidence, evidenceIndex) => {
                            const ref = evidence.ref ?? '';
                            const experiment = evidence.kind === 'experiment' ? byExperiment.get(experimentIdOf(ref) ?? '') : undefined;
                            return (_jsxs("div", { className: "ros-tree-child", children: [_jsx("span", { className: "ros-tree-branch", children: "\u2514" }), _jsx("span", { className: "ros-tree-evidence", children: artifactLabel(ref) }), experiment?.verdict === undefined ? null : (_jsx("span", { className: `ros-mini-badge is-${verdictTone(experiment.verdict.verdict)}`, children: verdictLabel(experiment.verdict.verdict) }))] }, `${claim.id ?? String(index)}-${String(evidenceIndex)}`));
                        }))] }, claim.id ?? String(index)));
            }), claims.length > shown.length ? _jsxs("div", { className: "ros-tree-more", children: ["\u53EA\u663E\u793A\u524D ", shown.length, " \u6761\uFF1B\u5B8C\u6574\u8D26\u672C\u5728\u300C\u8BC1\u636E\u300D\u9875\u3002"] }) : null] }));
}
export function ClaimStatusPanel({ claims }) {
    const supported = countClaims(claims, ['supported']);
    const refuted = countClaims(claims, ['refuted', 'invalidated']);
    const segments = [
        { label: '已支持', count: supported, tone: 'pass' },
        { label: '待验证', count: Math.max(0, claims.length - supported - refuted), tone: 'pending' },
        { label: '被反驳', count: refuted, tone: 'fail' },
    ];
    return _jsx(StatusBar, { segments: segments, empty: "\u8FD8\u6CA1\u6709\u4E3B\u5F20\u72B6\u6001" });
}
export function TimelineFeed({ events, limit = 8, total, onMore }) {
    if (events.length === 0) {
        return _jsx(EmptyHint, { text: "\u8FD8\u6CA1\u6709\u8FC7\u7A0B\u8BB0\u5F55\u3002\u5F00\u59CB\u4E00\u4E2A skill \u540E\uFF0C\u8FD9\u91CC\u4F1A\u6309\u65F6\u95F4\u5217\u51FA\u8C01\u505A\u4E86\u4EC0\u4E48\u3002" });
    }
    const shown = [...events].reverse().slice(0, limit);
    const count = total ?? events.length;
    return (_jsxs("div", { className: "ros-feed-wrap", children: [_jsx("ol", { className: "ros-feed", children: shown.map((event, index) => {
                    const item = humanEvent(event);
                    return (_jsxs("li", { className: `ros-feed-item is-${item.tone}`, children: [_jsx("span", { className: "ros-feed-icon", children: _jsx(Icon, { name: item.icon, size: 13 }) }), _jsxs("div", { className: "ros-feed-body", children: [_jsxs("div", { className: "ros-feed-title", children: [item.title, _jsx("span", { className: `ros-feed-actor is-${event.actor}`, children: item.actor })] }), item.detail === '' ? null : _jsx("div", { className: "ros-feed-detail", children: item.detail }), _jsx("time", { className: "ros-feed-time", dateTime: event.ts, title: event.ts, children: relativeTime(event.ts) })] })] }, `${event.ts}-${event.type}-${String(index)}`));
                }) }), _jsxs("div", { className: "ros-feed-foot", children: ["\u5171 ", count, " \u6761", shown.length < count ? ` · 显示最近 ${shown.length} 条` : '', shown.length < count && onMore !== undefined ? (_jsx("button", { type: "button", className: "ros-link-btn", onClick: onMore, children: "\u67E5\u770B\u5168\u90E8" })) : null] })] }));
}
export function LiteraturePanel({ literature }) {
    const hasAny = literature.entries.length > 0 || literature.neighbors.length > 0 || literature.searchLog.present;
    if (!hasAny) {
        return _jsx(EmptyHint, { text: "\u8FD8\u6CA1\u6709\u6587\u732E\u8BB0\u5F55\u3002\u7ACB\u9898\u9636\u6BB5\u4F1A\u5199\u68C0\u7D22\u8BB0\u5F55\u4E0E\u6700\u8FD1\u90BB\uFF1B\u6210\u7A3F\u9636\u6BB5\u4F1A\u8865\u53C2\u8003\u6587\u732E\u3002" });
    }
    const stats = [
        { label: '检索式', value: literature.searchLog.present ? literature.searchLog.queries : 0 },
        { label: '命中', value: literature.searchLog.present ? literature.searchLog.hits : 0 },
        { label: '纳入', value: literature.searchLog.present ? literature.searchLog.included : 0 },
        { label: '参考文献', value: literature.bib.entries },
    ];
    return (_jsxs("div", { className: "ros-literature", children: [_jsx("div", { className: "ros-lit-stats", children: stats.map((stat) => (_jsxs("div", { className: "ros-lit-stat", children: [_jsx("b", { children: stat.value }), _jsx("span", { children: stat.label })] }, stat.label))) }), literature.searchLog.present ? null : (_jsxs("div", { className: "ros-note is-warn", children: [_jsx(Icon, { name: "alert", size: 12 }), "\u8FD8\u6CA1\u6709\u68C0\u7D22\u8BB0\u5F55\uFF1A\u7ACB\u9898\u9636\u6BB5\u5199 literature/search-log.yaml \u540E\uFF0C\u8FD9\u91CC\u4F1A\u663E\u793A\u68C0\u7D22\u5F0F\u3001\u547D\u4E2D\u4E0E\u7B5B\u9009\u8BA1\u6570\u3002"] })), literature.queries.length === 0 ? null : (_jsx("div", { className: "ros-lit-queries", children: literature.queries.slice(0, 8).map((query) => _jsx("code", { children: query }, query)) })), literature.neighbors.length === 0 ? null : (_jsxs("div", { className: "ros-neighbors", children: [_jsxs("div", { className: "ros-subhead", children: ["\u6700\u8FD1\u90BB", _jsxs("span", { className: "ros-type-legend", children: [_jsx("b", { className: "ros-type is-a", children: "A" }), " \u540C\u95EE\u9898\u540C\u65B9\u6CD5 ", _jsx("b", { className: "ros-type is-b", children: "B" }), " \u540C\u95EE\u9898\u5F02\u65B9\u6CD5 ", _jsx("b", { className: "ros-type is-c", children: "C" }), " \u5F02\u95EE\u9898\u540C\u65B9\u6CD5"] })] }), literature.neighbors.slice(0, 8).map((neighbor) => (_jsxs("div", { className: "ros-neighbor", children: [_jsx("span", { className: `ros-type is-${neighbor.type.toLowerCase() || 'c'}`, children: neighbor.type || '?' }), _jsxs("div", { className: "ros-neighbor-body", children: [_jsx("div", { className: "ros-neighbor-title", children: referenceLabel(neighbor.ref, literature.entries) }), _jsx("div", { className: "ros-neighbor-ref", children: neighbor.ref }), _jsx("div", { className: "ros-neighbor-delta", children: neighbor.delta || '还没有写 delta：说明我们和它到底哪里不同。' })] })] }, neighbor.ref)))] })), literature.entries.length === 0 ? null : (_jsxs("div", { className: "ros-bib", children: [_jsxs("div", { className: "ros-subhead", children: ["\u53C2\u8003\u6587\u732E ", _jsxs("span", { className: "ros-subhead-note", children: [literature.citations.cited, " \u5904\u5F15\u7528 \u00B7 ", literature.bib.entries, " \u6761"] })] }), literature.entries.slice(0, 8).map((entry) => (_jsxs("div", { className: "ros-bib-entry", children: [_jsx("div", { className: "ros-bib-title", children: entry.title || entry.key }), _jsxs("div", { className: "ros-bib-meta", children: [entry.authors === undefined || entry.authors === '' ? null : _jsx("span", { children: entry.authors }), _jsx("span", { children: [entry.venue, entry.year].filter((part) => part !== undefined && part !== '').join(' · ') || '未写年份' }), _jsx("code", { children: entry.key })] })] }, entry.key))), literature.entries.length > 8 ? _jsxs("div", { className: "ros-tree-more", children: ["\u8FD8\u6709 ", literature.entries.length - 8, " \u6761\uFF0C\u5728\u4E0B\u65B9\u6280\u672F\u8DEF\u5F84\u91CC\u67E5\u770B references.bib\u3002"] }) : null] })), literature.citations.undefined.length === 0 ? null : (_jsxs("div", { className: "ros-note is-warn", children: [_jsx(Icon, { name: "alert", size: 12 }), "\u6709 ", literature.citations.undefined.length, " \u4E2A\u5F15\u7528\u4E0D\u5728\u53C2\u8003\u6587\u732E\u91CC\uFF1A", literature.citations.undefined.slice(0, 4).join('、')] }))] }));
}
export function ActivityPanel({ state }) {
    return (_jsxs("div", { className: "ros-activity-panel", children: [_jsx(ActivityBars, { events: state.timeline.events }), _jsxs("div", { className: "ros-activity-total", children: ["\u5171 ", state.timeline.total, " \u6761\u8FC7\u7A0B\u8BB0\u5F55"] })] }));
}
export function MetricTable({ experiments }) {
    const withMetrics = experiments.filter((experiment) => Object.keys(experiment.metrics).length > 0);
    if (withMetrics.length === 0) {
        return _jsx(EmptyHint, { icon: "experiment", text: "\u8FD8\u6CA1\u6709\u6570\u503C\u6307\u6807\u3002\u5B9E\u8BC1\u9636\u6BB5\u5728 results.json \u7684 metrics \u91CC\u5199\u6570\u5B57\u540E\uFF0C\u8FD9\u91CC\u4F1A\u81EA\u52A8\u5BF9\u6BD4\u3002" });
    }
    const keys = [...new Set(withMetrics.flatMap((experiment) => Object.keys(experiment.metrics)))];
    return (_jsxs("div", { className: "ros-metric-table-wrap", children: [_jsxs("table", { className: "ros-metric-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "\u6307\u6807" }), withMetrics.map((experiment) => _jsx("th", { children: experiment.id }, experiment.id))] }) }), _jsx("tbody", { children: keys.map((key) => (_jsxs("tr", { children: [_jsx("th", { children: key }), withMetrics.map((experiment) => {
                                    const value = experiment.metrics[key];
                                    return (_jsx("td", { className: value === undefined ? 'is-empty' : '', children: value === undefined ? '—' : formatMetric(value) }, `${key}-${experiment.id}`));
                                })] }, key))) })] }), _jsx("div", { className: "ros-metric-foot", children: "\u6570\u503C\u6765\u81EA\u6BCF\u4E2A\u5B9E\u9A8C\u7684 results.json\uFF1B\u4E0D\u540C\u5B9E\u9A8C\u7684\u6307\u6807\u53E3\u5F84\u53EF\u80FD\u4E0D\u540C\uFF0C\u5148\u8BFB\u9884\u6CE8\u518C\u518D\u6BD4\u8F83\u3002" })] }));
}
export function ExperimentsPanel({ experiments }) {
    if (experiments.length === 0) {
        return _jsx(EmptyHint, { icon: "experiment", text: "\u8FD8\u6CA1\u6709\u5B9E\u9A8C\u3002\u7ACB\u9898\u9636\u6BB5\u5148\u5199\u65B9\u6848\u4E0E\u9884\u6CE8\u518C\uFF0C\u5B9E\u8BC1\u9636\u6BB5\u518D\u8DD1\u5E76\u5199\u5224\u51B3\u3002" });
    }
    return (_jsxs("div", { className: "ros-experiments", children: [experiments.map((experiment) => (_jsxs("div", { className: "ros-experiment-card", children: [_jsxs("div", { className: "ros-experiment-card-head", children: [_jsx("span", { className: "ros-experiment-icon", children: _jsx(Icon, { name: "experiment", size: 15 }) }), _jsx("b", { className: "ros-experiment-id", children: experiment.id }), _jsx("span", { className: `ros-mini-badge is-${verdictTone(experiment.verdict?.verdict)}`, children: verdictLabel(experiment.verdict?.verdict) }), _jsxs("span", { className: "ros-mini-badge is-soft", children: ["\u9884\u6CE8\u518C ", experiment.preregStatus ?? '缺失'] }), _jsx("span", { className: `ros-mini-badge is-${runTone(experiment.run)}`, children: runStatusLabel(experiment.run) }), experiment.negative ? _jsx("span", { className: "ros-mini-badge is-fail", children: "\u8D1F\u7ED3\u679C" }) : null] }), _jsxs("div", { className: "ros-experiment-facts", children: [_jsxs("span", { children: ["seed ", experiment.seed === undefined ? '未记录' : String(experiment.seed)] }), _jsxs("span", { children: [Object.keys(experiment.metrics).length, " \u4E2A\u6307\u6807"] }), experiment.cost === undefined ? null : _jsxs("span", { children: ["\u6210\u672C ", Object.entries(experiment.cost).map(([key, value]) => `${key} ${String(value)}`).join(' · ')] })] }), experiment.verdict?.attribution === undefined || experiment.verdict.attribution.length === 0 ? null : (_jsxs("div", { className: "ros-experiment-attr", children: ["\u5F52\u56E0\uFF1A", experiment.verdict.attribution.join('、')] })), experiment.verdict?.next === undefined || experiment.verdict.next === '' ? null : (_jsxs("div", { className: "ros-experiment-card-next", children: ["\u4E0B\u4E00\u6B65\uFF1A", experiment.verdict.next] })), experiment.run.errors.length === 0 ? null : (_jsx("div", { className: "ros-experiment-card-error", children: humanizeText(experiment.run.errors.join('；')) }))] }, experiment.id))), experiments.some((experiment) => Object.keys(experiment.metrics).length > 0) ? (_jsxs("div", { className: "ros-experiments-compare", children: [_jsx("div", { className: "ros-subhead", children: "\u6307\u6807\u6761\u5F62" }), _jsx(MetricBars, { experiments: experiments })] })) : null] }));
}
export function EvidenceGraphPanel({ claims, experiments }) {
    return _jsx(EvidenceGraph, { claims: claims, experiments: experiments });
}
/** Drop non-file requirements such as a prereg decision quoted after the pattern. */
export function stageMaterials(required) {
    return required.filter((pattern) => !pattern.includes(' ('));
}
/** Checklist of the contract files a stage requires, with human names. */
export function StageChecklist({ state, required, onFile, onCopyPrompt }) {
    return (_jsx("div", { className: "ros-checklist", children: stageMaterials(required).map((pattern) => {
            const files = state.files.filter((file) => file.pattern === pattern);
            const exists = state.artifacts.find((artifact) => artifact.path === pattern)?.exists === true;
            return (_jsxs("button", { type: "button", className: `ros-check${exists ? ' is-done' : ' is-missing'}`, title: pattern, onClick: () => {
                    if (exists && files[0] !== undefined)
                        onFile(files[0]);
                    else
                        onCopyPrompt();
                }, children: [_jsx("span", { className: "ros-check-icon", children: _jsx(Icon, { name: exists ? 'check' : 'alert', size: 15 }) }), _jsxs("span", { className: "ros-check-body", children: [_jsx("b", { children: artifactLabel(pattern) }), _jsx("small", { children: artifactDescription(pattern) })] }), _jsx("span", { className: "ros-check-state", children: exists ? `${String(files.length)} 个文件` : '缺失' }), _jsx("span", { className: "ros-check-action", children: exists ? '打开' : '让 AI 补' })] }, pattern));
        }) }));
}
export function AuditPanel({ state, onFile }) {
    return (_jsxs("div", { className: "ros-audit-panel", children: [_jsx(AuditList, { report: state.audit, onOpen: (path) => {
                    const file = state.files.find((item) => item.path === path);
                    if (file !== undefined)
                        onFile(file);
                } }), _jsx("div", { className: "ros-audit-foot", children: "\u6838\u5BF9\u53EA\u67E5\u6587\u4EF6\u4E4B\u95F4\u7684\u77DB\u76FE\uFF0C\u4E0D\u5224\u65AD\u7EDF\u8BA1\u8BBE\u8BA1\u662F\u5426\u6210\u7ACB\u3002" })] }));
}
export function EmptyHint({ icon = 'file', text }) {
    return (_jsxs("div", { className: "ros-empty-line", children: [_jsx(Icon, { name: icon, size: 13 }), text] }));
}
