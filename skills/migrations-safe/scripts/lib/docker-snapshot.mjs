// Reads what a container database holds (tables, columns, row counts and column fingerprints) through its client.
import { RehearsalUsageError } from './rehearse.mjs';
import { docker, firstLines } from './engines/shared.mjs';
const rows = (text) => text.split(/\r?\n/).filter(Boolean);
// Runs a client command, returning stdout; a failure is a rehearsal that could not run.
export const run = async (args, input, what) => {
    const r = await docker(args, { input });
    if (r.code !== 0)
        throw new RehearsalUsageError(`${what} failed in the container: ${firstLines(r.err || r.out, 3)}`);
    return r.out;
};
export const snapshotOf = async (eng, c) => {
    const meta = await run(eng.queryArgs(c), eng.metaSql, 'reading the schema');
    const tables = new Map();
    // a client can print more than the rows (notices, warnings): only a line with all four fields is a column
    for (const [schema, table, name, type] of rows(meta)
        .map((l) => l.split('\t').map((f) => f.trimEnd()))
        .filter((f) => f.length === 4)) {
        const key = eng.tableKey(schema, table);
        if (!tables.has(key))
            tables.set(key, { schema, name: table, cols: [] });
        tables.get(key).cols.push({ name, type });
    }
    const stats = new Map();
    if (tables.size) {
        const out = await run(eng.queryArgs(c), (eng.q ?? ((s) => s))([...tables].map(([key, t]) => eng.statsSql(key, t, t.cols)).join('\n')), 'counting rows');
        for (const line of rows(out)) {
            try {
                const o = JSON.parse(line);
                stats.set(o.t, o);
            }
            catch {
                /* not a result row */
            }
        }
    }
    const snap = new Map();
    for (const [key, t] of tables) {
        const s = stats.get(key) ?? { n: 0 };
        snap.set(key, {
            rows: Number(s.n),
            columns: new Map(t.cols.map((col, i) => [
                eng.fold ? eng.fold(col.name) : col.name,
                {
                    type: col.type,
                    notnull: false,
                    nonNull: Number(s[`c${i}`] ?? 0),
                    fingerprint: [s[`d${i}`], s[`l${i}`], s[`lo${i}`], s[`hi${i}`]].join('|'),
                },
            ])),
        });
    }
    return snap;
};
