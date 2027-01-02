/** @spec docs/BACKLOG.md §P1 “Monorepo/app scaffolding” | docs/DAT.md §6 | docs/PROD_MIGRATIONS.md */
/** @verifies docs/BACKLOG.md §P1 “Monorepo/app scaffolding” | docs/DAT.md §6 */
/**
 * The three secrets of a universe. Development and tests have defaults; staging
 * and production start only with values of their own.
 */
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/config.js';

const NAMES = ['SESSION_SECRET', 'UNIVERSE_SEED', 'LUCK_PEPPER'] as const;
type Name = (typeof NAMES)[number];

const base = (more: Record<string, string>): NodeJS.ProcessEnv => ({
  DATABASE_URL: 'postgres://atg:atg@127.0.0.1:1/never_opened',
  ...more,
});
const own: Record<Name, string> = {
  SESSION_SECRET: 'unit-only-session-value-9f27c1d4a8b3e650',
  UNIVERSE_SEED: 'unit-only-universe-value-51be',
  LUCK_PEPPER: 'unit-only-pepper-value-7a04d9',
};
// What development takes on its own: the test states no value of its own here.
const development = loadConfig(base({}));

/** The message a deployment gets, or a failure when it starts. */
function refusal(env: Record<string, string>): string {
  try {
    loadConfig(base(env));
  } catch (error) {
    return (error as Error).message;
  }
  throw new Error('the configuration was accepted');
}

/** Exactly these names are reported, and no value of any secret. */
function reports(message: string, faulty: readonly Name[], given: Record<string, string>) {
  for (const name of NAMES) {
    if (faulty.includes(name)) expect(message).toContain(name);
    else expect(message).not.toContain(name);
  }
  for (const value of [...NAMES.map((n) => development[n]), ...Object.values(given)]) {
    if (value.trim()) expect(message).not.toContain(value.trim());
  }
}

describe.each(['staging', 'production'])('the secrets of %s', (NODE_ENV) => {
  it('are all named in one message when none is set', () => {
    const message = refusal({ NODE_ENV });
    reports(message, NAMES, {});
    expect(message).toContain(NODE_ENV);
    expect(message).toContain('SESSION_SECRET (32 caractères au moins)');
    expect(message).toContain('UNIVERSE_SEED (une graine propre à cet univers, fixée une fois)');
    expect(message).toContain('LUCK_PEPPER (16 caractères au moins)');
  });

  for (const name of NAMES) {
    it(`refuses ${name} missing, empty, blank or left at its development value`, () => {
      const rest = Object.fromEntries(Object.entries(own).filter(([key]) => key !== name));
      reports(refusal({ NODE_ENV, ...rest }), [name], rest);
      for (const value of ['', '   ', development[name], ` ${development[name]} `]) {
        const env = { ...own, [name]: value };
        reports(refusal({ NODE_ENV, ...env }), [name], env);
      }
    });
  }

  it('names a secret that is too short together with the others at fault', () => {
    const env = { ...own, SESSION_SECRET: 'short-session', LUCK_PEPPER: development.LUCK_PEPPER };
    reports(refusal({ NODE_ENV, ...env }), ['SESSION_SECRET', 'LUCK_PEPPER'], env);
  });

  it('starts with values of its own and keeps them', () => {
    const config = loadConfig(base({ NODE_ENV, ...own }));
    for (const name of NAMES) expect(config[name]).toBe(own[name]);
  });
});

describe('development and tests', () => {
  it('keep their defaults', () => {
    for (const more of <Record<string, string>[]>[{}, { NODE_ENV: 'development' }, { NODE_ENV: 'test' }]) {
      const config = loadConfig(base(more));
      for (const name of NAMES) expect(config[name]).toBe(development[name]);
      expect(config.SESSION_SECRET.length).toBeGreaterThanOrEqual(32);
    }
  });
});

describe('every server program reads this rule before it does anything', () => {
  const server = fileURLToPath(new URL('../..', import.meta.url));
  // Empty rather than absent: a local game/.env cannot fill a variable that is set.
  const env: NodeJS.ProcessEnv = {
    PATH: process.env.PATH,
    ...(process.env.TMPDIR && { TMPDIR: process.env.TMPDIR }),
    NODE_ENV: 'production',
    TIME_SCALE: '4',
    DATABASE_URL: 'postgres://atg:atg@127.0.0.1:1/never_opened',
    SESSION_SECRET: '',
    UNIVERSE_SEED: '',
    LUCK_PEPPER: '',
  };

  it.each(['src/api/index.ts', 'src/worker/index.ts', 'src/db/migrate.ts', 'src/db/seed.ts'])(
    '%s stops with the three names',
    async (program) => {
      const result = await new Promise<{ code: number | string; output: string }>((resolve) => {
        execFile(
          process.execPath,
          ['--import', 'tsx', program],
          { cwd: server, env, timeout: 30_000 },
          (error, stdout, stderr) => resolve({
            code: error ? (error.code ?? error.signal ?? 'killed') : 0,
            output: stdout + stderr,
          }),
        );
      });
      expect(result.code).not.toBe(0);
      expect(result.output).toContain('SESSION_SECRET, UNIVERSE_SEED, LUCK_PEPPER');
      expect(result.output).not.toContain('ECONNREFUSED');
    },
    40_000,
  );
});
