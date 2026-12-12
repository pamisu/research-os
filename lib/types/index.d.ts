import type { Context } from '@deepseek-ai/cordis';
import type { OtherState } from './adoption.js';
import type { StageGate } from './kernel/stage.js';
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
/** Static system-prompt hint; the project-specific facts come from the tools. */
export declare const RESEARCH_OS_HINT: string;
export declare function apply(rootCtx: Context, config?: unknown): void;
export type { OtherState };
