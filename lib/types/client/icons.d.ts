/** Small line-icon set for the workbench, drawn on a 24x24 grid. */
export type IconName = 'overview' | 'survey' | 'idea' | 'novelty' | 'plan' | 'experiment' | 'writing' | 'rebuttal' | 'refresh' | 'close' | 'copy' | 'back' | 'file' | 'check' | 'alert' | 'info' | 'chevron' | 'spark' | 'plus' | 'other' | 'image';
interface IconProps {
    name: IconName;
    size?: number;
    strokeWidth?: number;
}
/** One inline SVG icon; color and size follow the surrounding text. */
export declare function Icon({ name, size, strokeWidth }: IconProps): import("react").JSX.Element;
export {};
