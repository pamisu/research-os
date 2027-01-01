/**
 * Session commands.
 *
 * A slash command handler runs in the host when the human presses enter, so a
 * model cannot invoke one. That is the whole trust story: the framework write
 * channel opens because a command handler ran, never because a message says so.
 *
 * The human-only handlers never borrow a model turn to collect a decision.
 */
import { requirements } from './requirements.js';
import { createHash, randomUUID } from 'node:crypto';
import { inspectRebuild, backupRebuild, rebuildSummary, refreshGuides } from '../kernel/rebuild.js';
import { lstat, mkdir, readFile, readdir, rename as renamePath, stat, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { dump, load } from 'js-yaml';
import { canonicalTarget } from '../policy/gate.js';
import { REGISTRY_DIR, assertRootAvailable, isProjectId, moveProject, normalizeProjectRoot, readProjectYaml, readRegistry, removeProject, writeRegistry, } from '../registry.js';
import { applyProject, checkAdoption, ensureProjectReadme, ensureScaffold, SCAFFOLD_DIRS, OTHER_INDEX, OTHER_README, scanProject, structureReport, } from '../adoption.js';
import { renameIdentity } from '../kernel/identity.js';
import { clearSelection, readSelection, writeSelection } from '../kernel/context.js';
import { handoffProgress } from '../kernel/handoff.js';
import { buildContext } from '../kernel/context.js';
import { LEGACY_REJECTIONS_PATH, LESSONS_PATH, LESSONS_TEMPLATE, RULINGS_PATH, RULINGS_TEMPLATE, isActiveRuling, readLessons } from '../kernel/records.js';
import { cardForPath } from '../kernel/cards.js';
import { canonicalYamlHash } from '../kernel/hash.js';
import { hasRegistry, setPaused, workspaceMode } from '../kernel/workspace-mode.js';
import { STAGE_LABELS, STAGES, StageError, backStage, isStage, legacyStageName, normalizeStage, passStage, readStage, } from '../kernel/stage.js';
import { appendEvent, readEvents } from '../kernel/ledger.js';
import { avoidFromRoute } from '../kernel/retire.js';
import { arm } from '../policy/active.js';
import { isReadOnlySkill } from '../kernel/capability.js';
export const STAGE_SKILLS = {
    frame: 'ros-frame',
    prove: 'ros-prove',
    present: 'ros-present',
};
/** Every command this plugin registers. */
export const COMMAND_NAMES = [
    'ros',
    'ros-frame',
    'ros-prove',
    'ros-present',
    'ros-review',
    'ros-save',
    'ros-check',
    'ros-pass',
    'ros-back',
    'ros-rule',
    'ros-add-rule',
    'ros-edit-rule',
    'ros-drop-rule',
    'ros-new',
    'ros-adopt',
    'ros-rebuild',
    'ros-rename',
    'ros-move',
    'ros-remove',
    'ros-project',
    'ros-next',
    'ros-enable',
    'ros-disable',
    'ros-doctor',
    'ros-use',
];
/**
 * The authority class every command arms, in one table.
 *
 * It used to be implicit: the skill name decided, and `STAGE_SKILLS` decided
 * which name a stage got. Totality is the point — a new command without a row
 * here is a compile error and a failing test, not a hole discovered later.
 *
 *   read      a turn that only answers, nothing may be written
 *   stage     the ordinary class: write what the current stage produces
 *   maintain  whole-project maintenance (`/ros-project adopt|rebuild`)
 *   human     no turn is armed; the handler itself is the action
 */
export const COMMAND_AUTHORITY = {
    ros: 'read',
    'ros-frame': 'stage',
    'ros-prove': 'stage',
    'ros-present': 'stage',
    'ros-review': 'stage',
    'ros-save': 'stage',
    'ros-check': 'read',
    'ros-pass': 'human',
    'ros-back': 'human',
    'ros-rule': 'read',
    'ros-add-rule': 'human',
    'ros-edit-rule': 'human',
    'ros-drop-rule': 'human',
    'ros-new': 'human',
    'ros-adopt': 'maintain',
    'ros-rebuild': 'maintain',
    'ros-rename': 'human',
    'ros-move': 'human',
    'ros-remove': 'human',
    'ros-project': 'maintain',
    'ros-next': 'read',
    'ros-enable': 'human',
    'ros-disable': 'human',
    'ros-doctor': 'human',
    'ros-use': 'human',
};
/** A navigation question can open only a read-only discussion. */
export function resolveRouterSkill(rawInput, _stage) {
    if (!rawInput.trim() || /交接|接手|进展|handoff|新会话/i.test(rawInput))
        return 'ros';
    // "查一下文风" is a read-only request about text already written. Routing it
    // to the stage skill would arm a turn that can rewrite the file; the human
    // asked for a diagnosis, not an edit.
    if (/文风|术语|通读|校对|措辞|读起来|读不下去|病句|style/i.test(rawInput))
        return 'ros-check';
    return 'ros-next';
}
/** Commands that arm the write channel; the human-authority ones do not. */
export const SKILL_COMMANDS = {
    'ros-frame': 'ros-frame',
    'ros-prove': 'ros-prove',
    'ros-present': 'ros-present',
    'ros-review': 'ros-review',
    'ros': 'ros',
    'ros-save': 'ros-save',
    'ros-next': 'ros-next',
    'ros-check': 'ros-check',
};
/**
 * The message that opens a turn.
 *
 * The human typed a command; this text is the model's instruction, so it is not
 * a human message. DSH renders a user-role message as a chat bubble only when
 * `source.kind === 'user'`, and everything else as a context row labelled by its
 * producer. `skill-invocation` is the built-in kind for "a skill was invoked and
 * its body came with it": the row shows the skill's name and the text stays one
 * expand away, instead of every command dumping its kernel facts into the
 * transcript. The shape is what `createUserMessage` builds, without pulling
 * `@deepseek-ai/dsh-llm` into the plugin's dependency list.
 */
function turnMessage(text, skill) {
    return {
        id: randomUUID(),
        role: 'user',
        content: [{ type: 'text', text }],
        source: { kind: 'skill-invocation', name: skill },
    };
}
/**
 * The instruction a skill command hands to the model.
 *
 * `brief` is the command's own fact packet, inserted between the kernel context
 * and the permission block. `/ros-project rebuild` uses it to hand over what the
 * kernel scanned: which files hold plan material, which hold data, what the gate
 * already calls missing. Facts come from code, the reading comes from the model.
 */
export function buildInstruction(skill, rawInput, context, brief) {
    const request = rawInput.trim();
    const readOnly = isReadOnlySkill(skill);
    const lines = [
        `[Research OS 会话命令] skill=${skill}`,
        request === '' ? 'human_says: (未附文字。按下方范围处理。)' : `human_says: ${request}`,
        '',
        '── 内核事实（不要重新提问，直接用它）──',
        context.text,
        '上述背景只用于核对。需要接续前次工作时调用 research_context 查交接，直接处理本次任务。除非本人要求查看进展或变化影响任务，不要重复汇报交接。',
        '',
        ...(brief === undefined ? [] : [brief, '']),
        '── 这一回合的权限 ──',
        ...(readOnly
            ? [
                '只读：这一回合不写合同文件、不跑实验、不清退、不改阶段；写工具会被内核拒绝。',
                '要动手，等这一回合结束后由人敲对应的 /ros-frame、/ros-prove、/ros-present 或 /ros-project。',
            ]
            : [
                `合同文件只能经 research_write_artifact 落盘，且 skill 参数必须是 "${skill}"；这一次许可只对项目 ${context.project.id} 有效，切项目后要重新发命令。`,
                '直接 write/edit/bash 写受控面（project.yaml、plan.md、claims、literature、comparisons、rulings、lessons、experiments、evidence、reviews、paper、ledger）会被拒绝。',
                'other/ 与项目外路径不受限：脚本、数据、临时产物随便写。',
            ]),
        '',
    ];
    if (skill === 'ros-next') {
        lines.push('问命令时给可复制的命令和理由。问研究方向时，按研究问题、实验结果（有数据才列）、为什么这样判断、下一步来讲。', '保留实验判决，找出尚未检验的解释和有希望的新设计。并列比较可选方向、预期差别和代价，说明推荐理由和什么结果会改变选择。由研究者决定。', '');
    }
    lines.push('── 这一次做多少 ──', skill === 'ros' ? '只读接手，核对交接、研究者要求和依据。报告发生了什么变化，不自动续做。'
        : skill === 'ros-save' ? '只保存 handoff.md，说明哪些已决定、哪些仍是建议。'
            : readOnly
                ? (skill === 'ros-next'
                    ? '回答一个问题：下一步做什么。用户点名只看某一件事就只回答那一件，不扩展到整段计划。'
                    : '只查被点名的文本：没点名就查当前阶段的主文件。查完给清单，不改文件，不扩展到研究内容。')
                : '人类可以只点名其中一步（例：/ros-frame 只做调研、/ros-prove 只写预注册、/ros-present 只改引言）。只做被点名的部分，不补没点名的产物；前置不够就照实说缺什么，别为凑齐而编。', ...(readOnly || skill === 'ros-save' ? [] : ['没有点名范围时，先询问本次目标，不能自行扩大任务。']), ...(readOnly ? [] : ['不管做多少，回复末尾写三行：这次写了什么、还缺什么、下一步（与 /ros-next 一致）。']), '', '── 停在人类处 ──', '阶段推进与回退是人类的动作：要前进请人类敲 /ros-pass，要撤回请人类敲 /ros-back <理由>。不要自己改 stage。', '方案不是阶段动作：任何阶段都能写 plan.md，版本由写入通道自动加一，不用回退；改完把 claims 按新版重签，证据保留原版本。', ...(skill === 'ros-save' ? [] : readOnly
        ? ['推荐里写到 /ros-pass、/ros-back、/ros-rule、/ros-project 时，只写给人敲，不要自己执行。']
        : ['这一轮改过合同文件时，收工前提醒人类敲 /ros-save 记一份交接，供以后按需查阅。']), '只认要求表中生效的本人原话。普通讨论、临时指令和设计选择不得升格为要求。/ros-rule 只读。新增须由本人输入 /ros-add-rule。');
    return lines.join('\n');
}
/** Split raw command input into a first token and the rest. */
function firstToken(raw) {
    const trimmed = raw.trim();
    if (trimmed === '')
        return { head: '', rest: '' };
    const match = /^(\S+)\s*([\s\S]*)$/.exec(trimmed);
    return match === null ? { head: trimmed, rest: '' } : { head: match[1], rest: match[2] ?? '' };
}
function pathAndTitle(input) {
    const quoted = /^("(?:[^"\\]|\\.)*")(?:\s+([\s\S]*))?$/.exec(input.trim());
    return quoted ? { head: JSON.parse(quoted[1]), rest: quoted[2] ?? '' } : firstToken(input);
}
function stageList() {
    return STAGES.join('|');
}
function today() {
    return new Date().toISOString().slice(0, 10);
}
async function existsFile(path) {
    try {
        return (await lstat(path)).isFile();
    }
    catch {
        return false;
    }
}
async function existsPath(path) {
    try {
        await lstat(path);
        return true;
    }
    catch {
        return false;
    }
}
// ── doctor's migration helpers ─────────────────────────────────────────────
// A project born under the seven-stage contract carries a stage name, a route
// card and no ledgers. Everything below is additive: nothing is deleted, and the
// old file stays readable next to the new one.
/**
 * Plan body sections `cards/frame-plan.yaml` prescribes, in order.
 *
 * Kept here because the rebuild brief has to name the sections the model must
 * fill; the *content* of each one is the model's job, not this file's.
 */
const PLAN_SECTION_TITLES = ['缺口', '洞察', '挑战与组件', '反例表', '对照', '判据与预算', '已知风险'];
/** Directories the rebuild brief lists, in the order a reader would open them. */
const REBUILD_SCAN_DIRS = [
    'method', 'decisions', 'literature', 'experiments', 'evidence',
    'claims', 'comparisons', 'paper', 'reviews', 'other',
];
/** Cap on files shown per directory: a brief, not a directory listing. */
const SCAN_FILE_LIMIT = 60;
/**
 * Ceiling on files enumerated per directory. Counting is cheap and the count is
 * a fact the model should not have to re-derive; naming five thousand is not, so
 * the display list is cut far below this.
 */
const SCAN_CEILING = 5000;
/** Every file under one directory, depth-first, sorted, capped. */
async function listFilesRecursive(dir, base, budget) {
    const found = [];
    let entries;
    try {
        entries = await readdir(dir, { withFileTypes: true });
    }
    catch {
        return found;
    }
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
        if (found.length >= budget)
            return found;
        const relative = base === '' ? entry.name : `${base}/${entry.name}`;
        if (entry.isDirectory()) {
            found.push(...await listFilesRecursive(resolve(dir, entry.name), relative, budget - found.length));
            continue;
        }
        if (!entry.isFile())
            continue;
        try {
            found.push({ path: relative, bytes: (await stat(resolve(dir, entry.name))).size });
        }
        catch {
            // a file that vanished mid-scan is not worth failing a rebuild over
        }
    }
    return found;
}
function humanSize(bytes) {
    if (bytes < 1024)
        return `${String(bytes)} B`;
    if (bytes < 1024 * 1024)
        return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
/** `a.md、b.md、…（另 12 个）` */
function nameList(files, limit) {
    const names = files.slice(0, limit).map((file) => file.path);
    const rest = files.length - names.length;
    return rest > 0 ? `${names.join('、')}…（另 ${String(rest)} 个）` : names.join('、');
}
/** Decision cards carry their type in the filename: `d-0008-prereg.yaml`. */
function decisionKinds(files) {
    const counts = new Map();
    for (const file of files) {
        const base = file.path.slice(file.path.lastIndexOf('/') + 1);
        const match = /^d-\d+-([a-z]+)\.ya?ml$/.exec(base);
        counts.set(match?.[1] ?? 'other', (counts.get(match?.[1] ?? 'other') ?? 0) + 1);
    }
    return [...counts.entries()].map(([kind, count]) => `${kind} ${String(count)}`).join('、');
}
/**
 * The fact packet `/ros-project rebuild` hands to the armed skill.
 *
 * This is the whole point of the command: the model cannot see the tree, the
 * model is expensive, and the kernel already knows every path. So the kernel
 * lists what is there, what the gate calls missing, and which stage may write
 * what — then the model decides how the pieces become a plan.
 *
 * It deliberately contains no draft text. A brief with a half-written plan
 * inside it turns the model into a formatter, which is the defect this command
 * had.
 */
async function rebuildBrief(root, context, unmapped) {
    const lines = [
        '── 重建清单（内核扫的；别重新 ls，也别猜）──',
        '步骤：references/ros-rebuild.md（这一回合是归位，不是从零立题）。',
    ];
    const rootFiles = (await listFilesRecursive(root, '', SCAN_CEILING)).filter((file) => !file.path.includes('/'));
    const inDirs = new Map();
    for (const dir of REBUILD_SCAN_DIRS) {
        inDirs.set(dir, await listFilesRecursive(resolve(root, dir), dir, SCAN_CEILING));
    }
    const all = [...rootFiles, ...[...inDirs.values()].flat()];
    const bytes = all.reduce((sum, file) => sum + file.bytes, 0);
    const capped = all.length >= SCAN_CEILING;
    lines.push(`体量：${String(all.length)} 个文件，${humanSize(bytes)}（扫的是下面列出的目录${capped ? '，数到上限为止' : ''}）`);
    const planned = rootFiles.filter((file) => file.path === 'route-card.md' || file.path === 'plan.md' || file.path === 'README.md');
    if (planned.length > 0) {
        lines.push(`根目录：${planned.map((file) => `${file.path}（${humanSize(file.bytes)}）`).join('、')}`);
    }
    for (const dir of REBUILD_SCAN_DIRS) {
        const files = inDirs.get(dir) ?? [];
        if (files.length === 0)
            continue;
        const detail = dir === 'decisions' ? `，类型：${decisionKinds(files)}` : '';
        lines.push(`${dir}/：${String(files.length)} 个文件（${humanSize(files.reduce((sum, file) => sum + file.bytes, 0))}）${detail}：${nameList(files, 6)}`);
    }
    if (rootFiles.some((file) => file.path === 'route-card.md')) {
        lines.push('route-card.md 是旧框架的方案文档：它是 plan.md 的前身，读它，但不要再造一份副本。');
    }
    if (unmapped.length > 0) {
        lines.push(`没有归处的文件（${String(unmapped.length)} 个，不许悄悄丢）：${unmapped.slice(0, 8).join('、')}${unmapped.length > 8 ? '…' : ''}`);
    }
    if (context === null) {
        lines.push('门禁：project.yaml 读不出来，先修它，这一回合只看内容不动结构。');
        return lines.join('\n');
    }
    lines.push(`本段可写（超出这个表的写入会被拒）：${context.capabilities.join('、')}`);
    // What "placed" means differs by stage, and the brief has to say it: a rebuild
    // that only knows how to write a plan turns a prove-stage project into a
    // half-filed one. The three lists below are the gate's own requirement tables
    // restated in the imperative.
    const stage = context.project.stage;
    if (stage === 'frame') {
        lines.push(`本段要交的 plan.md 七节，顺序固定：${PLAN_SECTION_TITLES.map((title, index) => `${String(index + 1)}. ${title}`).join('；')}`);
        lines.push('本段还要交：literature/survey.md、literature/novelty.md、claims/claims.yaml、comparisons/*.yaml（缺口与方法两格）。');
        lines.push('实证与成稿的产物在本段写不了：已经提前做好的会列在 later，不挡本段门禁；要动它们先由人 /ros-pass 进段。');
    }
    else if (stage === 'prove') {
        lines.push('本段要交：每个 experiments/<id>/ 的 prereg.yaml、results.json、verdict.md；evidence/frozen.yaml 每个可引用数字一行；comparisons 的「实验」格。');
        lines.push('plan.md 在实证段也能改：写它，版本由写入通道加一，不用回退；改完把 claims/claims.yaml 按新版重签，实验与证据保留原版本。');
        lines.push('预注册只能是 status: draft。跑完之后补的预注册写成 approved，等于把看过结果说成设计；门禁不会替你分辨，人会在评审时问。');
        lines.push('run.yaml 记录的是真跑过：命令、退码、耗时、输入输出哈希。没有这些就别造一份，把缺口写进清单。');
    }
    else {
        lines.push('本段要交：paper/main.tex、paper/claims-map.yaml（每条 claim 有节、每节有 claim）、reviews/<rN>/review.md、reviews/<rN>/responses.yaml（有评审就有回复）、paper/venue.yaml、paper/figures/*、comparisons 的「写作」格。');
        lines.push('正文里的每个数只能来自 evidence/frozen.yaml：表里没有的数，要么补进冻结表并写清来源，要么不写。');
        lines.push('plan.md、claims、experiments、evidence 本段也能写，改前两段的结论：只有门禁报错或证据逼着改时才动；改 plan.md 版本由写入通道加一。');
    }
    if (context.plan.version !== null) {
        lines.push(`plan.md 现在是 v${String(context.plan.version)}：版本由写入通道管，内容变了它自动加一，同内容重写不升版；claims 与立题文档要按新版重签。`);
    }
    const missing = [...new Set(context.gate.missing)];
    if (missing.length > 0)
        lines.push(`门禁现在缺：${missing.join('、')}`);
    const failed = context.gate.schemas.filter((item) => !item.ok);
    for (const row of failed.slice(0, 5))
        lines.push(`字段不合格：${row.path}：${row.errors.slice(0, 3).join('；')}`);
    if (context.gate.later.length > 0) {
        lines.push(`后续阶段的产物已经在（不挡本段，等进段再处理）：${context.gate.later.slice(0, 8).join('、')}`);
    }
    const uncovered = context.gate.comparisons.filter((slot) => !slot.covered);
    if (uncovered.length > 0)
        lines.push(`缺对照卡的位置：${uncovered.map((slot) => slot.at).join('、')}`);
    if (context.gate.audit.errors.length > 0) {
        lines.push(`核对已经报错（${String(context.gate.audit.errors.length)} 条，重建时一起修）：${context.gate.audit.errors.slice(0, 4).map((item) => item.code).join('、')}`);
    }
    return lines.join('\n');
}
/** What the rebuild turn is asked to do, in the human's voice. */
function rebuildRequest(id, verb) {
    return `${verb} ${id}：把已有内容按当前框架归位（不是从零立题，也不是重跑一遍流程）。`;
}
/**
 * Open the turn that does the part the kernel cannot: reading.
 *
 * `/ros-project rebuild` and `adopt` end here on purpose. Creating a directory
 * has one right answer and belongs in code; deciding which of four scattered
 * documents is the plan belongs to a model that read all four. The permit is
 * still opened by a human keystroke — the command runs in the host — so this
 * does not widen who may write, only what the writing turn is told.
 *
 * Returns the armed skill and the gate gaps, and takes the command's receipt as
 * input: the receipt is folded into the instruction so the transcript holds one
 * message instead of a print-out the model then repeats. On a project whose
 * `project.yaml` is unreadable the turn still opens: reading the mess is the
 * repair's first step.
 */
async function startRebuildTurn(invocation, workspace, entry, verb, unmapped, receipt = [], rewriteOnly = false) {
    let context = null;
    try {
        context = await buildContext(workspace, entry);
    }
    catch {
        context = null;
    }
    // Not a stage skill: the job is to reorganise the whole project, and the
    // stage skills are written for producing one stage. See docs/permission-model.md.
    const skill = 'ros-rebuild';
    const root = resolve(workspace.path, entry.root);
    // The receipt rides inside the turn instruction instead of being printed by
    // the command: one message in the transcript, the same one the model reads.
    // Two blocks said the same facts twice and the human had to scroll past both.
    const scanned = await rebuildBrief(root, context, unmapped);
    // The stage-scope line inside the brief is true for a stage turn and wrong for
    // this one: maintenance may write all three stages, restrained by provenance.
    // Saying only the stage scope would make the model skip artifacts it may carry.
    const maintenance = [
        '── 维护权限（比阶段高一档，别按上面那行「本段可写」自我设限）──',
        '三段合同产物都能写：当前阶段照常写；写实证段或成稿段的产物，每次给 rebuilt_from，指向项目里已存在的文件。',
        '禁止：跑实验、画图、改阶段、删项目文件。走不通的路线用 research_retire 清退，先写教训。',
    ].join('\n');
    const blocks = [];
    if (receipt.length > 0)
        blocks.push(['── 回执（内核这一半，已落盘）──', ...receipt].join('\n'));
    // Permission first, scan after: the scan is twenty lines of file names, and a
    // reader that stops early reads the stage scope line and never learns that
    // this turn may write all three stages.
    blocks.push(maintenance, scanned);
    const brief = rewriteOnly ? blocks[0] + '\n仅整理现有研究文稿。实验及证据材料只读。' : blocks.join('\n\n');
    const instruction = context === null
        ? [
            `[Research OS 会话命令] skill=${skill}`,
            `human_says: ${rebuildRequest(entry.id, verb)}`,
            '',
            brief,
            '',
            `合同文件只能经 research_write_artifact 落盘，且 skill 参数必须是 "${skill}"。`,
            '这一轮读完就在回复末尾报三行：这次写了什么、还缺什么、下一步。',
        ].join('\n')
        : buildInstruction(skill, rebuildRequest(entry.id, verb), context, brief);
    arm(invocation.agent.id, skill, entry.id, 'maintain', rewriteOnly);
    await appendEvent(root, {
        type: 'skill.start',
        actor: 'ai',
        project: entry.id,
        skill,
        data: { kind: 'primary', stage: context?.project.stage ?? 'frame', via: `/ros-project ${verb === '重建' ? 'rebuild' : 'adopt'}` },
    }).catch(() => undefined);
    invocation.agent.followup(turnMessage(instruction, skill));
    return { skill, missing: context === null ? [] : [...new Set(context.gate.missing)] };
}
/** Rewrite a legacy stage name in `project.yaml`; returns what changed. */
async function migrateStageName(root) {
    const legacy = await legacyStageName(root);
    if (legacy === undefined)
        return undefined;
    const stage = normalizeStage(legacy);
    if (stage === undefined)
        return undefined;
    const yaml = await readProjectYaml(root);
    if (yaml === null)
        return undefined;
    await writeFile(resolve(root, 'project.yaml'), dump({ ...yaml, stage, updated: today() }, { lineWidth: 120 }), 'utf8');
    return `${legacy} → ${stage}`;
}
/** Create the two ledgers from their templates when they are missing. */
async function ensureLedgers(root, project) {
    const created = [];
    const templates = [
        [RULINGS_PATH, RULINGS_TEMPLATE],
        [LESSONS_PATH, LESSONS_TEMPLATE],
    ];
    for (const [relative, template] of templates) {
        const file = resolve(root, relative);
        if (await existsFile(file))
            continue;
        await mkdir(dirname(file), { recursive: true });
        await writeFile(file, template.replace('{{project}}', project).replace('{{date}}', today()), 'utf8');
        created.push(relative);
    }
    return created;
}
/**
 * Repair what the framework owns and migrate what an older framework left.
 *
 * This is the writing half. `/ros-doctor` previews the same list without touching
 * anything (`previewProjectRepairs`), so the two commands can never disagree
 * about what a rebuild would do: one says it, the other does it.
 *
 * Additive on purpose: directories and empty ledgers are created, a legacy stage
 * name is written forward. `plan.md` is not generated here, not even as a
 * skeleton: the old version of this function did that and produced a plan made
 * of 「待补」. No conclusion file is rewritten and nothing is deleted.
 */
async function repairProjectFiles(root, id, title) {
    const before = (await structureReport(root)).missing;
    await ensureScaffold(root, { id, title });
    await ensureProjectReadme(root);
    const after = (await structureReport(root)).missing;
    const fixed = before.filter((item) => !after.includes(item));
    // Migration comes after the scaffold: a scaffold that just created
    // project.yaml must not be overwritten by a stage rewrite read from before.
    const migration = [];
    const stageMoved = await migrateStageName(root);
    if (stageMoved !== undefined)
        migration.push(`阶段名：${stageMoved}（已写回 project.yaml）`);
    const lessonsMoved = await migrateLessons(root, id);
    if (lessonsMoved !== undefined)
        migration.push(lessonsMoved);
    for (const relative of await ensureLedgers(root, id))
        migration.push(`${relative}：按模板建了空账`);
    return { fixed, after, migration };
}
/**
 * What `repairProjectFiles` would do, without doing it.
 *
 * `/ros-doctor` is the read-only half of the pair: it lists the repairs so the
 * human can decide, and `/ros-project rebuild` is the command that writes. The
 * two must answer the same question, which is why both live next to each other.
 */
async function previewProjectRepairs(root) {
    const missing = (await structureReport(root)).missing;
    const actions = [];
    if (missing.length > 0)
        actions.push(`补固定目录与清单：${missing.join('、')}`);
    if (!(await existsFile(resolve(root, 'README.md'))))
        actions.push('写项目 README.md（每个目录放什么、谁能改）');
    const legacy = await legacyStageName(root);
    if (legacy !== undefined) {
        const stage = normalizeStage(legacy);
        if (stage !== undefined)
            actions.push(`阶段名写回：${legacy} → ${stage}`);
    }
    const planExists = await existsFile(resolve(root, 'plan.md'));
    if (!planExists && await existsFile(resolve(root, 'route-card.md'))) {
        actions.push('plan.md：由重建回合读 route-card.md 与既有材料写（内核不再生成占位骨架）');
    }
    if (!(await existsFile(resolve(root, LESSONS_PATH)))) {
        if (await existsFile(resolve(root, LEGACY_REJECTIONS_PATH))) {
            const read = await readLessons(root);
            actions.push(`lessons/lessons.yaml：从旧否决账迁移 ${String(read.lessons.length)} 条（保留原件）`);
        }
        else {
            actions.push('lessons/lessons.yaml：按模板建空账');
        }
    }
    if (!(await existsFile(resolve(root, RULINGS_PATH))))
        actions.push('rulings/rulings.yaml：按模板建空账');
    return { missing, actions };
}
async function migrateLessons(root, project, preview = false) {
    const target = resolve(root, LESSONS_PATH);
    if (await existsFile(target))
        return undefined;
    const legacy = resolve(root, LEGACY_REJECTIONS_PATH);
    if (!(await existsFile(legacy)))
        return undefined;
    const read = await readLessons(root);
    const original = load(await readFile(legacy, 'utf8'));
    if (!read.legacy || read.parseErrors || !Array.isArray(original?.rejections) ||
        original.rejections.length !== read.lessons.length)
        throw Error('旧否决账有无法识别的记录，已保留原件，未生成教训账。');
    if (preview)
        return;
    const entries = read.lessons.map((lesson) => ({
        id: lesson.id,
        route: lesson.route,
        why: lesson.why,
        cite: lesson.cite,
        revive_if: lesson.reviveIf,
        // Without this the audit reports `lesson.avoid.missing` on a ledger the
        // human never edited: the migration produced a field the new rule requires.
        avoid: avoidFromRoute(lesson.route),
        salvaged: [],
        ...(lesson.at === undefined ? {} : { at: lesson.at }),
    }));
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, dump({ version: 1, project, lessons: entries }, { lineWidth: 120 }), { encoding: 'utf8', flag: 'wx' });
    const debt = entries.filter((entry) => entry.cite === '').length;
    return `${LESSONS_PATH}：从旧否决账复制 ${String(entries.length)} 条（保留原件）${debt === 0 ? '' : `；其中 ${String(debt)} 条没有 cite，要补上它死于哪份证据`}`;
}
// Explicit, repeatable update path. Never start a maintenance turn, change
// lifecycle, infer a missing stage, or let research debt trigger a rewrite.
async function adaptProject(root, entry) {
    if (entry.lifecycle !== 'active' || entry.archived)
        throw Error('请先核对项目接管状态。');
    const files = ['project.yaml', 'README.md', OTHER_INDEX, OTHER_README, RULINGS_PATH, LESSONS_PATH,
        LEGACY_REJECTIONS_PATH, 'ledger/events.jsonl'];
    const missing = [];
    for (const name of [...SCAFFOLD_DIRS, ...files]) {
        const path = resolve(root, name);
        const info = await lstat(path).catch((e) => {
            if (e.code !== 'ENOENT')
                throw e;
            return null;
        });
        if (canonicalTarget(path) !== path || (info && (info.isSymbolicLink() ||
            (files.includes(name) ? !info.isFile() || info.nlink !== 1 : !info.isDirectory()))))
            throw Error('适配已停止，请核对路径 ' + name);
        if (!info && name !== LEGACY_REJECTIONS_PATH && name !== 'ledger/events.jsonl')
            missing.push(name);
    }
    const meta = await readProjectYaml(root);
    const stage = typeof meta?.stage === 'string' ? normalizeStage(meta.stage) : undefined;
    if (!stage || meta?.id !== entry.id)
        throw Error('项目编号或阶段不明，未适配。请先核对 project.yaml。');
    const status = entry.id + ' · ' + STAGE_LABELS[stage] + ' · /' + STAGE_SKILLS[stage];
    if (!missing.length && meta.stage === stage)
        return { kind: 'success', text: status + '。结构已兼容，无需重建。' };
    if (missing.includes(LESSONS_PATH))
        await migrateLessons(root, entry.id, true);
    const result = await repairProjectFiles(root, entry.id, entry.title ?? entry.id);
    if (result.after.length)
        throw Error('仍缺少 ' + result.after.join('、') + '。请核对已完成的修复。');
    const changes = [...missing, ...result.migration];
    await appendEvent(root, { type: 'project.adapt', actor: 'human', project: entry.id, data: { changes } });
    return { kind: 'success', text: status + '。已适配 ' + changes.join('、') + '。未改研究正文或推进阶段。' };
}
/**
 * Artifacts whose last write was judged by a card that has since changed.
 *
 * The ledger records the card hash at write time, so "it passed yesterday and
 * fails today" has a name: the rules moved.
 */
async function staleCardArtifacts(root) {
    const events = await readEvents(root, 4000);
    const judged = new Map();
    for (const event of events.events) {
        if (event.type !== 'artifact.write')
            continue;
        const path = Array.isArray(event.generated) ? event.generated[0] : undefined;
        const data = event.data !== null && typeof event.data === 'object' ? event.data : {};
        const hash = data.cardHash;
        if (typeof path === 'string' && typeof hash === 'string')
            judged.set(path, hash);
    }
    const stale = [];
    for (const [path, hash] of judged) {
        const card = cardForPath(path);
        if (card === undefined)
            continue;
        if (canonicalYamlHash(card) !== hash)
            stale.push(path);
    }
    return stale.sort();
}
/**
 * What a skill command says in a workspace that never registered a project.
 *
 * The plugin is installed profile-wide, so `/ros-next` exists everywhere; in an
 * ordinary folder it should say what to do instead of "还没有登记科研项目" with no
 * next step. An error kind is right here — a human typed the command — but the
 * text has to point somewhere.
 */
const NO_PROJECT_TEXT = [
    '这个工作区还没有科研项目，框架不会在这里启动（什么也没改）。',
    '输入 /ros-new 新建，已有目录请用 /ros-adopt。',
    '如果这个目录只做别的研究，忽略这条就行。',
].join('\n');
/**
 * "There are none" and "there are several" need opposite instructions. The
 * resolver already knows which; the command layer used to collapse both into
 * "还没有项目", which reads as if the projects had vanished.
 */
function targetErrorText(error) {
    const reason = typeof error?.code === 'string'
        ? error.code
        : '';
    if (reason === 'ambiguous-project') {
        return [
            error instanceof Error ? error.message : String(error),
            '选完再敲命令；AI 不会替你猜，也不会把一个项目的结论写进另一个。',
        ].join('\n');
    }
    return NO_PROJECT_TEXT;
}
const navigation = [
    '科研工作　立题 /ros-frame　实证 /ros-prove　成稿 /ros-present　评审 /ros-review　文字检查 /ros-check',
    '日常会话　只读接手 /ros　讨论下一步 /ros-next　保存交接 /ros-save',
    '研究者要求　查看 /ros-rule　新增 /ros-add-rule　修改 /ros-edit-rule　撤回 /ros-drop-rule',
    '阶段　推进 /ros-pass　回退 /ros-back',
    '项目　列表 /ros-project　切换 /ros-use　新建 /ros-new　接管 /ros-adopt　更新后 /ros-rebuild 适配',
    '管理　改名 /ros-rename　搬迁 /ros-move　删除 /ros-remove　体检 /ros-doctor　暂停 /ros-disable　恢复 /ros-enable',
].join('\n');
function questions(invocation) {
    return async (question, choices) => {
        const { ask, signal } = invocation;
        if (!ask)
            throw Error('当前会话不支持本人输入，请在支持提问的会话中操作。未修改。');
        signal?.throwIfAborted();
        const answer = await ask(question, choices);
        signal?.throwIfAborted();
        if (!answer.trim() || (choices && !choices.includes(answer)))
            throw Error('未收到有效选择，未修改。');
        return answer;
    };
}
export function registerCommands(registry, host) {
    const disposers = [];
    const skillCommand = (name, skill, description, hint) => {
        disposers.push(registry.register({
            name,
            description,
            input: { hint },
            async handler(invocation) {
                if (name === 'ros' && !invocation.rawInput.trim()) {
                    const selected = await host.resolveTarget(invocation.agent.id).catch(() => null);
                    if (!selected)
                        return { kind: 'success', text: '请选择项目\n' + navigation };
                    const context = await buildContext(selected.workspace, selected.entry);
                    const { project, plan, handoff } = context;
                    const progress = handoff && handoffProgress(handoff.text)?.trim().replace(/\s+/g, ' ').slice(0, 280);
                    return { kind: 'success', text: [
                            project.title + ' · ' + STAGE_LABELS[project.stage] + (plan.version ? ' · v' + plan.version : ''),
                            progress ? '上次进展：' + progress : '暂无可读交接。',
                            handoff?.stale ? '交接已落后，先核对当前方案与证据。' : '',
                            '当前任务 /' + STAGE_SKILLS[project.stage] + '　讨论 /ros-next　保存 /ros-save　全部命令 /ros 帮助',
                        ].filter(Boolean).join('\n') };
                }
                if (name === 'ros' && /^(帮助|命令|help)$/.test(invocation.rawInput.trim()))
                    return { kind: 'success', text: navigation };
                let target;
                try {
                    target = await host.resolveTarget(invocation.agent.id);
                }
                catch (error) {
                    return { kind: 'error', text: targetErrorText(error) };
                }
                const context = await buildContext(target.workspace, target.entry, name);
                // Navigation may start a read-only discussion, never a stage turn.
                const armed = name === 'ros'
                    ? resolveRouterSkill(invocation.rawInput, context.project.stage)
                    : skill;
                arm(invocation.agent.id, armed, target.entry.id, COMMAND_AUTHORITY[name] === 'maintain' ? 'maintain' : 'stage');
                if (!isReadOnlySkill(armed))
                    await appendEvent(target.root, {
                        type: 'skill.start',
                        actor: 'ai',
                        project: target.entry.id,
                        skill: armed,
                        data: { kind: 'primary', stage: context.project.stage, via: `/${name}` },
                    }).catch(() => undefined);
                invocation.agent.followup(turnMessage(buildInstruction(armed, invocation.rawInput, context), armed));
                const routed = armed === skill ? '' : '（只读导航）';
                const write = armed === 'ros-save' ? '仅保存交接。' : isReadOnlySkill(armed)
                    ? '这一回合只读：不写合同文件，只按格式回答。'
                    : '这一回合内可写合同文件。';
                return {
                    kind: 'success',
                    text: `${armed} 已启动${routed}（${target.entry.title || target.entry.id} · ${STAGE_LABELS[context.project.stage]}）。${write}`,
                };
            },
        }));
    };
    skillCommand('ros', 'ros', '只读查看进展与阶段。输入 /ros 帮助 查看命令。', '你的要求（自然语言）');
    for (const stage of STAGES) {
        const skill = STAGE_SKILLS[stage];
        skillCommand(skill, skill, `${STAGE_LABELS[stage]}阶段的技能。`, '你的要求（自然语言）');
    }
    skillCommand('ros-review', 'ros-review', '跨阶段反方评审：claim-evidence 链、引用、复现。', '要审的对象（自然语言）');
    skillCommand('ros-save', 'ros-save', '保存本轮交接，只能写交接。', '需要记录的内容（可省略）');
    skillCommand('ros-next', 'ros-next', '只读讨论下一步。可以问操作命令，也可以比较研究方向。', '你的问题（自然语言，可以省略）');
    skillCommand('ros-check', 'ros-check', '人读的文字体检：文风、术语、句长。默认只跑确定性检查，人说“逐句”才起子智能体；只出清单，不改文件。', '要查的文件或文本（可省略）');
    /**
     * Switch the project this session acts on.
     *
     * The sidebar dropdown does the same thing with a mouse; a command matters for
     * the case the dropdown cannot serve: several projects in flight, one of them
     * driven from the keyboard. Switching writes view state only — no file, stage
     * or ruling moves — so it is safe to do between any two commands.
     */
    const useCommand = {
        name: 'ros-use',
        description: '切换项目。留空选择，或输入项目名称。',
        input: { hint: '项目名称（可省略）' },
        async handler(invocation) {
            const workspace = await host.resolveWorkspace(invocation.agent.id);
            if (!hasRegistry(workspace.path)) {
                return {
                    kind: 'success',
                    text: [
                        '模式：未启用（这个工作区还没有科研项目，没有可切换的）',
                        '开始：/ros-new 或 /ros-adopt',
                    ].join('\n'),
                };
            }
            const read = await readRegistry(workspace.path);
            const active = read.entries.filter((entry) => entry.archived !== true);
            if (active.length === 0)
                return { kind: 'error', text: NO_PROJECT_TEXT };
            const head = invocation.rawInput.trim();
            let selected;
            if (!head && invocation.ask) {
                const labels = active.map(item => (item.title || item.id) + ' · ' + item.root);
                try {
                    const answer = await questions(invocation)('请选择要切换的项目。', ['取消', ...labels]);
                    const index = labels.indexOf(answer);
                    if (index < 0)
                        return { kind: 'success', text: '未切换项目。' };
                    selected = active[index];
                }
                catch (e) {
                    return { kind: 'error', text: errorText(e) };
                }
            }
            if (!selected && head === '') {
                const selection = await readSelection(workspace.path);
                const lines = ['本工作区的科研项目（▶ = 当前）：'];
                for (const entry of active) {
                    let row = `  ${entry.id === selection?.project ? '▶' : ' '} ${entry.title || entry.id}  ·  ${entry.root}`;
                    try {
                        const stage = await readStage((await normalizeProjectRoot(workspace.path, entry.root)).absolute);
                        row += `  · ${STAGE_LABELS[stage]}`;
                    }
                    catch {
                        row += '  · 目录不可读';
                    }
                    lines.push(row);
                }
                lines.push(active.length === 1
                    ? '只有一个项目，命令本来就作用在它身上。'
                    : '切换项目请用 /ros-use');
                return { kind: 'success', text: lines.join('\n') };
            }
            const matches = active.filter(item => item.id === head || item.title === head);
            const entry = selected ?? (matches.length === 1 ? matches[0] : undefined);
            if (entry === undefined) {
                return {
                    kind: 'error',
                    text: [
                        matches.length ? '项目名称重复，请按目录选择。' : `没有这个项目：${head}`,
                        `可选：${active.map((item) => item.title || item.id).join('、')}`,
                        '用 /ros-use 不带参数可以看到每个项目现在到哪一步。',
                    ].join('\n'),
                };
            }
            await writeSelection(workspace.path, entry.id);
            const target = { workspace, entry, root: (await normalizeProjectRoot(workspace.path, entry.root)).absolute };
            const context = await buildContext(target.workspace, target.entry);
            const lines = [
                `已切换到 ${entry.title || entry.id}（${entry.root}）`,
                `当前处于${context.gate.label}阶段，${context.gate.pass ? '已满足推进条件' : '还有待完成的事项'}。`,
                context.plan.version === null ? '方案：plan.md 还没有 version' : `方案：plan.md v${String(context.plan.version)}`,
                `账目：生效要求 ${String(context.rulings.rulings.filter(isActiveRuling).length)} 条、教训 ${String(context.lessons.lessons.length)} 条`,
                `下一步：/${context.next.skill} <你的要求>（${context.next.label}）`,
                '切换只改“看哪个项目”，不动任何文件；下一条命令就作用在它身上。',
            ];
            return { kind: 'success', text: lines.join('\n') };
        },
    };
    disposers.push(registry.register(useCommand));
    /**
     * The read-only half of the repair pair: report, do not touch.
     *
     * Doctor used to write. Making it report-only is what keeps the one command a
     * person runs to "see what is wrong" free of side effects; the writing half is
     * `/ros-project rebuild`, which reuses the same list. Everything here is a
     * read: structure, stage name, plan skeleton, legacy ledgers, the gate and the
     * audit.
     */
    const doctorCommand = {
        name: 'ros-doctor',
        description: '体检（只查不改）：骨架缺什么、旧阶段名与旧账会怎么迁、门禁缺什么、哪些产物待重签、哪些证据基于旧版方案。要修复请用 /ros-rebuild。',
        async handler(invocation) {
            const workspace = await host.resolveWorkspace(invocation.agent.id);
            if (!hasRegistry(workspace.path)) {
                return {
                    kind: 'success',
                    text: [
                        '模式：未启用（这个工作区还没有科研项目，没有可体检的东西）',
                        '开始：/ros-new 或 /ros-adopt',
                    ].join('\n'),
                };
            }
            let target;
            try {
                target = await host.resolveTarget(invocation.agent.id);
            }
            catch (error) {
                return { kind: 'error', text: targetErrorText(error) };
            }
            const root = target.root;
            const preview = await previewProjectRepairs(root);
            const context = await buildContext(target.workspace, target.entry);
            const mode = workspaceMode(target.workspace.path);
            const failedSchemas = context.gate.schemas.filter((item) => !item.ok);
            const lines = [
                `project: ${context.project.id}（${context.project.title}）· 目录 ${context.project.root}`,
                mode === 'paused' ? '模式：已暂停（体检照常，写入拦截仍然关着）' : '模式：启用中',
                preview.missing.length === 0 ? '骨架：完好' : `骨架：缺 ${String(preview.missing.length)} 项（${preview.missing.join('、')}）`,
                `阶段：${context.project.stage}（${context.gate.label}）· gate=${context.gate.pass ? 'pass' : 'blocked'}`,
                `方案：${context.plan.version === null ? 'plan.md 还没有 version' : `plan.md v${String(context.plan.version)}`}`,
                preview.actions.length === 0
                    ? '可修：没有要修的结构与账'
                    : `可修（用 /ros-rebuild 预览后选择范围）：`,
                ...preview.actions.map((item) => `  - ${item}`),
            ];
            if (await existsPath(resolve(root, 'decisions'))) {
                lines.push('decisions/ 还在，但决策卡已经不用了：保留只读，可以自己删');
            }
            const missing = [...new Set(context.gate.missing)];
            if (missing.length > 0)
                lines.push(`缺产物：${missing.join('、')}`);
            if (failedSchemas.length > 0) {
                lines.push(`要补字段（${String(failedSchemas.length)} 个文件）：`);
                for (const row of failedSchemas.slice(0, 6))
                    lines.push(`  - ${row.path}: ${row.errors.slice(0, 3).join('；')}`);
            }
            const auditErrors = context.gate.audit.errors;
            if (auditErrors.length > 0) {
                lines.push(`核对错误（${String(auditErrors.length)} 条，结构修不了）：`);
                for (const issue of auditErrors.slice(0, 6))
                    lines.push(`  - ${issue.code}：${issue.message}`);
                if (auditErrors.length > 6)
                    lines.push(`  - 另有 ${String(auditErrors.length - 6)} 条`);
            }
            const cardDrift = await staleCardArtifacts(root);
            if (cardDrift.length > 0) {
                lines.push(`规则变过：这些产物是用旧版写作卡判的，按新卡重读再决定是否重写：${cardDrift.join('、')}`);
            }
            const uncovered = context.gate.comparisons.filter((slot) => !slot.covered);
            if (uncovered.length > 0)
                lines.push(`缺对照（每格要有同类工作的原文依据）：${uncovered.map((slot) => slot.at).join('、')}`);
            if (context.gate.stale.length > 0) {
                lines.push(`待重签：${context.gate.stale.map((item) => `${item.path}（基于 v${item.basedOn === null ? '?' : String(item.basedOn)}，方案已到 v${String(item.current)}）`).join('、')}`);
            }
            lines.push(`核对：${String(auditErrors.length)} 个错误，${String(context.gate.audit.warnings.length)} 条提醒`);
            for (const row of auditErrors.slice(0, 5))
                lines.push(`  - ${row.code}: ${row.message}`);
            lines.push('只查不改：这份报告没有动任何文件。结构上的问题用 /ros-rebuild 选择只修复结构；内容上的问题回对应段。');
            lines.push(`下一步：/${context.next.skill} <你的要求>（${context.next.label}）`);
            return { kind: 'success', text: lines.join('\n') };
        },
    };
    disposers.push(registry.register(doctorCommand));
    /**
     * Pause and resume are one file, so both are one keystroke and neither needs a
     * restart: the gate and the prompt provider read the marker on every call.
     * Pausing keeps every contract on disk — it only stops enforcing them, which is
     * what "let me edit these files by hand for a while" needs.
     *
     * Two commands rather than one with a verb: each does exactly one thing, and
     * the description in the command palette says which state it switches to.
     */
    const modeCommand = (name, paused) => {
        disposers.push(registry.register({
            name,
            description: paused
                ? '暂停本工作区的框架：不拦写入、不注提示词，项目与文件全部保留。'
                : '恢复本工作区的框架：重新开始拦截与提示词注入。',
            async handler(invocation) {
                const workspace = await host.resolveWorkspace(invocation.agent.id);
                if (!hasRegistry(workspace.path)) {
                    return {
                        kind: 'error',
                        text: '这个工作区还没有科研项目，框架本来就没在管事。\n要开始：/ros-new 或 /ros-adopt',
                    };
                }
                // Projects created before the explanation existed get it now, which is
                // exactly when the model would otherwise read the folders cold.
                const read = await readRegistry(workspace.path);
                for (const entry of read.entries) {
                    try {
                        const info = await normalizeProjectRoot(workspace.path, entry.root);
                        await ensureProjectReadme(info.absolute);
                    }
                    catch {
                        // a broken root is not a reason to refuse the switch
                    }
                }
                const mode = await setPaused(workspace.path, paused);
                if (mode === 'unjoined') {
                    return { kind: 'error', text: '这个工作区没有登记表，无法切换模式。' };
                }
                return {
                    kind: 'success',
                    text: paused
                        ? '已暂停：这个工作区不再拦写入、不再注入提示词。项目、文件、裁决都还在；\n下一步：手工改完文件后 /ros-enable 恢复。'
                        : '已恢复：拦截与提示词重新生效。',
                };
            },
        }));
    };
    modeCommand('ros-disable', true);
    modeCommand('ros-enable', false);
    /**
     * The forward human action: pass the current stage.
     *
     * The gate is the whole content of this command. A pass that fails must show
     * what the kernel saw — the same words `describeGate` builds — because the
     * human's next keystroke depends on knowing whether the missing thing is a file
     * or a sentence.
     */
    disposers.push(registry.register({
        name: 'ros-pass',
        description: `/ros-pass [${stageList()}]：人类通过当前阶段；本段手续不全会被拒绝。`,
        input: { hint: '目标阶段（可省略，默认下一段）' },
        async handler(invocation) {
            let target;
            try {
                target = await host.resolveTarget(invocation.agent.id);
            }
            catch (error) {
                return { kind: 'error', text: targetErrorText(error) };
            }
            const head = invocation.rawInput.trim();
            if (head && !isStage(head))
                return { kind: 'error', text: '未识别目标阶段。推进到下一阶段请只输入 /ros-pass。' };
            const to = isStage(head) ? head : undefined;
            try {
                const result = await passStage(target.root, {
                    project: target.entry.id,
                    ...(to === undefined ? {} : { to }),
                    actor: 'human',
                    skill: 'ros-pass',
                });
                return {
                    kind: 'success',
                    text: [
                        `${STAGE_LABELS[result.from]}手续齐全，已通过 → ${STAGE_LABELS[result.to]}`,
                        `已写入 project.yaml 与 ledger（actor=human）。`,
                        `下一步：/${STAGE_SKILLS[result.to]} <你的要求>`,
                    ].join('\n'),
                };
            }
            catch (error) {
                if (error instanceof StageError) {
                    return {
                        kind: 'error',
                        text: [
                            error.message,
                            '',
                            error.gate === undefined ? '' : '补齐上面这些再让人敲一次 /ros-pass；门禁只看当前阶段自己的产物。',
                        ].filter((line) => line !== '').join('\n'),
                    };
                }
                return { kind: 'error', text: error instanceof Error ? error.message : String(error) };
            }
        },
    }));
    /**
     * The backward human action: roll the current stage back, with a reason.
     *
     * Keep the reason in the stage event. Only a dedicated human command creates a requirement.
     */
    disposers.push(registry.register({
        name: 'ros-back',
        description: '人类回退阶段：/ros-back <理由>。只移动阶段，不改方案版本；理由必填，原话记入 stage.back。',
        input: { hint: '为什么撤回这一段（必填，会逐字记录）' },
        async handler(invocation) {
            let reason = invocation.rawInput.trim();
            if (!reason && invocation.ask) {
                try {
                    reason = (await questions(invocation)('为什么回退阶段？理由只记入本次阶段事件。')).trim();
                }
                catch (e) {
                    return { kind: 'error', text: errorText(e) };
                }
            }
            if (reason === '') {
                return {
                    kind: 'error',
                    text: [
                        '用法：/ros-back <理由>',
                        '理由必填：人为什么撤回这一段。原话记入 stage.back。',
                    ].join('\n'),
                };
            }
            let target;
            try {
                target = await host.resolveTarget(invocation.agent.id);
            }
            catch (error) {
                return { kind: 'error', text: targetErrorText(error) };
            }
            try {
                const result = await backStage(target.root, { project: target.entry.id, reason, actor: 'human' });
                const planLine = '方案版本没有变：回退只移动阶段。要改方案就在新阶段的命令里直接写 plan.md，版本由写入通道加一';
                return {
                    kind: 'success',
                    text: [
                        `${STAGE_LABELS[result.from]} → ${STAGE_LABELS[result.to]}（回退）`,
                        planLine,
                        ...result.warnings.map((item) => `warning: ${item}`),
                        `下一步：/${STAGE_SKILLS[result.to]} <你的要求>`,
                    ].join('\n'),
                };
            }
            catch (error) {
                if (error instanceof StageError)
                    return { kind: 'error', text: error.message };
                return { kind: 'error', text: error instanceof Error ? error.message : String(error) };
            }
        },
    }));
    for (const [name, description] of [
        ['ros-rule', '只读查看研究者要求。可输入“历史”查看变更。'],
        ['ros-add-rule', '留空由 AI 汇总候选并请本人确认，或直接附上要求，每行一条。'],
        ['ros-edit-rule', '选择要求原文，修改并确认。旧版本保留。'],
        ['ros-drop-rule', '选择要求原文并说明撤回原因。'],
    ]) {
        disposers.push(registry.register({
            name, description, input: { hint: description },
            async handler(invocation) {
                try {
                    const target = await host.resolveTarget(invocation.agent.id);
                    if (name === 'ros-add-rule' && !invocation.rawInput.trim() && host.prepareRules && invocation.ask && !invocation.reviewed) {
                        host.prepareRules(invocation, target);
                        invocation.agent.followup(turnMessage('根据当前讨论，逐条整理本人明确想登记的研究要求，保留范围，不引入额外条件。用 research_propose_requirements 提交候选，等本人一次确认。不确定先问，拒绝或取消后停止。不要修改其他文件。', name));
                        return { kind: 'success', text: '正在整理候选要求，确认前不会写入。' };
                    }
                    const literal = invocation.rawInput.trim();
                    const text = await requirements(target, name, name === 'ros-add-rule' && literal === '手动填写' ? '' : literal, questions(invocation), invocation.reviewed);
                    return { kind: 'success', text };
                }
                catch (e) {
                    return { kind: 'error', text: errorText(e) };
                }
            },
        }));
    }
    // ── the identity verbs: adopt / rename / move / rebuild ───────────────────
    // These four change where a project lives, what it is called, or whether an
    // older project matches today's scaffold. They are human actions like `new`
    // and `remove`, for the same reason: the id is shared by the registry, the
    // ledger and every `project:` field, so a half-applied change is how a project
    // becomes unreadable. Every verb reports what it touched and what it left.
    const usage = [
        '用法：/ros-project new <id> <目录> [标题]        建新项目（目录不存在或为空）',
        '      /ros-project adopt <id> <目录> [标题]      接管已有目录（骨架、other/ 盘点、阶段名迁移）',
        '      /ros-project rename <旧id> <新id> [标题]   改 id 与标题（登记表、project.yaml、各 project: 字段）',
        '      /ros-project move <id> <新目录>            搬目录（登记表跟着改，文件内容不动）',
        '      /ros-project rebuild [id]                  按当前框架重建（内核补骨架与账，模型读内容并归位）',
        '      /ros-project remove <id>                   删除项目（连目录一起删）',
        '例：/ros-project rename dsn evasion-ledger 会话级逃逸判定',
    ].join('\n');
    const errorText = (error) => (error instanceof Error ? error.message : String(error));
    /**
     * Refuse to rewrite a registry that was only partly understood.
     *
     * Every verb below writes the whole file back. `readRegistry` drops rows it
     * cannot parse and reports `valid: false`, so writing the surviving rows turns
     * "one broken line" into "the project that line described is gone". A command
     * that is about to rewrite the only list of projects must stop instead.
     */
    const registryBlocker = (read) => {
        if (read.valid)
            return null;
        const reasons = read.warnings.length === 0 ? '有读不出来的行' : read.warnings.join('；');
        return `登记表读不完整（${reasons}）。这条命令会整份重写 .research-os/registry.yaml，会丢掉读不出来的行。先手工修好它，或把坏行删掉，再重新敲。`;
    };
    const registeredIds = (entries) => entries.map((entry) => entry.id).join('、') || '（无）';
    /** Append one ledger event; a ledger failure is reported, never thrown. */
    const noteLedger = async (root, event) => {
        try {
            await appendEvent(root, event);
            return true;
        }
        catch {
            return false;
        }
    };
    /** Move the adoption record folder to the new id; an existing target wins. */
    const moveAdoptionRecord = async (workspacePath, from, to) => {
        const base = resolve(workspacePath, REGISTRY_DIR, 'adoption');
        const oldDir = resolve(base, from);
        if (!(await existsPath(oldDir)))
            return 'none';
        const newDir = resolve(base, to);
        if (await existsPath(newDir))
            return 'kept';
        try {
            await renamePath(oldDir, newDir);
            return 'moved';
        }
        catch {
            return 'kept';
        }
    };
    /**
     * Write the adoption verdict the workbench reads.
     *
     * Only adopting projects get one: for an active project the workbench already
     * draws no adoption panel, and writing `pass: false` there would show a red
     * box about files that were never the project's problem.
     */
    const writeAdoptionCheck = async (workspacePath, id, check, lifecycle) => {
        const dir = resolve(workspacePath, REGISTRY_DIR, 'adoption', id);
        await mkdir(dir, { recursive: true });
        await writeFile(resolve(dir, 'check.json'), JSON.stringify({
            pass: check.pass,
            lifecycle,
            unmapped: check.unmapped.length,
            pending: check.pending,
            errors: [...check.errors],
            at: new Date().toISOString(),
        }, null, 2), 'utf8');
    };
    /**
     * `/ros-project rename <旧 id> <新 id> [标题]`
     *
     * Renaming is a promise about history: the id in the registry, `project.yaml`,
     * `claims`, `decisions`, `rulings` and `lessons` all name this project, so a
     * rename that misses one of them leaves a project whose files disagree about
     * their own name. The ledger is the exception on purpose — old rows keep the
     * old id and one `project.rename` event records the change.
     */
    const renameProject = async (host, agentId, input) => {
        const { head: from, rest: afterFrom } = firstToken(input);
        const { head: to, rest: afterTo } = firstToken(afterFrom);
        if (from === '' || to === '')
            return { kind: 'error', text: usage };
        if (!isProjectId(from))
            return { kind: 'error', text: `旧 id 非法："${from}"。只允许小写字母、数字与连字符。` };
        if (!isProjectId(to))
            return { kind: 'error', text: `新 id 非法："${to}"。只允许小写字母、数字与连字符。` };
        const title = afterTo.trim();
        if (from === to && title === '')
            return { kind: 'error', text: `新旧 id 相同，也没给新标题，没有可改的东西。\n${usage}` };
        const workspace = await host.resolveWorkspace(agentId);
        const read = await readRegistry(workspace.path);
        const blocked = registryBlocker(read);
        if (blocked !== null)
            return { kind: 'error', text: blocked };
        const entry = read.entries.find((item) => item.id === from);
        if (entry === undefined) {
            return { kind: 'error', text: `未登记的项目：${from}。已登记：${registeredIds(read.entries)}` };
        }
        const clash = read.entries.find((item) => item.id === to && item.id !== from);
        if (clash !== undefined)
            return { kind: 'error', text: `新 id 已被占用：${to}（${clash.root}）` };
        let info;
        try {
            info = await normalizeProjectRoot(workspace.path, entry.root);
        }
        catch (error) {
            return { kind: 'error', text: errorText(error) };
        }
        if (!info.exists) {
            return { kind: 'error', text: `项目目录不存在：${entry.root}。先恢复目录，或 /ros-project remove ${from} 收掉这一行` };
        }
        if ((await readProjectYaml(info.absolute)) === null) {
            return { kind: 'error', text: `project.yaml 缺失或不可解析：${entry.root}/project.yaml。身份就在这里，先人工修好它再改名` };
        }
        let report;
        try {
            report = await renameIdentity(info.absolute, from, to, title === '' ? undefined : title);
        }
        catch (error) {
            return { kind: 'error', text: `改名停在中途：${errorText(error)}。其余文件可能已改，先看 git status 再决定重跑还是回退` };
        }
        const renamed = read.entries.map((item) => (item.id !== from ? item : {
            ...item,
            id: to,
            ...(title === '' ? {} : { title }),
        }));
        try {
            await writeRegistry(workspace.path, renamed);
        }
        catch (error) {
            return { kind: 'error', text: `文件已改名，但登记表没写成：${errorText(error)}。改 .research-os/registry.yaml 的 id 与 root 后重试` };
        }
        if (from === to) {
            await noteLedger(info.absolute, { type: 'project.rename', actor: 'human', project: to, data: { from, to, title } });
            return { kind: 'success', text: '标题已改为“' + title + '”。项目目录保持不变。' };
        }
        const adoption = await moveAdoptionRecord(workspace.path, from, to);
        const selection = await readSelection(workspace.path);
        const selected = selection?.project === from;
        let selectionNote = selected ? '选择：当前项目就是它，已跟着改成新 id' : '选择：当前项目不是它，没动';
        if (selected) {
            try {
                await writeSelection(workspace.path, to);
            }
            catch (error) {
                selectionNote = `选择：没改成新 id（${errorText(error)}），敲 /ros-use ${to} 补一下`;
            }
        }
        const ledger = await noteLedger(info.absolute, {
            type: 'project.rename',
            actor: 'human',
            project: to,
            data: { from, to },
        });
        const lines = [
            title === '' ? `已改名：${from} → ${to}` : `已改名：${from} → ${to}（标题：${title}）`,
            report.projectYaml === 'rewritten'
                ? `身份：project.yaml 的 id 已写；${report.files.length === 0 ? '没有别的文件带 project: 字段' : `${String(report.files.length)} 个文件的 project: 字段已跟着改（${report.files.join('、')}）`}`
                : '身份：project.yaml 没读到，这次只改了登记表',
            `登记：registry 的 id${title === '' ? '' : ' 与标题'}已改，目录仍是 ${entry.root}${adoption === 'moved' ? '；接管记录也搬到了新 id' : adoption === 'kept' ? '；接管记录没搬（新 id 已有记录）' : ''}`,
            selectionNote,
            ledger
                ? '账本：追加一条 project.rename；旧事件的 project 字段保留旧名，历史不改'
                : '账本：没写成这条 project.rename（事件文件不可写），改名本身已完成',
            report.mentions.length === 0
                ? '别的文件里没有旧名'
                : `仍提到旧名的文件（不自动改，读一下是不是该一起改）：${report.mentions.join('、')}${report.scanTruncated ? ' 等（扫描提前停了）' : ''}`,
            `下一步：/ros-project rebuild ${to} 把它按当前框架补齐；不想搬目录就不用管，目录名与 id 可以不同`,
        ];
        return { kind: 'success', text: lines.join('\n') };
    };
    /**
     * `/ros-project move <id> <新目录>`
     *
     * The folder and the registry are one promise: a bare `mv` leaves the
     * registration pointing at a path that no longer exists. This verb moves the
     * folder first and writes the registry second, so a failed write rolls the
     * folder back instead of leaving a broken row.
     */
    const moveProjectVerb = async (host, agentId, input) => {
        const { head: id, rest: afterId } = firstToken(input);
        const dir = afterId.trim();
        if (id === '' || dir === '')
            return { kind: 'error', text: usage };
        if (!isProjectId(id))
            return { kind: 'error', text: `项目 id 非法："${id}"。只允许小写字母、数字与连字符。` };
        const workspace = await host.resolveWorkspace(agentId);
        const read = await readRegistry(workspace.path);
        const blocked = registryBlocker(read);
        if (blocked !== null)
            return { kind: 'error', text: blocked };
        const entry = read.entries.find((item) => item.id === id);
        if (entry === undefined)
            return { kind: 'error', text: `未登记的项目：${id}。已登记：${registeredIds(read.entries)}` };
        let moved;
        try {
            moved = await moveProject(workspace.path, entry, dir);
        }
        catch (error) {
            return { kind: 'error', text: `搬迁失败：${errorText(error)}（错误里写的是哪一半没成：目录没动、目录已动但登记表没写成，或两者都失败）` };
        }
        const root = resolve(workspace.path, moved.to);
        const ledger = await noteLedger(root, {
            type: 'project.move',
            actor: 'human',
            project: id,
            data: { from: moved.from, to: moved.to },
        });
        return {
            kind: 'success',
            text: [
                `已搬迁 ${id}：${moved.from} → ${moved.to}`,
                '目录整体移动，文件内容一个字没改；登记表已跟着改，当前选择仍是它',
                ledger ? '账本：追加一条 project.move（写在新目录里）' : '账本：这条 project.move 没写成，搬迁本身已完成',
                '下一步：/ros-next 看门禁；如果同时改了名字，先 /ros-project rename',
            ].join('\n'),
        };
    };
    /**
     * `/ros-project adopt <id> <目录> [标题]`
     *
     * Taking over a folder that already has files in it. Adoption is additive: the
     * fixed scaffold is created, unclassified small files are copied into
     * `other/files/` (originals stay), large ones are registered by reference, and
     * an older project's stage name, plan skeleton and ledgers are migrated. What
     * adoption never does is rewrite a conclusion.
     */
    const adoptProject = async (host, invocation, input) => {
        const agentId = invocation.agent.id;
        const { head: id, rest: afterId } = firstToken(input);
        const { head: dir, rest: afterDir } = pathAndTitle(afterId);
        if (id === '' || dir === '')
            return { kind: 'error', text: usage };
        if (!isProjectId(id))
            return { kind: 'error', text: `项目 id 非法："${id}"。只允许小写字母、数字与连字符，例如 agent-guard。` };
        const title = afterDir.trim();
        const workspace = await host.resolveWorkspace(agentId);
        const read = await readRegistry(workspace.path);
        const blocked = registryBlocker(read);
        if (blocked !== null)
            return { kind: 'error', text: blocked };
        if (read.entries.some((item) => item.id === id)) {
            return { kind: 'error', text: `id 已登记：${id}。已登记的项目走 /ros-project rebuild ${id}（补骨架，并让模型把内容读一遍归位）` };
        }
        let info;
        try {
            info = await normalizeProjectRoot(workspace.path, dir);
            assertRootAvailable(read.entries, info.root);
        }
        catch (error) {
            return { kind: 'error', text: errorText(error) };
        }
        if (!info.exists) {
            return { kind: 'error', text: `目录不存在：${info.root}。新目录用 /ros-new` };
        }
        if (info.empty) {
            return { kind: 'error', text: `目录是空的：${info.root}。空目录用 /ros-new 建新项目，/ros-adopt 只接手已有内容的目录` };
        }
        const scan = await scanProject(workspace.path, info.root);
        if (scan.truncated) {
            return { kind: 'error', text: `扫描在 ${String(scan.counts.files)} 个文件处被截断，接管不会写半份清单；先把这个目录里的大块数据挪走，或换个更小的目录` };
        }
        const existing = await readProjectYaml(info.absolute);
        if (existing === null && await existsPath(resolve(info.absolute, 'project.yaml'))) {
            return { kind: 'error', text: `project.yaml 存在但读不出来：${info.root}/project.yaml。接管不会覆盖身份文件，先把 YAML 修好` };
        }
        const existingId = typeof existing?.id === 'string' ? existing.id : '';
        const existingTitle = typeof existing?.title === 'string' && existing.title.trim() !== '' ? existing.title.trim() : '';
        const resolvedTitle = title !== '' ? title : existingTitle !== '' ? existingTitle : id;
        const entry = { id, root: info.root, title: resolvedTitle, lifecycle: 'adopting', created: today() };
        const before = await structureReport(info.absolute);
        let applied;
        try {
            applied = await applyProject(workspace.path, entry, scan);
        }
        catch (error) {
            return { kind: 'error', text: `接管停在盘点阶段：${errorText(error)}。原件没有被移动或删除，修好它再跑一次 adopt` };
        }
        const after = await structureReport(info.absolute);
        const fixed = before.missing.filter((item) => !after.missing.includes(item));
        const identity = [];
        try {
            if (existingId !== '' && existingId !== id) {
                const renamed = await renameIdentity(info.absolute, existingId, id, resolvedTitle);
                identity.push(`project.yaml 的 id：${existingId} → ${id}${renamed.files.length === 0 ? '' : `；${String(renamed.files.length)} 个文件的 project: 字段跟着改`}`);
            }
            else if (title !== '') {
                await renameIdentity(info.absolute, id, id, resolvedTitle);
                identity.push(`标题写进 project.yaml：${resolvedTitle}`);
            }
        }
        catch (error) {
            return { kind: 'error', text: `骨架与清单已建，但身份没对齐：${errorText(error)}。核对 project.yaml 后重跑 adopt` };
        }
        const migration = [];
        const stageMoved = await migrateStageName(info.absolute);
        if (stageMoved !== undefined)
            migration.push(`阶段名：${stageMoved}（已写回 project.yaml）`);
        const lessonsMoved = await migrateLessons(info.absolute, id);
        if (lessonsMoved !== undefined)
            migration.push(lessonsMoved);
        for (const relative of await ensureLedgers(info.absolute, id))
            migration.push(`${relative}：按模板建了空账`);
        const check = await checkAdoption(workspace.path, entry);
        const lifecycle = check.pass ? 'active' : 'adopting';
        try {
            await writeRegistry(workspace.path, [...read.entries, { ...entry, lifecycle }]);
            await writeSelection(workspace.path, id).catch(() => undefined);
            await setPaused(workspace.path, false);
        }
        catch (error) {
            return { kind: 'error', text: `目录已接管，但登记表没写成：${errorText(error)}。修好 .research-os/registry.yaml 后重跑 adopt` };
        }
        await writeAdoptionCheck(workspace.path, id, check, lifecycle);
        await noteLedger(info.absolute, {
            type: 'project.adopt',
            actor: 'human',
            project: id,
            data: {
                files: scan.counts.files,
                copied: scan.counts.copyFiles,
                entries: applied.added,
                lifecycle,
            },
        });
        const lines = [
            `已接管 ${id} → ${info.root}（原件一个没动：没移动、没删除、没改名）`,
            fixed.length === 0 ? '骨架：本来就有，没新建' : `骨架：新建 ${String(fixed.length)} 项（${fixed.slice(0, 8).join('、')}${fixed.length > 8 ? '…' : ''}）`,
            `盘点：other/index.yaml 新增 ${String(applied.added)} 条；未归类文件 ${String(scan.counts.unclassified)} 个，其中 ${String(scan.counts.copyFiles)} 个复制进 other/files/，${String(scan.counts.externalFiles)} 个只登记引用`,
            `身份：project.yaml 的 id 写成 ${id}，标题 ${resolvedTitle}${identity.length === 0 ? '' : `（${identity.join('；')}）`}`,
            migration.length === 0 ? '迁移：没有要迁的（阶段名、plan.md、两本账都是新的）' : `迁移：${migration.join('；')}`,
            check.pass
                ? '接管检查：pass（每个文件都有归处，lifecycle=active）'
                : check.unmapped.length > 0
                    ? `接管检查：还差 ${String(check.unmapped.length)} 个未归类文件，lifecycle=adopting（补完再 /ros-project rebuild ${id} 转正）`
                    : `接管检查：没通过（${String(check.errors.length)} 条原因），lifecycle=adopting（修好再 /ros-project rebuild ${id} 转正）`,
            ...(check.pass
                ? []
                : [check.unmapped.length > 0
                        ? `  没归处：${check.unmapped.slice(0, 6).join('、')}${check.unmapped.length > 6 ? ' 等' : ''}（补 other/index.yaml 的条目，或把它们挪进 other/）`
                        : `  原因：${check.errors.slice(0, 6).join('；') || 'other/index.yaml 有条目指向不存在的文件，或清单不可解析'}`]),
        ];
        await startRebuildTurn(invocation, workspace, { ...entry, lifecycle }, '接管', check.unmapped, lines);
        return { kind: 'success' };
    };
    /**
     * `/ros-project rebuild [id]`
     *
     * Two halves, and the split is the whole design.
     *
     * The kernel half is exact work: create the fixed directories, move a legacy
     * stage name forward, create the empty ledgers, then scan the tree into a fact
     * packet. It writes no conclusion, because `plan.md` is a judgement about four
     * scattered documents and a string replacement cannot make one — the old
     * version of this command did exactly that and produced a plan made of 「待补」.
     *
     * The model half is the reading: it gets the fact packet, the stage's writing
     * capability, and the gate's current gaps, and it is the one that writes
     * `plan.md`, files the data, retires what died. Files are still not moved by
     * the kernel: `adopt` owns copying, `rebuild` owns reading.
     */
    const rebuildProject = async (host, invocation, input, repairOnly = false) => {
        const agentId = invocation.agent.id;
        const { head: id, rest: requested } = firstToken(input);
        if (requested === '--repair')
            repairOnly = true;
        const mode = repairOnly ? '' : requested;
        if (mode && mode !== '--preview' && mode !== '--rewrite') {
            return { kind: 'error', text: '用法 /ros-project rebuild <id> [--preview 或 --rewrite]。没有修改项目。' };
        }
        const workspace = await host.resolveWorkspace(agentId);
        let entry;
        if (id === '') {
            try {
                entry = (await host.resolveTarget(agentId)).entry;
            }
            catch (error) {
                return { kind: 'error', text: `${errorText(error)}\n指定项目：/ros-project rebuild <id>` };
            }
        }
        else {
            if (!isProjectId(id))
                return { kind: 'error', text: `项目 id 非法："${id}"。只允许小写字母、数字与连字符。` };
            const readRegistryNow = await readRegistry(workspace.path);
            const blocked = registryBlocker(readRegistryNow);
            if (blocked !== null)
                return { kind: 'error', text: blocked };
            entry = readRegistryNow.entries.find((item) => item.id === id);
            if (entry === undefined)
                return { kind: 'error', text: `未登记的项目：${id}。已登记：${registeredIds(readRegistryNow.entries)}` };
        }
        let info;
        try {
            info = await normalizeProjectRoot(workspace.path, entry.root);
        }
        catch (error) {
            return { kind: 'error', text: errorText(error) };
        }
        if (!info.exists)
            return { kind: 'error', text: `项目目录不存在：${entry.root}。重建不能凭空造内容` };
        if (mode) {
            try {
                const report = await inspectRebuild(info.absolute);
                const summary = rebuildSummary(report.summary);
                if (mode === '--preview')
                    return { kind: 'success', text: '只读预览 · ' + entry.id + '\n' + summary +
                            '\n未修改项目。' };
                if (entry.lifecycle !== 'active')
                    return { kind: 'error', text: '请先完成项目接管，再改写活动文档。' };
                const backup = await backupRebuild(info.absolute, entry.id, report);
                const updated = await refreshGuides(info.absolute, backup);
                await startRebuildTurn(invocation, workspace, entry, '重建', [], [
                    '已核对备份 ' + backup + '。排除版本库内部、私密与依赖目录，清单见 manifest.json。已更新旧模板 ' + (updated.join('、') || '无'),
                    summary,
                    '本次是全文整理。按 ros-rebuild 的改写流程读完活动文档和仍影响研究的旧材料，按原证据重写。禁止修改实验原件、历史判决、人的裁决和阶段。先阅读旧稿，再处理草稿。检查原有文风、重复段落和与当前选择矛盾的退路。',
                    '有 Codex 草稿时，核对 other/rebuild-drafts/ 下对应文件与原件，确认内容后用 research_write_artifact 的 use_draft=true 代替 content。没有草稿就按原文写。结束时检查门禁并列明保留、改写、删除和待确认各项。',
                ], true);
                return { kind: 'success', text: '已启动文档整理。备份和排除清单在 ' + backup };
            }
            catch (error) {
                return { kind: 'error', text: '文档整理未完成。' + errorText(error) };
            }
        }
        // The writing half of the pair `/ros-doctor` previews: same list, one does
        // it and the other says what it would do.
        const { fixed, migration } = await repairProjectFiles(info.absolute, entry.id, entry.title ?? entry.id);
        const check = await checkAdoption(workspace.path, entry);
        let lifecycle = entry.lifecycle;
        if (entry.lifecycle === 'adopting') {
            lifecycle = check.pass ? 'active' : 'adopting';
            await writeAdoptionCheck(workspace.path, entry.id, check, lifecycle);
            if (lifecycle === 'active') {
                const read = await readRegistry(workspace.path);
                await writeRegistry(workspace.path, read.entries.map((item) => (item.id === entry?.id ? { ...item, lifecycle: 'active' } : item)));
            }
        }
        await noteLedger(info.absolute, {
            type: 'project.rebuild',
            actor: 'human',
            project: entry.id,
            data: { fixed: fixed.length, migrations: migration.length, adoptionPass: check.pass },
        });
        let context = null;
        try {
            context = await buildContext(workspace, entry);
        }
        catch {
            context = null;
        }
        const lines = [
            `已按当前框架重建 ${entry.id}（${entry.root}）`,
            fixed.length === 0 ? '骨架：本来就不缺' : `骨架：补了 ${String(fixed.length)} 项（${fixed.slice(0, 8).join('、')}${fixed.length > 8 ? '…' : ''}）`,
            migration.length === 0 ? '迁移：没有要迁的' : `迁移：${migration.join('；')}`,
            entry.lifecycle === 'adopting'
                ? `接管检查：${check.pass ? 'pass，lifecycle 已转 active' : `仍未通过（${String(check.unmapped.length)} 个未归类文件），lifecycle 还是 adopting`}`
                : '接管检查：这个项目本来就是 active，没写检查结果',
        ];
        if (context === null) {
            lines.push('门禁：project.yaml 读不出来，先修它');
        }
        else {
            lines.push(`阶段：${context.project.stage}（${context.gate.label}）· gate=${context.gate.pass ? 'pass' : 'blocked'}`);
            const missing = [...new Set(context.gate.missing)];
            if (missing.length > 0)
                lines.push(`缺产物：${missing.join('、')}`);
            const failed = context.gate.schemas.filter((item) => !item.ok);
            if (failed.length > 0) {
                lines.push(`要补字段（${String(failed.length)} 个文件）：`);
                for (const row of failed.slice(0, 5))
                    lines.push(`  - ${row.path}: ${row.errors.slice(0, 2).join('；')}`);
            }
            if (context.gate.later.length > 0) {
                lines.push(`后续阶段的产物已经在（不挡本段，等进段再处理）：${context.gate.later.slice(0, 6).join('、')}`);
            }
            const auditErrors = context.gate.audit.errors;
            if (auditErrors.length > 0) {
                lines.push(`核对错误（${String(auditErrors.length)} 条，重建修不了）：`);
                for (const issue of auditErrors.slice(0, 5))
                    lines.push(`  - ${issue.code}：${issue.message}`);
            }
            if (context.gate.stale.length > 0) {
                lines.push(`待按当前方案重签：${context.gate.stale.map((item) => `${item.path}（方案已到 v${String(item.current)}）`).join('、')}`);
            }
        }
        if (check.unmapped.length > 0) {
            lines.push(`没有归处的文件（这一回合会读它们，不会删）：${check.unmapped.slice(0, 6).join('、')}${check.unmapped.length > 6 ? ' 等' : ''}`);
        }
        lines.push('内核这一半到此为止：目录、阶段名、两本账已就位，结论一个字没动，也没有拿模板冒充方案。');
        if (repairOnly)
            return { kind: 'success', text: '结构检查与修复完成。未启动文稿整理。\n' + lines.slice(0, -1).join('\n') };
        await startRebuildTurn(invocation, workspace, entry, '重建', check.unmapped, lines);
        return { kind: 'success' };
    };
    /**
     * Registering a project is a human action.
     *
     * It lives in a command for the same reason the rest of the write channel
     * does: the interface has no create route, and the registry file is inside
     * the gated `.research-os/` surface. Without this command there is no legal
     * way to start a real project at all.
     */
    const projectCommand = {
        name: 'ros-project',
        description: '项目列表和管理导航。旧版带参数命令仍可使用。',
        input: { hint: '留空查看项目和独立命令' },
        async handler(invocation) {
            const { head: verb, rest: afterVerb } = firstToken(invocation.rawInput);
            if (verb === '') {
                const list = await useCommand.handler({ ...invocation, ask: undefined });
                return { kind: 'success', text: [list.text, ...navigation.split('\n').slice(-2)].join('\n') };
            }
            if (verb === 'rename')
                return await renameProject(host, invocation.agent.id, afterVerb);
            if (verb === 'move')
                return await moveProjectVerb(host, invocation.agent.id, afterVerb);
            if (verb === 'adopt')
                return await adoptProject(host, invocation, afterVerb);
            if (verb === 'rebuild')
                return await rebuildProject(host, invocation, afterVerb);
            if (verb === 'remove') {
                const { head: id } = firstToken(afterVerb);
                if (!isProjectId(id)) {
                    return { kind: 'error', text: `项目 id 非法："${id}"。只允许小写字母、数字与连字符。\n${usage}` };
                }
                const workspace = await host.resolveWorkspace(invocation.agent.id);
                const read = await readRegistry(workspace.path);
                const blocked = registryBlocker(read);
                if (blocked !== null)
                    return { kind: 'error', text: blocked };
                const entry = read.entries.find((item) => item.id === id);
                if (entry === undefined) {
                    return { kind: 'error', text: `未登记的项目：${id}。已登记：${read.entries.map((item) => item.id).join('、') || '（无）'}` };
                }
                let removed;
                try {
                    removed = await removeProject(workspace.path, entry);
                }
                catch (error) {
                    return { kind: 'error', text: `删除失败（注册行未动）：${error instanceof Error ? error.message : String(error)}` };
                }
                const selection = await readSelection(workspace.path);
                const cleared = selection?.project === id;
                if (cleared)
                    await clearSelection(workspace.path).catch(() => undefined);
                const size = !removed.directoryExisted
                    ? '目录已不存在，只移除了注册行'
                    : removed.files === 0
                        ? '目录为空'
                        : `${String(removed.files)} 个文件、${removed.bytes < 1024 * 1024
                            ? `${String(Math.max(1, Math.round(removed.bytes / 1024)))} KB`
                            : `${(removed.bytes / 1024 / 1024).toFixed(1)} MB`}`;
                return {
                    kind: 'success',
                    text: [
                        `已删除 ${removed.id}（${removed.root}）：${size}；.research-os/adoption/${removed.id}/ 一并清除。`,
                        cleared ? '原选中的是它，选择已清空；/ros-use 或侧栏下拉再选下一个。' : '当前选择未受影响。',
                        'AI 不能删项目，这一步只能由你发起。',
                    ].join('\n'),
                };
            }
            if (verb !== 'new') {
                return { kind: 'error', text: `只支持 new、adopt、rename、move、rebuild、remove。\n${usage}` };
            }
            const { head: id, rest: afterId } = firstToken(afterVerb);
            const { head: dir, rest: afterDir } = pathAndTitle(afterId);
            if (!isProjectId(id)) {
                return { kind: 'error', text: `项目 id 非法："${id}"。只允许小写字母、数字与连字符，例如 agent-guard。` };
            }
            if (dir === '')
                return { kind: 'error', text: `缺少目录。\n${usage}` };
            const workspace = await host.resolveWorkspace(invocation.agent.id);
            const read = await readRegistry(workspace.path);
            const blocked = registryBlocker(read);
            if (blocked !== null)
                return { kind: 'error', text: blocked };
            if (read.entries.some((entry) => entry.id === id)) {
                return { kind: 'error', text: `id 已被占用：${id}（${read.entries.find((entry) => entry.id === id)?.root ?? ''}）` };
            }
            let info;
            try {
                info = await normalizeProjectRoot(workspace.path, dir);
                assertRootAvailable(read.entries, info.root);
            }
            catch (error) {
                return { kind: 'error', text: error instanceof Error ? error.message : String(error) };
            }
            // Never take over a directory that already carries another project: the
            // registry would say one id and project.yaml another.
            if (info.exists) {
                const existing = await readProjectYaml(info.absolute).catch(() => null);
                const existingId = typeof existing?.id === 'string' ? existing.id : '';
                if (existingId !== '' && existingId !== id) {
                    return {
                        kind: 'error',
                        text: `目录里已有一个项目（id=${existingId}）。接管请换新目录，或人工处理 ${info.root}/project.yaml。`,
                    };
                }
            }
            if (info.exists && (await readdir(info.absolute)).length)
                return { kind: 'error', text: '目录已有内容，请用 /ros-adopt 接管。' };
            const title = afterDir.trim() === '' ? id : afterDir.trim();
            try {
                await ensureScaffold(info.absolute, { id, title });
                // The folder explanation is not part of the fixed structure (an adopted
                // folder brings its own files), so it is written here, once, and by the
                // mode commands for projects that predate it.
                await ensureProjectReadme(info.absolute);
                // The scaffold may still stamp the seven-stage name; a project created
                // today must not be born legacy, so the same migration doctor runs is
                // applied here instead of leaving the message below a lie.
                await migrateStageName(info.absolute);
                const entry = {
                    id,
                    root: info.root,
                    title,
                    lifecycle: 'active',
                    created: today(),
                };
                await writeRegistry(workspace.path, [...read.entries, entry]);
                await writeSelection(workspace.path, id).catch(() => undefined);
                // A new project means "enforce here again": nobody expects to create a
                // project in a paused workspace and keep working unenforced.
                await setPaused(workspace.path, false);
            }
            catch (error) {
                return { kind: 'error', text: `登记失败：${error instanceof Error ? error.message : String(error)}` };
            }
            return {
                kind: 'success',
                text: [
                    `已登记 ${id} → ${info.root}（固定结构已建好，project.yaml stage=frame 立题）`,
                    `标题：${title}`,
                    '下一条：/ros-frame 你的方向（这一回合就能写 plan.md 与文献材料）',
                    '项目已设为当前项目；AI 不能自己加项目，这一步只能由你发起。',
                ].join('\n'),
            };
        },
    };
    disposers.push(registry.register(projectCommand));
    const projectActions = {
        'ros-new': '新建项目', 'ros-adopt': '接管已有目录', 'ros-rebuild': '预览并选择整理范围',
        'ros-rename': '修改当前项目的标题', 'ros-move': '搬迁当前项目', 'ros-remove': '删除当前项目及目录',
    };
    for (const name of Object.keys(projectActions)) {
        const description = projectActions[name];
        disposers.push(registry.register({
            name, description, input: { hint: '可省略，按会话提示选择' },
            async handler(invocation) {
                try {
                    const ask = questions(invocation);
                    const arg = invocation.rawInput.trim();
                    const submit = (line) => projectCommand.handler({ ...invocation, rawInput: line });
                    const confirm = async (detail) => {
                        const yes = '确认' + description;
                        if (await ask(detail, ['取消', yes]) !== yes)
                            throw Error('已取消，项目未变。');
                    };
                    if (name === 'ros-new' || name === 'ros-adopt') {
                        const adopt = name === 'ros-adopt';
                        const workspace = await host.resolveWorkspace(invocation.agent.id);
                        const title = (arg || await ask('项目名称是什么？')).trim();
                        if (/[\r\n]/.test(title))
                            throw Error('项目名称请写在一行。');
                        const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48).replace(/^-|-$/g, '');
                        const id = slug || 'project-' + createHash('sha256').update(title).digest('hex').slice(0, 10);
                        const folder = /^[\p{L}\p{N} _-]+$/u.test(title) && /[^\x00-\x7f]/.test(title) ? title : id;
                        const suggested = 'research/' + folder;
                        const choose = adopt ? '' : await ask('在哪里新建“' + title + '”？', [suggested, '自选目录', '取消']);
                        if (choose === '取消')
                            throw Error('已取消，项目未变。');
                        const dir = choose === suggested ? suggested : (await ask(adopt ? '要接管哪个已有目录？请填写工作区内的相对路径。' : '请填写工作区内的新目录。')).trim();
                        const info = await normalizeProjectRoot(workspace.path, dir);
                        if (!adopt && info.exists && (await readdir(info.absolute)).length)
                            throw Error('目录已有内容，请用 /ros-adopt 接管。');
                        const priorId = adopt && info.exists ? (await readProjectYaml(info.absolute))?.id : undefined;
                        await confirm(description + ' · ' + title + '\n' + info.absolute);
                        if ((await host.resolveWorkspace(invocation.agent.id)).path !== workspace.path)
                            throw Error('工作区已变化，请重新发起。');
                        return submit([adopt ? 'adopt' : 'new', typeof priorId === 'string' && isProjectId(priorId) ? priorId : id, JSON.stringify(dir), title].join(' '));
                    }
                    const { entry, root, workspace } = await host.resolveTarget(invocation.agent.id);
                    const checkTarget = async () => {
                        const current = await host.resolveTarget(invocation.agent.id);
                        if (current.workspace.path !== workspace.path || current.entry.id !== entry.id ||
                            current.root !== root || current.entry.title !== entry.title) {
                            throw Error('当前项目已变化。请重新核对项目后操作。');
                        }
                    };
                    const display = (entry.title || entry.id) + '\n' + root;
                    if (name === 'ros-rebuild') {
                        if (arg === '适配') {
                            await checkTarget();
                            const update = await adaptProject(root, entry);
                            await checkTarget();
                            const report = await doctorCommand.handler({ ...invocation, rawInput: '' });
                            return { ...report, text: [update.text, '适配后复查', report.text].join('\n') };
                        }
                        const preview = await rebuildProject(host, invocation, entry.id + ' --preview');
                        if (preview.kind === 'error' || !invocation.ask || /仅看|预览|只读|preview/i.test(arg))
                            return preview;
                        const choice = await ask(display + '\n' + preview.text, ['仅预览', '只修复结构', '整理历史材料', '改写活动文稿']);
                        if (choice === '仅预览')
                            return preview;
                        await checkTarget();
                        return rebuildProject(host, invocation, entry.id + (choice === '改写活动文稿' ? ' --rewrite' : ''), choice === '只修复结构');
                    }
                    if (name === 'ros-remove') {
                        await confirm('将永久删除整个项目目录和登记记录。\n' + display);
                        await checkTarget();
                        return submit('remove ' + entry.id);
                    }
                    const rename = name === 'ros-rename';
                    const value = (arg || await ask(rename ? '新标题是什么？' : '要移到工作区内哪个相对目录？')).trim();
                    if (/[\r\n]/.test(value))
                        throw Error('请写在一行。');
                    await confirm(display + '\n' + (rename ? '新标题：' : '新目录：') + value);
                    await checkTarget();
                    return submit(rename ? 'rename ' + entry.id + ' ' + entry.id + ' ' + value : 'move ' + entry.id + ' ' + value);
                }
                catch (e) {
                    return { kind: 'error', text: errorText(e) };
                }
            },
        }));
    }
    return disposers;
}
