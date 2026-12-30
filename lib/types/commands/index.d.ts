/**
 * Session commands.
 *
 * A slash command handler runs in the host when the human presses enter, so a
 * model cannot invoke one. That is the whole trust story: the framework write
 * channel opens because a command handler ran, never because a message says so.
 *
 * The human-only handlers never borrow a model turn to collect a decision.
 */
import { type Ask, type ReviewedRule } from './requirements.js';
import type { ProjectEntry } from '../registry.js';
import type { ProjectContext } from '../kernel/context.js';
import type { Stage } from '../kernel/stage.js';
export declare const STAGE_SKILLS: Readonly<Record<Stage, string>>;
/** Every command this plugin registers. */
export declare const COMMAND_NAMES: readonly ["ros", "ros-frame", "ros-prove", "ros-present", "ros-review", "ros-session", "ros-save", "ros-check", "ros-pass", "ros-back", "ros-rule", "ros-add-rule", "ros-edit-rule", "ros-drop-rule", "ros-new", "ros-adopt", "ros-rebuild", "ros-rename", "ros-move", "ros-remove", "ros-project", "ros-next", "ros-enable", "ros-disable", "ros-doctor", "ros-use"];
export type CommandName = typeof COMMAND_NAMES[number];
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
export declare const COMMAND_AUTHORITY: Readonly<Record<CommandName, 'read' | 'stage' | 'maintain' | 'human'>>;
/** A navigation question can open only a read-only discussion. */
export declare function resolveRouterSkill(rawInput: string, _stage: Stage): string;
/** Commands that arm the write channel; the human-authority ones do not. */
export declare const SKILL_COMMANDS: Readonly<Record<string, string>>;
export interface CommandResult {
    readonly kind: 'success' | 'error';
    /** Absent when the command printed nothing on purpose: its whole result is the turn it started. */
    readonly text?: string;
}
export interface CommandInvocation {
    readonly reviewed?: ReviewedRule;
    readonly agent: {
        readonly id: string;
        followup(message: unknown): void;
    };
    readonly ask?: Ask;
    readonly signal?: AbortSignal;
    readonly rawInput: string;
}
export interface CommandDefinition {
    readonly name: string;
    readonly description: string;
    readonly input?: {
        readonly hint: string;
    };
    handler(invocation: CommandInvocation): Promise<CommandResult>;
}
interface CommandsRegistry {
    register(definition: CommandDefinition): () => void;
}
/** One resolved session target: the workspace plus the one project in play. */
export interface CommandTarget {
    readonly workspace: {
        readonly id: string;
        readonly path: string;
        readonly title: string;
    };
    readonly entry: ProjectEntry;
    readonly root: string;
}
export interface CommandHost {
    prepareRules?(invocation: CommandInvocation, target: CommandTarget): void;
    /** Resolve the workspace and single project for a session; throws when ambiguous. */
    resolveTarget(agentId: string): Promise<CommandTarget>;
    /** Resolve only the workspace, for commands that run before a project exists. */
    resolveWorkspace(agentId: string): Promise<CommandTarget['workspace']>;
}
/**
 * The instruction a skill command hands to the model.
 *
 * `brief` is the command's own fact packet, inserted between the kernel context
 * and the permission block. `/ros-project rebuild` uses it to hand over what the
 * kernel scanned: which files hold plan material, which hold data, what the gate
 * already calls missing. Facts come from code, the reading comes from the model.
 */
export declare function buildInstruction(skill: string, rawInput: string, context: ProjectContext, brief?: string): string;
/**
 * Copy the old rejection ledger into the lesson ledger. Keep the source.
 *
 * The two ledgers hold the same intent and different shapes: a rejection kept
 * the candidate, a lesson keeps what the abandonment taught. Migration therefore
 * cannot be a rename — `what` becomes `route`, `ruling` becomes `cite`, and the
 * fields the old shape never had (`retired_plan`, `salvaged`) come out empty and
 * are reported as debt rather than invented here.
 */
export interface RepairPreview {
    readonly missing: string[];
    readonly actions: string[];
}
export interface InstallResult {
    readonly registered: string[];
}
export declare function registerCommands(registry: CommandsRegistry, host: CommandHost): (() => void)[];
export {};
