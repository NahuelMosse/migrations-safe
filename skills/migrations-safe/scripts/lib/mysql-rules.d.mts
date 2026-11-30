import type { AddFinding } from './types.mjs';
import type { MysqlState, MysqlVersion } from './mysql.mjs';
export declare const GOT = "gh-ost or pt-online-schema-change";
export interface MysqlAlterOptions {
    add: AddFinding;
    table: string;
    actions: string[];
    version: MysqlVersion;
    fkChecksOff: boolean;
    state: MysqlState;
}
export declare const mysqlAlterRules: ({ add, table, actions, version: v, fkChecksOff, state }: MysqlAlterOptions) => void;
