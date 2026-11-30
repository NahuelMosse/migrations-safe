import type { Level } from './types.mjs';
export type MysqlFlavor = 'mysql' | 'mariadb';
export interface MysqlVersion {
    flavor: MysqlFlavor;
    major: number;
    minor: number | null;
    patch: number | null;
    label: string;
}
export interface ColumnDef {
    column: string;
    oldColumn: string;
    type: string;
    nullable: boolean;
}
export interface EnumDef {
    column: string;
    kind: 'enum' | 'set';
    members: string[];
    nullable: boolean;
}
export type EnumChange = 'append' | 'resize' | 'reorder' | 'same';
export interface AlgorithmProblem {
    why: string;
    level: Level;
}
export interface AlgorithmContext {
    addsPrimaryKey: boolean;
    fkChecksOff: boolean;
    before: ColumnDef | undefined;
}
export interface MysqlState {
    enums: Map<string, EnumDef>;
    indexed: Map<string, Set<string>>;
    defs: Map<string, ColumnDef>;
    instantVersions: Map<string, number>;
}
export interface CreateFacts {
    table: string;
    enums: Map<string, EnumDef>;
    defs: Map<string, ColumnDef>;
    indexed: Set<string>;
}
export declare const DEFAULT_MYSQL_VERSION = "8.0";
export declare const INSTANT_ROW_VERSION_LIMIT = 64;
export declare const INSTANT_ROW_VERSION_WARN = 56;
export declare const parseMysqlVersion: (text: unknown) => MysqlVersion | null;
export declare const mysqlVersionOrThrow: (text: unknown) => MysqlVersion;
export declare const atLeast: (v: MysqlVersion, major: number, minor: number, patch?: number) => boolean;
export declare const isMaria: (v: MysqlVersion) => boolean;
export declare const supportsInstant: (v: MysqlVersion) => boolean;
export declare const instantDrop: (v: MysqlVersion) => boolean;
export declare const instantAnyPosition: (v: MysqlVersion) => boolean;
export declare const instantRenameColumn: (v: MysqlVersion) => boolean;
export declare const hasRenameColumn: (v: MysqlVersion) => boolean;
export declare const instantIsDefault: (v: MysqlVersion) => boolean;
export declare const hasRowVersionLimit: (v: MysqlVersion) => boolean;
export declare const onlineCopy: (v: MysqlVersion) => boolean;
export declare const hasPosition: (action: string) => boolean;
export declare const isOption: (a: string) => boolean;
export declare const isAddColumn: (a: string) => boolean;
export declare const isDropColumn: (a: string) => boolean;
export declare const colDef: (text: string) => ColumnDef | null;
export declare const algorithmProblem: (action: string, algorithm: string | null | undefined, v: MysqlVersion, { addsPrimaryKey, fkChecksOff, before }: AlgorithmContext) => AlgorithmProblem | null;
export declare const enumOf: (text: string) => EnumDef | null;
export declare const storageBytes: (e: EnumDef) => number;
export declare const enumChange: (before: EnumDef, after: EnumDef) => EnumChange;
export declare const indexedColumn: (def: string) => string | null;
export declare const createFacts: (text: string) => CreateFacts | null;
export declare const instantStatement: (actions: string[], algo: string | undefined, v: MysqlVersion) => boolean;
export declare const rebuildsTable: (actions: string[], algo: string | undefined) => boolean;
export declare const learnActions: (table: string, actions: string[], { enums, indexed, defs, instantVersions }: MysqlState, v: MysqlVersion) => number | null;
declare const INDEX_STATEMENT: RegExp;
export declare const learnStatement: (t: string, maps: MysqlState, v: MysqlVersion) => void;
export { INDEX_STATEMENT };
