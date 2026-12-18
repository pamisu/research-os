type Listener = () => void;
/** Three workbench presentations: closed, docked (non-modal), expanded. */
export type WorkbenchView = 'closed' | 'dock' | 'expanded';
/** Tiny external store shared by the sidebar toggle, the dock and the overlay. */
export declare const panelStore: {
    view: () => WorkbenchView;
    isOpen: () => boolean;
    isExpanded: () => boolean;
    isDocked: () => boolean;
    setView(next: WorkbenchView): void;
    openDock(): void;
    openExpanded(): void;
    close(): void;
    /** V2 compatibility: true opens the dock, false closes the workbench. */
    setOpen(next: boolean): void;
    /**
     * The sidebar button opens the full workbench, not the narrow drawer: the
     * drawer sits on the same side of the screen as the button, so making it the
     * default only added a second click and a trip across the window. The drawer
     * stays reachable from the workbench's top bar.
     */
    toggle(): void;
    subscribe(listener: Listener): () => void;
};
export interface KernelStatus {
    /** 待重签项数（方案改了、立题文档或 claims 还是旧版）；驱动侧栏角标。 */
    readonly pending: number;
    readonly stage: string;
    readonly project: string;
    readonly projectTitle: string;
    readonly gatePass: boolean;
    readonly error: string | null;
    /** How many live projects this workspace has; 0 with `enforced` cannot happen. */
    readonly projects: number;
    /** `unjoined` greys the light, `paused` ambers it, `enforced` makes it green. */
    readonly mode: 'unjoined' | 'paused' | 'enforced';
    /** Whether the project list finished loading at least once. */
    readonly ready: boolean;
}
/** Shared status published by the dock so the sidebar badge stays accurate. */
export declare const kernelStatus: {
    getSnapshot: () => KernelStatus;
    set(patch: Partial<KernelStatus>): void;
    subscribe(listener: Listener): () => void;
};
export {};
