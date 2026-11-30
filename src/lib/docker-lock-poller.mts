// A second session that polls the lock tables while a migration runs.
import { spawn } from 'node:child_process';
import { firstLines } from './engines/shared.mjs';
import type { Engine } from './engines/shared.mjs';

export const POLL_PAUSE_MS = 40;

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

export const startPoller = (eng: Engine, c: string): Poller => {
  const child = spawn('docker', eng.pollerArgs(c), { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
  const samples: PollSample[] = [];
  let rows: string[][] = [];
  let buf = '';
  let errText = '';
  const state: PollerState = { stopped: false, died: false, error: null, tail: '' };
  child.stdin.on('error', () => {});
  child.stderr.setEncoding('utf8').on('data', (d: string) => {
    errText += d;
    state.error = firstLines(errText, 2) || null;
  });
  child.stdout.setEncoding('utf8').on('data', (d: string) => {
    state.tail = `${state.tail}${d}`.slice(-400);
    buf += d;
    let i: number;
    while ((i = buf.indexOf('\n')) !== -1) {
      const line = (eng.cleanLine ?? ((l: string) => l))(buf.slice(0, i).replace(/\r$/, '')).trimEnd();
      buf = buf.slice(i + 1);
      if (line === '@@END') {
        samples.push({ t: performance.now(), rows });
        rows = [];
        setTimeout(send, POLL_PAUSE_MS);
      } else if (line.includes('\t')) rows.push(line.split('\t').map((f: string) => f.trimEnd()));
    }
  });
  child.on('close', () => {
    if (!state.stopped) state.died = true;
  });
  function send() {
    if (!state.stopped && child.stdin.writable) child.stdin.write(eng.pollInput());
  }
  send();
  return {
    samples,
    state,
    stop: () => {
      state.stopped = true;
      child.stdin.end();
      setTimeout(() => child.kill(), 500).unref();
    },
  };
};

// Median gap between polls in a window, in ms.
export const pollGap = (window: PollSample[]) => {
  const gaps = window
    .slice(1)
    .map((s, i) => s.t - window[i].t)
    .sort((a, b) => a - b);
  return gaps.length ? gaps[Math.floor(gaps.length / 2)] : POLL_PAUSE_MS;
};

// Locks seen in [t0, t1]: one entry per table (its modes merged) with how long it was held, to the resolution of the polls.
interface LockEntry {
  table: string;
  modes: Set<string>;
  first: number;
  last: number;
  polls: number;
}

export const locksIn = (samples: PollSample[], t0: number, t1: number, tables: Set<string>, normalize: (table: string) => string = (t: string) => t) => {
  const window = samples.filter((s) => s.t >= t0 && s.t <= t1 + 200);
  const gap = pollGap(window);
  const seen = new Map<string, LockEntry>();
  for (const s of window) {
    for (const [mode, raw] of s.rows) {
      const table = normalize(raw);
      if (!tables.has(table)) continue;
      const e = seen.get(table) ?? { table, modes: new Set(), first: s.t, last: s.t, polls: 0 };
      e.modes.add(mode);
      e.last = s.t;
      e.polls = Math.max(e.polls, window.filter((w) => w.rows.some(([_m, t]) => normalize(t) === table)).length);
      seen.set(table, e);
    }
  }
  return [...seen.values()]
    .map((e) => ({ table: e.table, modes: [...e.modes].sort(), polls: e.polls, ms: e.last - e.first + gap }))
    .sort((a, b) => b.ms - a.ms);
};
