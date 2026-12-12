import type { ProjectState } from './types.js';
export interface OtherViewProps {
    workspaceId: string;
    projectId: string;
    state: ProjectState;
    /** Copy the `/ros ...` line that asks the session to organise `other/`. */
    onCopyPrompt: () => void;
}
/** Fixed "其他" page. The manifest is the only content contract. */
export declare function OtherView({ workspaceId, projectId, state, onCopyPrompt, }: OtherViewProps): import("react").JSX.Element;
