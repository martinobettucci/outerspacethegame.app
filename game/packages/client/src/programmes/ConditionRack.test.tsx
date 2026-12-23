/** @spec docs/BACKLOG.md#O2-15 | docs/FLEET_INSTRUCTIONS.md §1–3 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/DAT.md §14.12 | docs/MANUAL_PLAN.md §10.8 */
/** @verifies docs/BACKLOG.md#O2-15 | docs/FLEET_INSTRUCTIONS.md §1–3 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/DAT.md §14.12 | docs/MANUAL_PLAN.md §10.8 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  ConditionRack,
  MAX_CHECKS,
  PERCENT_LIMIT,
  PRICE_LIMIT,
  QUANTITY_LIMIT,
  RADIUS_LIMIT,
  addCheck,
  amountOf,
  amountProblem,
  checkKey,
  checkProblem,
  describeCheck,
  draftEntry,
  formatEntry,
  nextCheck,
  parseEntry,
  problemMessage,
  reconcileSlots,
  removeCheck,
  replaceCheck,
  stepAmount,
  withAmount,
  type AmountLimit,
  type AmountProblem,
  type ConditionRackProps,
  type GateCheck,
  type GateLanguage,
} from './ConditionRack';

const resources = [
  { id: 'iron', name: 'Iron' },
  { id: 'ice', name: 'Ice' },
];

const fuel: GateCheck = { kind: 'fuel', minimumPercent: 40 };
const toll: GateCheck = { kind: 'toll', ceiling: 100 };
const ironSale: GateCheck = { kind: 'price', resource: 'iron', side: 'sell', limit: 12.5 };
const ironPurchase: GateCheck = { kind: 'price', resource: 'iron', side: 'buy', limit: 8 };
const iceSale: GateCheck = { kind: 'price', resource: 'ice', side: 'sell', limit: 3 };
const homeIron: GateCheck = { kind: 'stock', port: 'home', resource: 'iron', floor: 20 };
const landing: GateCheck = { kind: 'rights', permission: 'land' };

const fullStack: readonly GateCheck[] = [
  fuel,
  { kind: 'food', minimumPercent: 20 },
  { kind: 'water', minimumPercent: 20 },
  { kind: 'oxygen', minimumPercent: 30 },
  { kind: 'hull', minimumPercent: 60 },
  toll,
  { kind: 'quiet', radius: 5 },
  landing,
];

function render(props: Partial<ConditionRackProps> = {}): string {
  return renderToStaticMarkup(
    <ConditionRack value={[]} update={() => {}} language="en" resources={resources} {...props} />,
  );
}

function tags(html: string, name: string): string[] {
  return html.match(new RegExp(`<${name}\\b[^>]*>`, 'g')) ?? [];
}

describe('identity', () => {
  it('ignores thresholds and separates discriminants', () => {
    expect(checkKey(fuel)).toBe(checkKey({ kind: 'fuel', minimumPercent: 90 }));
    expect(checkKey(ironSale)).toBe(checkKey({ ...ironSale, limit: 99 }));
    const distinct = [
      fuel,
      toll,
      ironSale,
      ironPurchase,
      iceSale,
      homeIron,
      { ...homeIron, port: 'away' } satisfies GateCheck,
      landing,
      { kind: 'rights', permission: 'trade' } satisfies GateCheck,
    ];
    expect(new Set(distinct.map(checkKey)).size).toBe(distinct.length);
  });

  it('reads and writes the threshold of each kind', () => {
    for (const check of [...fullStack, ironSale, homeIron]) {
      const changed = withAmount(check, 7);
      expect(checkKey(changed)).toBe(checkKey(check));
      expect(amountOf(changed)).toBe(check.kind === 'rights' ? null : 7);
    }
  });
});

describe('entry parsing', () => {
  const accepted: [string, AmountLimit, GateLanguage, number][] = [
    ['0', PERCENT_LIMIT, 'en', 0],
    ['100', PERCENT_LIMIT, 'fr', 100],
    ['50.0', PERCENT_LIMIT, 'en', 50],
    ['12.5', QUANTITY_LIMIT, 'en', 12.5],
    ['12,5', QUANTITY_LIMIT, 'fr', 12.5],
    ['12.5', QUANTITY_LIMIT, 'fr', 12.5],
    ['12.', QUANTITY_LIMIT, 'en', 12],
    ['.5', RADIUS_LIMIT, 'en', 0.5],
    ['1,000', QUANTITY_LIMIT, 'en', 1000],
    ['1 000 000', QUANTITY_LIMIT, 'en', 1_000_000],
    ['1\u202f000\u00a0000', QUANTITY_LIMIT, 'fr', 1_000_000],
    ['0.001', PRICE_LIMIT, 'en', 0.001],
    ['0.1', RADIUS_LIMIT, 'en', 0.1],
    ['500', RADIUS_LIMIT, 'en', 500],
  ];
  it.each(accepted)('accepts %j', (text, limit, language, value) => {
    expect(parseEntry(text, limit, language)).toEqual({ ok: true, value });
  });

  const refused: [string, AmountLimit, GateLanguage, AmountProblem][] = [
    ['', PERCENT_LIMIT, 'en', 'empty'],
    ['   ', PERCENT_LIMIT, 'en', 'empty'],
    ['-', PERCENT_LIMIT, 'en', 'format'],
    ['-1', PERCENT_LIMIT, 'en', 'low'],
    ['101', PERCENT_LIMIT, 'en', 'high'],
    ['50.5', PERCENT_LIMIT, 'en', 'decimals'],
    ['0', PRICE_LIMIT, 'en', 'low'],
    ['1.2345', PRICE_LIMIT, 'en', 'decimals'],
    ['1000000.001', QUANTITY_LIMIT, 'en', 'high'],
    ['12,5', QUANTITY_LIMIT, 'en', 'format'],
    ['1,2,3', QUANTITY_LIMIT, 'fr', 'format'],
    ['1e3', QUANTITY_LIMIT, 'en', 'format'],
    ['Infinity', QUANTITY_LIMIT, 'en', 'format'],
    ['0.05', RADIUS_LIMIT, 'en', 'low'],
    ['501', RADIUS_LIMIT, 'en', 'high'],
  ];
  it.each(refused)('refuses %j', (text, limit, language, problem) => {
    expect(parseEntry(text, limit, language)).toEqual({ ok: false, problem });
  });

  it('formats with the local decimal mark and reads it back', () => {
    for (const language of ['en', 'fr'] as const) {
      const text = formatEntry(1234.567, language);
      expect(text).toBe(language === 'fr' ? '1234,567' : '1234.567');
      expect(parseEntry(text, QUANTITY_LIMIT, language)).toEqual({ ok: true, value: 1234.567 });
    }
  });

  it('checks numbers received from the parent', () => {
    expect(amountProblem(Number.NaN, PERCENT_LIMIT)).toBe('format');
    expect(amountProblem(0.3, QUANTITY_LIMIT)).toBeNull();
    expect(amountProblem(0.0005, QUANTITY_LIMIT)).toBe('decimals');
    expect(checkProblem({ kind: 'price', resource: 'iron', side: 'buy', limit: 0 })).toBe('low');
    expect(checkProblem(landing)).toBeNull();
  });
});

describe('typing sequence', () => {
  /** Replays the keystrokes of a field and returns what the order holds after each one. */
  function replay(entries: string[], start: number, limit: AmountLimit, language: GateLanguage) {
    let current = start;
    return entries.map((text) => {
      const draft = draftEntry(text, current, limit, language);
      current = draft.holds;
      return [draft.text, draft.holds, draft.problem];
    });
  }

  it('keeps the typed text and commits each valid stage', () => {
    expect(replay(['1', '12', '12,', '12,5'], 40, QUANTITY_LIMIT, 'fr')).toEqual([
      ['1', 1, null],
      ['12', 12, null],
      ['12,', 12, null],
      ['12,5', 12.5, null],
    ]);
  });

  it('holds the last valid amount while the text is invalid', () => {
    expect(replay(['', '9', '99', '999', '99'], 40, PERCENT_LIMIT, 'en')).toEqual([
      ['', 40, 'empty'],
      ['9', 9, null],
      ['99', 99, null],
      ['999', 99, 'high'],
      ['99', 99, null],
    ]);
  });

  it('explains the correction and the held amount', () => {
    expect(problemMessage('high', PERCENT_LIMIT, 'en', 40)).toBe('Maximum: 100. Still set to 40.');
    expect(problemMessage('decimals', PERCENT_LIMIT, 'fr', null)).toBe('Nombre entier seulement.');
    expect(problemMessage('decimals', PRICE_LIMIT, 'en', null)).toBe('3 decimals at most.');
  });
});

describe('stepping', () => {
  it('moves to the next notch and clamps', () => {
    expect(stepAmount(23, 1, PERCENT_LIMIT)).toBe(25);
    expect(stepAmount(25, 1, PERCENT_LIMIT)).toBe(30);
    expect(stepAmount(23, -1, PERCENT_LIMIT)).toBe(20);
    expect(stepAmount(100, 1, PERCENT_LIMIT)).toBe(100);
    expect(stepAmount(1, -1, PRICE_LIMIT)).toBe(0.001);
    expect(stepAmount(0.001, 1, PRICE_LIMIT)).toBe(1);
    expect(stepAmount(30, 1, PERCENT_LIMIT, true)).toBe(50);
    expect(stepAmount(Number.NaN, 1, RADIUS_LIMIT)).toBe(0.1);
  });

  it('always lands on a valid amount', () => {
    for (const limit of [PERCENT_LIMIT, QUANTITY_LIMIT, PRICE_LIMIT, RADIUS_LIMIT]) {
      for (const start of [limit.min, 7, limit.max]) {
        for (const direction of [1, -1] as const) {
          expect(amountProblem(stepAmount(start, direction, limit), limit)).toBeNull();
          expect(amountProblem(stepAmount(start, direction, limit, true), limit)).toBeNull();
        }
      }
    }
  });
});

describe('stack edits', () => {
  it('adds without mutating, and refuses duplicates, faults and a ninth check', () => {
    const stack: readonly GateCheck[] = Object.freeze([fuel]);
    expect(addCheck(stack, toll)).toEqual([fuel, toll]);
    expect(stack).toEqual([fuel]);
    expect(addCheck(stack, { kind: 'fuel', minimumPercent: 80 })).toBeNull();
    expect(addCheck(stack, { kind: 'quiet', radius: 0 })).toBeNull();
    expect(fullStack).toHaveLength(MAX_CHECKS);
    expect(addCheck(fullStack, ironSale)).toBeNull();
  });

  it('replaces in place and refuses a collision', () => {
    const stack = [ironSale, ironPurchase, fuel];
    expect(replaceCheck(stack, 0, { ...ironSale, limit: 20 })).toEqual([
      { ...ironSale, limit: 20 },
      ironPurchase,
      fuel,
    ]);
    expect(replaceCheck(stack, 0, { ...ironSale, side: 'buy' })).toBeNull();
    expect(replaceCheck(stack, 0, { ...ironSale, limit: -1 })).toBeNull();
    expect(replaceCheck(stack, 9, fuel)).toBeNull();
  });

  it('lets a faulty received stack be repaired', () => {
    const broken: GateCheck = { kind: 'price', resource: 'iron', side: 'sell', limit: 0 };
    expect(replaceCheck([broken], 0, { ...broken, side: 'buy' })).toEqual([{ ...broken, side: 'buy' }]);
    expect(replaceCheck([ironSale, ironSale], 1, iceSale)).toEqual([ironSale, iceSale]);
  });

  it('removes one position only', () => {
    expect(removeCheck([fuel, toll, landing], 1)).toEqual([fuel, landing]);
  });

  it('offers each free variant until a kind is exhausted', () => {
    let stack: GateCheck[] = [];
    for (let count = 0; count < 4; count += 1) {
      const check = nextCheck('price', stack, resources);
      expect(check).not.toBeNull();
      if (check === null) return;
      const next = addCheck(stack, check);
      expect(next).not.toBeNull();
      stack = next ?? stack;
    }
    expect(new Set(stack.map(checkKey)).size).toBe(4);
    expect(nextCheck('price', stack, resources)).toBeNull();
    expect(nextCheck('stock', [], [])).toBeNull();
    expect(nextCheck('fuel', [fuel], resources)).toBeNull();
  });

  it('starts every kind with a valid check', () => {
    for (const { kind } of [...fullStack, ironSale, homeIron]) {
      const check = nextCheck(kind, [], resources);
      expect(check?.kind).toBe(kind);
      expect(check === null ? 'missing' : checkProblem(check)).toBeNull();
    }
  });
});

describe('row identity', () => {
  const ids = (slots: { id: number }[]) => slots.map((slot) => slot.id);
  const initial = reconcileSlots([], [fuel, ironSale]);

  it('survives edits, removals and reordering', () => {
    expect(ids(initial)).toEqual([1, 2]);
    expect(ids(reconcileSlots(initial, [fuel, iceSale]))).toEqual([1, 2]);
    expect(ids(reconcileSlots(initial, [ironSale]))).toEqual([2]);
    expect(ids(reconcileSlots(initial, [ironSale, fuel]))).toEqual([2, 1]);
  });

  it('gives a fresh identity to another kind and to duplicates', () => {
    expect(ids(reconcileSlots(initial, [toll, ironSale]))).toEqual([3, 2]);
    expect(new Set(ids(reconcileSlots([], [fuel, fuel, fuel]))).size).toBe(3);
  });
});

describe('wording', () => {
  it('describes checks in both languages', () => {
    expect(describeCheck(fuel, 'en', resources)).toBe('Fuel, at least 40%');
    expect(describeCheck(fuel, 'fr', resources)).toBe('Carburant, au moins 40\u00a0%');
    expect(describeCheck(ironSale, 'en', resources)).toBe('Iron, selling price at least 12.5');
    expect(describeCheck(ironPurchase, 'fr', resources)).toBe('Iron, prix d’achat au plus 8');
    expect(describeCheck({ kind: 'quiet', radius: 5 }, 'en', resources)).toBe(
      'No hostiles within 5 parsecs',
    );
  });

  it('falls back to the identifier of an unlisted resource', () => {
    expect(describeCheck(homeIron, 'en', [])).toBe('iron, stock at the home port at least 20');
  });
});

describe('server markup', () => {
  it('opens the tray when empty and offers the ten kinds', () => {
    const html = render();
    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain('No conditions yet.');
    expect(html.match(/class="rack-key"/g)).toHaveLength(10);
    expect(tags(html, 'li')).toHaveLength(0);
  });

  it('cannot submit or feed the surrounding form', () => {
    const html = render({ value: [fuel, ironSale, homeIron, landing] });
    const buttons = tags(html, 'button');
    expect(buttons.length).toBeGreaterThan(0);
    expect(buttons.every((tag) => tag.includes('type="button"'))).toBe(true);
    expect(tags(html, 'form')).toHaveLength(0);
    for (const tag of [...buttons, ...tags(html, 'input'), ...tags(html, 'select')]) {
      expect(tag).not.toMatch(/\sname=/);
      expect(tag).not.toMatch(/\srequired/);
    }
  });

  it('names rows, fields and removal keys', () => {
    const html = render({ value: [fuel, ironSale] });
    expect(html).toContain('aria-label="Fuel, at least 40%"');
    expect(html).toContain('aria-label="Fuel, at least, percent"');
    expect(html).toContain('aria-label="Remove: Fuel, at least 40%"');
    expect(html).toContain('aria-label="Trade side"');
    expect(html).toContain('2 of 8 conditions');
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-expanded="false"');
  });

  it('describes each field with an element that exists', () => {
    const html = render({ value: [{ kind: 'fuel', minimumPercent: 140 }, toll] });
    for (const tag of tags(html, 'input')) {
      const references = /aria-describedby="([^"]*)"/.exec(tag)?.[1]?.split(' ') ?? [];
      expect(references.length).toBeGreaterThan(0);
      for (const id of references) expect(html).toContain(`id="${id}"`);
    }
  });

  it('renders French copy and decimal marks', () => {
    const html = render({ value: [ironSale], language: 'fr' });
    expect(html).toContain('lang="fr"');
    expect(html).toContain('Conditions de vol');
    expect(html).toContain('value="12,5"');
    expect(html).toContain('Brouillon local, non signé.');
  });

  it('writes the status in words beside the reading', () => {
    const html = render({
      value: [fuel, toll, landing],
      measure: (check) =>
        check.kind === 'fuel'
          ? { status: 'ok', text: '62%' }
          : check.kind === 'toll'
            ? { status: 'blocked', text: '180' }
            : { status: 'unknown', text: 'No signal' },
    });
    expect(html).toContain('>Met</span>');
    expect(html).toContain('>62%</span>');
    expect(html).toContain('>Not met</span>');
    expect(html).toContain('>Unknown</span>');
    for (const status of ['ok', 'blocked', 'unknown']) {
      expect(html).toContain(`data-status="${status}"`);
    }
  });

  it('shows no reading without a measure', () => {
    const html = render({ value: [fuel] });
    expect(html).toContain('data-status="idle"');
    expect(html).not.toContain('rack-readout');
  });

  it('flags received faults without measuring or rewriting them', () => {
    const update = vi.fn();
    const measure = vi.fn(() => ({ status: 'ok' as const, text: 'fine' }));
    const html = render({
      value: [{ kind: 'fuel', minimumPercent: 140 }, toll, { kind: 'toll', ceiling: 5 }],
      update,
      measure,
    });
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('Maximum: 100.');
    expect(html).toContain('Same condition as an earlier one.');
    expect(html.match(/data-status="fault"/g)).toHaveLength(2);
    expect(measure).toHaveBeenCalledTimes(1);
    expect(measure).toHaveBeenCalledWith(toll);
    expect(update).not.toHaveBeenCalled();
  });

  it('keeps an unlisted resource selected and says so', () => {
    const html = render({ value: [{ ...homeIron, resource: 'spice' }] });
    expect(html).toContain('spice (not listed)');
    expect(html).toContain('This resource is no longer listed.');
  });

  it('disables variants already used by another row', () => {
    const html = render({ value: [ironSale, iceSale] });
    expect(html).toContain('Ice (already set)');
    expect(html).toContain('Iron (already set)');
  });

  it('closes the tray and the add key at eight checks', () => {
    const html = render({ value: fullStack });
    const toggle = tags(html, 'button').find((tag) => tag.includes('rack-toggle'));
    expect(toggle).toContain('disabled=""');
    expect(html).toContain('Rack full, eight conditions');
    expect(html).not.toContain('rack-tray');
  });

  it('disables every control when disabled', () => {
    for (const value of [[], [fuel, ironSale, landing]]) {
      const html = render({ value, disabled: true });
      const controls = ['button', 'input', 'select'].flatMap((name) => tags(html, name));
      expect(controls.length).toBeGreaterThan(0);
      expect(controls.every((tag) => tag.includes('disabled=""'))).toBe(true);
    }
  });

  it('explains why price and stock are unavailable without resources', () => {
    expect(render({ resources: [] })).toContain('need at least one listed resource');
    expect(render()).not.toContain('need at least one listed resource');
  });

  it('escapes resource names', () => {
    const html = render({
      value: [ironSale],
      resources: [{ id: 'iron', name: '<img src=x>' }],
    });
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img');
  });
});
