export declare const REGISTRY_DIR = ".research-os";
export declare const REGISTRY_FILE = "registry.yaml";
export declare const REGISTRY_PATH = ".research-os/registry.yaml";
export declare const LEGACY_REGISTRY_PATH = "research/projects.yaml";
export declare const PROJECT_ID_RE: RegExp;
export type Lifecycle = 'adopting' | 'active';
export interface ProjectEntry {
    readonly id: string;
    readonly root: string;
    readonly title?: string;
    readonly lifecycle: Lifecycle;
    readonly created?: string;
    readonly demo?: boolean;
    readonly legacy?: boolean;
    /** Archived projects stay registered (files untouched) but leave the active list. */
    readonly archived?: boolean;
}
export interface ProjectInfo extends ProjectEntry {
    readonly title: string;
    readonly stage: string;
    readonly broken?: boolean;
}
export interface WorkspaceInfo {
    readonly id: string;
    readonly path: string;
    readonly title: string;
    readonly current?: boolean;
}
export interface RegistryRead {
    readonly entries: ProjectEntry[];
    readonly source: 'new' | 'legacy' | 'none';
    readonly path: string;
    readonly warnings: string[];
    /** False when a write would discard an unparsed row or an unreadable file. */
    readonly valid: boolean;
}
export interface RootInfo {
    /** POSIX-style path relative to the workspace; `.` for the workspace itself. */
    readonly root: string;
    readonly absolute: string;
    readonly exists: boolean;
    readonly empty: boolean;
}
export declare function isProjectId(value: unknown): value is string;
export declare function normalizeEntries(value: unknown, legacy: boolean, warnings: string[]): {
    entries: ProjectEntry[];
    valid: boolean;
};
/**
 * Read the workspace registry. A missing new registry falls back to the old
 * `research/projects.yaml` list without writing anything; the first mutation
 * persists the migrated entries into the new location.
 */
export declare function readRegistry(workspacePath: string): Promise<RegistryRead>;
/** Persist the registry; a failed atomic rename falls back to a direct write. */
export declare function writeRegistry(workspacePath: string, entries: readonly ProjectEntry[]): Promise<void>;
/**
 * Validate and normalize a project root. Existing paths are realpath-checked;
 * absent paths are checked through their closest existing parent, so a path
 * cannot escape the workspace through `..` or a symlink.
 */
export declare function normalizeProjectRoot(workspacePath: string, rawRoot: string): Promise<RootInfo>;
/** Whether two relative roots are equal or one contains the other. */
export declare function rootsOverlap(left: string, right: string): boolean;
/** Refuse a root that overlaps an existing registration. */
export declare function assertRootAvailable(entries: readonly ProjectEntry[], root: string, id?: string): void;
export declare class ProjectConflictError extends Error {
}
export interface RemovedProject {
    readonly id: string;
    readonly root: string;
    /** Whether the project folder still existed at removal. */
    readonly directoryExisted: boolean;
    /** Files and bytes deleted with the folder; zero when it was already gone. */
    readonly files: number;
    readonly bytes: number;
}
/**
 * Remove one registered project: its folder, its registry row and its adoption
 * records. Called only from a command handler, so it runs on a human keystroke.
 *
 * Fail-closed on the three ways a deletion can go wrong: a `root: .`
 * registration is the workspace itself and is refused outright; a root that no
 * longer resolves the way it was registered (a symlink appeared, the path
 * escaped) refuses and keeps the row; a folder that is simply gone removes the
 * row alone.
 */
export declare function removeProject(workspacePath: string, entry: ProjectEntry): Promise<RemovedProject>;
export interface MovedProject {
    readonly id: string;
    readonly from: string;
    readonly to: string;
}
/**
 * Move one registered project folder and keep the registry pointing at it.
 *
 * Renaming the id and moving the folder are two different promises: the id is
 * what the ledger, the decisions and the human type; the root is where the files
 * are. Doing the move through this function is what keeps the two in step — a
 * bare `mv` leaves a registration pointing at a folder that no longer exists,
 * which the workbench reports as a broken project until someone fixes the file.
 *
 * Fail-closed: the folder moves first and the registry is written second; when
 * the write fails the folder is moved back, so a failed move does not leave a
 * registry row pointing at the old, now-empty path.
 */
export declare function moveProject(workspacePath: string, entry: ProjectEntry, rawRoot: string): Promise<MovedProject>;
/** Resolve a registry-relative root to an absolute path, rejecting escapes. */
export declare function projectRootPath(workspacePath: string, root: string): string;
/** Read a project's `project.yaml`; null means absent, unreadable, or non-mapping. */
export declare function readProjectYaml(root: string): Promise<Record<string, unknown> | null>;
/** Project list for the switcher: registered entries only, with broken roots visible. */
export declare function listProjects(workspacePath: string, read: RegistryRead): Promise<ProjectInfo[]>;
/** Suggested ASCII id from a folder name; the client may override it. */
export declare function suggestId(root: string): string;
/** Whether a directory exists (used by repair and tests). */
export declare function directoryExists(path: string): Promise<boolean>;
