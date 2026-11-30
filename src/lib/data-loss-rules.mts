// Statements that delete data or take a table away from the running code.
import { ERROR, WARN } from './levels.mjs';
import { flat, name, splitTopLevel } from './parse.mjs';
import { insertTargets } from './schema.mjs';
import { TABLE_ALL, rebuilt } from './lint-context.mjs';
import type { RuleContext, StatementRule } from './lint-context.mjs';

const unbounded = (bare: string, { nullChecks }: { nullChecks: boolean }) => {
  const where = bare.match(/\bwhere\b(.*)$/i)?.[1]?.trim();
  if (where === undefined) return true;
  if (/^\(?\s*(?:true|1\s*=\s*1)\s*\)?$/i.test(where)) return true;
  return nullChecks && /^\(?\s*[\w".]+\s+is\s+(?:not\s+)?null\s*\)?$/i.test(where);
};

// Prisma writes what its generated SQL loses in a comment at the top of the file.
export const prismaWarnings = (ctx: RuleContext) => {
  for (const c of ctx.comments) {
    if (!/\bWarnings:/.test(c.text)) continue;
    const bullets = c.text
      .replace(/\*\/\s*$/, '')
      .split(/\n\s*-\s+/)
      .slice(1)
      .map((b) => flat(b).trim());
    bullets.forEach((b) =>
      ctx.add(c.statement, 'prisma-data-loss-warning', `Prisma warns: ${b}`, {
        line: c.line,
        level: /about to drop|will be lost|cannot be cast|data in|dropped/i.test(b) ? ERROR : WARN,
      }),
    );
  }
};

export const dropTable: StatementRule = {
  id: 'drop-table',
  test({ k, text }, ctx) {
    const drop = text.match(/^drop table (?:if exists )?(.*)$/i);
    if (!drop) return;
    const { state } = ctx;
    for (const raw of splitTopLevel(drop[1].replace(/\s+(cascade|restrict)\s*$/i, ''))) {
      const table = name(raw);
      if (!rebuilt(ctx, table)) {
        if (!state.created.has(table))
          ctx.add(
            k,
            'drop-table',
            `drops table ${table} and its data: only in a contract step, after the code stopped using it, with a verified backup and a recorded approval`,
          );
        continue;
      }
      const oldCols = state.tables.get(table);
      const fresh = state.tables.get(ctx.copiedFrom.get(table)!);
      if (!oldCols || !fresh) continue;
      const gone = [...oldCols].filter((c) => !fresh.has(c));
      const inserted = ctx.texts.map(insertTargets).find((x) => x?.table === ctx.copiedFrom.get(table));
      const uncopied = inserted ? [...oldCols].filter((c) => fresh.has(c) && !inserted.columns.has(c)) : [];
      if (gone.length || uncopied.length)
        ctx.add(
          k,
          'rebuild-drops-column',
          `the rebuild of ${table} loses the data of column(s) ${[...gone, ...uncopied].join(', ')}: ${gone.length ? 'the new table does not have them' : 'the INSERT … SELECT does not copy them'}`,
        );
    }
  },
};

export const dropSchemaCascade: StatementRule = {
  id: 'drop-schema-cascade',
  test({ k, text }, ctx) {
    if (/^drop schema\b/i.test(text) && /\bcascade\b/i.test(text))
      ctx.add(k, 'drop-schema-cascade', 'DROP SCHEMA … CASCADE drops every table and object in the schema: needs a verified backup and a recorded approval');
  },
};

export const dropMaterializedView: StatementRule = {
  id: 'drop-materialized-view',
  test({ k, text }, ctx) {
    if (/^drop materialized view\b/i.test(text))
      ctx.add(
        k,
        'drop-materialized-view',
        'drops a materialized view and the data it stores: the code that reads it breaks — contract step, with a recorded approval',
      );
  },
};

export const truncate: StatementRule = {
  id: 'truncate',
  test({ k, text }, ctx) {
    if (/^truncate\b/i.test(text)) ctx.add(k, 'truncate', 'deletes every row: needs a verified backup and a recorded approval');
  },
};

export const deleteAll: StatementRule = {
  id: 'delete-all',
  test({ k, text, bare }, ctx) {
    if (/^delete from\b/i.test(text) && unbounded(bare, { nullChecks: false }))
      ctx.add(k, 'delete-all', 'DELETE with no WHERE (or a WHERE that is always true) removes every row');
  },
};

export const updateAll: StatementRule = {
  id: 'update-all',
  test({ k, text, bare }, ctx) {
    const upd = text.match(new RegExp(String.raw`^update ${TABLE_ALL}`, 'i'));
    if (upd && !ctx.state.created.has(name(upd[1])) && unbounded(bare, { nullChecks: true }))
      ctx.add(
        k,
        'update-all',
        'UPDATE with no WHERE (or one that selects every row to fill) rewrites the whole table in one transaction: backfill in batches by key range, outside the DDL migration, idempotent',
      );
  },
};

export const renameTable: StatementRule = {
  id: 'rename-table',
  test({ k, text }, ctx) {
    const rename = text.match(/^rename table (\S+)/i);
    if (rename && !ctx.state.created.has(name(rename[1])))
      ctx.add(k, 'rename-table', `renames table ${name(rename[1])} in one step: create the new one (or a view with the old name) and move readers first`);
  },
};
