import type { Stage } from './stage.js';
import type { Venue } from './venue.js';
/** "A fair share of the body" in percent. Used by the paper card only. */
export interface CardShare {
    readonly min: number;
    readonly max: number;
}
export interface CardItems {
    readonly min: number;
    readonly max: number;
}
export interface CardPair {
    /** A sentence in the shape the model actually produces. */
    readonly bad: string;
    /** One word for what is wrong: 空 / 比喻 / 越界 / 没分母 / 造词. */
    readonly why: string;
    /** The same move done right. ⟨…⟩ marks a fact this project must supply. */
    readonly good: string;
    /** The condition under which the good sentence is legitimate. */
    readonly when: string;
}
export interface CardSection {
    readonly id: string;
    readonly title: string;
    /** The question this section answers — the thing the model must actually do. */
    readonly ask: string;
    /**
     * The shape of the section: how many sentences, in what order, one table with
     * which columns. This replaces a word budget: a section that must be "four
     * sentences in this order" cannot sprawl, and it still may run long when the
     * content genuinely needs it.
     */
    readonly form?: string;
    /** Present when the section is a list; `form` then describes one item. */
    readonly items?: CardItems;
    /** Percent of the body. Orientation for the paper card; never enforced. */
    readonly share?: CardShare;
    /** Other titles the same section may carry: Method / Methodology, Results. */
    readonly aliases?: readonly string[];
    readonly pairs?: readonly CardPair[];
    readonly optional?: boolean;
}
export interface Card {
    readonly stage: CardStage;
    readonly path: string;
    readonly title: string;
    readonly purpose: string;
    readonly note?: string;
    /** How to size the document: the paper card points at the venue budget. */
    readonly guide?: string;
    /**
     * Written by the author rather than dictated by the card: sections the card
     * never named are allowed and the order is reported but not enforced.
     * The paper is the only such artifact; every internal contract is strict.
     */
    readonly flexible?: boolean;
    /** What the counts mean: Chinese prose in 字, an English paper in words. */
    readonly unit: 'chars' | 'words';
    readonly sections: readonly CardSection[];
}
export interface CardIssue {
    readonly code: string;
    readonly severity: 'error' | 'warning';
    readonly message: string;
    readonly fix: string;
}
export interface CardLoad {
    readonly cards: readonly Card[];
    /** Files that could not be read or parsed; a broken card must be loud. */
    readonly errors: readonly string[];
}
/** The one budget the framework does not invent: the venue's own. */
export interface CardBudget {
    readonly bodyWords: number;
    readonly wordsPerPage: number;
}
/** `review` and `session` are cross-stage skills: cards without being stages. */
export type CardStage = Stage | 'review' | 'session';
/** Locate the shipped cards/ directory from the bundled or the tsc layout. */
export declare function packageCardsDir(): string;
/** Parse one card file. Throws with a path-bearing message so a bad card is findable. */
export declare function parseCard(text: string, file: string): Card;
/** Load every card once. A malformed card is reported, never thrown: the audit
 *  must keep working when the human is editing a card mid-session. */
export declare function loadCards(dir?: string): CardLoad;
/** Drop the cache — tests, after an edit to the cards. */
export declare function resetCards(): void;
export declare function cardsForStage(stage: string, load?: CardLoad): readonly Card[];
/** Match an artifact path against a card, accepting the experiment-wide glob. */
export declare function cardForPath(path: string, load?: CardLoad): Card | undefined;
export declare function renderCard(card: Card): string;
export declare function renderCards(cards: readonly Card[]): string;
/**
 * One line that turns the card's share ranges into this project's pages.
 *
 * The card says "Introduction is 8–16% of the body"; only the venue says what a
 * body is. The line arrives with the card at skill start, because "about one
 * page" is a thing an author can act on and "8–16%" is a thing they translate in
 * their head, once per section.
 */
export declare function shareGuide(card: Card, venue: Venue | null): string;
export interface DocSection {
    readonly title: string;
    readonly body: string;
}
/** Code-point length: a Chinese character counts as one. */
export declare function charCount(text: string): number;
/** English prose is measured in words; Chinese prose in characters. */
export declare function wordCount(text: string): number;
export declare function measure(text: string, unit: 'chars' | 'words'): number;
export declare function normalizeHeading(raw: string): string;
/**
 * Split an artifact into its top-level sections.
 *
 * Markdown splits on `##` with the frontmatter excluded; LaTeX splits on
 * `\section{...}`. Subsections stay inside their parent in both cases.
 */
export declare function docSections(text: string, file?: string): DocSection[];
/** List items in a section body: bullets, numbered lines, table rows. */
export declare function sectionItems(body: string): string[];
/**
 * Where each section landed, section by section.
 *
 * Returned by the write tool so the next edit can be targeted: without it the
 * model re-reads a four-kilobyte document to learn which section drifted, and
 * re-reading is half the cost of rewriting. This is a receipt, not a quota:
 * the numbers are followed by the shape the section owes, and a problem only
 * appears when the shape is broken.
 */
export declare function sectionTable(file: string, text: string, card: Card, budget?: CardBudget): string;
/**
 * Check one artifact against its card.
 *
 * The hard errors are about structure: a section the card never named (strict
 * cards), a required section that is missing, a section with no content at all,
 * and — for internal contracts — broken order. Length is never an error; a
 * share far from the card's range is a warning, and only when the project has
 * declared its own page budget.
 */
export declare function checkAgainstCard(file: string, text: string, card: Card, options?: {
    readonly budget?: CardBudget;
}): CardIssue[];
