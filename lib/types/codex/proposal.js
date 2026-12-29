import { batchItems } from '../commands/requirements.js';
import { normalizeProjectRoot } from '../registry.js';
import { canonicalTarget } from '../policy/gate.js';
import { assertResearchTarget } from './scope.js';
import { readRulings, isActiveRuling } from '../kernel/records.js';
const actions = ['新增要求', '修改要求', '撤回要求', '推进阶段', '回退阶段', '修改项目标题', '搬迁项目', '删除项目'];
export const proposalSchema = {
    type: 'object', additionalProperties: false, required: ['action'],
    description: '只准备待确认内容。新增时 items 每条一个字符串。修改或撤回时 original 填现有完整原文，text 填替换文字或理由。',
    properties: {
        action: { type: 'string', enum: actions },
        items: { type: 'array', items: { type: 'string' } },
        scope: { type: 'string', description: '新增要求的适用范围，例如数据集设计' },
        original: { type: 'string' },
        text: { type: 'string', description: '新内容、回退理由、撤回理由、新标题或目标相对路径' },
    },
};
function sentence(raw) {
    if (typeof raw !== 'string' || !raw.trim() || /[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/u.test(raw)) {
        throw Error('每一项请提供一行完整文字。未修改项目。');
    }
    return raw.trim();
}
export async function prepareDecision(t, data, title) {
    if (!data || typeof data !== 'object' || Array.isArray(data))
        throw Error('缺少待确认内容。');
    const p = data;
    const action = sentence(p.action);
    const allowed = action === '新增要求' ? ['items', 'scope'] : ['修改要求', '撤回要求'].includes(action) ? ['original', 'text']
        : ['推进阶段', '删除项目'].includes(action) ? [] : ['text'];
    if (!actions.includes(action) || Object.keys(p).some(key => key !== 'action' && !allowed.includes(key))) {
        throw Error('操作或候选字段无效，未修改项目。');
    }
    const lines = [title, '待确认 · ' + action];
    const id = t.entry.id;
    let line;
    let rule;
    if (action.endsWith('要求')) {
        const records = await readRulings(t.root);
        if (records.parseErrors)
            throw Error('要求表无法读取。');
        const active = records.rulings.filter(isActiveRuling);
        if (action === '新增要求') {
            if (!Array.isArray(p.items))
                throw Error('请提供要求列表。');
            const items = batchItems(p.items.map(sentence).join('\n'));
            const scope = p.scope === undefined ? 'global' : sentence(p.scope);
            if (active.some(r => r.scope === scope && items.includes(r.quote)))
                throw Error('有同范围的重复要求。请先核对，整批未写入。');
            rule = { text: items.join('\n'), scope };
            lines.push('适用范围：' + (scope === 'global' ? '全项目' : scope), ...items.map((v, i) => (i + 1) + '. ' + v), '生效要求将从 ' + active.length + ' 条变为 ' + (active.length + items.length) + ' 条。');
            line = '/ros-add-rule';
        }
        else {
            const old = sentence(p.original);
            const rows = records.rulings.filter(r => !r.dropped && !r.supersededBy && r.quote === old);
            if (rows.length !== 1)
                throw Error('原要求不存在或不唯一，请先查看要求表。');
            const text = sentence(p.text);
            const edit = action === '修改要求';
            rule = { old, text };
            lines.push('适用范围：' + rows[0].scope, '原文：' + old, (edit ? '改为：' : '理由：') + text);
            line = edit ? '/ros-edit-rule' : '/ros-drop-rule';
        }
    }
    else if (action === '推进阶段')
        line = '/ros-pass';
    else if (action === '删除项目') {
        lines.push('将永久删除上述整个项目目录和登记记录。');
        line = '/ros-project remove ' + id;
    }
    else {
        const value = sentence(p.text);
        lines.push(value);
        if (action === '回退阶段')
            line = '/ros-back ' + value;
        else if (action === '修改项目标题')
            line = '/ros-project rename ' + id + ' ' + id + ' ' + value;
        else {
            const target = await normalizeProjectRoot(t.workspace.path, value);
            assertResearchTarget(canonicalTarget(target.absolute));
            lines.push(target.absolute);
            line = '/ros-project move ' + id + ' ' + value;
        }
    }
    const confirm = action === '删除项目' ? '确认删除项目' : '确认';
    const preview = lines.join('\n');
    if (preview.length > 12000 || /[~]{3}|[\u0000-\u0009\u000b-\u001f\u202a-\u202e]/.test(preview))
        throw Error('请缩短或拆分本次提议，确保能完整展示。');
    return { line, rule, preview, confirm };
}
