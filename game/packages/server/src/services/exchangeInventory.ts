/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
/** @spec docs/BACKLOG.md#O3-12 | docs/EXCHANGE.md §11.7 | docs/DAT.md §§14.133, 14.134 | docs/SCHEMA.md §142 */
/** @spec docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/DAT.md §14.112 */
/** @spec docs/BACKLOG.md#O1-68 | docs/GAME_BOOK.md §12 | docs/DAT.md §14.102 | docs/SCHEMA.md §122 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 */
/** @spec docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
import { gameNow, wallAt } from '../sim/devClock.js';
import { guards } from '../messages/catalogue.js';
import { notices, type Notice } from '../messages/catalogue.js';
import {assertMovable,mobileKind,activeSubjects} from '../custody/mobileGuard.js';
/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import { hasHold } from '../custody/incidents.js';
import { display,stored } from '../observatory/clocks.js';
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §1–§5 | docs/DESIGN_GUIDE.md §4.1, §6, §11.3–§12 */
import {
  ALL_TECH_KEYS, AUCTION_RELIST_HOURS, BUILDINGS, FREE_GROUND_BUFFER, GEAR, HULLS, installedUpgradeKeys,
  RARITY_TIER_INDEX, ROLE_TO_ARCHETYPE, roomCapacity, councilNode,
  censusValue, effectiveMask, exchangeDeadline, listingBond, podPrices, totalFuelUnits, unitBuildCost,
  type Archetype, type BuildingKey, type CostBundle, type ExchangeAsset, type ExchangeAssetKind,
  type ExchangeLot, type HullCategory, type HullSize, type NpcRole, type ResourceBundle,
  type UnitKey, type VehicleSize,
  refusalDetail,
  term,
} from '@atg/shared';
import { lockGround } from './hullLocks.js';
import type pg from 'pg';
import { activeRooms } from './storageRooms.js';
import { groundItemSpace } from './itemStorage.js';
import { config } from '../config.js';
import { assertOffSiege, assertWorldTransferable, titleGuard, worldTitle } from './combatRules.js';
import {
  censusTotals, exchangeTransaction, forbidden, hullView, iso, missing, ms, ownWorld, unavailable,
  type Reader, type Row,
} from './exchangeBase.js';

async function assertUnlisted(c: Reader, kind: ExchangeAssetKind, assetId: string) {
  const { rowCount } = await c.query(
    "SELECT 1 FROM exchange_listings WHERE asset_kind=$1 AND asset_id=$2 AND status='open'",
    [kind, assetId],
  );
  if(mobileKind(kind))await assertMovable(c,kind,assetId);
  if (rowCount) unavailable(notices.assetCommittedSaleWithdrawListing);
}

export const assertShipUnlisted = (c: Reader, shipId: string) => assertUnlisted(c, 'ship', shipId);
export const assertUnitUnlisted = (c: Reader, unitId: string) => assertUnlisted(c, 'unit', unitId);

export async function assertWarehouseClosable(c: Reader, warehouseId: string) {
  const { rowCount } = await c.query(
    "SELECT 1 FROM exchange_listings WHERE warehouse_id=$1 AND status='open'", [warehouseId],
  );
  if (rowCount) unavailable(notices.withdrawDisplayedListingsClosingWarehouse);
}

/** Requires a title transfer at this world, in addition to the launcher's owner check. */
export async function canLaunchPurchase(c: Reader, id: string, playerId: string, bodyId: string, kind: 'unit' | 'ship' = 'ship') {
  const { rowCount } = await c.query(
    `SELECT 1 FROM exchange_listings
     WHERE status='sold' AND asset_id=$1 AND winner_id=$2 AND body_id=$3 AND asset_kind=$4
     UNION ALL SELECT 1 FROM trades WHERE slot_index=-2 AND trader=$2 AND body_id=$3
       AND got_resource = $4::text||':'||($1::uuid)::text
     UNION ALL SELECT 1 FROM custody_receipts WHERE subject_id=$1 AND kind=$4
       AND phase='released' AND recipient_id=$2 AND owner_id<>recipient_id AND host_id=$3 LIMIT 1`,
    [id, playerId, bodyId, kind],
  );
  return !!rowCount;
}

export async function activeWarehouses(c: Reader, bodyId: string) {
  return (await activeRooms(c, bodyId)).map(({ id, level, tile, public: open }) => ({
    id, level, public: open, tileIndex: tile, name: `Warehouse ${tile + 1} · L${level}`,
  }));
}

/** A display reads stored hulls under lock. A world transfer also moves
 * stored ships, while a stock payment rebases the berths and orbit.
 * Repeat the inventory inside lockGround so a new arrival cannot be missed. */
export function lockExchangeGround(c: pg.PoolClient, input: {
  bodyId: string; payer?: string; soldHull?: string; soldWorld?: string;
  display?: boolean; accounts?: boolean;
}) {
  const { bodyId, payer, soldHull, soldWorld } = input;
  const store = input.display ? bodyId : soldWorld;
  return lockGround(c, {
    worlds: [bodyId, soldWorld],
    ports: [input.accounts ? bodyId : null, soldWorld],
    hulls: async () => {
      const named = [payer, soldHull].filter((id): id is string => !!id);
      if (!store) return named;
      const { rows } = await c.query(
        "SELECT id FROM ships WHERE docked_body_id=$1 AND status='warehoused'", [store]);
      return named.concat(rows.map((s) => s.id));
    },
    moved: notices.exchangeChangedCheckLatestReceipt,
  });
}

/** A visitor only sees display stock. A stored guest hull never belongs to the host. */
export async function warehouseAssets(
  c: pg.PoolClient, world: Row, viewer: string, nowMs: number, lock = false,
): Promise<ExchangeAsset[]> {
  const own = viewer === world.owner_id;
  const args = [world.id, world.owner_id];
  const rooms = await activeWarehouses(c, world.id);
  const open = new Set(rooms.filter((w) => w.public).map((w) => w.id));
  const lockSql = lock ? ' FOR UPDATE' : '';
  const { rows: items } = await c.query(
    `SELECT * FROM available_planet_items WHERE body_id=$1 ORDER BY item_key,id${lockSql}`, [world.id],
  );
  const { rows: ships } = await c.query(
    `SELECT s.*,
       EXISTS (SELECT 1 FROM events e WHERE e.kind='ship_retrieved' AND e.processed_at IS NULL
               AND lower(e.payload->>'shipId')=s.id::text) AS launching,
       (SELECT count(*)::int FROM npcs n WHERE n.bound_host_type='ship' AND n.bound_host_id=s.id) AS crew,
       (SELECT max(n.account_bound_until) FROM npcs n
          WHERE n.bound_host_type='ship' AND n.bound_host_id=s.id) AS bound_until
     FROM ships s WHERE s.docked_body_id=$1 AND s.owner_id=$2 AND s.status='warehoused'
       AND s.hull_category IN ('cargo','civil','combat') AND s.crusader_stock IS NULL
     ORDER BY s.name,s.id${lockSql}`, args,
  );
  const { rows: units } = await c.query(
    `SELECT * FROM ground_units WHERE body_id=$1 AND owner_id=$2 AND status='stored'
     ORDER BY unit_key,level,id${lockSql}`, args,
  );
  const assets: ExchangeAsset[] = [];
  function add(row: Row, lot: ExchangeLot, blocked: Notice | null = null) {
    const visible = open.has(row.warehouse_id);
    if (!own && (!visible || blocked)) return;
    assets.push({
      ...lot, public: visible, warehouseId: row.warehouse_id,
      ...obstacle(blocked ?? (visible ? null : notices.reserveNotPublic)),
      bond: 0, relistAt: null,
    });
  }
  for (const item of items) {
    if (!Object.hasOwn(GEAR, item.item_key)) continue;
    add(item, { kind: 'item', id: item.id, key: item.item_key, name: term('en', item.item_key) });
  }
  for (const ship of ships) {
    const key = `${ship.hull_category}_${ship.hull_size}` as `${HullCategory}_${HullSize}`;
    const equipment = [...(ship.accessories ?? []), ...installedUpgradeKeys(ship.upgrades)];
    const blocked = ship.launching || ship.installing_item || ship.morphing_shield
      ? notices.saleOperationRunning
      : (ship.settlers > 0 || ship.vehicle_containers > 0 || ship.item_cargo?.length ||
          Object.values(ship.cargo ?? {}).some((n) => Number(n) > 0))
        ? notices.saleHoldOccupied
        : ship.bound_until && ms(ship.bound_until) > wallAt(nowMs)
          ? notices.crewMemberStillAccountBound
          : null;
    add(ship, {
      kind: 'ship', id: ship.id, key, name: ship.name, size: ship.hull_size,
      ...(own && ship.issued_name && { issuedName: ship.issued_name }),
      crew: ship.crew, hull: hullView(ship), hp: ship.hull_hp ?? HULLS[key]?.armorHp,
      fuel: totalFuelUnits(ship.fuel ?? {}), equipment,
    }, blocked);
  }
  for (const u of units) {
    add(u, { kind: 'unit', id: u.id, key: u.unit_key, name: term('en', u.unit_key),
      size: u.size, hp: Number(u.hp), level: Number(u.level) });
  }
  if (!assets.length) return assets;
  const { rows: listed } = await c.query(
    "SELECT asset_id FROM exchange_listings WHERE body_id=$1 AND status='open'", [world.id],
  );
  const taken = new Set(listed.map((r) => r.asset_id));
  const held=await activeSubjects(c,assets.filter(a=>mobileKind(a.kind)).map(a=>a.id));
  return assets.filter((a) => !taken.has(a.id) && !held.has(a.kind+':'+a.id));
}

async function ensureRoom(
  c: pg.PoolClient, bodyId: string, warehouseId: string | null, level: number, size: VehicleSize | 'items',
) {
  const cap = warehouseId ? roomCapacity(size, level) : FREE_GROUND_BUFFER[size];
  const { rows: [used] } = size === 'items'
    ? await c.query(
      `SELECT ((SELECT count(*) FROM planet_items WHERE body_id=$1
           AND warehouse_id IS NOT DISTINCT FROM $2::uuid) +
        (SELECT count(*) FROM exchange_listings WHERE body_id=$1 AND status='open'
           AND asset_kind='item' AND warehouse_id IS NOT DISTINCT FROM $2::uuid))::int AS n`, [bodyId, warehouseId],
    )
    : await c.query(
      `SELECT (
        (SELECT count(*) FROM ships WHERE docked_body_id=$1 AND status='warehoused' AND NOT port_collection
          AND warehouse_id IS NOT DISTINCT FROM $2::uuid AND hull_size=$3) +
        (SELECT count(*) FROM ground_units WHERE body_id=$1 AND status IN ('stored','installing','returning')
          AND warehouse_id IS NOT DISTINCT FROM $2::uuid AND size=$3)
       )::int AS n`, [bodyId, warehouseId, size],
    );
  if (Number(used.n) >= cap) unavailable(notices.noMatchingSpaceSelectedReserve);
}

export function assignDisplay(
  pool: pg.Pool, playerId: string,
  input: { bodyId: string; kind: 'ship' | 'unit' | 'item'; assetId: string; warehouseId: string | null },
  nowMs = gameNow(),
) {
  return exchangeTransaction(pool, async (c) => {
    const world = await ownWorld(c, input.bodyId, playerId);
    await assertOffSiege(c, world.id);
    const rooms = await activeWarehouses(c, world.id);
    const dest = rooms.find((w) => w.id === input.warehouseId);
    if (input.warehouseId && !dest) forbidden(notices.chooseActiveWarehouseWorld);
    const assets = await warehouseAssets(c, world, playerId, nowMs, true);
    const asset = assets.find((a) => a.id === input.assetId && a.kind === input.kind);
    if (!asset) missing(notices.objectNoLongerReserve);
    if (asset.warehouseId === input.warehouseId) unavailable(notices.objectAlready);
    if (asset.kind === 'item' && asset.public && !dest?.public && !(await groundItemSpace(c, world.id)).available) {
      unavailable(notices.privateItemReserveFull);
    }
    await ensureRoom(c, world.id, input.warehouseId, dest?.level ?? 0, asset.size ?? 'items');
    const table = input.kind === 'item' ? 'planet_items' : input.kind === 'unit' ? 'ground_units' : 'ships';
    await c.query(`UPDATE ${table} SET warehouse_id=$2 WHERE id=$1`, [input.assetId, input.warehouseId]);
    if(input.kind==='item')await display(c,world.id,nowMs)
    if(input.kind==='ship')await stored(c,nowMs,{vessel:input.assetId})
    return { public: dest?.public ?? false };
  });
}

/** Only unassigned personnel may enter escrow. Crew cannot be used to launder a bind. */
export async function releaseSaleCrew(c: pg.PoolClient, shipId: string, seller: string, nowMs: number) {
  const { rows } = await c.query(
    "SELECT * FROM npcs WHERE bound_host_type='ship' AND bound_host_id=$1 ORDER BY id FOR UPDATE",
    [shipId],
  );
  if (rows.some((r) => r.owner_id !== seller || (r.account_bound_until && ms(r.account_bound_until) > wallAt(nowMs)))) {
    forbidden(notices.crewMemberStillAccountBound);
  }
  await c.query(
    `UPDATE npcs SET bound_host_type=NULL,bound_host_id=NULL
     WHERE bound_host_type='ship' AND bound_host_id=$1`, [shipId],
  );
}

/** Only the seller receives these reasons. A visitor does not see a blocked lot at all. */
const obstacle = (refusal: Notice | null) =>
  ({ blocked: refusal?.en ?? null, blockedDetail: refusal && refusalDetail(refusal) });

export async function worldLot(
  c: pg.PoolClient, world: Row, seller: string, nowMs: number, lock = false,
): Promise<ExchangeAsset> {
  const { rows: governors } = await c.query(
    `SELECT role,account_bound_until FROM npcs
     WHERE bound_host_type='planet' AND bound_host_id=$1 ORDER BY id${lock ? ' FOR UPDATE' : ''}`, [world.id],
  );
  const { rows: [temp] } = await c.query(
    `SELECT p.politics FROM ships s JOIN players p ON p.id=s.owner_id
     WHERE s.owner_id=$1 AND s.hull_category='personal' AND s.status='docked' AND s.docked_body_id=$2`,
    [seller, world.id],
  );
  const { rows: deposits } = await c.query(
    'SELECT resource FROM deposits WHERE body_id=$1 ORDER BY resource', [world.id],
  );
  const permanent: Archetype[] = governors.map((g) => ROLE_TO_ARCHETYPE[g.role as NpcRole]);
  const decided = (council: Parameters<typeof effectiveMask>[0]) =>
    new Set([...effectiveMask(council)].filter(councilNode));
  const effective = decided(temp ? [...permanent, temp.politics] : permanent);
  const { rows: [bound] } = await c.query(
    `SELECT 1 FROM npcs n JOIN buildings b ON b.id=n.bound_host_id
     WHERE b.body_id=$1 AND n.bound_host_type='building' AND n.account_bound_until>$2 LIMIT 1`,
    [world.id, new Date(wallAt(nowMs))],
  );
  if (lock) await assertWorldTransferable(c, world.id, nowMs);
  const title = await worldTitle(c, world.id);
  let blocked = titleGuard(title, nowMs);
  if(!blocked && await hasHold(c,world.id)) blocked=guards.escrowOpen;
  if (!blocked && !world.awaiting_founders && !(await c.query(`SELECT 1 FROM bodies
    WHERE owner_id=$1 AND body_type='planet' AND id<>$2 AND NOT awaiting_founders
      AND population>=1-1e-9 AND climate IS DISTINCT FROM 'poison' LIMIT 1`,[seller,world.id])).rowCount) {
    blocked = guards.keepOneWorld;
  }
  if (world.owner_id !== seller) forbidden(notices.currentOwnerListWorld);
  if (bound || governors.some((g) => g.account_bound_until && ms(g.account_bound_until) > wallAt(nowMs))) {
    blocked = guards.boundGovernment;
  }
  if (world.account_bound_until && ms(world.account_bound_until) > wallAt(nowMs)) {
    blocked = guards.boundPlanet;
  }
  if (lock && blocked) forbidden(blocked);
  return {
    id: world.id, name: world.name, kind: 'planet', key: world.climate, size: world.size,
    bond: 0, relistAt: null, ...obstacle(blocked),
    planet: {
      tiles: Number(world.tiles), deposits: deposits.map((r) => r.resource),
      governors: permanent, temporary: temp?.politics ?? null,
      allowed: [...effective], denied: ALL_TECH_KEYS.filter((key) => councilNode(key) && !effective.has(key)),
      permanentAllowed: [...decided(permanent)],
    },
  };
}

function itemAppraisal(key: string, totals: ResourceBundle) {
  return censusValue(GEAR[key]?.fabricationCost ?? {}, totals);
}

async function appraise(c: pg.PoolClient, asset: ExchangeAsset, totals: ResourceBundle): Promise<number> {
  switch (asset.kind) {
    case 'item': return itemAppraisal(asset.key, totals);
    case 'unit': return censusValue(unitBuildCost(asset.key as UnitKey, asset.level!), totals);
    case 'ship': {
      const hull = HULLS[asset.key as keyof typeof HULLS];
      return censusValue(hull.buildCost, totals) + (asset.equipment ?? []).reduce(
        (sum, key) => sum + itemAppraisal(key, totals), 0);
    }
    case 'npc': return podPrices(totals).fuel_cells * RARITY_TIER_INDEX[asset.npc!.rarity];
    case 'planet': {
      const { rows: buildings } = await c.query(
        'SELECT key,level FROM buildings WHERE body_id=$1 ORDER BY id', [asset.id],
      );
      const { rows: stocks } = await c.query(
        'SELECT resource,amount_t FROM planet_stock WHERE body_id=$1 ORDER BY resource', [asset.id],
      );
      const costs: CostBundle[] = [Object.fromEntries(stocks.map((row) =>
        [row.resource, Math.max(0, Number(row.amount_t))]))];
      for (const row of buildings) {
        const definition = BUILDINGS[row.key as BuildingKey];
        if (definition) costs.push(definition.placementCost, ...definition.levelUpCost.slice(0, row.level - 1));
      }
      return costs.reduce((sum, cost) => sum + censusValue(cost, totals), asset.planet!.tiles);
    }
  }
}

export async function saleAssets(
  c: pg.PoolClient, world: Row, ownerId: string, nowMs: number,
  selected?: { kind: ExchangeAssetKind; assetId: string },
): Promise<ExchangeAsset[]> {
  const assets: ExchangeAsset[] = [];
  if (!selected || ['item','ship','unit'].includes(selected.kind)) {
    assets.push(...await warehouseAssets(c, world, ownerId, nowMs, !!selected));
  }
  if (!selected || selected.kind === 'npc') {
    const { rows } = await c.query(
      `SELECT * FROM npcs WHERE owner_id=$1 AND bound_host_type IS NULL ORDER BY id${selected ? ' FOR UPDATE' : ''}`,
      [ownerId],
    );
    const held=await activeSubjects(c,rows.map(r=>r.id),'npc');
    for (const row of rows) {
      if(held.has('npc:'+row.id)) continue;
      assets.push({
        kind: 'npc', key: row.role, id: row.id, name: row.role, bond: 0, relistAt: null,
        ...obstacle(row.account_bound_until && ms(row.account_bound_until) > wallAt(nowMs)
          ? notices.characterStillAccountBound : null),
        npc: { role: row.role, people: row.people, rarity: row.rarity, rolls: row.stat_rolls,
          gender: row.gender, face: row.face },
      });
    }
  }
  if (!selected || selected.kind === 'planet') {
    const { rows } = await c.query(
      `SELECT * FROM bodies WHERE owner_id=$1 AND body_type='planet'
       AND ($2::uuid IS NULL OR id=$2) ORDER BY id`, [ownerId, selected?.assetId ?? null],
    );
    for (const row of rows) assets.push(await worldLot(c, row, ownerId, nowMs, !!selected));
  }
  const visible = assets.filter((a) => !selected || (a.kind === selected.kind && a.id === selected.assetId));
  if (!visible.length) return [];
  const { rows: previous } = await c.query(
    `SELECT asset_id,bool_or(status='open') AS listed,max(closed_at) AS closed_at
     FROM exchange_listings WHERE asset_id=ANY($1::uuid[]) GROUP BY asset_id`,
    [visible.map((a) => a.id)],
  );
  const history = new Map(previous.map((r) => [r.asset_id, r]));
  const totals = await censusTotals(c);
  const available: ExchangeAsset[] = [];
  for (const asset of visible) {
    const prior = history.get(asset.id);
    if (prior?.listed) continue;
    const relist = prior?.closed_at
      ? exchangeDeadline(ms(prior.closed_at), AUCTION_RELIST_HOURS, config.TIME_SCALE) : 0;
    asset.relistAt = relist > nowMs ? iso(relist) : null;
    asset.bond = listingBond(await appraise(c, asset, totals));
    available.push(asset);
  }
  return available;
}

/** A title changes in its actual berth. Release crew before the hull changes hands. */
export async function transferStoredVehicle(
  c: pg.PoolClient, bodyId: string, kind: 'unit' | 'ship', assetId: string,
  seller: string, buyer: string, nowMs: number,
) {
  await assertOffSiege(c, bodyId);
  if (kind === 'ship') {
    await releaseSaleCrew(c, assetId, seller, nowMs);
    const { rowCount } = await c.query(
      `UPDATE ships SET owner_id=$4,auto_trade='[]',follow_ship_id=NULL
       WHERE id=$1 AND docked_body_id=$2 AND owner_id=$3 AND status='warehoused'`,
      [assetId, bodyId, seller, buyer],
    );
    if (!rowCount) unavailable(notices.vesselNoLongerStorage);
    await stored(c,nowMs,{vessel:assetId})
  } else {
    const { rowCount } = await c.query(
      `UPDATE ground_units SET owner_id=$4,posture='respond',priority='focus'
       WHERE id=$1 AND body_id=$2 AND owner_id=$3 AND status='stored'`,
      [assetId, bodyId, seller, buyer],
    );
    if (!rowCount) unavailable(notices.unitNoLongerStorage);
  }
}
