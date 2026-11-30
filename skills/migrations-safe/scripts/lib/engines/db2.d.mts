import type { DockerResult, Engine, EngineSpec } from './shared.mjs';
export interface ClpOptions {
    app?: string;
    stopOnError?: boolean;
    dump?: boolean;
    script?: string | null;
}
export interface Db2Engine extends Engine {
    failText: (r: DockerResult) => string;
}
export declare const clpInput: (sql: string) => string;
export declare const makeDb2: ({ kind, image }: EngineSpec) => Db2Engine;
