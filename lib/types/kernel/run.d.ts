export declare const RUN_PATH: (id: string) => string;
/** Only execution reports supply actual seeds. A preregistration gives a budget. */
export declare function reportedSeeds(doc: Record<string, unknown> | null): (number | string)[];
export interface RunCheck {
    readonly present: boolean;
    readonly verified: boolean;
    readonly errors: string[];
    readonly warnings: string[];
    readonly checked: number;
}
/** Read and verify one experiment's run manifest. Never throws. */
export declare function verifyRun(root: string, id: string): Promise<RunCheck>;
/** Short UI/state projection of a run check. */
export interface RunSummary {
    readonly present: boolean;
    readonly verified: boolean;
    readonly checked: number;
    readonly errors: string[];
}
