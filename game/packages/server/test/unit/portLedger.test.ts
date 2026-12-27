/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
/** @verifies docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
import type pg from 'pg';
import { describe, expect, it, vi } from 'vitest';
import * as locks from '../../src/services/hullLocks.js';
import * as rebase from '../../src/sim/rebase.js';
import { PORT_READING_DAYS, type ResourceBundle } from '@atg/shared';
import { config } from '../../src/config.js';
import { notices } from '../../src/messages/catalogue.js';
import { heldAtPort, openReceipt, portDay, portReading, settlePort } from '../../src/services/portLedger.js';

const start = Date.UTC(2026, 11, 27);
const world = 'port', host = 'owner';

/** The real ledger reads and writes the same row. The double only holds
 * the inserts, so no database or clock worker is needed for either view. */
function ledger(day: number) {
  const receipt = {
    id: 'job', body_id: world, ship_id: 'ship', host_id: host, player_id: 'pilot',
    service: 'repair', started_at: new Date(start), as_of: new Date(start), day_ms: day,
    state: 'open', delivered: 0, rate: 97, used: {}, earned: {}, materials: { steel_l: 0.32, steel_h: 0.09 },
    line: { service: 'repair', quantity: 6, price: { resource: 'ore', unitT: 1, heavyT: 2 } },
    payment: { received: { ore: 6, fuel_hot: 3 } },
  };
  const posted: unknown[] = [];
  const claims: ResourceBundle = {};
  const stock: ResourceBundle = {};
  let active = true;
  const c = { query: async (sql: string, args: unknown[]) => {
    if (sql.includes('FROM port_postings')) return { rows: posted };
    if (sql.includes('FROM port_receipts')) return { rows: active ? [receipt] : [] };
    if (sql.includes('INSERT INTO port_postings')) {
      const [, body, owner, service, from, to, earned, used] = args;
      expect([body, owner]).toEqual([world, host]);
      posted.push({ service, started_ms: from, posted_ms: to, earned, used });
    } else if (sql.includes('INSERT INTO exchange_claims')) {
      const [, player, reason, key, tons] = args;
      expect([player, reason]).toEqual(['pilot', 'port_return']);
      Object.assign(claims, { [String(key)]: tons });
    } else if (sql.includes('INSERT INTO planet_stock')) {
      Object.assign(stock, { [String(args[1])]: args[2] });
    } else if (sql.includes('UPDATE port_receipts')) active = false;
    return { rows: [], rowCount: 0 };
  } } as unknown as pg.PoolClient;
  return { c, receipt, posted, stock, claims, read: (at: number) => portReading(c, world, host, at) };
}

it('refuses a concurrent use of the same ticket even for a different service', async () => {
  const line = { service: 'landing' as const, price: { resource: 'ore' as const, unitT: 1 }, quantity: 1 };
  const writes: string[] = [];
  const c = { query: async (sql: string) => {
    writes.push(sql);
    return { rows: [] };
  } } as unknown as pg.PoolClient;
  await expect(openReceipt(c, { bodyId: world, hostId: host, ref: 'visit', ally: false, payerId: 'payer', lines: [line] },
    'pilot', 'ship', line, { received: { ore: 1 }, receivedT: 1, replacedT: 0 }, start))
    .rejects.toMatchObject({ refusal: notices.portDuplicate });
  expect(writes).toHaveLength(1);
});

describe.each([1, 3600])('port ledger at ×%i', speed => {
  const day = 86_400_000 / speed;
  it('catches up a delayed parking day without rolling the world back', async () => {
    const through = start + 2 * day + 1;
    const job = {
      id: 'lot', body_id: world, ship_id: 'ship', host_id: host, player_id: 'pilot',
      service: 'parking', started_at: new Date(start), as_of: new Date(start), day_ms: day,
      state: 'open', delivered: 1, rate: 0, used: {}, earned: { ore: 1 }, materials: {},
      line: { service: 'parking', quantity: 2, price: { resource: 'ore', unitT: 1 } },
      payment: { received: { ore: 2 } }, stock_at: new Date(through),
    };
    const lock = vi.spyOn(locks, 'lockGround').mockResolvedValue();
    const update = vi.spyOn(rebase, 'recomputePlanetRates').mockResolvedValue(null);
    const writes: [string, unknown[]][] = [];
    const c = { query: async (sql: string, args: unknown[]) => {
      if (sql.includes('FROM port_receipts')) return { rows: [job] };
      if (sql.includes('FROM ships')) return { rowCount: 1 };
      writes.push([sql, args]);
      if (sql.includes('INSERT INTO events')) return { rows: [{ id: 'later' }] };
      if (sql.includes('UPDATE port_receipts')) return { rows: [{ ...job, delivered: args[6] }] };
      return { rows: [] };
    } } as unknown as pg.PoolClient;
    try {
      await portDay(c, { id: 'edge', kind: 'port_day', dueAt: new Date(start + day),
        payload: { receiptId: job.id, shipId: job.ship_id, bodyId: world } });
      const values = (part: string) => writes.find(([sql]) => sql.includes(part))?.[1];
      expect(values('INSERT INTO port_postings')?.slice(4, 7)).toEqual([start + day, start + day, { ore: 1 }]);
      expect(values('INSERT INTO planet_stock')).toEqual([world, 'ore', 1, new Date(through)]);
      expect(values('UPDATE port_receipts')?.[1]).toBe('done');
      expect(values('UPDATE ships SET warehouse_id=NULL')).toEqual(['ship']);
      expect(values('INSERT INTO events')).toBeUndefined();
      expect(update).toHaveBeenCalledWith(c, world, through);
    } finally { lock.mockRestore(); update.mockRestore(); }
  });

  it('cuts the rolling month through either steel identically before and after the late event', async () => {
    const saved = config.TIME_SCALE;
    try {
      config.TIME_SCALE = speed;
      const { c, receipt, read, posted, stock, claims } = ledger(day);
      const during = heldAtPort(receipt, start + day / 100);
      expect(during.ore).toBe(6);
      expect(during.fuel_hot).toBe(3);
      expect(during.steel_l).toBeCloseTo(0.223, 9);
      expect(during.steel_h).toBe(0.09);
      const end = start + day;
      expect(heldAtPort(receipt, end)).toEqual({ ore: 6, fuel_hot: 3 });
      const cuts = [0, 2, 4, 6].map(n => start + PORT_READING_DAYS * day + Math.round(n * day / receipt.rate));
      const projected = await Promise.all(cuts.map(read));
      expect(projected[0]!.repair!.earned.ore).toBeCloseTo(3.4, 8);
      expect(projected[1]!.repair!.used.steel_h).toBeCloseTo(0.09, 8);
      expect(projected[2]!.repair!.used.steel_l).toBeUndefined();
      expect(projected[3]).toEqual({});
      await settlePort(c, world, end, true);
      await settlePort(c, world, end, true);
      expect(posted).toHaveLength(2);
      expect(stock.ore! + claims.ore!).toBeCloseTo(6, 10);
      expect(stock.fuel_hot! + claims.fuel_hot!).toBeCloseTo(3, 10);
      expect(await Promise.all(cuts.map(read))).toEqual(projected);
    } finally { config.TIME_SCALE = saved; }
  });
});
