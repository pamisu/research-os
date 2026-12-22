type Doc = Record<string, unknown>;
export declare function pair(payload: unknown, group: unknown, pointer: string, args: string[]): {
    pointer: string;
    condition: string;
    positives: number;
    negatives: number;
    table: string[];
    limits: string[];
    warnings: string[];
    byCondition: {
        order: string[];
        groups: number;
        shown: number;
        table: string[];
        note: string;
    } | undefined;
    note: string;
};
export declare function recordedPairs(payload: Doc): ({
    methods: string[];
    warning: string;
    检出?: undefined;
    误报?: undefined;
    检出数之差?: undefined;
} | {
    methods: string[];
    检出: string[];
    误报: string[];
    检出数之差: number;
    warning?: undefined;
})[] | undefined;
export {};
