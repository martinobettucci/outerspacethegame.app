/** @verifies docs/BACKLOG.md#O6-43 | docs/BACKLOG.md#O6-26 | docs/DESIGN_GUIDE.md §2.2 | docs/GAME_BOOK.md §19 */
/** The choice of a founding place, without a database. */
import { SeededStream } from '@atg/shared';
import { describe, expect, it } from 'vitest';
import {
  choosePocketCenter,
  POCKET_MIN_ISOLATION_PC as KEEP,
  POCKET_NEIGHBOR_MAX_PC as REACH,
  SpawnSaturationError,
} from '../../src/gen/spawn.js';

interface Point {
  x: number;
  y: number;
}
const HOME: Point = { x: 500_000, y: 500_000 };
const RUNS = Array.from({ length: 40 }, (_, i) => `newcomer-${i}`);
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const ring = (count: number, pc = 187): Point[] =>
  Array.from({ length: count }, (_, i) => ({
    x: HOME.x + pc * Math.cos((2 * Math.PI * i) / 5),
    y: HOME.y + pc * Math.sin((2 * Math.PI * i) / 5),
  }));
const openSky = async () => false;
const choose = (key: string, worlds: Point[], hulls: Point[], insideStar: (x: number, y: number) => Promise<boolean> = openSky) =>
  choosePocketCenter(new SeededStream('pocket-test', key), worlds, hulls, insideStar);
const nearest = (place: Point, others: Point[]) => Math.min(...others.map((other) => dist(place, other)));

describe('O6.43 · founding place among hulls', () => {
  it('opens 150–240 pc from the only world when hulls crowd every place', async () => {
    for (const key of RUNS) {
      const place = await choose(key, [HOME], ring(5));
      expect(dist(place, HOME)).toBeGreaterThanOrEqual(KEEP - 1e-6);
      expect(dist(place, HOME)).toBeLessThanOrEqual(REACH + 1e-6);
      expect(nearest(place, ring(5))).toBeLessThan(KEEP);
    }
  });

  it('takes the place that an empty sky would have given', async () => {
    for (const key of RUNS) expect(await choose(key, [HOME], ring(5))).toEqual(await choose(key, [HOME], []));
  });

  it('prefers any drawn place that is 150 pc from every hull', async () => {
    let displaced = 0;
    for (const key of RUNS) {
      const place = await choose(key, [HOME], ring(4));
      expect(nearest(place, [HOME, ...ring(4)])).toBeGreaterThanOrEqual(KEEP - 1e-6);
      if (dist(place, await choose(key, [HOME], [])) > 0) displaced++;
    }
    expect(displaced).toBeGreaterThan(0);
  });

  it('never settles for a place inside a star', async () => {
    // Half of the ring burns. The rest is crowded by hulls alone.
    const burns = async (x: number) => x > HOME.x - 20;
    for (const key of RUNS) expect((await choose(key, [HOME], ring(5), burns)).x).toBeLessThanOrEqual(HOME.x - 20);
  });

  it('never settles for a place near a world, even among hulls', async () => {
    // Four worlds leave one part of the first ring, and places outside.
    const worlds = [HOME, ...ring(4)];
    const hulls = worlds.flatMap((world) => ring(5).map((p) => ({ x: p.x - HOME.x + world.x, y: p.y - HOME.y + world.y })));
    for (const key of RUNS) {
      const place = await choose(key, worlds, hulls);
      expect(nearest(place, worlds)).toBeGreaterThanOrEqual(KEEP - 1e-6);
      expect(nearest(place, worlds)).toBeLessThanOrEqual(REACH + 1e-6);
      expect(nearest(place, hulls)).toBeLessThan(KEEP);
    }
  });

  it('refuses when stars close every place, with or without hulls', async () => {
    const allBurn = async () => true;
    await expect(choose('late', [HOME], [], allBurn)).rejects.toBeInstanceOf(SpawnSaturationError);
    await expect(choose('late', [HOME], ring(5), allBurn)).rejects.toBeInstanceOf(SpawnSaturationError);
  });

  it('accepts hulls in a universe without any world', async () => {
    const place = await choose('first', [], [HOME]);
    expect(dist(place, HOME)).toBeGreaterThanOrEqual(KEEP);
  });
});
