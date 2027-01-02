/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O1-68 | docs/GAME_BOOK.md §12 | docs/DAT.md §14.102 | docs/SCHEMA.md §122 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 */
/** @spec docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
import { wallAt } from '../sim/devClock.js';
import { notices } from '../messages/catalogue.js';
import type { PoolClient } from 'pg';
import type { ConversionState } from '../services/conversions.js';
import {
  type IssuedName,
  installedUpgradeKeys,
  unitStats,
  totalFuelUnits,
  WAREHOUSE_L1_CAPACITY,
  WAREHOUSE_LEVEL_MULT,
  type VehicleSize,
  term,
  type Gender,
} from '@atg/shared';
import { evalShipHull, type ShipRow } from '../sim/shipDrain.js';
import { type Row, unavailable } from '../services/exchangeBase.js';
import { groundBalances } from '../services/combatStorage.js';
import { transferStoredVehicle } from '../services/exchangeInventory.js';
import { type MobileKind, assertMovable } from './mobileGuard.js';

export type Obstacle =
  | 'busy'
  | 'hold'
  | 'bound'
  | 'crewed'
  | 'displayed'
  | 'full'
  | 'yard'
  | 'sale'
  | 'damaged';
export type MobileChoice = { kind: MobileKind; id: string };
type Position = { name: string; used: number; capacity: number };
type VehicleCard = {
  size: VehicleSize;
  hp: number;
  maxHp: number;
  berth: Position | null;
  equipment: string[];
  fuel: number | null;
  personnel: number;
  travellers: number;
  freight: number;
  level: number;
  accessories: string[];
  upgrades: Record<string, number>;
};
type PersonalCard = {
  people: string;
  role: string;
  rarity: string;
  gender: Gender;
  face: number;
  until: number | null;
  rolls: Record<string, number>;
};
export interface MobileRow extends MobileChoice {
  key: string;
  label: string;
  issuedName?: IssuedName;
  warehouseTile: number | null;
  blocked: Obstacle | null;
  vehicle?: VehicleCard;
  person?: PersonalCard;
}

/** Lock a single candidate first, then read the current commitments using
 * a fresh statement snapshot. All mutation paths take that same row lock. */
async function pin(c: PoolClient, actor: string, host: string, pick: MobileChoice) {
  const text =
    pick.kind === 'ship'
      ? "SELECT 1 FROM ships WHERE id=$1 AND owner_id=$2 AND docked_body_id=$3 AND status='warehoused' FOR UPDATE"
      : pick.kind === 'unit'
        ? "SELECT 1 FROM ground_units WHERE id=$1 AND owner_id=$2 AND body_id=$3 AND status='stored' FOR UPDATE"
        : 'SELECT 1 FROM npcs WHERE id=$1 AND owner_id=$2 AND $3::uuid=$2 AND bound_host_type IS NULL AND bound_host_id IS NULL FOR UPDATE';
  return !!(await c.query(text, [pick.id, actor, host])).rowCount;
}

export async function inspectMobile(
  c: PoolClient,
  actor: string,
  host: string,
  at: number,
  pick?: MobileChoice,
) {
  const result: MobileRow[] = [];
  if (pick && !(await pin(c, actor, host, pick))) return result;
  if (!pick || pick.kind === 'npc') {
    const { rows } = await c.query(
      `
    SELECT id,people,role,rarity,gender,face,account_bound_until,stat_rolls
    FROM npcs WHERE owner_id=$1 AND bound_host_type IS NULL AND bound_host_id IS NULL
      AND ($2::uuid IS NULL OR id=$2)
    ORDER BY role,people,rarity,id`,
      [actor, pick?.id ?? null],
    );
    for (const n of rows) {
      const until = n.account_bound_until ? +n.account_bound_until : null;
      result.push({
        kind: 'npc',
        id: n.id,
        key: n.role,
        // The receipt keeps this label for good. The gender is there to agree
        // the words when it is read back, and is not printed.
        label: [n.role, n.people, n.rarity, n.gender].join(' · '),
        warehouseTile: null,
        person: {
          people: n.people, role: n.role, rarity: n.rarity, gender: n.gender, face: n.face,
          rolls: n.stat_rolls, until,
        },
        blocked: until !== null && until > wallAt(at) ? 'bound' : null,
      });
    }
    if (pick) return result;
  }
  const args = [actor, host, pick?.id ?? null];
  const vessels =
    pick?.kind === 'unit'
      ? []
      : (
          await c.query(
            `
 SELECT s.*,
   EXISTS (SELECT 1 FROM events e WHERE e.kind='ship_retrieved' AND e.processed_at IS NULL
             AND lower(e.payload->>'shipId')=s.id::text) AS launching,
   (SELECT count(*)::int FROM npcs n WHERE n.bound_host_type='ship' AND n.bound_host_id=s.id) AS crew,
   (EXISTS (SELECT 1 FROM ships g WHERE g.follow_ship_id=s.id) OR
    EXISTS (SELECT 1 FROM ship_programmes p WHERE p.ship_id=s.id) OR
    EXISTS (SELECT 1 FROM combat_participants p WHERE p.ship_id=s.id) OR
    EXISTS (SELECT 1 FROM combat_operations p WHERE p.actor_id=s.id AND NOT p.interrupted)) AS busy,
   EXISTS (SELECT 1 FROM ground_units u WHERE u.ship_id=s.id) AS hasVehicles
 FROM ships s WHERE s.owner_id=$1 AND s.docked_body_id=$2 AND s.status='warehoused'
 AND s.hull_category IN ('cargo','civil','combat') AND s.crusader_stock IS NULL
 AND ($3::uuid IS NULL OR s.id=$3) ORDER BY s.name,s.id`,
            args,
          )
        ).rows;
  const machines =
    pick?.kind === 'ship'
      ? []
      : (
          await c.query(
            `
 SELECT * FROM ground_units WHERE owner_id=$1 AND body_id=$2 AND status='stored'
 AND ($3::uuid IS NULL OR id=$3) ORDER BY unit_key,level,id`,
            args,
          )
        ).rows;
  if (!vessels.length && !machines.length) return result;
  const { perStore } = await groundBalances(c, host);
  const { rows } = await c.query(
    `
 SELECT id,level,tile_index,status,config FROM buildings WHERE body_id=$1 AND key='warehouse'`,
    [host],
  );
  const sites = new Map(rows.map((s) => [s.id, s]));
  const sales = new Set(
    (
      await c.query(
        "SELECT asset_kind,asset_id FROM exchange_listings WHERE body_id=$1 AND status='open' AND asset_kind IN ('unit','ship')",
        [host],
      )
    ).rows.map((s) => s.asset_kind + ':' + s.asset_id),
  );
  function enter(row: Row, kind: 'ship' | 'unit') {
    const ship = kind === 'ship',
      size: VehicleSize = ship ? row.hull_size : row.size;
    const site = sites.get(row.warehouse_id);
    const tile = site ? Number(site.tile_index) + 1 : null;
    const berth =
      site?.status === 'active'
        ? {
            name: 'Warehouse ' + tile,
            used: perStore.get(site.id)?.[size] ?? 0,
            capacity: WAREHOUSE_L1_CAPACITY[size] * (WAREHOUSE_LEVEL_MULT[site.level - 1] ?? 0),
          }
        : null;
    const { hp, maxHp } = ship
      ? evalShipHull(row as ShipRow, at)
      : { hp: Number(row.hp), maxHp: unitStats(row.unit_key, row.level).hp };
    const equipment = [...(row.accessories ?? []), ...installedUpgradeKeys(row.upgrades)];
    const cargo = Object.values(row.cargo ?? {}).map(Number);
    const freight =
      cargo.reduce((sum, n) => sum + Math.max(0, n), 0) +
      Number(row.item_cargo?.length ?? 0) +
      Number(row.vehicle_containers ?? 0);
    const personnel = Number(row.crew ?? 0),
      travellers = Number(row.settlers ?? 0);
    const busy = ship
      ? row.busy ||
        row.launching ||
        row.installing_item ||
        row.morphing_shield ||
        row.auto_trade?.length ||
        row.follow_ship_id ||
        Object.values<ConversionState>(row.conversions ?? {}).some(
          (state) => state?.runPct > 0 || state?.processEndsAtMs != null || state?.waking,
        ) ||
        row.nox_work ||
        row.crusader_infra ||
        row.guest_parked
      : row.ship_id || row.powered || row.transition_at || row.service_at;
    const blocked: Obstacle | null = sales.has(kind + ':' + row.id)
      ? 'sale'
      : !(hp > 0)
        ? 'damaged'
        : busy
          ? 'busy'
          : personnel
            ? 'crewed'
            : travellers || row.hasvehicles || !Number.isFinite(freight) || freight > 0
              ? 'hold'
              : !berth
                ? 'yard'
                : site?.config?.visibility === 'public'
                  ? 'displayed'
                  : !(berth.used >= 1 && berth.used <= berth.capacity)
                    ? 'full'
                    : null;
    result.push({
      kind,
      id: row.id,
      key: ship ? row.hull_category + '_' + size : row.unit_key,
      label: ship ? row.name : term('en', row.unit_key) + ' · L' + row.level,
      ...(ship && row.issued_name && { issuedName: row.issued_name }),
      warehouseTile: tile,
      blocked,
      vehicle: {
        size,
        hp,
        maxHp,
        berth,
        equipment,
        fuel: ship ? totalFuelUnits(row.fuel ?? {}) : null,
        personnel,
        travellers,
        freight,
        level: Number(row.level ?? 1),
        accessories: row.accessories ?? [],
        upgrades: row.upgrades ?? {},
      },
    });
  }
  for (const v of vessels) enter(v, 'ship');
  for (const v of machines) enter(v, 'unit');
  return result;
}

export async function admitMobile(
  c: PoolClient,
  actor: string,
  host: string,
  at: number,
  pick: MobileChoice,
) {
  const [candidate] = await inspectMobile(c, actor, host, at, pick);
  if (!candidate || candidate.blocked)
    unavailable(notices.selectAvailablePrivateReserveReview);
  await assertMovable(c, pick.kind, pick.id);
  return candidate.label;
}

/** A hostile hit on a warehouse can leave surviving property on the
 * surface. Never require free space or re-home that property on release. */
export async function restoreMobile(
  c: PoolClient,
  actor: string,
  host: string,
  at: number,
  pick: MobileChoice,
  recipient: string,
) {
  const [row] = await inspectMobile(c, actor, host, at, pick);
  if (!row || (row.blocked && !['yard', 'full', 'displayed'].includes(row.blocked)))
    unavailable(notices.originalReserveNoLongerAvailable);
  if (actor === recipient) return;
  if (pick.kind === 'npc') {
    const res = await c.query(
      `UPDATE npcs SET owner_id=$3 WHERE id=$1 AND owner_id=$2
  AND bound_host_type IS NULL AND bound_host_id IS NULL AND (account_bound_until IS NULL OR account_bound_until<=$4)`,
      [pick.id, actor, recipient, new Date(wallAt(at))],
    );
    if (res.rowCount !== 1) unavailable(notices.personnelRecordChanged);
  } else {
    await transferStoredVehicle(c, host, pick.kind, pick.id, actor, recipient, at);
  }
}
