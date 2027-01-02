/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/GAME_BOOK.md §6/§12 | docs/DAT.md §14.90 | docs/SCHEMA.md §116 */
/** @spec docs/BACKLOG.md#O6-45 | docs/OBSERVATORY.md §§1, 2, 4.1, 5 | docs/BOURSE.md §2 | docs/BALANCE_LOG.md M8 | docs/SCHEMA.md §079 */
/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import type pg from 'pg';
import { bourseRules, SUPPLY_KEYS } from '@atg/shared';
import type { TradeChannel } from './tradeMeasures.js';
import { observe, observeAll } from './journal.js';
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
      ...Object.fromEntries(SUPPLY_KEYS.map((key) =>
        [key, Math.max(0, Number(s.survival[key] ?? 0) - (food[key] ?? 0))])),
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
/** One title credited to the house of a place. `trader` is the Sovereign from
 * whose receipt it was withheld. Keep it apart from bargains: M11 and the
 * reference prices read those alone. */
export interface HouseFee {
  key: string;
  at: number;
  world: string;
  owner: string;
  trader: string;
  resource: string;
  feeMt: number;
}
export async function houseFees(c: pg.PoolClient, fees: readonly HouseFee[]) {
  await observeAll(c, 'house_fee', fees.filter((fee) => fee.feeMt > 0).map(({ key, at, feeMt, ...fee }) => (
    { key, at, data: { ...fee, amount: feeMt / bourseRules.BOURSE_MT_PER_T } }
  )));
}
/** Both sides of each execution, in the transaction that posts its titles. */
export async function fillFees(c: pg.PoolClient, fills: readonly bourseRules.BourseFill[]) {
  await houseFees(c, fills.flatMap((f) => {
    const id = f.incomingOrderId + '/' + f.restingOrderId;
    const shared = { at: f.atMs, world: f.placeId, owner: f.ownerId };
    return [
      { ...shared, key: id + '/base', trader: f.buyer.playerId, resource: f.base, feeMt: f.baseFeeMt },
      { ...shared, key: id + '/quote', trader: f.seller.playerId, resource: f.quote, feeMt: f.quoteFeeMt },
    ];
  }));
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
/** A ruin may keep the building. Record the people lost before that happens. */
export async function loseBuildingStaff(c: pg.PoolClient, now: number, world: string, cause: 'nova' | 'extinction') {
  const { rows } = await c.query<{ id: string }>(
    'DELETE FROM npcs n USING buildings b WHERE b.body_id=$1 AND n.building_id=b.id RETURNING n.id',
    [world],
  );
  await deaths(c, now, cause, rows);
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
