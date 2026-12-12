export interface Venue {
    readonly venue: string;
    /** Pages the venue allows for the body, references and appendix excluded. */
    readonly pages: number;
    /** Explicit body word count, when the venue or the author states one. */
    readonly bodyWords: number;
    readonly wordsPerPage: number;
}
export interface VenueLoad {
    readonly spec: Venue | null;
    /** Why the file could not be used; `null` when it is absent or fine. */
    readonly error: string | null;
}
/** A two-column CS paper runs ~600 words a page; prose-heavy venues differ. */
export declare const DEFAULT_WORDS_PER_PAGE = 600;
/** Parse `paper/venue.yaml`. Throws on anything the audit would have to guess at. */
export declare function parseVenue(text: string): Venue;
/** Read the budget, or explain why there is none. Absent is not an error. */
export declare function loadVenue(root: string): VenueLoad;
