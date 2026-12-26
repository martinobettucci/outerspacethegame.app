/** @verifies docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { describe, expect, it } from 'vitest';
import {
  PLOT_RADIUS,
  TAG_HEIGHT,
  fitScale,
  formatBearing,
  formatDistance,
  graticuleChords,
  measureOffset,
  overlapArea,
  placeTags,
  project,
  scaleLadder,
  stepContact,
  surveyContacts,
  unproject,
} from './radialPlot';
import type { Box, Offset, Point, TagRequest, Vec } from './radialPlot';

const ORIGIN: Vec = { x: 0, y: 0 };

function point(id: string, x: number, y: number): Point {
  return { id, name: `World ${id}`, x, y };
}

function offsetTo(x: number, y: number): Offset {
  const offset = measureOffset(ORIGIN, { x, y });
  if (offset === null) throw new Error(`(${x}, ${y}) should be measurable`);
  return offset;
}

describe('measureOffset', () => {
  it('measures east, north, range and bearing from the origin', () => {
    const offset = measureOffset({ x: 1, y: 2 }, { x: 4, y: 6 });
    expect(offset).toMatchObject({ east: 3, north: 4, range: 5 });
    expect(offset?.bearing).toBeCloseTo(36.8699, 4);
  });

  it.each([
    [0, 1, 0],
    [1, 0, 90],
    [0, -1, 180],
    [-1, 0, 270],
    [-1, 1, 315],
  ])('gives (%d, %d) the bearing %d', (x, y, bearing) => {
    expect(offsetTo(x, y).bearing).toBeCloseTo(bearing, 10);
  });

  it('gives no bearing to a target on the origin', () => {
    expect(measureOffset({ x: 7, y: -3 }, { x: 7, y: -3 })).toEqual({
      east: 0,
      north: 0,
      range: 0,
      bearing: null,
    });
  });

  it('absorbs the rounding residue of a computed centroid', () => {
    expect(0.1 + 0.2).not.toBe(0.3);
    expect(measureOffset({ x: 0.1 + 0.2, y: 0 }, { x: 0.3, y: 0 })?.range).toBe(0);
  });

  it('keeps very small genuine distances', () => {
    expect(offsetTo(1e-9, 0).range).toBe(1e-9);
  });

  it('refuses coordinates that cannot be measured', () => {
    expect(measureOffset(ORIGIN, { x: Number.NaN, y: 0 })).toBeNull();
    expect(measureOffset(ORIGIN, { x: 0, y: Number.POSITIVE_INFINITY })).toBeNull();
    expect(measureOffset({ x: Number.NaN, y: 0 }, ORIGIN)).toBeNull();
    expect(measureOffset({ x: -1.5e308, y: 0 }, { x: 1.5e308, y: 0 })).toBeNull();
  });
});

describe('surveyContacts', () => {
  it('returns nothing for empty lists', () => {
    expect(surveyContacts(ORIGIN, [], [])).toEqual({ contacts: [], rejected: 0 });
  });

  it('lists issued positions first with distinct call signs', () => {
    const { contacts } = surveyContacts(
      ORIGIN,
      [point('a', 1, 0), point('b', 2, 0)],
      [point('x', 3, 0), point('y', 4, 0)],
    );
    expect(contacts.map(({ id, sign, kind }) => [id, sign, kind])).toEqual([
      ['x', 'C1', 'issued'],
      ['y', 'C2', 'issued'],
      ['a', 'H1', 'existing'],
      ['b', 'H2', 'existing'],
    ]);
  });

  it('keeps one contact per id and prefers the issued one', () => {
    const { contacts, rejected } = surveyContacts(
      ORIGIN,
      [point('x', 9, 9), point('a', 1, 0)],
      [point('x', 3, 0), point('x', 5, 0)],
    );
    expect(contacts.map(({ id, kind, range }) => [id, kind, range])).toEqual([
      ['x', 'issued', 3],
      ['a', 'existing', 1],
    ]);
    expect(rejected).toBe(0);
  });

  it('counts unusable entries without renumbering the others', () => {
    const { contacts, rejected } = surveyContacts(
      ORIGIN,
      [],
      [point('x', 1, 0), point('y', Number.NaN, 0), point('z', 2, 0)],
    );
    expect(contacts.map(({ sign }) => sign)).toEqual(['C1', 'C3']);
    expect(rejected).toBe(1);
  });

  it('turns a missing or empty grade into null', () => {
    const { contacts } = surveyContacts(
      ORIGIN,
      [],
      [point('x', 1, 0), { ...point('y', 1, 0), grade: '' }, { ...point('z', 1, 0), grade: 'A' }],
    );
    expect(contacts.map(({ grade }) => grade)).toEqual([null, null, 'A']);
  });
});

describe('fitScale', () => {
  it.each([
    [10, [2.5, 5, 7.5, 10]],
    [7, [2.5, 5, 7.5]],
    [0.3, [0.1, 0.2, 0.3]],
    [100, [25, 50, 75, 100]],
  ])('fits %d with round rings', (range, rings) => {
    const scale = fitScale(range);
    expect(scale.rings).toEqual(rings);
    expect(scale.reach).toBe(rings.at(-1));
  });

  it.each([0, -4, Number.NaN, Number.POSITIVE_INFINITY])('falls back for %d', (range) => {
    expect(fitScale(range).reach).toBe(10);
  });

  it('contains the range without wasting the dial, at any magnitude', () => {
    for (const power of [-300, -42, -6, -1, 0, 1, 3, 9, 120, 299]) {
      for (const mantissa of [1, 1.01, 1.5, 2.6, 3.3, 6.1, 9.99]) {
        const range = mantissa * 10 ** power;
        const ratio = fitScale(range).reach / range;
        expect(ratio).toBeGreaterThanOrEqual(1 - 1e-9);
        expect(ratio).toBeLessThan(1.34);
      }
    }
  });
});

describe('scaleLadder', () => {
  it('offers a default dial when there is nothing to fit', () => {
    expect(scaleLadder([]).map(({ reach }) => reach)).toEqual([10]);
    expect(scaleLadder([0, 0]).map(({ reach }) => reach)).toEqual([10]);
  });

  it('starts with every contact and drops duplicate scales', () => {
    expect(scaleLadder([3, 100, 0, 3.1, 3]).map(({ reach }) => reach)).toEqual([100, 4, 3]);
  });

  it('crosses an extreme gap in one step', () => {
    expect(scaleLadder([1e200, 1])).toHaveLength(2);
  });
});

describe('project and unproject', () => {
  it('puts north up, east right and the reach on the rim', () => {
    const scale = fitScale(10);
    expect(project(offsetTo(0, 10), scale)).toEqual({ x: 0, y: -PLOT_RADIUS, offScale: false });
    expect(project(offsetTo(5, 0), scale)).toEqual({
      x: PLOT_RADIUS / 2,
      y: 0,
      offScale: false,
    });
  });

  it('puts a coincident contact at the exact centre', () => {
    expect(project(offsetTo(0, 0), fitScale(10))).toEqual({ x: 0, y: 0, offScale: false });
  });

  it('pins distant contacts to the rim along their true bearing', () => {
    const mark = project(offsetTo(3e200, 4e200), fitScale(1));
    expect(mark.offScale).toBe(true);
    expect(mark.x).toBeCloseTo(PLOT_RADIUS * 0.6, 9);
    expect(mark.y).toBeCloseTo(-PLOT_RADIUS * 0.8, 9);
  });

  it('reads back a projected position', () => {
    const scale = fitScale(20);
    const offset = unproject(project(offsetTo(-6, 11), scale), scale);
    expect(offset?.east).toBeCloseTo(-6, 9);
    expect(offset?.north).toBeCloseTo(11, 9);
  });

  it('reads nothing outside the dial', () => {
    expect(unproject({ x: PLOT_RADIUS, y: 1 }, fitScale(1))).toBeNull();
    expect(unproject({ x: Number.NaN, y: 0 }, fitScale(1))).toBeNull();
  });
});

describe('graticuleChords', () => {
  it('ends every line on the rim, symmetrically', () => {
    const chords = graticuleChords(4);
    expect(chords).toHaveLength(7);
    for (const { at, half } of chords) expect(Math.hypot(at, half)).toBeCloseTo(PLOT_RADIUS, 9);
    expect(chords[3]).toEqual({ at: 0, half: PLOT_RADIUS });
  });
});

describe('placeTags', () => {
  const WIDTH = 23;

  function cluster(count: number, at: Vec, required: boolean): TagRequest[] {
    return Array.from({ length: count }, (_, index) => ({
      id: `t${index}`,
      x: at.x,
      y: at.y,
      width: WIDTH,
      required,
    }));
  }

  function boxes(tags: ReadonlyMap<string, Vec>): Box[] {
    return [...tags.values()].map(({ x, y }) => ({ x, y, width: WIDTH, height: TAG_HEIGHT }));
  }

  function totalOverlap(all: readonly Box[]): number {
    return all.reduce(
      (total, box, index) =>
        total + all.slice(index + 1).reduce((sum, other) => sum + overlapArea(box, other), 0),
      0,
    );
  }

  it('separates the tags of coincident contacts', () => {
    const placed = boxes(placeTags(cluster(8, ORIGIN, true), []));
    expect(placed).toHaveLength(8);
    expect(totalOverlap(placed)).toBe(0);
  });

  it('keeps tags inside the dial for contacts on the rim', () => {
    for (let degrees = 0; degrees < 360; degrees += 15) {
      const angle = (degrees * Math.PI) / 180;
      const rim = { x: Math.cos(angle) * PLOT_RADIUS, y: Math.sin(angle) * PLOT_RADIUS };
      const [box] = boxes(placeTags(cluster(1, rim, true), []));
      expect(box).toBeDefined();
      if (box === undefined) continue;
      const corner = Math.hypot(Math.abs(box.x) + WIDTH / 2, Math.abs(box.y) + TAG_HEIGHT / 2);
      expect(corner).toBeLessThanOrEqual(PLOT_RADIUS);
    }
  });

  it('avoids the given obstacles', () => {
    const obstacle: Box = { x: 14, y: -14, width: 30, height: 20 };
    const [box] = boxes(placeTags(cluster(1, ORIGIN, true), [obstacle]));
    expect(box && overlapArea(box, obstacle)).toBe(0);
  });

  it('drops optional tags without room but never required ones', () => {
    const optional = placeTags(cluster(200, ORIGIN, false), []);
    expect(optional.size).toBeGreaterThan(0);
    expect(optional.size).toBeLessThan(200);
    expect(totalOverlap(boxes(optional))).toBe(0);
    expect(placeTags(cluster(200, ORIGIN, true), []).size).toBe(200);
  });
});

describe('stepContact', () => {
  const { contacts } = surveyContacts(
    ORIGIN,
    [point('west', -1, 0), point('twin', 0, 5)],
    [point('north', 0, 5), point('east', 3, 0), point('centre', 0, 0)],
  );

  it('visits every contact by bearing and wraps, twins included', () => {
    const visited: string[] = [];
    let id = 'centre';
    for (let count = 0; count < contacts.length; count += 1) {
      visited.push(id);
      id = stepContact(contacts, id, 'clockwise') ?? '';
    }
    expect(visited).toEqual(['centre', 'north', 'twin', 'east', 'west']);
    expect(id).toBe('centre');
    expect(stepContact(contacts, 'centre', 'counterclockwise')).toBe('west');
  });

  it('moves by range and stops at both ends', () => {
    expect(stepContact(contacts, 'centre', 'farther')).toBe('west');
    expect(stepContact(contacts, 'west', 'farther')).toBe('east');
    expect(stepContact(contacts, 'centre', 'nearer')).toBe('centre');
    expect(stepContact(contacts, 'twin', 'farther')).toBe('twin');
  });

  it('follows the ledger order', () => {
    expect(stepContact(contacts, 'north', 'next')).toBe('east');
    expect(stepContact(contacts, 'north', 'previous')).toBe('north');
    expect(stepContact(contacts, 'east', 'first')).toBe('north');
    expect(stepContact(contacts, 'east', 'last')).toBe('twin');
  });

  it('handles unknown ids and empty surveys', () => {
    expect(stepContact(contacts, 'gone', 'next')).toBe('north');
    expect(stepContact([], 'gone', 'clockwise')).toBeNull();
  });
});

describe('figures', () => {
  it('formats distances for both languages', () => {
    expect(formatDistance(12.344, 'en')).toBe('12.34');
    expect(formatDistance(12.344, 'fr')).toBe('12,34');
    expect(formatDistance(12345.2, 'en')).toBe('12,345');
  });

  it('shows signs only when asked, and never on zero', () => {
    expect(formatDistance(3, 'en', true)).toBe('+3');
    expect(formatDistance(-3, 'en', true)).toBe('-3');
    expect(formatDistance(0, 'en', true)).toBe('0');
  });

  it('keeps extremes short', () => {
    expect(formatDistance(2.5e8, 'en')).toBe('2.5E8');
    expect(formatDistance(0.0002, 'en')).toBe('2E-4');
  });

  it('formats bearings on three figures and wraps after rounding', () => {
    expect(formatBearing(45, 'en')).toBe('045.0°');
    expect(formatBearing(7.25, 'fr')).toBe('007,3°');
    expect(formatBearing(359.97, 'en')).toBe('000.0°');
    expect(formatBearing(null, 'en')).toBe('—');
  });
});
