export interface ViewState {
    /** Card ids in display order; ids absent here keep their natural order. */
    order: string[];
    /** Free-text note per card id. */
    notes: Record<string, string>;
}
export declare const EMPTY_VIEW: ViewState;
export declare function storageKey(workspaceId: string): string;
export declare function loadViewState(workspaceId: string): ViewState;
export declare function saveViewState(workspaceId: string, state: ViewState): void;
/**
 * Apply a saved order to the ids actually present. Unknown ids are dropped and
 * missing ids are appended, so a renamed card never disappears from the page.
 */
export declare function applyOrder(order: readonly string[], ids: readonly string[]): string[];
/** Move one id to the position of another, keeping the rest in place. */
export declare function moveBefore(order: readonly string[], id: string, target: string): string[];
/**
 * A do-nothing api for callers that render without a workspace (tests, a
 * server-rendered shell). Reads return empty, writes are dropped.
 */
export declare const NOOP_VIEW: ViewStateApi;
export interface ViewStateApi {
    order(ids: readonly string[]): string[];
    note(id: string): string;
    setNote(id: string, text: string): void;
    move(id: string, target: string): void;
    reset(): void;
}
/** One workspace's view state, persisted on every change. */
export declare function useViewState(workspaceId: string): ViewStateApi;
