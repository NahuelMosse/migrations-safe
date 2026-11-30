// Locks: index builds, and the per-dialect check that the first DDL on an existing table runs under a lock timeout.
import { ident, name } from './parse.mjs';
import { TABLE_ALL } from './lint-context.mjs';
import type { FileRule, StatementRule } from './lint-context.mjs';

export const indexWithoutConcurrently: StatementRule = {
  id: 'index-without-concurrently',
  test({ k, text }, ctx) {
    const index = text.match(new RegExp(String.raw`^create (unique )?index (concurrently )?(?:if not exists )?(?:${ident} )?on ${TABLE_ALL}`, 'i'));
    if (ctx.pg && index && !index[2] && !ctx.state.created.has(name(index[3])))
      ctx.add(
        k,
        'index-without-concurrently',
        `builds an index on ${name(index[3])} blocking writes for the whole build: CREATE INDEX CONCURRENTLY, outside a transaction${index[1] ? ' (unique: existing duplicates make it fail — check first)' : ''}`,
      );
  },
};

export const dropIndexWithoutConcurrently: StatementRule = {
  id: 'drop-index-without-concurrently',
  test({ k, text }, ctx) {
    if (ctx.pg && /^drop index\b/i.test(text) && !/\bconcurrently\b/i.test(text))
      ctx.add(k, 'drop-index-without-concurrently', 'DROP INDEX takes ACCESS EXCLUSIVE on its table: DROP INDEX CONCURRENTLY');
  },
};

// Reports at the first DDL on an existing table when no lock timeout was set before it. `missing` and `late` are the two messages.
const lockTimeout = (id: string, applies: (dialect: string) => boolean, missing: string, late: string): FileRule => ({
  id,
  finish(ctx) {
    const { firstLock, lockTimeoutAt } = ctx.state;
    if (applies(ctx.dialect) && firstLock !== -1 && (lockTimeoutAt === -1 || lockTimeoutAt > firstLock))
      ctx.add(firstLock, id, lockTimeoutAt === -1 ? missing : late, { line: ctx.statements[firstLock].line });
  },
});

export const mysqlLockWaitTimeout = lockTimeout(
  'mysql-lock-wait-timeout',
  (d) => d === 'mysql',
  `DDL on an existing table without SET SESSION lock_wait_timeout: the statement waits for the table's metadata lock behind any open transaction (even an idle one) and every later query on the table queues behind it — SET SESSION lock_wait_timeout = 5 (MariaDB also accepts \`WAIT 5\` on the ALTER) and retry with backoff`,
  'lock_wait_timeout is set after the first DDL on an existing table, so that statement waits for its lock without a limit: move the SET before it',
);

export const db2LockTimeout = lockTimeout(
  'db2-lock-timeout',
  (d) => d === 'db2',
  'DDL on an existing table without SET CURRENT LOCK TIMEOUT: LOCKTIMEOUT defaults to -1, so the statement waits for its lock without limit behind any transaction holding the table, and every later query queues behind it — SET CURRENT LOCK TIMEOUT 5 first, and retry on failure',
  'CURRENT LOCK TIMEOUT is set after the first DDL on an existing table, so that statement waits for its lock without a limit: move the SET before it',
);

export const oracleDdlLockTimeout = lockTimeout(
  'oracle-ddl-lock-timeout',
  (d) => d === 'oracle',
  'DDL on an existing table without ALTER SESSION SET DDL_LOCK_TIMEOUT: Oracle does not queue the statement, it fails at once with ORA-00054 (resource busy) when any transaction holds the table — the risk is a half-applied deploy (each DDL committed, the rest not run); ALTER SESSION SET DDL_LOCK_TIMEOUT = 30 makes it wait up to 30 s instead, and retry the whole migration on failure',
  'DDL_LOCK_TIMEOUT is set after the first DDL on an existing table, so that statement fails at once on a busy table: move the ALTER SESSION before it',
);

export const mssqlLockTimeout = lockTimeout(
  'mssql-lock-timeout',
  (d) => d === 'mssql',
  'DDL on an existing table without SET LOCK_TIMEOUT: the statement waits for its schema lock behind any open transaction without a limit, and every later query on the table queues behind it — SET LOCK_TIMEOUT 5000 (milliseconds) first, or WAIT_AT_LOW_PRIORITY on the online rebuild / SWITCH (SQL Server 2014+), and retry on failure',
  'LOCK_TIMEOUT is set after the first DDL on an existing table, so that statement waits for its lock without a limit: move the SET before it',
);

export const postgresLockTimeout = lockTimeout(
  'missing-lock-timeout',
  (d) => d === 'postgres',
  "ALTER TABLE on an existing table without SET lock_timeout: a long query ahead of it makes every read and write queue behind its lock — SET lock_timeout = '5s' and retry on failure",
  'lock_timeout is set after the first ALTER TABLE on an existing table, so that ALTER waits for its lock without a limit: move the SET before it',
);

export const db2ReorgPending: FileRule = {
  id: 'db2-reorg-pending',
  finish(ctx) {
    for (const [table, p] of ctx.state.pendingReorg)
      ctx.add(
        p.k,
        'db2-reorg-pending',
        `${p.op} puts ${table} in REORG-pending state: until a classic REORG TABLE completes, most operations on it fail with SQLSTATE 57007 (reads are limited to table scans) — follow the statement with CALL SYSPROC.ADMIN_CMD('REORG TABLE ${table}') in this migration, and rehearse how long it takes`,
      );
  },
};
