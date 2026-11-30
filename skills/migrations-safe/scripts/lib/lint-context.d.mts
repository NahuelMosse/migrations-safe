import type { AddExtra, Dialect } from './types.mjs';
import type { BlockComment, Markers, Statement } from './parse.mjs';
import type { Profile } from './runners.mjs';
import type { ColumnDef, EnumDef, MysqlVersion } from './mysql.mjs';
import type { Edition, ServerVersion } from './server-version.mjs';
import type { TsqlColumn } from './mssql.mjs';
import type { Schema } from './types.mjs';
export type AddAt = (k: number | null, rule: string, message: string, extra?: AddExtra) => void;
export declare const NON_DDL: RegExp;
export declare const TABLE_ALL: string;
export declare const TX_START: RegExp;
export interface RunState {
    reorgUnits: Map<string, number>;
    pendingReorg: Map<string, {
        k: number;
        op: string;
    }>;
    countedUnit: Map<string, number>;
    unit: number;
    maps: {
        enums: Map<string, EnumDef>;
        indexed: Map<string, Set<string>>;
        defs: Map<string, ColumnDef>;
        instantVersions: Map<string, number>;
    };
    tsql: Map<string, TsqlColumn>;
    fkChecksOff: boolean;
    created: Set<string>;
    createdHere: Set<string>;
    tables: Schema;
    validated: Set<string>;
    notNullSeen: Set<string>;
    firstLock: number;
    lockTimeoutAt: number;
    pendingDml: number;
    reportedTx: boolean;
    reportedPragma: boolean;
}
export interface RuleContext {
    dialect: Dialect;
    pg: boolean;
    my: boolean;
    ms: boolean;
    ora: boolean;
    db2: boolean;
    profile: Profile;
    serverVersion: ServerVersion | null;
    edition: Edition;
    mysqlVersion: MysqlVersion;
    statements: Statement[];
    texts: string[];
    bare: string[];
    comments: BlockComment[];
    markers: Markers;
    add: AddAt;
    copiedFrom: Map<string, string>;
    renamedTo: Map<string, string>;
    wrapped: boolean;
    explicitWrap: boolean;
    explicitTx: boolean;
    state: RunState;
}
export interface StatementInfo {
    k: number;
    text: string;
    bare: string;
    statement: Statement;
}
export interface StatementRule {
    id: string;
    test(stmt: StatementInfo, ctx: RuleContext): boolean | undefined;
}
export interface FileRule {
    id: string;
    finish(ctx: RuleContext): void;
}
export declare const isExisting: (ctx: RuleContext, table: string) => boolean;
export declare const rebuilt: (ctx: RuleContext, table: string | undefined) => boolean;
export declare const addFor: (ctx: RuleContext, k: number) => (rule: string, message: string, extra?: AddExtra) => void;
