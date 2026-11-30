import type { Dialect } from './types.mjs';
export declare const KNOWN_DIRECTIVES: string[];
export interface Statement {
    text: string;
    line: number;
    batch: number;
    plsql?: boolean;
    slash?: boolean;
    command?: boolean;
    inner?: boolean;
}
export interface Directive {
    kind: string;
    arg: string;
    reason: string;
    line: number;
    statement: number;
}
export interface BlockComment {
    text: string;
    line: number;
    statement: number;
}
export interface Markers {
    goose: boolean;
    dbmate: boolean;
    sqlMigrate: boolean;
    noTransaction: boolean;
    rollback: boolean;
    liquibase: boolean;
    efcore: boolean;
    sqlpackage: boolean;
    separators: Set<string>;
}
export interface ParseResult {
    statements: Statement[];
    directives: Directive[];
    comments: BlockComment[];
    hasDownSection: boolean;
    downSql: string;
    upSql: string;
    markers: Markers;
}
export declare const decodeSql: (buf: Buffer) => string;
export declare const foldNames: (dialect: Dialect) => void;
export declare const parse: (sql: string, { dialect }?: {
    dialect?: Dialect;
}) => ParseResult;
export declare const upPart: (sql: string) => string;
export declare const downPart: (sql: string) => string | null;
export declare const ident: string;
export declare const name: (raw: string | null | undefined) => string;
export declare const flat: (s: string) => string;
export declare const stripLiterals: (s: string) => string;
export declare const splitTopLevel: (text: string, sep?: string) => string[];
