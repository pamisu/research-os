/**
 * Deterministic style checks for research prose.
 *
 * The checker is deliberately conservative: it flags the mechanical patterns
 * that make AI-assisted research writing hard to read (defensive chains, vague
 * attribution, false balance, absolute+disclaimer pairs, long sentences,
 * jargon runs, term drift, duplicated sentences, missing connectives, vague
 * quantifiers, hedge density, fake causal connectives, abstraction without an
 * action). It never claims to judge scientific quality, and every issue is a
 * warning that the author/reviewer can accept or override.
 *
 * The rules are heuristics, not a grammar checker. They are tuned for Chinese
 * research prose with English terms; LaTeX commands and YAML frontmatter are
 * stripped before matching so a paper's markup does not create false positives.
 */
export type StyleSeverity = 'warning' | 'info';
export interface StyleIssue {
    readonly code: string;
    readonly severity: StyleSeverity;
    /** 1-based line in the original text. */
    readonly line: number;
    readonly message: string;
    readonly excerpt: string;
    readonly fix: string;
}
/** Sentence-length distribution of the example paragraphs the prose imitates. */
export interface LengthBaseline {
    readonly median: number;
    readonly p90: number;
    /** Where the numbers came from, so a receipt can name the corpus. */
    readonly source: string;
}
export interface LengthProfile {
    readonly median: number;
    readonly p90: number;
    readonly max: number;
    /** Sentences longer than twice the baseline p90, when a baseline exists. */
    readonly over: number;
}
export interface StyleReport {
    readonly issues: StyleIssue[];
    readonly counts: Readonly<Record<string, number>>;
    readonly paragraphs: number;
    readonly sentences: number;
    /** Measured sentence lengths, so a receipt can compare against the examples. */
    readonly lengths?: LengthProfile;
}
export interface StyleOptions {
    readonly path?: string;
    readonly lang?: 'zh' | 'en' | 'auto';
    /**
     * The sentence-length distribution measured from the paper paragraphs the
     * author imitates. Absent means the project has no example corpus yet, and
     * the check says so instead of inventing a fixed limit.
     */
    readonly baseline?: LengthBaseline;
}
/**
 * Chinese-character length of every prose sentence in a text. Exported because
 * the example corpus is measured with the same ruler as the draft: a limit taken
 * from a paper paragraph and a limit taken from the draft's own median are only
 * comparable when both are counted the same way.
 */
export declare function sentenceLengths(text: string, path?: string): number[];
/** Distribution of a text's sentence lengths, for the example corpus. */
export declare function lengthBaseline(text: string, source: string, path?: string): LengthBaseline | undefined;
/**
 * Check one prose file. `path` only changes LaTeX handling; it is not used to
 * whitelist rules. The returned issues are sorted by line.
 */
export declare function checkStyle(text: string, options?: StyleOptions): StyleReport;
/** Whether a contract path carries prose that should be style-checked. */
export declare function isProsePath(path: string): boolean;
/**
 * The compact voice block every prose receipt carries. A rule read at the top
 * of a turn does not survive to section seven, and the receipt is the last
 * thing read before the next write — so the density rules ride on it as a
 * three-line compression. The one home for the full rules, the measured
 * densities and the bad/good pairs is skills/references/ros-voice.md.
 */
/**
 * A stable fingerprint of the rule set, so a write can record which rules judged
 * it. The rules themselves stay named in the check functions; this is the version
 * a ledger row can point at.
 */
export declare const STYLE_RULESET = "style-10";
export declare const VOICE_RECEIPT: string;
