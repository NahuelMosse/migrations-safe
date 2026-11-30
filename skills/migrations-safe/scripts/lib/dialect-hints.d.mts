import type { Dialect } from './types.mjs';
export interface DialectHint {
    dialect: Dialect;
    tier: number;
    from: string;
}
export interface LocatedHint extends DialectHint {
    dir: string;
}
export interface HintedDialect {
    dialect: Dialect | null;
    evidence: string | null;
    ambiguous?: string[];
    conflict?: string[] | null;
    strong: boolean;
    tier: number;
    hints: LocatedHint[];
    dir: string;
}
export declare const hintedDialect: (dir: string) => HintedDialect | null;
