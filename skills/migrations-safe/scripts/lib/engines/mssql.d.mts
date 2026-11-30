import type { Engine, EngineOptions, EngineSpec } from './shared.mjs';
export interface MssqlBaseOptions {
    app?: string;
    db?: string;
    extra?: string[];
}
export interface MssqlEngine extends Engine {
    sqlcmd: string;
    found?: boolean;
    base: (c: string, opts?: MssqlBaseOptions) => string[];
    q: (sql: string) => string;
}
export declare const makeMssql: ({ kind, image, tag }: EngineSpec, { edition }?: EngineOptions) => MssqlEngine;
