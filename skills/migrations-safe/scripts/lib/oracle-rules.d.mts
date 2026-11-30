import type { AddFinding } from './types.mjs';
import type { ServerVersion } from './server-version.mjs';
import type { OracleEdition } from './oracle.mjs';
export interface OracleAlterOptions {
    add: AddFinding;
    table: string;
    actions: string[];
    version: ServerVersion;
    text: string;
    edition: OracleEdition;
}
export declare const oracleAlterRules: ({ add, table, actions, version, text, edition }: OracleAlterOptions) => void;
export interface OracleStatementOptions {
    add: AddFinding;
    text: string;
    isExisting: (table: string) => boolean;
    edition: OracleEdition;
}
export declare const oracleStatementRules: ({ add, text, isExisting, edition }: OracleStatementOptions) => boolean;
