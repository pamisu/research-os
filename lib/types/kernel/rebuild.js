// A single inventory for both hosts. Inspection never makes the project current.
import { createHash } from 'node:crypto';
import { constants } from 'node:fs';
import { copyFile, lstat, mkdir, mkdtemp, readFile, readdir, realpath, rename, unlink, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { checkStyle } from './style.js';
const prose = /^(?:plan\.md|handoff\.md|literature\/(?:survey|novelty)\.md|claims\/claims\.yaml|paper\/main\.tex)$/;
const legacy = /^(?:route-card\.md|method\/|decisions\/|rejections\/)/;
const protectedData = /^(?:ledger\/|rulings\/|evidence\/|experiments\/|literature\/text\/|project\.yaml$|lessons\/|reviews\/)/;
const sensitive = /(?:^|\/)(?:\.git|\.secrets?|private|credentials?|\.env(?:\..*)?|node_modules)(?:\/|$)|\.(?:pem|key|pfx|kdbx)$/i;
const readable = /\.(?:md|tex|ya?ml|bib)$/i;
const draftRoot = 'other/rebuild-drafts';
const digest = (data) => createHash('sha256').update(data).digest('hex');
export async function inspectRebuild(root) {
    const files = [];
    const refs = new Map();
    async function walk(dir) {
        const entries = await readdir(dir, { withFileTypes: true });
        for (const ent of entries.sort((a, b) => a.name.localeCompare(b.name, 'en'))) {
            const path = join(dir, ent.name);
            const file = relative(root, path).split(sep).join('/');
            if (ent.isSymbolicLink() || sensitive.test(file) || /[\x00-\x1f\\]/.test(file)) {
                files.push({ file, kind: '跳过', bytes: 0 });
                continue;
            }
            if (ent.isDirectory()) {
                await walk(path);
                continue;
            }
            const st = await lstat(path);
            if (!st.isFile() || st.nlink !== 1) {
                files.push({ file, kind: '跳过', bytes: 0 });
                continue;
            }
            const kind = file.startsWith(draftRoot + '/') ? '草稿' : prose.test(file) ? '改写'
                : legacy.test(file) ? '核对旧稿' : protectedData.test(file) ? '保护' : '辅助材料';
            const item = { file, kind, bytes: st.size };
            files.push(item);
            if (!readable.test(file) || st.size > 4 * 1024 * 1024 || kind === '草稿')
                continue;
            const text = await readFile(path, 'utf8');
            item.lines = text.split(/\r?\n/).length;
            for (const match of text.matchAll(/(?<![\w.-])(?:route-card\.md|(?:method|decisions)\/[\w.-]+\.(?:md|yaml))/g)) {
                if (match[0] === file)
                    continue;
                const sources = refs.get(match[0]) ?? new Set();
                refs.set(match[0], sources.add(file));
            }
            if (kind === '改写' || file === 'README.md' || file === 'other/assets/glossary.md') {
                const report = checkStyle(text, { path: file });
                item.warnings = report.issues.length;
                item.examples = report.issues.slice(0, 3).map(issue => 'L' + issue.line + ' ' + issue.message);
            }
        }
    }
    await walk(root);
    const drafts = new Set(files.filter(f => f.kind === '草稿').map(f => f.file));
    for (const f of files)
        if (prose.test(f.file))
            f.draft = drafts.has(draftRoot + '/' + f.file + '.json');
    const counts = Object.fromEntries(Object.entries(Object.groupBy(files, f => f.kind)).map(([k, v]) => [k, v?.length]));
    const summary = {
        scanned: files.length, counts, textFiles: files.filter(f => f.lines !== undefined).length,
        current: files.filter(f => f.kind === '改写' || f.file === 'README.md' || f.file === 'other/assets/glossary.md'),
        legacyReferences: [...refs].slice(0, 20).map(([file, from]) => ({ file, from: [...from].slice(0, 4) })),
        skipped: files.filter(f => f.kind === '跳过').slice(0, 10).map(f => f.file),
        note: '扫描只给出目录、文本行数和文风线索。逐章核读后再判断取舍。旧稿被引用时保留来源。'
    };
    return { summary, files };
}
export function rebuildSummary(report) {
    return [
        '项目清单 · 共 ' + report.scanned + ' 项，已检查 ' + report.textFiles + ' 份文本。' +
            Object.entries(report.counts).map(([k, v]) => k + ' ' + v).join('，'),
        ...report.current.map(f => f.file + ' · ' + (f.lines ?? '未读') + ' 行，文风线索 ' + (f.warnings ?? '待查') +
            (f.draft ? '，有待核对的 Codex 草稿' : '')),
        ...report.legacyReferences.slice(0, 5).map(r => r.file + ' 仍被引用于 ' + r.from.join('、')),
        report.note,
    ].join('\n');
}
export async function backupRebuild(root, id, report) {
    const unsafe = report.files.filter(f => f.kind === '跳过' && !sensitive.test(f.file));
    if (unsafe.length)
        throw Error('项目含链接或非普通文件，请先核对 ' + unsafe.slice(0, 8).map(f => f.file).join('、'));
    const parent = resolve(homedir(), '.research-os', 'backups');
    const absolute = await realpath(root);
    for (const dir of [dirname(parent), parent]) {
        if (dir === absolute || dir.startsWith(absolute + sep))
            throw Error('备份目录必须在项目外');
        await mkdir(dir, { recursive: true, mode: 0o700 });
        if ((await lstat(dir)).isSymbolicLink())
            throw Error('备份目录不能是链接');
    }
    const dest = await mkdtemp(join(parent, 'rebuild-'));
    const manifest = [];
    for (const item of report.files) {
        if (item.kind === '跳过')
            continue;
        const path = join(root, item.file);
        const copy = join(dest, 'project', item.file);
        await mkdir(dirname(copy), { recursive: true, mode: 0o700 });
        await copyFile(path, copy, constants.COPYFILE_EXCL);
        const sha256 = digest(await readFile(copy));
        if (sha256 !== digest(await readFile(path)))
            throw Error('备份核对失败 ' + item.file);
        manifest.push({ file: item.file, sha256 });
    }
    await writeFile(join(dest, 'manifest.json'), JSON.stringify({ id, source: absolute, files: manifest,
        excluded: report.files.filter(f => f.kind === '跳过').map(f => f.file) }, null, 2), { flag: 'wx', mode: 0o600 });
    return dest;
}
// Only former framework boilerplate in ordinary, non-contract files.
// Preserve any custom text, including the glossary itself.
export async function refreshGuides(root, backup) {
    const edits = [];
    for (const file of ['README.md', 'other/assets/glossary.md']) {
        const old = await readFile(join(backup, 'project', file), 'utf8').catch(() => null);
        if (!old)
            continue;
        const next = file === 'README.md'
            ? old.replace(/^5\. 每次只给一个主行动。(?=\r?$)/m, '5. 讨论方向时比较可行的做法和代价，说明推荐理由，由研究者决定。操作问题直接答。')
            : old.replace(/^# 用词表（本项目正文的用词许可）(?=\r?$)/m, '# 研究用词参考')
                .replace(/^规则：正文只用本表的词；表里没有的概念先补一行再写。来源一栏首选论文编号加位置；领域通用词写「全局词表」。(?=\r?$)/m, '这份表帮助统一叫法。写给读者时先解释含义，需要新概念时核对来源和用法。');
        if (next === old)
            continue;
        const path = await checkedFile(root, file);
        if (await readFile(path, 'utf8') !== old)
            throw Error(file + ' 在备份后发生变化，停止整理');
        const temp = path + '.rewrite-' + process.pid;
        await writeFile(temp, next, { flag: 'wx' });
        await rename(temp, path);
        edits.push(file);
    }
    return edits;
}
async function checkedFile(root, file, creating = false) {
    let current = root;
    const parts = file.split('/');
    for (const [index, part] of parts.entries()) {
        if (!part || part === '.' || part === '..' || /[:\\\0]/.test(part))
            throw Error('材料路径无效');
        current = join(current, part);
        const last = index === parts.length - 1;
        let st;
        try {
            st = await lstat(current);
        }
        catch (e) {
            if (!creating || e.code !== 'ENOENT')
                throw e;
            if (last)
                return current;
            await mkdir(current, { mode: 0o700 });
            st = await lstat(current);
        }
        if (st.isSymbolicLink() || (last ? !st.isFile() || st.nlink !== 1 || st.size > 8 * 1024 * 1024 : !st.isDirectory()))
            throw Error('请使用项目里的普通文本文件');
    }
    return current;
}
export async function migrationText(root, file) {
    if (!readable.test(file) || sensitive.test(file) || !/^(?:README\.md$|route-card\.md$|method\/|decisions\/|comparisons\/|reviews\/|paper\/|other\/assets\/|literature\/|experiments\/[^/]+\/verdict\.md$)/.test(file))
        throw Error('不支持的迁移来源');
    return readFile(await checkedFile(root, file), 'utf8');
}
// A draft is never a permission. Only the armed write tool can import it.
export async function stageRewrite(root, file, content) {
    if (!prose.test(file) || !content.trim() || Buffer.byteLength(content) > 4 * 1024 * 1024)
        throw Error('只接收现有研究正文的完整草稿');
    const source = await readFile(await checkedFile(root, file));
    const name = draftRoot + '/' + file + '.json';
    const target = await checkedFile(root, name, true);
    const old = digest(source);
    const stored = JSON.stringify({ file, before: old, content });
    try {
        await writeFile(target, stored, { flag: 'wx', mode: 0o600 });
    }
    catch (error) {
        if (error.code !== 'EEXIST')
            throw error;
        if (await readFile(target, 'utf8') !== stored)
            throw Error('已有不同草稿，请先核读并保留需要的修改，再处理 ' + name);
    }
    return { file, draft: name, before: old, sha256: digest(content) };
}
export async function readRewrite(root, file) {
    if (!prose.test(file))
        throw Error('该文件不能从迁移草稿导入');
    const name = draftRoot + '/' + file + '.json';
    const raw = await readFile(await checkedFile(root, name), 'utf8');
    const draft = JSON.parse(raw);
    const source = await readFile(await checkedFile(root, file));
    if (draft.file !== file || typeof draft.content !== 'string' || !draft.content.trim() || digest(source) !== draft.before)
        throw Error('原文已经变化或草稿与目标不符，请重新核对');
    return { source: name, content: draft.content, draftHash: digest(raw) };
}
export async function consumeRewrite(root, file, expected) {
    if (!prose.test(file))
        return false;
    const path = await checkedFile(root, draftRoot + '/' + file + '.json');
    if (digest(await readFile(path)) !== expected)
        return false;
    await unlink(path);
    return true;
}
