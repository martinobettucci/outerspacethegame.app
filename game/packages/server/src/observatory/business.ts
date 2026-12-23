/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import type pg from 'pg';
import type { TradeChannel } from './tradeMeasures.js';
import { observe } from './journal.js';
import { evalShipSurvival, shipFuelState, evalShipFuel } from '../sim/shipDrain.js';

/** One continuous debit from arrival through the last receipt. If either
 * clock has been reset mid-stop, the unobserved part is not imputed. */
export async function waitingCost(c: pg.PoolClient, shipId: string, at: number) {
  const {
    rows: [s],
  } = await c.query('SELECT * FROM ships WHERE id=$1', [shipId]);
  if (
    !s ||
    s.status !== 'hovering' ||
    s.follow_ship_id ||
    s.harvesting_star_id ||
    !s.fuel_as_of ||
    !s.survival_as_of
  )
    return null;
  const since = new Date(s.survival_as_of).getTime();
  if (since !== new Date(s.fuel_as_of).getTime()) return null;
  const tank = shipFuelState(s),
    end = evalShipFuel(s, at);
  const food = evalShipSurvival(s, at);
  if (end.type !== tank.type || since > at) return null;
  return {
    since,
    used: {
      ['fuel_' + tank.type]: Math.max(0, Number(tank.units) - end.units),
      food: Math.max(0, Number(s.survival.food) - food.food),
      water: Math.max(0, Number(s.survival.water) - food.water),
      oxygen: food.oxygen === null ? 0 : Math.max(0, Number(s.survival.oxygen) - food.oxygen),
    },
  };
}
export interface TradeReading {
  id: string;
  trader: string;
  owner: string | null;
  world: string;
  ship: string;
  channel: TradeChannel;
  give: string;
  take: string;
  given: number;
  taken: number;
  fee: number;
}
export async function bargain(c: pg.PoolClient, now: number, trade: TradeReading) {
  return observe(c, 'bargain', trade.id, now, { ...trade, wait: await waitingCost(c, trade.ship, now) });
}
export async function deaths(
  c: pg.PoolClient,
  now: number,
  cause: string,
  dead: readonly { id: string }[],
) {
  for (const subject of dead) {
    await observe(c, 'personnel', 'death:' + subject.id, now, { kind: 'death', cause });
  }
}
export async function loseOfficers(
  c: pg.PoolClient,
  now: number,
  host: 'building' | 'ship' | 'planet',
  id: string,
  cause: string,
) {
  const result = await c.query<{ id: string }>(
    `DELETE FROM npcs WHERE bound_host_type=$1 AND bound_host_id=$2 RETURNING id`,
    [host, id],
  );
  await deaths(c, now, cause, result.rows);
  return result.rows;
}
