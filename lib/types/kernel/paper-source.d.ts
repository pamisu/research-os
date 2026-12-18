/** One registered project, absolute root. Same shape the gate uses. */
export interface PaperRoot {
    readonly id: string;
    readonly root: string;
}
interface PaperId {
    readonly id: string;
    readonly ext?: 'txt' | 'pdf';
}
/** The arXiv id a `source` string names, or undefined when it is a path. */
export declare function paperIdOf(raw: string): PaperId | undefined;
export interface PaperSource {
    /** The text, ready to be written into `literature/text/`. */
    readonly text: string;
    /** Absolute path the text came from; the batch path derives the name from it. */
    readonly absolute: string;
    /** Where it came from, as a path relative to the project or the workspace. */
    readonly relative: string;
    /** Other copies of the same paper that were found and not used. */
    readonly alternatives: readonly string[];
    /** True when the file was a PDF that `pdftotext` turned into text. */
    readonly converted: boolean;
}
export interface PaperSourceInput {
    readonly workspacePath: string;
    /** Project the copy lands in; its own copies are searched first among projects. */
    readonly targetRoot: string;
    readonly roots: readonly PaperRoot[];
    readonly raw: string;
}
/**
 * Every copy of one paper, in the order they should be tried: the workspace
 * library, then the target project, then the other projects in registry order.
 */
export declare function findPaperFiles(workspacePath: string, targetRoot: string, roots: readonly PaperRoot[], paper: PaperId): Promise<string[]>;
/**
 * Turn a PDF into text with `pdftotext`.
 *
 * Spawning a system tool is the same bargain the LaTeX compile makes: no parser
 * dependency in the package, and a clear error when the tool is absent. The
 * audit reads the text file, so "PDF 我觉得可以" is answered by converting once.
 */
export declare function extractPdfText(absolute: string): Promise<string>;
/** Read the text a `source` argument names, converting a PDF when needed. */
export declare function readPaperSource(input: PaperSourceInput): Promise<PaperSource>;
/** A batch is a one-line request: a list of ids/paths, or one directory. */
export interface PaperSources {
    readonly items: readonly PaperSource[];
    /** True when more than one paper is coming, so the caller writes them in a loop. */
    readonly batch: boolean;
}
/** One shared library should not be able to fill a project by accident. */
export declare const MAX_BATCH_PAPERS = 100;
/**
 * Every text a `source` argument names.
 *
 * "把 A 项目那一批共享过来" has two honest spellings: list the ids, or name the
 * directory they sit in. Both end up here. A directory contributes its `.txt` and
 * `.pdf` files (PDFs are converted), and the caller writes one contract file per
 * paper so the ledger keeps one row per paper.
 */
export declare function readPaperSources(input: PaperSourceInput): Promise<PaperSources>;
/** `2609.30217.pdf` becomes `2609.30217.txt`: literature/text/ only holds text. */
export declare function targetNameOf(absolute: string): string;
export {};
