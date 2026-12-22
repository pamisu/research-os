export declare function searchPublications(query: string, count?: number, request?: typeof fetch): Promise<{
    service: string;
    failures: string[];
    candidates: {
        title: string;
        authors: string[];
        venue: string;
        year: any;
        doi: string | null;
        preprintDoi: string | null;
        record: string | null;
        pdf: string | null;
        retracted: any;
    }[];
    next: string;
} | {
    failures: string[];
    candidates: never[];
    next: string;
    service?: undefined;
}>;
