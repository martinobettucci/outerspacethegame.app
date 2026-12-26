/** @verifies docs/BACKLOG.md#O5-24 | docs/OPTIONAL_SERVICES.md §7.7 | docs/DESIGN_SYSTEM_APP.md §14.121 | docs/MANUAL_PLAN.md §10.102 */
/** @verifies docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  CommandDock,
  CustodyCounter,
  INITIAL_STATE,
  PAGE,
  RecordSheet,
  ReviewSheet,
  canSubmit,
  commandFor,
  filterHoldings,
  formatSpan,
  isPending,
  messageFor,
  packingProgress,
  reconcile,
  reduce,
  staleReason,
  submitReview,
} from './CustodyCounter';
import type {
  CounterEvent,
  CounterState,
  Desk,
  Drawer,
  Holding,
  Lang,
  Phase,
  StaleReason,
  Ticket,
} from './CustodyCounter';

const NOW = Date.UTC(2026, 4, 12, 9, 30);
const HOUR = 3_600_000;
const PHASES: readonly Phase[] = [
  'available',
  'packing',
  'sealed',
  'released',
  'lost',
  'cancelled',
  'blocked',
];
const noop = () => undefined;

const make = (over: Partial<Holding> = {}): Holding => ({
  id: 'h-1',
  label: 'Kestrel',
  kind: 'Frigate',
  location: 'Dock 4',
  version: 'v1',
  phase: 'available',
  ...over,
});
const deskOf = (records: readonly Holding[], busy = false, now = NOW): Desk => ({ records, busy, now });

/** Drives the same reducer, reconciliation and gate as the component, without a DOM. */
function counter(first: Desk, onConfirm: (t: Ticket) => void = noop) {
  let desk = first;
  let state: CounterState = INITIAL_STATE;
  const gate = { current: false };
  const queue = (event: CounterEvent) => {
    state = reduce(state, event);
  };
  const settle = () => {
    state = reconcile(state, desk);
    if (!isPending(state)) gate.current = false;
  };
  const send = (event: CounterEvent) => {
    queue(event);
    settle();
  };
  return {
    send,
    current: () => state,
    select: (holding: Holding) => send({ type: 'select', id: holding.id, label: holding.label }),
    open: () => send({ type: 'open', desk }),
    update: (next: Desk) => {
      desk = next;
      settle();
    },
    /** Several clicks from one painted frame: they all see the same outdated state. */
    click: (times = 1) => {
      const painted = state;
      const results = Array.from({ length: times }, () =>
        submitReview(gate, painted, desk, onConfirm, queue),
      );
      settle();
      return results;
    },
  };
}

function reviewing(holding: Holding, onConfirm?: (t: Ticket) => void) {
  const panel = counter(deskOf([holding]), onConfirm);
  panel.select(holding);
  panel.open();
  return panel;
}

const panelMarkup = (
  records: readonly Holding[],
  lang: Lang = 'en',
  busy = false,
  onConfirm: (t: Ticket) => void = noop,
) =>
  renderToStaticMarkup(
    <CustodyCounter lang={lang} records={records} busy={busy} now={NOW} onConfirm={onConfirm} />,
  );
const sheetMarkup = (holding: Holding, lang: Lang = 'en') =>
  renderToStaticMarkup(<RecordSheet holding={holding} lang={lang} now={NOW} headingId="sheet" />);
const dockMarkup = (holding: Holding, locked = false) =>
  renderToStaticMarkup(
    <CommandDock holding={holding} lang="en" now={NOW} locked={locked} onOpen={noop} />,
  );
const reviewMarkup = (lang: Lang, pending = false, holding = make(), action: 'pack' | 'release' = 'pack') =>
  renderToStaticMarkup(
    <ReviewSheet
      holding={holding}
      action={action}
      lang={lang}
      uid="u"
      locked={pending}
      pending={pending}
      onBack={noop}
      onSubmit={noop}
    />,
  );

describe('orders by phase', () => {
  it('offers exactly one order for live phases and none for the others', () => {
    expect(PHASES.map((phase) => [phase, commandFor(make({ phase }), NOW)])).toEqual([
      ['available', 'pack'],
      ['packing', null],
      ['sealed', 'release'],
      ['released', null],
      ['lost', null],
      ['cancelled', null],
      ['blocked', null],
    ]);
  });

  it('withholds packing until the restriction ends, and when it is unreadable', () => {
    expect(commandFor(make({ restrictedUntil: NOW + 1 }), NOW)).toBeNull();
    expect(commandFor(make({ restrictedUntil: Number.NaN }), NOW)).toBeNull();
    expect(commandFor(make({ restrictedUntil: NOW }), NOW)).toBe('pack');
    expect(commandFor(make({ phase: 'sealed', restrictedUntil: NOW + 1 }), NOW)).toBe('release');
  });

  it('renders a button only where an order exists', () => {
    for (const phase of PHASES) {
      const holding = make({ phase });
      expect(dockMarkup(holding).includes('<button'), phase).toBe(commandFor(holding, NOW) !== null);
    }
    expect(dockMarkup(make())).toContain('Review packing');
    expect(dockMarkup(make({ phase: 'lost' }))).toContain('Read-only');
  });

  it('refuses to open terms for a record without an order', () => {
    for (const phase of ['released', 'lost', 'cancelled', 'blocked'] as const) {
      expect(reviewing(make({ phase })).current().review, phase).toBeNull();
    }
  });
});

describe('two-step confirmation', () => {
  it('sends nothing on render, selection, opening or passing time', () => {
    const onConfirm = vi.fn();
    panelMarkup([make()], 'en', false, onConfirm);
    const panel = counter(deskOf([make()]), onConfirm);
    panel.select(make());
    expect(panel.click()).toEqual([false]);
    panel.open();
    panel.update(deskOf([make()], false, NOW + 100 * HOUR));
    expect(panel.current().review?.ticket.action).toBe('pack');
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('sends the exact ticket on the second step', () => {
    const onConfirm = vi.fn();
    const panel = reviewing(make({ phase: 'sealed', version: 'v7' }), onConfirm);
    expect(panel.click()).toEqual([true]);
    expect(onConfirm.mock.calls).toEqual([[{ id: 'h-1', version: 'v7', action: 'release' }]]);
  });

  it('names the subject and shows the terms in both languages', () => {
    for (const text of ['<strong>Kestrel</strong>', '48 game hours', 'Simulated order'])
      expect(reviewMarkup('en')).toContain(text);
    for (const text of ['<strong>Kestrel</strong>', '48 heures de jeu', 'Ordre simulé'])
      expect(reviewMarkup('fr')).toContain(text);
  });

  it('says the share, who may ignore it and the void receipt before the order', () => {
    const maker = { state: 'account', name: 'Nadia', own: false, shareBp: 500 } as const;
    const html = reviewMarkup('en', false, make({ maker }));
    const terms = [...html.matchAll(/<li>(.*?)<\/li>/g)].map(([, text]) => text);
    expect(terms[0]).toBe('The receipt names Nadia as maker and asks 5% of each resale for this account.');
    expect(terms[1]).toBe('An outside marketplace may ignore this share. This local register pays nothing.');
    expect(terms.at(-1)).toBe('A former receipt of this holding stays void for ever.');
    expect(html.indexOf('may ignore this share')).toBeLessThan(html.indexOf('Confirm packing'));
    expect(reviewMarkup('fr', false, make({ maker }))).toContain('peut ignorer cette part');
    expect(reviewMarkup('en', false, make({ maker, phase: 'sealed' }), 'release')).not.toContain('Nadia');
  });

  it('shows the maker on the record sheet, and says when none was recorded', () => {
    expect(sheetMarkup(make({ maker: { state: 'account', name: 'Nadia', own: true, shareBp: 500 } })))
      .toContain('You · 5% of each resale');
    const old = make({ maker: { state: 'unrecorded', name: null, own: false, shareBp: 0 } });
    expect(sheetMarkup(old)).toContain('Not recorded: made before the register kept makers · no share');
    expect(sheetMarkup(old, 'fr')).toContain('Non consigné');
  });

  it('returns to the record without sending or clearing the selection', () => {
    const panel = reviewing(make());
    panel.send({ type: 'back' });
    expect(panel.current()).toMatchObject({
      review: null,
      attempt: null,
      notice: null,
      selected: { id: 'h-1' },
    });
  });
});

describe('repeated sends', () => {
  it('blocks repeats from the same frame, before any prop update', () => {
    const onConfirm = vi.fn();
    const panel = reviewing(make(), onConfirm);
    expect(panel.click(3)).toEqual([true, false, false]);
    expect(panel.click()).toEqual([false]);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('stays closed while busy, then allows a retry once busy falls', () => {
    const onConfirm = vi.fn();
    const panel = reviewing(make(), onConfirm);
    panel.click();
    panel.update(deskOf([make()], true));
    expect(panel.click()).toEqual([false]);
    panel.update(deskOf([make()], false));
    expect(panel.current().notice?.kind).toBe('unchanged');
    expect(panel.click()).toEqual([true]);
    expect(onConfirm).toHaveBeenCalledTimes(2);
  });

  it('keeps the order in flight after going back or searching', () => {
    const panel = reviewing(make());
    panel.click();
    panel.send({ type: 'back' });
    panel.open();
    expect(panel.current().review).toBeNull();
    panel.send({ type: 'filter', query: 'kes', drawer: 'all' });
    expect(isPending(panel.current())).toBe(true);
    expect(messageFor(panel.current(), false, 'en')?.text).toContain('order sent');
  });

  it('reports an outcome when its own order lands after busy falls', () => {
    const panel = reviewing(make());
    panel.click();
    panel.update(deskOf([make()], true));
    panel.update(deskOf([make()], false));
    panel.update(deskOf([make({ phase: 'packing', version: 'v2' })]));
    expect(panel.current()).toMatchObject({
      review: null,
      attempt: null,
      notice: { kind: 'updated' },
      selected: { id: 'h-1' },
    });
  });

  it('accepts the next order when the parent updates at once, without busy', () => {
    const panel = reviewing(make());
    panel.click();
    panel.update(deskOf([make({ phase: 'packing', version: 'v2' })]));
    panel.open();
    expect(panel.current().review).toBeNull();
    panel.update(deskOf([make({ phase: 'sealed', version: 'v3' })]));
    panel.open();
    expect(panel.current().review?.ticket).toEqual({ id: 'h-1', version: 'v3', action: 'release' });
    expect(panel.click()).toEqual([true]);
  });

  it('reopens the gate when the parent throws', () => {
    const holding = make();
    const gate = { current: false };
    let state = reviewing(holding).current();
    const dispatch = (event: CounterEvent) => {
      state = reduce(state, event);
    };
    const failing = () => {
      throw new Error('offline');
    };
    expect(() => submitReview(gate, state, deskOf([holding]), failing, dispatch)).toThrow('offline');
    expect(state.notice?.kind).toBe('failed');
    expect(submitReview(gate, state, deskOf([holding]), noop, dispatch)).toBe(true);
  });
});

describe('stale confirmations', () => {
  const other = make({ id: 'h-2', label: 'Merlin' });
  const cases: [StaleReason, string, Holding[]][] = [
    ['revision', 'new version', [make({ version: 'v2' }), other]],
    ['phase', 'blocked', [make({ phase: 'blocked' }), other]],
    ['phase', 'newly restricted', [make({ restrictedUntil: NOW + HOUR }), other]],
    ['gone', 'removed', [other]],
  ];

  it.each(cases)('withdraws the terms on %s (%s) and never sends', (reason, _name, records) => {
    const onConfirm = vi.fn();
    const panel = reviewing(make(), onConfirm);
    panel.update(deskOf(records));
    expect(panel.current().review).toBeNull();
    expect(panel.current().notice).toEqual({ kind: reason, label: 'Kestrel' });
    expect(panel.current().selected?.id ?? null).toBe(reason === 'gone' ? null : 'h-1');
    expect(panel.click()).toEqual([false]);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('refuses an outdated frame even if it was never repainted', () => {
    const onConfirm = vi.fn();
    const state = reviewing(make()).current();
    const desk = deskOf([make({ version: 'v2' })]);
    expect(canSubmit(state, desk)).toBe(false);
    expect(submitReview({ current: false }, state, desk, onConfirm, noop)).toBe(false);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('does not revive withdrawn terms when the old revision comes back', () => {
    const panel = reviewing(make());
    panel.update(deskOf([make({ version: 'v2' })]));
    panel.update(deskOf([make()]));
    expect(panel.current().review).toBeNull();
  });

  it('withdraws the terms on a search or drawer change and keeps the warning while typing', () => {
    const panel = reviewing(make());
    panel.send({ type: 'filter', query: 'k', drawer: 'all' });
    panel.send({ type: 'filter', query: 'ke', drawer: 'all' });
    expect(panel.current()).toMatchObject({
      review: null,
      notice: { kind: 'search' },
      selected: { id: 'h-1' },
    });
    const second = reviewing(make());
    second.send({ type: 'filter', query: '', drawer: 'archive' });
    expect(second.current().notice?.kind).toBe('search');
  });

  it('gives a short warning in both languages', () => {
    const panel = reviewing(make());
    panel.update(deskOf([]));
    expect(messageFor(panel.current(), false, 'en')).toEqual({
      text: '“Kestrel” is no longer on file. Choose a record.',
      tone: 'warn',
    });
    expect(messageFor(panel.current(), false, 'fr')?.text).toContain('ne figure plus au registre');
  });

  it('is stable: reconciling twice returns the same reference', () => {
    const state = reviewing(make()).current();
    const desk = deskOf([make({ version: 'v2' })]);
    expect(reconcile(state, deskOf([make()]))).toBe(state);
    const next = reconcile(state, desk);
    expect(reconcile(next, desk)).toBe(next);
    expect(staleReason({ id: 'h-1', version: 'v2', action: 'pack' }, desk)).toBeNull();
  });
});

describe('timestamps and packing', () => {
  it('measures progress from absolute times and clamps it', () => {
    const holding = make({ phase: 'packing', since: NOW - HOUR, due: NOW + 3 * HOUR });
    expect(packingProgress(holding, NOW)).toEqual({ ratio: 0.25, remaining: 3 * HOUR });
    expect(packingProgress(holding, NOW - 9 * HOUR)?.ratio).toBe(0);
    expect(packingProgress(holding, NOW + 9 * HOUR)).toEqual({ ratio: 1, remaining: 0 });
    const html = sheetMarkup(holding);
    expect(html).toContain('aria-valuenow="12"');
    expect(html).toContain(new Date(NOW + 3 * HOUR).toISOString());
  });

  const unusable: [string, Partial<Holding>][] = [
    ['both missing', {}],
    ['due missing', { since: NOW }],
    ['reversed', { since: NOW, due: NOW - 1 }],
    ['not finite', { since: Number.NaN, due: Number.POSITIVE_INFINITY }],
  ];

  it.each(unusable)('invents no progress when times are unusable: %s', (_name, times) => {
    const holding = make({ phase: 'packing', ...times });
    expect(packingProgress(holding, NOW)).toBeNull();
    const html = sheetMarkup(holding);
    expect(html).not.toContain('progressbar');
    expect(html).toContain('Timing not recorded.');
  });

  it('marks missing dates as not recorded', () => {
    expect(sheetMarkup(make({ phase: 'packing' }))).toContain('Not recorded');
    expect(sheetMarkup(make({ phase: 'packing' }), 'fr')).toContain('Non consigné');
  });

  it('formats spans in the chosen language', () => {
    expect(formatSpan(26 * HOUR + 1, 'en')).toBe('1\u00a0d 2\u00a0h 1\u00a0min');
    expect(formatSpan(24 * HOUR, 'fr')).toBe('1\u00a0j');
    expect(formatSpan(0, 'en')).toBe('0\u00a0min');
  });
});

describe('search and drawers', () => {
  const records = [
    make({ id: 'a', label: 'Étoile Noire', location: 'Quai Nord' }),
    make({ id: 'b', label: 'Merlin', phase: 'sealed', receipt: 'RC-77' }),
    make({ id: 'c', label: 'Osprey', phase: 'released' }),
    make({ id: 'd', label: 'Heron', phase: 'blocked' }),
  ];
  const ids = (query: string, drawer: Drawer = 'all') =>
    filterHoldings(records, query, drawer, 'en').map((h) => h.id);

  it('ignores accents and case, and requires every word', () => {
    expect(ids('etoile NORD')).toEqual(['a']);
    expect(ids('rc-77')).toEqual(['b']);
    expect(ids('etoile sud')).toEqual([]);
    expect(ids('   ')).toEqual(['a', 'b', 'c', 'd']);
  });

  it('separates holdings on hand, in custody and archived', () => {
    expect(ids('', 'hand')).toEqual(['a', 'd']);
    expect(ids('', 'custody')).toEqual(['b']);
    expect(ids('', 'archive')).toEqual(['c']);
  });

  it('selects nothing by itself when a search has no result', () => {
    const panel = counter(deskOf(records));
    panel.send({ type: 'filter', query: 'zzz', drawer: 'all' });
    expect(ids(panel.current().query)).toEqual([]);
    expect(panel.current().selected).toBeNull();
  });
});

describe('rendered panel', () => {
  it('shows a usable empty state in each language', () => {
    expect(panelMarkup([])).toContain('No records at this office.');
    expect(panelMarkup([], 'fr')).toContain('Aucun dossier à ce greffe.');
  });

  it('switches legends with the language and always states the simulation', () => {
    const en = panelMarkup([make()]);
    const fr = panelMarkup([make()], 'fr');
    for (const text of ['lang="en"', 'Local simulation', 'Available']) expect(en).toContain(text);
    for (const text of ['lang="fr"', 'Simulation locale', 'Disponible']) expect(fr).toContain(text);
    expect(fr).not.toContain('Available');
  });

  it('selects nothing by default and pages long lists', () => {
    const html = panelMarkup(
      Array.from({ length: PAGE + 3 }, (_, i) => make({ id: `h-${i}`, label: `Hull ${i}` })),
    );
    expect(html).not.toContain('checked=""');
    expect(html.match(/type="radio"/g)).toHaveLength(PAGE);
    expect(html).toContain('Show more');
  });

  it('marks orders as disabled while busy or in flight', () => {
    expect(dockMarkup(make(), true)).toContain('aria-disabled="true"');
    expect(dockMarkup(make())).toContain('aria-disabled="false"');
    expect(panelMarkup([make()], 'en', true)).toContain('Counter busy.');
    expect(reviewMarkup('en', true)).toContain('aria-disabled="true"');
    expect(reviewMarkup('en', true)).toContain('Order sent…');
  });

  it('keeps past evidence readable', () => {
    const html = sheetMarkup(
      make({ phase: 'released', receipt: 'RC-12', note: 'Hull intact', since: NOW }),
    );
    for (const text of ['RC-12', 'destroyed', 'Hull intact', 'Read-only', new Date(NOW).toISOString()])
      expect(html).toContain(text);
    expect(html).not.toContain('<button');
  });

  it('escapes labels, notes, types and places', () => {
    const hostile = '<img src=x onerror="alert(1)">';
    const holding = make({ label: hostile, note: hostile, location: hostile, kind: hostile });
    for (const html of [panelMarkup([holding]), sheetMarkup(holding)]) {
      expect(html).not.toContain('<img');
      expect(html).toContain('&lt;img');
    }
  });

  it('keeps ids and radio groups unique when two panels share a page', () => {
    const props = { lang: 'en' as const, records: [make()], busy: false, now: NOW, onConfirm: noop };
    const html = renderToStaticMarkup(
      <div>
        <CustodyCounter {...props} />
        <CustodyCounter {...props} />
      </div>,
    );
    const values = (pattern: RegExp) => Array.from(html.matchAll(pattern), (match) => match[1] ?? '');
    const found = values(/ id="([^"]+)"/g);
    expect(found.length).toBeGreaterThan(0);
    expect(new Set(found).size).toBe(found.length);
    expect(new Set(values(/ name="([^"]+)"/g)).size).toBe(2);
    for (const target of values(/ (?:for|aria-labelledby)="([^"]+)"/g)) expect(found).toContain(target);
  });
});
