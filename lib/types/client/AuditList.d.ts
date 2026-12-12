import type { AuditIssue, AuditReport } from './types.js';
interface Props {
    report: AuditReport | undefined;
    onOpen?: (path: string) => void;
    onFix?: (issue: AuditIssue) => void;
    /** Dock mode: errors only, at most `limit` rows. */
    compact?: boolean;
    limit?: number;
}
/** Render an audit report; `compact` hides warnings and truncates rows. */
export declare function AuditList({ report, onOpen, onFix, compact, limit }: Props): import("react").JSX.Element;
export {};
