/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
/** @verifies docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  ConvoyDesk,
  ConvoyForm,
  EMPTY_DRAFT,
  composeOrder,
  legDistance,
  moveItem,
  parseDays,
  parseDecimal,
  pointStatus,
  recordStatus,
  transferNow,
  usableRecords,
} from './ConvoyDesk';
import type { Composition, ConvoyDeskProps, Draft, Issue, LiveRecords, Location } from './ConvoyDesk';

const ship: Location = { id: 'ship', name: 'Asterion', x: 0, y: 0 };
const veyra: Location = { id: 'p1', name: 'Veyra', x: 3, y: 4 };
const kesh: Location = { id: 'p2', name: 'Kesh', x: 3, y: 16 };
const orun: Location = { id: 'p3', name: 'Orun', x: 8, y: 16 };
const live: LiveRecords = {
  ports: [veyra, kesh, orun],
  leaders: [{ id: 'l1', name: 'Meridian' }],
  cargo: [{ id: 'fuel', name: 'Fuel', amount: 12.5 }],
};

const patrol: Draft = { ...EMPTY_DRAFT, points: [veyra, kesh], patrolDays: '4', engage: 'retaliate' };
const escort: Draft = {
  ...EMPTY_DRAFT,
  mode: 'escort',
  leader: { id: 'l1', name: 'Meridian' },
  retaliate: true,
};
const support: Draft = {
  ...EMPTY_DRAFT,
  mode: 'support',
  leader: { id: 'l1', name: 'Meridian' },
  resource: { id: 'fuel', name: 'Fuel' },
  limit: '10.125',
  floor: '5',
  supportDays: '30',
};

function issuesOf(result: Composition): Issue[] {
  return result.ok ? [] : result.issues;
}

function propsWith(change: Partial<ConvoyDeskProps> = {}): ConvoyDeskProps {
  return { language: 'en', ship, ...live, busy: false, onReview: () => {}, onCancel: () => {}, ...change };
}

function markup(draft: Draft, change: Partial<ConvoyDeskProps> = {}): string {
  return renderToStaticMarkup(<ConvoyForm {...propsWith(change)} initial={draft} />);
}

/** Opening tags of one element type, for attribute checks that ignore attribute order. */
function tags(html: string, name: string): string[] {
  return html.match(new RegExp(`<${name}\\b[^>]*>`, 'g')) ?? [];
}

describe('number entry', () => {
  it.each([
    ['1', 1],
    ['365', 365],
    [' 30 ', 30],
  ])('accepts %j as days', (text, days) => {
    expect(parseDays(text)).toBe(days);
  });

  it.each(['', '0', '366', '1.5', '-2', '1e2', 'ten'])('rejects %j as days', (text) => {
    expect(parseDays(text)).toBeNull();
  });

  it('accepts at most three decimals', () => {
    expect(parseDecimal('0.001', 'en')).toBe(0.001);
    expect(parseDecimal('0.0001', 'en')).toBeNull();
  });

  it('treats the comma as a decimal mark in French only', () => {
    expect(parseDecimal('2,125', 'fr')).toBe(2.125);
    expect(parseDecimal('2.125', 'fr')).toBe(2.125);
    expect(parseDecimal('1,000', 'en')).toBeNull();
  });

  it.each(['', '-1', '+1', '1e3', 'Infinity', '1.', '1 000'])('rejects %j as an amount', (text) => {
    expect(parseDecimal(text, 'en')).toBeNull();
    expect(parseDecimal(text, 'fr')).toBeNull();
  });
});

describe('route helpers', () => {
  it('measures straight-line distance', () => {
    expect(legDistance(ship, veyra)).toBe(5);
    expect(legDistance(kesh, veyra)).toBe(12);
  });

  it('moves an item without changing the source', () => {
    const source = ['a', 'b', 'c'];
    expect(moveItem(source, 2, 0)).toEqual(['c', 'a', 'b']);
    expect(moveItem(source, 0, 1)).toEqual(['b', 'a', 'c']);
    expect(source).toEqual(['a', 'b', 'c']);
  });

  it('leaves the order alone when a move is out of range', () => {
    expect(moveItem(['a', 'b'], 0, -1)).toEqual(['a', 'b']);
    expect(moveItem(['a', 'b'], 1, 2)).toEqual(['a', 'b']);
  });
});

describe('record freshness', () => {
  it('separates each kind of change', () => {
    expect(pointStatus(veyra, { ...veyra })).toBe('current');
    expect(pointStatus(veyra, undefined)).toBe('gone');
    expect(pointStatus(veyra, { ...veyra, name: 'New Veyra' })).toBe('renamed');
    expect(pointStatus(veyra, { ...veyra, y: 5 })).toBe('moved');
    expect(pointStatus(veyra, { ...veyra, name: 'New Veyra', x: 9 })).toBe('changed');
  });

  it('ignores extra fields on named records', () => {
    const richer = { id: 'l1', name: 'Meridian', x: 5, y: 6 };
    expect(recordStatus({ id: 'l1', name: 'Meridian' }, richer)).toBe('current');
    expect(
      recordStatus(
        { id: 'l1', name: 'Meridian', display: 'Meridian · 1 pc' },
        { id: 'l1', name: 'Meridian', display: 'Meridian · 5 pc' },
      ),
    ).toBe('current');
  });

  it('drops the ship itself, empty cargo and points without a real position', () => {
    const usable = usableRecords(ship, {
      ports: [veyra, { ...kesh, x: Number.NaN }],
      leaders: [
        { id: 'ship', name: 'Asterion' },
        { id: 'l1', name: 'Meridian' },
      ],
      cargo: [
        { id: 'fuel', name: 'Fuel', amount: 1 },
        { id: 'ore', name: 'Ore', amount: 0 },
        { id: 'ice', name: 'Ice', amount: Number.NaN },
      ],
    });
    expect(usable.ports.map((port) => port.id)).toEqual(['p1']);
    expect(usable.leaders.map((leader) => leader.id)).toEqual(['l1']);
    expect(usable.cargo.map((item) => item.id)).toEqual(['fuel']);
  });
});

describe('transferNow', () => {
  it('respects both the cap and the reserve', () => {
    expect(transferNow(100, 20, 5)).toBe(20);
    expect(transferNow(12.5, 20, 5)).toBe(7.5);
    expect(transferNow(4, 20, 5)).toBe(0);
  });

  it('avoids binary rounding residue', () => {
    expect(transferNow(0.3, 1, 0.1)).toBe(0.2);
    expect(transferNow(1.005, 5, 0)).toBe(1.005);
  });
});

describe('composeOrder', () => {
  it('builds a patrol in route order from copies', () => {
    const result = composeOrder({ ...patrol, points: [kesh, veyra] }, live, 'en');
    expect(result).toEqual({
      ok: true,
      plan: { kind: 'patrol', points: [kesh, veyra], days: 4, engage: 'retaliate' },
    });
    if (result.ok && result.plan.kind === 'patrol') expect(result.plan.points[0]).not.toBe(kesh);
  });

  it('builds an escort and a support order with record ids', () => {
    expect(composeOrder(escort, live, 'en')).toEqual({
      ok: true,
      plan: { kind: 'escort', leader: 'l1', retaliate: true },
    });
    expect(composeOrder(support, live, 'en')).toEqual({
      ok: true,
      plan: { kind: 'support', leader: 'l1', resource: 'fuel', limit: 10.125, floor: 5, days: 30 },
    });
  });

  it('enforces two to six unique points', () => {
    const many = Array.from(
      { length: 7 },
      (_, i): Location => ({ id: `n${i}`, name: `N${i}`, x: i, y: 0 }),
    );
    const wide = { ...live, ports: many };
    expect(issuesOf(composeOrder({ ...patrol, points: [veyra] }, live, 'en'))).toEqual([
      { field: 'points', code: 'tooFew' },
    ]);
    expect(composeOrder({ ...patrol, points: many.slice(0, 6) }, wide, 'en').ok).toBe(true);
    expect(issuesOf(composeOrder({ ...patrol, points: many }, wide, 'en'))).toEqual([
      { field: 'points', code: 'tooMany' },
    ]);
    expect(issuesOf(composeOrder({ ...patrol, points: [veyra, veyra] }, live, 'en'))).toEqual([
      { field: 'points', code: 'duplicate' },
    ]);
  });

  it('points to the exact stop that changed', () => {
    const shifted = { ...live, ports: [veyra, { ...kesh, x: 99 }] };
    expect(issuesOf(composeOrder(patrol, shifted, 'en'))).toEqual([
      { field: 'points', code: 'moved', index: 1 },
    ]);
  });

  it('rejects renamed leaders and cargo that is gone', () => {
    const changed = { ...live, leaders: [{ id: 'l1', name: 'Halcyon' }], cargo: [] };
    expect(issuesOf(composeOrder(support, changed, 'en'))).toEqual([
      { field: 'leader', code: 'renamed' },
      { field: 'resource', code: 'gone' },
    ]);
  });

  it('lists support problems in reading order', () => {
    const blank: Draft = { ...EMPTY_DRAFT, mode: 'support', limit: '0', floor: '-1', supportDays: '400' };
    expect(issuesOf(composeOrder(blank, live, 'en')).map((issue) => issue.field)).toEqual([
      'leader',
      'resource',
      'limit',
      'floor',
      'supportDays',
    ]);
  });

  it('ignores unfinished work kept in another mode', () => {
    expect(composeOrder({ ...escort, limit: 'oops', points: [veyra] }, live, 'en').ok).toBe(true);
  });
});

describe('server markup', () => {
  it('opens on an incomplete patrol without premature errors or callbacks', () => {
    const onReview = vi.fn();
    const onCancel = vi.fn();
    const html = renderToStaticMarkup(<ConvoyDesk {...propsWith({ onReview, onCancel })} />);
    expect(html).toContain('Asterion');
    expect(html).toContain('Incomplete');
    expect(html).toContain('Nothing is signed here.');
    expect(html).not.toContain('Add at least two points.');
    expect(html).not.toContain('aria-invalid="true"');
    expect(onReview).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('renders French copy and declares its language', () => {
    const html = renderToStaticMarkup(<ConvoyDesk {...propsWith({ language: 'fr' })} />);
    expect(html).toContain('lang="fr"');
    expect(html).toContain('Pupitre de convoi');
    expect(html).toContain('Préparer la relecture');
  });

  it('labels the approach, each next leg and the return', () => {
    const html = markup({ ...patrol, points: [veyra, kesh, orun] });
    expect(html).toContain('From the ship to Veyra: 5 units');
    expect(html).toContain('Next, Kesh: 12 units');
    expect(html).toContain('Next, Orun: 5 units');
    expect(html).toContain('Back to Veyra: 13 units');
    expect(html).toContain('Full loop: 30 units');
    expect(html).toContain('Ready to review');
  });

  it('names every reorder button and marks the ends unavailable', () => {
    const buttons = tags(markup(patrol), 'button');
    const named = (label: string) => buttons.find((tag) => tag.includes(`aria-label="${label}"`)) ?? '';
    expect(named('Move Veyra earlier')).toContain('aria-disabled="true"');
    expect(named('Move Veyra later')).toContain('aria-disabled="false"');
    expect(named('Move Kesh later')).toContain('aria-disabled="true"');
    expect(named('Remove Kesh')).not.toBe('');
  });

  it('keeps a changed stop visible and withholds its distance', () => {
    const html = markup(patrol, { ports: [veyra, { ...kesh, x: 99 }] });
    expect(html).toContain('Kesh has moved since you chose it.');
    expect(html).toContain('Use current details for Kesh');
    expect(html).toContain('Records changed');
    expect(html).not.toContain('Next, Kesh:');
    expect(html).not.toContain('Full loop:');
  });

  it('keeps a missing leader selected and explains it', () => {
    const html = markup(escort, { leaders: [] });
    expect(html).toContain('Meridian (unavailable)');
    expect(html).toContain('Meridian is no longer available.');
    expect(tags(html, 'select')[0]).toContain('aria-invalid="true"');
  });

  it('states the support terms and what current stock allows', () => {
    const html = markup(support);
    expect(html).toContain('Fuel (12.5 aboard)');
    expect(html).toContain('up to 10.125 every 30 game days');
    expect(html).toContain('The most available before flight is 7.5.');
    expect(markup({ ...support, floor: '50' })).toContain('nothing would be transferred');
  });

  it('locks editing while busy but leaves cancel available', () => {
    const html = markup(patrol, { busy: true });
    expect(html).toContain('aria-busy="true"');
    expect(tags(html, 'fieldset')[0]).toContain('disabled=""');
    const submit = tags(html, 'button').find((tag) => tag.includes('type="submit"')) ?? '';
    expect(submit).toContain('aria-disabled="true"');
    const footer = html.slice(html.indexOf('<footer'));
    expect(tags(footer, 'button')[0]).not.toContain('disabled');
  });

  it('announces a parent error and escapes its text', () => {
    const html = markup(patrol, { error: 'Link lost <retry>' });
    expect(html).toContain('role="alert"');
    expect(html).toContain('Link lost &lt;retry&gt;');
    expect(html).toContain('Veyra');
  });

  it.each([
    ['patrol', patrol],
    ['escort', escort],
    ['support', support],
  ] as const)('resolves every label and description reference in %s mode', (_name, draft) => {
    const html = markup(draft, { ports: [veyra], leaders: [{ id: 'l1', name: 'Halcyon' }] });
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1] ?? '');
    const references = [...html.matchAll(/\s(?:for|aria-describedby|aria-labelledby)="([^"]+)"/g)].flatMap(
      (match) => (match[1] ?? '').split(' '),
    );
    expect(new Set(ids).size).toBe(ids.length);
    expect(references.length).toBeGreaterThan(0);
    for (const reference of references) expect(ids).toContain(reference);
  });
});
