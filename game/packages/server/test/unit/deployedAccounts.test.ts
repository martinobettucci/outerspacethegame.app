/** @spec docs/BACKLOG.md §P1 “Seed contract” | docs/DAT.md §6 | docs/PROD_MIGRATIONS.md */
/** @verifies docs/BACKLOG.md §P1 “Seed contract” | docs/DAT.md §6 */
/**
 * The programs that create accounts with a password written in the repository
 * stop on staging and production before they open a database.
 */
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const server = fileURLToPath(new URL('../..', import.meta.url));

/** The seed, and the preparation of a demonstration with arguments it accepts. */
const PROGRAMS = [
  { program: 'src/db/seed.ts', args: [] },
  { program: 'src/db/prepareCareer.ts', args: ['commerce'] },
] as const;

/**
 * Secrets of their own and a clock that a deployment accepts: only the account
 * rule can refuse. Nothing listens on port 1, so a program that opens the
 * database says ECONNREFUSED. No variable is empty or absent: a local game/.env
 * fills nothing here.
 */
function run(NODE_ENV: string, program: string, args: readonly string[]) {
  const env: NodeJS.ProcessEnv = {
    PATH: process.env.PATH,
    ...(process.env.TMPDIR && { TMPDIR: process.env.TMPDIR }),
    NODE_ENV,
    TIME_SCALE: '4',
    ATG_TEST_ENDPOINTS: '0',
    DATABASE_URL: 'postgres://atg:atg@127.0.0.1:1/atg_dev_proof_never_opened',
    SESSION_SECRET: 'unit-only-session-value-9f27c1d4a8b3e650',
    UNIVERSE_SEED: 'unit-only-universe-value-51be',
    LUCK_PEPPER: 'unit-only-pepper-value-7a04d9',
  };
  return new Promise<{ code: number | string; output: string }>((resolve) => {
    execFile(
      process.execPath,
      ['--import', 'tsx', program, ...args],
      { cwd: server, env, timeout: 30_000 },
      (error, stdout, stderr) => resolve({
        code: error ? (error.code ?? error.signal ?? 'killed') : 0,
        output: stdout + stderr,
      }),
    );
  });
}

describe.each(PROGRAMS)('$program creates accounts with known passwords', ({ program, args }) => {
  it.each(['staging', 'production'])('refuses %s before it opens the database', async (NODE_ENV) => {
    const result = await run(NODE_ENV, program, args);
    expect(result.code).not.toBe(0);
    expect(result.output).toContain(`NODE_ENV=${NODE_ENV}`);
    expect(result.output).toContain('mot de passe est écrit dans le dépôt');
    expect(result.output).not.toContain('ECONNREFUSED');
  }, 40_000);

  it('goes on to the database in development', async () => {
    const result = await run('development', program, args);
    expect(result.code).not.toBe(0);
    expect(result.output).toContain('ECONNREFUSED');
  }, 40_000);
});
