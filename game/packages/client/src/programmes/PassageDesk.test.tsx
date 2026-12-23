/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
/** @verifies docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  FIELDS,
  PassageDesk,
  RoutePicker,
  StaleAlert,
  acceptChanges,
  assess,
  createDraft,
  editDraft,
  findNotices,
  findStale,
  formatTotal,
  parseDecimal,
  stockShortfall,
  tradeTotal,
  type Draft,
  type Field,
  type Language,
  type PassageDeskProps,
  type World,
} from './PassageDesk';

const WORLD: World = {
  home: 'Meridian',
  ports: [
    { id: 'kestrel', name: 'Kestrel', distance: 12.4 },
    { id: 'oro', name: 'Oro', distance: 30 },
  ],
  cargo: [
    { id: 'iron', name: 'Iron', amount: 120 },
    { id: 'ice', name: 'Ice', amount: 3 },
    { id: 'helium', name: 'Helium', amount: 9 },
  ],
  gates: [
    { id: 'north', port: 'kestrel', name: 'North Gate', resource: 'helium', toll: 2.5 },
    { id: 'old', port: 'kestrel', name: 'Old Gate', resource: null, toll: 0 },
    { id: 'far', port: 'oro', name: 'Far Gate', resource: 'ice', toll: 1 },
  ],
  capacity: 40,
};

const VALUES: Partial<Record<Field, string>> = {
  port: 'kestrel',
  period: '7',
  outResource: 'iron',
  outTons: '20.5',
  floor: '50',
  minimum: '3.25',
  backResource: 'ice',
  backTons: '10',
  maximum: '4.000001',
};

function compose(overrides: Partial<Record<Field, string>> = {}, world: World = WORLD): Draft {
  const values = { ...VALUES, ...overrides };
  return FIELDS.reduce((draft, field) => {
    const value = values[field];
    return value === undefined ? draft : editDraft(draft, field, value, world);
  }, createDraft(world));
}

const errorsOf = (overrides: Partial<Record<Field, string>>, world: World = WORLD) =>
  assess(compose(overrides, world), world, 'en').errors;

describe('parseDecimal', () => {
  it('reads plain decimals and ignores insignificant zeros', () => {
    expect(parseDecimal(' 12.345 ', 3, 'en')).toEqual({ value: 12.345, issue: null });
    expect(parseDecimal('1.50000', 3, 'en')).toEqual({ value: 1.5, issue: null });
  });

  it('accepts a decimal comma in French only', () => {
    expect(parseDecimal('1,5', 3, 'fr').value).toBe(1.5);
    expect(parseDecimal('1,500', 3, 'en').issue).toBe('number');
  });

  it.each(['-1', '+1', '1e3', '0x10', '1 000', '.5', '5.', 'NaN', 'Infinity', '1.2.3'])(
    'refuses %s',
    (raw) => {
      expect(parseDecimal(raw, 3, 'en').issue).toBe('number');
    },
  );

  it('names empty, overly precise and oversized values', () => {
    expect(parseDecimal('  ', 3, 'en').issue).toBe('required');
    expect(parseDecimal('1.0001', 3, 'en').issue).toBe('decimals');
    expect(parseDecimal('1000000000000', 3, 'en').issue).toBeNull();
    expect(parseDecimal('1000000000000.001', 3, 'en').issue).toBe('large');
  });
});

describe('exact amounts', () => {
  it('multiplies without floating point residue', () => {
    expect(tradeTotal(0.1, 0.2)).toBe(20_000_000n);
    expect(formatTotal(tradeTotal(0.1, 0.2), 'en')).toBe('0.02');
    expect(formatTotal(tradeTotal(0.001, 0.000001), 'fr')).toBe('0,000000001');
    expect(formatTotal(-tradeTotal(2, 1.5), 'en')).toBe('−3');
  });

  it('measures the stock missing above the floor', () => {
    expect(stockShortfall(0.3, 0.1, 0.2)).toBe(0);
    expect(stockShortfall(60, 20.5, 50)).toBe(10.5);
  });
});

describe('draft validation', () => {
  it('starts empty, on the direct route, with a 30% fuel threshold', () => {
    const draft = createDraft(WORLD);
    const { errors, order, stale } = assess(draft, WORLD, 'en');
    expect(draft.refill).toBe('30');
    expect(draft.gate).toBe('');
    expect(order).toBeNull();
    expect(stale).toEqual([]);
    expect(errors).toEqual({
      port: 'choose',
      period: 'required',
      outResource: 'choose',
      outTons: 'required',
      floor: 'required',
      minimum: 'required',
      backResource: 'choose',
      backTons: 'required',
      maximum: 'required',
    });
  });

  it('builds the exact direct order', () => {
    expect(assess(compose(), WORLD, 'en').order).toEqual({
      port: 'kestrel',
      period: 7,
      out: { resource: 'iron', tons: 20.5, floor: 50, minimum: 3.25 },
      back: { resource: 'ice', tons: 10, maximum: 4.000001 },
      gate: null,
      refillBelow: 30,
    });
  });

  it.each(['0', '366', '1.5', '-1', 'week'])('refuses a period of %s', (period) => {
    expect(errorsOf({ period }).period).toBe('range');
  });

  it.each(['1', '365'])('accepts a period of %s', (period) => {
    expect(errorsOf({ period }).period).toBeUndefined();
  });

  it('bounds the fuel threshold to whole percentages', () => {
    expect(assess(compose({ refill: '0' }), WORLD, 'en').order?.refillBelow).toBe(0);
    expect(assess(compose({ refill: '100' }), WORLD, 'en').order?.refillBelow).toBe(100);
    expect(errorsOf({ refill: '101' }).refill).toBe('range');
    expect(errorsOf({ refill: '30.5' }).refill).toBe('range');
  });

  it('requires positive loads and prices but allows a zero floor', () => {
    expect(errorsOf({ outTons: '0', backTons: '0', minimum: '0', maximum: '0', floor: '0' })).toEqual({
      outTons: 'positive',
      backTons: 'positive',
      minimum: 'positive',
      maximum: 'positive',
    });
  });

  it('limits tonnes to three decimals and prices to six', () => {
    expect(errorsOf({ outTons: '1.0001', floor: '1.0001', minimum: '1.0000001' })).toEqual({
      outTons: 'decimals',
      floor: 'decimals',
      minimum: 'decimals',
    });
    expect(errorsOf({ outTons: '1.001', maximum: '0.000001' })).toEqual({});
  });

  it('checks each leg against the hold, limit included', () => {
    expect(errorsOf({ outTons: '40', backTons: '40' })).toEqual({});
    expect(errorsOf({ outTons: '40.001', backTons: '41' })).toEqual({
      outTons: 'capacity',
      backTons: 'capacity',
    });
  });

  it('never accepts home as its own destination', () => {
    expect(errorsOf({}, { ...WORLD, home: 'kestrel' }).port).toBe('gone');
  });
});

describe('gate choice', () => {
  it('copies the exact quoted denomination with the explicit cap', () => {
    expect(assess(compose({ gate: 'north', tollCap: '2.75' }), WORLD, 'en').order?.gate).toEqual({
      id: 'north',
      resource: 'helium',
      tollCap: 2.75,
    });
  });

  it('requires a cap at a charging gate and none at a free one', () => {
    expect(errorsOf({ gate: 'north' }).tollCap).toBe('required');
    expect(errorsOf({ gate: 'north', tollCap: '2.5001' }).tollCap).toBe('decimals');
    expect(assess(compose({ gate: 'old' }), WORLD, 'en').order?.gate).toEqual({
      id: 'old',
      resource: null,
      tollCap: 0,
    });
  });

  it('refuses contradictory or unreadable quotes', () => {
    for (const quote of [
      { resource: null, toll: 2 },
      { resource: 'helium', toll: Number.NaN },
      { resource: '', toll: 1 },
    ]) {
      const world: World = {
        ...WORLD,
        gates: [{ id: 'north', port: 'kestrel', name: 'North Gate', ...quote }],
      };
      expect(errorsOf({ gate: 'north', tollCap: '5' }, world).gate).toBe('quote');
    }
  });

  it('drops the gate with its port, and the cap with its gate', () => {
    const draft = compose({ gate: 'north', tollCap: '3' });
    expect(editDraft(draft, 'port', 'oro', WORLD)).toMatchObject({ gate: '', tollCap: '' });
    expect(editDraft(draft, 'gate', 'old', WORLD).tollCap).toBe('');
  });
});

describe('stale choices', () => {
  const gated = compose({ gate: 'north', tollCap: '3' });
  const withGate = (change: Partial<World['gates'][number]>): World => ({
    ...WORLD,
    gates: WORLD.gates.map((gate) => (gate.id === 'north' ? { ...gate, ...change } : gate)),
  });

  it.each<[string, World, string[]]>([
    ['a closed port', { ...WORLD, ports: WORLD.ports.slice(1) }, ['port']],
    [
      'a new distance',
      { ...WORLD, ports: [{ id: 'kestrel', name: 'Kestrel', distance: 15 }] },
      ['distance'],
    ],
    ['withdrawn cargo', { ...WORLD, cargo: [] }, ['out', 'back']],
    ['a removed gate', { ...WORLD, gates: [] }, ['gate']],
    ['a gate serving another port', withGate({ port: 'oro' }), ['gate']],
    ['a new toll', withGate({ toll: 2.6 }), ['toll']],
    ['a new denomination', withGate({ resource: 'ice' }), ['denomination']],
    ['a new capacity', { ...WORLD, capacity: 60 }, ['capacity']],
  ])('blocks the review after %s', (_label, world, expected) => {
    expect(assess(gated, WORLD, 'en').order).not.toBeNull();
    expect(findStale(gated, world)).toEqual(expected);
    expect(assess(gated, world, 'en').order).toBeNull();
  });

  it('ignores reordered lists, unseen distance drift and moving home stock', () => {
    const world: World = {
      ...WORLD,
      ports: [...WORLD.ports].reverse().map((port) => ({ ...port, distance: port.distance + 0.001 })),
      cargo: WORLD.cargo.map((entry) => ({ ...entry, amount: entry.amount + 1 })),
    };
    expect(findStale(gated, world)).toEqual([]);
  });

  it('keeps a still meaningful cap when a new toll is accepted', () => {
    const world = withGate({ toll: 2.6 });
    const accepted = acceptChanges(gated, world);
    expect(findStale(accepted, world)).toEqual([]);
    expect(assess(accepted, world, 'en').order?.gate?.tollCap).toBe(3);
  });

  it('never converts a cap to a new denomination', () => {
    const world = withGate({ resource: 'ice' });
    const accepted = acceptChanges(gated, world);
    expect(accepted.tollCap).toBe('');
    expect(assess(accepted, world, 'en').errors.tollCap).toBe('required');
    expect(assess(editDraft(accepted, 'tollCap', '4', world), world, 'en').order?.gate).toEqual({
      id: 'north',
      resource: 'ice',
      tollCap: 4,
    });
  });

  it('cannot accept away a missing port or a load above a reduced hold', () => {
    const closed: World = { ...WORLD, ports: [] };
    expect(findStale(acceptChanges(gated, closed), closed)).toEqual(['port']);
    const smaller: World = { ...WORLD, capacity: 15 };
    expect(assess(acceptChanges(gated, smaller), smaller, 'en').errors.outTons).toBe('capacity');
  });

  it('judges the first load against the capacity visible when it is typed', () => {
    const larger: World = { ...WORLD, capacity: 60 };
    const empty = createDraft(WORLD);
    expect(findStale(empty, larger)).toEqual([]);
    expect(findStale(editDraft(empty, 'outTons', '5', larger), larger)).toEqual([]);
  });
});

describe('notices', () => {
  const noticesOf = (overrides: Partial<Record<Field, string>>) => {
    const draft = compose(overrides);
    const assessment = assess(draft, WORLD, 'en');
    expect(assessment.order).not.toBeNull();
    return findNotices(draft, WORLD, assessment);
  };

  it('stays quiet when stock and proceeds cover the voyage', () => {
    expect(noticesOf({})).toEqual([]);
  });

  it('informs without blocking the review', () => {
    expect(noticesOf({ floor: '100' })).toEqual(['stock']);
    expect(noticesOf({ maximum: '50' })).toEqual(['coverage']);
    expect(noticesOf({ gate: 'north', tollCap: '2' })).toEqual(['tollCap']);
    expect(noticesOf({ backResource: 'iron' })).toEqual(['sameCargo']);
  });
});

describe('server markup', () => {
  const render = (overrides: Partial<PassageDeskProps> = {}) => {
    const onReview = vi.fn();
    const onCancel = vi.fn();
    const html = renderToStaticMarkup(
      <PassageDesk
        {...WORLD}
        language="en"
        busy={false}
        onReview={onReview}
        onCancel={onCancel}
        {...overrides}
      />,
    );
    expect(onReview).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
    return html;
  };
  const attributes = (html: string, name: string) =>
    [...html.matchAll(new RegExp(`\\s${name}="([^"]*)"`, 'g'))].map((match) => match[1] ?? '');
  const expectSoundReferences = (html: string) => {
    const ids = attributes(html, 'id');
    expect(new Set(ids).size).toBe(ids.length);
    const references = ['for', 'aria-labelledby', 'aria-describedby']
      .flatMap((name) => attributes(html, name))
      .flatMap((value) => value.split(' '));
    expect(references.length).toBeGreaterThan(0);
    for (const reference of references) expect(ids).toContain(reference);
  };

  it.each<Language>(['en', 'fr'])('resolves every label and description in %s', (language) => {
    const html = render({ language });
    expectSoundReferences(html);
    expect(html).toContain(`lang="${language}"`);
    const labels = attributes(html, 'for');
    const controls = [...html.matchAll(/<(?:input|select)\b[^>]*>/g)].map((match) => match[0]);
    for (const control of controls.filter((tag) => !tag.includes('type="radio"'))) {
      expect(labels).toContain(attributes(control, 'id')[0]);
    }
  });

  it('opens calmly and states the no-credit rule in both languages', () => {
    const english = render();
    expect(english).not.toContain('aria-invalid');
    expect(english).not.toContain('role="alert"');
    expect(english).toContain('There is no credit and no advance.');
    expect(english).toContain('aria-valuetext="30%"');
    const french = render({ language: 'fr' });
    expect(french).toContain('Ni crédit, ni avance.');
    expect(french).not.toContain('Trading port');
  });

  it('locks the fields but keeps the buttons reachable while busy', () => {
    const html = render({ busy: true });
    expect(html).toContain('aria-busy="true"');
    expect(html).toMatch(/<fieldset[^>]*class="pd-body"[^>]*disabled=""/);
    expect(html).toContain('aria-disabled="true"');
    expect(html).not.toMatch(/<button[^>]*\sdisabled=""/);
  });

  it('announces and escapes the parent error', () => {
    const html = render({ error: 'Port <closed>' });
    expect(html).toMatch(/role="alert"[^>]*>Port &lt;closed&gt;/);
  });

  it('presents routes as one named radio group with explicit tolls', () => {
    const html = renderToStaticMarkup(
      <RoutePicker
        id="route"
        language="en"
        world={WORLD}
        draft={compose({ gate: 'north' })}
        message="Problem"
        onChoose={vi.fn()}
      />,
    );
    expectSoundReferences(html);
    expect(html).toContain('role="radiogroup"');
    expect(html.match(/type="radio"/g)).toHaveLength(3);
    expect(html.match(/checked=""/g)).toHaveLength(1);
    expect(html).toContain('Toll: 2.5 Helium per passage');
    expect(html).toContain('<small>free passage</small>');
    expect(html).toContain('still fly the approach');
    expect(html).not.toContain('Far Gate');
  });

  it('describes changes and offers acceptance only where it can help', () => {
    const draft = compose({ gate: 'north', tollCap: '3' });
    const alert = (world: World) =>
      renderToStaticMarkup(
        <StaleAlert
          id="stale"
          language="en"
          world={world}
          draft={draft}
          stale={findStale(draft, world)}
          onAccept={vi.fn()}
        />,
      );
    expect(alert(WORLD)).toBe('');
    const resized = alert({ ...WORLD, capacity: 60 });
    expectSoundReferences(resized);
    expect(resized).toContain('role="alert"');
    expect(resized).toContain('Hold capacity: 40 t, now 60 t.');
    expect(resized).toContain('<button');
    const closed = alert({ ...WORLD, ports: [] });
    expect(closed).toContain('Kestrel is no longer open');
    expect(closed).not.toContain('<button');
  });
});
