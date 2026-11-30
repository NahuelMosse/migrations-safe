import type { AddFinding } from './types.mjs';
import type { ServerVersion } from './server-version.mjs';
import type { MssqlEdition, TsqlColumn } from './mssql.mjs';
export interface MssqlAlterOptions {
    add: AddFinding;
    table: string;
    actions: string[];
    version: ServerVersion;
    edition: MssqlEdition;
    defs?: Map<string, TsqlColumn>;
}
export declare const mssqlAlterRules: ({ add, table, actions, version, edition, defs }: MssqlAlterOptions) => void;
export interface MssqlIndexOptions {
    add: AddFinding;
    text: string;
    isExisting: (table: string) => boolean;
    edition: MssqlEdition;
}
export declare const mssqlIndexRules: ({ add, text, isExisting, edition }: MssqlIndexOptions) => boolean;
export declare const DROP_COLUMN_NOTE = " (SQL Server frees the space only when the clustered index is rebuilt)";
