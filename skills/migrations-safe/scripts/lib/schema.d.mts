import type { Dialect, Schema } from './types.mjs';
export declare const CREATE_RE: RegExp;
export declare const CONSTRAINT_START: RegExp;
export declare const parseAlter: (text: string) => {
    table: string;
    actions: string[];
    wait: boolean;
} | null;
export declare const columnsOfCreate: (text: string) => {
    table: string;
    columns: Set<string>;
} | null;
export declare const insertTargets: (text: string) => {
    table: string;
    columns: Set<string>;
} | null;
export declare const applySchema: (tables: Schema, text: string) => void;
export declare const cloneSchema: (tables: Schema) => Map<string, Set<string>>;
export declare const applySql: (tables: Schema, sql: string, dialect: Dialect) => void;
