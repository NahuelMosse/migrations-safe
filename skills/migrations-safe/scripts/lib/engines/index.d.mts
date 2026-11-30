import type { Engine, EngineOptions, EngineSpec } from './shared.mjs';
export { mysqlInput } from './mysql.mjs';
export declare const IMAGES: {
    postgres: string;
    mysql: string;
    mariadb: string;
    mssql: string;
    oracle: string;
    db2: string;
};
export declare const makeEngine: (spec: EngineSpec, opts?: EngineOptions) => Engine;
