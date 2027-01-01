export declare const LEDGER_DIR = "ledger";
export declare const LEDGER_PATH = "ledger/events.jsonl";
export declare const MAX_LEDGER_READ = 4000;
export type LedgerActor = 'human' | 'ai' | 'kernel';
export interface LedgerAgent {
    /** Skill or tool name that produced the event. */
    readonly name: string;
    readonly version?: string;
    readonly provider?: string;
}
export interface LedgerEvent {
    /** ISO-8601 UTC timestamp. */
    readonly ts: string;
    /** Activity type, e.g. `decision.resolve`, `stage.advance`, `artifact.write`. */
    readonly type: string;
    readonly actor: LedgerActor;
    readonly project?: string;
    readonly skill?: string;
    readonly agent?: LedgerAgent;
    /** Artifacts this activity read. */
    readonly used?: readonly string[];
    /** Artifacts this activity wrote. */
    readonly generated?: readonly string[];
    /** Small activity-specific payload; never a copy of research content. */
    readonly data?: Readonly<Record<string, unknown>>;
}
export type LedgerInput = Omit<LedgerEvent, 'ts'> & {
    ts?: string;
};
/** Append one event. Throws only when the ledger file itself cannot be written. */
export declare function appendEvent(root: string, event: LedgerInput): Promise<LedgerEvent>;
/** Append without letting a ledger failure break the caller; returns the error text. */
export declare function safeAppend(root: string, event: LedgerInput): Promise<string | null>;
export interface LedgerRead {
    readonly events: LedgerEvent[];
    readonly total: number;
    readonly malformed: number;
    readonly exists: boolean;
}
/** Read the ledger tail, newest last. Malformed lines are counted, never thrown. */
export declare function readEvents(root: string, limit?: number): Promise<LedgerRead>;
export declare function parseEvents(text: string, limit: number): LedgerRead;
