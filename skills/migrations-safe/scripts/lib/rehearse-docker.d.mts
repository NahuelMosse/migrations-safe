import type { Print, RehearseOptions } from './rehearse.mjs';
import { locksIn } from './docker-lock-poller.mjs';
import type { PollSample } from './docker-lock-poller.mjs';
import { makeEngine, mysqlInput } from './engines/index.mjs';
import type { EngineSpec } from './engines/shared.mjs';
export { makeEngine, mysqlInput };
export { locksIn };
export type { PollSample };
export declare const ENGINE_KINDS: string[];
export declare const DEFAULT_LOCK_BUDGET_MS = 2000;
export declare const SIGNAL_EXIT: {
    SIGHUP: number;
    SIGINT: number;
    SIGTERM: number;
};
export declare const parseEngine: (spec: string) => EngineSpec;
export declare const parseDuration: (text: string) => number;
export declare const seedBytes: (file: string) => number;
export interface BootIdIo {
    readText?: (path: string) => string;
    run?: (cmd: string, args: string[]) => unknown;
}
export declare const bootIdOf: (platform: string, { readText, run, }?: BootIdIo) => string;
export declare const ownerOf: (host: string, platform: string, distro: string | undefined, boot?: string) => string;
export declare const OWNER: string;
export declare const rehearseDocker: (opts: RehearseOptions, print: Print) => Promise<number>;
