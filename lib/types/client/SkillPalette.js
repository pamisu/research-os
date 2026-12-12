import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Icon } from './icons.js';
// 三阶段；`any` 表示跨阶段技能（如 /ros-review），排序时排在三阶段之后。
const STAGE_ORDER = ['frame', 'prove', 'present'];
const STAGE_LABELS = {
    any: '跨阶段',
    frame: '立题',
    prove: '实证',
    present: '成稿',
};
function distance(skill, stage) {
    if (skill.stage === 'any')
        return STAGE_ORDER.length + 1;
    const at = STAGE_ORDER.indexOf(skill.stage);
    const current = STAGE_ORDER.indexOf(stage);
    if (at < 0 || current < 0)
        return STAGE_ORDER.length;
    return at === current ? -1 : Math.abs(at - current);
}
/**
 * Skill palette: only the human-visible entry points (≤10). Sub-skills stay
 * hidden; the count is shown so the cap is auditable from the UI.
 */
export function SkillPalette({ skills, stage, onStart, onExpand }) {
    const human = [...(skills?.human ?? [])].sort((left, right) => distance(left, stage) - distance(right, stage));
    return (_jsxs("section", { className: "ros-dock-section", id: "ros-skills", children: [_jsxs("div", { className: "ros-dock-section-head", children: [_jsx("span", { children: "\u6280\u80FD" }), _jsxs("span", { className: "ros-dock-count", children: [human.length, " / 10"] })] }), skills === null ? _jsx("div", { className: "ros-empty-inline", children: "\u8BFB\u53D6\u6280\u80FD\u76EE\u5F55\u2026" }) : null, skills !== null && human.length === 0 ? _jsx("div", { className: "ros-empty-inline", children: "\u6280\u80FD\u76EE\u5F55\u4E3A\u7A7A" }) : null, human.map((skill) => {
                const current = skill.stage === stage;
                return (_jsxs("button", { type: "button", className: `ros-skill${current ? ' is-current' : ''}`, onClick: () => { onStart(skill.name); }, title: skill.description, children: [_jsxs("span", { className: "ros-skill-head", children: [_jsx("code", { children: skill.name }), _jsx("span", { className: "ros-skill-stage", children: STAGE_LABELS[skill.stage] ?? skill.stage }), current ? _jsx("span", { className: "ros-skill-now", children: "\u5F53\u524D\u9636\u6BB5" }) : null] }), _jsx("span", { className: "ros-skill-desc", children: skill.description }), _jsxs("span", { className: "ros-skill-meta", children: [skill.delegates.length > 0 ? `子 skill ${String(skill.delegates.length)} 个` : '路由', skill.outputs.length > 0 ? ` · 产物 ${String(skill.outputs.length)}` : ''] })] }, skill.name));
            }), _jsxs("div", { className: "ros-dock-foot-row", children: [_jsx("span", { children: skills === null ? '' : `隐藏子 skill ${String(skills.sub.length)} 个` }), _jsxs("button", { type: "button", className: "ros-link-btn", onClick: onExpand, children: [_jsx(Icon, { name: "overview", size: 12 }), "\u5168\u5C4F\u5DE5\u4F5C\u53F0"] })] }), skills !== null && skills.errors.length > 0 ? (_jsxs("div", { className: "ros-issue", children: ["\u6280\u80FD\u76EE\u5F55\u95EE\u9898\uFF1A", skills.errors.map((item) => `${item.skill}: ${item.reason}`).join('；')] })) : null] }));
}
