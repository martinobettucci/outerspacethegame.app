/** @verifies docs/BACKLOG.md#O1-67 | docs/DAT.md §14.83 | docs/DESIGN_SYSTEM_APP.md §14.100 */
/** @verifies docs/BACKLOG.md#O2-16 | docs/FLIGHT.md §15 | docs/DESIGN_SYSTEM_APP.md §14.31 | docs/MANUAL_PLAN.md §10.9 | docs/OVERHAUL.md §O6.16 */
import { describe, expect, it } from 'vitest';
import { hitSignal, signalBerths } from './signalBerths.js';
import type { Contact, Disc, Plot } from './signalBerths.js';

const W = 980;
const H = 600;
/** Tolerance for float rounding only, far below anything visible. */
const EPS = 1e-6;

const wreck = (id: string, x: number, y: number, r = 12): Contact => ({ id, kind: 'wreck', x, y, r });
const junk = (id: string, x: number, y: number, r = 12): Contact => ({ id, kind: 'junk', x, y, r });

const gap = (a: Disc, b: Disc): number => Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r;

function plotOf(plots: readonly Plot[], id: string): Plot {
  const plot = plots.find((p) => p.id === id);
  if (!plot) throw new Error(`No plot for ${id}`);
  return plot;
}

function expectClear(plots: readonly Plot[], obstacles: readonly Disc[] = []): void {
  plots.forEach((plot, i) => {
    for (const other of [...plots.slice(i + 1), ...obstacles]) {
      expect(gap(plot, other)).toBeGreaterThanOrEqual(6 - EPS);
    }
  });
}

function expectInside(plots: readonly Plot[], width = W, height = H): void {
  for (const { x, y, r } of plots) {
    expect(x - r).toBeGreaterThanOrEqual(-EPS);
    expect(y - r).toBeGreaterThanOrEqual(-EPS);
    expect(x + r).toBeLessThanOrEqual(width + EPS);
    expect(y + r).toBeLessThanOrEqual(height + EPS);
  }
}

/** Ten signals of every size around one spot, three of them on the same point. */
const CLUSTER: readonly Contact[] = [
  wreck('w1', 490, 300, 29),
  wreck('w2', 490, 300, 18),
  junk('j1', 490, 300, 9),
  junk('j2', 497.25, 304.5, 11),
  wreck('w3', 478.4, 291, 22),
  junk('j3', 503, 288, 14),
  wreck('w4', 485, 317.75, 26),
  junk('j4', 512, 309, 9),
  junk('j5', 470, 305, 17),
  wreck('w5', 494, 279, 12),
];

const PLATES: readonly Disc[] = [
  { x: 490, y: 300, r: 29 },
  { x: 530, y: 335, r: 20 },
  { x: 450, y: 280, r: 18 },
];

describe('signalBerths', () => {
  it('leaves clean signals on their exact fractional coordinates', () => {
    const [plot] = signalBerths([wreck('a', 123.456, 78.9)], [{ x: 300, y: 300, r: 20 }], W, H);
    expect(plot).toEqual({
      id: 'a',
      kind: 'wreck',
      r: 12,
      x: 123.456,
      y: 78.9,
      originX: 123.456,
      originY: 78.9,
    });
  });

  it('accepts a clearance of exactly six pixels', () => {
    const plots = signalBerths([wreck('a', 100, 100, 10), wreck('b', 126, 100, 10)], [], W, H);
    expect(plotOf(plots, 'b').x).toBe(126);
  });

  it('moves a signal by no more than the missing clearance', () => {
    const plots = signalBerths([wreck('a', 125.5, 100, 10)], [{ x: 100, y: 100, r: 10 }], W, H);
    const plot = plotOf(plots, 'a');
    expect(plot.x).toBeCloseTo(126, 4);
    expect(plot.y).toBeCloseTo(100, 4);
    expect(plot.originX).toBe(125.5);
  });

  it('finds the nearest notch between two bodies', () => {
    const bodies = [
      { x: 80, y: 200, r: 10 },
      { x: 120, y: 200, r: 10 },
    ];
    const plot = plotOf(signalBerths([wreck('a', 100, 200, 10)], bodies, W, H), 'a');
    // Both centres are 20 px away and must end up 26 px away; ties go up.
    expect(plot.x).toBeCloseTo(100, 4);
    expect(plot.y).toBeCloseTo(200 - Math.sqrt(26 ** 2 - 20 ** 2), 4);
  });

  it('separates two signals on the same point by just the clearance', () => {
    const plots = signalBerths([wreck('b', 490, 300, 12), wreck('a', 490, 300, 10)], [], W, H);
    expect(plotOf(plots, 'a')).toMatchObject({ x: 490, y: 300 });
    expect(plotOf(plots, 'b').x).toBeCloseTo(518, 4);
    expect(plotOf(plots, 'b').y).toBeCloseTo(300, 4);
  });

  it('spreads a cluster of ten, with or without bodies on its origin', () => {
    for (const bodies of [[], PLATES]) {
      const plots = signalBerths(CLUSTER, bodies, W, H);
      expect(plots).toHaveLength(CLUSTER.length);
      expectClear(plots, bodies);
      expectInside(plots);
      for (const contact of CLUSTER) {
        expect(plotOf(plots, contact.id)).toMatchObject({
          originX: contact.x,
          originY: contact.y,
          r: contact.r,
          kind: contact.kind,
        });
      }
    }
  });

  it('gives the same plots and click identities for any input order', () => {
    const reference = signalBerths(CLUSTER, PLATES, W, H, 'j3');
    const bodies = [...PLATES].reverse();
    for (let shift = 0; shift < CLUSTER.length; shift += 1) {
      const rotated = [...CLUSTER.slice(shift), ...CLUSTER.slice(0, shift)];
      for (const order of [rotated, [...rotated].reverse()]) {
        const plots = signalBerths(order, bodies, W, H, 'j3');
        expect(plots).toEqual(reference);
        for (const { id, kind, x, y } of reference) {
          expect(hitSignal(plots, x, y)).toEqual({ id, kind });
          expect(hitSignal([...plots].reverse(), x, y)).toEqual({ id, kind });
        }
      }
    }
  });

  it('keeps the clearance in screen pixels at every zoom', () => {
    for (const zoom of [0.1, 0.5, 1, 2.5]) {
      const scaled = CLUSTER.map((c) => ({
        ...c,
        x: W / 2 + (c.x - 490) * zoom,
        y: H / 2 + (c.y - 300) * zoom,
      }));
      const plots = signalBerths(scaled, [], W, H);
      expectClear(plots);
      expectInside(plots);
    }
  });

  it('keeps signals near the edges and corners whole and apart', () => {
    const contacts = [
      wreck('a', 0, 0, 20),
      wreck('b', 2, 3, 15),
      junk('c', 0, 10, 9),
      wreck('d', W, H, 29),
      junk('e', W - 1, H - 4, 12),
      wreck('f', W, 300, 14),
      junk('g', W, 300, 14),
      junk('h', 400, 0, 11),
    ];
    const plots = signalBerths(contacts, [], W, H);
    expect(plotOf(plots, 'a')).toMatchObject({ x: 20, y: 20, originX: 0, originY: 0 });
    expect(plotOf(plots, 'h')).toMatchObject({ x: 400, y: 11 });
    expectInside(plots);
    expectClear(plots);
  });

  it('serves the selection first, then wrecks, then junk by ID', () => {
    const contacts = [junk('a', 490, 300), junk('b', 490, 300), wreck('z', 490, 300)];
    const ids = (preferred?: string | null): string[] =>
      signalBerths(contacts, [], W, H, preferred).map((p) => p.id);
    expect(ids()).toEqual(['z', 'a', 'b']);
    expect(ids(null)).toEqual(['z', 'a', 'b']);
    expect(ids('unknown')).toEqual(['z', 'a', 'b']);
    expect(ids('b')).toEqual(['b', 'z', 'a']);

    const plots = signalBerths(contacts, [], W, H, 'b');
    expect(plotOf(plots, 'b')).toMatchObject({ x: 490, y: 300 });
    expect(plotOf(plots, 'z').x).not.toBe(490);
    expectClear(plots);
  });

  it('still moves the selection off a physical body', () => {
    const body = { x: 490, y: 300, r: 25 };
    const plots = signalBerths([junk('a', 495, 300)], [body], W, H, 'a');
    expectClear(plots, [body]);
  });

  it('returns every signal, in view, when there is no room', () => {
    const crammed = Array.from({ length: 30 }, (_, i) => wreck(`w${i}`, (i % 6) * 10, i * 2, 14));
    const plots = signalBerths(crammed, [], 60, 60);
    expect(plots).toHaveLength(30);
    expectInside(plots, 60, 60);

    const covered = signalBerths([wreck('a', 400, 200)], [{ x: 490, y: 300, r: 5000 }], W, H);
    expect(covered[0]).toMatchObject({ x: 400, y: 200 });

    const tooSmall = signalBerths([wreck('a', 5, 5, 29)], [], 20, 20);
    expect(tooSmall[0]).toMatchObject({ x: 10, y: 10 });
  });

  it('ends on a pile far beyond the crowd limit', () => {
    const pile = Array.from({ length: 400 }, (_, i) => junk(`j${i}`, 490, 300, 9));
    const plots = signalBerths(pile, [], W, H);
    expect(plots).toHaveLength(400);
    expectInside(plots);
  });

  it('leaves off-screen signals alone and does not let them block', () => {
    const contacts = [wreck('far', -200, 300), wreck('near', -21, 300, 14), junk('in', 14, 300, 14)];
    const plots = signalBerths(contacts, [], W, H);
    for (const { id, x, y } of contacts) expect(plotOf(plots, id)).toMatchObject({ x, y });
  });

  it('makes room for a signal that peeks in from outside', () => {
    const plots = signalBerths([junk('out', -4, 300), wreck('in', 16, 300)], [], W, H);
    expect(plotOf(plots, 'out')).toMatchObject({ x: -4, y: 300 });
    expectClear(plots);
    expectInside([plotOf(plots, 'in')]);
  });

  it('drops invalid markers and ignores invalid bodies', () => {
    const contacts = [
      wreck('nan', NaN, 10),
      wreck('inf', 10, Infinity),
      junk('radius', 10, 10, NaN),
      junk('negative', 10, 10, -3),
      wreck('ok', 200, 200),
    ];
    const bodies = [
      { x: NaN, y: 200, r: 10 },
      { x: 200, y: 200, r: Infinity },
    ];
    const plots = signalBerths(contacts, bodies, W, H);
    expect(plots.map((p) => p.id)).toEqual(['ok']);
    expect(plots[0]).toMatchObject({ x: 200, y: 200 });
    expect(signalBerths([wreck('ok', 200, 200)], [], NaN, H)[0]).toMatchObject({ x: 200, y: 200 });
  });

  it('never mutates its inputs', () => {
    const contacts = Object.freeze(CLUSTER.map((c) => Object.freeze({ ...c })));
    const bodies = Object.freeze(PLATES.map((b) => Object.freeze({ ...b })));
    signalBerths(contacts, bodies, W, H, 'j1');
    expect(contacts).toEqual(CLUSTER);
    expect(bodies).toEqual(PLATES);
  });

  it('leaves a thousand signals in open sky where they are', () => {
    const sky = Array.from({ length: 1000 }, (_, i) =>
      junk(`j${i}`, 30 + (i % 40) * 50, 30 + Math.floor(i / 40) * 50, 9),
    );
    const plots = signalBerths(sky, [], 2100, 1400);
    expect(plots).toHaveLength(1000);
    expect(plots.every((p) => p.x === p.originX && p.y === p.originY)).toBe(true);
  });
});

describe('hitSignal', () => {
  const at = (contact: Contact): Plot => ({ ...contact, originX: contact.x, originY: contact.y });

  it('hits inside the circle only, with a 22 px minimum for a finger', () => {
    const plots = [at(wreck('big', 100, 100, 30)), at(junk('small', 300, 100, 4))];
    expect(hitSignal(plots, 129.9, 100)).toEqual({ id: 'big', kind: 'wreck' });
    expect(hitSignal(plots, 130.1, 100)).toBeUndefined();
    expect(hitSignal(plots, 322, 100)).toEqual({ id: 'small', kind: 'junk' });
    expect(hitSignal(plots, 322.1, 100)).toBeUndefined();
    expect(hitSignal(plots, NaN, 100)).toBeUndefined();
    expect(hitSignal([], 100, 100)).toBeUndefined();
  });
  it('answers over a world only when nearer its own middle', () => {
    const plots = signalBerths([junk('front', 100, 100, 50)], [], 400, 400);
    expect(hitSignal(plots, 110, 100, 0.9)).toEqual({ id: 'front', kind: 'junk' });
    expect(hitSignal(plots, 110, 100, 0.1)).toBeUndefined();
    expect(hitSignal(plots, 130, 100, 0)).toBeUndefined();
  });

  it('targets the drawn marker, not the origin of its leader', () => {
    const plots: Plot[] = [{ ...junk('moved', 200, 200), originX: 100, originY: 100 }];
    expect(hitSignal(plots, 100, 100)).toBeUndefined();
    expect(hitSignal(plots, 200, 200)).toEqual({ id: 'moved', kind: 'junk' });
  });

  it('accepts any point of a field along an orbit, and nothing in its hollow', () => {
    const beads = [-60, 0, 60].map((x) => ({ x: 200 + x, y: 100 + Math.abs(x) / 4, r: 24 }));
    const plots: Plot[] = [{ ...junk('ring', 200, 100, 52), originX: 200, originY: 300, beads }];
    for (const { x, y } of beads) expect(hitSignal(plots, x, y)).toEqual({ id: 'ring', kind: 'junk' });
    expect(hitSignal(plots, 200, 150)).toBeUndefined();
    expect(hitSignal(plots, 200, 300)).toBeUndefined();
  });

  it('takes the nearest centre, then the wreck, then the lowest ID', () => {
    const overlap = [at(wreck('a', 100, 100, 29)), at(junk('b', 120, 100, 9))];
    expect(hitSignal(overlap, 115, 100)).toEqual({ id: 'b', kind: 'junk' });

    const tied = [at(junk('a', 100, 100)), at(wreck('y', 100, 100)), at(wreck('x', 100, 100))];
    expect(hitSignal(tied, 100, 100)).toEqual({ id: 'x', kind: 'wreck' });
    expect(hitSignal([...tied].reverse(), 100, 100)).toEqual({ id: 'x', kind: 'wreck' });
  });
});
