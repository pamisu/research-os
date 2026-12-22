export type LatexEngine = 'latexmk' | 'pdflatex' | 'xelatex' | 'lualatex';
/** Engines in preference order: latexmk drives the passes itself. */
export declare const ENGINE_ORDER: readonly LatexEngine[];
/** Whether one engine answers `--version`. */
export declare function engineAvailable(engine: LatexEngine): boolean;
/** The first engine installed, or `undefined`. */
export declare function detectEngine(preferred?: string): LatexEngine | undefined;
export interface CompileInput {
    readonly root: string;
    readonly ubuntu?: boolean;
    readonly engine?: LatexEngine;
    readonly timeoutMs?: number;
    readonly project?: string;
    readonly skill?: string;
}
export interface CompileResult {
    readonly ok: boolean;
    readonly engine: LatexEngine;
    readonly exitCode: number;
    readonly errors: string[];
    readonly logTail: string;
    readonly pdfBytes?: number;
}
/** Pull the lines a human would act on out of a TeX log. */
export declare function latexErrors(output: string): string[];
export declare function compileLatex(input: CompileInput): Promise<CompileResult>;
