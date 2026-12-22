export type RebuildItem = {
    file: string;
    bytes: number;
    kind: '改写' | '核对旧稿' | '辅助材料' | '保护' | '跳过' | '草稿';
    lines?: number;
    warnings?: number;
    examples?: string[];
    draft?: boolean;
};
export declare function inspectRebuild(root: string): Promise<{
    summary: {
        scanned: number;
        counts: {
            [k: string]: number;
        };
        textFiles: number;
        current: RebuildItem[];
        legacyReferences: {
            file: string;
            from: string[];
        }[];
        skipped: string[];
        note: string;
    };
    files: RebuildItem[];
}>;
export declare function rebuildSummary(report: Awaited<ReturnType<typeof inspectRebuild>>['summary']): string;
export declare function backupRebuild(root: string, id: string, report: Awaited<ReturnType<typeof inspectRebuild>>): Promise<string>;
export declare function refreshGuides(root: string, backup: string): Promise<string[]>;
export declare function migrationText(root: string, file: string): Promise<string>;
export declare function stageRewrite(root: string, file: string, content: string): Promise<{
    file: string;
    draft: string;
    before: string;
    sha256: string;
}>;
export declare function readRewrite(root: string, file: string): Promise<{
    source: string;
    content: string;
    draftHash: string;
}>;
export declare function consumeRewrite(root: string, file: string, expected: string): Promise<boolean>;
