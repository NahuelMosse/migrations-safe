import type { Dialect } from './types.mjs';
export declare class RehearsalUsageError extends Error {
}
export interface ErrorLike {
    code?: string;
    message?: string;
    stack?: string;
}
export type Print = (line: string) => void;
export interface RehearseOptions {
    engine: string;
    source: string | null;
    dump?: boolean;
    ups: string[];
    downs: string[] | 'sections' | null;
    runner: string | null;
    foreignKeys: string | null;
    allowLoss: string[];
    lockBudgetMs?: number | null;
    keep?: boolean;
    help?: boolean;
    edition?: string;
    disk?: boolean;
    startupTimeoutMs?: number;
}
export interface ColumnInfo {
    type: string;
    notnull: boolean;
    nonNull: number;
    fingerprint: string;
}
export interface TableSnapshot {
    rows: number;
    columns: Map<string, ColumnInfo>;
}
export type Snapshot = Map<string, TableSnapshot>;
export declare const diff: (before: Snapshot, after: Snapshot, kind: string, allowLoss: Set<string>) => {
    lines: string[];
    lost: string[];
};
export declare const partFor: (file: string, kind: string, dialect?: Dialect) => {
    sql: string;
    markers: import("./parse.mjs").Markers;
    statements: number;
    hasDown?: undefined;
} | {
    sql: string;
    markers: import("./parse.mjs").Markers;
    statements: number;
    hasDown: boolean;
};
export declare const rehearse: (opts: RehearseOptions, print: Print) => Promise<number>;
