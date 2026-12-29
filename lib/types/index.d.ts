import type { Context } from '@deepseek-ai/cordis';
import { defineTool } from './kernel/tool-def.js';
import type { ProjectEntry } from './registry.js';
import { readRegistry } from './registry.js';
import type { OtherState } from './adoption.js';
import type { StageGate } from './kernel/stage.js';
import type { ProjectRoot } from './kernel/surface.js';
import type { SkillCatalog } from './skills/registry.js';
import type { GateScope } from './policy/gate.js';
export declare const name = "research-os";
/**
 * `tools` and `workspaceRegistry` are required (the workspace is how a project
 * root is resolved). The browser routes are mounted when a `webServer` exists,
 * the skill registration happens when a `skills` registry exists, and the
 * system-prompt hint when `systemPrompt` exists — a composition without a web
 * server still gets the tools and the skills.
 */
export declare const inject: string[];
export { STAGE_LABELS, STAGES } from './kernel/stage.js';
export type { Stage } from './kernel/stage.js';
export type { ProjectState } from './state.js';
/** V2 called the gate report `GateReport`; the kernel calls it `StageGate`. */
export type GateReport = StageGate;
interface WorkspaceResolution {
    readonly id: string;
    readonly path: string;
    readonly title: string;
}
/**
 * Every registered project root in one workspace, absolute. A broken root (a
 * directory that vanished, a symlink out of the workspace) is left out instead
 * of thrown: one unreadable project must not disable the gate for the rest.
 */
export declare function projectRootsOf(workspacePath: string): Promise<ProjectRoot[]>;
interface ToolContext {
    workspace: WorkspaceResolution;
    entry: ProjectEntry;
    read: Awaited<ReturnType<typeof readRegistry>>;
}
/** Static system-prompt hint; the project-specific facts come from the tools. */
export declare const RESEARCH_OS_HINT: string;
export declare function apply(rootCtx: Context, config?: unknown): void;
/** Both hosts own session identity and project resolution. The tool bodies and
 * their validation, permits and receipts are shared, including instrumented runs. */
export declare function registerResearchTools(host: {
    register(tool: ReturnType<typeof defineTool>): void;
    proposeRules?(items: string[]): Promise<string>;
    sessionId(): string | undefined;
    outside(workspace: unknown): Promise<boolean>;
    target(args: Record<string, unknown>): Promise<ToolContext>;
    gateScope(): Promise<GateScope>;
    catalog?: SkillCatalog;
}): void;
export type { OtherState };
