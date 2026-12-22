import { createInterface } from 'node:readline';
import { isAbsolute } from 'node:path';
import { randomUUID } from 'node:crypto';
import { runHost } from './host.js';
const directory = { type: 'string', description: '当前项目绝对目录。仅新建或接管时用工作区绝对目录。' };
const tools = [
    {
        name: 'research_submit',
        description: '研究者明确要求正式提交或执行实验时使用。一次提交同一任务的相关文件。预览和讨论不用。先读插件 OPERATIONS.md。',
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
        description: '只在研究者要推进、回退或记录裁决时使用。由本人在会话中输入决定。',
        inputSchema: { type: 'object', additionalProperties: false, required: ['directory'], properties: { directory } },
    },
];
/** A stdio MCP connection belongs to Codex. Only a response to the outstanding
 * server request can authorize the batch. No answers are saved or reused. */
export async function serve() {
    const send = (data) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...data }) + '\n');
    const reply = (id, result) => send({ id, result });
    const error = (id, code, message) => send({ id, error: { code, message } });
    let forms = false;
    let active;
    let cancelled = false;
    let pending;
    const ask = async (message, decision) => {
        if (!forms || cancelled)
            throw Error('当前会话不能接收确认，尚未执行。请在支持交互的 Codex 会话中重试。');
        const properties = decision ? {
            choice: { type: 'string', title: '你的决定', enum: ['推进阶段', '回退阶段', '记录裁决', '撤回裁决'] },
            note: { type: 'string', title: '理由或裁决原话', description: '推进可留空。撤回裁决请先写编号，例如 r-003，再写理由。' },
        } : { confirm: { type: 'boolean', title: '确认执行' } };
        const answer = await new Promise(finish => {
            const id = 'ros-' + randomUUID();
            pending = { id, finish };
            send({ id, method: 'elicitation/create', params: {
                    mode: 'form', message, requestedSchema: { type: 'object', properties, required: [decision ? 'choice' : 'confirm'] },
                } });
        });
        if (cancelled || answer?.action !== 'accept')
            return '';
        const content = answer.content;
        if (!decision)
            return content?.confirm === true ? 'OK' : '';
        const note = typeof content?.note === 'string' ? content.note.trim() : '';
        if (content?.choice === '推进阶段')
            return '/ros-pass';
        if (!note || /[\r\n]/.test(note))
            throw Error('请用一行写下理由或裁决原话。未修改项目。');
        if (content?.choice === '回退阶段')
            return '/ros-back ' + note;
        const drop = /^r-\d{1,6}\s+.+$/i;
        if (content?.choice === '撤回裁决' && drop.test(note))
            return '/ros-rule drop ' + note;
        if (content?.choice === '记录裁决' && !/^drop\s+/i.test(note))
            return '/ros-rule ' + note;
        throw Error('请核对操作和裁决编号。未修改项目。');
    };
    async function invoke(id, params) {
        const out = [];
        try {
            const tool = tools.find(t => t.name === params.name);
            const args = params.arguments;
            if (!tool || !args || typeof args.directory !== 'string' || !isAbsolute(args.directory) ||
                Object.keys(args).some(key => !Object.hasOwn(tool.inputSchema.properties, key)))
                throw Error('请使用项目绝对目录。阶段与裁决只能由本人在会话里输入。');
            const decision = tool.name === 'research_decide';
            const input = decision ? '' : JSON.stringify({ command: args.command, calls: args.calls });
            await runHost(args.directory, decision ? 'human' : 'submit', input, ask, text => out.push(text));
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
            pending.finish(packet.error ? undefined : packet.result);
            pending = undefined;
            continue;
        }
        if (method === 'notifications/cancelled' && active !== undefined && active === params?.requestId) {
            cancelled = true;
            pending?.finish(undefined);
            pending = undefined;
        }
        if (id === undefined || !method)
            continue;
        if (method === 'initialize') {
            const cap = params?.capabilities?.elicitation;
            forms = !!cap && (!!cap.form || Object.keys(cap).length === 0);
            reply(id, { protocolVersion: params?.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: 'research_os', version: '0.4.0' } });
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
            if (active !== undefined) {
                error(id, -32600, '请先处理正在进行的研究操作。');
                continue;
            }
            active = id;
            cancelled = false;
            void invoke(id, params ?? {});
        }
        else
            error(id, -32601, '未知方法');
    }
    cancelled = true;
    pending?.finish(undefined);
}
