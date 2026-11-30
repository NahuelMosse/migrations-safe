// The command lines, SQL and output readers of the rehearsal engines. None of this starts a container: the engines only
// build arguments and text, so the parts that the Docker tests exercise end to end are also checked here on every run.
import assert from 'node:assert/strict';
import test from 'node:test';
import { IMAGES, makeEngine, mysqlInput } from '../skills/migrations-safe/scripts/lib/engines/index.mjs';
import type { EngineKind, ScriptInputOptions, TableRef } from '../skills/migrations-safe/scripts/lib/engines/shared.mjs';
import { firstLines, lockList } from '../skills/migrations-safe/scripts/lib/engines/shared.mjs';

const spec = (kind: EngineKind, tag = 'x') => ({ kind, image: `${IMAGES[kind]}:${tag}`, tag });

test('shared helpers: firstLines keeps the first non-empty lines, lockList quotes the modes', () => {
  assert.equal(firstLines('\n a \r\n\n b\nc\nd\n'), 'a | b | c');
  assert.equal(firstLines('a\nb\nc', 2), 'a | b');
  assert.equal(lockList(['A', 'B']), "'A', 'B'");
});

test('every kind builds an engine with the fields the runner reads', () => {
  for (const kind of ['postgres', 'mysql', 'mariadb', 'mssql', 'oracle', 'db2'] as const) {
    const eng = makeEngine(spec(kind));
    assert.equal(eng.kind, kind);
    assert.ok(eng.label && eng.dialect && eng.password && eng.database, kind);
    assert.ok(eng.readyArgs('c1').length > 0, `${kind} readyArgs`);
    assert.ok(eng.queryArgs('c1').length > 0, `${kind} queryArgs`);
    assert.ok(eng.pollerArgs('c1').length > 0, `${kind} pollerArgs`);
    assert.ok(eng.runArgs({ tmpfs: false }).includes(eng.image), `${kind} runArgs`);
    assert.ok(eng.shell('c1').includes('c1'), `${kind} shell`);
    assert.ok(eng.pollInput().length > 0, `${kind} pollInput`);
    assert.ok(eng.metaSql.length > 0, `${kind} metaSql`);
    assert.ok(eng.probe.create && eng.probe.drop && eng.probe.hold, `${kind} probe`);
  }
});

test('PostgreSQL: arguments, markers, error lines and statistics SQL', () => {
  const pg = makeEngine(spec('postgres', '16'));
  assert.deepEqual(pg.runArgs({ tmpfs: true }).slice(0, 3), ['--tmpfs', '/var/lib/postgresql/data', '-e']);
  assert.ok(!pg.runArgs({ tmpfs: false }).includes('--tmpfs'));
  const args = pg.scriptArgs('c1', { app: 'a', stopOnError: true, wrap: true });
  assert.ok(args.includes('PGAPPNAME=a') && args.includes('ON_ERROR_STOP=1') && args.includes('-1'));
  assert.ok(!pg.scriptArgs('c1', {}).includes('-1'));
  assert.equal(pg.scriptInput('select 1', { marks: false } as ScriptInputOptions).input, 'select 1');
  const marked = pg.scriptInput('select 1', { marks: true } as ScriptInputOptions);
  assert.ok(marked.marked && marked.input.includes('@@T0') && marked.input.includes('@@T1'));
  assert.deepEqual(pg.errorLines('psql:x.sql:3: ERROR:  boom\nNOTICE: fine'), ['psql:x.sql:3: ERROR:  boom']);
  assert.equal(pg.describeError('psql:-:12: ERROR:  secret row'), 'at line 12');
  assert.equal(pg.describeError('ERROR: no position'), 'at line ?');
  assert.equal(pg.tableKey('public', 't'), 't');
  assert.equal(pg.tableKey('app', 't'), 'app.t');
  assert.equal(pg.normalizeLockTable('public.t'), 't');
  const stats = pg.statsSql('t', { schema: 'public', name: 'it"s' }, [{ name: 'a', type: 'text' }]);
  assert.match(stats, /count\(DISTINCT "a"::text\) AS d0/);
  assert.match(stats, /FROM "public"\."it""s"/);
  assert.ok(pg.restoreArgs!('c1').includes('pg_restore'));
});

test('MySQL and MariaDB: binary, poll query, error lines and statistics SQL', () => {
  const my = makeEngine(spec('mysql', '8.4'));
  const maria = makeEngine(spec('mariadb', '11'));
  assert.equal(my.label, 'MySQL');
  assert.equal(maria.label, 'MariaDB');
  assert.match(my.pollInput(), /performance_schema\.metadata_locks/);
  assert.match(maria.pollInput(), /METADATA_LOCK_INFO/);
  assert.ok(maria.runArgs({ tmpfs: true }).includes('MARIADB_ROOT_PASSWORD=msafe'));
  assert.ok(my.runArgs({ tmpfs: true }).includes('--tmpfs'));
  assert.ok(my.scriptArgs('c1', { stopOnError: false }).includes('--force'));
  assert.ok(!my.scriptArgs('c1', { stopOnError: true }).includes('--force'));
  assert.deepEqual(my.errorLines('ERROR 1064 (42000) at line 2: syntax\nWarning: x'), ['ERROR 1064 (42000) at line 2: syntax']);
  assert.equal(my.describeError('ERROR 1064 (42000) at line 2: row 5 secret'), 'ERROR 1064 (42000) at line 2');
  assert.equal(my.describeError('weird'), 'ERROR');
  assert.equal(my.tableKey('ignored', 't'), 't');
  assert.equal(my.normalizeLockTable('t'), 't');
  const stats = my.statsSql('t', { name: 'a`b' } as TableRef, [
    { name: 'g', type: 'point' },
    { name: 'n', type: 'int' },
  ]);
  assert.match(stats, /ST_AsText\(`g`\)/);
  assert.match(stats, /CAST\(`n` AS CHAR\)/);
  assert.match(stats, /FROM `a``b`/);
});

test('mysqlInput ends every statement with ;; and keeps a script that sets its own DELIMITER', () => {
  const plain = mysqlInput('create table t (id int); insert into t values (1);', { wrap: false, marks: false });
  assert.equal(plain.input, 'DELIMITER ;;\ncreate table t (id int);;\ninsert into t values (1);;\nDELIMITER ;\n');
  assert.equal(plain.marked, false);
  const wrapped = mysqlInput('select 1;', { wrap: true, marks: true });
  assert.ok(wrapped.input.startsWith('START TRANSACTION;\n') && wrapped.input.endsWith('COMMIT;\n'));
  assert.ok(wrapped.input.includes('@@T0') && wrapped.input.includes('@@T1') && wrapped.marked);
  const own = mysqlInput('DELIMITER //\nselect 1//\nDELIMITER ;', { wrap: true, marks: true });
  assert.equal(own.marked, false);
  assert.ok(own.input.startsWith('START TRANSACTION;'));
  assert.equal(mysqlInput('DELIMITER //\nselect 1//', { wrap: false, marks: false }).input, 'DELIMITER //\nselect 1//');
});
