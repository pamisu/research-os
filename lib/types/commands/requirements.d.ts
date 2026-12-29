import type { CommandTarget } from './index.js';
/** Every answer comes from the current Harness invocation. No model-supplied defaults. */
export type Ask = (question: string, choices?: string[]) => Promise<string>;
export type RuleCommand = 'ros-rule' | 'ros-add-rule' | 'ros-edit-rule' | 'ros-drop-rule';
/** Exactly one item per line. Never infer a split from punctuation. */
export declare function batchItems(raw: string): string[];
export interface ReviewedRule {
    pending?: boolean;
    old?: string;
    text: string;
    scope?: string;
}
export declare function requirements(target: CommandTarget, name: RuleCommand, input: string, ask: Ask, reviewed?: ReviewedRule): Promise<string>;
