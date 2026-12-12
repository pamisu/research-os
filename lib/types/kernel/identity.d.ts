/** Files whose top-level `project:` field names this project. */
export declare const PROJECT_FIELD_FILES: readonly ["claims/claims.yaml", "rulings/rulings.yaml", "lessons/lessons.yaml"];
export interface IdentityRename {
    readonly from: string;
    readonly to: string;
    /** Project-relative files whose `project:` field was rewritten. */
    readonly files: string[];
    readonly projectYaml: 'rewritten' | 'missing';
    /** The title written into `project.yaml`, when the human gave one. */
    readonly title: string | null;
    /**
     * Files that still contain the old id as a word (prose, JSON payloads, other
     * manifests). Reported for the human to read; never edited by the kernel.
     */
    readonly mentions: string[];
    /** `true` when the scan for mentions stopped early. */
    readonly scanTruncated: boolean;
}
/**
 * Rewrite every `project:` field that names `from` into `to`, plus the identity
 * fields of `project.yaml`. Files that do not exist are skipped: a project at the
 * frame stage has no rulings yet, and creating empty ones would be the rename
 * inventing content.
 */
export declare function renameIdentity(root: string, from: string, to: string, title?: string): Promise<IdentityRename>;
