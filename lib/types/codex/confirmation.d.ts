export type AskDecision = (message: string, field?: {
    choices?: string[];
}) => Promise<string | null>;
/** Drafts exist only in this MCP process, scoped to one Harness thread. */
export declare function serve(): Promise<void>;
