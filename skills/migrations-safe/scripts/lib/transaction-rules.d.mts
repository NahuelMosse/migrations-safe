import type { FileRule, StatementRule } from './lint-context.mjs';
export declare const db2UnitOfWork: StatementRule;
export declare const oracleDdlCommitsDml: StatementRule;
export declare const concurrentlyInTransaction: StatementRule;
export declare const transactionConflict: StatementRule;
export declare const unsupportedSeparator: FileRule;
export declare const notAtomic: FileRule;
