// The registries lintSql runs: statement rules in the order their findings are emitted for one statement, then the file rules.
import { ident, name } from './parse.mjs';
import { applySchema } from './schema.mjs';
import { learnStatement } from './mysql.mjs';
import { learnTsql } from './mssql.mjs';
import { DDL_LOCK_TIMEOUT } from './oracle.mjs';
import { LOCK_TIMEOUT as DB2_LOCK_TIMEOUT } from './db2.mjs';
import { uniqueOnNullable } from './unique-rules.mjs';
import { alterTable } from './alter-rules.mjs';
import { db2Reorg, mssqlStatement, mysqlStatement, oracleStatement } from './dialect-rules.mjs';
import { deleteAll, dropMaterializedView, dropSchemaCascade, dropTable, renameTable, truncate, updateAll } from './data-loss-rules.mjs';
import { db2LockTimeout, db2ReorgPending, dropIndexWithoutConcurrently, indexWithoutConcurrently, mssqlLockTimeout, mysqlLockWaitTimeout, oracleDdlLockTimeout, postgresLockTimeout, } from './lock-rules.mjs';
import { concurrentlyInTransaction, db2UnitOfWork, notAtomic, oracleDdlCommitsDml, transactionConflict, unsupportedSeparator } from './transaction-rules.mjs';
const LOCK_TIMEOUT = /^(?:set\s+(?:session\s+|local\s+)?lock_timeout\b|select\s+set_config\s*\(\s*'lock_timeout')/i;
const MYSQL_LOCK_WAIT = /^(?:set\s+(?:session\s+|local\s+|@@session\.|@@local\.|@@)?lock_wait_timeout\s*=|set\s+statement\b.*\block_wait_timeout\s*=)/i;
const FK_CHECKS = /^set\s+(?:session\s+|@@session\.|@@)?foreign_key_checks\s*=\s*(0|1|on|off|true|false)\b/i;
const foreignKeyChecks = {
    id: 'foreign-key-checks',
    test({ text }, ctx) {
        const fkSwitch = text.match(FK_CHECKS);
        if (fkSwitch)
            ctx.state.fkChecksOff = /^(?:0|off|false)$/i.test(fkSwitch[1]);
    },
};
// A CREATE TABLE only registers the table (it is new, so nothing on it can lock or lose data): the rest of the rules skip it.
const createTable = {
    id: 'create-table',
    test({ text }, ctx) {
        const create = text.match(new RegExp(String.raw `^create (?:temp(?:orary)? |unlogged )?table (?:if not exists )?(${ident})`, 'i'));
        if (!create)
            return;
        const { state } = ctx;
        state.created.add(name(create[1]));
        state.createdHere.add(name(create[1]));
        applySchema(state.tables, text);
        if (ctx.ms)
            learnTsql(text, state.tsql);
        if (ctx.my)
            learnStatement(text, state.maps, ctx.mysqlVersion);
        return true;
    },
};
const lockTimeoutSet = {
    id: 'lock-timeout-set',
    test({ k, text }, ctx) {
        const { state } = ctx;
        if ((ctx.my ? MYSQL_LOCK_WAIT : ctx.ora ? DDL_LOCK_TIMEOUT : ctx.db2 ? DB2_LOCK_TIMEOUT : LOCK_TIMEOUT).test(text) && state.lockTimeoutAt === -1)
            state.lockTimeoutAt = k;
    },
};
const applyToSchema = {
    id: 'apply-schema',
    test({ text }, ctx) {
        applySchema(ctx.state.tables, text);
    },
};
export const STATEMENT_RULES = [
    db2UnitOfWork,
    oracleDdlCommitsDml,
    foreignKeyChecks,
    createTable,
    alterTable,
    mssqlStatement,
    db2Reorg,
    oracleStatement,
    mysqlStatement,
    dropTable,
    dropSchemaCascade,
    dropMaterializedView,
    truncate,
    deleteAll,
    updateAll,
    renameTable,
    indexWithoutConcurrently,
    dropIndexWithoutConcurrently,
    concurrentlyInTransaction,
    transactionConflict,
    lockTimeoutSet,
    applyToSchema,
];
// SQL Server lets one NULL into a unique key and Db2 treats NULL keys as equal in a unique index: neither repeats NULLs.
const uniqueOnNullableRule = {
    id: 'unique-on-nullable',
    finish(ctx) {
        if (!ctx.ms && !ctx.db2)
            uniqueOnNullable({ texts: ctx.texts, add: ctx.add });
    },
};
export const FILE_RULES = [
    mysqlLockWaitTimeout,
    db2ReorgPending,
    db2LockTimeout,
    oracleDdlLockTimeout,
    mssqlLockTimeout,
    postgresLockTimeout,
    uniqueOnNullableRule,
    unsupportedSeparator,
    notAtomic,
];
