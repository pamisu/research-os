import type { SkillCatalogWire } from './types.js';
interface Props {
    skills: SkillCatalogWire | null;
    stage: string;
    onStart: (skill: string) => void;
    onExpand: () => void;
}
/**
 * Skill palette: only the human-visible entry points (≤10). Sub-skills stay
 * hidden; the count is shown so the cap is auditable from the UI.
 */
export declare function SkillPalette({ skills, stage, onStart, onExpand }: Props): import("react").JSX.Element;
export {};
