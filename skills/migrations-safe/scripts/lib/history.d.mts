import type { Level } from './types.mjs';
export interface HistoryFinding {
    level: Level;
    rule: string;
    file: string;
    line: number;
    message: string;
}
export interface HistoryBase {
    tip: string;
    mergeBase: string;
    label: string;
}
export interface HistoryResult {
    findings: HistoryFinding[];
    fresh: string[];
    base: HistoryBase;
}
export declare class HistoryError extends Error {
}
export declare const isMigrationFile: (file: string) => boolean;
export declare const historyFindings: (repo: string, ref: string | undefined, { runner }?: {
    runner?: string | null;
}) => HistoryResult;
