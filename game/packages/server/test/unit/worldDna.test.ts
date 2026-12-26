/** @verifies docs/BACKLOG.md#O2-42 | docs/DAT.md §14.85 */
import { describe, it, expect } from 'vitest';
import { drawnTechDna } from '../../src/services/worldDna.js';
import { planetTechAvailability } from '@atg/shared';

describe('worldDna', () => {
  it('an ordinary world gives the same set as planetTechAvailability(seed)', () => {
    const seed = 'test-seed-ordinary';
    const drawn = drawnTechDna({ seed });
    const standard = planetTechAvailability(seed);
    expect([...drawn.available]).toEqual([...standard.available]);
    expect(Object.fromEntries(drawn.maxLevel)).toEqual(Object.fromEntries(standard.maxLevel));
  });

  it('for fifty seeds a rich world gives exactly planetTechAvailability(seed, richness)', () => {
    for (let i = 0; i < 50; i++) {
      const seed = `seed-${i}`;
      const rhoEff = 0.5;
      const body = { seed, config: { bonus: { rhoEff } } };
      const drawn = drawnTechDna(body);
      const expected = planetTechAvailability(seed, rhoEff);
      expect([...drawn.available]).toEqual([...expected.available]);
      expect(Object.fromEntries(drawn.maxLevel)).toEqual(Object.fromEntries(expected.maxLevel));
    }
  });

  it('at least one of the fifty gains a technology with richness', () => {
    let gainedCount = 0;
    for (let i = 0; i < 50; i++) {
      const seed = `seed-variant-${i}`;
      const ordinary = planetTechAvailability(seed);
      const rich = drawnTechDna({ seed, config: { bonus: { rhoEff: 1.0 } } });
      if (rich.available.size > ordinary.available.size) {
        gainedCount++;
      }
    }
    expect(gainedCount).toBeGreaterThan(0);
  });
});
