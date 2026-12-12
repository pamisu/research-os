import { MAX_ARTIFACT_BYTES } from './write.js';
/** Bigger than a contract file: a figure may be a real plot, not prose. */
export declare const MAX_FIGURE_BYTES: number;
/** Whether a project-relative path is a figure slot. */
export declare function isFigurePath(path: string): boolean;
export interface WriteFigureInput {
    readonly path: string;
    readonly bytes: Buffer;
    readonly project?: string;
    readonly skill?: string;
    readonly source?: string;
}
export interface WriteFigureResult {
    readonly path: string;
    readonly bytes: number;
    readonly sha256: string;
}
/**
 * Write one figure. Existing symlinks and directories are refused, the file is
 * replaced atomically, and the ledger row carries the digest so a figure can be
 * matched to the run that produced it.
 */
export declare function writeFigure(root: string, input: WriteFigureInput): Promise<WriteFigureResult>;
/** Read a source file the caller wants to copy into the figures directory. */
export declare function readFigureSource(projectRoot: string, workspacePath: string, raw: string): Promise<{
    bytes: Buffer;
    relative: string;
}>;
/** Decode base64 with a clear error instead of silently writing garbage. */
export declare function decodeBase64(raw: string): Buffer;
export { MAX_ARTIFACT_BYTES };
