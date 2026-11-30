import type { Engine, EngineSpec } from './shared.mjs';
export interface PostgresEngine extends Engine {
    base: (c: string, opts?: {
        app?: string;
    }) => string[];
}
export declare const makePostgres: ({ kind, image }: EngineSpec) => PostgresEngine;
