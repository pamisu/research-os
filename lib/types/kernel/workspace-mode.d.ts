/** Marker that pauses enforcement without deleting anything. */
export declare const PAUSE_FILE = ".research-os/paused";
export type WorkspaceMode = 'unjoined' | 'paused' | 'enforced';
/** Whether the workspace ever registered a project. */
export declare function hasRegistry(workspacePath: string): boolean;
/** Whether the human paused this workspace. */
export declare function isPaused(workspacePath: string): boolean;
export declare function workspaceMode(workspacePath: string): WorkspaceMode;
/** Write or remove the pause marker. Returns the resulting mode. */
export declare function setPaused(workspacePath: string, paused: boolean): Promise<WorkspaceMode>;
