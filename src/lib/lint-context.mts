// The context every statement rule and file rule of lintSql receives, and the shape of those rules.
import type { AddExtra, Dialect } from './types.mjs';
import type { BlockComment, Markers, Statement } from './parse.mjs';
import type { Profile } from './runners.mjs';
import type { ColumnDef, EnumDef, MysqlVersion } from './mysql.mjs';
import type { Edition, ServerVersion } from './server-version.mjs';
import type { TsqlColumn } from './mssql.mjs';
import type { Schema } from './types.mjs';
import { ident } from './parse.mjs';

// Reports a finding for statement `k` (null: the finding belongs to no statement).
export type AddAt = (k: number | null, rule: string, message: string, extra?: AddExtra) => void;

export const NON_DDL =
  /^(?:begin|start transaction|commit|rollback|alter\s+session\b|call\b|reorg\b|runstats\b|connect\b|terminate\b|end\b|if\b|else\b|use\b|print\b|declare\b|:\w|@|prompt\b|whenever\b|spool\b|exit\b|quit\b|rem\b|define\b|set\b|pragma\b|select\b)/i;
export const TABLE_ALL = String.raw`(?:only )?(${ident})`;
export const TX_START = /^(?:begin|start transaction)\b/i;

// What the rules write and read while they go through the statements of one file.
export interface RunState {
  // REORG-recommended units of work per table since its last REORG, kept across the files of one run
  reorgUnits: Map<string, number>;
  pendingReorg: Map<string, { k: number; op: string }>;
  countedUnit: Map<string, number>;
  unit: number;
  // State that outlives one file: instant row versions, ENUM definitions and indexed columns per table.
  maps: { enums: Map<string, EnumDef>; indexed: Map<string, Set<string>>; defs: Map<string, ColumnDef>; instantVersions: Map<string, number> };
  // SQL Server column definitions per `table.column`, kept across the files of one run
  tsql: Map<string, TsqlColumn>;
  fkChecksOff: boolean;
  created: Set<string>;
  createdHere: Set<string>;
  tables: Schema;
  validated: Set<string>;
  notNullSeen: Set<string>;
  firstLock: number;
  lockTimeoutAt: number;
  pendingDml: number;
  reportedTx: boolean;
  reportedPragma: boolean;
}

export interface RuleContext {
  dialect: Dialect;
  pg: boolean;
  my: boolean;
  ms: boolean;
  ora: boolean;
  db2: boolean;
  profile: Profile;
  serverVersion: ServerVersion | null;
  edition: Edition;
  mysqlVersion: MysqlVersion;
  statements: Statement[];
  texts: string[];
  bare: string[];
  comments: BlockComment[];
  markers: Markers;
  add: AddAt;
  // tables copied into another (INSERT … SELECT) and renamed over (ALTER TABLE … RENAME TO) by the file
  copiedFrom: Map<string, string>;
  renamedTo: Map<string, string>;
  wrapped: boolean;
  explicitWrap: boolean;
  explicitTx: boolean;
  state: RunState;
}

// The statement being read: its index, its flattened text, that text without literals, and the parsed statement.
export interface StatementInfo {
  k: number;
  text: string;
  bare: string;
  statement: Statement;
}

// A statement-level rule. Returning true means the statement is fully handled: the rules after it are skipped.
export interface StatementRule {
  id: string;
  test(stmt: StatementInfo, ctx: RuleContext): boolean | undefined;
}

// A file-level rule, run once after the last statement.
export interface FileRule {
  id: string;
  finish(ctx: RuleContext): void;
}

export const isExisting = (ctx: RuleContext, table: string) => table !== null && !ctx.state.created.has(table);

export const rebuilt = (ctx: RuleContext, table: string | undefined) =>
  table !== undefined && ctx.copiedFrom.has(table) && ctx.renamedTo.get(ctx.copiedFrom.get(table)!) === table;

// `add` bound to statement `k`, the shape the dialect rule modules take.
export const addFor = (ctx: RuleContext, k: number) => (rule: string, message: string, extra?: AddExtra) => ctx.add(k, rule, message, extra);
