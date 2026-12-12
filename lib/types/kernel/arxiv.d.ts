export interface ArxivEntry {
    readonly id: string;
    readonly title: string;
    readonly authors: string[];
    readonly published: string;
    readonly summary: string;
    readonly categories: string[];
    readonly pdf: string;
}
/** Parse the Atom feed. Pure, so the tests use a recorded fixture. */
export declare function parseArxivFeed(xml: string): ArxivEntry[];
/** A BibTeX key that stays stable and readable: first author + year + first word. */
export declare function bibtexKeyOf(entry: ArxivEntry): string;
/** One BibTeX entry per paper, ready to paste into `paper/references.bib`. */
export declare function bibtexOf(entry: ArxivEntry): string;
export interface ArxivSearchOptions {
    readonly query: string;
    readonly maxResults?: number;
    readonly sortBy?: 'relevance' | 'submittedDate';
    readonly timeoutMs?: number;
}
/**
 * Query the public API. `all:` searches every field; the caller may pass an
 * explicit field prefix (`ti:`, `au:`, `abs:`) and it is preserved.
 */
export declare function searchArxiv(options: ArxivSearchOptions): Promise<ArxivEntry[]>;
