import type { AddFinding } from './types.mjs';
export interface Db2AlterOptions {
    add: AddFinding;
    table: string;
    actions: string[];
}
export declare const db2AlterRules: ({ add, table, actions }: Db2AlterOptions) => ("DROP COLUMN" | "DROP NOT NULL" | "SET DATA TYPE" | "SET NOT NULL")[];
