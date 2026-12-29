import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { load, dump } from 'js-yaml';
import { appendEvent } from '../kernel/ledger.js';
import { RULINGS_PATH } from '../kernel/records.js';
import { bumpRevision } from '../kernel/state-cache.js';
/** Exactly one item per line. Never infer a split from punctuation. */
export function batchItems(raw) {
    const values = raw.split(/\r\n?|\n/).map(v => v.trim()).filter(Boolean);
    if (!values.length || values.some(v => v.length < 4))
        throw Error('每行填写一条完整要求，至少四个字。未修改。');
    if (new Set(values).size !== values.length)
        throw Error('本批有重复要求。未修改。');
    return values;
}
const read = (file) => readFile(file, 'utf8').catch((e) => {
    if (e.code === 'ENOENT')
        return null;
    throw e;
});
function describe(row) {
    const scope = row.scope || 'global';
    const label = new Map([['global', '全项目'], ['frame', '立题'], ['prove', '实证'], ['present', '成稿'], ['route', '当前路线']]).get(scope) ?? scope;
    const legacy = row.source === 'back' ? '旧版回退记录，待本人核对' : label;
    return '【' + legacy + '】' + row.quote + (row.source === 'confirmed_proposal' ? '（本人确认的提议）' : '');
}
export async function requirements(target, name, input, ask, reviewed) {
    const file = resolve(target.root, RULINGS_PATH);
    const original = await read(file);
    const doc = original === null ? { version: 1, project: target.entry.id, rulings: [] } : load(original);
    if (!doc || typeof doc !== 'object' || !('rulings' in doc) || !Array.isArray(doc.rulings) ||
        ('project' in doc && doc.project !== target.entry.id))
        throw Error('要求表格式或项目归属异常，未修改。');
    const rows = doc.rulings;
    const ids = new Set();
    for (const row of rows) {
        if (!row || typeof row.id !== 'string' || !row.id.trim() || ids.has(row.id.toLowerCase()) ||
            typeof row.quote !== 'string' || !row.quote.trim())
            throw Error('要求表存在重复编号或缺少原话，请先核对。');
        ids.add(row.id.toLowerCase());
    }
    const current = rows.filter(row => !row.dropped && !row.superseded_by);
    const project = target.entry.title || target.entry.id;
    if (name === 'ros-rule') {
        const active = current.filter(r => r.source !== 'back');
        const legacy = current.filter(r => r.source === 'back');
        const lines = [project + ' · 研究者要求（只读）', ...active.map(describe)];
        if (!active.length)
            lines.push('尚未登记正式要求。');
        if (legacy.length)
            lines.push('以下旧记录供核对，不作为新要求。', ...legacy.map(describe));
        if (input === '历史') {
            lines.push('变更历史');
            for (const row of rows) {
                if (row.dropped)
                    lines.push(describe(row) + ' 已撤回，理由为“' + row.dropped.reason + '”');
                if (row.superseded_by)
                    lines.push(describe(row) + ' → ' + (rows.find(r => r.id === row.superseded_by)?.quote ?? '后续记录缺失'));
            }
        }
        if (input && input !== '历史')
            lines.push('这里只查看，未写入或撤回任何要求。');
        lines.push('新增 /ros-add-rule　修改 /ros-edit-rule　撤回 /ros-drop-rule　历史 /ros-rule 历史');
        return lines.join('\n');
    }
    const drop = name === 'ros-drop-rule';
    const action = drop ? '撤回' : name === 'ros-edit-rule' ? '修改' : '新增';
    let old;
    if (name !== 'ros-add-rule') {
        if (!current.length)
            throw Error('没有可以' + action + '的要求。');
        const options = current.map(describe);
        if (new Set(options).size !== options.length)
            throw Error('存在相同范围、相同原文的要求，无法唯一定位，未修改。');
        if (reviewed) {
            const matches = current.filter(r => r.quote === reviewed.old);
            if (matches.length !== 1)
                throw Error('原要求已变更或不唯一，未修改。');
            old = matches[0];
        }
        else {
            const answer = await ask(project + ' · 请选择要' + action + '的原文' + (input ? '\n查找线索：' + input : ''), ['取消', ...options]);
            old = current[options.indexOf(answer)];
        }
        if (!old)
            throw Error('未选中要求，未修改。');
    }
    const question = drop ? '请填写撤回理由。' : '请填写要求原文，写明适用范围。';
    const value = (reviewed?.text ?? (!old && input ? input : await ask([project, old && describe(old), question].filter(Boolean).join('\n')))).trim();
    if (old && (value.length < 4 || /[\r\n]/.test(value)))
        throw Error('修改或撤回时请填写一行完整内容，至少四个字。未修改。');
    const values = old ? [value] : batchItems(value);
    const scope = reviewed?.scope ?? (old?.source === 'back' ? 'global' : old?.scope || 'global');
    if (!drop && current.some(r => r.source !== 'back' && values.includes(r.quote) && (r.scope || 'global') === scope)) {
        throw Error('该要求已经存在，未重复登记。');
    }
    if (reviewed?.pending || (!reviewed && (old || !input || values.length > 1))) {
        const preview = [project + ' · ' + action + '要求', old && describe(old), (drop ? '撤回理由：' : '新原文：') + value];
        const yes = '确认' + action;
        if (await ask(preview.filter(Boolean).join('\n'), ['取消', yes]) !== yes)
            throw Error('未确认，要求保持不变。');
    }
    const at = new Date().toISOString().slice(0, 10);
    const idsAdded = [];
    if (drop && old) {
        old.dropped = { at, reason: value };
    }
    else {
        const highest = rows.reduce((n, r) => Math.max(n, Number(/^r-(\d+)$/i.exec(r.id)?.[1] ?? 0)), 0);
        if (!Number.isSafeInteger(highest + values.length))
            throw Error('要求编号异常，未修改。');
        for (const quote of values) {
            const id = 'R-' + String(highest + idsAdded.length + 1).padStart(3, '0');
            idsAdded.push(id);
            if (old)
                old.superseded_by = id;
            rows.push({ id, quote, rule: quote, scope, at, ...(reviewed ? { source: 'confirmed_proposal' } : {}), check: { kind: 'manual', ref: '待补' } });
        }
    }
    const tmp = file + '.' + randomUUID() + '.tmp';
    await mkdir(dirname(file), { recursive: true });
    try {
        await writeFile(tmp, '# 研究者要求。保留本人原话和变更历史。\n' + dump({ ...doc, as_of: at }, { lineWidth: -1 }), { flag: 'wx' });
        if (await read(file) !== original)
            throw Error('要求已变化，请重新选择。');
        await rename(tmp, file);
    }
    finally {
        await rm(tmp, { force: true });
    }
    bumpRevision();
    const recorded = await appendEvent(target.root, {
        type: drop ? 'ruling.drop' : old ? 'ruling.edit' : 'ruling.add', actor: 'human',
        project: target.entry.id, generated: [RULINGS_PATH],
        data: drop ? { id: old?.id, reason: value } : { id: idsAdded[0], ids: idsAdded, total: rows.length, previous: old?.id },
    }).then(() => true, () => false);
    return ['已' + action + '要求', old && describe(old), (drop ? '理由：' : reviewed ? '确认内容：' : '原文：') + value,
        !recorded && '要求表已更新，但账本写入失败，请核对后再操作。'].filter(Boolean).join('\n');
}
