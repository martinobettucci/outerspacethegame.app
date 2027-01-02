/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 */
/** @spec docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150 */
/** @spec docs/BACKLOG.md#O2-50 | docs/GEAR_CATALOG.md §1 | docs/DAT.md §14.139 | docs/SCHEMA.md §135 */
import { gameNow } from '../sim/devClock.js';
import type pg from 'pg';
import {
  cradleCapacity, cradleStopped, probeAtPad, sameProbeSite, totalFuelUnits,
  type CarriedProbe, type FlightDestination, type Plot,
} from '@atg/shared';
import { requireWorldService } from '../custody/worldAccess.js';
import { notices } from '../messages/catalogue.js';
import { chartInstant, lockTimeline } from '../sim/events.js';
import { evaluatedSlots, evalShipHull, rebaseShipDrain, type ShipRow } from '../sim/shipDrain.js';
import { assertOffSiege, assertShipFree, combatTransaction } from './combatRules.js';
import { contactAtRest } from './combatWatch.js';
import { atRest } from './crusaderWorkshops.js';
import { requireClearLines } from './diplomacyPorts.js';
import { assertShipUnlisted } from './exchange.js';
import { lockGround } from './hullLocks.js';
import { refreshOrbit, requireLiveProbe } from './lifeSupport.js';
import { CommandError } from './planets.js';
import { dispatchFlight } from './ships.js';

interface Stowed extends CarriedProbe {
  fuel: Record<string, number>;
  order: string[] | null;
  created: string;
}

type Order = { probeId: string } & (
  | { action: 'load' | 'unload'; carrierId?: string }
  | { action: 'launch'; destination: FlightDestination }
);

/** lockGround has already locked the captain's hulls. Do not take another
 * captain's hull lock just to refuse an order. */
async function owned(c: pg.PoolClient, owner: string, id: string) {
  const { rows: [ship] } = await c.query('SELECT * FROM ships WHERE id=$1', [id]);
  if (!ship) throw new CommandError('not_found', notices.shipNotFound);
  if (ship.owner_id !== owner) throw new CommandError('forbidden', notices.doNotCommandShip);
  await assertShipFree(c, id);
  await assertShipUnlisted(c, id);
  if (!cradleStopped(ship.status, ship.follow_ship_id) || ship.installing_item) {
    throw new CommandError('not_available', notices.cradleStop);
  }
  const world = ship.docked_body_id ?? ship.hover_body_id;
  if (world) await assertOffSiege(c, world);
  return ship;
}

/** A null orbit means the pad of a flying colony. The daily ledger is
 * deliberately not consulted here: no assembly takes place. */
async function pad(c: pg.PoolClient, owner: string, hull: ShipRow, carrierId?: string): Promise<string | null> {
  if (carrierId) {
    const carrier = carrierId === hull.id ? hull : await owned(c, owner, carrierId);
    if (!atRest(carrier) || !sameProbeSite(hull as Plot, carrier as Plot)) {
      throw new CommandError('not_available', notices.cradleSite);
    }
    return null;
  }
  const body = hull.docked_body_id ?? hull.hover_body_id;
  if (!body) throw new CommandError('not_available', notices.cradleSite);
  const { rows: [world] } = await c.query(`SELECT owner_id, EXISTS (
    SELECT FROM buildings WHERE body_id=$1 AND key='probe_pad' AND status='active'
  ) AS active FROM bodies WHERE id=$1`, [body]);
  if (world?.owner_id !== owner) throw new CommandError('forbidden', notices.planetNotYours);
  if (!world.active) throw new CommandError('not_available', notices.cradleSite);
  await requireWorldService(c, body, 'production', true);
  return body;
}

async function pack(c: pg.PoolClient, probe: ShipRow, hull: ShipRow, orbit: string | null, now: number): Promise<Stowed> {
  if (!probeAtPad({
    x: probe.x, y: probe.y, hullCategory: probe.hull_category,
    status: probe.status, hoverBodyId: probe.hover_body_id,
  }, hull as Plot, orbit)) {
    throw new CommandError('not_available', notices.cradleProbe);
  }
  if (probe.line_course?.held) throw new CommandError('not_available', notices.lineHeld);
  requireLiveProbe(probe, now);
  await requireClearLines(c, [probe]);
  const { hp } = evalShipHull(probe, now);
  const busy = await c.query(`SELECT 1 FROM fleet_members WHERE ship_id=$1
    UNION ALL SELECT 1 FROM ship_programmes WHERE ship_id=$1`, [probe.id]);
  if (hp <= 0 || busy.rowCount) throw new CommandError('not_available', notices.cradleProbe);
  const fuel = evaluatedSlots(probe, now);
  const saved = {
    id: probe.id, name: probe.name, level: Number(probe.probe_level ?? 1), hp,
    fuel, fuelUnits: totalFuelUnits(fuel),
    order: probe.fuel_order, created: probe.created_at,
  };
  // No independent flight, sight, drain or target while the probe is asleep.
  await c.query(`DELETE FROM events WHERE processed_at IS NULL AND
    ((kind IN ('ship_fuel_out','debris_loss','hull_repaired') AND payload->>'shipId'=$1)
      OR (kind IN ('combat_contact','combat_crossing') AND payload->>'target'=$1))`, [probe.id]);
  // Move the book before deleting the independent hull. A failed load
  // rolls both changes back with the order.
  await c.query('UPDATE probe_books SET bearer_id=$2 WHERE probe_id=$1', [probe.id, hull.id]);
  await c.query('DELETE FROM ships WHERE id=$1', [probe.id]);
  await refreshOrbit(c, probe, now);
  return saved;
}

export function cradleOrder(pool: pg.Pool, owner: string, id: string, order: Order, scale: number) {
  return combatTransaction(pool, async c => {
    const dest = order.action === 'launch' ? order.destination : undefined;
    const carrier = order.action === 'launch' ? undefined : order.carrierId;
    await lockTimeline(c, 'order');
    await lockGround(c, {
      owner, port: true, hulls: [id, carrier, order.action === 'load' ? order.probeId : null],
      worlds: dest && 'bodyId' in dest ? [dest.bodyId] : [],
    });
    const hull = await owned(c, owner, id);
    const capacity = cradleCapacity(hull.accessories ?? []);
    if (!capacity) throw new CommandError('not_available', notices.accessoryNotInstalled);
    const aboard: Stowed[] = hull.cradled_probes;
    const now = gameNow();
    await chartInstant(c, now);
    const orbit = dest ? null : await pad(c, owner, hull, carrier);
    const save = () => c.query('UPDATE ships SET cradled_probes=$2 WHERE id=$1', [id, JSON.stringify(aboard)]);
    const probeId = order.probeId;
    if (order.action === 'load') {
      if (aboard.length >= capacity) throw new CommandError('not_available', notices.cradleFull);
      const candidate = await owned(c, owner, probeId);
      aboard.push(await pack(c, candidate, hull, orbit, now));
      await save();
      return { probeId };
    }
    const index = aboard.findIndex(p => p.id === probeId);
    if (index < 0) throw new CommandError('not_available', notices.cradleEmpty);
    const p = aboard.splice(index, 1)[0]!;
    // Inserting the probe restores its own book before the cradle clears.
    const { rows: [probe] } = await c.query(`INSERT INTO ships
      (id, owner_id, hull_category, name, x, y, status, hover_body_id, probe_level, fuel, fuel_order, hull_hp, created_at)
      VALUES ($1,$2,'probe',$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
      [p.id, owner, p.name, hull.x, hull.y, orbit ? 'hovering' : 'idle', orbit, p.level, p.fuel,
        p.order ? JSON.stringify(p.order) : null, p.hp, p.created]);
    await save();
    if (dest) {
      // Any refusal rolls the probe back into its place, including fuel.
      const flight = await dispatchFlight(c, owner, p.id, dest, now, scale);
      return { probeId, ...flight };
    }
    if (!await refreshOrbit(c, probe, now)) await rebaseShipDrain(c, probe, now, 'tank');
    await contactAtRest(c, probeId, now);
    return { probeId };
  });
}
