/** @verifies docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/DESIGN_GUIDE.md §5.1 */
/** The cap that a refusal reads: the DNA of the world, raised by what already stands. */
import type pg from 'pg';
import { describe, expect, it } from 'vitest';
import { worldLevelCap } from '../../src/services/planets.js';

/** A world of this seed, with the buildings that stand on it. */
const world = (seed: string, standing: { key: string; level: number }[]) => ({
  query: async (sql: string) => ({
    rows: sql.includes('FROM bodies') ? [{ id: 'w', seed, config: {} }] : sql.includes('FROM buildings') ? standing : [],
  }),
}) as unknown as pg.PoolClient;

describe('how far a building can go on a world', () => {
  const seeds = Array.from({ length: 40 }, (_, i) => 'cap-' + i);

  it('keeps some worlds below the level 2 workshop, and lets others reach it', async () => {
    const caps = await Promise.all(seeds.map((seed) => worldLevelCap(world(seed, []), 'w', 'workshop')));
    expect(caps.some((cap) => cap < 2)).toBe(true);
    expect(caps.some((cap) => cap >= 2)).toBe(true);
  });

  it('never says less than the level of a building that stands', async () => {
    for (const seed of seeds)
      expect(await worldLevelCap(world(seed, [{ key: 'workshop', level: 2 }]), 'w', 'workshop')).toBeGreaterThanOrEqual(2);
  });
});
