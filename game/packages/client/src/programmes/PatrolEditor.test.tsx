/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
/** @verifies docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  PatrolEditor,
  ROUTE_FRAME,
  addStop,
  clampPeriod,
  filterPorts,
  loopLength,
  moveStop,
  parsePeriod,
  patrolLegs,
  patrolWarnings,
  projectRoute,
  removeStop,
  replaceStop,
  routeBadges,
  scaleBar,
  startAt,
  type PatrolLang,
  type PatrolPort,
  type PatrolValue,
} from './PatrolEditor';

// A 3-4-5 triangle: legs a→b 5, b→c 4, c→a 3, loop 12.
const A: PatrolPort = { id: 'a', name: 'Éridan', x: 0, y: 0 };
const B: PatrolPort = { id: 'b', name: 'Borée', x: 3, y: 4 };
const C: PatrolPort = { id: 'c', name: 'Cassini', x: 3, y: 0 };
const D: PatrolPort = { id: 'd', name: 'Dorade', x: -12.5, y: 7.25 };
const PORTS: readonly PatrolPort[] = [A, B, C, D];

const order = (patch: Partial<PatrolValue> = {}): PatrolValue => ({
  points: ['a', 'b', 'c'],
  period: 30,
  engage: 'retaliate',
  ...patch,
});

function render(
  patch: Partial<PatrolValue> = {},
  options: { ports?: readonly PatrolPort[]; lang?: PatrolLang; locked?: boolean } = {},
): string {
  return renderToStaticMarkup(
    <PatrolEditor
      lang={options.lang ?? 'en'}
      ports={options.ports ?? PORTS}
      value={order(patch)}
      onValue={() => undefined}
      locked={options.locked ?? false}
    />,
  );
}

const countOf = (html: string, pattern: RegExp): number => html.match(pattern)?.length ?? 0;

describe('stop list operations', () => {
  it('adds unique stops up to six', () => {
    expect(addStop(['a'], 'b')).toEqual(['a', 'b']);
    expect(addStop(['a', 'b'], 'a')).toEqual(['a', 'b']);
    const six = ['1', '2', '3', '4', '5', '6'];
    expect(addStop(six, '7')).toEqual(six);
  });

  it('moves a stop and ignores moves beyond the ends', () => {
    expect(moveStop(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
    expect(moveStop(['a', 'b', 'c'], 2, 1)).toEqual(['a', 'c', 'b']);
    expect(moveStop(['a', 'b'], 0, -1)).toEqual(['a', 'b']);
    expect(moveStop(['a', 'b'], 1, 2)).toEqual(['a', 'b']);
    expect(moveStop(['a', 'b'], 5, 0)).toEqual(['a', 'b']);
  });

  it('changes the departure without changing the circuit', () => {
    const points = ['a', 'b', 'c', 'd'];
    const rotated = startAt(points, 2);
    expect(rotated).toEqual(['c', 'd', 'a', 'b']);
    expect(loopLength(patrolLegs(PORTS, rotated))).toBeCloseTo(
      loopLength(patrolLegs(PORTS, points)) ?? Number.NaN,
      10,
    );
    expect(startAt(points, 9)).toEqual(points);
  });

  it('replaces the first stop but never creates a duplicate', () => {
    expect(replaceStop(['a', 'b'], 0, 'c')).toEqual(['c', 'b']);
    expect(replaceStop(['a', 'b'], 0, 'b')).toEqual(['a', 'b']);
  });

  it('removes one stop and leaves the input untouched', () => {
    const points = Object.freeze(['a', 'b', 'c']);
    expect(removeStop(points, 1)).toEqual(['a', 'c']);
    expect(points).toEqual(['a', 'b', 'c']);
  });
});

describe('legs and loop length', () => {
  it('measures each outbound leg and the return', () => {
    const legs = patrolLegs(PORTS, ['a', 'b', 'c']);
    expect(legs).toEqual([
      { from: 0, to: 1, length: 5 },
      { from: 1, to: 2, length: 4 },
      { from: 2, to: 0, length: 3 },
    ]);
    expect(loopLength(legs)).toBe(12);
  });

  it('counts both ways for two stops', () => {
    expect(loopLength(patrolLegs(PORTS, ['a', 'b']))).toBe(10);
  });

  it('follows a port that has moved', () => {
    const moved = PORTS.map((port) => (port.id === 'b' ? { ...port, x: 6, y: 8 } : port));
    expect(loopLength(patrolLegs(moved, ['a', 'b']))).toBe(20);
  });

  it('gives no total rather than a partial one', () => {
    expect(loopLength([])).toBeNull();
    expect(patrolLegs(PORTS, ['a'])).toEqual([]);
    expect(loopLength(patrolLegs(PORTS, ['a', 'gone', 'c']))).toBeNull();
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    'rejects the coordinate %s',
    (x) => {
      const legs = patrolLegs([A, { ...B, x }], ['a', 'b']);
      expect(legs.map((leg) => leg.length)).toEqual([null, null]);
    },
  );

  it('does not report an overflowing distance', () => {
    const far = [
      { ...A, x: -1e308 },
      { ...B, x: 1e308 },
    ];
    expect(loopLength(patrolLegs(far, ['a', 'b']))).toBeNull();
  });
});

describe('cadence', () => {
  it.each([
    ['1', 1],
    [' 30 ', 30],
    ['365', 365],
  ])('reads %j', (text, expected) => {
    expect(parsePeriod(text)).toBe(expected);
  });

  it.each(['', '0', '366', '-4', '2.5', '1e2', 'NaN', 'ten'])('refuses %j', (text) => {
    expect(parsePeriod(text)).toBeNull();
  });

  it('clamps to a legal whole number', () => {
    expect(clampPeriod(0)).toBe(1);
    expect(clampPeriod(400)).toBe(365);
    expect(clampPeriod(12.4)).toBe(12);
    expect(clampPeriod(Number.NaN)).toBe(1);
    expect(clampPeriod(Number.POSITIVE_INFINITY)).toBe(1);
  });
});

describe('filterPorts', () => {
  const ids = (query: string): string[] => filterPorts(PORTS, query).map((port) => port.id);

  it('returns everything for a blank query', () => {
    expect(ids('   ')).toEqual(['a', 'b', 'c', 'd']);
  });

  it('ignores case and accents in names', () => {
    expect(ids('eri')).toEqual(['a']);
    expect(ids('BORÉE')).toEqual(['b']);
  });

  it.each(['3 4', '3;4', '3,4', '(3 ; 4)', '3,0 ; 4,0', '3.0, 4.0'])('reads %j as x then y', (query) => {
    expect(ids(query)).toEqual(['b']);
  });

  it('tries a single figure on both axes, in either decimal style', () => {
    expect(ids('3')).toEqual(['b', 'c']);
    expect(ids('-12.5')).toEqual(['d']);
    expect(ids('\u221212,5')).toEqual(['d']);
    expect(ids('7,25')).toEqual(['d']);
  });

  it('finds one port among many', () => {
    const many = Array.from({ length: 150 }, (_, i) => ({
      id: `p${i}`,
      name: `Relay ${String(i).padStart(3, '0')}`,
      x: i + 0.5,
      y: -i,
    }));
    expect(filterPorts(many, 'relay 142').map((port) => port.id)).toEqual(['p142']);
    expect(filterPorts(many, '142.5 ; -142').map((port) => port.id)).toEqual(['p142']);
  });

  it('never matches a non-finite coordinate', () => {
    expect(filterPorts([{ ...A, x: Number.NaN, y: Number.POSITIVE_INFINITY }], '0')).toEqual([]);
  });
});

describe('route projection', () => {
  it('keeps proportions, points y upwards and stays in the frame', () => {
    const { spots, scale } = projectRoute([A, B, C]);
    const [a, b, c] = spots;
    if (!a || !b || !c) throw new Error('every stop should be plotted');
    expect(scale).toBeCloseTo(27, 10);
    expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeCloseTo(5 * scale, 8);
    expect(Math.hypot(c.x - b.x, c.y - b.y)).toBeCloseTo(4 * scale, 8);
    expect(b.y).toBeLessThan(a.y);
    expect(b.x).toBeGreaterThan(a.x);
    for (const spot of [a, b, c]) {
      expect(spot.x).toBeGreaterThanOrEqual(ROUTE_FRAME.pad);
      expect(spot.x).toBeLessThanOrEqual(ROUTE_FRAME.width - ROUTE_FRAME.pad);
      expect(spot.y).toBeGreaterThanOrEqual(ROUTE_FRAME.pad);
      expect(spot.y).toBeLessThanOrEqual(ROUTE_FRAME.height - ROUTE_FRAME.pad);
    }
  });

  it('fits a route with no height', () => {
    const { spots } = projectRoute([A, C]);
    expect(spots).toEqual([
      { x: ROUTE_FRAME.pad, y: ROUTE_FRAME.height / 2 },
      { x: ROUTE_FRAME.width - ROUTE_FRAME.pad, y: ROUTE_FRAME.height / 2 },
    ]);
  });

  it('centres stops that share one position and groups their numbers', () => {
    const { spots, scale } = projectRoute([B, { ...B }]);
    const centre = { x: ROUTE_FRAME.width / 2, y: ROUTE_FRAME.height / 2 };
    expect(scale).toBe(0);
    expect(spots).toEqual([centre, centre]);
    expect(routeBadges(spots).map((badge) => badge.text)).toEqual(['1·2']);
  });

  it('groups numbers whose drawn positions coincide, keeping the others apart', () => {
    const { spots } = projectRoute([
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 0.001, y: 0 },
    ]);
    expect(routeBadges(spots).map((badge) => badge.stops)).toEqual([[0, 2], [1]]);
  });

  it('leaves gaps for unusable positions without shifting the others', () => {
    const { spots } = projectRoute([A, null, { x: Number.NaN, y: 1 }, undefined, B]);
    expect(spots.map((spot) => spot !== null)).toEqual([true, false, false, false, true]);
    expect(projectRoute([null])).toEqual({ spots: [null], scale: 0 });
    expect(projectRoute([])).toEqual({ spots: [], scale: 0 });
  });

  it('stays finite for extreme coordinates', () => {
    const { spots } = projectRoute([
      { x: -1e308, y: 0 },
      { x: 1e308, y: 0 },
    ]);
    for (const spot of spots) {
      expect(Number.isFinite(spot?.x)).toBe(true);
      expect(Number.isFinite(spot?.y)).toBe(true);
    }
  });

  it('chooses a round scale length drawn at the true scale', () => {
    expect(scaleBar(27)).toEqual({ length: 2, width: 54 });
    expect(scaleBar(0)).toBeNull();
    expect(scaleBar(Number.NaN)).toBeNull();
    expect(scaleBar(Number.POSITIVE_INFINITY)).toBeNull();
  });
});

describe('patrolWarnings', () => {
  it('is empty for a sound order in both languages', () => {
    expect(patrolWarnings(PORTS, order(), 'en')).toEqual([]);
    expect(patrolWarnings(PORTS, order(), 'fr')).toEqual([]);
  });

  it('checks the number of stops', () => {
    expect(patrolWarnings(PORTS, order({ points: ['a'] }), 'en')).toEqual([
      'A patrol needs at least 2 stops.',
    ]);
    const seven = Array.from({ length: 7 }, (_, i) => ({ ...A, id: `p${i}`, x: i }));
    expect(patrolWarnings(seven, order({ points: seven.map((port) => port.id) }), 'en')).toEqual([
      'A patrol has at most 6 stops.',
    ]);
  });

  it('reports a duplicate once', () => {
    expect(patrolWarnings(PORTS, order({ points: ['a', 'b', 'a', 'a'] }), 'en')).toEqual([
      'Éridan appears more than once. Each stop must be unique.',
    ]);
  });

  it('names missing ports and ports without a position', () => {
    expect(patrolWarnings(PORTS, order({ points: ['a', 'gone'] }), 'en')).toEqual([
      'Stop 2: port gone is no longer listed. Replace or remove it.',
    ]);
    expect(patrolWarnings([A, { ...B, y: Number.NaN }], order({ points: ['a', 'b'] }), 'en')).toEqual([
      'Stop 2: Borée has no known position.',
    ]);
  });

  it('reports a loop that goes nowhere', () => {
    expect(patrolWarnings([A, { ...A, id: 'twin' }], order({ points: ['a', 'twin'] }), 'en')).toEqual([
      'All stops share the same position: the loop covers no distance.',
    ]);
  });

  it.each([0, 366, 2.5, Number.NaN, Number.POSITIVE_INFINITY])('refuses a cadence of %s', (period) => {
    expect(patrolWarnings(PORTS, order({ period }), 'en')).toHaveLength(1);
  });

  it('does not modify its inputs', () => {
    const value = order();
    const points = Object.freeze([...value.points]) as string[];
    const ports = Object.freeze([...PORTS]);
    expect(() => patrolWarnings(ports, Object.freeze({ ...value, points }), 'fr')).not.toThrow();
  });
});

describe('PatrolEditor markup', () => {
  it('shows the loop, every leg and the departure', () => {
    const html = render();
    expect(html).toContain('12.0\u00a0pc');
    expect(html).toContain('1 → 2');
    expect(html).toContain('2 → 3');
    expect(html).toContain('3 → 1');
    expect(html).toContain('back to Éridan');
    expect(countOf(html, /class="ptl-tag"/g)).toBe(1);
    expect(countOf(html, /class="ptl-leg-pulse"/g)).toBe(1);
    expect(html).toContain('No fault found.');
  });

  it('speaks French with French decimals', () => {
    const html = render({}, { lang: 'fr' });
    expect(html).toContain('lang="fr"');
    expect(html).toContain('Ordre de patrouille');
    expect(html).toContain('12,0\u00a0pc');
    expect(html).toContain('retour à Éridan');
    expect(html).not.toContain('Patrol order');
  });

  it('offers only unused ports, in a labelled select', () => {
    const html = render();
    const select = /<select\b[^>]*\bid="([^"]+)"[^>]*>(.*?)<\/select>/s.exec(html);
    expect(select).not.toBeNull();
    expect(html).toContain(`for="${select?.[1] ?? 'absent'}"`);
    expect(countOf(select?.[2] ?? '', /<option\b/g)).toBe(1);
    expect(select?.[2]).toContain('Dorade');
  });

  it('labels every form control', () => {
    const html = render();
    for (const tag of html.match(/<(?:input|select)\b[^>]*>/g) ?? []) {
      const id = /\bid="([^"]+)"/.exec(tag)?.[1];
      const labelled = tag.includes('aria-labelledby=') || html.includes(`for="${id}"`);
      expect(labelled, tag).toBe(true);
    }
    for (const tag of html.match(/<button\b[^>]*>/g) ?? []) {
      expect(tag).toContain('type="button"');
      expect(tag).toMatch(/aria-label="[^"]+"/);
    }
  });

  it('offers four rules with exactly one chosen', () => {
    const radios = render({ engage: 'unknown' }).match(/<input\b[^>]*type="radio"[^>]*>/g) ?? [];
    expect(radios).toHaveLength(4);
    const chosen = radios.filter((tag) => tag.includes('checked=""'));
    expect(chosen).toHaveLength(1);
    expect(chosen[0]).toContain('value="unknown"');
  });

  it('disables every control when locked', () => {
    const html = render({}, { locked: true });
    const controls = html.match(/<(?:button|input|select)\b[^>]*>/g) ?? [];
    expect(controls.length).toBeGreaterThan(0);
    for (const tag of controls) expect(tag).toContain(' disabled=""');
    expect(html).toContain('Order locked: read only.');
  });

  it('keeps a missing port visible and removable, without inventing a length', () => {
    const html = render({ points: ['a', 'gone', 'c'] });
    expect(html).toContain('Port no longer listed');
    expect(html).toContain('aria-label="Remove stop 2, gone"');
    expect(html).toMatch(/<dt>Full loop<\/dt><dd>not measurable<\/dd>/);
  });

  it('never writes a non-finite number into the page', () => {
    const broken: PatrolPort[] = [A, { ...B, x: Number.NaN }, { ...C, y: Number.POSITIVE_INFINITY }];
    const html = render({ period: Number.NaN }, { ports: broken });
    expect(html).not.toMatch(/NaN|Infinity|∞/);
    expect(countOf(html, /Position unknown/g)).toBe(2);
    expect(html).toContain('aria-invalid="true"');
  });

  it('draws stops sharing one position with a single grouped number', () => {
    const html = render({ points: ['a', 'twin'] }, { ports: [A, { ...A, id: 'twin' }] });
    expect(html).toContain('>1·2</text>');
    expect(countOf(html, /<circle\b/g)).toBe(2);
    expect(html).not.toContain('NaN');
  });

  it('handles an empty order and an empty port list', () => {
    const html = render({ points: [] }, { ports: [] });
    expect(html).toContain('No stop yet. Add at least two ports.');
    expect(html).toContain('No matching port');
    expect(html).toContain('No position to plot');
    expect(html).not.toContain('<line');
  });

  it('explains why a seventh stop cannot be added', () => {
    const ports = Array.from({ length: 8 }, (_, i) => ({ ...A, id: `p${i}`, x: i }));
    const html = render({ points: ports.slice(0, 6).map((port) => port.id) }, { ports });
    expect(html).toContain('All 6 stops are used.');
    expect(html).toMatch(/<button\b[^>]*aria-label="Add stop"[^>]*aria-disabled="true"/);
  });

  it('escapes port names', () => {
    const html = render({}, { ports: [{ ...A, name: '<img src=x>' }, B, C] });
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img src=x&gt;');
  });

  it('does not emit a value while rendering', () => {
    const onValue = vi.fn<(value: PatrolValue) => void>();
    renderToStaticMarkup(
      <PatrolEditor
        lang="en"
        ports={PORTS}
        value={order({ points: ['a', 'gone'], period: 900 })}
        onValue={onValue}
      />,
    );
    expect(onValue).not.toHaveBeenCalled();
  });
});
