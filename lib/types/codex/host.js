import { randomUUID, createHash } from 'node:crypto';
import { readFile, realpath } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { load } from 'js-yaml';
import { projectRootsOf, registerResearchTools } from '../index.js';
import { registerCommands } from '../commands/index.js';
import { normalizeProjectRoot, readRegistry } from '../registry.js';
import { claim, currentPermit, disarm } from '../policy/active.js';
import { canonicalTarget } from '../policy/gate.js';
import { normalizeArtifactPath } from '../kernel/write.js';
import { readStage } from '../kernel/stage.js';
import { readRewrite } from '../kernel/rebuild.js';
import { violationsOf } from '../kernel/tool-def.js';
import { assertResearchTarget } from './scope.js';
import { prepareDecision } from './proposal.js';
const researchCommand = /^\/ros-(frame|prove|present|save|review)$/;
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
    throw Error('请指定登记表中项目的确切根目录。未登记的目录请从工作区用 ros-adopt 接管。');
}
async function revision(root, registry) {
    const hash = createHash('sha256');
    for (const name of [registry, join(root, 'project.yaml'), join(root, 'ledger/events.jsonl'), join(root, 'rulings/rulings.yaml')]) {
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
        Object.keys(b).some(k => !['command', 'calls', 'execution'].includes(k)) ||
        b.calls.some((c) => !c || !writers.has(c.tool) || !c.args || typeof c.args !== 'object' ||
            Array.isArray(c.args) || Object.keys(c).some(k => !['tool', 'args'].includes(k)) ||
            ['skill', 'project', 'workspace', 'schema'].some(k => k in c.args)))
        throw Error('请提交 command 和 calls。每项包含 tool 与 args。身份、项目和格式由框架确定。');
    // Codex checks the live task. This declaration only narrows a single batch.
    if ('execution' in b) {
        const e = b.execution;
        if (!e || !['goal', 'plan'].includes(e.source) ||
            Object.keys(e).some(k => k !== 'source' && k !== 'allow_run') ||
            ('allow_run' in e && typeof e.allow_run !== 'boolean'))
            throw Error('自主提交须说明当前执行的 Goal 或已确认执行的计划。');
        if (!researchCommand.test(b.command) || b.calls.some((c) => c.tool === 'research_retire'))
            throw Error('自主任务只允许科研写作、实证、评审和交接。项目管理、清退与本人决定须另行显式发起。');
        if (b.calls.some((c) => c.tool === 'research_run') && e.allow_run !== true)
            throw Error('请核对任务是否授权运行实验和剩余预算。仅设计实验时不得运行。');
    }
    return b;
}
export async function runHost(directory, action, input, ask, emit, signal, review) {
    const root = await realpath(directory);
    function checkPath(path) {
        const target = resolve(root, path);
        if (canonicalTarget(target) !== target)
            throw Error('写入路径含链接，请核对 ' + path);
        assertResearchTarget(target);
    }
    if (action === 'submit' || action === 'human')
        checkPath('ledger/events.jsonl');
    const id = randomUUID();
    const tools = new Map();
    const commands = new Map();
    const target = () => locate(root);
    registerResearchTools({
        register: tool => { tools.set(tool.name, tool); },
        sessionId: () => id, target, outside: async () => false,
        gateScope: async () => {
            const { workspace } = await target();
            return { workspacePath: workspace.path, roots: await projectRootsOf(workspace.path), writeRoot: root };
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
    if (batch) {
        if (/[\r\n]/.test(batch.command))
            throw Error('每次只提交一条命令。');
        batch.command = batch.command.replace(/^\/ros-(new|adopt) /, '/ros-project $1 ');
    }
    const setup = batch && /^\/ros-project (?:new|adopt) [a-z0-9-]+ ("(?:[^"\\]|\\.)*"|[^"\s]+)(?: [^\r\n]+)?$/.exec(batch.command);
    if (setup)
        assertResearchTarget(canonicalTarget((await normalizeProjectRoot(root, setup[1].startsWith('"') ? JSON.parse(setup[1]) : setup[1])).absolute));
    const t = setup || (action === 'projects' && (await readRegistry(root)).source !== 'none') ? undefined : await target();
    const workspace = t?.workspace ?? { path: root, id: root, title: basename(root) };
    registerCommands({ register(cmd) { commands.set(cmd.name, cmd); return () => { }; } }, {
        resolveTarget: target, resolveWorkspace: async () => workspace,
    });
    async function command(line, reviewed) {
        const [name, ...rest] = line.slice(1).split(' ');
        const cmd = commands.get(name);
        if (!cmd)
            throw Error('未知命令');
        let brief = '';
        const result = await cmd.handler({
            agent: { id, followup(message) { brief = message.content[0].text; } },
            rawInput: rest.join(' '), signal, reviewed,
            ...(action === 'human' ? { ask: async (message, choices) => {
                    if (review)
                        throw Error('本次预览未包含所需决定，已停止，未打开表单。');
                    await check();
                    const answer = await ask(message, { choices });
                    await check();
                    if (!answer)
                        throw Error('未收到答复，未修改项目。');
                    if (name === 'ros-move' && !choices) {
                        const path = (await normalizeProjectRoot(workspace.path, answer.trim())).absolute;
                        assertResearchTarget(canonicalTarget(path));
                    }
                    return answer;
                } } : {}),
        });
        if (result.kind === 'error')
            throw Error(result.text ?? '命令未成功');
        emit(result.text || brief || '命令完成');
    }
    const rebuild = '/ros-project rebuild ' + t?.entry.id;
    if (action === 'rules')
        return command('/ros-rule');
    if (action === 'rule-history')
        return command('/ros-rule 历史');
    if (action === 'projects')
        return command('/ros-project');
    if (action === 'doctor')
        return command('/ros-doctor');
    if (action === 'preview')
        return command(rebuild + ' --preview');
    const registry = t?.read.path ?? (await readRegistry(root)).path;
    const before = await revision(root, registry);
    const check = async () => {
        if (await revision(root, registry) !== before)
            throw Error('项目发生变化。请重读后再提交。');
        signal?.throwIfAborted();
    };
    if (action === 'human' && t) {
        if (input)
            throw Error('阶段与裁决只能由本人在会话里输入。');
        checkPath('project.yaml');
        checkPath('rulings/rulings.yaml');
        const title = '项目 ' + (t.entry.title || t.entry.id) + ' · ' + ({ frame: '立题', prove: '实证', present: '成稿' })[await readStage(root)] + '\n' + root;
        if (review) {
            const proposal = await prepareDecision(t, review.data, title);
            if (!await review.accept(proposal.preview, before, workspace.path, proposal.confirm))
                return;
            await check();
            return command(proposal.line, proposal.rule);
        }
        const answer = await ask(title);
        if (answer === null) {
            emit('会话表单已送达并收到本人回复。未提交决定，未修改项目。');
            return;
        }
        const line = answer.trim();
        if (!/^\/ros-(?:pass|back [^\r\n]+|add-rule(?: [\s\S]+)?|edit-rule|drop-rule|rename|move|remove)$/.test(line))
            throw Error('未收到有效决定。未修改项目。');
        await check();
        return command(line);
    }
    if (!batch)
        throw Error('用法：tools、doctor、preview、research_gate、submit 或 human');
    const { calls } = batch;
    const line = batch.command === '/ros-rebuild 改写' ? rebuild + ' --rewrite'
        : batch.command === '/ros-rebuild 整理' ? rebuild : batch.command;
    if (line === '/ros-rebuild 适配' && !calls.length) {
        await check();
        return command('/ros-rebuild 适配');
    }
    if (line === '/ros-rebuild 修复' && !calls.length) {
        await check();
        return command(rebuild + ' --repair');
    }
    if (line === '/ros-save' && (calls.length !== 1 || calls[0].tool !== 'research_write_artifact' ||
        calls[0].args.path !== 'handoff.md' || typeof calls[0].args.content !== 'string')) {
        throw Error('保存交接只能提交一份 handoff.md。');
    }
    const rewrite = line === rebuild + ' --rewrite';
    const maintenance = rewrite || line === rebuild;
    if (setup ? calls.length > 0 : !maintenance && (!researchCommand.test(line) || !calls.length))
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
        if (typeof c.args.path === 'string') {
            const path = normalizeArtifactPath(c.args.path);
            if (path === 'handoff.md' && !maintenance && skill !== 'ros-save')
                throw Error('请用 ros-save 保存交接。');
            if (path.startsWith('rulings/'))
                throw Error('裁决只能由本人通过 research_decide 记录。');
            checkPath(path);
        }
        if (maintenance && c.tool !== 'research_write_artifact')
            throw Error('迁移仅允许整理文件。');
        if (skill === 'ros-review' && (c.tool !== 'research_write_artifact' || !/^reviews\/[^/]+\/review\.md$/.test(String(c.args.path)) || c.args.source !== undefined))
            throw Error('评审只允许写 reviews/<轮次>/review.md。');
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
    await check();
    try {
        await command(line);
        if (!calls.length)
            return;
        claim(id, 1);
        const permit = currentPermit(id);
        if (!permit || permit.skill !== skill || permit.project !== t?.entry.id)
            throw Error('本次命令没有取得项目写入许可。');
        for (const c of calls) {
            // A backup or earlier writes in the batch may have taken time.
            const path = String(c.args.path);
            if (c.args.use_draft && (await readRewrite(root, path)).draftHash !== drafts.get(path))
                throw Error('提交期间草稿发生变化，请重新核对。');
            signal?.throwIfAborted();
            await execute(c.tool, { ...c.args, ...(c.tool === 'research_compile' ? {} : { skill }) });
        }
    }
    finally {
        disarm(id);
    }
}
