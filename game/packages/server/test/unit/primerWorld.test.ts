/** @verifies docs/BACKLOG.md#O6-83 | docs/BACKLOG.md#O2-30 | docs/DAT.md §14.16 | docs/DESIGN_GUIDE.md §8.3 */
import { describe, it, expect } from 'vitest';
import { planetTechAvailability } from '@atg/shared';
import { primerWorld } from '../../src/db/primerWorld.js';
import { careers } from '../../src/db/proofIndustry.js';

describe('Founding world of the jump primer career', () => {
  const { email } = primerWorld();
  const { available, maxLevel } = planetTechAvailability('atg-dev-universe-0001:starter:' + email);
  it('teaches the primer', () => {
    expect(email).toBe('primer-860@atg.local');
    expect(available.has('gear_jump_primer')).toBe(true);
  });
  it.each(careers.flight.facilities)('allows %s of the flight plan at its level', (key, level = 1) => {
    expect(maxLevel.get(key) ?? 0).toBeGreaterThanOrEqual(level);
  });
});
