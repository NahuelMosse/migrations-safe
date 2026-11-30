import type { RuleContext, StatementRule } from './lint-context.mjs';
export declare const prismaWarnings: (ctx: RuleContext) => void;
export declare const dropTable: StatementRule;
export declare const dropSchemaCascade: StatementRule;
export declare const dropMaterializedView: StatementRule;
export declare const truncate: StatementRule;
export declare const deleteAll: StatementRule;
export declare const updateAll: StatementRule;
export declare const renameTable: StatementRule;
