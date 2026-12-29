export interface LexiconEntry {
    /** The concept, in the field's own English name. Look things up by this. */
    readonly concept: string;
    /** The Chinese word this field uses for it. */
    readonly term: string;
    /** One plain sentence a newcomer can follow. */
    readonly definition: string;
}
export interface Lexicon {
    readonly field: string;
    readonly label: string;
    readonly entries: readonly LexiconEntry[];
}
/** Locate the shipped lexicon/ directory from the bundled or the tsc layout. */
export declare function packageLexiconDir(): string;
export declare function parseLexicon(text: string, file: string): Lexicon;
/**
 * The one global lexicon: computer science, security and AI, methods included.
 *
 * It is deliberately broad and deliberately single. A per-project field flag
 * made the human choose a bucket before they knew what the project would need,
 * and it froze a table that should grow. The project's own words live in its
 * glossary, produced at survey; this file is the public vocabulary underneath.
 */
export declare const GLOBAL_LEXICON = "cs-security-ai";
export declare function loadLexicon(dir?: string): Lexicon | undefined;
export declare function resetLexicon(): void;
/** Serialise a lexicon for the project-owned copy under `other/assets/`. */
export declare function serializeLexicon(lexicon: Lexicon): string;
/** The project's own copy, seeded at scaffold time and editable afterwards. */
export declare function readProjectLexicon(root: string): Lexicon | undefined;
/** Read the glossary; a missing or empty file is not an error here. */
export declare function readProjectGlossary(root: string): GlossaryEntry[];
/** The whole lexicon, compactly: one line per concept. */
export declare function renderLexicon(lexicon: Lexicon): string;
export declare const GLOSSARY_PATH = "other/assets/glossary.md";
export declare const PROJECT_LEXICON = "other/assets/lexicon.yaml";
/** One concept the project decided to use, with the word it settled on. */
export interface GlossaryEntry {
    readonly concept: string;
    readonly term: string;
    readonly definition: string;
    /**
     * `project`: this project's word. `field`: a word the wider field should have,
     * nominated for the global table. Promotion is slow and human-decided, which
     * is the point — the global table changes rarely, the project table often.
     */
    readonly scope: 'project' | 'field';
    readonly historical?: boolean;
    /**
     * Where the term actually appeared: a paper reference (arXiv 2609.28915 §3,
     * preferred — the harvest is grounded in what was read) or 全局词表 for a
     * domain-standard word. A term without a source is a term nobody vouches for.
     */
    readonly source?: string;
}
/**
 * Read the glossary table. The format is fixed because the audit reads it:
 *
 *   | 概念（英文） | 用词 | 一句定义 |
 *   | prompt injection | 提示注入 | 把指令藏进…… |
 */
export declare function parseGlossary(text: string): GlossaryEntry[];
/** The glossary as the model reads it before writing. */
export declare function renderGlossary(entries: readonly GlossaryEntry[]): string;
/**
 * Words the human refused, one per line. A term the human rejected is rejected
 * everywhere: this is the one list that overrides the glossary, because the
 * glossary licenses a word while this file retires it.
 *
 * The line may carry the replacement after an arrow, `中介 → mediation`; only
 * the part before the arrow is the rejected word.
 */
export declare const REJECTED_PATH = "other/assets/rejected-terms.md";
export declare function readRejectedTerms(root: string): string[];
/** Rejected words that occur in the text, with the count that makes them visible. */
export declare function rejectedTermHits(root: string, text: string): string[];
export declare const COINED_PATH = "other/assets/coined.md";
export interface CoinedEntry {
    /** The coined term. It lives outside the term base until it is grounded. */
    readonly term: string;
    /** Why no existing word was enough. Without this the coinage is a habit. */
    readonly why: string;
    /** Where it is first used, so a reader can see it in context. */
    readonly where: string;
}
export declare function parseCoined(text: string): CoinedEntry[];
export declare function readCoined(root: string): CoinedEntry[];
/**
 * Words the document itself marked as terms. A phrase quoted once is emphasis;
 * quoted three times it is nomenclature, and nomenclature must be licensed —
 * the term base or the quarantine table, nothing else.
 */
export declare function quotedTerms(text: string): string[];
/**
 * Prose files whose vocabulary the audit and the write receipt both police.
 * Verdicts, reviews and responses are not on the list: there quoting is
 * reporting what someone else wrote, not naming a concept of one's own.
 */
export declare const TERM_AUDITED_FILES: readonly string[];
/**
 * Terms the text uses as nomenclature (quoted and repeated) that neither the
 * glossary nor the quarantine table licenses. One home for the rule: the gate
 * reports it from the audit, the write receipt reports it at the point of
 * writing — mid-turn decay is why the receipt needs it too.
 */
export declare function unlicensedTerms(root: string, text: string, licensed?: ReadonlySet<string>): string[];
