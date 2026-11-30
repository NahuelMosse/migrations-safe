import type { Engine } from './engines/shared.mjs';
export declare const POLL_PAUSE_MS = 40;
export interface PollSample {
    t: number;
    rows: string[][];
}
export interface PollerState {
    stopped: boolean;
    died: boolean;
    error: string | null;
    tail: string;
}
export interface Poller {
    samples: PollSample[];
    state: PollerState;
    stop: () => void;
}
export declare const startPoller: (eng: Engine, c: string) => Poller;
export declare const pollGap: (window: PollSample[]) => number;
export declare const locksIn: (samples: PollSample[], t0: number, t1: number, tables: Set<string>, normalize?: (table: string) => string) => {
    table: string;
    modes: string[];
    polls: number;
    ms: number;
}[];
