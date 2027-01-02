/** @verifies docs/BACKLOG.md#O6-44 | docs/DESIGN_GUIDE.md §2.2 */
/** @verifies docs/BACKLOG.md#O6-43 | docs/BACKLOG.md#O6-26 | docs/DESIGN_GUIDE.md §2.2 | docs/GAME_BOOK.md §19 */
/** The choice of a founding place, without a database. */
import { SeededStream } from '@atg/shared';
import { describe, expect, it } from 'vitest';
import {
  choosePocketCenter,
  POCKET_DRAWS,
  POCKET_EDGE_TURNS,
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
const nearest = (place: Point, others: Point[]) => others.reduce((least, other) => Math.min(least, dist(place, other)), Infinity);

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

/** A packed universe: founding worlds 150 pc apart on three hexagonal rings.
 * No place is left among them. `crowd` colonies share the central pocket, so
 * that almost every draw starts there, as it does in a very large universe. */
function packed(crowd: number): Point[] {
  const worlds: Point[] = [];
  for (let q = -3; q <= 3; q++)
    for (let r = Math.max(-3, -q - 3); r <= Math.min(3, 3 - q); r++)
      worlds.push({ x: HOME.x + KEEP * (q + r / 2), y: HOME.y + KEEP * r * (Math.sqrt(3) / 2) });
  for (let i = 0; i < crowd; i++) worlds.push({ x: HOME.x + (i % 100) / 10, y: HOME.y + Math.floor(i / 100) / 100 });
  return worlds;
}

describe('O6.44 · a free place at the edge', { timeout: 30_000 }, () => {
  const worlds = packed(200_000);
  const few = RUNS.slice(0, 12);

  it('is found when the draws only reach older worlds', async () => {
    for (const key of few) {
      const place = await choose(key, worlds, []);
      expect(nearest(place, worlds)).toBeGreaterThanOrEqual(KEEP - 1e-6);
      expect(nearest(place, worlds)).toBeLessThanOrEqual(REACH + 1e-6);
      expect(await choose(key, worlds, [])).toEqual(place);
    }
  });

  it('is found on the open side when stars cover the other', async () => {
    const burns = async (x: number, y: number) => x < HOME.x + 400 || y > HOME.y;
    for (const key of few) {
      const place = await choose(key, worlds, [], burns);
      expect(await burns(place.x, place.y)).toBe(false);
      expect(nearest(place, worlds)).toBeGreaterThanOrEqual(KEEP - 1e-6);
    }
  });

  it('is preferred to a place among hulls', async () => {
    // Hulls crowd every place on one half of the edge.
    const hulls = Array.from({ length: 60 }, (_, i) => ({ x: HOME.x - 50 - 100 * (i % 10), y: HOME.y - 700 + 280 * Math.floor(i / 10) }));
    for (const key of few) {
      const place = await choose(key, worlds, hulls);
      expect(nearest(place, [...worlds, ...hulls])).toBeGreaterThanOrEqual(KEEP - 1e-6);
    }
  });

  it('still opens among hulls when they surround the edge', async () => {
    const hulls = Array.from({ length: 1600 }, (_, i) => ({ x: HOME.x - 1000 + 50 * (i % 40), y: HOME.y - 1000 + 50 * Math.floor(i / 40) }));
    for (const key of few.slice(0, 4)) {
      const place = await choose(key, worlds, hulls);
      expect(nearest(place, worlds)).toBeGreaterThanOrEqual(KEEP - 1e-6);
      expect(nearest(place, hulls)).toBeLessThan(KEEP);
    }
  });

  it('keeps its distance from every world whatever the shape of the universe', async () => {
    const at = (x: number, y: number) => ({ x: HOME.x + x, y: HOME.y + y });
    const spread = new SeededStream('pocket-test', 'shapes');
    const shapes: Point[][] = [
      [at(0, 0)],
      [at(0, 0), at(0, 0), at(0, 0)],
      [at(0, 0), at(155, 0)],
      Array.from({ length: 40 }, (_, i) => at(0, i * 155)),
      Array.from({ length: 40 }, (_, i) => at(i * 37, i * 37)),
      Array.from({ length: 300 }, () => at(spread.uniform(-900, 900), spread.uniform(-90, 90))),
      Array.from({ length: 300 }, () => at(spread.uniform(-90, 90), spread.uniform(-900, 900))),
    ];
    for (const shape of shapes)
      for (const key of few) {
        // Stars refuse all the random draws, so that only the edge can answer.
        const stream = new SeededStream('pocket-test', key);
        let rolled = 0;
        const uniform = stream.uniform.bind(stream);
        stream.uniform = (low, high) => (rolled++, uniform(low, high));
        const place = await choosePocketCenter(stream, shape, [], async () => rolled <= 2 * POCKET_DRAWS);
        expect(rolled).toBeGreaterThan(2 * POCKET_DRAWS);
        expect(nearest(place, shape)).toBeGreaterThanOrEqual(KEEP - 1e-6);
        expect(nearest(place, shape)).toBeLessThanOrEqual(REACH + 1e-6);
      }
  });

  it('stops after a bounded search when stars close everything', async () => {
    let asked = 0;
    const allBurn = async () => ++asked > 0;
    await expect(choose('late', worlds, [], allBurn)).rejects.toBeInstanceOf(SpawnSaturationError);
    expect(asked).toBeGreaterThanOrEqual(POCKET_EDGE_TURNS);
    expect(asked).toBeLessThanOrEqual(POCKET_DRAWS + POCKET_EDGE_TURNS);
  });
});
