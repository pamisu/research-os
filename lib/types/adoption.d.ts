import type { ProjectEntry } from './registry.js';
export interface StructureReport {
    readonly fixed: boolean;
    readonly missing: string[];
}
export interface ScanItem {
    readonly path: string;
    readonly type: 'file' | 'symlink';
    readonly size: number;
    readonly hash?: string;
}
export interface ScanGroup {
    readonly id: string;
    readonly path: string;
    readonly files: ScanItem[];
    readonly size: number;
    readonly copy: boolean;
    readonly kind: OtherKind;
    readonly sources: readonly string[];
}
export interface ScanReport {
    readonly root: string;
    readonly exists: boolean;
    readonly empty: boolean;
    readonly id?: string;
    readonly title?: string;
    readonly structure: StructureReport;
    readonly known: ScanItem[];
    readonly unclassified: ScanItem[];
    readonly excluded: {
        path: string;
        reason: string;
    }[];
    readonly groups: ScanGroup[];
    readonly entries: OtherEntry[];
    readonly errors: string[];
    readonly truncated: boolean;
    readonly counts: {
        files: number;
        known: number;
        unclassified: number;
        excluded: number;
        copyFiles: number;
        externalFiles: number;
        bytes: number;
        copyBytes: number;
    };
}
export type OtherKind = 'markdown' | 'text' | 'table' | 'image' | 'file';
export interface OtherEntry {
    readonly id: string;
    readonly title: string;
    readonly group?: string;
    readonly kind: OtherKind;
    readonly path?: string;
    readonly sources: readonly string[];
    readonly description: string;
    readonly order: number;
    readonly external: boolean;
    readonly size?: number;
    readonly issues: readonly string[];
    readonly missing: boolean;
    readonly pending: boolean;
}
export interface OtherInvalid {
    readonly index: number;
    readonly id?: string;
    readonly reason: string;
}
export interface OtherState {
    readonly manifest: 'ok' | 'missing' | 'invalid';
    readonly entries: OtherEntry[];
    readonly invalid: OtherInvalid[];
    readonly counts: {
        total: number;
        pending: number;
        invalid: number;
        files: number;
    };
}
export interface AdoptionReport {
    readonly version: 1;
    readonly project: string;
    readonly root: string;
    readonly scannedAt: string;
    readonly scan: Omit<ScanReport, 'entries'>;
    readonly added: number;
    readonly errors: string[];
}
export interface AdoptionCheck {
    readonly scan: ScanReport;
    readonly other: OtherState;
    readonly structure: StructureReport;
    readonly unmapped: string[];
    readonly errors: string[];
    readonly pending: number;
    readonly pass: boolean;
}
/** Fixed directories; no gated file is created as a placeholder. */
export declare const SCAFFOLD_DIRS: readonly ["claims", "literature", "comparisons", "rulings", "lessons", "experiments", "evidence", "paper", "paper/figures", "reviews", "ledger", "other", "other/files", "other/assets"];
export declare const OTHER_INDEX = "other/index.yaml";
export declare const OTHER_README = "other/README.md";
export declare const MAX_SCAN_FILES = 20000;
export declare const MAX_COPY_FILE: number;
export declare const MAX_HASH_FILE: number;
export declare const MAX_COPY_TOTAL: number;
export declare const MAX_OTHER_ENTRIES = 500;
export declare const PROJECT_README = "README.md";
/**
 * What each directory is for, written into the project so it survives a pause.
 *
 * The prompt section is empty when the workspace is paused, and a model that
 * meets `project.yaml` with `stage:` and a `decisions/` directory will edit them
 * like configuration. This file answers "what is this folder" without costing a
 * token per turn, and it stays readable to the human. `README.md` is already in
 * the audit's allowed root documents, so it is not noise.
 */
export declare const PROJECT_README_TEXT = "# \u8FD9\u4E2A\u76EE\u5F55\u662F\u4E00\u4E2A\u79D1\u7814\u9879\u76EE\uFF08Research OS\uFF09\n\n\u6846\u67B6\u7BA1\u7684\u662F**\u987A\u5E8F**\uFF1A\u4E09\u6BB5\u5404\u4EA4\u4EC0\u4E48\u6750\u6599\u3001\u54EA\u4E00\u6B65\u5FC5\u987B\u7531\u4EBA\u70B9\u5934\u3002\u6587\u4EF6\u672C\u8EAB\u662F\u552F\u4E00\u7684\u771F\u76F8\uFF0C\u754C\u9762\u4E0A\u7684\u6BCF\u4E2A\u6570\u5B57\u90FD\u662F\u4ECE\u8FD9\u91CC\u8BFB\u51FA\u6765\u7684\uFF0C\u6240\u4EE5\u60F3\u6539\u754C\u9762\u4E0A\u7684\u5185\u5BB9\u5C31\u53BB\u6539\u6587\u4EF6\u3002\u4E0B\u9762\u8FD9\u5F20\u8868\u8BF4\u660E\u6BCF\u4E2A\u76EE\u5F55\u662F\u5E72\u4EC0\u4E48\u7684\u3002\n\n\u4E09\u4E2A\u9636\u6BB5\uFF1A**\u7ACB\u9898**\uFF08\u4EA4\u4E00\u4EFD\u65B9\u6848\uFF09\u3001**\u5B9E\u8BC1**\uFF08\u4EA4\u8BC1\u636E\uFF09\u3001**\u6210\u7A3F**\uFF08\u4EA4\u8BBA\u6587\u4E0E\u6C47\u62A5\uFF09\u3002\u6BB5\u5185\u4E0D\u9700\u8981\u4EBA\u5BA1\u6279\uFF0C\u4EBA\u53EF\u4EE5\u968F\u65F6\u6253\u65AD\u6539\uFF1B\u6BB5\u4E0E\u6BB5\u4E4B\u95F4\u53EA\u6709\u4E24\u4E2A\u52A8\u4F5C\uFF0C`/ros-pass` \u901A\u8FC7\u3001`/ros-back <\u7406\u7531>` \u56DE\u9000\u3002\n\n| \u76EE\u5F55 / \u6587\u4EF6 | \u653E\u4EC0\u4E48 | \u8C01\u80FD\u6539 |\n|---|---|---|\n| `project.yaml` | \u9879\u76EE\u8EAB\u4EFD\u4E0E\u5F53\u524D\u9636\u6BB5\uFF08`stage`\uFF09 | **\u53EA\u80FD\u7531\u4EBA**\uFF1A`/ros-pass`\u3001`/ros-back` |\n| `plan.md` | \u552F\u4E00\u7684\u6D3B\u52A8\u65B9\u6848\uFF0C\u5E26 `version`\uFF1A\u7F3A\u53E3\u3001\u6D1E\u5BDF\u3001\u6311\u6218\u4E0E\u7EC4\u4EF6\u3001\u53CD\u4F8B\u3001\u5BF9\u7167\u3001\u5224\u636E\u4E0E\u9884\u7B97\u3001\u98CE\u9669\u3002\u53EA\u5199\u5F53\u524D\u8FD9\u6761\u8DEF\u7EBF\uFF0C\u6CA1\u6709\u5386\u53F2\u8282 | \u542F\u7528\u65F6\u7531\u6280\u80FD\u5199\uFF08`/ros-frame`\uFF09\uFF0C\u6BCF\u6539\u4E00\u7248 `version` \u52A0\u4E00 |\n| `handoff.md` | \u4F1A\u8BDD\u4EA4\u63A5\uFF1A\u73B0\u5728\u5728\u54EA\u3001\u4E0B\u4E00\u6B65\u505A\u4EC0\u4E48\u3001\u54EA\u91CC\u8FD8\u6CA1\u5B9A\u3002\u7ED9\u4E0B\u4E00\u4E2A\u4F1A\u8BDD\uFF08\u6216\u4E0B\u4E00\u4E2A\u6A21\u578B\uFF09\u63A5\u7740\u5E72\uFF1B\u6BCF\u4E2A\u9636\u6BB5\u95E8\u7981\u90FD\u8981\u6C42\u5B83\u5B58\u5728\u4E14\u4E0D\u843D\u540E | \u6280\u80FD\u5199\uFF08`/ros-session`\uFF09\uFF0C\u4EFB\u4F55\u9636\u6BB5\u90FD\u5199\u540C\u4E00\u4EFD |\n| `rulings/` | `rulings.yaml`\uFF1A\u4EBA\u8BF4\u8FC7\u7684\u8BDD\uFF0C\u9010\u5B57\uFF0C\u6BCF\u6761\u5E26\u4E00\u4E2A\u68C0\u67E5\u65B9\u5F0F\uFF1B\u53EA\u589E\u4E0D\u5220 | \u6280\u80FD\u6309\u4EBA\u539F\u8BDD\u8F6C\u5F55\uFF0C\u4EBA\u53EF\u6539 |\n| `lessons/` | `lessons.yaml`\uFF1A\u6BCF\u6761\u88AB\u653E\u5F03\u7684\u8DEF\u7EBF\u4E00\u884C\uFF08route / why / cite / revive_if / salvaged\uFF09\uFF1B\u4EA7\u7269\u5DF2\u5220\uFF0C\u4E0D\u662F\u5F52\u6863\u533A | \u7531 `research_retire` \u5199 |\n| `comparisons/` | \u5BF9\u7167\u5361\uFF1A\u5E38\u89C1\u505A\u6CD5 vs \u4F18\u79C0\u505A\u6CD5\uFF0C\u5404\u5E26\u539F\u6587\u4E00\u53E5\uFF1B`_targets.yaml` \u56FA\u5B9A\u4E09\u7BC7\u5BF9\u7167\u5DE5\u4F5C | \u542F\u7528\u65F6\u7531\u6280\u80FD\u5199 |\n| `literature/` | `survey.md` \u8C03\u7814\u7ED3\u8BBA\u3001`novelty.md` \u4E0E\u6700\u8FD1\u90BB\u7684\u5DEE\u522B\u3001`search-log.yaml` \u68C0\u7D22\u8BB0\u5F55\u3001`text/` \u5168\u6587\u62BD\u53D6 | \u542F\u7528\u65F6\u7531\u6280\u80FD\u5199 |\n| `claims/` | `claims.yaml`\uFF1A\u4E00\u6761\u6761\u53EF\u88AB\u63A8\u7FFB\u7684\u4E3B\u5F20\uFF08\u72B6\u6001\u3001\u8BC1\u636E\u5F15\u7528\uFF09 | \u542F\u7528\u65F6\u7531\u6280\u80FD\u5199 |\n| `experiments/` | \u6BCF\u4E2A\u5B9E\u9A8C\u4E00\u4E2A\u76EE\u5F55\uFF1A`prereg.yaml`\u3001`results.json`\u3001`verdict.md`\u3001`run.yaml` | \u7531\u6280\u80FD\u5199\uFF08`/ros-prove`\uFF09\uFF1B\u8DD1\u5B9E\u9A8C\u7528\u7684\u811A\u672C\u653E `other/assets/` |\n| `evidence/` | `frozen.yaml`\uFF1A\u6BCF\u4E2A\u53EF\u5F15\u7528\u6570\u5B57\u4E00\u884C\uFF0C\u5199\u660E\u6765\u6E90\u3001run\u3001\u79CD\u5B50 | \u7531\u6280\u80FD\u5199\uFF08`/ros-prove`\uFF09 |\n| `paper/` | `main.tex`\u3001`claims-map.yaml`\u3001`figures/` | \u542F\u7528\u65F6\u7531\u6280\u80FD\u5199\uFF08`/ros-present`\uFF09 |\n| `reviews/` | \u5BA1\u7A3F\u610F\u89C1 `review.md` \u4E0E\u9010\u6761\u56DE\u5E94 `responses.yaml` | \u540C\u4E0A |\n| `ledger/` | \u64CD\u4F5C\u8BB0\u5F55\uFF08\u8FFD\u52A0\u5199\uFF0C\u4E0D\u6539\u5386\u53F2\uFF09 | \u6846\u67B6\u5199 |\n| `other/` | \u653E\u4E0D\u8FDB\u4E0A\u9762\u4EFB\u4F55\u4E00\u683C\u7684\u8349\u7A3F\u3001\u6570\u636E\u8BF4\u660E\u3001\u4E34\u65F6\u811A\u672C | \u968F\u4FBF\u5199\uFF1B`other/README.md` \u6709\u89C4\u5219 |\n\n\u4E09\u6761\u89C4\u77E9\uFF0C\u4EFB\u4F55\u65F6\u5019\u90FD\u6210\u7ACB\uFF1A\n\n1. `stage`\u3001`ledger/` \u5C5E\u4E8E\u4EBA\u7C7B\uFF0C\u4E0D\u8981\u81EA\u5DF1\u6539\u2014\u2014\u60F3\u8BA9\u9879\u76EE\u524D\u8FDB\uFF0C\u8BF7\u4EBA\u7C7B\u6572 `/ros-pass`\u3002\n2. \u7ED3\u8BBA\u8981\u843D\u5728\u4E0A\u9762\u8FD9\u4E9B\u6587\u4EF6\u91CC\uFF1B\u804A\u5929\u8BB0\u5F55\u4E0D\u7B97\u6570\u3002\n3. \u4EA7\u7269\u91CC\u5199\u7740 `based_on_plan`\u3002\u65B9\u6848\u5728\u4EFB\u4F55\u9636\u6BB5\u90FD\u80FD\u6539\uFF1A\u5199\u5165\u901A\u9053\u6BD4\u8F83\u5185\u5BB9\uFF0C\u5185\u5BB9\u53D8\u4E86\u5C31\u52A0\u7248\u672C\uFF1B\u7ACB\u9898\u6587\u6863\u4E0E claims \u6309\u65B0\u7248\u91CD\u7B7E\uFF0C\u5B9E\u9A8C\u4E0E\u51BB\u7ED3\u8868\u4FDD\u7559\u539F\u7248\u672C\uFF0C\u53EA\u4F5C\u6EAF\u6E90\u3002\u8DEF\u7EBF\u786E\u5B9E\u6B7B\u4E86\uFF0C\u624D\u5199\u4E00\u6761\u6559\u8BAD\u518D\u7528 `research_retire` \u6E05\u9000\uFF0C\u4E0D\u6253\u5F52\u6863\u6807\u7B7E\u3002\n\n## \u548C\u7814\u7A76\u8005\u7684\u4EA4\u6D41\u5408\u540C\n\n1. \u7ED3\u8BBA\u5148\u884C\uFF1B\u533A\u5206\u4E8B\u5B9E\uFF08\u8DEF\u5F84/\u8868\u53F7\uFF09\u3001\u63A8\u65AD\uFF08\u4F9D\u636E\uFF09\u3001\u731C\u6D4B\uFF08\u6807\u660E\uFF09\u3002\n2. \u4E0D\u7528\"\u8FD9\u4E0D\u4EE3\u8868 X \u4E5F\u4E0D\u4EE3\u8868 Y\"\u6536\u5C3E\uFF1A\u8981\u4E48\u7ED9\u5224\u51B3\uFF0C\u8981\u4E48\u7ED9\u4E00\u4E2A\u80FD\u5B9A\u6848\u7684\u8BCA\u65AD\u3002\n3. \u7814\u7A76\u8005\u7684\u8BDD\u5206\u4E09\u5C42\uFF1A\u76EE\u6807/\u7EA6\u675F\u5FC5\u987B\u9075\u5B88\uFF1B\u9886\u57DF\u5224\u65AD\u53EF\u8D28\u7591\u4F46\u9700\u8BC1\u636E\uFF1B\u65B9\u6CD5\u731C\u6D4B\u53EF\u66FF\u6362\uFF0C\u4E0D\u5F97\u5F53\u89C4\u683C\u6267\u884C\u3002\n4. \u4E0D\u540C\u610F\u67D0\u4E2A\u5224\u65AD\u65F6\uFF0C\u7528\u4E00\u884C\u5199\u51FA\u6765\uFF08\u4E0D\u540C\u610F\u7684\u70B9 + \u8BC1\u636E\uFF09\uFF0C\u4E0D\u8981\u6C89\u9ED8\u7167\u505A\u3002\n5. \u8BA8\u8BBA\u65B9\u5411\u65F6\u6BD4\u8F83\u53EF\u884C\u7684\u505A\u6CD5\u548C\u4EE3\u4EF7\uFF0C\u8BF4\u660E\u63A8\u8350\u7406\u7531\uFF0C\u7531\u7814\u7A76\u8005\u51B3\u5B9A\u3002\u64CD\u4F5C\u95EE\u9898\u76F4\u63A5\u7B54\u3002\n\n> \u5982\u679C\u4FA7\u680F\u7684 Research OS \u662F**\u7070\u70B9\u6216\u9EC4\u70B9**\uFF0C\u8BF4\u660E\u8FD9\u4E2A\u5DE5\u4F5C\u533A\u6CA1\u542F\u7528\u3001\u6216\u88AB\u4EBA\u6682\u505C\u4E86\uFF1A\u6B64\u523B\u6CA1\u6709\u4EFB\u4F55\u62E6\u622A\uFF0C\n> \u4F60\u53EF\u4EE5\u76F4\u63A5\u8BFB\u5199\u4EFB\u4F55\u6587\u4EF6\u3002\u6062\u590D\u62E6\u622A\u7531\u4EBA\u7C7B\u6572 `/ros-enable`\uFF08\u672A\u542F\u7528\u7684\u76EE\u5F55\u6572 `/ros-project new \u2026`\uFF09\u3002\n\uFF08\u672A\u542F\u7528\u7684\u76EE\u5F55\u6572 `/ros-project new \u2026`\uFF09\u3002\n";
/**
 * A path the caller asked for that cannot be served.
 *
 * Not every failure is the server's: a traversal attempt or a missing folder is
 * the request's fault. Carrying the status keeps the route honest instead of
 * reporting 500 for "you asked for the wrong path".
 */
export declare class PathError extends Error {
    readonly status: 400 | 404;
    constructor(status: 400 | 404, message: string);
}
/** Check the fixed structure without creating anything. */
export declare function structureReport(root: string): Promise<StructureReport>;
/** Write the folder explanation into a project that predates it. Never overwrites. */
export declare function ensureProjectReadme(root: string): Promise<boolean>;
/** Create the fixed scaffold. Existing files are never overwritten. */
export declare function ensureScaffold(root: string, meta: {
    id: string;
    title: string;
}): Promise<StructureReport>;
/** Read-only inventory and preview; this function never writes. */
export declare function scanProject(workspacePath: string, rawRoot: string): Promise<ScanReport>;
/** Parse and validate `other/index.yaml`; malformed entries remain visible. */
export declare function readOther(root: string): Promise<OtherState>;
/** Apply the fixed scaffold and baseline other entries. Original files stay in place. */
export declare function applyProject(workspacePath: string, entry: ProjectEntry, scan?: ScanReport): Promise<{
    scan: ScanReport;
    other: OtherState;
    added: number;
    errors: string[];
    report: AdoptionReport;
}>;
/** Recompute adoption completeness from the current files and manifest. */
export declare function checkAdoption(workspacePath: string, entry: ProjectEntry): Promise<AdoptionCheck>;
/** Idempotently add missing fixed structure; no inventory and no lifecycle change. */
export declare function repairProject(workspacePath: string, entry: ProjectEntry): Promise<{
    structure: StructureReport;
    other: OtherState;
}>;
/** Read a small text preview from a project-relative path. */
export declare function readProjectFile(workspacePath: string, entry: ProjectEntry, rawPath: string): Promise<{
    relative: string;
    absolute: string;
}>;
/** Resolve an existing path for image/raw serving, checking symlink escapes. */
export declare function resolveAssetPath(workspacePath: string, entry: ProjectEntry, rawPath: string): Promise<{
    relative: string;
    absolute: string;
}>;
