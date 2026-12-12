let view = 'closed';
const listeners = new Set();
function emit() {
    for (const listener of listeners)
        listener();
}
/** Tiny external store shared by the sidebar toggle, the dock and the overlay. */
export const panelStore = {
    view: () => view,
    isOpen: () => view !== 'closed',
    isExpanded: () => view === 'expanded',
    isDocked: () => view === 'dock',
    setView(next) {
        if (next === view)
            return;
        view = next;
        emit();
    },
    openDock() {
        panelStore.setView('dock');
    },
    openExpanded() {
        panelStore.setView('expanded');
    },
    close() {
        panelStore.setView('closed');
    },
    /** V2 compatibility: true opens the dock, false closes the workbench. */
    setOpen(next) {
        panelStore.setView(next ? (view === 'expanded' ? 'expanded' : 'dock') : 'closed');
    },
    /**
     * The sidebar button opens the full workbench, not the narrow drawer: the
     * drawer sits on the same side of the screen as the button, so making it the
     * default only added a second click and a trip across the window. The drawer
     * stays reachable from the workbench's top bar.
     */
    toggle() {
        panelStore.setView(view === 'closed' ? 'expanded' : 'closed');
    },
    subscribe(listener) {
        listeners.add(listener);
        return () => {
            listeners.delete(listener);
        };
    },
};
let status = { pending: 0, stage: '', project: '', projectTitle: '', gatePass: false, error: null, projects: 0, mode: 'unjoined', ready: false };
const statusListeners = new Set();
/** Shared status published by the dock so the sidebar badge stays accurate. */
export const kernelStatus = {
    getSnapshot: () => status,
    set(patch) {
        const next = { ...status, ...patch };
        if (next.pending === status.pending && next.stage === status.stage && next.project === status.project
            && next.projectTitle === status.projectTitle && next.gatePass === status.gatePass && next.error === status.error
            && next.projects === status.projects && next.mode === status.mode && next.ready === status.ready)
            return;
        status = next;
        for (const listener of statusListeners)
            listener();
    },
    subscribe(listener) {
        statusListeners.add(listener);
        return () => {
            statusListeners.delete(listener);
        };
    },
};
