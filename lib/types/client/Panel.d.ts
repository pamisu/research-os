import { type OverviewTab } from './Dashboard.js';
import { type ViewStateApi } from './viewState.js';
import type { ArtifactFile, GateReport, ProjectState } from './types.js';
interface OverviewProps {
    state: ProjectState;
    currentStage: string;
    currentReport: GateReport | undefined;
    workspaceId: string;
    projectId: string;
    onFile: (file: ArtifactFile) => void;
    onCopyPrompt: () => void;
    view?: ViewStateApi;
    initialTab?: OverviewTab;
    imageSrc?: (file: ArtifactFile) => string;
}
export declare function Overview({ state, currentStage, currentReport, workspaceId, projectId, onFile, onCopyPrompt, view, initialTab, imageSrc, }: OverviewProps): import("react").JSX.Element;
interface StageViewProps {
    state: ProjectState;
    stage: string;
    report: GateReport | undefined;
    workspaceId: string;
    projectId: string;
    onFile: (file: ArtifactFile) => void;
    onCopyPrompt: () => void;
    /** Copies a session command; the workbench never moves the stage itself. */
    onCopyLine?: (line: string) => void;
    imageSrc?: (file: ArtifactFile) => string;
}
export declare function StageView({ state, stage, report, workspaceId, projectId, onFile, onCopyPrompt, onCopyLine, imageSrc }: StageViewProps): import("react").JSX.Element;
/** Frame-level workbench: workspace, overview, seven stages, other, preview. */
export declare function Panel(): import("react").JSX.Element | null;
export {};
