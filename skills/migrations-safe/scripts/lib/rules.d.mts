import type { AddExtra, Dialect, Level, Schema } from './types.mjs';
import type { Profile } from './runners.mjs';
import type { Markers } from './parse.mjs';
import type { MysqlState, MysqlVersion } from './mysql.mjs';
import type { Edition, ServerVersion } from './server-version.mjs';
import type { TsqlColumn } from './mssql.mjs';
export declare const ERROR = "error";
export declare const WARN = "warning";
export interface Finding {
    level: Level;
    rule: string;
    line: number;
    message: string;
}
export interface Rule {
    id: string;
    level: Level;
    area: string;
}
export declare const RULES: Rule[];
export declare const RULE_IDS: Set<string>;
export declare const ruleLevel: (id: string) => Level;
export type AddAt = (k: number | null, rule: string, message: string, extra?: AddExtra) => void;
export interface LintContext extends Partial<MysqlState> {
    dialect?: Dialect;
    projectDialect?: Dialect;
    profile?: Profile;
    schema?: Schema;
    createdBefore?: Iterable<string>;
    reorgUnits?: Map<string, number>;
    serverVersion?: ServerVersion;
    edition?: Edition;
    mysqlVersion?: MysqlVersion;
    tsql?: Map<string, TsqlColumn>;
    noTransaction?: boolean;
    generated?: boolean;
}
export interface LintResult {
    findings: Finding[];
    hasDownSection: boolean;
    dialect: Dialect;
    statements: number;
    markers: Markers;
    downSql: string;
    irreversible: boolean;
    createdTables: Set<string>;
    schema: Schema;
}
export declare const lintSql: (sql: string, ctx?: LintContext) => LintResult;
