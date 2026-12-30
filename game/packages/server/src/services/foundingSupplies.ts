/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 */
/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 */
/** @spec docs/BACKLOG.md#O6-72 | docs/DAT.md §14.88 */
/** @spec docs/BACKLOG.md#O2-39 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/** @spec docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §19 | docs/DESIGN_GUIDE.md §3.2/4.2/12 | docs/FLIGHT.md §5 | docs/SCHEMA.md §108 | docs/DAT.md §14.88 */
/** @spec docs/BACKLOG.md#O6-49 | docs/DESIGN_GUIDE.md §12 | docs/DAT.md §14.88 */
import {
  foundingSupplies, hasLivingResidents, homeAfterLaunch, residentsOf, shareFoundingSupplies, FOODS, worldTable,
  type FlightDestination, type HomeShortage, type LaunchDraw, type Residents, type ResourceBundle, type SupplyLine,
} from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { requireWorldService } from '../custody/worldAccess.js';
import { notices } from '../messages/catalogue.js';
import { evalLazy } from '../sim/lazy.js';
import { privilegesAt } from './diplomacyCore.js';
import { schoolReading, schoolUse, supplyCalendar } from '../sim/population.js';
import { loadProductionSnapshot } from '../sim/rebase.js';
import { CommandError } from './planets.js';
import { validExpedition } from './settlement.js';

type Row = pg.QueryResultRow;
const SOURCES = [...FOODS, 'water', 'oxygen', 'fuel_cells'] as string[];

/** Passengers aboard, people by people. */
export function passengersOf(ship: Row): Residents {
  return residentsOf({ children: Number(ship.settlers_children ?? 0), actives: Number(ship.settlers_actives ?? 0),
    seniors: Number(ship.settlers_seniors ?? 0) }, ship.settlers_peoples);
}

/** Expeditions about to leave without the supplies of their future world. */
export function unsupplied(ships: readonly Row[]) {
  return ships.filter((ship) => !ship.founding_supplies && validExpedition(ship));
}

/** The captain's world that stocks a founding voyage, unless the hulls only
 * move between two of the captain's worlds. */
export async function foundingWorld(
  c: pg.PoolClient, player: string, ships: readonly Row[], destination: FlightDestination,
): Promise<string | null> {
  const home = ships[0]?.docked_body_id ?? ships[0]?.hover_body_id;
  if (!home || !('bodyId' in destination)) return null;
  const { rows } = await c.query(
    `SELECT h.id FROM bodies h JOIN bodies d ON d.id=$2 AND d.owner_id IS DISTINCT FROM h.owner_id
       WHERE h.id=$1 AND h.owner_id=$3`, [home, destination.bodyId, player],
  );
  return rows[0]?.id ?? null;
}

/** Take the supplies of every expedition of this departure from the world
 * it leaves. The caller holds the world and the hulls. A check reads the
 * same stock without taking anything. A preview is a check that locks no
 * stock, for a read only transaction, and names nothing when the stock is
 * short. People who abandon a world never
 * stay behind for a missing ton: they board without the supplies.
 * It returns the part of each hull, the same for a check and for a take.
 * @spec docs/BACKLOG.md#O6-49 | docs/DAT.md §14.88, §14.98 */
export async function loadFoundingSupplies(
  client: pg.PoolClient, bodyId: string, ships: readonly Row[], nowMs: number,
  mode: 'take' | 'check' | 'preview' | 'ifStocked' = 'take',
) {
  const leaving = unsupplied(ships);
  const parts = new Map<string, ResourceBundle>();
  if (!leaving.length) return parts;
  await requireWorldService(client, bodyId, 'hostSupply', true);
  const { rows } = await client.query(
    `SELECT resource,amount_t,rate_t_per_day,as_of FROM planet_stock
       WHERE body_id=$1 AND resource=ANY($2::text[]) ORDER BY resource${mode === 'preview' ? '' : ' FOR UPDATE'}`,
    [bodyId, SOURCES],
  );
  const stock = Object.fromEntries(rows.map((row) => [row.resource, evalLazy(
    { amount: row.amount_t, ratePerDay: row.rate_t_per_day, asOfMs: new Date(row.as_of).getTime() },
    nowMs, config.TIME_SCALE, { min: 0 },
  )]));
  const parties = leaving.map(passengersOf);
  const { lines, draw } = foundingSupplies(stock, parties);
  if (!draw) {
    if (mode === 'ifStocked' || mode === 'preview') return parts;
    const short = (key: SupplyLine['key']) =>
      Math.ceil((lines.find((line) => line.key === key)?.missing ?? 0) * 10) / 10;
    throw new CommandError('insufficient_resources',
      parties.some(hasLivingResidents)
        ? notices.foundingSuppliesShort(short('food'), short('water'), short('oxygen'))
        : notices.foundingCoolantShort(short('water')));
  }
  const shares = shareFoundingSupplies(draw, parties);
  for (const [i, ship] of leaving.entries()) parts.set(ship.id, shares[i]!);
  if (mode === 'check' || mode === 'preview') return parts;
  for (const [resource, tons] of Object.entries(draw)) {
    await client.query(
      `UPDATE planet_stock SET amount_t=$3,as_of=to_timestamp($4/1000.0) WHERE body_id=$1 AND resource=$2`,
      [bodyId, resource, stock[resource]! - tons, nowMs],
    );
  }
  for (const ship of leaving) {
    ship.founding_supplies = parts.get(ship.id);
    await client.query('UPDATE ships SET founding_supplies=$2 WHERE id=$1', [ship.id, ship.founding_supplies]);
  }
  return parts;
}

/** What a departure leaves too low on the world it leaves. Same rates and same
 * air rule as the reserves shown on that world. It never refuses an order. */
export async function lowAtHome(
  client: pg.PoolClient, bodyId: string, draw: LaunchDraw, nowMs: number,
): Promise<HomeShortage[]> {
  const snap = await loadProductionSnapshot(client, bodyId, nowMs);
  if (!snap) return [];
  const stock = Object.fromEntries(Object.entries(snap.stocks).map(([resource, amount]) =>
    [resource, { amount: amount ?? 0, ratePerDay: snap.rates.stockRates[resource as keyof typeof snap.rates.stockRates] ?? 0 }]));
  const school = schoolReading(snap, nowMs);
  const { illnessDecay } = await privilegesAt(client, bodyId, snap.ownerId);
  return homeAfterLaunch({ stock,
    shift: snap.shift, supplyCalendar: supplyCalendar(snap, nowMs, config.TIME_SCALE, illnessDecay),
    table: { ...worldTable(snap.rates), training: schoolUse(snap, school) } }, draw);
}

/** The last settler ashore brings the supplies back to the stock. Call it
 * while the settlers are still aboard, with fresh stock clocks. */
export async function unloadFoundingSupplies(client: pg.PoolClient, bodyId: string, ship: Row, nowMs: number) {
  for (const [resource, tons] of Object.entries((ship.founding_supplies ?? {}) as Record<string, number>)) {
    await client.query(
      `INSERT INTO planet_stock(body_id,resource,amount_t,as_of) VALUES($1,$2,$3,to_timestamp($4/1000.0))
         ON CONFLICT(body_id,resource) DO UPDATE SET amount_t=planet_stock.amount_t+$3`,
      [bodyId, resource, tons, nowMs],
    );
  }
}
