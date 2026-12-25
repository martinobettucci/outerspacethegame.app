/** @spec docs/BACKLOG.md#O2-15 | docs/FLEET_INSTRUCTIONS.md §1–3 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/DAT.md §14.12 | docs/MANUAL_PLAN.md §10.8 */
/** @verifies docs/BACKLOG.md#O2-15 | docs/FLEET_INSTRUCTIONS.md §1–3 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/DAT.md §14.12 | docs/MANUAL_PLAN.md §10.8 */
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  INITIAL_STATE,
  ReviewSheet,
  ShuttleEditor,
  assess,
  cautionsFor,
  formatDistance,
  formatTons,
  isInFlight,
  parseAmount,
  parsePeriod,
  reduceEditor,
  signableOrder,
  type Draft,
  type EditorState,
  type Review,
  type RouteOrder,
  type World,
} from './ShuttleEditor';

const WORLD: World = {
  home: { id: 'terra', name: 'Terra' },
  ports: [
    { id: 'terra', name: 'Terra', distance: 0 },
    { id: 'vesta', name: 'Vesta', distance: 4.25 },
    { id: 'juno', name: 'Juno', distance: 9 },
  ],
  cargo: [
    { id: 'iron', name: 'Iron', amount: 100 },
    { id: 'ice', name: 'Ice', amount: 0 },
    { id: 'silk', name: 'Silk', amount: 3 },
  ],
  free: 20,
};

const DRAFT: Draft = {
  ...INITIAL_STATE.draft,
  receiver: 'vesta',
  period: '10',
  resource: 'iron',
  tons: '5.5',
  floor: '40',
};

const ORDER: RouteOrder = {
  origin: 'terra',
  receiver: 'vesta',
  period: 10,
  resource: 'iron',
  tons: 5.5,
  floor: 40,
  back: null,
};

const BACK = { back: true, backResource: 'ice', backTons: '2', backFloor: '1.125' };

const problemsOf = (changes: Partial<Draft>, world: World = WORLD) =>
  assess({ ...DRAFT, ...changes }, world, 'en').problems;

function reviewed(changes: Partial<Draft> = {}): EditorState & { review: Review } {
  const state = reduceEditor(
    { ...INITIAL_STATE, draft: { ...DRAFT, ...changes } },
    { type: 'review', world: WORLD, language: 'en' },
  );
  if (!state.review) throw new Error('The fixture must be reviewable');
  return { ...state, review: state.review };
}

/** Visible text, with every kind of space reduced to a plain one. */
const textOf = (markup: string) => markup.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('numbers', () => {
  it('reads up to three decimals', () => {
    expect(parseAmount('12', 'en')).toBe(12);
    expect(parseAmount(' 0.125 ', 'en')).toBe(0.125);
    expect(parseAmount('0', 'en')).toBe(0);
  });

  it.each(['', '-1', '+1', '1.2345', '1e3', '.5', '1.', '1 000', 'NaN', 'Infinity', '0x10'])(
    'refuses %j',
    (text) => {
      expect(parseAmount(text, 'en')).toBeNull();
      expect(parseAmount(text, 'fr')).toBeNull();
    },
  );

  it('takes the comma as a decimal mark in French only', () => {
    expect(parseAmount('1,5', 'fr')).toBe(1.5);
    expect(parseAmount('1.5', 'fr')).toBe(1.5);
    expect(parseAmount('1,500', 'en')).toBeNull();
  });

  it('keeps the cycle to whole days from 1 to 365', () => {
    expect(parsePeriod('1')).toBe(1);
    expect(parsePeriod('365')).toBe(365);
    for (const text of ['', '0', '366', '1.5', '-3', '1000']) {
      expect(parsePeriod(text)).toBeNull();
    }
  });

  it('formats for each language without overstating', () => {
    expect(formatTons(1234.5, 'en').replace(/\s/g, ' ')).toBe('1,234.5 T');
    expect(formatTons(1234.5, 'fr').replace(/\s/g, ' ')).toBe('1 234,5 T');
    expect(formatTons(1.9999, 'en').replace(/\s/g, ' ')).toBe('1.999 T');
    expect(formatTons(1.005, 'en').replace(/\s/g, ' ')).toBe('1.005 T');
    expect(formatTons(Number.NaN, 'en').replace(/\s/g, ' ')).toBe('0 T');
    expect(formatDistance(4.25, 'fr')).toBe('4,25');
    expect(formatDistance(Number.NaN, 'en')).toBe('—');
  });
});

describe('assess', () => {
  it('builds the exact order', () => {
    expect(assess(DRAFT, WORLD, 'en')).toEqual({ order: ORDER, problems: {} });
  });

  it('adds return cargo only when asked', () => {
    expect(assess({ ...DRAFT, ...BACK }, WORLD, 'en').order?.back).toEqual({
      resource: 'ice',
      tons: 2,
      floor: 1.125,
    });
    expect(assess({ ...DRAFT, ...BACK, back: false }, WORLD, 'en').order?.back).toBeNull();
    expect(problemsOf({ back: false, backTons: 'nonsense' })).toEqual({});
  });

  it('refuses an empty, identical or unknown destination', () => {
    expect(problemsOf({ receiver: '' })).toEqual({ receiver: 'pickPort' });
    expect(problemsOf({ receiver: 'terra' })).toEqual({ receiver: 'samePort' });
    expect(problemsOf({ receiver: 'ceres' })).toEqual({ receiver: 'unknownPort' });
    expect(problemsOf({ receiver: '' }, { ...WORLD, ports: [] })).toEqual({ receiver: 'noPort' });
  });

  it('refuses a missing or unknown good, both ways', () => {
    expect(problemsOf({ resource: '' })).toEqual({ resource: 'pickGood' });
    expect(problemsOf({ resource: 'spice' })).toEqual({ resource: 'unknownGood' });
    expect(problemsOf({ ...BACK, backResource: 'spice' })).toEqual({
      backResource: 'unknownGood',
    });
  });

  it('refuses impossible quantities, both ways', () => {
    expect(problemsOf({ tons: '' })).toEqual({ tons: 'amount' });
    expect(problemsOf({ tons: '0.000' })).toEqual({ tons: 'zero' });
    expect(problemsOf({ tons: '20.001' })).toEqual({ tons: 'overHold' });
    expect(problemsOf({ floor: '-1' })).toEqual({ floor: 'reserve' });
    expect(problemsOf({ period: '400' })).toEqual({ period: 'period' });
    expect(problemsOf({ ...BACK, backTons: '21', backFloor: '' })).toEqual({
      backTons: 'overHold',
      backFloor: 'reserve',
    });
  });

  it('fills the hold exactly, but never an unusable one', () => {
    expect(problemsOf({ tons: '20' })).toEqual({});
    expect(problemsOf({ tons: '0.3' }, { ...WORLD, free: 0.1 + 0.2 })).toEqual({});
    for (const free of [0, -4, Number.NaN]) {
      expect(problemsOf({}, { ...WORLD, free })).toEqual({ tons: 'holdFull' });
    }
  });

  it('gives no order while anything is wrong', () => {
    expect(assess({ ...DRAFT, floor: '1.2345' }, WORLD, 'en').order).toBeNull();
    expect(assess({ ...DRAFT, ...BACK, backTons: '' }, WORLD, 'en').order).toBeNull();
  });
});

describe('cautions', () => {
  it('warns when stock above the reserve does not cover the load', () => {
    expect(cautionsFor(ORDER, WORLD)).toEqual([]);
    expect(cautionsFor({ ...ORDER, floor: 94.5 }, WORLD)).toEqual([]);
    expect(cautionsFor({ ...ORDER, floor: 94.501 }, WORLD)).toEqual(['short']);
  });

  it('warns when the same good travels both ways', () => {
    const back = { resource: 'iron', tons: 1, floor: 0 };
    expect(cautionsFor({ ...ORDER, back }, WORLD)).toEqual(['sameGood']);
  });
});

describe('review state', () => {
  it('does not review an invalid draft, and marks its fields', () => {
    const state = reduceEditor(INITIAL_STATE, { type: 'review', world: WORLD, language: 'en' });
    expect(state.review).toBeNull();
    expect(state.touched.receiver).toBe(true);
    expect(state.touched.tons).toBe(true);
  });

  it('records the exact order, unsent', () => {
    const { review } = reviewed();
    expect(review.order).toEqual(ORDER);
    expect(review.sent).toBe(false);
  });

  it('drops the review on any edit', () => {
    const state = reviewed();
    const edited = reduceEditor(state, { type: 'edit', field: 'tons', value: '6' });
    expect(edited.review).toBeNull();
    expect(edited.draft.tons).toBe('6');
    expect(state.draft.tons).toBe('5.5');
    expect(reduceEditor(state, { type: 'back', on: true }).review).toBeNull();
  });

  it('keeps the draft when amending', () => {
    const state = reduceEditor(reviewed(), { type: 'amend' });
    expect(state.review).toBeNull();
    expect(state.stale).toBe(false);
    expect(state.draft).toEqual(DRAFT);
  });

  const changes: [string, World][] = [
    ['source', { ...WORLD, home: { id: 'luna', name: 'Luna' } }],
    ['stock', { ...WORLD, cargo: [{ id: 'iron', name: 'Iron', amount: 99 }] }],
    ['good', { ...WORLD, cargo: [] }],
    ['hold', { ...WORLD, free: 19 }],
    ['distance', { ...WORLD, ports: [{ id: 'vesta', name: 'Vesta', distance: 5 }] }],
    ['destination', { ...WORLD, ports: [] }],
  ];

  it.each(changes)('withdraws the review for good when the %s changes', (_name, world) => {
    const state = reviewed();
    expect(signableOrder(state.review, world, false)).toBeNull();
    const synced = reduceEditor(state, { type: 'sync', world });
    expect(synced.review).toBeNull();
    expect(synced.stale).toBe(true);
    expect(reduceEditor(synced, { type: 'sync', world: WORLD }).review).toBeNull();
  });

  it('ignores goods and worlds foreign to the order', () => {
    const state = reviewed();
    const world: World = {
      ...WORLD,
      ports: WORLD.ports.filter((port) => port.id !== 'juno'),
      cargo: WORLD.cargo.map((good) => (good.id === 'silk' ? { ...good, amount: 8 } : good)),
    };
    expect(reduceEditor(state, { type: 'sync', world })).toBe(state);
  });

  it('withdraws the review when the return good disappears', () => {
    const state = reviewed(BACK);
    const world = { ...WORLD, cargo: WORLD.cargo.filter((good) => good.id !== 'ice') };
    expect(reduceEditor(state, { type: 'sync', world }).review).toBeNull();
  });
});

describe('signing', () => {
  it('needs a current review and an idle ship', () => {
    const { review } = reviewed();
    expect(signableOrder(null, WORLD, false)).toBeNull();
    expect(signableOrder(review, WORLD, true)).toBeNull();
    expect(signableOrder(review, WORLD, false)).toEqual(ORDER);
  });

  it('refuses a second signature until the first has failed', () => {
    const { review } = reduceEditor(reviewed(), { type: 'sent' });
    if (!review) throw new Error('Sending must keep the review');
    expect(isInFlight(review, true)).toBe(true);
    expect(signableOrder(review, WORLD, false)).toBeNull();
    expect(signableOrder(review, WORLD, true, 'Refused')).toBeNull();
    expect(signableOrder(review, WORLD, false, 'Refused')).toEqual(ORDER);
  });
});

describe('ShuttleEditor markup', () => {
  const render = (props: Partial<React.ComponentProps<typeof ShuttleEditor>> = {}) =>
    renderToStaticMarkup(
      <ShuttleEditor
        {...WORLD}
        busy={false}
        language="en"
        sign={() => undefined}
        close={() => undefined}
        {...props}
      />,
    );

  it('opens on a form that can neither sign nor be reviewed yet', () => {
    const sign = vi.fn();
    const forecast = vi.fn(() => 'Outlook');
    const markup = render({ sign, forecast });
    expect(markup).toContain('class="haul-programme"');
    expect(markup.match(/<button[^>]*type="submit"[^>]*>/)?.[0]).toContain('disabled=""');
    expect(textOf(markup)).toContain('Choose a destination.');
    expect(textOf(markup)).not.toContain(' Sign ');
    expect(sign).not.toHaveBeenCalled();
    expect(forecast).not.toHaveBeenCalled();
  });

  it('labels every field and leaves return cargo off', () => {
    const markup = render();
    const ids = [...markup.matchAll(/<(?:input|select)[^>]*?\sid="([^"]+)"/g)].map(
      (match) => match[1] ?? '',
    );
    expect(ids).toHaveLength(6);
    for (const id of ids) expect(markup).toContain(`for="${id}"`);
    expect(markup.match(/<input[^>]*type="checkbox"[^>]*>/)?.[0]).not.toContain('checked');
  });

  it('disables the departure world as a destination', () => {
    const option = (id: string) => render().match(new RegExp(`<option[^>]*value="${id}"[^>]*>`))?.[0];
    expect(option('terra')).toContain('disabled');
    expect(option('vesta')).toBeDefined();
    expect(option('vesta')).not.toContain('disabled');
  });

  it('speaks French throughout', () => {
    const markup = render({ language: 'fr' });
    const text = textOf(markup);
    expect(markup).toContain('lang="fr"');
    expect(markup).toContain('aria-label="Fermer"');
    for (const words of ['Ordre de navette', 'Ramener du fret', 'Soute libre : 20 T', 'Relire']) {
      expect(text).toContain(words);
    }
    expect(text).not.toContain('Shuttle order');
  });

  it('announces an error as an alert', () => {
    expect(render()).not.toContain('role="alert"');
    expect(render({ error: 'Refused by the port' })).toMatch(/role="alert"[^>]*>Refused by the port</);
  });
});

describe('ReviewSheet markup', () => {
  const render = (props: Partial<React.ComponentProps<typeof ReviewSheet>> = {}) =>
    renderToStaticMarkup(
      <ReviewSheet
        order={ORDER}
        world={WORLD}
        language="en"
        locked={false}
        busy={false}
        sign={() => undefined}
        amend={() => undefined}
        {...props}
      />,
    );

  it('states the whole order', () => {
    const text = textOf(render());
    for (const words of [
      'Terra to Vesta',
      'Distance 4.25',
      'Every 10 days',
      '5.5 T · Iron',
      'Reserve on Terra 40 T',
      'Return Empty',
      'Nothing is sent until you sign.',
    ]) {
      expect(text).toContain(words);
    }
  });

  it('states return cargo and its reserve in French', () => {
    const back = { resource: 'ice', tons: 2, floor: 1.125 };
    const text = textOf(render({ language: 'fr', order: { ...ORDER, period: 1, back } }));
    expect(text).toContain('Terra vers Vesta');
    expect(text).toContain('Chaque jour');
    expect(text).toContain('2 T · Ice');
    expect(text).toContain('Réserve sur Vesta 1,125 T');
  });

  it('gives the caller the reviewed order to forecast', () => {
    const forecast = vi.fn((order: RouteOrder) => <em>{`Arrives with ${order.tons}`}</em>);
    expect(render({ forecast })).toContain('<em>Arrives with 5.5</em>');
    expect(forecast).toHaveBeenCalledWith(ORDER);
    expect(render({ forecast: () => null })).not.toContain('haul-forecast');
  });

  it('cautions about a stock shortfall', () => {
    const text = textOf(render({ order: { ...ORDER, floor: 98 } }));
    expect(text).toContain('Stock is 100 T: 2 T above the reserve, for a load of 5.5 T.');
  });

  it('marks signing as unavailable while locked', () => {
    expect(render()).not.toContain('aria-disabled');
    expect(render({ locked: true })).toContain('aria-disabled="true"');
  });

  it('never signs by rendering', () => {
    const sign = vi.fn();
    render({ sign });
    expect(sign).not.toHaveBeenCalled();
  });
});
