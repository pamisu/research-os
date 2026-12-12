/** Thin HTTP client for the Research OS host routes. */
import type { FilePreview, ProjectInfo, ProjectState, SkillCatalogWire, WorkspaceInfo } from './types.js';
/** The DSH session id in this browser, when the shell has written one. */
export declare function currentSessionId(): string;
export declare function apiGet<T>(path: string): Promise<T>;
export declare function apiPost<T>(path: string, body: Record<string, unknown>): Promise<T>;
/**
 * The workbench reads; it does not write. Every function below is a GET except
 * `select`, which records which project the human is looking at (view state the
 * kernel needs to resolve "this session's project"). Stage moves are session
 * commands — `/ros-pass`, `/ros-back` — not HTTP calls.
 */
/** Mirrors `src/kernel/workspace-mode.ts`: one switch, three answers. */
export type WorkspaceMode = 'unjoined' | 'paused' | 'enforced';
export interface ProjectList {
    workspace: {
        id: string;
        path: string;
        title: string;
    };
    mode: WorkspaceMode;
    projects: ProjectInfo[];
    selected: string | null;
    registry: {
        source: string;
        path: string;
        warnings: string[];
    };
}
export declare const api: {
    workspaces(): Promise<{
        workspaces: WorkspaceInfo[];
        current: string | null;
        mode: WorkspaceMode;
    }>;
    projects(workspace: string): Promise<ProjectList>;
    state(workspace: string, project: string): Promise<ProjectState>;
    skills(): Promise<SkillCatalogWire>;
    preview(workspace: string, project: string, path: string): Promise<FilePreview>;
    select(workspace: string, project: string): Promise<{
        project: string;
    }>;
};
/** The slash command that opens the write channel for one skill. */
export declare function sessionCommand(skill: string): string;
/** Copy text, falling back to a hidden textarea when the clipboard is denied. */
export declare function copyText(text: string): Promise<boolean>;
/** Focus the chat composer so a copied short command is one paste away. */
export declare function focusComposer(): void;
