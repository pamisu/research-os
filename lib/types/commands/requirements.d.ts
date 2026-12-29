import type { CommandTarget } from './index.js';
/** Every answer comes from the current Harness invocation. No model-supplied defaults. */
export type Ask = (question: string, choices?: string[]) => Promise<string>;
export type RuleCommand = 'ros-rule' | 'ros-add-rule' | 'ros-edit-rule' | 'ros-drop-rule';
export declare function requirements(target: CommandTarget, name: RuleCommand, input: string, ask: Ask): Promise<string>;
