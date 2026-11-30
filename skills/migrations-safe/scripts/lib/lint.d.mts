import { UsageError } from './errors.mjs';
import { HistoryError } from './history.mjs';
import type { Finding } from './rules.mjs';
import type { Schema } from './types.mjs';
export interface FileFinding extends Finding {
    file: string;
}
export interface LintOptions {
    paths: string[];
    stdin?: string | null;
    dialect?: string;
    runner?: string;
    mysqlVersion?: string;
    serverVersion?: string;
    edition?: string;
    history?: boolean;
    repo?: string;
    base?: string;
    schema?: string[];
}
export interface LintTargetsResult {
    files: number;
    errors: number;
    warnings: number;
    findings: FileFinding[];
    notes: string[];
    history: {
        base: string;
        mergeBase: string;
        tip: string;
    } | null;
}
type LearnFn = (sql: string, file: string | null) => void;
export { UsageError };
export declare const isDownFile: (f: string) => boolean;
export declare const loadSchemaSeed: (paths: string[], learn?: LearnFn) => Schema;
export declare const lintTargets: (opts: LintOptions) => LintTargetsResult;
export { HistoryError };
