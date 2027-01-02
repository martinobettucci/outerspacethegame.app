/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §3/§5/§9–10 | docs/COMBAT.md §9 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §5/§6 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §3 | docs/OVERHAUL.md §O6.2 | docs/DESIGN_GUIDE.md §6, §11.1–§11.2 */
import {
  BASE_STORAGE_ALLOWANCE_T, MARKET_SLOTS_BY_LEVEL, REPRICE_MIN_INTERVAL_MS, ammLpFeeBp, crewDayLimitT, isAmmSlot,
  type ExchangeBoard, type ExchangeListing, type ExchangePair, type ExchangePort, type PlanetSize, type ResourceBundle,
} from '@atg/shared';
import { config } from '../config.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { iso, ms, type Reader } from './exchangeBase.js';
import { rateSql } from './serviceRates.js';
import { slotsOf } from './exchangePools.js';

type Selected = NonNullable<ExchangeBoard['selected']>;

export async function exchangeMarkets(
  c: Reader, player: string, port: ExchangePort, stock: ResourceBundle, houseBp: number,
  lots: ExchangeListing[], nowMs: number, lock = false,
): Promise<Selected['markets']> {
  const { rows } = await c.query(
    `SELECT * FROM buildings WHERE body_id=$1 AND key='market' AND status='active'
       ORDER BY tile_index,id ${lock ? 'FOR UPDATE' : ''}`, [port.id],
  );
  if (!rows.length) return [];
  const { rows: totals } = await c.query(
    `SELECT market_building_id AS id, slot_index AS pos,
            sum(gave_t) FILTER (WHERE created_at>$2::timestamptz) AS daily,
            sum(gave_t) AS total FROM trades
       WHERE body_id=$1 AND market_building_id IS NOT NULL GROUP BY market_building_id,slot_index`,
    [port.id, new Date(nowMs - gameDaysToRealMs(1, config.TIME_SCALE))],
  );
  const { rows: policies } = await c.query(
    'SELECT * FROM exchange_slot_policy WHERE market_id=ANY($1::uuid[])', [rows.map((m) => m.id)],
  );
  // A market short of staff limits every pair, whatever its owner chose.
  const { rows: [crew] } = await c.query(`SELECT size,${rateSql('b','market')} AS rate FROM bodies b WHERE id=$1`, [port.id]);
  const crewLimitT = crew ? crewDayLimitT(BASE_STORAGE_ALLOWANCE_T[crew.size as PlanetSize], crew.rate) : undefined;
  return rows.map((m) => {
    const lookup = slotsOf(m);
    const count = MARKET_SLOTS_BY_LEVEL[m.level as 1 | 2 | 3];
    const slots = Array.from({ length: count }, (_, index): Selected['markets'][number]['slots'][number] => {
      if (lots.some((l) => l.marketId === m.id && l.slotIndex === index)) return { mode: 'listing', index };
      const slot = lookup[index];
      if (!slot) return null;
      const policy = policies.find((p) => p.market_id === m.id && p.slot_index === index);
      const volume = totals.find((r) => r.id === m.id && r.pos === index);
      const common = {
        index,
        available: port.own || !slot.whitelist.length || slot.whitelist.includes(player),
        dailyLimitT: slot.dailyLimitT, absoluteLimitT: slot.absoluteLimitT,
        dailyT: Number(volume?.daily ?? 0), lifetimeT: Number(volume?.total ?? 0),
        ...(crewLimitT !== undefined && { crewLimitT }),
        whitelist: port.own ? slot.whitelist : [],
      };
      if (isAmmSlot(slot)) {
        const { x, y, rx, ry } = slot.pool;
        return { ...common, mode: 'amm', x, y, rx, ry, lpBp: ammLpFeeBp(m.level),
          houseBp, acceptsVisitors: !!policy?.visitor_lp } satisfies ExchangePair;
      }
      const updated = policy?.priced_at ? ms(policy.priced_at) : slot.rateUpdatedAtMs ?? 0;
      return {
        ...common, mode: 'fixed', give: slot.give, get: slot.get, rate: slot.rate,
        stockT: common.available ? stock[slot.get] ?? 0 : null, nextPriceAt: iso(updated + REPRICE_MIN_INTERVAL_MS),
      } satisfies ExchangePair;
    });
    return { id: m.id, tileIndex: Number(m.tile_index), name: `Market ${Number(m.tile_index) + 1}`, level: Number(m.level), slots };
  });
}
