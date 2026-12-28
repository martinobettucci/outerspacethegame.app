/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @verifies docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/config.js';

describe('the development switch', () => {
  it('requires an explicit development profile AND the exact switch', () => {
    for (const NODE_ENV of [undefined, 'test', 'development', 'staging', 'production']) {
      for (const ATG_DEV_CLOCK of [undefined, '0', 'true', '1']) {
        const settings = loadConfig({
          NODE_ENV, ATG_DEV_CLOCK, ATG_TEST_ENDPOINTS: '1', ATG_LOCAL_REGISTRY: '1',
          SESSION_SECRET: 'test-development-switch-no-credentials-4567',
          UNIVERSE_SEED: 'unit-test-never-opened',
          LUCK_PEPPER: 'unit-test-never-opened',
        });
        expect(settings.ATG_DEV_CLOCK).toBe(NODE_ENV === 'development' && ATG_DEV_CLOCK === '1');
      }
    }
  });

  it('needs a positive integer base only when enabled', () => {
    const env = { NODE_ENV: 'development', TIME_SCALE: '1.5' };
    expect(loadConfig(env).TIME_SCALE).toBe(1.5);
    expect(() => loadConfig({ ...env, ATG_DEV_CLOCK: '1' })).toThrow(/TIME_SCALE/);
  });
});
