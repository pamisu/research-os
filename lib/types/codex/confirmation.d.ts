export type AskDecision = (message: string, field?: {
    choices?: string[];
}) => Promise<string | null>;
/** Codex handles authorization for submissions. Only a live reply to the
 * outstanding decision form can change a stage or record a ruling. */
export declare function serve(): Promise<void>;
