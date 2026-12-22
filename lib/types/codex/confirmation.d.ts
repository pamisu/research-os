export type Ask = (message: string, decision: boolean) => Promise<string>;
/** A stdio MCP connection belongs to Codex. Only a response to the outstanding
 * server request can authorize the batch. No answers are saved or reused. */
export declare function serve(): Promise<void>;
