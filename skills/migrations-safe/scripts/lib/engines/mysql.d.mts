import type { Engine, EngineSpec, ScriptInput, ScriptInputOptions } from './shared.mjs';
export interface MysqlEngine extends Engine {
    bin: string;
    binFound?: boolean;
    base: (c: string, extra?: string[]) => string[];
}
export declare const mysqlInput: (sql: string, { wrap, marks }: ScriptInputOptions) => ScriptInput;
export declare const makeMysql: ({ kind, image }: EngineSpec) => MysqlEngine;
