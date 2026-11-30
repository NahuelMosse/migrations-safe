import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import type { TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';
import type { Finding, LintContext } from '../skills/migrations-safe/scripts/lib/rules.mjs';
import { lintSql } from '../skills/migrations-safe/scripts/lib/rules.mjs';
import type { RunnerId } from '../skills/migrations-safe/scripts/lib/runners.mjs';
import { profileOf } from '../skills/migrations-safe/scripts/lib/runners.mjs';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const SKILL = join(ROOT, 'skills', 'migrations-safe');
export const LINT = join(SKILL, 'scripts', 'migration-lint.mjs');
export const REHEARSE = join(SKILL, 'scripts', 'rehearse-sqlite.mjs');
export const REHEARSE_ANY = join(SKILL, 'scripts', 'rehearse.mjs');
export const FIXTURES = join(ROOT, 'test', 'fixtures');

export type LintOptions = LintContext & { runner?: RunnerId };

// Rule ids found in `sql`, sorted; ctx as for lintSql, with `runner` as a shortcut for a profile.
export const ids = (sql: string, ctx: LintOptions = {}): string[] =>
  lintSql(sql, { ...ctx, profile: ctx.runner ? profileOf(ctx.runner) : ctx.profile })
    .findings.map((f) => f.rule)
    .sort();
export const findings = (sql: string, ctx: LintOptions = {}): Finding[] =>
  lintSql(sql, { ...ctx, profile: ctx.runner ? profileOf(ctx.runner) : ctx.profile }).findings;

export interface RunOptions {
  input?: string;
  cwd?: string;
}
export interface RunResult {
  code: number | null;
  out: string;
  err: string;
}

export const node = (script: string, args: string[], { input, cwd }: RunOptions = {}): RunResult => {
  const r = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8', input, cwd, windowsHide: true });
  return { code: r.status, out: r.stdout, err: r.stderr };
};
export const lintCli = (args: string[], opts?: RunOptions) => node(LINT, args, opts);
export const rehearseCli = (args: string[], opts?: RunOptions) => node(REHEARSE, args, opts);

// A scratch directory under the OS temp dir that removes itself when the test ends.
export const scratch = (t: TestContext): string => {
  const dir = mkdtempSync(join(tmpdir(), 'msafe-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }));
  return dir;
};

export const put = (root: string, rel: string, content: string | Buffer = ''): string => {
  const file = join(root, rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
  return file;
};

const GIT_ENV = {
  GIT_AUTHOR_NAME: 't',
  GIT_AUTHOR_EMAIL: 't@example.com',
  GIT_COMMITTER_NAME: 't',
  GIT_COMMITTER_EMAIL: 't@example.com',
  GIT_CONFIG_NOSYSTEM: '1',
};
export const git = (cwd: string, ...args: string[]): string => {
  const r = spawnSync('git', ['-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...args], {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, ...GIT_ENV },
  });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${r.stderr}`);
  return r.stdout.trim();
};

// A repository on `main` with the given files committed.
export const makeRepo = (t: TestContext, files: Record<string, string>): string => {
  const dir = scratch(t);
  git(dir, 'init', '-q', '-b', 'main');
  for (const [rel, content] of Object.entries(files)) put(dir, rel, content);
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'main');
  return dir;
};
export const commitAll = (dir: string, message = 'change'): void => {
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', message);
};
