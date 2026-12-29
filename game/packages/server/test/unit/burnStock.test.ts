/** @spec docs/BACKLOG.md#O5-45 | docs/DESIGN_GUIDE.md §6.5 | docs/DAT.md §14.192 */
/** @verifies docs/BACKLOG.md#O5-45 | docs/DESIGN_GUIDE.md §6.5 | docs/DAT.md §14.192 */
import { describe, expect, it } from 'vitest';
import { burnPrice, newWork } from '@atg/shared';
import { deliveryKind, orderSubject } from '../../src/services/orderClock.js';
import { dayMs, serveSites, workRow, workReturn, worksStore, type SiteWork } from '../../src/services/works.js';

const row = (over: Record<string, unknown> = {}) => ({
  id: 'burn', body_id: 'world', host_id: 'smelter', building_id: null, kind: 'burn', cargo: false,
  payload: { name: 'ore', fuel: 'fuel_cold', tonnes: 80 }, price: { ore: 80e6, fuel_cold: 8e6 }, prepaid: false,
  total_ms: String(2 * dayMs()), done_ms: '0', state: 'waiting', waiting_for: [], as_of: new Date(0),
  turn_at: null, started_at: new Date(0), told_at: null, due_at: null, ...over,
});
const burn = (over: Partial<SiteWork> = {}): SiteWork => ({ ...workRow(row()), burnLevel: 1, ...over });
const shift = (burnPace?: number) => ({
  stockRates: {} as Record<string, number>, flows: [] as { resource: string; tPerDay: number; source: unknown }[],
  industries: [{ buildingId: 'smelter', ...(burnPace !== undefined && { burnPace }) }],
});
const serve = (works: SiteWork[], pace: number | undefined, stock: Record<string, number> = { ore: 100, fuel_cold: 100 }) => {
  const rates = shift(pace);
  return { rates, served: serveSites(works, stock, {}, rates as never, true) };
};

describe('a burning on its row', () => {
  it('is a paid order of its smelter that every other work goes before', () => {
    const w = workRow(row());
    expect(w).toMatchObject({ kind: 'burn', yields: true, buildingId: 'burn' });
    expect(w.order?.hostId).toBe('smelter');
    expect(deliveryKind(w.order!)).toBe('work_step');
    expect(orderSubject(w)).toMatchObject({ name: 'ore', hostId: 'smelter', store: 'world' });
    expect(workRow(row({ kind: 'batch', payload: {} }))).not.toHaveProperty('yields');
  });

  it('gives nothing back', () => {
    expect(workReturn(burn({ doneMs: dayMs(), state: 'running' }))).toEqual({});
  });
});

describe('the pace of the smelter', () => {
  it('sets the length and the flows of the world', () => {
    const { rates, served } = serve([burn()], 1);
    expect(served.works[0]).toMatchObject({ state: 'running', totalMs: 2 * dayMs() });
    expect(rates.stockRates.ore).toBeCloseTo(-40, 6);
    expect(rates.stockRates.fuel_cold).toBeCloseTo(-4, 6);
    expect(rates.flows.map((f) => [f.resource, f.source])).toEqual([
      ['ore', { kind: 'works', id: 'burn' }], ['fuel_cold', { kind: 'works', id: 'burn' }],
    ]);
    expect(serve([burn({ burnLevel: 3 })], 1).served.works[0]!.totalMs).toBe(dayMs() / 2);
  });

  it('keeps the built share when the crew changes', () => {
    const half = serve([burn({ doneMs: dayMs(), state: 'running' })], 0.5).served.works[0]!;
    expect(half.totalMs - half.doneMs).toBeCloseTo(2 * dayMs(), -1);
  });

  it('burns nothing without a crew or a smelter at work, and starts again with one', () => {
    for (const w of [serve([burn()], 0), serve([burn()], undefined), serve([burn({ burnLevel: undefined })], 1)]) {
      expect(w.served.works[0]).toMatchObject({ state: 'waiting', waitingFor: [], doneMs: 0 });
      expect(w.rates.flows).toEqual([]);
    }
    const stopped = serve([burn({ doneMs: 500, state: 'running' })], 0).served.works[0]!;
    expect(serve([stopped], 1).served.works[0]).toMatchObject({ state: 'running', doneMs: 500 });
  });

  it('waits first when the store runs short, and tells the client so', () => {
    const build: SiteWork = { ...burn(), ...newWork({ ore: 40 }, dayMs(), 'build'), kind: 'habitat', yields: undefined, order: undefined };
    const { served } = serve([burn(), build], 1, { ore: 2, fuel_cold: 100 });
    expect(served.works.map((w) => `${w.id} ${w.state}`)).toEqual(['burn waiting', 'build running']);
    expect(worksStore(served, {}).queue.find((w) => w.id === 'burn')).toMatchObject({ yields: true });
    expect(burnPrice('ore', 'fuel_cold', 80)).toEqual({ ore: 80, fuel_cold: 8 });
  });
});
