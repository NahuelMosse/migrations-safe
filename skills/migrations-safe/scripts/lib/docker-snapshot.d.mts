import type { Snapshot } from './rehearse.mjs';
import type { Engine } from './engines/shared.mjs';
export declare const run: (args: string[], input: string, what: string) => Promise<string>;
export declare const snapshotOf: (eng: Engine, c: string) => Promise<Snapshot>;
