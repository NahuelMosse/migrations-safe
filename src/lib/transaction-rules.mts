// Transactions: what a statement does to the one the runner opened (or should have), and how a file is split into statements.
import { ERROR, WARN } from './levels.mjs';
import { COMMIT } from './db2.mjs';
import { COMMITS, isDdl, isDml } from './oracle.mjs';
import { NON_DDL, TX_START } from './lint-context.mjs';
import type { FileRule, StatementRule } from './lint-context.mjs';

// Db2 counts REORG-recommended operations per unit of work: a new unit starts after a COMMIT, or at every statement when nothing wraps the file.
export const db2UnitOfWork: StatementRule = {
  id: 'db2-unit-of-work',
  test({ k }, ctx) {
    if (ctx.db2 && k > 0 && (!ctx.wrapped || COMMIT.test(ctx.texts[k - 1]))) ctx.state.unit++;
  },
};

export const oracleDdlCommitsDml: StatementRule = {
  id: 'oracle-ddl-commits-dml',
  test({ k, text, statement }, ctx) {
    if (!ctx.ora || statement.command) return;
    const { state } = ctx;
    if (state.pendingDml !== -1 && isDdl(text))
      ctx.add(
        k,
        'oracle-ddl-commits-dml',
        `a DDL statement commits the transaction: the DML at line ${ctx.statements[state.pendingDml].line} (and everything since the last COMMIT) is committed here, so a failure afterwards does not roll it back — COMMIT it on purpose before the DDL, or move the data change to its own migration`,
      );
    if (isDml(text) && !statement.inner) {
      if (state.pendingDml === -1) state.pendingDml = k;
    } else if (isDdl(text) || COMMITS.test(text)) state.pendingDml = -1;
  },
};

export const concurrentlyInTransaction: StatementRule = {
  id: 'concurrently-in-transaction',
  test({ k, text }, ctx) {
    if (ctx.pg && /\bconcurrently\b/i.test(text) && (ctx.explicitTx || ctx.wrapped))
      ctx.add(
        k,
        'concurrently-in-transaction',
        ctx.explicitTx && !ctx.wrapped
          ? "CONCURRENTLY cannot run inside a transaction: put it in its own migration with the runner's no-transaction mode"
          : `CONCURRENTLY cannot run inside a transaction, and ${ctx.profile.label} runs this file in one: put it in its own migration with the runner's no-transaction mode (goose \`-- +goose NO TRANSACTION\`, dbmate \`transaction:false\`, Atlas \`-- atlas:txmode none\`, Flyway \`executeInTransaction=false\`)`,
      );
  },
};

export const transactionConflict: StatementRule = {
  id: 'transaction-conflict',
  test({ k, text }, ctx) {
    const { state, profile, dialect } = ctx;
    if (ctx.explicitWrap && !state.reportedTx && (TX_START.test(text) || /^commit\b/i.test(text))) {
      state.reportedTx = true;
      ctx.add(
        k,
        'transaction-conflict',
        `${profile.label} already runs the file in a transaction: ${dialect === 'sqlite' ? 'a nested BEGIN fails with "cannot start a transaction within a transaction"' : 'BEGIN/COMMIT inside it end the transaction early or warn'} — remove them`,
        { level: dialect === 'sqlite' ? ERROR : WARN },
      );
    }
    if (ctx.wrapped && !state.reportedPragma && /^pragma\s+foreign_keys\b/i.test(text)) {
      state.reportedPragma = true;
      ctx.add(
        k,
        'transaction-conflict',
        `PRAGMA foreign_keys is a no-op inside the transaction ${profile.label} wraps around the file, so DROP TABLE still runs ON DELETE CASCADE / SET NULL on child rows. Run the rebuild in the runner's no-transaction mode, where foreign_keys=OFF takes effect (PRAGMA defer_foreign_keys only helps plain NO ACTION foreign keys), and rehearse it with real child rows`,
        { level: ctx.copiedFrom.size ? ERROR : WARN },
      );
    }
  },
};

export const unsupportedSeparator: FileRule = {
  id: 'unsupported-separator',
  finish(ctx) {
    const { profile, markers } = ctx;
    const missing = profile.id === 'raw' ? [] : [...markers.separators].filter((s) => !profile.separators.includes(s));
    if (missing.length)
      ctx.add(
        0,
        'unsupported-separator',
        `${missing.map((s) => (s === 'terminator' ? 'a custom statement terminator' : `\`${s}\``)).join(' and ')} in the file, but ${profile.label} does not split on it: the whole file reaches the driver as one statement and the server answers with a syntax error — use a runner that does (Flyway, Liquibase, DbUp), or send the file with sqlcmd/SQL*Plus/the Db2 CLP`,
      );
  },
};

export const notAtomic: FileRule = {
  id: 'not-atomic',
  finish(ctx) {
    const ddl = ctx.texts.filter((t) => !NON_DDL.test(t));
    const concurrent = ctx.texts.some((t) => /\bconcurrently\b/i.test(t));
    if (ctx.dialect !== 'mysql' && ctx.dialect !== 'oracle' && ddl.length > 1 && !ctx.explicitTx && !concurrent && !ctx.wrapped)
      ctx.add(
        0,
        'not-atomic',
        `${ddl.length} statements outside a transaction: a failure halfway leaves the schema between versions — BEGIN/COMMIT, or pass --runner (or add the runner's config file) when the runner wraps each file`,
      );
  },
};
