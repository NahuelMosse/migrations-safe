import type { Readable } from 'node:stream';
import type { Dialect } from '../types.mjs';
export type EngineKind = 'postgres' | 'mysql' | 'mariadb' | 'mssql' | 'oracle' | 'db2';
export interface EngineSpec {
    kind: EngineKind;
    image: string;
    tag: string;
}
export interface EngineOptions {
    edition?: string;
}
export interface DockerOptions {
    input?: string;
    stream?: Readable;
    timeoutMs?: number;
}
export interface DockerResult {
    code: number | null;
    out: string;
    err: string;
}
export interface RunOptions {
    tmpfs: boolean;
}
export interface ScriptArgsOptions {
    app?: string;
    stopOnError?: boolean;
    wrap?: boolean;
    dump?: boolean;
}
export interface ScriptInputOptions {
    wrap: boolean;
    marks: boolean;
}
export interface ScriptInput {
    input: string;
    marked: boolean;
    error?: string;
}
export interface TableRef {
    schema: string;
    name: string;
}
export interface ColumnRef {
    name: string;
    type: string;
}
export interface VerifyResult {
    error: string | null;
    note: string;
}
export interface ProbeSql {
    create: string;
    drop: string;
    hold: string;
}
export interface PendingProbe {
    table: string;
    sql: string;
}
export interface Engine {
    kind: EngineKind;
    image: string;
    label: string;
    dialect: Dialect;
    password: string;
    database: string;
    implicitCommit?: boolean;
    startupMs?: number;
    needsNetwork?: boolean;
    editionNote?: string;
    errorsOnStdout?: boolean;
    runArgs: (opts: RunOptions) => string[];
    setup: (c: string) => Promise<string | null>;
    readyArgs: (c: string) => string[];
    scriptArgs: (c: string, opts: ScriptArgsOptions) => string[];
    scriptInput: (sql: string, opts: ScriptInputOptions) => ScriptInput;
    queryArgs: (c: string) => string[];
    pollerArgs: (c: string) => string[];
    pollInput: () => string;
    errorLines: (text: string) => string[];
    describeError: (line: string) => string;
    metaSql: string;
    tableKey: (_schema: string, table: string) => string;
    statsSql: (key: string, table: TableRef, cols: ColumnRef[]) => string;
    normalizeLockTable: (t: string) => string;
    shell: (c: string) => string;
    probe: ProbeSql;
    restoreArgs?: (c: string) => string[];
    cleanLine?: (line: string) => string;
    seedInput?: (text: string) => string;
    failText?: (r: DockerResult) => string;
    fold?: (s: string) => string;
    q?: (sql: string) => string;
    detect?: (c: string) => Promise<void>;
    verify?: (c: string) => Promise<VerifyResult>;
    checkSeed?: (bytes: number) => void;
    pending?: (c: string) => Promise<string[]>;
    pendingProbe?: PendingProbe;
}
export declare const MIGRATION_APP = "msafe-migration";
export declare const POLLER_APP = "msafe-poller";
export declare const SEED_APP = "msafe-seed";
export declare const PROBE_TABLE = "msafe_probe";
export declare const POLL_END = "@@END";
export declare const docker: (args: string[], { input, stream, timeoutMs }?: DockerOptions) => Promise<DockerResult>;
export declare const firstLines: (text: string, n?: number) => string;
export declare const lockList: (modes: string[]) => string;
