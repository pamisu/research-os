import { createInterface } from 'node:readline';
import { isAbsolute, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { runHost, skillHint, resumeContext } from './host.js';
import { proposalSchema } from './proposal.js';
const directory = { type: 'string', description: '当前项目绝对目录。仅新建或接管时用工作区绝对目录。' };
const tools = [
    {
        name: 'research_submit',
        description: '仅在研究者显式调用对应技能并明确授权后执行。普通聊天不得提交。仅提交本项目、本次任务的操作。预览和讨论不用。先读插件 OPERATIONS.md。插件故障只报告，不修改框架或安装副本。',
        inputSchema: { type: 'object', additionalProperties: false, required: ['directory', 'command', 'calls'], properties: {
                directory, command: { type: 'string', description: '如 /ros-prove、/ros-save、/ros-rebuild 改写' },
                calls: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['tool', 'args'], properties: {
                            tool: { type: 'string', enum: ['research_write_artifact', 'research_run', 'research_write_figure', 'research_compile', 'research_retire'] },
                            args: { type: 'object', description: '该工具的参数，省略由框架提供的身份、项目和格式。' },
                        } } },
            } },
    },
    {
        name: 'research_decide',
        description: '研究者显式发起后，传 proposal。默认文字确认，将返回的预览原样作为完整回复，等本人下一条消息确认。仅本人明确要求点击或手填时传 confirmation=form。禁止代确认、自动重试或另开确认通道。',
        inputSchema: { type: 'object', additionalProperties: false, required: ['directory'], properties: {
                directory, proposal: proposalSchema, confirmation: { type: 'string', enum: ['chat', 'form'] },
            } },
    },
];
/** Drafts exist only in this MCP process, scoped to one Harness thread. */
export async function serve() {
    const drafts = new Map();
    const restored = new Map();
    const send = (data) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...data }) + '\n');
    const reply = (id, result) => send({ id, result });
    const error = (id, code, message) => send({ id, error: { code, message } });
    let forms;
    let active;
    let controller = new AbortController();
    let pending;
    const ask = async (message, field) => {
        controller.signal.throwIfAborted();
        if (!forms)
            throw Error('当前会话不支持研究者决定表单。本次已停止，未修改项目。');
        const actions = ['仅检查会话表单', '推进阶段', '回退阶段', '新增要求', '修改要求', '撤回要求', '修改项目标题', '搬迁项目', '删除项目'];
        const properties = field ? {
            choice: { type: 'string', title: field.choices ? '请选择' : '请填写', ...(field.choices ? { enum: field.choices } : {}) },
        } : {
            choice: { type: 'string', title: '你的决定', enum: actions },
            note: { type: 'string', title: '新增要求（每行一条）或回退理由', description: '其他操作请留空。修改与撤回时会显示要求原文。' },
        };
        const sent = Date.now();
        const reply = await new Promise(finish => {
            const id = 'ros-' + randomUUID();
            pending = { id, finish };
            send({ id, method: 'elicitation/create', params: {
                    ...(forms === 'form' ? { mode: 'form' } : {}), message, requestedSchema: { type: 'object', properties, required: ['choice'] },
                } });
        });
        controller.signal.throwIfAborted();
        const timing = '（' + forms + '，' + new Date(sent).toISOString() + ' 发出，耗时 ' + String(Date.now() - sent) + ' ms）';
        if (reply.error) {
            const code = reply.error.code;
            throw Error('研究者决定表单请求失败（MCP' + (typeof code === 'number' ? ' ' + code : '') + '）' + timing + '。未修改项目。');
        }
        const answer = reply.result;
        if (answer?.action === 'cancel')
            throw Error('会话返回 cancel' + timing + '，本次操作已停止。未修改项目。');
        if (answer?.action === 'decline') {
            throw Error('会话返回 decline' + timing + '，未收到研究者决定。未修改项目。' +
                '此回执无法区分本人拒绝与宿主自动拒绝。本次已停止，不重试。');
        }
        if (answer?.action !== 'accept' || typeof answer.content?.choice !== 'string')
            throw Error('研究者决定表单没有返回有效答复。未修改项目。');
        const { choice, note } = answer.content;
        if (note !== undefined && typeof note !== 'string')
            throw Error('原文栏格式无效，未修改项目。');
        if (Object.keys(answer.content).some(key => !Object.hasOwn(properties, key)))
            throw Error('表单包含未请求的字段，未修改项目。');
        if (field) {
            if (field.choices && !field.choices.includes(choice))
                throw Error('请在当前选项中选择。未修改项目。');
            return String(choice);
        }
        const text = typeof note === 'string' ? note.trim() : '';
        if (choice !== '新增要求' && /[\r\n]/.test(text))
            throw Error('回退理由请写在一行。未修改项目。');
        if (text && choice !== '回退阶段' && choice !== '新增要求')
            throw Error('当前操作请留空原文栏。未修改项目。');
        if (choice === '仅检查会话表单')
            return null;
        if (choice === '推进阶段')
            return '/ros-pass';
        if (choice === '回退阶段' && text)
            return '/ros-back ' + text;
        if (choice === '新增要求')
            return '/ros-add-rule ' + text;
        if (choice === '修改要求')
            return '/ros-edit-rule';
        if (choice === '撤回要求')
            return '/ros-drop-rule';
        if (choice === '修改项目标题')
            return '/ros-rename';
        if (choice === '搬迁项目')
            return '/ros-move';
        if (choice === '删除项目')
            return '/ros-remove';
        throw Error('请核对操作，回退时需填写理由。未修改项目。');
    };
    function display(preview, confirm) {
        return '~~~text\n' + preview + '\n~~~\n\n如全部同意，请单独回复「' + confirm + '」。其他回复将作废本次提议。';
    }
    async function hook(id, args, thread) {
        const draft = drafts.get(thread);
        const sendHook = (message) => reply(id, { content: [{ type: 'text', text: JSON.stringify(message ? {
                        hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: message },
                    } : {}) }] });
        // Only the user's own first token selects a skill. Routing alone never
        // arms a permit or executes a command, including a stage decision.
        if (args.event === 'UserPromptSubmit' && typeof args.message === 'string') {
            const hint = skillHint(args.message);
            let background = '';
            if (typeof args.cwd === 'string' && isAbsolute(args.cwd) && restored.get(thread) !== args.cwd) {
                background = resumeContext(args.cwd, 'project');
                if (restored.size >= 128)
                    restored.delete(restored.keys().next().value);
                restored.set(thread, args.cwd);
            }
            if (hint || (!draft && background)) {
                drafts.delete(thread);
                return sendHook([hint, background].filter(Boolean).join('\n'));
            }
        }
        if (!draft)
            return sendHook();
        drafts.delete(thread);
        if (Date.now() > draft.expires || typeof args.cwd !== 'string' || !isAbsolute(args.cwd) ||
            ![draft.directory, draft.workspace].includes(resolve(args.cwd)) || typeof args.turn !== 'string' || !args.turn)
            return sendHook();
        if (args.event === 'Stop') {
            if (typeof args.message === 'string' && args.message.trim().replaceAll('\r\n', '\n') === draft.display)
                drafts.set(thread, { ...draft, shownTurn: args.turn });
            return sendHook();
        }
        if (!draft.shownTurn || args.turn === draft.shownTurn || args.event !== 'UserPromptSubmit' ||
            typeof args.message !== 'string' || args.message.trim() !== draft.confirm)
            return sendHook();
        const updates = [];
        try {
            await runHost(draft.directory, 'human', '', ask, x => updates.push(x), controller.signal, {
                data: draft.data,
                async accept(preview, revision, workspace, confirm) {
                    if (draft.revision !== revision || draft.workspace !== workspace || draft.display !== display(preview, confirm))
                        throw Error('项目已变化，原提议失效。请重新核对。');
                    return true;
                },
            });
            return sendHook('Research OS 已执行本次确认。请报告回执，不要再次提交。\n' + updates.join('\n'));
        }
        catch (e) {
            return sendHook('Research OS 未完成确认，请报告并核对，不要重试。' + (e instanceof Error ? e.message : String(e)));
        }
    }
    async function invoke(id, params) {
        const out = [];
        try {
            const tool = tools.find(t => t.name === params.name);
            const args = params.arguments;
            const meta = params._meta;
            const thread = typeof meta?.threadId === 'string' ? meta.threadId : '';
            // Hook-only arguments are absent from the public tool schema. Model
            // calls carry callId / turn metadata and cannot deliver hook responses.
            if (tool?.name === 'research_decide' && args && thread && args.session === thread &&
                Object.keys(meta).every(k => k === 'threadId' || k === 'progressToken') &&
                (args.event === 'UserPromptSubmit' || args.event === 'Stop') &&
                Object.keys(args).sort().join(',') === 'cwd,event,message,session,turn') {
                await hook(id, args, thread);
                return;
            }
            if (!tool || !args || typeof args.directory !== 'string' || !isAbsolute(args.directory) ||
                Object.keys(args).some(key => !Object.hasOwn(tool.inputSchema.properties, key)))
                throw Error('请使用项目绝对目录。阶段与裁决只能由本人在会话里输入。');
            const decision = tool.name === 'research_decide';
            if (thread)
                drafts.delete(thread);
            for (const [key, draft] of drafts)
                if (draft.expires < Date.now())
                    drafts.delete(key);
            if (decision && args.proposal === undefined && args.confirmation !== 'form')
                throw Error('请用 proposal 提交候选内容，默认在会话中用文字确认。未打开表单，未修改项目。');
            if (args.confirmation !== undefined && args.confirmation !== 'chat' && args.confirmation !== 'form')
                throw Error('请先提供候选内容和有效确认方式。');
            const input = decision ? '' : JSON.stringify({ command: args.command, calls: args.calls });
            const directory = args.directory;
            await runHost(directory, decision ? 'human' : 'submit', input, ask, text => out.push(text), controller.signal, decision && args.proposal !== undefined ? {
                data: args.proposal,
                async accept(preview, revision, workspace, confirm) {
                    if (args.confirmation === 'form') {
                        if (await ask(preview, { choices: ['取消', confirm] }) !== confirm)
                            throw Error('本次提议已取消，未写入。');
                        return true;
                    }
                    if (!thread)
                        throw Error('缺少 Harness 会话标识，未发起文字确认。');
                    const text = display(preview, confirm);
                    drafts.set(thread, { directory: resolve(directory), data: args.proposal, display: text, revision, workspace, confirm, expires: Date.now() + 600000 });
                    out.push(text);
                    return false;
                },
            } : undefined);
            reply(id, { content: [{ type: 'text', text: out.join('\n') }] });
        }
        catch (e) {
            out.push(e instanceof Error ? e.message : String(e));
            reply(id, { isError: true, content: [{ type: 'text', text: out.join('\n') }] });
        }
        finally {
            active = undefined;
            pending = undefined;
        }
    }
    const input = createInterface({ input: process.stdin, crlfDelay: Infinity });
    for await (const line of input) {
        let packet;
        try {
            packet = JSON.parse(line);
        }
        catch {
            continue;
        }
        if (!packet || typeof packet !== 'object')
            continue;
        const { id, method, params } = packet;
        if (!method && pending && id === pending.id) {
            pending.finish(packet);
            pending = undefined;
            continue;
        }
        if (method === 'notifications/cancelled' && active !== undefined && active === params?.requestId) {
            controller.abort(Error('会话已中止请求。请核对已完成的操作。'));
            pending?.finish({});
            pending = undefined;
        }
        if (id === undefined || !method)
            continue;
        if (method === 'initialize') {
            const cap = params?.capabilities?.elicitation;
            forms = cap?.form ? 'form' : cap && Object.keys(cap).length === 0 ? 'legacy' : false;
            reply(id, { protocolVersion: params?.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: 'research_os', version: '0.5.2' } });
        }
        else if (method === 'ping')
            reply(id, {});
        else if (method === 'resources/list')
            reply(id, { resources: [] });
        else if (method === 'resources/templates/list')
            reply(id, { resourceTemplates: [] });
        else if (method === 'tools/list')
            reply(id, { tools });
        else if (method === 'tools/call') {
            if (forms === undefined) {
                error(id, -32600, '请先初始化会话。');
                continue;
            }
            if (active !== undefined) {
                error(id, -32600, '请先处理正在进行的研究操作。');
                continue;
            }
            active = id;
            controller = new AbortController();
            void invoke(id, params ?? {});
        }
        else
            error(id, -32601, '未知方法');
    }
    controller.abort(Error('会话连接已断开。'));
    pending?.finish({});
}
