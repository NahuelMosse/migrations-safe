// ALTER TABLE: what each action of the statement does to the running code and to the table's locks.
import { learnTsql, normalizeTsqlActions } from './mssql.mjs';
import type { MssqlEdition } from './mssql.mjs';
import type { OracleEdition } from './oracle.mjs';
import { name, splitTopLevel, stripLiterals } from './parse.mjs';
import { enumOf, learnStatement } from './mysql.mjs';
import { mysqlAlterRules } from './mysql-rules.mjs';
import { DROP_COLUMN_NOTE, mssqlAlterRules } from './mssql-rules.mjs';
import { oracleAlterRules } from './oracle-rules.mjs';
import { REORG_UNIT_LIMIT } from './db2.mjs';
import { db2AlterRules } from './db2-rules.mjs';
import { parseAlter } from './schema.mjs';
import { addFor, isExisting, rebuilt } from './lint-context.mjs';
import type { RuleContext, StatementRule } from './lint-context.mjs';

const VOLATILE_FN = /\b(?:random|setseed|gen_random_uuid|uuid_generate_v\w+|clock_timestamp|timeofday|nextval|txid_current)\s*\(/i;
const DEFAULT_END = /\b(?:not null|null|check|references|unique|primary key|constraint|collate|generated|on update)\b/i;
const NON_COLUMN_ADD = /^(?:constraint|index|key|unique|primary|foreign|check|fulltext|spatial|partition)\b/i;
const NOT_COLUMN_DROP = /^drop (?:constraint|index|key|default|not null|primary|foreign|check|partition|expression|identity)\b/i;

const columnDefRules = (ctx: RuleContext, k: number, table: string, existing: boolean, def: string) => {
  if (!existing) return;
  const { add, pg } = ctx;
  const hasDefault = /\bdefault\b/i.test(stripLiterals(def));
  const generated = /\b(?:generated|identity|serial|bigserial|smallserial|autoincrement|auto_increment)\b/i.test(def);
  if (/\bnot null\b/i.test(def) && !hasDefault && !generated)
    add(
      k,
      'not-null-without-default',
      `adds a NOT NULL column with no DEFAULT to ${table}: fails on a populated table, and old code that inserts without it breaks — add it nullable (or with a constant default), backfill, then enforce`,
    );
  if (pg && hasDefault) {
    const expr = stripLiterals(def.split(/\bdefault\b/i)[1] ?? '').split(DEFAULT_END)[0];
    if (VOLATILE_FN.test(expr))
      add(
        k,
        'volatile-default',
        `adds a column to ${table} with a volatile default: rewrites the whole table under ACCESS EXCLUSIVE (now() and CURRENT_TIMESTAMP do not, since PG 11) — add without default, set the default apart, backfill in batches`,
      );
  }
  if (pg && /\b(?:serial|bigserial|smallserial|generated always as \(.*\) stored|generated (?:always|by default) as identity)\b/i.test(def))
    add(k, 'rewriting-column', `adds a serial, identity or stored generated column to ${table}: rewrites the table under ACCESS EXCLUSIVE`);
};

const alterRules = (ctx: RuleContext, k: number, table: string, rawActions: string[], text: string) => {
  const { add, dialect, pg, my, ms, ora, db2, texts, state } = ctx;
  const addHere = addFor(ctx, k);
  const existing = isExisting(ctx, table);
  const actions = ms ? normalizeTsqlActions(rawActions) : rawActions;
  if (my && existing) mysqlAlterRules({ add: addHere, table, actions, version: ctx.mysqlVersion, fkChecksOff: state.fkChecksOff, state: state.maps });
  if (db2 && existing) {
    const ops = db2AlterRules({ add: addHere, table, actions });
    if (ops.length) {
      if (!state.pendingReorg.has(table)) state.pendingReorg.set(table, { k, op: ops[0] });
      if (state.countedUnit.get(table) !== state.unit) {
        state.countedUnit.set(table, state.unit);
        const n = (state.reorgUnits.get(table) ?? 0) + 1;
        state.reorgUnits.set(table, n);
        if (n > REORG_UNIT_LIMIT)
          add(
            k,
            'db2-reorg-limit',
            `this is the ${n}th unit of work with a REORG-recommended operation (${ops[0]}) on ${table} since its last REORG TABLE: Db2 allows ${REORG_UNIT_LIMIT} and then fails with SQLSTATE 55019 until a classic offline REORG TABLE has run — put CALL SYSPROC.ADMIN_CMD('REORG TABLE ${table}') between the groups, or group the operations into one unit of work (they count once)`,
          );
      }
    }
  }
  if (ora && existing) oracleAlterRules({ add: addHere, table, actions, version: ctx.serverVersion!, text, edition: ctx.edition as OracleEdition });
  if (ms && existing) mssqlAlterRules({ add: addHere, table, actions, version: ctx.serverVersion!, edition: ctx.edition as MssqlEdition, defs: state.tsql });
  if (dialect === 'mysql' && !/\balgorithm\s*=/i.test(text))
    add(
      k,
      'mysql-no-algorithm',
      `ALTER TABLE ${table} without ALGORITHM/LOCK may copy the table under lock: declare ALGORITHM=INSTANT (alone, it takes no LOCK clause) or ALGORITHM=INPLACE, LOCK=NONE so it fails instead; for a COPY on a big table use gh-ost`,
    );
  for (const a of actions) {
    let m: RegExpMatchArray | null;
    if (/^drop column\b/i.test(a) || (/^drop\s+\S/i.test(a) && !NOT_COLUMN_DROP.test(a)))
      add(
        k,
        'drop-column',
        `drops a column of ${table}: the running code still selects or inserts it — contract step only, after a release that stopped using it, with a backup and a recorded approval${ms ? DROP_COLUMN_NOTE : ''}`,
      );
    const renamesColumn =
      a.match(/^rename (?:column )?(?!to\b|constraint\b|as\b|index\b|key\b)\S+ to \S+/i) ||
      (dialect === 'mysql' && (m = a.match(/^change (?:column )?(\S+) (\S+)/i)) && name(m[1]) !== name(m[2]));
    if (renamesColumn)
      add(
        k,
        'rename-column',
        `renames a column of ${table} in one step: the code in production still uses the old name — expand (add new, write both, backfill), switch reads, contract later`,
      );
    if (existing && (/^rename (?:to|as)\b/i.test(a) || /^set schema\b/i.test(a)) && !rebuilt(ctx, ctx.renamedTo.get(table)))
      add(
        k,
        'rename-table',
        `${/^set schema/i.test(a) ? 'moves' : 'renames'} table ${table} in one step: create the new one (or a view with the old name) and move readers first`,
      );
    if (/^alter (?:column )?\S+ (?:set data )?type\b/i.test(a) || (dialect === 'mysql' && /^(?:modify|change) (?:column )?\w/i.test(a) && !enumOf(a)))
      add(
        k,
        'change-column-type',
        `changes a column type of ${table}: can rewrite the table under an exclusive lock and break readers — new column, backfill, switch, drop later (widening varchar(n) or varchar→text is the safe exception: allow it with a reason)`,
      );

    const addMatch = a.match(/^add (?:column )?(?:if not exists )?(.*)$/is);
    if (addMatch && !NON_COLUMN_ADD.test(addMatch[1])) {
      const defs = addMatch[1].startsWith('(') ? splitTopLevel(addMatch[1].replace(/^\(|\)$/g, '')) : [addMatch[1]];
      for (const def of defs) columnDefRules(ctx, k, table, existing, def);
    }
    if (pg && existing && /^alter (?:column )?\S+ set not null\b/i.test(a)) {
      const cheap =
        state.validated.has(table) || [...texts].some((t) => new RegExp(String.raw`^alter table .*\b${table}\b.*drop constraint \S*not_?null`, 'i').test(t));
      if (!cheap)
        add(
          k,
          'set-not-null',
          `SET NOT NULL scans ${table} under ACCESS EXCLUSIVE: first ADD CONSTRAINT … CHECK (col IS NOT NULL) NOT VALID, VALIDATE it in a later migration, then SET NOT NULL (PG 12+ skips the scan when the validated check exists; allow this finding with that reason)`,
        );
    }
    if (/set not null\b|is not null\b/i.test(a)) state.notNullSeen.add(table);
    if (/^validate constraint\b/i.test(a)) state.validated.add(table);
    if (pg && existing && /^add (?:constraint \S+ )?(foreign key|check)\b/i.test(a) && !/\bnot valid\b/i.test(a))
      add(
        k,
        'constraint-without-not-valid',
        `adds a ${/foreign/i.test(a) ? 'FOREIGN KEY' : 'CHECK'} to ${table} validating every row under lock: add it NOT VALID, then VALIDATE CONSTRAINT in a separate migration`,
      );
    if (pg && existing && /^add (?:constraint \S+ )?(unique|primary key)\b/i.test(a)) {
      if (!/\busing index\b/i.test(a))
        add(
          k,
          'constraint-builds-index',
          `adds a UNIQUE/PRIMARY KEY to ${table}, building its index under ACCESS EXCLUSIVE: CREATE UNIQUE INDEX CONCURRENTLY, then ADD CONSTRAINT … USING INDEX (and existing duplicates make it fail — check first)`,
        );
      else if (/primary key/i.test(a) && !state.notNullSeen.has(table))
        add(
          k,
          'primary-key-using-index',
          `ADD PRIMARY KEY … USING INDEX makes its columns NOT NULL, scanning ${table} under ACCESS EXCLUSIVE unless they are already NOT NULL (or have a validated IS NOT NULL check): do that first, or allow this finding saying so`,
        );
    }
  }
};

export const alterTable: StatementRule = {
  id: 'alter-table',
  test({ k, text }, ctx) {
    const alter = parseAlter(text);
    if (!alter) return;
    const { state } = ctx;
    alterRules(ctx, k, alter.table, alter.actions, text);
    if (isExisting(ctx, alter.table) && state.firstLock === -1) state.firstLock = k;
    if (alter.wait && state.lockTimeoutAt === -1) state.lockTimeoutAt = k;
    if (ctx.my && !isExisting(ctx, alter.table)) learnStatement(text, state.maps, ctx.mysqlVersion);
    if (ctx.ms) learnTsql(text, state.tsql);
  },
};
