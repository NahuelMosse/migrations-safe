import { ident } from './parse.mjs';
export const NON_DDL = /^(?:begin|start transaction|commit|rollback|alter\s+session\b|call\b|reorg\b|runstats\b|connect\b|terminate\b|end\b|if\b|else\b|use\b|print\b|declare\b|:\w|@|prompt\b|whenever\b|spool\b|exit\b|quit\b|rem\b|define\b|set\b|pragma\b|select\b)/i;
export const TABLE_ALL = String.raw `(?:only )?(${ident})`;
export const TX_START = /^(?:begin|start transaction)\b/i;
export const isExisting = (ctx, table) => table !== null && !ctx.state.created.has(table);
export const rebuilt = (ctx, table) => table !== undefined && ctx.copiedFrom.has(table) && ctx.renamedTo.get(ctx.copiedFrom.get(table)) === table;
// `add` bound to statement `k`, the shape the dialect rule modules take.
export const addFor = (ctx, k) => (rule, message, extra) => ctx.add(k, rule, message, extra);
