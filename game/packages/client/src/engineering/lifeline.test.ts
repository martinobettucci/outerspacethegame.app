/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** @verifies docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** @verifies docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
// lifePanel.test.ts
import { describe, expect, it } from 'vitest';
import { SUPPLY_FORECAST_DAYS } from '@atg/shared';
import { lifePanel, readout, type Days } from './lifeline';

type Call = readonly [name: string, args: readonly unknown[]];
function render(
  w = 312,
  h = 108,
  t = 0,
  d: readonly [Days, Days, Days] = [20, 7, 2],
  reduced = false,
): Call[] {
  const calls: Call[] = [];
  const gradient = {
    addColorStop: (...a: unknown[]) => {
      calls.push(['stop', a]);
    },
  };
  const ctx = new Proxy(
    {},
    {
      get:
        (_o, key) =>
        (...a: unknown[]) => {
          calls.push([String(key), a]);
          return String(key).startsWith('create') ? gradient : undefined;
        },
      set: (_o, key, v: unknown) => {
        calls.push([`set ${String(key)}`, [typeof v === 'object' ? 'gradient' : v]]);
        return true;
      },
    },
  ) as unknown as CanvasRenderingContext2D;
  lifePanel(ctx, w, h, t, d[0], d[1], d[2], reduced);
  return calls;
}
const named = (c: Call[], n: string) => c.filter(([name]) => name === n);
const texts = (c: Call[]) => named(c, 'fillText').map(([, a]) => a[0]);

describe('readout', () => {
  it.each<[Days, string, string]>([
    [null, '∞', 'ok'],
    ['covered', '≥' + SUPPLY_FORECAST_DAYS, 'ok'],
    [Infinity, '--', 'fault'],
    [NaN, '--', 'fault'],
    [-4, '0', 'crit'],
    [0.04, '<0.1', 'crit'],
    [2.99, '2.9', 'crit'],
    [3, '3.0', 'low'],
    [9.99, '9.9', 'low'],
    [10, '10', 'ok'],
    [29.99, '29', 'ok'],
    [1e9, '999+', 'ok'],
  ])('%s -> %s (%s)', (d, text, level) => expect(readout(d)).toMatchObject({ text, level }));
});

describe('lifePanel', () => {
  it('draws legends, counts and warning tags', () => {
    expect(texts(render())).toEqual([
      'FOOD',
      '20',
      'DAYS',
      'WATER',
      '7.0',
      'DAYS',
      'LOW',
      'AIR',
      '2.0',
      'DAYS',
      'CRIT',
    ]);
  });
  it('shows infinity only for null', () => {
    expect(texts(render(312, 108, 0, [null, Infinity, 5])).filter((s) => s === '∞')).toHaveLength(1);
  });
  it('freezes in reduced mode, moves otherwise, and loops', () => {
    expect(render(312, 108, 1, [20, 7, 2], true)).toEqual(render(312, 108, 17, [20, 7, 2], true));
    expect(render(312, 108, 1)).not.toEqual(render(312, 108, 2));
    expect(render(312, 108, 0)).toEqual(render(312, 108, 60));
  });
  it.each([
    [NaN, NaN],
    [Infinity, -Infinity],
    [-5, 0],
    [1e12, 1e12],
  ])('clamps %s x %s', (w, h) => {
    const calls = render(w, h, NaN);
    const [, , bw, bh] = named(calls, 'fillRect')[0]?.[1] ?? [];
    for (const v of [bw, bh]) {
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(4096);
    }
    const nums = calls.flatMap(([, a]) => a).filter((v): v is number => typeof v === 'number');
    expect(nums.every(Number.isFinite)).toBe(true);
  });
  it('balances save and restore', () => {
    const c = render();
    expect(named(c, 'save')).toHaveLength(named(c, 'restore').length);
  });
});
