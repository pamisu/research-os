/** Files larger than this are reported as skipped, never silently hashed. */
export declare const MAX_HASH_BYTES: number;
export declare function sha256Text(text: string): string;
/** Stable JSON: object keys sorted recursively, array order preserved. */
export declare function canonicalJson(value: unknown): string;
/**
 * Hash a mapping while ignoring the named top-level fields.
 * A non-mapping value hashes its canonical JSON as-is.
 */
export declare function canonicalYamlHash(value: unknown, omit?: readonly string[]): string;
export interface FileHash {
    readonly ok: boolean;
    readonly sha256?: string;
    readonly bytes?: number;
    /** True when the file was deliberately not hashed (large/symlink/non-file). */
    readonly skipped?: boolean;
    readonly reason?: string;
}
/** Whether `path` stays inside `root` after resolution. */
export declare function isInside(root: string, path: string): boolean;
/** Hash one project-relative file without following symlinks or reading huge data. */
export declare function fileSha256(root: string, path: string): Promise<FileHash>;
