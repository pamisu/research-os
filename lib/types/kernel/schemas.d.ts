export type ArtifactSchema = 'route-card/v1' | 'claims/v1' | 'prereg/v1' | 'results/v1' | 'verdict/v1' | 'survey/v1' | 'novelty/v1' | 'claims-map/v1' | 'venue/v1' | 'handoff/v1' | 'review/v1' | 'search-log/v1' | 'run/v1' | 'responses/v1' | 'decision/v1' | 'plan/v1' | 'comparison/v1' | 'frozen/v1' | 'rulings/v1' | 'lessons/v1';
export interface Validation {
    readonly ok: boolean;
    readonly errors: string[];
    readonly data?: Record<string, unknown>;
}
export interface Frontmatter {
    readonly data: Record<string, unknown>;
    readonly body: string;
    readonly errors: string[];
    readonly present: boolean;
}
export declare const CLAIM_STATUS: readonly ["pending", "supported", "refuted", "invalidated", "contested"];
export declare const FRAMINGS: readonly ["within", "reframe"];
export declare const NEXT_CHANGES: readonly ["config", "implementation", "scoring", "method", "stop", "minimal_reproduction"];
export declare const DATA_STRATEGIES: readonly ["public_first", "independent_oracle", "self_built"];
export declare const VERDICTS: readonly ["support", "refute", "uncertain"];
export declare const ATTRIBUTIONS: readonly ["config", "implementation", "scoring", "method"];
export declare const REVIEW_VERDICTS: readonly ["PASS", "WARN", "FAIL"];
export declare const NOVELTY_TYPES: readonly ["A", "B", "C"];
export declare const PREREG_STATUS: readonly ["draft", "approved"];
export declare const RESPONSE_STATUS: readonly ["addressed", "disputed", "partial", "pending"];
export declare const REVIEWER_ROLES: readonly ["novelty", "rigor", "clarity", "reproducibility"];
/** How much of a paper was actually read; a veto needs `full`. */
export declare const READ_DEPTHS: readonly ["full", "abstract", "title"];
/** Split a Markdown file into YAML frontmatter and body. */
export declare function splitFrontmatter(text: string): Frontmatter;
export declare function validateData(schema: ArtifactSchema, data: Record<string, unknown>): string[];
/** Parse and validate artifact text. */
export declare function validateText(schema: ArtifactSchema, text: string): Validation;
/** Read one artifact; `undefined` means absent. */
export declare function validateFile(root: string, relative: string, schema: ArtifactSchema): Promise<Validation | undefined>;
/** The schema a fixed contract path must satisfy, when it has one. */
export declare function schemaForPath(relative: string): ArtifactSchema | undefined;
/** Replace a top-level field in a YAML mapping without touching the rest. */
export declare function patchYamlField(text: string, field: string, value: unknown): string;
