import type { ArtifactSchema } from './schemas.js';
export declare const MAX_ARTIFACT_BYTES: number;
export interface WritablePattern {
    readonly re: RegExp;
    readonly note: string;
}
/** Every contract path the kernel accepts from a skill or the UI. */
export declare const WRITABLE: readonly WritablePattern[];
/**
 * Files that must already exist before a contract file is written.
 *
 * The survey skill says “先定词，再写”, and nothing enforced it: the demo
 * author skipped the glossary step and the words showed it (统治、这一线 came
 * from nowhere). A sequencing rule is a fact check — does the declared input
 * exist — not a style check, so it belongs on the write channel.
 */
/**
 * Fields only the human authors, per contract file.
 *
 * A ruling has one field the model is expected to fill: `accident`, the
 * observation that produced the rule, which is what lets a rule later be retired
 * for having prevented nothing. `quote` and `rule` are the human's; a rewrite
 * that edits them is indistinguishable from a rewrite that does not, unless the
 * comparison is made here. Refusing costs one message; losing the verbatim word
 * costs the guarantee that rulings are not the model's opinions.
 */
export declare const PRESERVED: Readonly<Record<string, readonly string[]>>;
export declare const WRITE_AFTER: Readonly<Record<string, readonly string[]>>;
/** Put the frozen block in the text without reformatting the rest of the file. */
export declare function stampFrozen(text: string, sha256: string, at: string): string;
/**
 * Freeze one experiment's prereg on disk, if it exists and has no current hash.
 *
 * `research_run` calls this before it hashes its inputs, so a prereg written by
 * hand or by a script is frozen by the act of running it. Without this, a run
 * could produce results for an unfrozen prereg and the audit's
 * `prereg.unfrozen` would be the only trace.
 */
export declare function freezePrereg(root: string, experiment: string): Promise<boolean>;
export declare class ArtifactError extends Error {
    readonly status: number;
    constructor(message: string, status?: number);
}
/** Normalize a project-relative contract path; rejects anything that escapes. */
export declare function normalizeArtifactPath(raw: string): string;
export interface WriteArtifactInput {
    readonly path: string;
    readonly content: string;
    readonly schema?: ArtifactSchema;
    readonly project?: string;
    readonly skill?: string;
    readonly actor?: 'ai' | 'human';
    /** Maintenance turns: the existing file this content was carried over from. */
    readonly rebuiltFrom?: string;
    /** File the content was copied out of, when the caller used `source`. */
    readonly source?: string;
}
export interface WriteArtifactResult {
    readonly path: string;
    readonly bytes: number;
    readonly sha256: string;
    readonly schema?: ArtifactSchema;
    readonly warnings: string[];
    readonly ledgerError?: string;
    /** Present when the written path was `plan.md`: how the kernel handled its version. */
    readonly plan?: PlanWriteReport;
}
/**
 * What the write channel did to `plan.md`'s version.
 *
 * The plan is the single living document, so its version is the kernel's
 * bookkeeping, not something the model does arithmetic for. `changed` is
 * whether the substance (everything except `version` and `as_of`) differs from
 * the file on disk; `bumped` is whether the version number moved.
 */
export interface PlanWriteReport {
    readonly from: number | null;
    readonly to: number;
    readonly bumped: boolean;
    readonly changed: boolean;
}
/** Validate and write one contract file. Invalid content is never written. */
export declare function writeArtifact(root: string, input: WriteArtifactInput): Promise<WriteArtifactResult>;
