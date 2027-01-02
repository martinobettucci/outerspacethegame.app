/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
import { heldAtPort } from '../services/portLedger.js';
/** @spec docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §19 | docs/DESIGN_GUIDE.md §3.2/4.2/12 | docs/FLIGHT.md §5 | docs/SCHEMA.md §108 | docs/DAT.md §14.88 */
/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import type pg from 'pg';
import { isAmmSlot } from '@atg/shared';
import { ESCROW_BUNDLES_SQL } from '../services/exchangeBase.js';
import { aggregateCensus } from '../sim/census.js';
import { observe } from './journal.js';

/** One statement guarantees a consistent source snapshot under READ COMMITTED:
 * a market transfer can never be seen on both sides of the balance sheet. */
export async function collectCensus(c: pg.PoolClient, nowMs: number) {
  const { rows } = await c.query(`
 SELECT 'world' AS kind,resource, amount_t AS amount, rate_t_per_day AS rate,as_of AS stamp,NULL::jsonb AS contents
 FROM planet_stock
 UNION ALL SELECT 'port',NULL,NULL,NULL,NULL,to_jsonb(r) FROM port_receipts r WHERE state='open'
 UNION ALL SELECT 'hold',NULL,NULL,NULL,NULL,cargo FROM ships
 UNION ALL SELECT 'hold',NULL,NULL,NULL,NULL,founding_supplies FROM ships WHERE founding_supplies IS NOT NULL
 UNION ALL SELECT 'market',NULL,NULL,NULL,NULL,config FROM buildings WHERE key='market'
 UNION ALL SELECT 'escrow',resource,amount,NULL,NULL,NULL FROM (${ESCROW_BUNDLES_SQL}) custody
 UNION ALL SELECT 'residents',NULL,COALESCE(SUM(population),0),NULL,NULL,NULL FROM bodies
 WHERE body_type='planet' AND owner_id IS NOT NULL AND COALESCE((config->>'annihilated')::boolean,false)=false
 UNION ALL SELECT 'worldCount',NULL,count(DISTINCT body_id),NULL,NULL,NULL FROM planet_stock
 `);
  type Bundle = Record<string, number>;
  const stock: Parameters<typeof aggregateCensus>[0] = [];
  const ships: Bundle[] = [],
    pools: Bundle[] = [],
    escrow: Bundle[] = [];
  let residents = 0,
    bodyCount = 0;
  for (const r of rows) {
    switch (r.kind) {
      case 'world':
        stock.push({
          resource: r.resource,
          amountT: Number(r.amount),
          ratePerDayT: Number(r.rate),
          asOfMs: new Date(r.stamp).getTime(),
        });
        break;
      case 'port':
        escrow.push(heldAtPort(r.contents, nowMs));
        break;
      case 'hold':
        ships.push(r.contents ?? {});
        break;
      case 'residents':
        residents = Number(r.amount);
        break;
      case 'worldCount':
        bodyCount = Number(r.amount);
        break;
      case 'escrow':
        escrow.push({ [r.resource]: Number(r.amount) });
        break;
      case 'market':
        for (const slot of Array.isArray(r.contents?.slots) ? r.contents.slots : []) {
          if (isAmmSlot(slot)) pools.push({ [slot.pool.x]: slot.pool.rx, [slot.pool.y]: slot.pool.ry });
        }
    }
  }
  const totals = aggregateCensus(stock, ships, nowMs, pools, escrow);
  const meta = {
    sources: ['planet_stock', 'ship_cargo', 'amm_pools', 'exchange_escrow', 'port_advances'],
    bodyCount,
    shipCount: ships.length,
  };
  const {
    rows: [row],
  } = await c.query(
    `INSERT INTO census_snapshots (taken_at,totals,meta)
  VALUES(to_timestamp($1/1000.0),$2,$3) RETURNING id`,
    [nowMs, JSON.stringify(totals), JSON.stringify(meta)],
  );
  await observe(c, 'census', String(row.id), nowMs, {
    cells: totals.fuel_cells.totalT,
    residents,
    complete: true,
  });
  return { id: String(row.id), totals, residents };
}
