/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/DESIGN_SYSTEM_APP.md §14.106 | docs/MANUAL_PLAN.md §10.90 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §12/§13 | docs/GAME_BOOK.md §6/22 | docs/DESIGN_GUIDE.md §3.5/8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.13/14.28–14.29 | docs/MANUAL_PLAN.md §10.7 | docs/OVERHAUL.md §O6.16 */
import { describe, expect, it } from 'vitest';
import { despatch, type Reserve } from './despatch';
interface Call {
  readonly name: string;
  readonly args: readonly unknown[];
}
const base = {
  w: 250,
  h: 66,
  food: 0.8,
  water: 0.8,
  air: 0.8 as number | null,
  days: 42,
  threshold: 0.25,
  t: 0,
  still: false,
  lang: 'en' as 'en' | 'fr',
  reserves: undefined as Reserve[] | undefined,
};
function render(over: Partial<typeof base> = {}): Call[] {
  const calls: Call[] = [],
    state = new Map<string, unknown>();
  const log = (name: string, args: readonly unknown[]): void => {
    calls.push({ name, args });
  };
  const gradient = { addColorStop: (...args: unknown[]): void => log('stop', args) };
  const ctx = new Proxy(
    {},
    {
      get: (_o, key) =>
        state.get(String(key)) ??
        ((...args: unknown[]): unknown => {
          log(String(key), args);
          return String(key).startsWith('create') ? gradient : undefined;
        }),
      set: (_o, key, value: unknown) => {
        state.set(String(key), value);
        log(`set ${String(key)}`, [typeof value === 'object' ? 'gradient' : value]);
        return true;
      },
    },
  ) as unknown as CanvasRenderingContext2D;
  const p = { ...base, ...over };
  despatch(ctx, p.w, p.h, p.reserves ?? [{ label: 'FOOD', fill: p.food }, { label: 'H2O', fill: p.water },
    { label: 'O2', fill: p.air }], p.days, p.threshold, p.t, p.still, p.lang);
  return calls;
}
const named = (calls: Call[], name: string): Call[] => calls.filter((c) => c.name === name);
const words = (calls: Call[]): unknown[] => named(calls, 'fillText').map((c) => c.args[0]);
const litLamps = (calls: Call[]): number => named(calls, 'createRadialGradient').length;
function inkOf(calls: Call[], word: string): string {
  const at = calls.findIndex((c) => c.name === 'fillText' && c.args[0] === word);
  return String(named(calls.slice(0, Math.max(at, 0)), 'set fillStyle').at(-1)?.args[0]);
}
describe('despatch', () => {
  it('draws only the permitted text, with N/A for missing air', () => {
    expect(words(render({ food: 0.5, water: 1.25, air: null }))).toEqual([
      'FOOD',
      '50',
      'H2O',
      '125',
      'O2',
      'N/A',
      '42d',
    ]);
  });
  it('leaves a bay empty for a crew that lives on two reserves', () => {
    const cells = { label: 'CELL', fill: 0.4 }, water = { label: 'H2O', fill: 0.7 };
    expect(words(render({ reserves: [water, cells] }))).toEqual(['H2O', '70', 'CELL', '40', '42d']);
  });
  it('keeps the three lowest of a mixed crew, in their own order', () => {
    const reserves = [['FOOD', 0.9], ['MEAL', 0.2], ['H2O', 0.5], ['O2', 0.8], ['CELL', 0.3]]
      .map(([label, fill]) => ({ label, fill }) as Reserve);
    expect(words(render({ reserves })).filter((w) => /[A-Z]/.test(String(w)))).toEqual(['MEAL', 'H2O', 'CELL']);
  });
  it.each<[number, string]>([
    [0, '0.0d'],
    [9.99, '9.9d'],
    [42.9, '42d'],
    [1e5, '100000d'],
    [NaN, '0.0d'],
  ])('formats %s days as %s', (days, label) => {
    expect(words(render({ days })).at(-1)).toBe(label);
  });
  it('writes the days as the French panel does', () => {
    expect(words(render({ days: 9.99, lang: 'fr' })).at(-1)).toBe('9,9j');
    expect(words(render({ days: 42.9, lang: 'fr' })).at(-1)).toBe('42j');
  });
  it.each<[number, string]>([
    [-1, '0'],
    [0.29, '29'],
    [0.999, '99'],
    [1, '100'],
    [9.99, '999'],
    [12, '>999'],
  ])('formats fill %s as %s', (food, label) => {
    expect(words(render({ food }))[1]).toBe(label);
  });
  it('turns amber strictly below threshold', () => {
    expect(inkOf(render({ food: 0.24 }), '24')).toContain('214,154,72');
    expect(inkOf(render({ food: 0.25 }), '25')).toContain('122,201,128');
  });
  it('blinks low and overflow lamps in opposite phases', () => {
    expect([0, 0.8].map((t) => litLamps(render({ food: 0.1, t })))).toEqual([0, 1]);
    expect([0, 0.8].map((t) => litLamps(render({ food: 1.1, t })))).toEqual([1, 0]);
    expect(litLamps(render({ food: 1, t: 0 }))).toBe(0);
  });
  it('ignores time when still, holding active lamps lit', () => {
    const p = { food: 0.1, water: 1.1, still: true };
    expect(render({ ...p, t: 1234.5 })).toEqual(render({ ...p, t: 0 }));
    expect(litLamps(render(p))).toBe(2);
    expect(render({ t: 0.3 })).not.toEqual(render({ t: 0.9 }));
  });
  it('fits uniformly, centres, and skips unusable sizes', () => {
    const calls = render({ w: 500, h: 200 });
    expect(named(calls, 'translate')[0]?.args).toEqual([0, 34]);
    expect(named(calls, 'scale')[0]?.args).toEqual([2, 2]);
    for (const w of [0, -1, NaN]) expect(render({ w })).toEqual([]);
  });
  it('stays finite and balanced on hostile input', () => {
    for (const v of [-1, 0, NaN, Infinity])
      for (const t of [NaN, Infinity, -5, 1e12]) {
        const calls = render({ food: v, water: v, air: v, days: v, threshold: v, t });
        for (const arg of calls.flatMap((c) => c.args)) {
          if (typeof arg === 'number') expect(Number.isFinite(arg)).toBe(true);
          else expect(String(arg)).not.toMatch(/NaN|Infinity/);
        }
        expect(named(calls, 'save').length).toBe(named(calls, 'restore').length);
      }
  });
});
