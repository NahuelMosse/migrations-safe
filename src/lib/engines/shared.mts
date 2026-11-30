// What every rehearsal engine module shares: the docker CLI wrapper and a few constants.
import { spawn } from 'node:child_process';
import type { Readable } from 'node:stream';
import { RehearsalUsageError } from '../rehearse.mjs';
import type { Dialect } from '../types.mjs';

export type EngineKind = 'postgres' | 'mysql' | 'mariadb' | 'mssql' | 'oracle' | 'db2';
// An --engine value: the kind, the docker image it runs and the tag after the colon.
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

// What each engine module returns; the fields after `probe` exist on some engines only.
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

export const MIGRATION_APP = 'msafe-migration';
export const POLLER_APP = 'msafe-poller';
export const SEED_APP = 'msafe-seed';
export const PROBE_TABLE = 'msafe_probe';
export const POLL_END = '@@END';

export const docker = (args: string[], { input, stream, timeoutMs = 600000 }: DockerOptions = {}) =>
  new Promise<DockerResult>((resolve, reject) => {
    const child = spawn('docker', args, { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    let out = '';
    let err = '';
    const timer = setTimeout(() => {
      child.kill();
      reject(new RehearsalUsageError(`docker ${args[0]} timed out after ${Math.round(timeoutMs / 1000)} s`));
    }, timeoutMs);
    child.stdout.setEncoding('utf8').on('data', (d) => {
      out += d;
    });
    child.stderr.setEncoding('utf8').on('data', (d) => {
      err += d;
    });
    child.on('error', (e) => {
      clearTimeout(timer);
      reject(e);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code, out, err });
    });
    child.stdin.on('error', () => {
      /* the client exited before reading everything: its exit code says why */
    });
    if (stream) {
      stream.on('error', (e: Error) => {
        child.kill();
        reject(e);
      });
      stream.pipe(child.stdin);
    } else child.stdin.end(input ?? '');
  });

export const firstLines = (text: string, n = 3) =>
  text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, n)
    .join(' | ');
export const lockList = (modes: string[]) => modes.map((m) => `'${m}'`).join(', ');
