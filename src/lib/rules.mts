// The rule registry and the per-file rules. Every rule id that can be emitted is listed in RULES; the
// table in references/rules.md is checked against it by the test suite.
import type { Dialect, Level, Schema } from './types.mjs';
import { DIALECTS, profileOf, resolveDialect, wrapsFile, wrapsFor } from './runners.mjs';
import type { Profile } from './runners.mjs';
import { flat, ident, name, parse, stripLiterals } from './parse.mjs';
import type { Directive, Markers } from './parse.mjs';
import { cloneSchema } from './schema.mjs';
import { DEFAULT_MYSQL_VERSION, parseMysqlVersion } from './mysql.mjs';
import type { ColumnDef, EnumDef, MysqlState, MysqlVersion } from './mysql.mjs';
import { DEFAULT_EDITION, DEFAULT_SERVER_VERSION, parseServerVersion } from './server-version.mjs';
import type { Edition, EditionDialect, ServerVersion } from './server-version.mjs';
import { spRename } from './mssql.mjs';
import type { TsqlColumn } from './mssql.mjs';
import { ERROR, WARN } from './levels.mjs';
import { NON_DDL, TX_START } from './lint-context.mjs';
import type { AddAt, RuleContext } from './lint-context.mjs';
import { prismaWarnings } from './data-loss-rules.mjs';
import { FILE_RULES, STATEMENT_RULES } from './statement-rules.mjs';

export { ERROR, WARN };
export type { AddAt };

// A finding of a file: `line` is where the statement starts (or the comment, for directives and Prisma warnings).
export interface Finding {
  level: Level;
  rule: string;
  line: number;
  message: string;
}

export interface Rule {
  id: string;
  level: Level;
  area: string;
}

export const RULES: Rule[] = [
  { id: 'drop-table', level: ERROR, area: 'data loss' },
  { id: 'drop-column', level: ERROR, area: 'data loss' },
  { id: 'drop-schema-cascade', level: ERROR, area: 'data loss' },
  { id: 'drop-materialized-view', level: ERROR, area: 'data loss' },
  { id: 'truncate', level: ERROR, area: 'data loss' },
  { id: 'delete-all', level: ERROR, area: 'data loss' },
  { id: 'update-all', level: ERROR, area: 'data loss' },
  { id: 'rebuild-drops-column', level: ERROR, area: 'data loss' },
  { id: 'prisma-data-loss-warning', level: ERROR, area: 'data loss' },
  { id: 'rename-column', level: ERROR, area: 'running code' },
  { id: 'rename-table', level: ERROR, area: 'running code' },
  { id: 'change-column-type', level: ERROR, area: 'running code' },
  { id: 'not-null-without-default', level: ERROR, area: 'running code' },
  { id: 'set-not-null', level: ERROR, area: 'lock' },
  { id: 'constraint-without-not-valid', level: ERROR, area: 'lock' },
  { id: 'constraint-builds-index', level: ERROR, area: 'lock' },
  { id: 'primary-key-using-index', level: ERROR, area: 'lock' },
  { id: 'index-without-concurrently', level: ERROR, area: 'lock' },
  { id: 'drop-index-without-concurrently', level: ERROR, area: 'lock' },
  { id: 'volatile-default', level: ERROR, area: 'lock' },
  { id: 'rewriting-column', level: ERROR, area: 'lock' },
  { id: 'mysql-no-algorithm', level: WARN, area: 'lock' },
  { id: 'mysql-algorithm-unsupported', level: ERROR, area: 'lock' },
  { id: 'mysql-lock-wait-timeout', level: WARN, area: 'lock' },
  { id: 'mysql-add-foreign-key', level: ERROR, area: 'lock' },
  { id: 'mysql-fk-implicit-index', level: WARN, area: 'lock' },
  { id: 'mysql-fulltext-spatial-index', level: ERROR, area: 'lock' },
  { id: 'mysql-drop-primary-key', level: ERROR, area: 'lock' },
  { id: 'mysql-add-primary-key', level: WARN, area: 'lock' },
  { id: 'mysql-charset-conversion', level: ERROR, area: 'lock' },
  { id: 'mysql-enum-change', level: ERROR, area: 'lock' },
  { id: 'mysql-table-rebuild', level: WARN, area: 'lock' },
  { id: 'mysql-column-position', level: WARN, area: 'lock' },
  { id: 'mysql-instant-row-versions', level: WARN, area: 'lock' },
  { id: 'mysql-change-column-rename', level: WARN, area: 'running code' },
  { id: 'mssql-add-not-null-default', level: ERROR, area: 'lock' },
  { id: 'mssql-alter-column', level: ERROR, area: 'lock' },
  { id: 'mssql-index-offline', level: ERROR, area: 'lock' },
  { id: 'mssql-online-unsupported-edition', level: ERROR, area: 'lock' },
  { id: 'mssql-lock-timeout', level: WARN, area: 'lock' },
  { id: 'mssql-constraint-with-check', level: ERROR, area: 'lock' },
  { id: 'mssql-constraint-nocheck', level: WARN, area: 'lock' },
  { id: 'oracle-add-column-default', level: ERROR, area: 'lock' },
  { id: 'oracle-ddl-lock-timeout', level: WARN, area: 'lock' },
  { id: 'oracle-ddl-commits-dml', level: WARN, area: 'transaction' },
  { id: 'oracle-index-not-online', level: ERROR, area: 'lock' },
  { id: 'oracle-online-unsupported-edition', level: ERROR, area: 'lock' },
  { id: 'oracle-constraint-validate', level: ERROR, area: 'lock' },
  { id: 'oracle-drop-column-rewrites', level: WARN, area: 'lock' },
  { id: 'oracle-missing-slash', level: ERROR, area: 'tool' },
  { id: 'db2-reorg-pending', level: ERROR, area: 'lock' },
  { id: 'db2-reorg-offline', level: WARN, area: 'lock' },
  { id: 'db2-reorg-limit', level: ERROR, area: 'lock' },
  { id: 'db2-constraint-check', level: ERROR, area: 'lock' },
  { id: 'db2-lock-timeout', level: WARN, area: 'lock' },
  { id: 'unique-on-nullable', level: WARN, area: 'data integrity' },
  { id: 'missing-lock-timeout', level: WARN, area: 'lock' },
  { id: 'concurrently-in-transaction', level: ERROR, area: 'transaction' },
  { id: 'transaction-conflict', level: WARN, area: 'transaction' },
  { id: 'not-atomic', level: WARN, area: 'transaction' },
  { id: 'missing-down', level: WARN, area: 'rollback' },
  { id: 'applied-migration-changed', level: ERROR, area: 'history' },
  { id: 'out-of-order', level: ERROR, area: 'history' },
  { id: 'duplicate-sequence', level: ERROR, area: 'history' },
  { id: 'unsupported-separator', level: WARN, area: 'transaction' },
  { id: 'invalid-directive', level: WARN, area: 'tool' },
  { id: 'unlinted-migration', level: WARN, area: 'tool' },
];
export const RULE_IDS = new Set(RULES.map((r) => r.id));
export const ruleLevel = (id: string): Level => RULES.find((r) => r.id === id)!.level;

const sourceTables = (texts: string[]) => {
  const copiedFrom = new Map<string, string>();
  const renamedTo = new Map<string, string>();
  for (const t of texts) {
    const ins = t.match(new RegExp(String.raw`^insert into (${ident})[^;]*?\bselect\b[^;]*?\bfrom (${ident})`, 'i'));
    if (ins) copiedFrom.set(name(ins[2]), name(ins[1]));
    const ren = t.match(new RegExp(String.raw`^alter table (${ident}) rename to (${ident})`, 'i'));
    if (ren) renamedTo.set(name(ren[1]), name(ren[2]));
    const sp = spRename(t);
    if (sp?.kind === 'object') renamedTo.set(sp.table, name(sp.to));
  }
  return { copiedFrom, renamedTo };
};

// Text taken from a file and shown in a message is cut short: say what is wrong, not what the file holds.
const clip = (text: string) => (text.length > 40 ? `${text.slice(0, 40)}...` : text);

interface DirectiveState {
  allowFile: Set<string>;
  allowAt: { statement: number; rules: string[] }[];
  irreversible: Directive | null;
}

const parseDirectives = (directives: Directive[], add: AddAt): DirectiveState => {
  const allowFile = new Set<string>();
  const allowAt: { statement: number; rules: string[] }[] = [];
  let irreversible: Directive | null = null;
  const bad = (d: Directive, msg: string) => add(null, 'invalid-directive', msg, { line: d.line });
  for (const d of directives) {
    if (d.kind === 'misplaced') {
      bad(d, 'migration-lint directive must be a comment of its own that starts with `migration-lint:`; this one is ignored');
      continue;
    }
    if (d.kind === 'dialect') {
      if (!DIALECTS.includes(d.arg.split(/\s/)[0]?.toLowerCase())) bad(d, `unknown dialect "${clip(d.arg)}"`);
      continue;
    }
    if (d.kind === 'irreversible') {
      if (d.reason.length < 3) bad(d, 'irreversible needs a recovery plan: `-- migration-lint: irreversible -- <plan>`');
      else irreversible = d;
      continue;
    }
    if (d.kind !== 'allow' && d.kind !== 'allow-file') {
      bad(d, `unknown directive "${clip(d.kind)}"`);
      continue;
    }
    const rules = d.arg.split(/[\s,]+/).filter(Boolean);
    const unknown = rules.filter((r) => !RULE_IDS.has(r));
    if (!rules.length) {
      bad(d, `${d.kind} names no rule`);
      continue;
    }
    if (unknown.length) {
      bad(d, `${d.kind} names unknown rule(s) ${clip(unknown.join(', '))}; nothing is silenced`);
      continue;
    }
    if (d.reason.length < 3) {
      bad(d, `${d.kind} ${rules.join(', ')} has no reason: \`-- migration-lint: ${d.kind} ${rules[0]} -- <who, when, why>\`; nothing is silenced`);
      continue;
    }
    if (d.kind === 'allow-file') rules.forEach((r) => allowFile.add(r));
    else allowAt.push({ statement: d.statement, rules });
  }
  return { allowFile, allowAt, irreversible };
};

// The option bag of lintSql. The maps outlive one file: the caller passes the same ones for every file of a run.
export interface LintContext extends Partial<MysqlState> {
  dialect?: Dialect;
  projectDialect?: Dialect;
  profile?: Profile;
  schema?: Schema;
  createdBefore?: Iterable<string>;
  reorgUnits?: Map<string, number>;
  serverVersion?: ServerVersion;
  edition?: Edition;
  mysqlVersion?: MysqlVersion;
  tsql?: Map<string, TsqlColumn>;
  noTransaction?: boolean;
  generated?: boolean;
}

export interface LintResult {
  findings: Finding[];
  hasDownSection: boolean;
  dialect: Dialect;
  statements: number;
  markers: Markers;
  downSql: string;
  irreversible: boolean;
  createdTables: Set<string>;
  schema: Schema;
}

// Lints the up part of one migration. ctx: { dialect, projectDialect, profile, schema, createdBefore }.
export const lintSql = (sql: string, ctx: LintContext = {}): LintResult => {
  const dialect = resolveDialect(sql, ctx);
  const profile = ctx.profile ?? profileOf('raw');
  const parsed = parse(sql, { dialect });
  const { statements, hasDownSection, markers } = parsed;
  const texts = statements.map((s) => flat(s.text));
  const ora = dialect === 'oracle';
  // Flyway runs a script outside a transaction when every statement in it cannot run inside one.
  const flywayAutoCommit = profile.id === 'flyway' && texts.length > 0 && texts.filter((t) => !NON_DDL.test(t)).every((t) => /\bconcurrently\b/i.test(t));
  const noTransaction = markers.noTransaction || ctx.noTransaction === true || flywayAutoCommit;
  // SQL a runner generated (stdin) shows its own transaction: BEGIN/COMMIT present means wrapped.
  const generated = ctx.generated === true && profile.generatesSql;

  const findings: Finding[] = [];
  let directiveState: DirectiveState | undefined;
  const add: AddAt = (k, rule, message, extra = {}) => {
    const line = extra.line ?? (k === null ? undefined : statements[k])?.line ?? 1;
    if (rule !== 'invalid-directive' && directiveState) {
      if (directiveState.allowFile.has(rule) || directiveState.allowAt.some((a) => a.statement === k && a.rules.includes(rule))) return;
    }
    findings.push({ level: extra.level ?? ruleLevel(rule), rule, line, message });
  };
  directiveState = { allowFile: new Set(), allowAt: [], irreversible: null };
  directiveState = parseDirectives(parsed.directives, add);

  const { copiedFrom, renamedTo } = sourceTables(texts);
  const run: RuleContext = {
    dialect,
    pg: dialect === 'postgres',
    my: dialect === 'mysql',
    ms: dialect === 'mssql',
    ora,
    db2: dialect === 'db2',
    profile,
    serverVersion: ctx.serverVersion ?? parseServerVersion(dialect, DEFAULT_SERVER_VERSION[dialect]),
    edition: ctx.edition ?? DEFAULT_EDITION[dialect as EditionDialect],
    mysqlVersion: ctx.mysqlVersion ?? parseMysqlVersion(DEFAULT_MYSQL_VERSION)!,
    statements,
    texts,
    bare: texts.map(stripLiterals),
    comments: parsed.comments,
    markers,
    add,
    copiedFrom,
    renamedTo,
    wrapped: !generated && wrapsFile(profile, { noTransaction, statements: statements.length, dialect }),
    explicitWrap: !generated && wrapsFor(profile, dialect) === true && !noTransaction,
    // in Oracle BEGIN opens a PL/SQL block, never a transaction (there is no BEGIN TRANSACTION)
    explicitTx: !ora && texts.some((t) => TX_START.test(t)),
    state: {
      reorgUnits: ctx.reorgUnits ?? new Map<string, number>(),
      pendingReorg: new Map(),
      countedUnit: new Map(),
      unit: 0,
      maps: {
        enums: ctx.enums ?? new Map<string, EnumDef>(),
        indexed: ctx.indexed ?? new Map<string, Set<string>>(),
        defs: ctx.defs ?? new Map<string, ColumnDef>(),
        instantVersions: ctx.instantVersions ?? new Map<string, number>(),
      },
      tsql: ctx.tsql ?? new Map<string, TsqlColumn>(),
      fkChecksOff: false,
      created: new Set(ctx.createdBefore ?? []),
      createdHere: new Set<string>(),
      tables: cloneSchema(ctx.schema ?? new Map<string, Set<string>>()),
      validated: new Set<string>(),
      notNullSeen: new Set<string>(),
      firstLock: -1,
      lockTimeoutAt: -1,
      pendingDml: -1,
      reportedTx: false,
      reportedPragma: false,
    },
  };

  prismaWarnings(run);
  texts.forEach((text, k) => {
    const stmt = { k, text, bare: run.bare[k], statement: statements[k] };
    for (const rule of STATEMENT_RULES) if (rule.test(stmt, run) === true) break;
  });
  for (const rule of FILE_RULES) rule.finish(run);

  findings.sort((a, b) => a.line - b.line);
  return {
    findings,
    hasDownSection,
    dialect,
    statements: statements.length,
    markers,
    downSql: parsed.downSql,
    irreversible: directiveState.irreversible !== null,
    createdTables: run.state.createdHere,
    schema: run.state.tables,
  };
};
