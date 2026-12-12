export interface ExecuteRunInput {
    readonly project: string;
    readonly experiment: string;
    readonly command: string;
    readonly skill?: string;
    /** Wall-clock limit; the process is killed past it and the run is recorded as timed out. */
    readonly timeoutSeconds?: number;
    /** Substrate notes the caller knows: model name, image digest, benchmark commit. */
    readonly substrate?: Readonly<Record<string, string>>;
}
export interface ExecuteRunResult {
    readonly experiment: string;
    readonly command: string;
    readonly exitCode: number;
    readonly wallSeconds: number;
    readonly timedOut: boolean;
    readonly stdout: string;
    readonly stderr: string;
    readonly inputs: readonly {
        readonly path: string;
        readonly sha256: string;
    }[];
    readonly outputs: readonly {
        readonly path: string;
        readonly sha256: string;
    }[];
}
export declare class RunError extends Error {
    readonly status: number;
    constructor(message: string, status?: number);
}
/** Run one command and write the machine half of `experiments/<id>/run.yaml`. */
export declare function executeRun(root: string, input: ExecuteRunInput): Promise<ExecuteRunResult>;
