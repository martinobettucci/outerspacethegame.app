/** @verifies docs/BACKLOG.md#O5-21 | docs/ARTIFICIAL_WORLDS.md §2 | docs/GAME_BOOK.md §4/§25 | docs/DESIGN_GUIDE.md §13 */
import { expect, test } from 'vitest';
import { HABITAT } from './orbitals.js';
import { BASE_SKY_PC } from './constants.js';
import { discSeen, type SightCircle } from './sightCover.js';

const at = (x: number, y: number, radius: number): SightCircle => ({ x, y, radius });
const here = { x: 500, y: 500 };

test('one circle must hold the whole disc, up to and including its edge', () => {
  expect(discSeen(here, 1, [])).toBe(false);
  expect(discSeen(here, 1, [at(441, 500, 60)])).toBe(true);
  expect(discSeen(here, 1, [at(440.9, 500, 60)])).toBe(false);
  // The centre alone, or half of the disc, is not enough.
  expect(discSeen(here, 1, [at(440, 500, 60)])).toBe(false);
  expect(discSeen(here, 1, [at(300, 500, 60)])).toBe(false);
});

test('several circles cover a disc together only when no gap is left', () => {
  const west = at(480, 500, 20.5), east = at(520, 500, 20.5);
  expect(discSeen(here, 1, [west])).toBe(false);
  expect(discSeen(here, 1, [east])).toBe(false);
  expect(discSeen(here, 1, [west, east])).toBe(true);
  // They still cross, but above and below the crossing the disc is open.
  expect(discSeen(here, 1, [at(480, 500, 20.01), at(520, 500, 20.01)])).toBe(false);
  // Two edges that only touch leave a gap on both sides of the contact.
  expect(discSeen(here, 1, [at(480, 500, 20), at(520, 500, 20)])).toBe(false);
});

test('a pinhole between three circles is found', () => {
  const ring = (gap: number) => [90, 210, 330].map((deg) => {
    const a = (deg * Math.PI) / 180;
    return at(500 + 10 * Math.cos(a), 500 + 10 * Math.sin(a), 10 - gap);
  });
  expect(discSeen(here, 0.1, ring(-0.2))).toBe(true);
  expect(discSeen(here, 0.1, ring(0.01))).toBe(false);
});

test('small, repeated and nested circles change nothing', () => {
  const small = at(500, 500, 0.4), whole = at(500, 500, 20);
  expect(discSeen(here, 1, [small, small])).toBe(false);
  expect(discSeen(here, 1, [small, whole, whole])).toBe(true);
  const half = at(480, 500, 20.5);
  expect(discSeen(here, 1, [half, half, half])).toBe(false);
});

test('agrees with a dense reading of the disc on random skies', () => {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let covered = 0;
  for (let n = 0; n < 4000; n++) {
    const sky = Array.from({ length: 1 + Math.floor(random() * 5) }, () =>
      at(500 + (random() - 0.5) * 5, 500 + (random() - 0.5) * 5, 0.8 + random() * 2.2));
    let open = false;
    for (let i = 0; i <= 24 && !open; i++)
      for (let j = 0; j < 72 && !open; j++) {
        const a = (j / 72) * Math.PI * 2, r = i / 24;
        const x = 500 + r * Math.cos(a), y = 500 + r * Math.sin(a);
        open = !sky.some((c) => Math.hypot(x - c.x, y - c.y) <= c.radius + 1e-9);
      }
    const seen = discSeen(here, 1, sky);
    // A sampled gap is a gap. The samples may miss one, never invent one.
    if (open) expect(seen).toBe(false);
    if (seen) covered++;
  }
  expect(covered).toBeGreaterThan(300);
});

test('unreadable positions are never seen', () => {
  expect(discSeen({ x: NaN, y: 0 }, 1, [at(0, 0, 60)])).toBe(false);
  expect(discSeen(here, 1, [at(NaN, 500, 60)])).toBe(false);
});

test('a habitat sees the whole of its longest course and the margin around it', () => {
  expect(HABITAT.maxTripPc + HABITAT.clearancePc).toBeLessThanOrEqual(BASE_SKY_PC);
});
