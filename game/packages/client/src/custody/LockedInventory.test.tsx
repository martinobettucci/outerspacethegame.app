/** @verifies docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  INITIAL_SELECTION,
  LockedInventory,
  chooseObject,
  choosePhase,
  describeDeadline,
  formatDuration,
  laneItems,
  moveForKey,
  moveSelection,
  reconcileSelection,
} from './LockedInventory';
import type { LockedInventoryItem, LockedInventoryProps } from './LockedInventory';

const NOW = Date.UTC(2031, 4, 12, 10, 0);
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function item(id: string, overrides: Partial<LockedInventoryItem> = {}): LockedInventoryItem {
  return {
    id,
    kind: 'article',
    label: `Object ${id}`,
    phase: 'packing',
    dueMs: NOW + HOUR,
    unlockMs: null,
    ...overrides,
  };
}

const p1 = item('p1', { dueMs: NOW + HOUR });
const p2 = item('p2', { dueMs: NOW + 2 * HOUR });
const p3 = item('p3', { dueMs: NOW + 3 * HOUR });
const s1 = item('s1', { phase: 'sealed', unlockMs: NOW + DAY });
const s2 = item('s2', { phase: 'sealed', unlockMs: NOW + 2 * DAY });
const stock = [p1, p2, p3, s1, s2];

const start = reconcileSelection(INITIAL_SELECTION, stock);

/** Intl separates numbers and units with several kinds of space. */
function plain(text: string): string {
  return text.replace(/\s/g, ' ');
}

function render(overrides: Partial<LockedInventoryProps> = {}): string {
  return plain(
    renderToStaticMarkup(
      <LockedInventory language="en" items={stock} nowMs={NOW} open={() => {}} {...overrides} />,
    ),
  );
}

function tags(html: string, pattern: RegExp): string[] {
  return html.match(pattern) ?? [];
}

describe('laneItems', () => {
  it('orders by the deadline that matters in each phase, whatever the fetch order', () => {
    const shuffled = [s2, p3, p1, s1, p2];
    expect(laneItems(shuffled, 'packing').map(({ id }) => id)).toEqual(['p1', 'p2', 'p3']);
    expect(laneItems(shuffled, 'sealed').map(({ id }) => id)).toEqual(['s1', 's2']);
  });

  it('puts missing and invalid deadlines last, then falls back to the id', () => {
    const items = [
      item('c', { phase: 'sealed', unlockMs: null }),
      item('b', { phase: 'sealed', unlockMs: Number.NaN }),
      item('a', { phase: 'sealed', unlockMs: NOW }),
    ];
    expect(laneItems(items, 'sealed').map(({ id }) => id)).toEqual(['a', 'b', 'c']);
  });

  it('does not reorder the array owned by the parent', () => {
    const items = Object.freeze([p2, p1]);
    laneItems(items, 'packing');
    expect(items).toEqual([p2, p1]);
  });
});

describe('selection', () => {
  it('starts silently on the nearest packing deadline', () => {
    expect(start).toMatchObject({ phase: 'packing', id: 'p1', slot: 0, announce: false });
  });

  it('starts on the sealed lane when nothing is being packed', () => {
    expect(reconcileSelection(INITIAL_SELECTION, [s2, s1])).toMatchObject({
      phase: 'sealed',
      id: 's1',
    });
  });

  it('moves in both directions and stops at the ends', () => {
    const second = moveSelection(start, stock, 'next', true);
    expect(second).toMatchObject({ id: 'p2', slot: 1, announce: true });
    expect(moveSelection(second, stock, 'previous', true).id).toBe('p1');
    expect(moveSelection(start, stock, 'previous', true)).toBe(start);

    const last = moveSelection(start, stock, 'last', false);
    expect(last).toMatchObject({ id: 'p3', announce: false });
    expect(moveSelection(last, stock, 'next', true)).toBe(last);
    expect(moveSelection(last, stock, 'first', false).id).toBe('p1');
  });

  it('chooses an object by id and ignores an unknown one', () => {
    expect(chooseObject(start, stock, 'p3')).toMatchObject({ id: 'p3', slot: 2 });
    expect(chooseObject(start, stock, 'missing')).toBe(start);
  });

  it('returns to the object last chosen in each lane', () => {
    const packing = chooseObject(start, stock, 'p2');
    const sealed = chooseObject(choosePhase(packing, stock, 'sealed'), stock, 's2');
    const back = choosePhase(sealed, stock, 'packing');
    expect(back.id).toBe('p2');
    expect(choosePhase(back, stock, 'sealed').id).toBe('s2');
  });

  it('refuses to show an empty lane', () => {
    const state = reconcileSelection(INITIAL_SELECTION, [p1]);
    expect(choosePhase(state, [p1], 'sealed')).toBe(state);
  });

  it('maps only the keys of a horizontal list', () => {
    expect(['ArrowLeft', 'ArrowRight', 'Home', 'End'].map(moveForKey)).toEqual([
      'previous',
      'next',
      'first',
      'last',
    ]);
    expect(moveForKey('ArrowDown')).toBeNull();
    expect(moveForKey('Enter')).toBeNull();
  });
});

describe('refresh', () => {
  const onP2 = chooseObject(start, stock, 'p2');

  it('returns the same state for equivalent data', () => {
    const refetched = stock.map((entry) => ({ ...entry })).reverse();
    expect(reconcileSelection(onP2, refetched)).toBe(onP2);
  });

  it('keeps the id without speaking when only its position changes', () => {
    const sooner = item('p0', { dueMs: NOW + MINUTE });
    expect(reconcileSelection(onP2, [sooner, ...stock])).toMatchObject({
      id: 'p2',
      slot: 2,
      announce: false,
    });
  });

  it('follows the object into the sealed lane and announces it', () => {
    const nowSealed = item('p2', { phase: 'sealed', unlockMs: NOW + 36 * HOUR });
    const next = reconcileSelection(onP2, [p1, p3, s1, s2, nowSealed]);
    expect(next).toMatchObject({ phase: 'sealed', id: 'p2', slot: 1, announce: true });
  });

  it('chooses the object that takes the place of a removed one', () => {
    expect(reconcileSelection(onP2, [p1, p3, s1])).toMatchObject({ id: 'p3', announce: true });
    expect(reconcileSelection(onP2, [p1, s1]).id).toBe('p1');
    expect(reconcileSelection(onP2, [s1, s2])).toMatchObject({ phase: 'sealed', id: 's1' });
  });

  it('survives an empty fetch', () => {
    const emptied = reconcileSelection(onP2, []);
    expect(emptied).toBe(onP2);
    expect(reconcileSelection(emptied, stock).id).toBe('p2');
  });

  it('settles in one pass, as required by an update made while rendering', () => {
    for (const items of [stock, [p1, p3], [s2], [s1, p3]]) {
      const settled = reconcileSelection(onP2, items);
      expect(reconcileSelection(settled, items)).toBe(settled);
    }
  });
});

describe('deadlines', () => {
  it('shows the two most significant units', () => {
    expect(plain(formatDuration(90 * MINUTE, 'en'))).toBe('1 hr 30 min');
    expect(plain(formatDuration(90 * MINUTE, 'fr'))).toBe('1 h 30 min');
    expect(plain(formatDuration(2 * DAY + 3 * HOUR + 20 * MINUTE, 'en'))).toBe('2 days 3 hr');
    expect(plain(formatDuration(2 * HOUR, 'en'))).toBe('2 hr');
  });

  it('rounds up without ever reading zero', () => {
    expect(formatDuration(1, 'en')).toBe('under a minute');
    expect(plain(formatDuration(MINUTE, 'en'))).toBe('1 min');
    expect(plain(formatDuration(59 * MINUTE + 1, 'en'))).toBe('1 hr');
  });

  it('uses the packing deadline, then the unlock date', () => {
    expect(plain(describeDeadline(p1, NOW, 'en').text)).toBe('Seal due in 1 hr');
    expect(plain(describeDeadline(s1, NOW, 'en').text)).toBe('Other recipients in 1 day');
    expect(plain(describeDeadline(p1, NOW, 'fr').text)).toBe('Scellage prévu dans 1 h');
    expect(describeDeadline(s1, NOW, 'en').date?.iso).toBe(new Date(NOW + DAY).toISOString());
  });

  it('does not claim that a late object is sealed', () => {
    expect(describeDeadline(p1, p1.dueMs, 'en').text).toBe('Seal due, awaiting confirmation');
    expect(describeDeadline(s1, NOW + 3 * DAY, 'en').text).toBe('Other recipients allowed');
  });

  it('falls back when a date is missing or unusable', () => {
    expect(describeDeadline(item('x', { phase: 'sealed' }), NOW, 'fr')).toEqual({
      text: 'Aucune date de déverrouillage',
      date: null,
    });
    for (const dueMs of [Number.NaN, Number.POSITIVE_INFINITY, 9e15]) {
      expect(describeDeadline(item('x', { dueMs }), NOW, 'en')).toEqual({
        text: 'Deadline unavailable',
        date: null,
      });
    }
  });

  it('keeps the absolute date when the clock is unusable', () => {
    const description = describeDeadline(p1, Number.NaN, 'en');
    expect(description.text).toBe('Seal due');
    expect(description.date).not.toBeNull();
  });
});

describe('LockedInventory markup', () => {
  it('renders nothing for an empty warehouse', () => {
    expect(render({ items: [] })).toBe('');
  });

  it('shows the active lane only, with a count for each', () => {
    const html = render();
    expect(tags(html, /role="option"/g)).toHaveLength(3);
    expect(html).not.toContain('Object s1');
    expect(html).toMatch(/aria-pressed="true"[^>]*>Packing <span[^>]*>3</);
    expect(html).toMatch(/aria-pressed="false"[^>]*>Sealed <span[^>]*>2</);
  });

  it('exposes one selected option, referenced by the focusable list', () => {
    const html = render({ items: [item('id with "quotes" & spaces')] });
    const list = tags(html, /<ul[^>]*>/g)[0] ?? '';
    const selected = tags(html, /<li[^>]*aria-selected="true"[^>]*>/g);
    const activeId = /aria-activedescendant="([^"]+)"/.exec(list)?.[1];

    expect(list).toContain('role="listbox"');
    expect(list).toContain('tabindex="0"');
    expect(list).toContain('aria-orientation="horizontal"');
    expect(selected).toHaveLength(1);
    expect(activeId).toBeDefined();
    expect(activeId).not.toMatch(/\s/);
    expect(selected[0]).toContain(`id="${activeId}"`);
  });

  it('says the kind and the phase in words', () => {
    const packing = render();
    expect(packing).toContain('aria-label="Object p1, Article, packing in progress"');
    expect(packing).toContain('>Article, packing in progress<');
    expect(render({ items: [s1] })).toContain('aria-label="Object s1, Article, sealed"');
  });

  it('labels the region, the filter and every button', () => {
    const html = render();
    const titleId = /<section[^>]*aria-labelledby="([^"]+)"/.exec(html)?.[1];
    expect(titleId).toBeDefined();
    expect(html).toContain(`id="${titleId}"`);
    expect(html).toMatch(/role="group"[^>]*aria-label="Show objects"/);
    expect(html).toContain('aria-label="Previous object"');
    expect(html).toContain('aria-label="Next object"');
    expect(html).toContain('aria-label="Inspect Object p1"');
    expect(tags(html, /<button/g)).toHaveLength(tags(html, /<button type="button"/g).length);
  });

  it('marks unavailable controls without removing them from the tab order', () => {
    const html = render({ items: [p1] });
    expect(html).toMatch(/aria-label="Previous object"[^>]*aria-disabled="true"/);
    expect(html).toMatch(/aria-label="Next object"[^>]*aria-disabled="true"/);
    expect(html).toMatch(/aria-disabled="true"[^>]*>Sealed/);
    expect(html).not.toMatch(/ disabled(=|>|\s)/);
  });

  it('provides a live region that is silent on arrival', () => {
    expect(render()).toMatch(/<p[^>]*role="status"[^>]*><\/p>/);
  });

  it('writes the deadline with a machine-readable date', () => {
    const html = render();
    const date = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' });
    expect(html).toContain('Seal due in 1 hr');
    expect(html.toLowerCase()).toContain(
      `<time datetime="${new Date(p1.dueMs).toISOString().toLowerCase()}">`,
    );
    expect(html).toContain(plain(date.format(p1.dueMs)));
  });

  it('switches every control to French', () => {
    const html = render({ language: 'fr' });
    expect(html).toContain('lang="fr"');
    expect(html).toContain('Stockage verrouillé');
    expect(html).toContain('aria-label="Objet précédent"');
    expect(html).toContain('aria-label="Inspecter Object p1"');
    expect(html).toContain('Article, emballage en cours');
  });

  it('uses the supplied image as decoration and a distinct model otherwise', () => {
    const html = render({ items: [item('a', { image: '/ship.webp' })] });
    expect(html).toMatch(/<img[^>]*src="\/ship\.webp"[^>]*alt=""/);

    const kinds = ['ship', 'unit', 'npc', 'article', 'card', 'world'] as const;
    const models = kinds.map(
      (kind) =>
        /<svg class="locked-inventory__model".*?<\/svg>/.exec(
          render({ items: [item(kind, { kind })] }),
        )?.[0],
    );
    expect(models).not.toContain(undefined);
    expect(new Set(models).size).toBe(kinds.length);
  });

  it('escapes labels and opens nothing while rendering', () => {
    const open = vi.fn();
    const html = render({ items: [item('a', { label: '<b>Core</b>' })], open });
    expect(html).not.toContain('<b>');
    expect(open).not.toHaveBeenCalled();
  });
});
