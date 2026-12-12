import type { ProjectState } from './types.js';
interface Props {
    state: ProjectState;
    workspaceId: string;
    projectId: string;
    onToast: (text: string) => void;
}
/** Project tab: artifacts, claims, experiments, figures, timeline, issues. */
export declare function ProjectTab({ state, workspaceId, projectId, onToast }: Props): import("react").JSX.Element;
export {};
