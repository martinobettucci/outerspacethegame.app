/** @spec docs/BACKLOG.md#O6-54 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/PROD_MIGRATIONS.md */
/** @verifies docs/BACKLOG.md#O6-54 | docs/DESIGN_GUIDE.md §1 */
/**
 * The production clock: a game day lasts six real hours. A deployed
 * environment runs at that speed and refuses to start at another one.
 */
import { describe, expect, it } from 'vitest';
import { GAME_DAY_SECONDS, PRODUCTION_TIME_SCALE } from '@atg/shared';
import { loadConfig } from '../../src/config.js';

// A deployed configuration needs secrets of its own (deployedSecrets.test.ts):
// they are given here so that only the clock can refuse.
const env = (more: Record<string, string>): NodeJS.ProcessEnv => ({
  DATABASE_URL: 'postgres://atg:atg@127.0.0.1:1/never_opened',
  SESSION_SECRET: 'unit-only-session-value-9f27c1d4a8b3e650',
  UNIVERSE_SEED: 'unit-only-universe-value-51be',
  LUCK_PEPPER: 'unit-only-pepper-value-7a04d9',
  ...more,
});

describe('the clock of production', () => {
  it('is six real hours for a game day', () => {
    expect(PRODUCTION_TIME_SCALE).toBe(4);
    expect(GAME_DAY_SECONDS / PRODUCTION_TIME_SCALE).toBe(6 * 3600);
  });

  for (const NODE_ENV of ['staging', 'production']) {
    it(`${NODE_ENV} takes 4 when the variable is absent or says 4`, () => {
      expect(loadConfig(env({ NODE_ENV })).TIME_SCALE).toBe(4);
      expect(loadConfig(env({ NODE_ENV, TIME_SCALE: '4' })).TIME_SCALE).toBe(4);
    });

    it(`${NODE_ENV} refuses every other speed and says what to set`, () => {
      for (const TIME_SCALE of ['1', '3.999', '8', '3600']) {
        expect(() => loadConfig(env({ NODE_ENV, TIME_SCALE })))
          .toThrow(`TIME_SCALE — ${NODE_ENV} exige 4`);
      }
      for (const TIME_SCALE of ['', '0', '-4', 'quatre']) {
        expect(() => loadConfig(env({ NODE_ENV, TIME_SCALE }))).toThrow('TIME_SCALE');
      }
    });
  }

  it('leaves development and tests their own speed, 1 by default', () => {
    for (const more of <Record<string, string>[]>[{}, { NODE_ENV: 'development' }, { NODE_ENV: 'test' }]) {
      expect(loadConfig(env(more)).TIME_SCALE).toBe(1);
      expect(loadConfig(env({ ...more, TIME_SCALE: '3600' })).TIME_SCALE).toBe(3600);
    }
  });
});
