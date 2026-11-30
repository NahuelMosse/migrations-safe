import type { Engine, EngineOptions, EngineSpec } from './shared.mjs';
export interface SqlplusOptions {
    user?: string;
    app?: string;
    stopOnError?: boolean;
}
export declare const sqlplusInput: (sql: string) => string;
export declare const missingSlashLines: (sql: string) => number[];
export declare const makeOracle: ({ kind, image }: EngineSpec, { edition }?: EngineOptions) => Engine;
