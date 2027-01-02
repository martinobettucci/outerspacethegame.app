/** @verifies docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/DESIGN_SYSTEM_APP.md §14.28 | docs/ANIMATION.md §2/§3 | docs/MANUAL_PLAN.md §10.6 | docs/OVERHAUL.md §O6.15 */
// placeBadges.test.ts
import { describe, expect, it } from 'vitest';
import {
  BADGE_GAP,
  BADGE_HEIGHT,
  leaderSegment,
  placeBadges,
  type Badge,
  type CelestialBody,
  type Circle,
} from './placeBadges';

const TOLERANCE = 1e-6;

const body = (
  id: string,
  x: number,
  y: number,
  r: number,
  labelWidth = 100,
  priority = 0,
): CelestialBody => ({ id, x, y, r, labelWidth, priority });

function random(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function distance(c: Circle, x: number, y: number, w: number): number {
  return Math.hypot(Math.max(x - c.x, 0, c.x - x - w), Math.max(y - c.y, 0, c.y - y - BADGE_HEIGHT));
}

function boxesOverlap(ax: number, ay: number, aw: number, bx: number, by: number, bw: number): boolean {
  return (
    ax + aw > bx + TOLERANCE &&
    bx + bw > ax + TOLERANCE &&
    ay + BADGE_HEIGHT > by + TOLERANCE &&
    by + BADGE_HEIGHT > ay + TOLERANCE
  );
}

function violations(
  w: number,
  h: number,
  bodies: readonly CelestialBody[],
  avoid: readonly Circle[],
  badges: readonly Badge[],
): string[] {
  const problems: string[] = [];
  const byId = new Map(bodies.map((b) => [b.id, b]));
  const seen = new Set<string>();
  const placed: { badge: Badge; width: number }[] = [];
  for (const badge of badges) {
    const owner = byId.get(badge.id);
    if (!owner || seen.has(badge.id)) {
      problems.push(`${badge.id}: unknown or repeated`);
      continue;
    }
    seen.add(badge.id);
    const { x, y } = badge;
    const width = owner.labelWidth;
    if (x < 0 || y < 0 || x + width > w + TOLERANCE || y + BADGE_HEIGHT > h + TOLERANCE) {
      problems.push(`${badge.id}: outside viewport`);
    }
    for (const other of bodies) {
      if (other === owner && owner.r >= BADGE_HEIGHT) continue;
      if (distance(other, x, y, width) < other.r - TOLERANCE) {
        problems.push(`${badge.id}: covers body ${other.id}`);
      }
    }
    for (const c of avoid) {
      if (distance(c, x, y, width) < c.r - TOLERANCE) {
        problems.push(`${badge.id}: covers an avoid circle`);
      }
    }
    for (const p of placed) {
      if (boxesOverlap(x, y, width, p.badge.x, p.badge.y, p.width)) {
        problems.push(`${badge.id}: covers badge ${p.badge.id}`);
      }
    }
    const gap = distance(owner, x, y, width) - owner.r;
    if (badge.leader !== gap > BADGE_GAP + 1e-4) {
      problems.push(`${badge.id}: wrong leader flag`);
    }
    placed.push({ badge, width });
  }
  return problems;
}

function randomScene(
  seed: number,
  count: number,
  w: number,
  h: number,
  maxRadius: number,
  protectedShare: number,
): CelestialBody[] {
  const next = random(seed);
  return Array.from({ length: count }, (_, i) =>
    body(
      `b${i}`,
      next() * w,
      next() * h,
      2 + next() * (maxRadius - 2),
      40 + next() * 80,
      i === 0 ? 2 : next() < protectedShare ? 1 : 0,
    ),
  );
}

describe('slot order', () => {
  const planet = body('p', 640, 360, 20);
  const belowBlock: Circle = { x: 640, y: 402, r: 5 };
  const aboveBlock: Circle = { x: 640, y: 318, r: 5 };
  const rightBlock: Circle = { x: 700, y: 360, r: 5 };

  it.each([
    ['below', [], 590, 390],
    ['above', [belowBlock], 590, 306],
    ['right', [belowBlock, aboveBlock], 670, 348],
    ['left', [belowBlock, aboveBlock, rightBlock], 510, 348],
  ] as [string, Circle[], number, number][])(
    'uses %s when earlier slots are blocked',
    (_name, avoid, x, y) => {
      expect(placeBadges(1280, 720, [planet], avoid)).toEqual([{ id: 'p', x, y, leader: false }]);
    },
  );

  it('uses a leader for protected bodies and drops optional ones', () => {
    const avoid = [{ x: 640, y: 360, r: 80 }];
    const owned = [body('p', 640, 360, 5, 100, 1)];
    const badges = placeBadges(1280, 720, owned, avoid);
    expect(badges).toHaveLength(1);
    expect(badges[0]?.leader).toBe(true);
    expect(violations(1280, 720, owned, avoid, badges)).toEqual([]);
    expect(placeBadges(1280, 720, [body('p', 640, 360, 5)], avoid)).toEqual([]);
  });
});

describe('tight spaces', () => {
  it('gives the selected body the preferred slot', () => {
    const bodies = [body('a', 640, 360, 6, 100, 1), body('b', 644, 360, 6, 100, 2)];
    const badges = placeBadges(1280, 720, bodies, []);
    expect(badges).toHaveLength(2);
    expect(badges.find((b) => b.id === 'b')).toEqual({
      id: 'b',
      x: 594,
      y: 376,
      leader: false,
    });
    expect(violations(1280, 720, bodies, [], badges)).toEqual([]);
  });

  it('retains every protected badge in a dense cluster', () => {
    const owned = Array.from({ length: 16 }, (_, i) =>
      body(
        `o${i}`,
        640 + 9 * Math.sqrt(i) * Math.cos(i * 2.4),
        360 + 9 * Math.sqrt(i) * Math.sin(i * 2.4),
        5,
        110,
        i === 7 ? 2 : 1,
      ),
    );
    const optional = Array.from({ length: 30 }, (_, i) =>
      body(`z${i}`, 600 + (i % 6) * 16, 320 + Math.floor(i / 6) * 16, 3),
    );
    const bodies = [...optional, ...owned];
    const badges = placeBadges(1280, 720, bodies, []);
    const ids = new Set(badges.map((b) => b.id));
    expect(owned.filter((b) => !ids.has(b.id))).toEqual([]);
    expect(violations(1280, 720, bodies, [], badges)).toEqual([]);
  });

  it('retains protected badges at every edge and corner', () => {
    const bodies = [0, 640, 1280].flatMap((x) =>
      [0, 360, 720].map((y) => body(`${x}:${y}`, x, y, 6, 120, 1)),
    );
    const badges = placeBadges(1280, 720, bodies, []);
    expect(badges).toHaveLength(bodies.length);
    expect(violations(1280, 720, bodies, [], badges)).toEqual([]);
  });

  it('finds a gap only two pixel rows tall', () => {
    expect(placeBadges(120, 60, [body('p', 60, 30, 5, 100, 1)], [])).toEqual([
      { id: 'p', x: 10, y: 35, leader: false },
    ]);
  });

  it('reorders equal priorities when greedy placement wastes space', () => {
    const bodies = [body('a', 100, 42, 4, 100, 1), body('b', 150, 42, 4, 100, 1)];
    const badges = placeBadges(200, 40, bodies, []);
    expect(badges.map((b) => b.id)).toEqual(['a', 'b']);
    expect(violations(200, 40, bodies, [], badges)).toEqual([]);
  });

  it('labels a body that fills the viewport on its own disc', () => {
    expect(placeBadges(1280, 720, [body('sun', 640, 360, 3000, 100, 2)], [])).toEqual([
      { id: 'sun', x: 590, y: 348, leader: false },
    ]);
  });
});

describe('boundary input', () => {
  it('returns nothing when no badge can exist', () => {
    const p = body('p', 50, 15, 3, 60, 2);
    expect(placeBadges(1280, 720, [], [])).toEqual([]);
    expect(placeBadges(100, 23, [p], [])).toEqual([]);
    expect(placeBadges(100, 30, [p], [{ x: 50, y: 15, r: 500 }])).toEqual([]);
    expect(placeBadges(50, 200, [p], [])).toEqual([]);
    expect(placeBadges(1280, 720, [body('off', -50, 90, 5)], [])).toEqual([]);
    expect(placeBadges(1280, 720, [body('nan', NaN, 90, 5)], [])).toEqual([]);
  });

  it('computes the leader from rim to badge', () => {
    expect(leaderSegment(body('p', 0, 0, 5, 50), { x: 100, y: -12 })).toEqual({
      x1: 5,
      y1: 0,
      x2: 100,
      y2: 0,
    });
  });
});

describe('properties', () => {
  it('never overlaps in random scenes', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const bodies = randomScene(seed, 80, 640, 360, 14, 0.2);
      const avoid = [{ x: 320, y: 180, r: 40 }];
      const badges = placeBadges(640, 360, bodies, avoid);
      expect(violations(640, 360, bodies, avoid, badges)).toEqual([]);
    }
  });

  it('drops a protected badge only when no whole-pixel spot is left', () => {
    const w = 200;
    const h = 120;
    for (let seed = 1; seed <= 15; seed++) {
      const bodies = randomScene(seed, 20, w, h, 7, 1);
      const badges = placeBadges(w, h, bodies, []);
      const widths = new Map(bodies.map((b) => [b.id, b.labelWidth]));
      const ids = new Set(badges.map((b) => b.id));
      const fits = (x: number, y: number, width: number): boolean =>
        bodies.every((b) => distance(b, x, y, width) >= b.r) &&
        badges.every((b) => !boxesOverlap(x, y, width, b.x, b.y, widths.get(b.id) ?? 0));
      for (const dropped of bodies.filter((b) => !ids.has(b.id))) {
        let spots = 0;
        for (let y = 0; y + BADGE_HEIGHT <= h; y++) {
          for (let x = 0; x + dropped.labelWidth <= w; x++) {
            if (fits(x, y, dropped.labelWidth)) spots++;
          }
        }
        expect(spots).toBe(0);
      }
    }
  });

  it('is deterministic, order-independent and leaves input untouched', () => {
    const bodies = Object.freeze(randomScene(99, 120, 1280, 720, 16, 0.3).map((b) => Object.freeze(b)));
    const avoid = Object.freeze([Object.freeze({ x: 640, y: 360, r: 60 })]);
    const first = placeBadges(1280, 720, bodies, avoid);
    expect(placeBadges(1280, 720, bodies, avoid)).toEqual(first);
    const reversed = placeBadges(1280, 720, [...bodies].reverse(), avoid);
    expect(reversed.reverse()).toEqual(first);
  });

  it('handles 1000 objects and keeps the selected badge', () => {
    const bodies = randomScene(7, 1000, 1280, 720, 4, 0.02);
    const badges = placeBadges(1280, 720, bodies, []);
    expect(badges.some((b) => b.id === 'b0')).toBe(true);
    expect(violations(1280, 720, bodies, [], badges)).toEqual([]);
  });
});
