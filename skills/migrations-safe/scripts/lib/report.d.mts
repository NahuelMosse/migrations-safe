import type { Finding } from './rules.mjs';
import type { LintTargetsResult } from './lint.mjs';
import type { Level } from './types.mjs';
export interface FailOn {
    level: Level;
    rules: Set<string>;
}
export declare const SCHEMA_VERSION = 1;
export declare const FORMATS: string[];
export declare const parseFailOn: (value: string) => FailOn;
export declare const exitCodeFor: (findings: Finding[], failOn?: FailOn) => 0 | 1;
export declare const renderResult: (result: LintTargetsResult, format: string) => string;
export declare const renderFailure: (message: string, format: string) => string;
