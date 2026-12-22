import { randomUUID, createHash } from 'node:crypto';
import { readFile, realpath } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { load } from 'js-yaml';
import { projectRootsOf, registerResearchTools } from '../index.js';
import { registerCommands } from '../commands/index.js';
import { normalizeProjectRoot, readRegistry } from '../registry.js';
import { claim, currentPermit, disarm } from '../policy/active.js';
import { readStage } from '../kernel/stage.js';
import { readRewrite } from '../kernel/rebuild.js';
import { violationsOf } from '../kernel/tool-def.js';
const writers = new Set(['research_write_artifact', 'research_run', 'research_write_figure', 'research_compile', 'research_retire']);
const readers = new Set(['research_state', 'research_context', 'research_gate', 'research_arxiv']);
async function locate(root) {
    // Resolve by directory. Never borrow the last project selected by another UI.
    for (let path = root;; path = dirname(path)) {
        const read = await readRegistry(path);
        if (!read.valid)
            throw Error('登记表无法读取。' + read.warnings.join('，'));
        if (read.source !== 'none') {
            const matches = read.entries.filter(e => !e.archived && resolve(path, e.root) === root);
            const entry = matches[0];
            if (matches.length !== 1 || !entry || (await normalizeProjectRoot(path, entry.root)).absolute !== root)
                break;
            const metadata = await readFile(join(root, 'project.yaml'), 'utf8').catch((e) => {
                if (e.code !== 'ENOENT')
                    throw e;
                return null;
            });
            if (metadata) {
                const project = load(metadata);
                if (project?.id !== undefined && project.id !== entry.id)
                    throw Error('项目编号与工作区登记不符。请先核对目录。');
            }
            return { workspace: { path, id: path, title: basename(path) }, entry, root, read };
        }
        if (dirname(path) === path)
            break;
    }
    throw Error('请指定登记表中项目的确切根目录。未登记的目录请从工作区用 /ros-project adopt 接管。');
}
async function revision(root, registry) {
    const hash = createHash('sha256');
    for (const name of [registry, join(root, 'project.yaml'), join(root, 'ledger/events.jsonl')]) {
        try {
            hash.update(await readFile(name));
        }
        catch (e) {
            if (e.code !== 'ENOENT')
                throw e;
        }
    }
    return hash.digest('hex');
}
function parseBatch(input) {
    const b = JSON.parse(input);
    if (!b || typeof b.command !== 'string' || !Array.isArray(b.calls) ||
        Object.keys(b).some(k => !['command', 'calls'].includes(k)) ||
        b.calls.some((c) => !c || !writers.has(c.tool) || !c.args || typeof c.args !== 'object' ||
            Array.isArray(c.args) || Object.keys(c).some(k => !['tool', 'args'].includes(k)) ||
            ['skill', 'project', 'workspace', 'schema'].some(k => k in c.args)))
        throw Error('请提交 command 和 calls。每项包含 tool 与 args。身份、项目和格式由框架确定。');
    return b;
}
function describe(call) {
    const a = call.args;
    switch (call.tool) {
        case 'research_write_artifact': return '写入 ' + a.path + (a.use_draft ? '（导入草稿）' : '');
        case 'research_run': return '运行实验 ' + a.experiment + '  →  ' + a.command;
        case 'research_retire': return '清退路线，删除 ' + JSON.stringify(a.files);
        case 'research_write_figure': return '写入图表 ' + a.path;
        default: return '编译论文并更新 PDF';
    }
}
export async function runHost(directory, action, input, ask, emit) {
    const root = await realpath(directory);
    const id = randomUUID();
    const tools = new Map();
    const commands = new Map();
    const target = () => locate(root);
    registerResearchTools({
        register: tool => { tools.set(tool.name, tool); },
        sessionId: () => id, target, outside: async () => false,
        gateScope: async () => {
            const { workspace } = await target();
            return { workspacePath: workspace.path, roots: await projectRootsOf(workspace.path) };
        },
    });
    if (action === 'tools') {
        const rows = [...tools.values()].filter(t => writers.has(t.name) || readers.has(t.name));
        if (input && !rows.some(t => t.name === input))
            throw Error('工具名称不在清单中');
        emit(JSON.stringify(input ? rows.find(t => t.name === input)?.parameters : rows.map(t => t.name)));
        return;
    }
    async function execute(name, args) {
        const tool = tools.get(name);
        const result = await tool.execute(args);
        if (/^(Error:|编译失败|跑完 .*：exit=(?!0，))/.test(result.text))
            throw Error(result.text);
        emit(result.text);
    }
    if (readers.has(action))
        return execute(action, action === 'research_arxiv' ? { query: input } : {});
    const batch = action === 'submit' ? parseBatch(input) : undefined;
    const setup = batch && /^\/ros-project (new|adopt) [a-z0-9-]+ \S+(?: [^\r\n]+)?$/.test(batch.command);
    const t = setup ? undefined : await target();
    const workspace = t?.workspace ?? { path: root, id: root, title: basename(root) };
    registerCommands({ register(cmd) { commands.set(cmd.name, cmd); return () => { }; } }, {
        resolveTarget: target, resolveWorkspace: async () => workspace,
    });
    async function command(line) {
        const [name, ...rest] = line.slice(1).split(' ');
        const cmd = commands.get(name);
        if (!cmd)
            throw Error('未知命令');
        let brief = '';
        const result = await cmd.handler({
            agent: { id, followup(message) { brief = message.content[0].text; } },
            rawInput: rest.join(' '),
        });
        if (result.kind === 'error')
            throw Error(result.text ?? '命令未成功');
        emit(result.text || brief || '命令完成');
    }
    const rebuild = '/ros-project rebuild ' + t?.entry.id;
    if (action === 'doctor')
        return command('/ros-doctor');
    if (action === 'preview')
        return command(rebuild + ' --preview');
    const registry = t?.read.path ?? (await readRegistry(root)).path;
    const before = await revision(root, registry);
    const check = async () => {
        if (await revision(root, registry) !== before)
            throw Error('确认期间项目发生变化。请重读后再提交。');
    };
    const title = t ? '项目 ' + t.entry.id + ' · ' + ({ frame: '立题', prove: '实证', present: '成稿' })[await readStage(root)] + '\n' + root : '工作区 ' + root;
    if (action === 'human') {
        if (input)
            throw Error('阶段与裁决只能由本人在会话里输入。');
        const line = (await ask(title, true)).trim();
        if (!/^\/ros-(?:pass|(?:back|rule) [^\r\n]+)$/.test(line))
            throw Error('已取消或命令无效。未修改项目。');
        await check();
        return command(line);
    }
    if (!batch)
        throw Error('用法：tools、doctor、preview、research_gate、submit 或 human');
    const { calls, command: line } = batch;
    const rewrite = line === rebuild + ' --rewrite';
    const maintenance = rewrite || line === rebuild;
    if (setup ? calls.length > 0 : !maintenance && (!/^\/ros-(frame|prove|present|session|review)$/.test(line) || !calls.length))
        throw Error('请提交当前项目的阶段、交接、评审或迁移命令。新建与接管单独提交。');
    if (rewrite && !calls.length)
        throw Error('请附上整理好的文稿。仅预览请用 preview。');
    const skill = maintenance ? 'ros-rebuild' : line.slice(1);
    const drafts = new Map();
    for (const c of calls) {
        const params = tools.get(c.tool).parameters;
        const issues = violationsOf({ ...params, additionalProperties: false }, { ...c.args, ...(c.tool === 'research_compile' ? {} : { skill }) }, 'args');
        if (issues.length)
            throw Error(issues.join('\n'));
        if (maintenance && c.tool !== 'research_write_artifact')
            throw Error('迁移仅允许整理文件。');
        if (rewrite && (c.args.source !== undefined || !/^(plan\.md|handoff\.md|claims\/claims\.yaml|literature\/(survey|novelty)\.md|paper\/main\.tex)$/.test(String(c.args.path))))
            throw Error('整理仅改写现有文稿，证据与实验保留原件。');
        if (c.args.use_draft) {
            if (!rewrite)
                throw Error('草稿导入需要 --rewrite');
            const path = String(c.args.path);
            drafts.set(path, (await readRewrite(root, path)).draftHash);
        }
        if (c.tool === 'research_run' && skill !== 'ros-prove')
            throw Error('运行实验请用 /ros-prove。');
        if (['research_compile', 'research_write_figure'].includes(c.tool) && skill !== 'ros-present')
            throw Error('编译与图表请用 /ros-present。');
    }
    const details = [title, ...(setup ? [line.replace('/ros-project new ', '新建项目 ').replace('/ros-project adopt ', '接管目录 ')] : []),
        ...(rewrite ? ['先备份并更新旧模板，再写入下列文稿。'] : maintenance ? ['修复项目目录、旧阶段名称和历史记录。'] : []),
        ...calls.map(describe), ...(calls.length > 1 ? ['遇到错误时停止，已完成的修改会保留。'] : [])].join('\n');
    if (await ask(details, false) !== 'OK')
        throw Error('已取消。未修改项目。');
    await check();
    for (const [path, hash] of drafts)
        if ((await readRewrite(root, path)).draftHash !== hash)
            throw Error('确认期间草稿发生变化，请重新核对。');
    try {
        await command(line);
        if (!calls.length)
            return;
        claim(id, 1);
        const permit = currentPermit(id);
        if (!permit || permit.skill !== skill || permit.project !== t?.entry.id)
            throw Error('本次命令没有取得项目写入许可。');
        for (const c of calls) {
            await execute(c.tool, { ...c.args, ...(c.tool === 'research_compile' ? {} : { skill }) });
        }
    }
    finally {
        disarm(id);
    }
}
