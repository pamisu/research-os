/**
 * Expand one artifact pattern against a project.
 *
 * The table uses two shapes: a whole-segment star (the experiment prereg
 * pattern) and a star inside a segment (the comparison card pattern). The old implementation
 * only understood the first, and silently returned an empty list for the
 * second, which read as "the artifact is missing" no matter how many files the
 * author had written.
 */
export declare function expandPattern(dir: string, pattern: string): Promise<string[]>;
/** Directory listing used by callers that need names, not paths. */
export declare function listNames(dir: string): Promise<string[]>;
