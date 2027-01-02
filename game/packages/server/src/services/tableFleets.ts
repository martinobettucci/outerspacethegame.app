/** @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 */
import type pg from 'pg';
import {
  HULLS, installedUpgradeKeys, MEETING_SHIPS, paxMult, residentTotals, headcount, otherPeoples, VEHICLE_CARGO_CONTAINERS,
  type HullSize, type Plot, type TableBar, type TableCharacter, type TableFleet, type TableHull, type TablePacked,
  type TableResult, type TableUnit, type VehicleSize,
} from '@atg/shared';
import { activeSubjects } from '../custody/mobileGuard.js';
import { wallAt } from '../sim/devClock.js';
import { evalShipHull, type ShipRow } from '../sim/shipDrain.js';
import { hullRows } from './combatHulls.js';
import { tradeAllowance } from './combatRules.js';
import { ms } from './exchangeBase.js';
import { cargoItemIds } from './exchangeManifest.js';
import { passengersOf } from './foundingSupplies.js';
import { holdCapacity } from './hold.js';
import { passage } from './meetingFleet.js';
import type { DockedSide } from './meetingState.js';
import { CommandError } from './planets.js';
import { fleetWorks, settleStore } from './shipWorks.js';

type Conn = pg.PoolClient;
export interface LoadedFleet { fleet: TableFleet; ships: Map<string, ShipRow> }

const busyStore = (s: ShipRow) => !!s.crusader_infra ||
  Object.values(s.conversions ?? {}).some((x: any) => x?.workId);

/** Everything both captains have docked, in a fixed number of statements.
 * With `lock` the caller already holds the hulls, those packed included. */
export async function loadFleets(c: Conn, dock: readonly DockedSide[], now: number, lock = false): Promise<LoadedFleet[]> {
  const ids = dock.flatMap(d => d.berths.map(b => b.id));
  const players = dock.map(d => d.player);
  const hold = lock ? ' FOR UPDATE' : '';
  const rows = await hullRows(c, 's.id=ANY($1::uuid[])', [ids]);
  const npcs = (await c.query(`SELECT * FROM npcs WHERE owner_id=ANY($1::uuid[]) ORDER BY id${hold}`, [players])).rows;
  const units = (await c.query(
    `SELECT * FROM ground_units WHERE ship_id=ANY($1::uuid[]) ORDER BY id${hold}`, [ids])).rows;
  const packed = (await c.query(
    "SELECT * FROM ships WHERE freight_ship_id=ANY($1::uuid[]) AND status='cargo' ORDER BY id", [ids])).rows;
  const things = [...units, ...packed, ...npcs].map(r => r.id as string);
  const held = await activeSubjects(c, things);
  const sales = new Set((await c.query<{ asset_id: string }>(
    "SELECT asset_id FROM exchange_listings WHERE status='open' AND asset_id=ANY($1::uuid[])", [things],
  )).rows.map(r => r.asset_id));
  const reserved = (kind: string, id: string): TableBar | null =>
    held.has(`${kind}:${id}`) ? 'custody' : sales.has(id) ? 'sale' : null;
  const wall = wallAt(now);
  const result: LoadedFleet[] = [];
  for (const side of dock) {
    const mine = new Map(rows.filter(r => r.owner_id === side.player).map(r => [r.id as string, r]));
    const working = [...mine.values()].filter(busyStore);
    const works = working.length ? await fleetWorks(c, side.player, working, now) : null;
    const { remainingT } = await tradeAllowance(c, side.player, now);
    const hulls = side.berths.flatMap(({ id }): TableHull[] => {
      const s = mine.get(id);
      if (!s) return [];
      const cargo = Object.fromEntries(Object.entries(works?.get(id)?.cargo.stock ?? s.cargo ?? {})
        .map(([k, t]) => [k, Number(t)] as const).filter(([, t]) => t > 0));
      const serials = cargoItemIds(s);
      const freight = units.filter(u => u.ship_id === id && u.owner_id === side.player);
      const vehicles = packed.filter(p => p.freight_ship_id === id);
      const volume = [...freight.filter(u => u.status === 'cargo').map(u => u.size), ...vehicles.map(p => p.hull_size)]
        .reduce((n, size) => n + VEHICLE_CARGO_CONTAINERS[size as VehicleSize], 0);
      const def = HULLS[`${s.hull_category}_${s.hull_size}` as keyof typeof HULLS];
      return [{
        id, name: s.name, ...(s.issued_name && { issuedName: s.issued_name }), category: s.hull_category, size: s.hull_size,
        containers: holdCapacity(s), cargo,
        items: ((s.item_cargo ?? []) as string[]).map((key, i) => ({ key, id: serials[i] ?? null })),
        units: freight.filter(u => u.status === 'cargo').map((u): TableUnit => ({
          id: u.id, key: u.unit_key, level: Number(u.level), hp: Number(u.hp), size: u.size, bar: reserved('unit', u.id) })),
        packed: vehicles.map((p): TablePacked => {
          const { hp, maxHp } = evalShipHull(p as ShipRow, now);
          return { id: p.id, key: `${p.hull_category}_${p.hull_size}` as TablePacked['key'], name: p.name,
            size: p.hull_size as HullSize, hp, maxHp,
            equipment: [...(p.accessories ?? []), ...installedUpgradeKeys(p.upgrades)], bar: reserved('ship', p.id) };
        }),
        // The meter also counts sealed freight, which is not for its carrier to give.
        sealed: Math.max(0, Number(s.vehicle_containers ?? 0) - volume),
        mounted: [...(s.accessories ?? []), ...installedUpgradeKeys(s.upgrades)],
        seats: s.hull_category === 'civil' ? Math.floor((def?.pax ?? 0) * paxMult(s.accessories ?? [])) : 0,
        residents: passengersOf(s), trades: s.settlers > 0 ? s.settlers_trades ?? {} : {},
        origin: s.settlers > 0 ? s.settlers_origin_body_id : null,
        founding: !!s.founding_supplies, party: !!s.ground_party,
      }];
    });
    const characters = npcs.filter(n => n.owner_id === side.player).map((n): TableCharacter => ({
      id: n.id,
      card: { role: n.role, people: n.people, rarity: n.rarity, rolls: n.stat_rolls ?? {}, gender: n.gender, face: n.face },
      bar: n.bound_host_type === 'ship' ? 'crew' : n.bound_host_type === 'building' ? 'post'
        : n.bound_host_type === 'planet' ? 'governor'
          : n.account_bound_until && ms(n.account_bound_until) > wall ? 'bound' : reserved('npc', n.id),
    }));
    result.push({ fleet: { player: side.player, hulls, characters, days: 0, allowance: remainingT }, ships: mine });
  }
  return result;
}

/** The flight home of a docked fleet. With `after`, under the loads of the
 * exchange. A hull that no longer flies counts as short of fuel. */
export async function homeward(
  c: Conn, { fleet, ships }: LoadedFleet, from: Plot, home: Plot, now: number, after?: readonly TableHull[],
) {
  const rows = (after ?? fleet.hulls).slice(0, MEETING_SHIPS).map((h): ShipRow => {
    const row = ships.get(h.id)!;
    return after ? { ...row, cargo: h.cargo, item_cargo: h.items.map(i => i.key), vehicle_containers: vehicleLoad(h) } : row;
  });
  try {
    const trip = await passage(c, fleet.player, rows, from, home, now, now);
    return { days: trip.home, fuel: trip.wayHome.filter(l => l.fuelShort).map(l => l.id),
      supplies: trip.wayHome.filter(l => l.storesShort).map(l => l.id) };
  } catch (error) {
    if (!(error instanceof CommandError)) throw error;
    return { days: Math.hypot(home.x - from.x, home.y - from.y) / HULLS.civil_s.speedPcPerDay,
      fuel: rows.filter(r => r.hull_category !== 'personal').map(r => r.id), supplies: [] };
  }
}

const vehicleLoad = (h: TableHull) => h.sealed +
  [...h.units, ...h.packed].reduce((n, v) => n + VEHICLE_CARGO_CONTAINERS[v.size], 0);

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Every hold, title and passenger list at once. The caller holds all the
 * rows. A count that differs means a missing lock: undo everything. */
export async function writeExchange(c: Conn, sides: { before: LoadedFleet; after: TableResult }[], now: number) {
  const holds: Record<string, unknown>[] = [];
  const units: Record<string, unknown>[] = [], packed: Record<string, unknown>[] = [], people: Record<string, unknown>[] = [];
  const working: ShipRow[] = [];
  const carrier = new Map(sides.flatMap(s => s.before.fleet.hulls.flatMap(h => [...h.units, ...h.packed].map(v => [v.id, h.id] as const))));
  for (const { before, after } of sides) {
    const player = before.fleet.player;
    const known = new Set(before.fleet.characters.map(n => n.id));
    for (const who of after.characters) if (!known.has(who.id)) people.push({ id: who.id, player });
    for (const [i, hull] of after.hulls.entries()) {
      const was = before.fleet.hulls[i]!;
      for (const v of hull.units) if (carrier.get(v.id) !== hull.id) units.push({ id: v.id, ship: hull.id, player, was: carrier.get(v.id) });
      for (const v of hull.packed) if (carrier.get(v.id) !== hull.id) packed.push({ id: v.id, ship: hull.id, was: carrier.get(v.id) });
      if (same([was.cargo, was.items, was.residents], [hull.cargo, hull.items, hull.residents])) continue;
      const row = before.ships.get(hull.id)!;
      if (busyStore(row)) working.push(row);
      const totals = residentTotals(hull.residents), heads = headcount(totals);
      holds.push({
        id: hull.id, player, cargo: hull.cargo, item_cargo: hull.items.map(x => x.key), item_cargo_ids: hull.items.map(x => x.id),
        settlers: heads, children: totals.children, actives: totals.actives, seniors: totals.seniors,
        peoples: heads ? otherPeoples(hull.residents) : {}, trades: heads ? hull.trades : {}, origin: heads ? hull.origin : null,
      });
    }
  }
  const all = async (n: number, sql: string, rows: unknown[]) => {
    if (n && (await c.query(sql, [JSON.stringify(rows)])).rowCount !== n) throw new Error('The table lost a row that it had locked');
  };
  // Only a running workshop has a clock on its hold. Close it at this instant,
  // then start it again on the new load.
  for (const row of working) await settleStore(c, row, now);
  await all(holds.length, `UPDATE ships s SET cargo=v.cargo,item_cargo=v.item_cargo,item_cargo_ids=v.item_cargo_ids,
      settlers=v.settlers,settlers_children=v.children,settlers_actives=v.actives,settlers_seniors=v.seniors,
      settlers_peoples=v.peoples,settlers_trades=v.trades,settlers_origin_body_id=v.origin
    FROM jsonb_to_recordset($1) AS v(id uuid,player uuid,cargo jsonb,item_cargo jsonb,item_cargo_ids jsonb,settlers int,
      children int,actives int,seniors int,peoples jsonb,trades jsonb,origin uuid)
    WHERE s.id=v.id AND s.owner_id=v.player`, holds);
  await all(units.length, `UPDATE ground_units g SET owner_id=v.player,ship_id=v.ship,posture='respond',priority='focus'
    FROM jsonb_to_recordset($1) AS v(id uuid,ship uuid,player uuid,was uuid)
    WHERE g.id=v.id AND g.ship_id=v.was AND g.status='cargo'`, units);
  // Its standing orders stay signed by the captain who packed it, so they
  // never pass to the next one (COMBAT §14).
  await all(packed.length, `UPDATE ships s SET freight_ship_id=v.ship
    FROM jsonb_to_recordset($1) AS v(id uuid,ship uuid,was uuid)
    WHERE s.id=v.id AND s.freight_ship_id=v.was AND s.status='cargo'`, packed);
  await all(people.length, `UPDATE npcs n SET owner_id=v.player FROM jsonb_to_recordset($1) AS v(id uuid,player uuid)
    WHERE n.id=v.id AND n.bound_host_type IS NULL`, people);
  if (working.length) {
    const fresh = await hullRows(c, 's.id=ANY($1::uuid[])', [working.map(r => r.id)]);
    for (const row of fresh) await settleStore(c, row, now);
  }
}
