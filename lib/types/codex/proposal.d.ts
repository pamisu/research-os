import { type ReviewedRule } from '../commands/requirements.js';
import type { CommandTarget } from '../commands/index.js';
export interface Review {
    data: unknown;
    accept(preview: string, revision: string, workspace: string, confirm: string): Promise<boolean>;
}
export declare const proposalSchema: {
    type: string;
    additionalProperties: boolean;
    required: string[];
    description: string;
    properties: {
        action: {
            type: string;
            enum: string[];
        };
        items: {
            type: string;
            items: {
                type: string;
            };
        };
        scope: {
            type: string;
            description: string;
        };
        original: {
            type: string;
        };
        text: {
            type: string;
            description: string;
        };
    };
};
export declare function prepareDecision(t: CommandTarget, data: unknown, title: string): Promise<{
    line: string;
    rule: ReviewedRule | undefined;
    preview: string;
    confirm: string;
}>;
