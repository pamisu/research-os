import { lstat, readFile, stat } from 'node:fs/promises';
import { basename, extname, isAbsolute, relative, resolve } from 'node:path';
import { defineTool } from './kernel/tool-def.js';
import { hasRegistry, workspaceMode } from './kernel/workspace-mode.js';
import { ProjectConflictError, REGISTRY_PATH, listProjects, normalizeProjectRoot, readRegistry, } from './registry.js';
import { PathError, readProjectFile, resolveAssetPath, structureReport } from './adoption.js';
import { collectState } from './state.js';
import { cachedState } from './kernel/state-cache.js';
import { searchArxiv, bibtexOf } from './kernel/arxiv.js';
import { searchPublications } from './kernel/publications.js';
import { consumeRewrite, readRewrite } from './kernel/rebuild.js';
import { decodeBase64, isFigurePath, readFigureSource, writeFigure } from './kernel/figure.js';
import { compileLatex } from './kernel/latex.js';
import { RunError, executeRun } from './kernel/run-exec.js';
import { STAGES, checkStage, isStage, readStage } from './kernel/stage.js';
import { assertCanWriteWith, crossesStage, isReadOnlySkill, ownerStage } from './kernel/capability.js';
import { ArtifactError, normalizeArtifactPath, writeArtifact } from './kernel/write.js';
import { readPaperSources, targetNameOf } from './kernel/paper-source.js';
import { buildContext, readSelection, writeSelection } from './kernel/context.js';
import { appendEvent, readEvents } from './kernel/ledger.js';
import { SkillError, loadCatalog, registerSkillProvider, resolveSkillStart, skillSummary } from './skills/registry.js';
import { cardForPath, cardsForStage, loadCards, renderCards, sectionTable, shareGuide } from './kernel/cards.js';
import { loadVenue } from './kernel/venue.js';
import { rejectedTermHits, quotedTerms, readCoined, readProjectGlossary, unlicensedTerms } from './kernel/lexicon.js';
import { VOICE_RECEIPT, isProsePath } from './kernel/style.js';
import { readPlanState } from './kernel/records.js';
import { RetireError, retireRoute } from './kernel/retire.js';
import { resumeContext } from './kernel/resume.js';
import { COMMAND_NAMES, registerCommands } from './commands/index.js';
import { inspect } from './policy/gate.js';
import { arm, claim, current as currentSkill, currentAuthority, currentPermit, releaseTurn } from './policy/active.js';
import { batchItems, requirements } from './commands/requirements.js';
import { classifyAgainst } from './kernel/surface.js';
/**
 * Check the source a maintenance write claims to carry over.
 *
 * Maintenance may write a later stage's artifact, but the content has to come
 * from something already on disk. The kernel cannot read the prose and decide
 * whether it is a copy or an invention, so it checks the one thing it can: the
 * named source exists and sits inside the project. A model that wants to invent
 * has to name a file it did not read, and the gate keeps the receipt.
 */
async function rebuiltFromProblem(root, from) {
    const absolute = resolve(root, from);
    const inside = relative(root, absolute);
    if (inside === '' || inside.startsWith('..') || isAbsolute(inside)) {
        return `rebuilt_from 必须指向项目目录内的文件：${from}`;
    }
    const info = await stat(absolute).catch(() => null);
    if (info === null || !info.isFile())
        return `rebuilt_from 指向的文件不存在：${from}`;
    return undefined;
}
export const name = 'research-os';
/**
 * `tools` and `workspaceRegistry` are required (the workspace is how a project
 * root is resolved). The browser routes are mounted when a `webServer` exists,
 * the skill registration happens when a `skills` registry exists, and the
 * system-prompt hint when `systemPrompt` exists — a composition without a web
 * server still gets the tools and the skills.
 */
export const inject = ['tools', 'workspaceRegistry'];
export { STAGE_LABELS, STAGES } from './kernel/stage.js';
class RequestError extends Error {
    status;
    /**
     * Why the request failed, when the caller can say something more useful than
     * the message alone: `ambiguous-project` is "there are several, pick one", not
     * "there are none", and the two need different instructions.
     */
    code;
    constructor(status, message, code) {
        super(message);
        this.status = status;
        this.code = code;
    }
}
function workspaceRegistryOf(ctx, settings) {
    // Injected services are exposed as context properties; `ctx.get` is the
    // reflect lookup and works for compositions that provide the registry that way.
    const direct = ctx.workspaceRegistry;
    if (direct !== undefined)
        return direct;
    const registry = ctx.get('workspaceRegistry');
    if (registry !== undefined)
        return registry;
    // Headless / single-folder composition: the process directory is the workspace.
    const path = settings.workspaceDir === undefined ? process.cwd() : resolve(settings.workspaceDir);
    const local = { id: 'local', path, title: basename(path), sessionIds: [] };
    return { list: () => [local], get: (id) => (id === 'local' || id === path ? local : undefined) };
}
function settingsOf(config) {
    const value = config;
    return typeof value?.workspaceDir === 'string' && value.workspaceDir.length > 0
        ? { workspaceDir: value.workspaceDir }
        : {};
}
function workspaceFromRecord(record) {
    return { id: String(record.id), path: record.path, title: record.title };
}
/** Resolve an explicit workspace id, or a single workspace when unambiguous. */
async function resolveWorkspace(ctx, settings, workspaceId) {
    const registry = workspaceRegistryOf(ctx, settings);
    const id = workspaceId?.trim() ?? '';
    if (id !== '') {
        const found = registry.list().find((item) => String(item.id) === id || item.path === id);
        if (found === undefined)
            throw new RequestError(404, `unknown workspace: ${id}`);
        return workspaceFromRecord(found);
    }
    const list = registry.list();
    if (list.length === 1)
        return workspaceFromRecord(list[0]);
    if (list.length > 1) {
        throw new RequestError(400, `workspace is required; available: ${list.map((item) => `${String(item.id)} (${item.title})`).join(', ')}`);
    }
    if (settings.workspaceDir !== undefined) {
        return { id: 'configured', path: resolve(settings.workspaceDir), title: basename(resolve(settings.workspaceDir)) };
    }
    throw new RequestError(503, 'no DSH workspace is registered');
}
async function readJsonBody(req) {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
        const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        size += buffer.length;
        if (size > 64 * 1024)
            throw new RequestError(413, 'request body too large');
        chunks.push(buffer);
    }
    if (size === 0)
        return {};
    const value = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
        throw new RequestError(400, 'body must be a JSON object');
    }
    return value;
}
function sendJson(res, status, value) {
    res.statusCode = status;
    res.setHeader('content-type', 'application/json; charset=utf-8');
    res.setHeader('cache-control', 'no-store');
    res.end(JSON.stringify(value));
}
function sendBuffer(res, status, type, value, attachment) {
    res.statusCode = status;
    res.setHeader('content-type', type);
    res.setHeader('content-length', String(value.length));
    res.setHeader('cache-control', 'no-store');
    res.setHeader('x-content-type-options', 'nosniff');
    if (attachment !== undefined)
        res.setHeader('content-disposition', `attachment; filename="${attachment.replace(/"/g, '')}"`);
    res.end(value);
}
function textResult(text) {
    return { text };
}
const TEXT_OUTPUT_SCHEMA = {
    type: 'object',
    additionalProperties: false,
    properties: { text: { type: 'string', required: true } },
};
/** One plain-text tool output declaration shared by every Research OS tool. */
function textOutput() {
    return {
        schema: TEXT_OUTPUT_SCHEMA,
        render: (_args, value) => [
            { type: 'text', text: String(value.text) },
        ],
    };
}
function entryOf(entries, id) {
    const entry = entries.find((item) => item.id === id);
    if (entry === undefined)
        throw new RequestError(404, `unknown project: ${id}`);
    return entry;
}
const TEXT_EXTENSIONS = new Set(['.md', '.markdown', '.yaml', '.yml', '.tex', '.txt', '.json', '.csv', '.tsv', '.bib', '.log', '.jsonl', '.py']);
const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg']);
const MAX_PREVIEW_BYTES = 256 * 1024;
const MAX_ASSET_BYTES = 32 * 1024 * 1024;
const MIME = {
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.json': 'application/json; charset=utf-8',
    '.csv': 'text/csv; charset=utf-8',
    '.tsv': 'text/tab-separated-values; charset=utf-8',
    '.md': 'text/markdown; charset=utf-8',
    '.txt': 'text/plain; charset=utf-8',
    '.pdf': 'application/pdf',
};
/** The DSH session id running this tool call, when an agent is present. */
function currentSessionId(ctx) {
    try {
        const agents = ctx.get('agents');
        const agent = agents?.currentInitiator?.();
        return typeof agent?.id === 'string' ? agent.id : undefined;
    }
    catch {
        return undefined;
    }
}
/**
 * This session's workspace, decided synchronously.
 *
 * Prompt assembly and the gate both need it before awaiting anything, and both
 * only need the path: the mode is one `existsSync` away.
 */
function workspacePathOf(ctx, settings, session = currentSessionId(ctx)) {
    const registry = workspaceRegistryOf(ctx, settings);
    const owner = session === undefined
        ? undefined
        : registry.list().find((item) => item.sessionIds.map(String).includes(session));
    return owner?.path
        ?? (settings.workspaceDir === undefined
            ? (registry.list().length === 1 ? registry.list()[0]?.path : undefined)
            : resolve(settings.workspaceDir));
}
/** Pick the workspace this call belongs to: explicit → session → configured → unique. */
async function resolveActiveWorkspace(ctx, settings, workspaceId, sessionOverride) {
    if (workspaceId !== undefined && workspaceId.trim() !== '')
        return resolveWorkspace(ctx, settings, workspaceId);
    const registry = workspaceRegistryOf(ctx, settings);
    const session = sessionOverride ?? currentSessionId(ctx);
    // Delegated (subagent) sessions carry a cwd and a parentSession but are never
    // attached to a Workspace record, so walking the parent chain is what lets a
    // child inherit the workspace its parent belongs to instead of failing with
    // "workspace is required".
    const sessions = ctx.get?.('sessions');
    let cursor = session;
    const visited = new Set();
    for (let depth = 0; cursor !== undefined && depth < 16 && !visited.has(cursor); depth += 1) {
        // Bound to a const: a closure over the loop variable loses the narrowing, and
        // the id is what this iteration is about.
        const current = cursor;
        visited.add(current);
        const owner = registry.list().find((item) => item.sessionIds.map(String).includes(current));
        if (owner !== undefined)
            return workspaceFromRecord(owner);
        try {
            cursor = sessions?.get(cursor)?.header?.parentSession;
        }
        catch {
            cursor = undefined;
        }
    }
    if (settings.workspaceDir !== undefined) {
        return { id: 'configured', path: resolve(settings.workspaceDir), title: basename(resolve(settings.workspaceDir)) };
    }
    return resolveWorkspace(ctx, settings);
}
/**
 * Every registered project root in one workspace, absolute. A broken root (a
 * directory that vanished, a symlink out of the workspace) is left out instead
 * of thrown: one unreadable project must not disable the gate for the rest.
 */
export async function projectRootsOf(workspacePath) {
    const read = await readRegistry(workspacePath);
    const roots = [];
    for (const entry of read.entries) {
        try {
            roots.push({ id: entry.id, root: (await normalizeProjectRoot(workspacePath, entry.root)).absolute });
        }
        catch {
            // not a usable write target
        }
    }
    return roots;
}
/**
 * What a read tool says in a workspace that never registered a project.
 *
 * These tools are visible in every session of the profile, so a model doing
 * unrelated work can reach for `research_context` and get "该工作区还没有登记科研
 * 项目" as an error — a wasted turn that reads like a broken project. The honest
 * answer is a normal result: this folder is not a research project, ignore the
 * framework, and here is the one command that would change that.
 */
const NOT_JOINED_TOOL_TEXT = [
    '这个工作区不是 Research OS 项目（没有 .research-os/registry.yaml），框架在这里不生效，什么也没改。',
    '请按这个项目自己的文档继续；不要调用 /ros-* 或 research_* 工具。',
    '要把它变成科研项目，请本人在会话里用 /ros-new 或 /ros-adopt',
].join('\n');
/**
 * Whether this call landed in a workspace that never joined, decided before the
 * registry lookup that would otherwise throw 404.
 */
async function landedOutside(ctx, settings, workspaceId) {
    try {
        const workspace = await resolveActiveWorkspace(ctx, settings, typeof workspaceId === 'string' ? workspaceId : undefined);
        return !hasRegistry(workspace.path);
    }
    catch {
        return false;
    }
}
/**
 * A permit names a skill *and* the project it was opened for. Switching projects
 * mid-turn must not carry the write permission across: the refusal says what to
 * type, because re-running the stage skill is the whole fix.
 */
function permitProjectMismatch(armedProject, entryId, skill) {
    if (armedProject === undefined || armedProject === entryId)
        return undefined;
    return `Error: 本回合的 ${skill} 是在 ${armedProject} 上启动的，当前要写的是 ${entryId}。切项目后请重新敲 /${skill} <你的要求> 再写——一次许可只对一个项目有效。`;
}
/** Resolve one workspace/project pair for a tool call. */
async function resolveToolContext(ctx, settings, workspaceId, projectId, sessionOverride) {
    const workspace = await resolveActiveWorkspace(ctx, settings, workspaceId, sessionOverride);
    const read = await readRegistry(workspace.path);
    if (projectId !== undefined && projectId.trim() !== '') {
        return { workspace, entry: entryOf(read.entries, projectId.trim()), read };
    }
    const active = read.entries.filter((entry) => entry.archived !== true);
    const selection = await readSelection(workspace.path);
    const selected = selection === null ? undefined : active.find((entry) => entry.id === selection.project);
    if (selected !== undefined)
        return { workspace, entry: selected, read };
    if (active.length === 1)
        return { workspace, entry: active[0], read };
    if (active.length === 0)
        throw new RequestError(404, '该工作区还没有登记科研项目', 'no-project');
    throw new RequestError(400, `这个工作区有多个项目：${active.map((entry) => entry.id).join('、')}。先在侧栏「项目」下拉里选一个（会记住），或让 AI 的调用带上 project；这次没有替你猜。`, 'ambiguous-project');
}
/** Map kernel/domain errors to HTTP status codes. */
function statusOf(error) {
    if (error instanceof RequestError)
        return error.status;
    if (error instanceof ArtifactError || error instanceof SkillError)
        return error.status;
    if (error instanceof ProjectConflictError)
        return 409;
    if (error instanceof PathError)
        return error.status;
    return 500;
}
function messageOf(error) {
    return error instanceof Error ? error.message : String(error);
}
/** Build the project's root path from a resolved entry. */
async function rootOf(workspace, entry) {
    return (await normalizeProjectRoot(workspace.path, entry.root)).absolute;
}
/** Static system-prompt hint; the project-specific facts come from the tools. */
export const RESEARCH_OS_HINT = [
    '[Research OS] This workspace may contain registered research projects (`.research-os/registry.yaml`). If it contains none, ignore this section: the gate is inert there and no /ros-* command is needed.',
    '- The gate only covers paths inside a registered project root (plus `.research-os/`), and only in a workspace that has one. Everything else is an ordinary workspace.',
    '- Inside a project, the write channel opens only when the human types a `/ros-*` command. Without one, contract files are read-only: a direct write/edit/shell there is refused, so read and report instead of retrying.',
    '- Inside an armed turn, call `research_context` for stage/gate/plan/rulings, and write contract files with `research_write_artifact` passing `skill` = the armed skill.',
    '- `other/` and paths outside project roots are unrestricted: put scripts and data there freely.',
    '- 人类本人用 /ros-pass 推进、/ros-back 回退。/ros-rule 只读。只有人能用 /ros-add-rule、/ros-edit-rule、/ros-drop-rule 变更要求。禁止从闲聊、建议、临时选择和旧回退理由推断新要求。',
    '- `plan.md` is the only plan and describes only the current one: no history, no alternatives, no archive section. It can be revised in any stage: the channel bumps `version`, claims re-declare, evidence keeps its version. A dead route leaves one lesson in `lessons/lessons.yaml` (route / why / cite / revive_if / salvaged) and its files are deleted by `research_retire`, after the useful fragments have been written into an ordinary note. Numbers the route produced stay in `evidence/frozen.yaml` tagged `retired_by`: quotable in prose, never support. Never keep debris with an `archived` label: a project that keeps every route it tried stops having a plan.',
    '- Creating a project is human-only too: point the human at `/ros-new`. When they ask "what next", the answer is `/ros-next`.',
    '- `research_pass` and `research_back` always refuse; they exist only to return that pointer.',
    // Delivered as files too, but a rule the model never reads is not a rule. Four
    // lines, because every line here is paid for on every turn.
    '- 接受原实验判决，主动提出能检验新解释的方法改进。涉及去留时，请比较不同选择，说明推荐理由、代价及改变判断所需的证据，留给研究者选择。',
    // Share the writing guidance between ordinary replies and write receipts.
    `- ${VOICE_RECEIPT}`,
    // Three things that hold outside the write channel as well. A rule that only
    // applies while a permit is open does not cover the reply the human reads.
    '- 回复也按上面的文风写。查新与选基线先用 research_arxiv(source="published") 和会议或期刊原页，另查预印本。核读全文，按实际结果判断重合。缺关键全文就给出标题、链接和要查的具体问题，请研究者提供。',
    '- 不编造引用和数字：引用要么有检索记录、要么有原文可查；数字要么在 evidence/frozen.yaml 里，要么写明是估计。',
    '- 借鉴其他领域的方法时，解释它为什么可能适用，哪些条件在这里会变化。',
    // The router skill used to carry these; it was one skill too many, so the two
    // rules that were not already here live in the prompt now.
    '- Read the human in three layers: goals/constraints are binding; domain judgements may be questioned with evidence; method guesses are replaceable and must not be executed as a spec.',
    '- Fix audit errors (contract contradictions) before producing anything new; a project that contradicts itself does not need more files.',
    '- Scheduling is the human\'s: never plan by stage duration or by "N days left, so skip X". A duration is admissible only when extrapolated from a recorded run (run.yaml `cost.wall_seconds`, or a measured number the human gave you) and you cite it; otherwise state resources (calls, data, compute, approvals) and let the human plan.',
    // Session memory is the one seam a new conversation cannot reconstruct from
    // the prompt: it is in the project, and the first skill start brings it.
    '- 新会话静默接手。首次处理研究任务时核对 research_context 中的交接、方案和本人要求，按需查最新证据。直接回答任务，不复述背景。只在影响任务时说明冲突。用 /ros 主动查看进展，/ros-save 保存交接。',
    `- Commands: ${COMMAND_NAMES.map((name) => `/${name}`).join(' ')}.`,
].join('\n');
export function apply(rootCtx, config) {
    const ctx = rootCtx;
    /** Set when the skills provider registers; every command invalidates its catalogue. */
    let skillInvalidate;
    const settings = settingsOf(config);
    const registry = workspaceRegistryOf(ctx, settings);
    const catalog = loadCatalog();
    /** Resolve the workspace + single project a session acts on. */
    const resolveTarget = async (agentId) => {
        const context = await resolveToolContext(ctx, settings, undefined, undefined, agentId);
        return {
            workspace: context.workspace,
            entry: context.entry,
            root: await rootOf(context.workspace, context.entry),
        };
    };
    // `/ros-project` runs before a project exists, so it may not go through
    // resolveTarget (which refuses an empty or ambiguous registry).
    const resolveWorkspaceForCommand = async (agentId) => resolveActiveWorkspace(ctx, settings, undefined, agentId);
    const pendingRules = new Map();
    const commandHost = { resolveTarget, resolveWorkspace: resolveWorkspaceForCommand,
        prepareRules({ agent }, target) {
            arm(agent.id, 'ros-add-rule', target.entry.id);
            pendingRules.set(agent.id, { target, agent, permit: currentPermit(agent.id) });
        },
    };
    /** The gate's view of the session: workspace plus every project root in it. */
    const gateScope = async (agentId) => {
        const workspace = await resolveActiveWorkspace(ctx, settings, undefined, agentId);
        return { workspacePath: workspace.path, roots: await projectRootsOf(workspace.path) };
    };
    const skillsHost = ctx;
    // A provider, not nine global entries: DSH asks it with the caller's cwd and
    // caches per cwd, so a workspace that never registered a project sees no
    // `ros-*` skill at all. `/ros-project new` invalidates the cache below.
    skillsHost.inject(['skills'], (scoped) => {
        const result = registerSkillProvider(scoped.skills, catalog);
        skillInvalidate = result.invalidate;
        if (result.errors.length > 0) {
            console.warn(`[research-os] skill catalog issues: ${result.errors.map((item) => `${item.skill}: ${item.reason}`).join('; ')}`);
        }
    });
    if (catalog.errors.length > 0) {
        console.warn(`[research-os] skill catalog issues: ${catalog.errors.map((item) => `${item.skill}: ${item.reason}`).join('; ')}`);
    }
    // ── change notifications ──────────────────────────────────────────────────
    // Every state change the browser cares about happens inside this process: a
    // command runs, or the human switches workspace. The first is ours to announce,
    // so the page subscribes instead of asking. No payload beyond a sequence number:
    // the client re-reads the two routes it already knows.
    const watchers = new Set();
    let changeSeq = 0;
    const notifyChange = () => {
        changeSeq += 1;
        const frame = `data: ${JSON.stringify({ seq: changeSeq })}\n\n`;
        for (const watcher of watchers) {
            try {
                watcher.write(frame);
            }
            catch {
                // a closed socket: `close` will drop it
            }
        }
    };
    const commandsHost = ctx;
    let questions;
    commandsHost.inject(['userQuestions'], scoped => {
        const service = scoped.userQuestions;
        if (!service)
            return;
        questions = service;
        const lifecycle = scoped;
        lifecycle.effect(() => () => { if (questions === service)
            questions = undefined; }, 'research-os: questions');
    });
    commandsHost.inject(['commands'], (scoped) => {
        const raw = scoped.commands;
        const announcing = {
            register(definition) {
                const handler = definition.handler;
                return raw.register({
                    ...definition,
                    handler: async (invocation) => {
                        try {
                            const service = questions;
                            if (!service)
                                return await handler(invocation);
                            return await handler({ ...invocation, ask: async (question, choices) => {
                                    const id = 'research-decision';
                                    const result = await service.ask({
                                        agent: invocation.agent, signal: invocation.signal,
                                        questions: [{ id, question, options: choices?.map(label => ({ label })) }],
                                    });
                                    const answer = result.answers.find(item => item.id === id);
                                    if (!answer)
                                        return '';
                                    return choices ? (answer.selected.length === 1 ? answer.selected[0] : '') : answer.custom ?? '';
                                } });
                        }
                        finally {
                            notifyChange();
                            // A command may have turned this workspace into a research one (or
                            // paused it): the skill catalogue is cached per cwd.
                            skillInvalidate?.();
                        }
                    },
                });
            },
        };
        const disposers = registerCommands(announcing, commandHost);
        ctx.effect(() => () => {
            for (const dispose of disposers.splice(0)) {
                try {
                    dispose();
                }
                catch { /* already gone */ }
            }
        }, 'research-os: commands');
    });
    ctx.inject(['systemPrompt'], (promptCtx) => {
        const prompt = promptCtx;
        prompt.systemPrompt.context?.({
            name: 'research-os-progress', order: 890, interpolate: false,
            text: ({ session }) => {
                if (!session?.id)
                    return '';
                try {
                    const path = workspacePathOf(ctx, settings, String(session.id));
                    return path && workspaceMode(path) === 'enforced' ? resumeContext(path, 'workspace') : '';
                }
                catch {
                    return '';
                }
            },
        });
        prompt.systemPrompt.section({
            name: 'research-os',
            order: 890,
            text: () => {
                try {
                    const path = workspacePathOf(ctx, settings);
                    // Paused and never-joined both contribute nothing. What the folders are
                    // is written down in the project's own README, which survives the pause
                    // and costs nothing per turn.
                    return path !== undefined && workspaceMode(path) === 'enforced' ? RESEARCH_OS_HINT : '';
                }
                catch {
                    return '';
                }
            },
        });
    });
    // ── the write gate ────────────────────────────────────────────────────────
    // `tools/pre-execute` is the registry's allow/ask/deny seam: a `deny` here is
    // monotonic, and the registry renders it as an error result. Contract files
    // are conclusions, so a raw tool call may not write them.
    ctx.on('tools/pre-execute', (exec, next) => {
        const name = exec.name;
        if (!['write', 'edit'].includes(name) && !/^(bash|pwsh|shell|terminal|exec|run_command)/.test(name))
            return next();
        // Fast path, and the switch most calls take: one `existsSync` decides whether
        // this workspace enforces anything. An unjoined or paused workspace never
        // reaches the registry read, the shell parse or the ledger.
        const workspacePath = workspacePathOf(ctx, settings);
        if (workspacePath !== undefined && workspaceMode(workspacePath) !== 'enforced')
            return next();
        return gateScope(exec.agent?.id).then(async (scope) => {
            // No registered root (an archived or broken project list) has no contract
            // surface either: nothing in it is a conclusion this framework owns.
            if (scope.roots.length === 0)
                return next();
            const verdict = inspect({ name, args: exec.arguments, scope });
            if (verdict.kind !== 'deny')
                return next();
            // A refusal is a fact about the project, so it has to leave a trace: the
            // workbench advertises "拦截了一次越界写入" and that row was otherwise
            // only reachable through the stage-capability check.
            await logDeniedWrite(scope, name, verdict, exec.agent?.id);
            return { kind: 'deny', reason: verdict.reason, info: { name: 'ResearchOsWriteGate', code: verdict.code } };
        });
    });
    /**
     * Append one `guard.deny` to the ledger of the project that owns the target.
     * Best effort: a logging failure must not turn a denial into an allow, and a
     * target outside every project (workspace metadata) has no ledger to write.
     */
    const logDeniedWrite = async (scope, tool, verdict, agentId) => {
        const target = verdict.target;
        if (target === undefined)
            return;
        const hit = classifyAgainst(scope.roots, target);
        if (hit.kind !== 'controlled')
            return;
        const skill = agentId === undefined ? undefined : currentSkill(agentId);
        await appendEvent(hit.root, {
            type: 'guard.deny',
            actor: 'ai',
            project: hit.project,
            ...(skill === undefined ? {} : { skill }),
            data: { tool, code: verdict.code, path: hit.rel, reason: verdict.reason },
        }).catch(() => undefined);
    };
    // ── permit lifetime ───────────────────────────────────────────────────────
    // The followup a command queues is claimed into exactly one turn; that turn's
    // stop closes the permit. Binding to the claimed turn (not counting turns)
    // keeps a command typed during a running turn working, while the next plain
    // human message still starts unarmed.
    ctx.on('agent/inbox/claimed', ({ agent, turn }) => {
        if (typeof agent?.id === 'string') {
            const pending = pendingRules.get(agent.id);
            const before = currentPermit(agent.id);
            claim(agent.id, turn);
            if (pending && pending.permit === before)
                pending.permit = currentPermit(agent.id);
        }
    });
    ctx.on('agent/turn-stopping', ({ agent, turn }) => {
        if (typeof agent?.id === 'string') {
            releaseTurn(agent.id, turn);
            if (!currentPermit(agent.id))
                pendingRules.delete(agent.id);
        }
    });
    // ── browser routes (only when a web server is composed) ───────────────────
    ctx.inject(['webServer'], (webCtx) => {
        // Effect-scoped registration: a plugin reload (HMR) must remove the previous
        // routes, otherwise the next registration hits a duplicate path and the whole
        // route table is left half-mounted. One failing path must not abort the rest.
        const routeDisposers = [];
        ctx.effect(() => () => {
            for (const dispose of routeDisposers.splice(0)) {
                try {
                    dispose();
                }
                catch { /* already gone */ }
            }
        }, 'research-os: routes');
        const registerRoute = (route) => {
            try {
                routeDisposers.push(webCtx.webServer.register(route));
            }
            catch (error) {
                console.warn(`[research-os] route ${route.path} not mounted: ${error instanceof Error ? error.message : String(error)}`);
            }
        };
        /**
         * Server-sent events: one line per change, no payload.
         *
         * A browser tab cannot see a slash command typed into the composer — the shell
         * owns that input — so without this the light could only be kept honest by
         * asking on a timer. This replaces the timer for everything the host knows
         * about: a command ran, a mode changed.
         */
        registerRoute({
            kind: 'exact',
            path: '/research-os/watch',
            handler: (req, res) => {
                res.writeHead(200, {
                    'content-type': 'text/event-stream; charset=utf-8',
                    'cache-control': 'no-store',
                    connection: 'keep-alive',
                    'x-accel-buffering': 'no',
                });
                // `retry` is the reconnect delay the browser uses after a drop.
                res.write('retry: 3000\n\n: connected\n\n');
                res.write(`data: ${JSON.stringify({ seq: changeSeq })}\n\n`);
                watchers.add(res);
                const drop = () => { watchers.delete(res); };
                req.on('close', drop);
                req.on('error', drop);
            },
        });
        registerRoute({
            kind: 'exact',
            path: '/research-os/workspaces',
            handler: async (req, res) => {
                try {
                    const url = new URL(req.url ?? '/', 'http://localhost');
                    const session = url.searchParams.get('session') ?? '';
                    const workspaces = registry.list().map((item) => ({
                        id: String(item.id),
                        path: item.path,
                        title: item.title,
                        sessionIds: item.sessionIds.map(String),
                    }));
                    const current = session === ''
                        ? null
                        : workspaces.find((item) => item.sessionIds.includes(session))?.id ?? null;
                    // The light follows the *session's* workspace, not whatever the panel has
                    // selected: after switching workspaces the panel's dropdown is stale until
                    // it is re-read, and a stale light is worse than no light. The session comes
                    // from the query string because an HTTP request carries no agent context.
                    let mode = 'unjoined';
                    try {
                        const active = await resolveActiveWorkspace(ctx, settings, undefined, session === '' ? undefined : session);
                        mode = workspaceMode(active.path);
                    }
                    catch {
                        mode = 'unjoined';
                    }
                    sendJson(res, 200, {
                        workspaces: workspaces.map(({ id, path, title }) => ({ id, path, title })),
                        current,
                        mode,
                    });
                }
                catch (error) {
                    sendJson(res, 500, { error: messageOf(error) });
                }
            },
        });
        registerRoute({
            kind: 'exact',
            path: '/research-os/projects',
            handler: async (req, res) => {
                try {
                    const url = new URL(req.url ?? '/', 'http://localhost');
                    if (req.method === 'GET') {
                        const workspace = await resolveWorkspace(ctx, settings, url.searchParams.get('workspace') ?? undefined);
                        const read = await readRegistry(workspace.path);
                        const projects = await listProjects(workspace.path, read);
                        const selection = await readSelection(workspace.path);
                        sendJson(res, 200, {
                            workspace: { id: workspace.id, path: workspace.path, title: workspace.title },
                            mode: workspaceMode(workspace.path),
                            projects,
                            selected: selection?.project ?? null,
                            registry: {
                                source: read.source,
                                path: read.source === 'legacy' ? 'research/projects.yaml' : REGISTRY_PATH,
                                warnings: read.warnings,
                            },
                        });
                        return;
                    }
                    res.setHeader('allow', 'GET');
                    sendJson(res, 405, { error: '此接口只读：项目的建立与接管只能在文件系统与注册表里做，界面不再提供写入。' });
                }
                catch (error) {
                    sendJson(res, statusOf(error), { error: messageOf(error) });
                }
            },
        });
        registerRoute({
            kind: 'exact',
            path: '/research-os/state',
            handler: async (req, res) => {
                try {
                    const url = new URL(req.url ?? '/', 'http://localhost');
                    const workspace = await resolveWorkspace(ctx, settings, url.searchParams.get('workspace') ?? undefined);
                    const read = await readRegistry(workspace.path);
                    const projectId = url.searchParams.get('project') ?? '';
                    const entry = entryOf(read.entries, projectId);
                    // Browser reads go through the cache; tools read `collectState`
                    // directly, so a model never sees a stale projection. `fresh=1` is the
                    // refresh button: it bypasses the cache instead of waiting out the TTL.
                    const fresh = url.searchParams.get('fresh') === '1';
                    sendJson(res, 200, fresh
                        ? await collectState(workspace.path, entry)
                        : await cachedState(workspace.path, entry, () => collectState(workspace.path, entry)));
                }
                catch (error) {
                    sendJson(res, statusOf(error), { error: messageOf(error) });
                }
            },
        });
        // `/research-os/decisions` is gone with the decision cards: the human's words
        // now live in `rulings/` and `lessons/`, and a card-shaped read route is
        // exactly the interface the redesign removed.
        registerRoute({
            kind: 'exact',
            path: '/research-os/events',
            handler: async (req, res) => {
                try {
                    const url = new URL(req.url ?? '/', 'http://localhost');
                    const workspace = await resolveWorkspace(ctx, settings, url.searchParams.get('workspace') ?? undefined);
                    const read = await readRegistry(workspace.path);
                    const entry = entryOf(read.entries, url.searchParams.get('project') ?? '');
                    const limit = Number.parseInt(url.searchParams.get('limit') ?? '60', 10);
                    sendJson(res, 200, await readEvents(await rootOf(workspace, entry), Number.isFinite(limit) ? limit : 60));
                }
                catch (error) {
                    sendJson(res, statusOf(error), { error: messageOf(error) });
                }
            },
        });
        registerRoute({
            kind: 'exact',
            path: '/research-os/skills',
            handler: (_req, res) => {
                sendJson(res, 200, {
                    human: catalog.human.map(skillSummary),
                    sub: [...catalog.skills.values()].filter((skill) => skill.kind === 'sub').map((skill) => ({
                        name: skill.name,
                        stage: skill.stage,
                        parent: [...catalog.skills.values()].filter((parent) => parent.delegates.includes(skill.name)).map((parent) => parent.name),
                        description: skill.description,
                    })),
                    errors: catalog.errors,
                });
            },
        });
        // ── the one browser write: which project the human is looking at ──────────
        // Not a conclusion and not framework metadata: it records view state the
        // kernel needs to resolve "this session's project". Card order and notes stay
        // in the browser (`client/viewState.ts`); every other route below is a read.
        registerRoute({
            kind: 'exact',
            path: '/research-os/select',
            handler: async (req, res) => {
                try {
                    if (req.method !== 'POST')
                        throw new RequestError(405, 'method not allowed');
                    const body = await readJsonBody(req);
                    const workspace = await resolveWorkspace(ctx, settings, typeof body.workspace === 'string' ? body.workspace : undefined);
                    const read = await readRegistry(workspace.path);
                    const entry = entryOf(read.entries, typeof body.project === 'string' ? body.project : '');
                    sendJson(res, 200, await writeSelection(workspace.path, entry.id));
                }
                catch (error) {
                    sendJson(res, statusOf(error), { error: messageOf(error) });
                }
            },
        });
        // ── file preview, image, raw download ─────────────────────────────────────
        registerRoute({
            kind: 'exact',
            path: '/research-os/file',
            handler: async (req, res) => {
                try {
                    const url = new URL(req.url ?? '/', 'http://localhost');
                    const workspace = await resolveWorkspace(ctx, settings, url.searchParams.get('workspace') ?? undefined);
                    const read = await readRegistry(workspace.path);
                    const entry = entryOf(read.entries, url.searchParams.get('project') ?? '');
                    const relative = url.searchParams.get('path') ?? '';
                    if (relative === '' || relative.includes('\0'))
                        throw new RequestError(400, 'invalid path');
                    const resolved = await readProjectFile(workspace.path, entry, relative);
                    const info = await stat(resolved.absolute).catch(() => null);
                    if (info === null || !info.isFile())
                        throw new RequestError(404, 'not found');
                    const extension = extname(resolved.absolute).toLowerCase();
                    if (!TEXT_EXTENSIONS.has(extension)) {
                        sendJson(res, 200, { path: resolved.relative, binary: true, bytes: info.size });
                        return;
                    }
                    const buffer = await readFile(resolved.absolute);
                    sendJson(res, 200, {
                        path: resolved.relative,
                        binary: false,
                        text: buffer.subarray(0, MAX_PREVIEW_BYTES).toString('utf8'),
                        truncated: buffer.length > MAX_PREVIEW_BYTES,
                        bytes: buffer.length,
                    });
                }
                catch (error) {
                    sendJson(res, statusOf(error), { error: messageOf(error) });
                }
            },
        });
        registerRoute({
            kind: 'exact',
            path: '/research-os/asset',
            handler: async (req, res) => {
                try {
                    const url = new URL(req.url ?? '/', 'http://localhost');
                    const workspace = await resolveWorkspace(ctx, settings, url.searchParams.get('workspace') ?? undefined);
                    const read = await readRegistry(workspace.path);
                    const entry = entryOf(read.entries, url.searchParams.get('project') ?? '');
                    const relative = url.searchParams.get('path') ?? '';
                    const resolved = await resolveAssetPath(workspace.path, entry, relative);
                    const extension = extname(resolved.absolute).toLowerCase();
                    if (!IMAGE_EXTENSIONS.has(extension))
                        throw new RequestError(415, 'asset is not an image');
                    const info = await stat(resolved.absolute);
                    if (info.size > MAX_ASSET_BYTES)
                        throw new RequestError(413, 'image too large');
                    const buffer = await readFile(resolved.absolute);
                    if (extension === '.svg') {
                        const text = buffer.toString('utf8');
                        if (/<script\b|on[a-z]+\s*=|javascript:/i.test(text)) {
                            throw new RequestError(415, 'SVG contains active content; download it instead');
                        }
                    }
                    sendBuffer(res, 200, MIME[extension] ?? 'application/octet-stream', buffer);
                }
                catch (error) {
                    // A missing asset is a 404, not a server fault.
                    const status = error.code === 'ENOENT' ? 404 : statusOf(error);
                    sendJson(res, status, { error: messageOf(error) });
                }
            },
        });
        registerRoute({
            kind: 'exact',
            path: '/research-os/raw',
            handler: async (req, res) => {
                try {
                    const url = new URL(req.url ?? '/', 'http://localhost');
                    const workspace = await resolveWorkspace(ctx, settings, url.searchParams.get('workspace') ?? undefined);
                    const read = await readRegistry(workspace.path);
                    const entry = entryOf(read.entries, url.searchParams.get('project') ?? '');
                    const relative = url.searchParams.get('path') ?? '';
                    const resolved = await resolveAssetPath(workspace.path, entry, relative);
                    const buffer = await readFile(resolved.absolute);
                    sendBuffer(res, 200, MIME[extname(resolved.absolute).toLowerCase()] ?? 'application/octet-stream', buffer, basename(resolved.absolute));
                }
                catch (error) {
                    const status = error.code === 'ENOENT' ? 404 : statusOf(error);
                    sendJson(res, status, { error: messageOf(error) });
                }
            },
        });
        registerRoute({
            kind: 'exact',
            path: '/research-os/health',
            handler: (_req, res) => {
                res.statusCode = 200;
                res.setHeader('content-type', 'text/plain; charset=utf-8');
                res.end(`research-os ok (${String(catalog.skills.size)} skills, ${String(catalog.human.length)} human)`);
            },
        });
    });
    registerResearchTools({
        register: tool => ctx.tools.register(tool),
        async proposeRules(values) {
            const session = currentSessionId(ctx);
            const pending = session && pendingRules.get(session);
            const service = questions;
            if (!pending || !service || !session || pending.permit !== currentPermit(session) || pending.permit?.turn == null)
                throw Error('请由本人在支持会话提问的 DSH 中输入 /ros-add-rule。');
            pendingRules.delete(session);
            const items = batchItems(values.join('\n'));
            const { target, agent, permit } = pending;
            const verify = async () => {
                const live = await resolveTarget(session);
                if (currentPermit(session) !== permit || live.root !== target.root || live.entry.id !== target.entry.id)
                    throw Error('会话或项目发生变化，未登记。');
            };
            await verify();
            const receipt = await requirements(target, 'ros-add-rule', '', async (question, choices) => {
                const result = await service.ask({ agent, questions: [{ id: 'requirements', question, options: choices?.map(label => ({ label })) }] });
                const answer = result.answers[0];
                await verify();
                if (result.answers.length !== 1 || answer?.id !== 'requirements' || answer.custom || answer.selected.length !== 1)
                    throw Error('未确认，未新增要求。');
                return answer.selected[0];
            }, { text: items.join('\n'), pending: true });
            notifyChange();
            return receipt;
        },
        sessionId: () => currentSessionId(ctx),
        outside: workspace => landedOutside(ctx, settings, workspace),
        target: args => resolveToolContext(ctx, settings, typeof args.workspace === 'string' ? args.workspace : undefined, typeof args.project === 'string' ? args.project : undefined),
        gateScope: () => gateScope(undefined),
        catalog,
    });
}
/** Both hosts own session identity and project resolution. The tool bodies and
 * their validation, permits and receipts are shared, including instrumented runs. */
export function registerResearchTools(host) {
    host.register(defineTool({
        name: 'research_propose_requirements',
        description: '仅在本人调用 /ros-add-rule 的本轮提交候选。每条写清范围，只有本人在 DSH 会话确认后才生效。',
        parameters: { items: { type: 'array', items: { type: 'string' }, required: true } },
        output: textOutput(),
        async execute(args) {
            try {
                if (!host.proposeRules)
                    throw Error('当前宿主请使用 research_decide。');
                return textResult(await host.proposeRules(args.items));
            }
            catch (error) {
                return textResult('Error: ' + (error instanceof Error ? error.message : String(error)));
            }
        },
    }));
    // ── the refresh block: cards, voice, vocabulary ───────────────────────────
    // Every prose-writing turn re-reads this; it is what a long generation gets
    // before it starts another section instead of asking the human to restate the
    // rules. Three parts, because each fails differently: the card sets what a
    // section must answer, the voice block sets how a sentence is built, and the
    // vocabulary diff sets which words are allowed.
    /**
     * Prose files whose vocabulary is policed at the point of writing. `plan.md` is
     * the addition: it replaced the route card (already listed) as the one place a
     * proposal's concepts are named, so leaving it out would exempt the document
     * that matters most in the first stage.
     */
    const VOCAB_PATHS = [
        /^plan\.md$/,
        /^literature\/(survey|novelty)\.md$/,
        /^method\/method\.md$/,
        /^route-card\.md$/,
        /^paper\/main\.tex$/,
    ];
    /** The prose file a stage writes first; `undefined` for a stage without one. */
    const STAGE_PROSE = {
        frame: 'plan.md',
        prove: undefined,
        present: 'paper/main.tex',
    };
    /**
     * What this file does to the project's vocabulary.
     *
     * Three questions, not the whole table: a full re-feed became a wall the model
     * skimmed, and the only useful part of it was the delta. A word the table has
     * and the file did not use is not a finding — inventing the opposite claim
     * (that the writer owed the table a mention) is how a word list turns into a
     * checklist.
     */
    /** Prose without YAML frontmatter: a concept check must not read field names. */
    function proseBody(text) {
        if (!text.startsWith('---'))
            return text;
        const end = text.indexOf('\n---', 3);
        return end < 0 ? text : text.slice(end + 4);
    }
    function vocabularyDiff(root, path, text) {
        const glossary = readProjectGlossary(root);
        const coined = readCoined(root);
        const licensed = new Set([...glossary.map((entry) => entry.term), ...coined.map((entry) => entry.term)]);
        const drifted = [];
        // Paragraph-level on purpose: a sentence-level check fires on every aside
        // ("prompt injection 这一类常拿白名单做基线"), and a receipt that cries wolf
        // gets skimmed. A paragraph that names the concept and never uses the word
        // the table settled on is the real inconsistency.
        const paragraphs = proseBody(text).split(/\n\s*\n/);
        for (const entry of glossary) {
            const concept = entry.concept.trim();
            // Only an ASCII concept key can be found in Chinese prose; `(待补)` rows
            // have nothing to look for.
            if (concept === '' || /[\u4e00-\u9fff]/.test(concept))
                continue;
            const key = concept.toLowerCase();
            const wrong = paragraphs.find((paragraph) => paragraph.toLowerCase().includes(key) && !paragraph.includes(entry.term));
            if (wrong === undefined)
                continue;
            // Name the different word when the writer marked one, so the fix is one
            // substitution rather than a rewrite.
            const variant = quotedTerms(wrong).find((term) => !licensed.has(term) && term !== entry.term);
            drifted.push(variant === undefined
                ? `${entry.term}（表里 ${concept}＝${entry.term}；这段只写了英文名，没用表里的词）`
                : `${entry.term}（表里 ${concept}＝${entry.term}，这段写成「${variant}」）`);
        }
        return {
            path,
            unlicensed: unlicensedTerms(root, text, licensed),
            drifted: [...new Set(drifted)],
            coined: coined.filter((entry) => text.includes(entry.term)).map((entry) => entry.term),
            rejected: rejectedTermHits(root, text),
            total: glossary.length,
        };
    }
    function renderVocabulary(diff) {
        const list = (items, limit) => items.length === 0 ? '无' : items.slice(0, limit).join('、');
        return [
            `【词表差集】${diff.path}`,
            `- 人类否掉的词：${list(diff.rejected, 8)}`,
            `- 用了但不在词表/隔离区（只查引号内、≥3 字、≥3 次的词）：${list(diff.unlicensed, 8)}`,
            `- 表里有但写法不一致：${list(diff.drifted, 6)}`,
            `- 隔离区自创词出现在正文：${list(diff.coined, 8)}`,
            `- 词表共 ${String(diff.total)} 条；按使用频次给的前 40 条见 other/assets/glossary.md`,
        ].join('\n');
    }
    /** The vocabulary reference for a stage with no prose file of its own. */
    function vocabularyReference(root) {
        const glossary = readProjectGlossary(root);
        const coined = readCoined(root);
        const lines = [`【词表】共 ${String(glossary.length)} 条；按使用频次给的前 40 条见 other/assets/glossary.md`];
        if (coined.length > 0) {
            lines.push(`- 隔离区自创词（不是领域术语，别当标准名词用）：${coined.slice(0, 10).map((entry) => entry.term).join('、')}`);
        }
        return lines.join('\n');
    }
    /** Vocabulary section for one path; empty when the path is not policed prose. */
    async function vocabularySection(root, path, text) {
        if (!VOCAB_PATHS.some((pattern) => pattern.test(path)))
            return '';
        let body = text;
        if (body === undefined) {
            try {
                body = await readFile(resolve(root, path), 'utf8');
            }
            catch {
                return '';
            }
        }
        return renderVocabulary(vocabularyDiff(root, path, body));
    }
    /**
     * The block a tool returns before the model writes: writing card, voice rules,
     * vocabulary. `cardStage` is the skill's stage (it may be `review`), while
     * `stage` is the project's stage and decides which prose file is diffed.
     */
    async function refreshBlock(root, cardStage, stage) {
        const cards = cardsForStage(cardStage);
        const prosePath = STAGE_PROSE[stage];
        // When the stage's prose file does not exist yet there is nothing to diff,
        // but the pointer to the table still has to arrive: "no findings" and "no
        // table" are different messages.
        const vocabulary = (prosePath === undefined ? '' : await vocabularySection(root, prosePath)) || vocabularyReference(root);
        // The paper card carries shares; the project carries the venue. One line
        // turns the shares into pages before the first section is written.
        const venue = loadVenue(root).spec;
        const guide = cards.map((card) => shareGuide(card, venue)).filter((line) => line !== '').join('\n');
        return [
            cards.length === 0 ? '' : renderCards(cards),
            guide,
            VOICE_RECEIPT,
            vocabulary,
        ].filter((part) => part !== '').join('\n\n');
    }
    // ── agent tools: read ─────────────────────────────────────────────────────
    host.register(defineTool({
        name: 'research_state',
        description: 'Read the Research OS project state: stage, gate (artifacts/schemas/plan staleness/comparisons/audit), next action, claims, experiments, and the other/ manifest. The project is a registered root inside a DSH workspace.',
        parameters: {
            project: { type: 'string', description: 'Registered project id; omit to use the workbench-selected project.' },
            workspace: { type: 'string', description: 'DSH workspace id; omit to use the session workspace.' },
        },
        output: textOutput(),
        async execute(args) {
            if (await host.outside(args.workspace))
                return textResult(NOT_JOINED_TOOL_TEXT);
            const context = await host.target(args);
            const state = await collectState(context.workspace.path, context.entry);
            const payload = {
                ...state,
                other: {
                    ...state.other,
                    entries: state.other.entries.slice(0, 100),
                    entriesTruncated: state.other.entries.length > 100,
                },
            };
            return textResult(JSON.stringify(payload, null, 2));
        },
    }));
    host.register(defineTool({
        name: 'research_gate',
        description: 'Check one stage gate: required artifacts, schema validation, plan staleness, comparison coverage, the ledgers, audit errors, fixed structure and adoption lifecycle. Use it before telling the human to type /ros-pass.',
        parameters: {
            project: { type: 'string', description: 'Registered project id.' },
            stage: { type: 'string', description: 'Stage to check; defaults to the project stage.', enum: [...STAGES] },
            workspace: { type: 'string', description: 'DSH workspace id.' },
        },
        output: textOutput(),
        async execute(args) {
            if (await host.outside(args.workspace))
                return textResult(NOT_JOINED_TOOL_TEXT);
            const context = await host.target(args);
            const root = await rootOf(context.workspace, context.entry);
            // The gate is per stage; a stage the project has not reached is checked
            // read-only (no later-stage scan, no audit), which is what a preview needs.
            const stage = isStage(args.stage) ? args.stage : await readStage(root);
            const structure = await structureReport(root);
            const gate = await checkStage(root, stage, { structure, lifecycle: context.entry.lifecycle });
            return textResult(JSON.stringify(gate, null, 2));
        },
    }));
    host.register(defineTool({
        name: 'research_context',
        description: 'Read the compact Research OS kernel context for the active project: stage, gate, plan version, session handoff (what the last session did, what is next, what is still open), rulings, lessons, comparison coverage, next action, recent ledger, and what is forbidden. Also returns the stage\'s writing card, the voice block and the vocabulary diff, so a long generation can refresh every writing constraint in one call. Call it before starting each new section of a long document, so the card and the vocabulary are fresh at the point of writing. Skills call this (or research_skill_start) instead of asking the human to restate the project.',
        parameters: {
            project: { type: 'string', description: 'Registered project id.' },
            workspace: { type: 'string', description: 'DSH workspace id.' },
        },
        output: textOutput(),
        async execute(args) {
            if (await host.outside(args.workspace))
                return textResult(NOT_JOINED_TOOL_TEXT);
            const context = await host.target(args);
            const kernel = await buildContext(context.workspace, context.entry);
            // The constraints ride along on every pull, not only on the skill start:
            // a long generation decays what was fed at the top, and this call is the
            // model's way to refresh it mid-turn without a new command.
            const root = await rootOf(context.workspace, context.entry);
            const refresh = await refreshBlock(root, kernel.project.stage, kernel.project.stage);
            return textResult(`${kernel.text}\n\nforbidden:\n- ${kernel.forbid.join('\n- ')}${refresh === '' ? '' : `\n\n${refresh}`}`);
        },
    }));
    host.register(defineTool({
        name: 'research_skill_start',
        description: 'Start one Research OS skill: records skill.start in the ledger and returns the kernel context (project, stage, gate, plan version, rulings, lessons, next action) plus the skill header, the writing card, the voice block and the vocabulary diff. Call this first inside any ros-* skill body. Detailed procedures are reference documents, not skills: read them from the skill\'s `../references/`.',
        parameters: {
            skill: { type: 'string', description: 'One of the registered ros-* skills, e.g. ros-frame. Only meaningful in a workspace with a registered project; elsewhere this tool answers that the folder is not one.', required: true },
            project: { type: 'string', description: 'Registered project id.' },
            workspace: { type: 'string', description: 'DSH workspace id.' },
        },
        output: textOutput(),
        async execute(args) {
            const context = await host.target(args);
            const requested = typeof args.skill === 'string' ? args.skill : '';
            const start = resolveSkillStart(host.catalog ?? loadCatalog(), requested);
            const kernel = await buildContext(context.workspace, context.entry);
            const root = await rootOf(context.workspace, context.entry);
            // There is no approval to wait for: a skill's inputs are artifacts, and an
            // artifact that is missing shows up in the gate, not in a permission
            // check. Skipping the gate here keeps one list of requirements.
            const stageWarnings = [];
            const skillStage = String(start.skill.stage);
            if (skillStage !== 'any' && skillStage !== kernel.project.stage) {
                stageWarnings.push(`该 skill 面向 ${skillStage} 阶段，当前是 ${kernel.project.stage}；除非用户明确要求，请回到 ros 路由。`);
            }
            const invoking = currentSkill(host.sessionId());
            if (!isReadOnlySkill(start.skill.name) && !(invoking && isReadOnlySkill(invoking)))
                await appendEvent(root, {
                    type: 'skill.start',
                    actor: 'ai',
                    project: context.entry.id,
                    skill: start.skill.name,
                    agent: { name: start.skill.name, version: start.skill.version, provider: 'research-os' },
                    data: { kind: start.skill.kind, parent: start.parent?.name ?? null, stage: kernel.project.stage },
                });
            // The cards are the writing input: what each section must answer, how
            // long it may be, which terms it may use, and one bad/good pair. Fed
            // here rather than checked later, because a rule read at the top of a
            // forty-kilobyte draft does not survive to the middle of it.
            const cardStage = start.skill.name === 'ros-save' ? 'session' : skillStage === 'any' ? start.skill.name.replace(/^ros-/, '') : skillStage;
            const cardLoad = loadCards();
            const cards = cardsForStage(cardStage, cardLoad);
            const header = [
                `skill=${start.skill.name} v${start.skill.version} kind=${start.skill.kind} stage=${skillStage}`,
                `references=${start.skill.delegates.join(',') || '(none)'}`,
                `outputs=${start.skill.outputs.map((item) => item.path).join(',') || '(none)'}`,
                `cards=${cards.map((card) => card.path).join(',') || '(none)'}`,
                `forbid=${start.skill.forbid.join(' | ')}`,
                stageWarnings.length === 0 ? null : `warning=${stageWarnings.join(' ')}`,
                cardLoad.errors.length === 0 ? null : `warning=写作卡解析失败：${cardLoad.errors.join('；')}`,
            ].filter((line) => line !== null);
            // Cards, voice and vocabulary delta ride on the same pull as the kernel
            // facts: the header says what this skill is, this block says how its prose
            // gets written.
            const refresh = await refreshBlock(root, cardStage, kernel.project.stage);
            return textResult(`${header.join('\n')}\n\n${kernel.text}${refresh === '' ? '' : `\n\n${refresh}`}`);
        },
    }));
    // ── agent tools: write ────────────────────────────────────────────────────
    host.register(defineTool({
        name: 'research_write_artifact',
        description: 'Write one Research OS contract file (plan, comparisons, lessons, frozen, claims, survey, novelty, prereg, results, verdict, paper, review, other manifest). Requires a skill armed by a /ros-* command in this turn; validates the schema and appends to the ledger. Writing plan.md works in any stage: the channel bumps its version by one when the content changes, ignores a submitted version, and records the amendment; the stage does not move. Refuses paths outside the contract, project.yaml and ledger/. Give content, or give source to copy an existing text file (a shared full-text library outside the project roots, another project\'s literature/text/) without carrying its bytes through the model.',
        parameters: {
            path: { type: 'string', description: 'Project-relative contract path, e.g. claims/claims.yaml. For a batch copy, write literature/text (each file keeps its source name).', required: true },
            content: { type: 'string', description: 'Complete file content. Give exactly one of content / source.' },
            use_draft: { type: 'boolean', description: 'In a human-armed ros-rebuild turn only, import the reviewed local rewrite for this path instead of content/source.' },
            source: { type: 'string', description: 'What to copy in: a path (absolute, workspace-relative, or project-relative), an arXiv id alone (2609.30217: searched in the workspace library and every registered project, this one first), a .pdf (converted with pdftotext), a directory (every .txt/.pdf in it), or several of those separated by newlines/commas. Give exactly one of content / source.' },
            skill: { type: 'string', description: 'The skill armed by the human command that opened this turn, e.g. ros-frame. Must match the host-side permit.', required: true },
            rebuilt_from: { type: 'string', description: 'Maintenance turns only: project-relative path of the existing file this content is carried over from. Required when a maintenance turn writes an artifact owned by a later stage.' },
            schema: {
                type: 'string',
                description: 'Override schema id; inferred from the path by default.',
                enum: ['plan/v1', 'comparison/v1', 'frozen/v1', 'rulings/v1', 'lessons/v1', 'route-card/v1', 'claims/v1', 'prereg/v1', 'results/v1', 'verdict/v1', 'survey/v1', 'novelty/v1', 'claims-map/v1', 'venue/v1', 'review/v1', 'search-log/v1', 'run/v1', 'responses/v1'],
            },
            project: { type: 'string', description: 'Registered project id.' },
            workspace: { type: 'string', description: 'DSH workspace id.' },
        },
        output: textOutput(),
        async execute(args) {
            // The permit is host state, not model input: `skill` is checked against
            // it so a claim in text cannot substitute for a human keystroke.
            const armed = currentSkill(host.sessionId());
            if (armed === undefined) {
                return textResult('Error: 受控面写入需要一个活动 skill：请先输入 /ros-<stage> <自然语言>，例如 /ros-frame 把方案重写一遍。');
            }
            const claimed = typeof args.skill === 'string' ? args.skill.trim() : '';
            if (claimed !== armed) {
                return textResult(`Error: skill 参数必须是本回合由命令启动的 "${armed}"，收到 "${claimed}"。`);
            }
            if (isReadOnlySkill(armed)) {
                return textResult(`Error: ${armed} 是只读技能：这一回合只给建议，不写文件、不清退、不跑实验。要动手请另敲对应的 /ros-frame、/ros-prove 或 /ros-present。`);
            }
            const context = await host.target(args);
            const mismatch = permitProjectMismatch(currentPermit(host.sessionId())?.project, context.entry.id, armed);
            if (mismatch !== undefined)
                return textResult(mismatch);
            const root = await rootOf(context.workspace, context.entry);
            const stage = await readStage(root);
            const authority = currentAuthority(host.sessionId()) ?? 'stage';
            // Bytes either arrive in `content` or from `source`: an arXiv id, a path, a
            // directory, or a list of those. The host reads the file, so a full text
            // costs one call instead of tens of thousands of tokens, and a batch costs
            // one call instead of one call per paper.
            const given = [args.content, args.source].filter((value) => typeof value === 'string' && value.trim() !== '');
            if (args.use_draft === true && (authority !== 'maintain' || armed !== 'ros-rebuild' || args.schema !== undefined))
                return textResult('Error: 迁移草稿仅供人启动的 ros-rebuild 维护回合，格式由路径决定。');
            if (given.length + Number(args.use_draft === true) !== 1 ||
                (args.use_draft === true && (args.source !== undefined || args.content !== undefined))) {
                return textResult('Error: content 与 source 必须且只能给一个：content 直接写正文，source 复制已有的全文（编号、路径、目录或一列）。');
            }
            const declared = typeof args.path === 'string' ? args.path.trim() : '';
            if (armed === 'ros-review' && (!/^reviews\/[^/]+\/review\.md$/.test(declared) || args.source !== undefined))
                return textResult('Error: /ros-review 只能写本轮评审报告。');
            if (armed === 'ros-save' && (declared !== 'handoff.md' || args.source !== undefined || args.use_draft))
                return textResult('Error: /ros-save 只能写本次交接 handoff.md。');
            if (currentPermit(host.sessionId())?.rewriteOnly) {
                if (args.source !== undefined || args.schema !== undefined ||
                    !/^(?:plan\.md|handoff\.md|claims\/claims\.yaml|literature\/(?:survey|novelty)\.md|paper\/main\.tex)$/.test(declared))
                    return textResult('Error: 整理回合只改已有的方案、交接、主张、调研、查新和论文正文。实验与裁决保留原件。');
                const existing = await lstat(resolve(root, declared)).catch(() => null);
                if (!existing?.isFile() || existing.nlink !== 1)
                    return textResult('Error: 只整理已有的普通文件。');
            }
            let contentText = typeof args.content === 'string' ? args.content : '';
            let sourceLabel;
            let sourceNote;
            let draftHash;
            if (args.use_draft === true) {
                if (!currentPermit(host.sessionId())?.rewriteOnly)
                    return textResult('Error: 请用 /ros-project rebuild 项目编号 --rewrite 启动草稿整理。');
                const draft = await readRewrite(root, declared);
                draftHash = draft.draftHash;
                contentText = draft.content;
                sourceLabel = draft.source;
            }
            if (typeof args.source === 'string') {
                let sources;
                try {
                    sources = await readPaperSources({
                        workspacePath: context.workspace.path,
                        targetRoot: root,
                        roots: await projectRootsOf(context.workspace.path),
                        raw: args.source,
                    });
                }
                catch (error) {
                    return textResult(`Error: ${error instanceof Error ? error.message : String(error)}`);
                }
                if (sources.batch) {
                    // One call for many papers. Each paper still gets its own contract
                    // write and its own ledger row, so the bookkeeping stays per-paper.
                    if (declared.replace(/\\/g, '/').replace(/\/+$/, '') !== 'literature/text') {
                        return textResult('Error: 批量复制时 path 写 literature/text，每篇的文件名按源文件名落。');
                    }
                    const wrote = [];
                    const skipped = [];
                    let alreadyThere = 0;
                    for (const item of sources.items) {
                        const target = `literature/text/${targetNameOf(item.absolute)}`;
                        let normalized;
                        try {
                            normalized = normalizeArtifactPath(target);
                            assertCanWriteWith(authority, stage, normalized);
                        }
                        catch (error) {
                            skipped.push(`${target}（${error instanceof Error ? error.message : String(error)}）`);
                            continue;
                        }
                        const existing = await readFile(resolve(root, normalized), 'utf8').catch(() => null);
                        if (existing === item.text) {
                            skipped.push(`${normalized}（已存在，内容相同）`);
                            alreadyThere += 1;
                            continue;
                        }
                        if (existing !== null) {
                            skipped.push(`${normalized}（已存在且内容不同，没覆盖）`);
                            continue;
                        }
                        await writeArtifact(root, {
                            path: normalized,
                            content: item.text,
                            source: item.relative,
                            project: context.entry.id,
                            skill: armed,
                        });
                        wrote.push(`${normalized} ← ${item.relative}${item.converted ? '（PDF 转成的文本）' : ''}`);
                    }
                    if (wrote.length === 0) {
                        if (alreadyThere === sources.items.length) {
                            return textResult(`这 ${String(alreadyThere)} 篇已经在 literature/text/ 了（内容相同），没有再写。`);
                        }
                        return textResult(['Error: 一篇也没复制。', ...skipped.slice(0, 8).map((line) => `- ${line}`)].join('\n'));
                    }
                    return textResult([
                        `copied ${String(wrote.length)} 篇到 literature/text/`,
                        ...wrote.slice(0, 12),
                        ...(wrote.length > 12 ? [`…还有 ${String(wrote.length - 12)} 篇`] : []),
                        ...(skipped.length === 0 ? [] : [`跳过 ${String(skipped.length)}：${skipped.slice(0, 6).join('；')}`]),
                        '复制只是字节：进 literature/search-log.yaml 的 included 才算读过（depth 自己判），A 类的引句仍要对本项目这份文件核。',
                    ].join('\n'));
                }
                const read = sources.items[0];
                contentText = read.text;
                sourceLabel = read.relative;
                const notes = [
                    read.converted ? 'PDF 转成的文本' : '',
                    read.alternatives.length === 0
                        ? ''
                        : `也找到 ${read.alternatives.join('、')}（要那一份就把它的路径写全）`,
                ].filter((item) => item !== '');
                sourceNote = notes.length === 0 ? undefined : notes.join('；');
            }
            // Path normalization: it owns the messages for kernel-owned files.
            const path = normalizeArtifactPath(declared);
            if (path === 'handoff.md' && armed !== 'ros-save' && authority !== 'maintain')
                return textResult('Error: 请用 /ros-save 保存交接。');
            if (path === 'rulings/rulings.yaml')
                return textResult('Error: 研究者要求只能由本人通过专门的会话命令变更。');
            // Authority capability: a stage turn writes from its own stage on; a
            // maintenance turn may write any artifact, but only by carrying an
            // existing file forward (docs/permission-model.md, I3).
            try {
                assertCanWriteWith(authority, stage, path);
            }
            catch (error) {
                await appendEvent(root, {
                    type: 'guard.deny',
                    actor: 'ai',
                    project: context.entry.id,
                    skill: armed,
                    data: { path, stage, authority, reason: error instanceof Error ? error.message : String(error) },
                }).catch(() => undefined);
                throw error;
            }
            const rebuiltFrom = typeof args.rebuilt_from === 'string' ? args.rebuilt_from.trim() : '';
            if (crossesStage(authority, stage, path)) {
                if (rebuiltFrom === '') {
                    return textResult(`Error: 维护回合写 ${path}（属 ${String(ownerStage(path))} 阶段）必须给 rebuilt_from：写清这份内容从哪个已有文件搬来。维护只搬已有内容，不新造结论。`);
                }
                const problem = await rebuiltFromProblem(root, rebuiltFrom);
                if (problem !== undefined)
                    return textResult(`Error: ${problem}`);
            }
            const result = await writeArtifact(root, {
                path,
                content: contentText,
                ...(sourceLabel === undefined ? {} : { source: sourceLabel }),
                ...(typeof args.schema === 'string' ? { schema: args.schema } : {}),
                ...(rebuiltFrom === '' ? {} : { rebuiltFrom }),
                project: context.entry.id,
                skill: armed,
            });
            if (draftHash && !result.ledgerError && !result.warnings.some(w => w.startsWith('ledger '))) {
                const consumed = await consumeRewrite(root, path, draftHash).catch(() => false);
                sourceNote = consumed ? '已移除导入成功的临时草稿。' : '草稿在写入期间变化或不可移除，保留等待核对。';
            }
            // The card is what the model wrote against; the table says where each
            // section landed, so the next edit targets a section instead of re-reading
            // the file it just produced.
            const written = contentText;
            const writtenCard = cardForPath(result.path);
            // The receipt reports shape, not quota. When the project states a venue
            // budget, the same share numbers also come out as pages.
            const venue = writtenCard?.stage === 'present' ? loadVenue(root).spec : null;
            const table = writtenCard === undefined
                ? []
                : ['', sectionTable(result.path, written, writtenCard, venue === null ? undefined : { bodyWords: venue.bodyWords, wordsPerPage: venue.wordsPerPage })];
            // Three anchors ride on every prose receipt, not only on a failed one. A
            // rule fed at the top of a turn does not survive to the next write, and
            // the receipt is the last thing read before the next write: the voice
            // block re-anchors the density rules, and the vocabulary delta finds a
            // coined word or a drifted concept at the point of writing instead of at
            // the gate.
            const anchors = [];
            const policedProse = VOCAB_PATHS.some((pattern) => pattern.test(path));
            if (isProsePath(path) || policedProse)
                anchors.push(VOICE_RECEIPT);
            const vocabulary = await vocabularySection(root, path, written);
            if (vocabulary !== '')
                anchors.push(vocabulary);
            // A derived artifact without a version cannot say which plan it came
            // from. Say the version at the moment of writing, because a rule read at
            // the top of a turn does not survive to the write.
            if (path !== 'plan.md' && !/^other\//.test(path)) {
                const planState = await readPlanState(root);
                if (planState.version !== null && !/(^|\n)based_on_plan\s*:/.test(written)) {
                    anchors.push(`版本：plan.md 现在是 v${String(planState.version)}。这份产物没写 based_on_plan，补一行 \`based_on_plan: ${String(planState.version)}\`（markdown 放 frontmatter，yaml 放顶层），否则看不出它基于哪一版；立题文档与 claims 落后会被要求重签，证据只是溯源。`);
                }
            }
            return textResult([
                `${result.plan?.changed === false ? 'unchanged' : 'wrote'} ${result.path} (${String(result.bytes)} bytes${result.schema === undefined ? '' : `, schema ${result.schema}`})`,
                ...(result.plan === undefined
                    ? []
                    : [`plan: ${result.plan.from === null ? '(无版本)' : `v${String(result.plan.from)}`} → v${String(result.plan.to)}${result.plan.from === null ? '（由写入通道定版）' : result.plan.bumped ? '（版本由写入通道加一）' : '（内容没变，不升版）'}`]),
                ...(sourceLabel === undefined ? [] : [`source: ${sourceLabel}（sha256 ${result.sha256.slice(0, 12)}，账本记着这一行）`]),
                ...(sourceNote === undefined ? [] : [`source: ${sourceNote}`]),
                ...result.warnings.map((warning) => `warning: ${warning}`),
                ...table,
                ...anchors,
                '下一步：阶段推进与回退是人类的动作（/ros-pass、/ros-back <理由>），不要自己改 stage。',
            ].join('\n'));
        },
    }));
    // ── retiring a route: distil it, then delete it ───────────────────────────
    // The one operation that cannot go through the write channel, because it
    // removes files instead of writing them. `rm` on a contract path is refused by
    // the gate on purpose; this tool is the sanctioned way, and it refuses until a
    // complete lesson exists and the salvage notes are really on disk. Order is
    // enforced here rather than trusted to the model: a lesson written after a
    // deletion is a lesson written from memory.
    host.register(defineTool({
        name: 'research_retire',
        description: 'Retire an abandoned route: record one distilled lesson (route / why / cite / revive_if / avoid / salvaged) and delete its contract artifacts. `avoid` defaults to phrases taken from the route, and a later plan that contains them is reported as `lesson.revived`. Frozen numbers produced by the route stay in evidence/frozen.yaml tagged retired_by, so a negative result stays quotable. Refuses while a salvage note is missing, while the lesson lacks a reason or a revival condition, and for anything that is still evidence for the current plan. Use it instead of keeping dead files with an archived label.',
        parameters: {
            route: { type: 'string', description: 'The abandoned route, one line (what was being tried).', required: true },
            why: { type: 'string', description: 'Why it died, one line, with the number or the observation that killed it.', required: true },
            cite: { type: 'string', description: 'The ruling id (r-N), comparison card id (cmp-N), experiment id or file path the reason rests on.', required: true },
            revive_if: { type: 'string', description: 'The condition under which the route becomes worth trying again.', required: true },
            salvage: {
                type: 'array',
                description: 'Still-useful fragments: write the note first, then retire. Omit or pass [] when nothing is worth keeping.',
                items: {
                    type: 'object',
                    additionalProperties: false,
                    properties: {
                        to: { type: 'string', required: true, description: 'Ordinary document path (other/*.md, literature/*.md). Must already exist.' },
                        what: { type: 'string', required: true, description: 'What was kept there, one line.' },
                    },
                },
            },
            files: {
                type: 'array',
                description: 'Contract artifacts of the retired route: experiments/<id>/..., comparisons/cmp-0003.yaml, literature/survey.md. Directories retire whole.',
                items: { type: 'string' },
            },
            skill: { type: 'string', description: 'The skill armed by the human command that opened this turn, e.g. ros-frame. Must match the host-side permit.', required: true },
            project: { type: 'string', description: 'Registered project id.' },
            workspace: { type: 'string', description: 'DSH workspace id.' },
        },
        output: textOutput(),
        async execute(args) {
            const armed = currentSkill(host.sessionId());
            if (currentPermit(host.sessionId())?.rewriteOnly)
                return textResult('Error: 文档整理回合不清退路线。');
            if (armed === undefined) {
                return textResult('Error: 清退需要一个活动 skill：请先输入 /ros-<stage> <自然语言>，例如 /ros-frame 把走不通的那条路线清掉。');
            }
            const claimed = typeof args.skill === 'string' ? args.skill.trim() : '';
            if (claimed !== armed) {
                return textResult(`Error: skill 参数必须是本回合由命令启动的 "${armed}"，收到 "${claimed}"。`);
            }
            if (armed === 'ros-review')
                return textResult('Error: /ros-review 只能写本轮评审报告。');
            if (armed === 'ros-save')
                return textResult('Error: /ros-save 只能保存交接。');
            if (isReadOnlySkill(armed)) {
                return textResult(`Error: ${armed} 是只读技能：这一回合只给建议，不写文件、不清退、不跑实验。要动手请另敲对应的 /ros-frame、/ros-prove 或 /ros-present。`);
            }
            const context = await host.target(args);
            const mismatch = permitProjectMismatch(currentPermit(host.sessionId())?.project, context.entry.id, armed);
            if (mismatch !== undefined)
                return textResult(mismatch);
            const root = await rootOf(context.workspace, context.entry);
            const salvage = Array.isArray(args.salvage)
                ? args.salvage.flatMap((item) => {
                    if (typeof item !== 'object' || item === null)
                        return [];
                    const record = item;
                    return [{ to: String(record.to ?? ''), what: String(record.what ?? '') }];
                })
                : [];
            const files = Array.isArray(args.files) ? args.files.map((item) => String(item)) : [];
            try {
                const result = await retireRoute(root, {
                    project: context.entry.id,
                    skill: armed,
                    lesson: {
                        route: typeof args.route === 'string' ? args.route : '',
                        why: typeof args.why === 'string' ? args.why : '',
                        cite: typeof args.cite === 'string' ? args.cite : '',
                        reviveIf: typeof args.revive_if === 'string' ? args.revive_if : '',
                        salvaged: salvage,
                    },
                    files,
                });
                const state = await checkStage(root, await readStage(root));
                return textResult([
                    `清退 ${result.lesson.id}：${result.lesson.route}`,
                    result.deleted.length === 0
                        ? '没有删除文件（只记了教训）'
                        : `已删除 ${String(result.deleted.length)} 项：${result.deleted.join('、')}`,
                    result.lesson.salvaged.length === 0
                        ? '没有留碎片：教训账里 salvaged 为空'
                        : `留下的碎片：${result.lesson.salvaged.map((item) => `${item.to}（${item.what}）`).join('；')}`,
                    result.frozenKept.length === 0
                        ? '冻结表里没有这条路线产出的数字'
                        : `留在冻结表里的数字（标 ${result.lesson.id}，可写进正文讲清退，不可当支撑）：${result.frozenKept.join('、')}`,
                    ...result.warnings.map((warning) => `warning: ${warning}`),
                    state.stale.length === 0
                        ? '待重签项已清空：门禁不再因为旧版方案阻塞'
                        : `还剩 ${String(state.stale.length)} 个待重签项：${state.stale.map((item) => item.path).join('、')}；内容没变就只改 based_on_plan，证据不用清退`,
                    '下一步：方案只描述当前这一条路；清退过的路线不许再当方案写回去，除非教训账里的 revive_if 成立。',
                ].join('\n'));
            }
            catch (error) {
                if (error instanceof RetireError)
                    return textResult(`Error: ${error.message}`);
                return textResult(`Error: ${messageOf(error)}`);
            }
        },
    }));
    // ── the two human actions, mirrored as refusal pointers ───────────────────
    // Both exist for one reason: a model that decides "the gate looks fine, I'll
    // move the stage" has to be told where the authority lives, in one line, at
    // the moment it tries. Same shape the old `research_advance` had; there is no
    // decision to resolve any more, so the pair is all that is left.
    host.register(defineTool({
        name: 'research_pass',
        description: 'Always refuses. Passing a stage is human authority and changes only from a /ros-pass command in the session, with the gate passing. Calling this returns the exact pointer to give the human.',
        parameters: {
            to: { type: 'string', description: 'Target stage; defaults to the next stage.', enum: [...STAGES] },
            project: { type: 'string', description: 'Registered project id.' },
            workspace: { type: 'string', description: 'DSH workspace id.' },
        },
        output: textOutput(),
        async execute(args) {
            const to = isStage(args.to) ? ` ${args.to}` : '';
            return textResult([
                'Error: 阶段推进由人类按 /ros-pass 完成，模型不能代办。',
                `让人在会话里输入：/ros-pass${to}（要求本段手续齐全）`,
                '手续不齐就把缺的东西补齐，再让人敲一次；不要自己改 project.yaml 的 stage。',
            ].join('\n'));
        },
    }));
    host.register(defineTool({
        name: 'research_back',
        description: 'Always refuses. Rolling a stage back is human authority and changes only from a /ros-back <理由> command in the session. Calling this returns the exact pointer to give the human.',
        parameters: {
            reason: { type: 'string', description: 'Why the current stage has to be rolled back.' },
            to: { type: 'string', description: 'Target stage; defaults to the previous stage.', enum: [...STAGES] },
            project: { type: 'string', description: 'Registered project id.' },
            workspace: { type: 'string', description: 'DSH workspace id.' },
        },
        output: textOutput(),
        async execute(args) {
            const to = isStage(args.to) ? ` ${args.to}` : '';
            return textResult([
                'Error: 阶段回退由人类按 /ros-back <理由> 完成，模型不能代办。',
                `让人在会话里输入：/ros-back${to} <理由>（理由必填，原话会逐字写进阶段事件）`,
                '你要做的是把撤回的理由问清楚，然后停在这里。',
            ].join('\n'));
        },
    }));
    // ── absorbing the useful parts of the mimir plugin ───────────────────────
    // These three replace `arxiv_search`, `figure_save` (binary) and
    // `latex_compile`, so the framework does not depend on another package being
    // installed. None of them reaches the network or the disk without a project.
    host.register(defineTool({
        name: 'research_arxiv',
        description: 'Search public literature. Start with source=published for journal and conference candidates, then check arXiv for preprints. Verify against the proceedings and full text. Read only.',
        parameters: {
            source: { type: 'string', description: 'published searches OpenAlex with Crossref fallback. arxiv preserves the original search.', enum: ['published', 'arxiv'] },
            query: { type: 'string', description: 'Free text, or an arXiv field prefix such as ti:/au:/abs:.', required: true },
            max_results: { type: 'number', description: '1–20, default 5.' },
            sort_by: { type: 'string', description: 'relevance (default) or submittedDate.', enum: ['relevance', 'submittedDate'] },
        },
        output: textOutput(),
        async execute(args) {
            const query = typeof args.query === 'string' ? args.query : '';
            if (args.source === 'published') {
                try {
                    return textResult(JSON.stringify(await searchPublications(query, typeof args.max_results === 'number' ? args.max_results : undefined)));
                }
                catch (e) {
                    return textResult(e instanceof Error ? e.message : '出版记录查询失败');
                }
            }
            try {
                const entries = await searchArxiv({
                    query,
                    maxResults: typeof args.max_results === 'number' ? args.max_results : 5,
                    sortBy: args.sort_by === 'submittedDate' ? 'submittedDate' : 'relevance',
                });
                if (entries.length === 0)
                    return textResult(`arXiv 没有命中：${query}`);
                const lines = [`arXiv ${String(entries.length)} 条（query=${query}）：`];
                for (const entry of entries) {
                    lines.push('');
                    lines.push(`## ${entry.id} · ${entry.published} · ${entry.categories.slice(0, 3).join(' / ') || 'n/a'}`);
                    lines.push(`title: ${entry.title}`);
                    lines.push(`authors: ${entry.authors.join(', ') || 'n/a'}`);
                    lines.push(`summary: ${entry.summary.slice(0, 600)}`);
                    lines.push(`pdf: ${entry.pdf}`);
                    lines.push('```bibtex');
                    lines.push(bibtexOf(entry));
                    lines.push('```');
                }
                lines.push('', '下一步：把选中的条目写进 literature/search-log.yaml 的 included，并把 BibTeX 贴进 paper/references.bib（写作阶段）。');
                return textResult(lines.join('\n'));
            }
            catch (error) {
                return textResult(`Error: arXiv 查询失败：${error instanceof Error ? error.message : String(error)}`);
            }
        },
    }));
    host.register(defineTool({
        name: 'research_write_figure',
        description: 'Write one figure (png/svg/pdf/csv/md/json) into paper/figures/. Figures belong to 成稿: 实证 stops at the raw numbers. Requires a skill armed by a /ros-* command in this turn. Records size and sha256 in the ledger.',
        parameters: {
            path: { type: 'string', description: 'Project-relative figure path, e.g. paper/figures/main-results.svg.', required: true },
            content: { type: 'string', description: 'Text content (svg/csv/md/json). Use one of content / contentBase64 / source.' },
            contentBase64: { type: 'string', description: 'Base64 bytes for png/pdf/webp.' },
            source: { type: 'string', description: 'Workspace-relative or absolute path of an existing file to copy.' },
            skill: { type: 'string', description: 'The armed skill; must match the host permit.', required: true },
            project: { type: 'string', description: 'Registered project id.' },
            workspace: { type: 'string', description: 'DSH workspace id.' },
        },
        output: textOutput(),
        async execute(args) {
            const armed = currentSkill(host.sessionId());
            if (armed === undefined) {
                return textResult('Error: 写图需要一个活动 skill：请先输入 /ros-<stage> <自然语言>，例如 /ros-present 画主图。');
            }
            const claimed = typeof args.skill === 'string' ? args.skill.trim() : '';
            if (claimed !== armed)
                return textResult(`Error: skill 参数必须是本回合由命令启动的 "${armed}"，收到 "${claimed}"。`);
            if (armed === 'ros-review')
                return textResult('Error: /ros-review 只能写本轮评审报告。');
            if (armed === 'ros-save')
                return textResult('Error: /ros-save 只能保存交接。');
            if (isReadOnlySkill(armed)) {
                return textResult(`Error: ${armed} 是只读技能：这一回合只给建议，不写文件、不清退、不跑实验。要动手请另敲对应的 /ros-frame、/ros-prove 或 /ros-present。`);
            }
            const context = await host.target(args);
            const figureMismatch = permitProjectMismatch(currentPermit(host.sessionId())?.project, context.entry.id, armed);
            if (figureMismatch !== undefined)
                return textResult(figureMismatch);
            const root = await rootOf(context.workspace, context.entry);
            const path = normalizeArtifactPath(typeof args.path === 'string' ? args.path : '');
            if (!isFigurePath(path)) {
                return textResult(`Error: 图的落地位置只能是 paper/figures/<名字>，收到 ${path}。实证段不出图：把数据写进 results.json，成稿段再画。`);
            }
            const stage = await readStage(root);
            if ((currentAuthority(host.sessionId()) ?? 'stage') === 'maintain') {
                return textResult('Error: 维护回合只搬已有内容，不画图。图属于成稿段，进段后用 /ros-present。');
            }
            try {
                assertCanWriteWith('stage', stage, path);
            }
            catch (error) {
                return textResult(`Error: ${error instanceof Error ? error.message : String(error)}`);
            }
            const given = [args.content, args.contentBase64, args.source].filter((value) => typeof value === 'string' && value.trim() !== '');
            if (given.length !== 1)
                return textResult('Error: content / contentBase64 / source 必须且只能给一个。');
            try {
                let bytes;
                let source;
                if (typeof args.contentBase64 === 'string')
                    bytes = decodeBase64(args.contentBase64);
                else if (typeof args.content === 'string')
                    bytes = Buffer.from(args.content, 'utf8');
                else {
                    const read = await readFigureSource(root, context.workspace.path, String(args.source));
                    bytes = read.bytes;
                    source = read.relative;
                }
                const result = await writeFigure(root, {
                    path,
                    bytes,
                    project: context.entry.id,
                    skill: armed,
                    ...(source === undefined ? {} : { source }),
                });
                return textResult([
                    `wrote ${result.path}（${String(result.bytes)} bytes, sha256 ${result.sha256.slice(0, 12)}）`,
                    '图会在工作台的「图与图注」里出现；论文里用 \\caption 给它一句话。',
                ].join('\n'));
            }
            catch (error) {
                return textResult(`Error: ${error instanceof Error ? error.message : String(error)}`);
            }
        },
    }));
    /**
     * The instrumented run.
     *
     * `run.yaml` used to be prose a model wrote about a run it may or may not have
     * performed. This tool performs it: the process is spawned, exit code and wall
     * time are measured, inputs and outputs are hashed, and the machine section is
     * written by the kernel. The shell call is inspected first with the same gate a
     * `bash` tool call goes through, so this cannot be used to run a command that
     * touches the contract surface.
     */
    host.register(defineTool({
        name: 'research_run',
        description: 'Run one experiment command and write the machine half of experiments/<id>/run.yaml: exit code, wall seconds, input/output sha256, substrate. Requires an armed skill. results.json written by the command is declared in outputs with its hash.',
        parameters: {
            experiment: { type: 'string', description: 'Experiment id: the directory under experiments/.', required: true },
            command: { type: 'string', description: 'The command to run, from the project root. Its exit code and output decide the manifest.', required: true },
            timeout_seconds: { type: 'number', description: 'Wall-clock limit; default one hour. Past it the process is killed and the run is recorded as timed out.' },
            model: { type: 'string', description: 'Optional substrate note: the model or checkpoint this run used.' },
            image_digest: { type: 'string', description: 'Optional substrate note: container image digest.' },
            skill: { type: 'string', description: 'The skill armed by the human command that opened this turn, e.g. ros-prove. Must match the host-side permit.', required: true },
            project: { type: 'string', description: 'Registered project id.' },
            workspace: { type: 'string', description: 'DSH workspace id.' },
        },
        output: textOutput(),
        async execute(args) {
            const session = host.sessionId();
            const armed = currentSkill(session);
            if (armed === undefined) {
                return textResult('Error: 跑实验要在 /ros-<stage> <要求> 里做：先敲命令开出许可，再让 AI 跑。');
            }
            const claimed = typeof args.skill === 'string' ? args.skill.trim() : '';
            if (claimed !== armed) {
                return textResult(`Error: skill 参数必须是本回合由命令启动的 "${armed}"，收到 "${claimed}"。`);
            }
            if (armed === 'ros-review')
                return textResult('Error: /ros-review 只能写本轮评审报告。');
            if (armed === 'ros-save')
                return textResult('Error: /ros-save 只能保存交接。');
            if (isReadOnlySkill(armed)) {
                return textResult(`Error: ${armed} 是只读技能：这一回合只给建议，不写文件、不清退、不跑实验。要动手请另敲对应的 /ros-frame、/ros-prove 或 /ros-present。`);
            }
            const context = await host.target(args);
            const runMismatch = permitProjectMismatch(currentPermit(session)?.project, context.entry.id, armed);
            if (runMismatch !== undefined)
                return textResult(runMismatch);
            const root = await rootOf(context.workspace, context.entry);
            const experiment = typeof args.experiment === 'string' ? args.experiment.trim() : '';
            const command = typeof args.command === 'string' ? args.command : '';
            // The command runs with the project root as its cwd: inspect it exactly as
            // a `bash` tool call would be inspected before spawning anything.
            const scope = await host.gateScope();
            const verdict = inspect({ name: 'bash', args: { command, workdir: root }, scope });
            if (verdict.kind === 'deny') {
                return textResult(`Error: ${verdict.reason}`);
            }
            const stage = await readStage(root);
            if ((currentAuthority(host.sessionId()) ?? 'stage') === 'maintain') {
                return textResult('Error: 维护回合不跑实验。实证据由 /ros-prove 在实证段产生。');
            }
            try {
                assertCanWriteWith('stage', stage, `experiments/${experiment}/run.yaml`);
            }
            catch (error) {
                return textResult(`Error: ${error instanceof Error ? error.message : String(error)}`);
            }
            try {
                const substrate = {};
                if (typeof args.model === 'string' && args.model.trim() !== '')
                    substrate.model = args.model.trim();
                if (typeof args.image_digest === 'string' && args.image_digest.trim() !== '')
                    substrate.image_digest = args.image_digest.trim();
                const result = await executeRun(root, {
                    project: context.entry.id,
                    experiment,
                    command,
                    skill: armed,
                    ...(typeof args.timeout_seconds === 'number' ? { timeoutSeconds: args.timeout_seconds } : {}),
                    ...(Object.keys(substrate).length === 0 ? {} : { substrate }),
                });
                const lines = [
                    result.exitCode === 0
                        ? `跑完 ${result.experiment}：exit=0，用时 ${String(result.wallSeconds)} 秒`
                        : `跑完 ${result.experiment}：exit=${String(result.exitCode)}${result.timedOut ? '（超时被杀）' : ''}，用时 ${String(result.wallSeconds)} 秒`,
                    `写入 experiments/${result.experiment}/run.yaml 的 machine 段（含退出码、用时、输入输出哈希）。`,
                    result.outputs.length === 0
                        ? '没有检测到新生成或更新的结果文件。请检查输出路径，不能沿用上次的数字。'
                        : `输出：${result.outputs.map((row) => row.path).join('、')}`,
                    result.stdout.trim() === '' ? '' : `stdout 尾部：\n${result.stdout.trim().split('\n').slice(-6).join('\n')}`,
                    result.stderr.trim() === '' ? '' : `stderr 尾部：\n${result.stderr.trim().split('\n').slice(-6).join('\n')}`,
                    result.exitCode !== 0 ? '命令失败，已记录在 run.yaml。' :
                        result.outputs.some(row => row.path.endsWith('/results.json')) ? '请核对结果和预注册，再写实验判决。' : '本次未记录新的 results.json，暂不判定。',
                ].filter((line) => line !== '');
                return textResult(lines.join('\n'));
            }
            catch (error) {
                if (error instanceof RunError)
                    return textResult(`Error: ${error.message}`);
                return textResult(`Error: ${error instanceof Error ? error.message : String(error)}`);
            }
        },
    }));
    host.register(defineTool({
        name: 'research_compile',
        description: 'Compile paper/main.tex (latexmk, or pdflatex/xelatex twice) and return the errors and the PDF size. Writes paper/main.pdf and records it.',
        parameters: {
            engine: { type: 'string', description: 'Force an engine; default is the first one installed.', enum: ['latexmk', 'pdflatex', 'xelatex', 'lualatex'] },
            timeout_seconds: { type: 'number', description: 'Default 180.' },
            ubuntu: { type: 'boolean', description: 'Windows only: compile with the specified TeX engine in WSL Ubuntu.' },
            project: { type: 'string', description: 'Registered project id.' },
            workspace: { type: 'string', description: 'DSH workspace id.' },
        },
        output: textOutput(),
        async execute(args) {
            // Compiling writes paper/main.pdf into a project, so it needs the same
            // permit as any other write: an armed skill, for that project.
            const session = host.sessionId();
            const armed = currentSkill(session);
            if (armed === undefined) {
                return textResult('Error: 编译要在 /ros-present <要求> 里做：先敲命令开出写许可，再让 AI 编译。');
            }
            if (armed === 'ros-review')
                return textResult('Error: /ros-review 只能写本轮评审报告。');
            if (armed === 'ros-save')
                return textResult('Error: /ros-save 只能保存交接。');
            if (isReadOnlySkill(armed)) {
                return textResult(`Error: ${armed} 是只读技能：这一回合只给建议，不写文件、不清退、不跑实验。要动手请另敲对应的 /ros-frame、/ros-prove 或 /ros-present。`);
            }
            const context = await host.target(args);
            const compileMismatch = permitProjectMismatch(currentPermit(session)?.project, context.entry.id, armed);
            if (compileMismatch !== undefined)
                return textResult(compileMismatch);
            const root = await rootOf(context.workspace, context.entry);
            if (currentAuthority(session) === 'maintain' || await readStage(root) !== 'present')
                return textResult('Error: 论文编译仅在成稿阶段的普通写入回合可用。');
            try {
                const result = await compileLatex({
                    root,
                    skill: armed,
                    ubuntu: args.ubuntu === true,
                    project: context.entry.id,
                    ...(typeof args.engine === 'string' ? { engine: args.engine } : {}),
                    ...(typeof args.timeout_seconds === 'number' ? { timeoutMs: args.timeout_seconds * 1000 } : {}),
                });
                const lines = [
                    result.ok
                        ? `编译成功：paper/main.pdf（${String(result.pdfBytes ?? 0)} bytes，engine=${result.engine}）`
                        : `编译失败：exit=${String(result.exitCode)}，engine=${result.engine}`,
                ];
                if (result.errors.length > 0) {
                    lines.push('错误：');
                    for (const error of result.errors)
                        lines.push(`- ${error}`);
                }
                if (!result.ok)
                    lines.push('日志尾部：', result.logTail);
                return textResult(lines.join('\n'));
            }
            catch (error) {
                return textResult(`Error: ${error instanceof Error ? error.message : String(error)}`);
            }
        },
    }));
}
