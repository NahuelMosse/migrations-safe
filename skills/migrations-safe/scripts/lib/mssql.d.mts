export type MssqlEdition = 'standard' | 'enterprise' | 'azure';
export interface TsqlColumn {
    column: string;
    type: string;
    length: 'max' | number | null;
    nullable: boolean;
    collation: string | null;
}
export interface SpRename {
    kind: 'column' | 'object';
    table: string;
    from: string | undefined;
    to: string;
}
export declare const isEnterprise: (edition: string | null | undefined) => boolean;
export declare const ONLINE_ON: RegExp;
export declare const RESUMABLE_ON: RegExp;
export declare const WAIT_AT_LOW_PRIORITY: RegExp;
export declare const ONLINE_ALTER_COLUMN_YEAR = 2016;
export declare const normalizeTsqlActions: (actions: string[]) => string[];
export declare const defaultOf: (def: string) => {
    present: boolean;
    constant: boolean;
};
export declare const CREATE_INDEX: RegExp;
export declare const ALTER_INDEX: RegExp;
export declare const spRename: (text: string) => SpRename | null;
export declare const tsqlColumn: (def: string) => TsqlColumn | null;
export declare const learnTsql: (text: string, defs: Map<string, TsqlColumn>) => void;
export declare const widenOnlyProblem: (prev: TsqlColumn, next: TsqlColumn | null) => string | null;
