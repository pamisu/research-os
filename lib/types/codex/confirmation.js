import { createInterface } from 'node:readline';
import { isAbsolute } from 'node:path';
import { randomUUID } from 'node:crypto';
import { windowsDecision } from './windows-decision.js';
import { runHost } from './host.js';
const directory = { type: 'string', description: '当前项目绝对目录。仅新建或接管时用工作区绝对目录。' };
const tools = [
    {
        name: 'research_submit',
        description: '仅在当前科研会话已明确授权后直接执行，不再询问。仅提交本项目、本次任务的操作。预览和讨论不用。先读插件 OPERATIONS.md。插件故障只报告，不修改框架或安装副本。',
        inputSchema: { type: 'object', additionalProperties: false, required: ['directory', 'command', 'calls'], properties: {
                directory, command: { type: 'string', description: '如 /ros-prove、/ros-session、/ros-project rebuild example --rewrite' },
                calls: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['tool', 'args'], properties: {
                            tool: { type: 'string', enum: ['research_write_artifact', 'research_run', 'research_write_figure', 'research_compile', 'research_retire'] },
                            args: { type: 'object', description: '该工具的参数，省略由框架提供的身份、项目和格式。' },
                        } } },
            } },
    },
    {
        name: 'research_decide',
        description: '只在研究者要推进、回退、记录或撤回裁决时使用。由本人填写决定。只有研究者明确要求 Windows 窗口时才传 interface=windows。',
        inputSchema: { type: 'object', additionalProperties: false, required: ['directory'], properties: { directory, interface: { type: 'string', enum: ['form', 'windows'] } } },
    },
];
/** Codex handles authorization for submissions. Only a live reply to the
 * outstanding decision form can change a stage or record a ruling. */
export async function serve() {
    const send = (data) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...data }) + '\n');
    const reply = (id, result) => send({ id, result });
    const error = (id, code, message) => send({ id, error: { code, message } });
    let forms;
    let active;
    let controller = new AbortController();
    let pending;
    const ask = async (message) => {
        controller.signal.throwIfAborted();
        if (!forms)
            throw Error('当前会话不支持研究者决定表单。未修改项目。');
        const properties = {
            choice: { type: 'string', title: '你的决定', enum: ['推进阶段', '回退阶段', '记录裁决', '撤回裁决'] },
            ruling_id: { type: 'string', title: '撤回的裁决编号（仅撤回时填写）', description: '例如 r-003' },
            note: { type: 'string', title: '理由或裁决原话', description: '推进可留空。回退和撤回请写理由。' },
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
        if (answer?.action === 'cancel' || answer?.action === 'decline')
            throw Error('会话返回' + answer.action + timing + '，未收到研究者决定。未修改项目。');
        if (answer?.action !== 'accept' || typeof answer.content?.choice !== 'string')
            throw Error('研究者决定表单没有返回有效答复。未修改项目。');
        return decisionLine(answer.content);
    };
    function decisionLine(content) {
        const note = typeof content?.note === 'string' ? content.note.trim() : '';
        const ruling = typeof content?.ruling_id === 'string' ? content.ruling_id.trim() : '';
        if (ruling && content?.choice !== '撤回裁决')
            throw Error('填写裁决编号时请选择撤回裁决。未修改项目。');
        if (content?.choice === '推进阶段')
            return '/ros-pass';
        if (!note || /[\r\n]/.test(note))
            throw Error('请用一行写下理由或裁决原话。未修改项目。');
        if (content?.choice === '回退阶段')
            return '/ros-back ' + note;
        if (ruling) {
            if (!/^r-\d{1,6}$/i.test(ruling) || /^r-\d+\s/i.test(note))
                throw Error('请单独填写一个裁决编号，理由栏只写理由。未修改项目。');
            return '/ros-rule drop ' + ruling + ' ' + note;
        }
        const drop = /^r-\d{1,6}\s+.+$/i;
        if (content?.choice === '撤回裁决' && drop.test(note))
            return '/ros-rule drop ' + note;
        if (content?.choice === '记录裁决' && !/^drop\s+/i.test(note))
            return '/ros-rule ' + note;
        throw Error('请核对操作和裁决编号。未修改项目。');
    }
    async function invoke(id, params) {
        const out = [];
        try {
            const tool = tools.find(t => t.name === params.name);
            const args = params.arguments;
            if (!tool || !args || typeof args.directory !== 'string' || !isAbsolute(args.directory) ||
                Object.keys(args).some(key => !Object.hasOwn(tool.inputSchema.properties, key)))
                throw Error('请使用项目绝对目录。阶段与裁决只能由本人在会话里输入。');
            const decision = tool.name === 'research_decide';
            if (decision && args.interface !== undefined && args.interface !== 'form' && args.interface !== 'windows')
                throw Error('请选择会话表单或 Windows 窗口。未修改项目。');
            const prompt = args.interface === 'windows'
                ? async (title) => decisionLine(await windowsDecision(title, controller.signal))
                : ask;
            const input = decision ? '' : JSON.stringify({ command: args.command, calls: args.calls });
            await runHost(args.directory, decision ? 'human' : 'submit', input, prompt, text => out.push(text), controller.signal);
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
            reply(id, { protocolVersion: params?.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: 'research_os', version: '0.4.1' } });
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
