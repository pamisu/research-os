export interface BibEntry {
    readonly key: string;
    readonly type: string;
    readonly fields: Readonly<Record<string, string>>;
}
export interface BibRead {
    readonly entries: Map<string, BibEntry>;
    readonly errors: string[];
}
export interface BibRefIndex {
    readonly byArxiv: Map<string, string>;
    readonly byDoi: Map<string, string>;
}
/** Parse a .bib file into entries; malformed entries are reported, not thrown. */
export declare function parseBib(text: string): BibRead;
/** Remove TeX comments while preserving escaped percent signs. */
export declare function stripTexComments(tex: string): string;
/** Citation keys used by `\cite`, `\citep`, `\citet`, ... (not `\nocite`). */
export declare function extractCiteKeys(tex: string): string[];
export declare function normalizeArxiv(value: string): string;
export declare function normalizeDoi(value: string): string;
/** Index entries by arXiv id and DOI so `arxiv:` / `doi:` refs resolve to a citekey. */
export declare function bibRefIndex(entries: ReadonlyMap<string, BibEntry>): BibRefIndex;
export interface CiteResolution {
    readonly ok: boolean;
    /** A citekey in the bibliography, when the ref is a key or maps through arXiv/DOI. */
    readonly key?: string;
    readonly kind: 'citekey' | 'arxiv' | 'doi' | 'unknown';
    readonly reason?: string;
}
/** Resolve `key`, `@key`, `arxiv:...` or `doi:...` against one parsed bibliography. */
export declare function resolveCiteRef(ref: string, read: BibRead): CiteResolution;
/** A stable short fingerprint for an entry, used in UI issue ids. */
export declare function entryFingerprint(entry: BibEntry): string;
