// Statements that only one dialect has (index builds, REORG, OPTIMIZE, sp_rename, PL/SQL blocks), and which of them take a lock.
import { WARN } from './levels.mjs';
import { name, splitTopLevel, ident } from './parse.mjs';
import { INDEX_STATEMENT, learnStatement } from './mysql.mjs';
import { GOT } from './mysql-rules.mjs';
import { spRename } from './mssql.mjs';
import type { MssqlEdition } from './mssql.mjs';
import { mssqlIndexRules } from './mssql-rules.mjs';
import type { OracleEdition } from './oracle.mjs';
import { oracleStatementRules } from './oracle-rules.mjs';
import { INPLACE, REORG_STATEMENT } from './db2.mjs';
import { addFor, isExisting, rebuilt } from './lint-context.mjs';
import type { StatementRule } from './lint-context.mjs';

export const mssqlStatement: StatementRule = {
  id: 'mssql-statement',
  test({ k, text }, ctx) {
    if (!ctx.ms) return;
    const { add, state } = ctx;
    if (
      mssqlIndexRules({ add: addFor(ctx, k), text, isExisting: (table) => isExisting(ctx, table), edition: ctx.edition as MssqlEdition }) &&
      state.firstLock === -1
    )
      state.firstLock = k;
    if (/\bwait_at_low_priority\b/i.test(text) && state.lockTimeoutAt === -1) state.lockTimeoutAt = k;
    const sp = spRename(text);
    if (sp?.kind === 'column' && isExisting(ctx, sp.table))
      add(
        k,
        'rename-column',
        `renames a column of ${sp.table} in one step (sp_rename): the code in production still uses the old name — expand (add new, write both, backfill), switch reads, contract later`,
      );
    if (sp?.kind === 'object' && !state.created.has(sp.table) && !rebuilt(ctx, name(sp.to)))
      add(k, 'rename-table', `renames table ${sp.table} in one step (sp_rename): create the new one (or a view with the old name) and move readers first`);
    if (sp && state.firstLock === -1 && isExisting(ctx, sp.table)) state.firstLock = k;
  },
};

export const db2Reorg: StatementRule = {
  id: 'db2-reorg',
  test({ k, text }, ctx) {
    if (!ctx.db2) return;
    const { state } = ctx;
    const reorg = text.match(REORG_STATEMENT);
    if (!reorg) return;
    const table = name(reorg[1]);
    state.pendingReorg.delete(table);
    state.reorgUnits.set(table, 0);
    if (isExisting(ctx, table) && state.firstLock === -1) state.firstLock = k;
    if (!INPLACE.test(text))
      ctx.add(
        k,
        'db2-reorg-offline',
        `a classic REORG TABLE rewrites ${table} and blocks writers for as long as it takes (the table is read-only at best): run it in a window, and size the window from a rehearsal on a copy of production data`,
        { level: WARN },
      );
  },
};

export const oracleStatement: StatementRule = {
  id: 'oracle-statement',
  test({ k, text, statement }, ctx) {
    if (!ctx.ora) return;
    const { state } = ctx;
    if (statement.plsql && statement.slash === false)
      ctx.add(
        k,
        'oracle-missing-slash',
        'a PL/SQL block (or CREATE PROCEDURE/FUNCTION/TRIGGER/PACKAGE/TYPE) must end with a `/` on a line of its own: without it SQL*Plus and Flyway keep reading, and the statements that follow become part of the block',
      );
    if (
      oracleStatementRules({ add: addFor(ctx, k), text, isExisting: (table) => isExisting(ctx, table), edition: ctx.edition as OracleEdition }) &&
      state.firstLock === -1
    )
      state.firstLock = k;
  },
};

export const mysqlStatement: StatementRule = {
  id: 'mysql-statement',
  test({ k, text }, ctx) {
    if (!ctx.my) return;
    const { state } = ctx;
    const optimize = text.match(/^optimize (?:(?:no_write_to_binlog|local) )?table (.*)$/i);
    for (const raw of optimize ? splitTopLevel(optimize[1]) : []) {
      const table = name(raw);
      if (!isExisting(ctx, table)) continue;
      state.maps.instantVersions.set(table, 0);
      if (state.firstLock === -1) state.firstLock = k;
      ctx.add(
        k,
        'mysql-table-rebuild',
        `OPTIMIZE TABLE rebuilds ${table} (online for InnoDB, but it copies every page, doubles disk use, replays serially on replicas and waits for metadata locks at both ends); it takes no ALGORITHM or LOCK clause — run it off-peak under SET SESSION lock_wait_timeout, or rebuild with ${GOT}`,
      );
    }
    const myIndex = text.match(INDEX_STATEMENT);
    if (myIndex) {
      const table = name(myIndex[1]);
      const kind = text.match(/^create (fulltext|spatial) index/i)?.[1];
      learnStatement(text, state.maps, ctx.mysqlVersion);
      if (isExisting(ctx, table) && state.firstLock === -1) state.firstLock = k;
      if (isExisting(ctx, table) && kind)
        ctx.add(
          k,
          'mysql-fulltext-spatial-index',
          `${kind.toUpperCase()} index on ${table} blocks writes while it builds (LOCK=NONE is not allowed): build it on a shadow table with ${GOT}, or accept the window with a recorded reason`,
        );
    }
    const dropIndex = text.match(new RegExp(String.raw`^drop index \S+ on (${ident})`, 'i'));
    if (dropIndex && isExisting(ctx, name(dropIndex[1])) && state.firstLock === -1) state.firstLock = k;
    const renameTables = text.match(/^rename table (.*)$/i);
    if (renameTables && state.firstLock === -1 && isExisting(ctx, name(renameTables[1].split(/\s+to\s+/i)[0]))) state.firstLock = k;
  },
};
