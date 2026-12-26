/** @spec docs/BACKLOG.md#O2-50 | docs/GEAR_CATALOG.md §1 | docs/DAT.md §14.139 */
/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.134 */
/** @spec docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/GAME_BOOK.md §18 | docs/DAT.md §14.112 */
/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @spec docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.1 | docs/FLIGHT.md §14 | docs/SCHEMA.md §121 | docs/DAT.md §14.100 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 */
/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import { cradleCapacity } from '@atg/shared';
import { notices } from '../messages/catalogue.js';
import { holdCapacity } from './hold.js';
import { requireWorldService } from '../custody/worldAccess.js'
/** @spec docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
import {authorizePrint} from './plans.js'
import {resolveCost} from '@atg/shared'
/** @spec docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
import {article} from '../observatory/materiel.js';
/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import { display } from '../observatory/clocks.js';
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.4 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.7 | docs/MASTER_PLAN.md §W7 | docs/COMBAT.md §6 | docs/DESIGN_GUIDE.md §5 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–5 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §4.1/§6/§8.1 | docs/SCHEMA.md §071_exchange_manifest */
import { addStoredItem, cargoItemIds, mountAccessory, takeStoredItem } from './exchangeManifest.js';
import { carrierItemSpace, groundItemDestination, groundItemSpace, storeItem } from './itemStorage.js';
import { colonyQuote } from './flightIndustry.js';
import { commandWorkshops } from './crusaderWorkshops.js';
import { lockWithCarrier } from './hullLocks.js';
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §2/§4 | docs/MASTER_PLAN.md §W6 | docs/BACKLOG.md §P3 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2/§8.8 */
/**
 * W6 — pipeline accessoires & upgrades-items (MASTER_PLAN W6, JOURNAL
 * 2026-07-21) : fabrication d'ITEMS non-fongibles sur un monde (bâtiment
 * hôte ACTIF, coût au stock, temps), entreposés en `planet_items` sous
 * la balance d'items des warehouses (50 × mult — chunk AD réveillé) ;
 * installation sur une coque ENTREPOSÉE (item consommé à la commande,
 * coût + temps d'immobilisation), slots = ceux de la coque (canon, pas
 * de rnd) ; un upgrade supérieur s'installe DIRECTEMENT (remplace,
 * l'ancien n'est pas rendu [TUNE-v1 annoncé]).
 */
import {
  accessoryNode,
  fitRefusal,
  COLONIZER_ITEM_KEY,
  containersUsedTotal,
  DISASSEMBLE_REFUND_FRACTION,
  afterGearRemoval,
  GEAR,
  governancePrivileges,
  HULLS,
  isCrusader,
  removableGear,
  technologySubject,
  UNINSTALL_HOURS,
  type HullCategory,
  type HullSize,
} from '@atg/shared';
import type pg from 'pg';
import { enqueue } from '../sim/events.js';
import { config } from '../config.js';
import { evalLazy } from '../sim/lazy.js';
import { CommandError, governingArchetypes, worldLevelCap, worldTechAvailability } from './planets.js';
import type {ItemTicket} from '@atg/shared';
import { listWorkOrders,createWorkOrder, hasL3Factory, pickL3Factory } from './workOrders.js';
import { assertOffSiege, assertShipFree } from './combatRules.js';
import { districtAuthority, districtClock, districtTeam } from './combatIndustry.js';
import { batchProcessRunning } from './conversions.js';
import { requireOpenQuay } from './quay.js';
import { serviceRateOf } from './serviceRates.js';
import { recomputePlanetRates } from '../sim/rebase.js';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

function catalogueItem(itemKey: string) {
  return Object.hasOwn(GEAR, itemKey) ? GEAR[itemKey] : undefined;
}

function toMs(v: Date | string): number {
  return new Date(v).getTime();
}

/** Listing, campaign and local store locks are common to refit and freight.
 * The airborne factory can share its inventory with a physically docked
 * craft. Hovering over someone's world grants no stock access. */
async function assertGearAccess(client: pg.PoolClient, ship: Row) {
  const { assertShipUnlisted } = await import('./exchange.js');
  await assertShipUnlisted(client, ship.id);
  await assertShipFree(client, ship.id);
  if (ship.docked_body_id) {
    await assertOffSiege(client, ship.docked_body_id);
    await requireWorldService(client,ship.docked_body_id,'install');
  }
}

async function refitWorld(
  client: pg.PoolClient, ship: Row, playerId: string, nowMs: number,
): Promise<string | null> {
  if (ship.installing_item || batchProcessRunning(ship, nowMs)) {
    throw new CommandError('not_available', notices.finishExistingRefitOrProcess);
  }
  if (ship.status === 'warehoused') {
    const { rows } = await client.query(
      `SELECT 1 FROM events WHERE processed_at IS NULL AND kind='ship_retrieved'
         AND lower(payload->>'shipId')=$1 LIMIT 1`, [ship.id],
    );
    if (rows.length) throw new CommandError('not_available', notices.launchAlreadyReserved);
  }
  if (ship.status === 'docked' && !ship.docked_body_id && ship.follow_ship_id) {
    const { rows } = await client.query(
      'SELECT * FROM ships WHERE id=$1 AND owner_id=$2 FOR UPDATE', [ship.follow_ship_id, playerId],
    );
    if (!rows[0] || !isCrusader(rows[0].hull_category, rows[0].hull_size)) {
      throw new CommandError('not_available', notices.carrierUnavailable);
    }
    await assertGearAccess(client, rows[0]);
    return null;
  }
  const world = ship.status === 'warehoused' ? ship.docked_body_id
    : isCrusader(ship.hull_category, ship.hull_size) && ship.status === 'hovering'
      ? ship.hover_body_id : null;
  if (!world) {
    throw new CommandError('not_available', notices.storeHullOrDockCrusader);
  }
  const { rows } = await client.query(
    "SELECT owner_id FROM bodies WHERE id=$1 AND body_type='planet' FOR UPDATE", [world],
  );
  if (rows[0]?.owner_id !== playerId) throw new CommandError('forbidden', notices.ownWorldSupplyRefit);
  await assertOffSiege(client, world);
  await requireWorldService(client,world,'install',true);
  return String(world);
}

/** Paie un coût sur le stock lazy du monde (refus explicite sinon). */
async function payStock(
  client: pg.PoolClient,
  bodyId: string,
  cost: Record<string, number>,
  nowMs: number,
): Promise<void> {
  for (const [resource, amount] of Object.entries(cost)) {
    const { rows } = await client.query(
      `SELECT amount_t, rate_t_per_day, as_of FROM planet_stock
       WHERE body_id = $1 AND resource = $2 FOR UPDATE`,
      [bodyId, resource],
    );
    const available = rows[0]
      ? evalLazy(
          {
            amount: rows[0].amount_t,
            ratePerDay: rows[0].rate_t_per_day,
            asOfMs: toMs(rows[0].as_of),
          },
          nowMs,
          config.TIME_SCALE,
          { min: 0 },
        )
      : 0;
    if (available + 1e-9 < amount) {
      throw new CommandError(
        'insufficient_resources',
        notices.missingStock(resource, available.toFixed(1), amount),
      );
    }
    await client.query(
      `UPDATE planet_stock SET amount_t = $3, as_of = to_timestamp($4 / 1000.0)
       WHERE body_id = $1 AND resource = $2`,
      [bodyId, resource, available - amount, nowMs],
    );
  }
}

/** A world makes an accessory only after its study. The refusal says whether a
 * study is possible here. A Crusader and the installation never ask for one. */
async function assertStudied(client: pg.PoolClient, world: Row, itemKey: string): Promise<void> {
  const node = accessoryNode(itemKey);
  if (!node) return;
  const { rowCount } = await client.query(
    'SELECT 1 FROM tech_unlocks WHERE body_id = $1 AND node_key = $2', [world.id, node],
  );
  if (rowCount) return;
  const { available } = await worldTechAvailability(client, { id: world.id, seed: world.seed, config: world.config });
  if (!available.has(node)) throw new CommandError('not_available', notices.technologyMissingPlanetTechDna);
  throw new CommandError('not_unlocked', notices.missingPrerequisite(technologySubject(node)));
}

/**
 * Fabrique un item (non-fongible) : étude faite, bâtiment hôte ACTIF, capacité
 * d'items des warehouses respectée (lignes + fabrications en cours),
 * coût payé, bord `item_fabricated`.
 */
export async function fabricateGear(
  pool: pg.Pool,
  playerId: string,
  planetId: string,
  itemKey: string,
  opts: { nowMs?: number; timeScale?: number; hostId?: string } = {},
): Promise<{ completesAt: Date }> {
  const timeScale = Math.max(opts.timeScale ?? 1, 1e-9);
  const def = catalogueItem(itemKey);
  if (!def) throw new CommandError('not_found', notices.unknownItem);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: planet } = await client.query(
      `SELECT id, owner_id, size, population, climate, seed, config FROM bodies
       WHERE id = $1 AND body_type = 'planet' FOR UPDATE`,
      [planetId],
    );
    if (!planet[0]) throw new CommandError('not_found', notices.planetNotFound);
    if (planet[0].owner_id !== playerId) {
      throw new CommandError('forbidden', notices.planetNotYours);
    }
    await assertOffSiege(client, planetId);
    await requireWorldService(client,planetId,'production',true);
    if(def.design) await authorizePrint(client,planetId,playerId,def.design)
    const program = itemKey === COLONIZER_ITEM_KEY ? await colonyQuote(client, planetId) : null;
    if (program && !program.researched) {
      throw new CommandError('not_unlocked', notices.researchColonyProgramManufacturingColonizer);
    }
    await assertStudied(client, planet[0] as Row, itemKey);
    const cost = (program?.cost ?? (def.design
      ? resolveCost(def.fabricationCost,planet[0].climate) : def.fabricationCost)) as Record<string,number>;
    const minLevel = def.fabricatorMinLevel ?? 1;
    const { rows: host } = await client.query(
      `SELECT id,key,level,workforce,run_pct,staffed_at FROM buildings
       WHERE body_id = $1 AND key = $2 AND status = 'active'
         AND level >= $3 AND ($4::uuid IS NULL OR id = $4)
       ORDER BY level DESC, workforce DESC, id LIMIT 1 FOR UPDATE`,
      [planetId, def.fabricator, minLevel, opts.hostId ?? null],
    );
    if (!host[0]) {
      const level = minLevel > 1 ? ` L${minLevel}+` : '';
      const capped = minLevel > 1 && await worldLevelCap(client, planetId, def.fabricator) < minLevel;
      throw new CommandError(
        'not_available',
        capped ? notices.fabricationBeyondWorld(def.fabricator, level) : notices.fabricationSite(def.fabricator, level),
      );
    }
    const { available } = await groundItemSpace(client, planetId);
    if (!available) throw new CommandError('not_available', notices.itemStorageFull);
    // Admission follows both physical locks. Waiting for a port to
    // finish commissioning cannot grant production time on that port.
    const nowMs = opts.nowMs ?? Date.now();
    const hostId = host[0].id;
    const privileges = governancePrivileges(await governingArchetypes(client, planetId, playerId));
    let hours = def.fabricationHours * privileges.industrialDuration / await serviceRateOf(client, planetId, def.fabricator);
    if (def.fabricator === 'weapon_foundry') {
      const authority = await districtAuthority(client, planet[0]);
      if (!authority.military) throw new CommandError('mask_denied', notices.militaristGovernmentRequiredWeaponProduction);
      const team = await districtTeam(client, planetId, nowMs);
      const { durationMs } = districtClock(host[0], Number(planet[0].population), authority, team);
      if (!durationMs) throw new CommandError('workforce_invalid', notices.raiseFoundryProductionRate);
      hours = durationMs * config.TIME_SCALE / 3_600_000;
    }
    // W7 : une industrie L3 active bascule la fabrication en USINAGE
    // PARTIEL (20 paliers de 5 %) — sinon paiement à la commande.
    if (await hasL3Factory(client, planetId)) {
      const factoryId = def.fabricator === 'weapon_foundry' ? hostId : await pickL3Factory(client, planetId);
      const r = await createWorkOrder(client, {
        bodyId: planetId,
        factoryBuildingId: factoryId!,
        kind: 'item',
        payload: { bodyId: planetId, itemKey, hostId },
        cost,
        totalHours: hours,
        nowMs,
        timeScale,
      });
      await client.query('COMMIT');
      return { completesAt: r.completesAt };
    }
    await payStock(client, planetId, cost, nowMs);
    let start = nowMs;
    if (def.fabricator === 'weapon_foundry') {
      const { rows: last } = await client.query(
        `SELECT max(due_at) AS eta FROM events WHERE kind='item_fabricated' AND processed_at IS NULL
          AND payload->>'hostId'=$1`, [hostId],
      );
      if (last[0]?.eta) start = Math.max(start, toMs(last[0].eta));
    }
    const completesAt = new Date(
      start + (hours * 3_600_000) / timeScale,
    );
    await enqueue(client, 'item_fabricated', completesAt, {
      bodyId: planetId,
      itemKey,
      hostId,
    });
    await recomputePlanetRates(client, planetId, nowMs);
    await client.query('COMMIT');
    return { completesAt };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

/**
 * W8e — fabrication À BORD du Crusader : ADN COMPLET (canon) — TOUT
 * hôte est réputé actif L3 (grades enhanced fabricables d'office),
 * usinage partiel D'OFFICE (paliers de 5 % payés sur crusader_stock,
 * FIFO par Crusader), balance d'items de bord = 3 warehouses L3
 * (itemCapacity 450 [TUNE]). PAS de markets à bord (structurel).
 */
export async function fabricateGearAboard(
  pool: pg.Pool,
  playerId: string,
  crusaderId: string,
  itemKey: string,
  opts: { nowMs?: number; timeScale?: number } = {},
): Promise<{ completesAt: Date }> {
  const nowMs = opts.nowMs ?? Date.now();
  const timeScale = Math.max(opts.timeScale ?? 1, 1e-9);
  const def = catalogueItem(itemKey);
  if (!def) throw new CommandError('not_found', notices.unknownItem);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const ship = await commandWorkshops(client, playerId, crusaderId, notices.crusaderFabricateItemsAboard);
    // Every design is known aboard, so a plan prints like any article. The
    // colonizer alone stays with the worlds (owner decision, 2026-12-25).
    if (def.freightOnly && !def.design) {
      throw new CommandError('not_available', notices.colonizersAreBuiltPlanetarySpaceport);
    }
    const space = await carrierItemSpace(client, ship);
    if (!space.available) {
      throw new CommandError(
        'not_available',
        notices.mobileWarehouseFull(space.reserved, space.capacity),
      );
    }
    // ADN complet : aucune gate d'hôte — usinage partiel D'OFFICE.
    const r = await createWorkOrder(client, {
      bodyId: null,
      factoryBuildingId: null,
      shipId: crusaderId,
      kind: 'item',
      payload: { shipId: crusaderId, itemKey, playerId },
      cost: def.fabricationCost as Record<string, number>,
      totalHours: def.fabricationHours,
      nowMs,
      timeScale,
    });
    await client.query('COMMIT');
    return { completesAt: r.completesAt };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Installe un item du monde sur une coque ENTREPOSÉE ici : ligne
 * consommée À LA COMMANDE (atomique), coût payé, immobilisation
 * `installHours` puis bord `item_installed`. Slots de la coque (canon) :
 * accessoires ≤ slots.accessory ; upgrades 1 par famille [TUNE-v1], un
 * niveau SUPÉRIEUR remplace (l'ancien n'est pas rendu, annoncé).
 */
export async function installGear(
  pool: pg.Pool,
  playerId: string,
  shipId: string,
  itemKey: string,
  opts: { nowMs?: number; timeScale?: number } = {},
): Promise<{ completesAt: Date }> {
  const nowMs = opts.nowMs ?? Date.now();
  const timeScale = Math.max(opts.timeScale ?? 1, 1e-9);
  const def = catalogueItem(itemKey);
  if (!def) throw new CommandError('not_found', notices.unknownItem);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const ship: Row | undefined = await lockWithCarrier(
      client, shipId, notices.storeHullOrDockCrusader, { owner: playerId, port: true },
    );
    if (!ship) throw new CommandError('not_found', notices.shipNotFound);
    if (ship.owner_id !== playerId) {
      throw new CommandError('forbidden', notices.doNotCommandShip);
    }
    await assertGearAccess(client, ship);
    if (def.freightOnly) throw new CommandError('not_available', notices.articleTravelAsCargo);
    if (['probe', 'personal'].includes(ship.hull_category)) {
      throw new CommandError('not_available', notices.hullNoEquipmentSlots);
    }
    // W8e : une coque AMARRÉE à un Crusader (docks volants) s'équipe à
    // bord — items et coût pris sur la balance/le stock du bord.
    const hostCrusaderId =
      ship.status === 'docked' && !ship.docked_body_id && ship.follow_ship_id
        ? String(ship.follow_ship_id)
        : null;
    const worldId = await refitWorld(client, ship, playerId, nowMs);
    const hull =
      HULLS[`${ship.hull_category}_${ship.hull_size}` as `${HullCategory}_${HullSize}`];
    if (!hull) throw new CommandError('not_available', notices.unknownHull);
    const accessories: string[] = Array.isArray(ship.accessories)
      ? ship.accessories
      : [];
    const unfit = fitRefusal(def, accessories, ship.upgrades, { ...hull.slots }, hull.category);
    if (unfit) throw new CommandError('not_available', notices.fittingReason(unfit));
    let itemId: string | null;
    if (hostCrusaderId) {
      // W8e : item et coût pris sur le BORD (balance + stock du Crusader).
      const { rows: hostRows } = await client.query(
        `SELECT * FROM ships WHERE id = $1 FOR UPDATE`,
        [hostCrusaderId],
      );
      const host = hostRows[0];
      if (!host || !isCrusader(host.hull_category, host.hull_size)) {
        throw new CommandError('not_available', notices.dockCrusaderInstallItemsHold);
      }
      if (host.owner_id !== playerId) {
        throw new CommandError('forbidden', notices.doNotCommandCrusader);
      }
      const items = { ...((host.crusader_items ?? {}) as Record<string, number>) };
      if ((items[itemKey] ?? 0) < 1) {
        throw new CommandError(
          'insufficient_resources',
          notices.noCopiesItemAboardCrusader,
        );
      }
      items[itemKey]! -= 1;
      if (items[itemKey]! <= 0) delete items[itemKey];
      const stock = { ...((host.crusader_stock ?? {}) as Record<string, number>) };
      for (const [resource, amount] of Object.entries(def.installCost)) {
        if ((stock[resource] ?? 0) + 1e-9 < (amount as number)) {
          throw new CommandError(
            'insufficient_resources',
            notices.mobileStockShort(resource, Number(stock[resource] ?? 0).toFixed(1), amount),
          );
        }
      }
      for (const [resource, amount] of Object.entries(def.installCost)) {
        stock[resource] = Math.max(0, (stock[resource] ?? 0) - (amount as number));
        if (stock[resource]! <= 1e-9) delete stock[resource];
      }
      const take = takeStoredItem(host, itemKey);
      itemId = take.itemId;
      await client.query(
        `UPDATE ships SET crusader_items = $2, crusader_stock = $3, crusader_item_ids = $4 WHERE id = $1`,
        [hostCrusaderId, JSON.stringify(items), JSON.stringify(stock), JSON.stringify(take.stores)],
      );
    } else {
      if (!worldId) throw new CommandError('not_available', notices.noLocalWorkshop);
      const { rows: taken } = await client.query(
        `DELETE FROM planet_items
         WHERE id = (SELECT id FROM available_planet_items
                     WHERE body_id = $1 AND item_key = $2
                     ORDER BY created_at, id LIMIT 1 FOR UPDATE)
         RETURNING id`,
        [worldId, itemKey],
      );
      if (!taken[0]) {
        throw new CommandError(
          'insufficient_resources',
          notices.itemOutStockWorld,
        );
      }
      itemId = taken[0].id;
      await display(client,worldId,nowMs)
      await payStock(client, worldId, def.installCost as Record<string, number>, nowMs);
      await recomputePlanetRates(client, worldId, nowMs);
    }
    const completesAt = new Date(
      nowMs + (def.installHours * 3_600_000) / timeScale,
    );
    await client.query(
      `UPDATE ships
         SET installing_item = $2, install_started_at = to_timestamp($3 / 1000.0),
             accessory_ids = $4
       WHERE id = $1`,
      [shipId, itemKey, nowMs, JSON.stringify(removableGear(def)
        ? mountAccessory(ship, itemKey, itemId) : ship.accessory_ids)],
    );
    await enqueue(client, 'item_installed', completesAt, {
      shipId,
      itemKey,
      startedAtMs: nowMs,
      bodyId: worldId,
    });
    await client.query('COMMIT');
    return { completesAt };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

/** Items entreposés d'un monde (groupés) + fabrications en cours. */
export async function listPlanetGear(
  pool: pg.Pool,
  playerId: string,
  planetId: string,
): Promise<{
  items: { itemKey: string; count: number }[];
  capacity: number;
  privateFree: number;
  fabricating: ItemTicket[];
}> {
  const c = await pool.connect();
  try {
    await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const { rows: planet } = await c.query(
      `SELECT owner_id FROM bodies WHERE id = $1 AND body_type = 'planet'`,
      [planetId],
    );
    if (!planet[0]) throw new CommandError('not_found', notices.planetNotFound);
    if (planet[0].owner_id !== playerId) {
      throw new CommandError('forbidden', notices.planetNotYours);
    }
    const { rows: items } = await c.query(
      `SELECT item_key, count(*)::int AS n FROM available_planet_items
       WHERE body_id = $1 GROUP BY item_key ORDER BY item_key`,
      [planetId],
    );
    const { capacity, available: privateFree } = await groundItemSpace(c, planetId);
    const { rows: fab } = await c.query(
      `SELECT id,payload->>'hostId' AS host_id,payload->>'itemKey' AS item_key, due_at,
              payload->>'waitingForStorage'='true' AS waiting FROM events
       WHERE kind = 'item_fabricated' AND processed_at IS NULL
         AND payload->>'bodyId' = $1
       ORDER BY due_at`,
      [planetId],
    );
    const fabricating: ItemTicket[] = fab.map(r=>({
      id:String(r.id),hostId:r.host_id,itemKey:r.item_key,
      completesAt:new Date(r.due_at).toISOString(),order:null,
      ...(r.waiting && { waitingForStorage: true }),
    }));
    for(const order of await listWorkOrders(c,planetId,playerId)){
      if(order.kind==='item')fabricating.push({
        id:order.id,hostId:order.hostId,itemKey:order.name,completesAt:null,order,
      });
    }
    await c.query('COMMIT');
    return {
      items: items.map((r) => ({ itemKey: r.item_key, count: r.n })),
      capacity, privateFree,
      fabricating,
    };
  } catch (error) {
    await c.query('ROLLBACK').catch(()=>undefined);
    throw error;
  } finally { c.release(); }
}

/**
 * W6c-b1 — CHARGE un item en soute (acheminement par cargo) : coque
 * DOCKÉE sur un monde possédé (une ligne planet_items consommée) ou
 * AMARRÉE à un Crusader (balance de bord décrémentée). Un item occupe
 * UN conteneur [TUNE-v1] — la capacité est vérifiée via
 * containersUsedTotal. Opération instantanée (patron fret fongible).
 */
export async function loadItemCargo(
  pool: pg.Pool,
  playerId: string,
  shipId: string,
  itemKey: string,
): Promise<{ itemCargo: string[] }> {
  const def = catalogueItem(itemKey);
  if (!def) throw new CommandError('not_found', notices.unknownItem);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const ship: Row | undefined = await lockWithCarrier(
      client, shipId, notices.dockOneWorldsOrCrusader, { owner: playerId },
    );
    if (!ship) throw new CommandError('not_found', notices.shipNotFound);
    if (ship.owner_id !== playerId) {
      throw new CommandError('forbidden', notices.doNotCommandShip);
    }
    if (['probe', 'personal'].includes(ship.hull_category)) {
      throw new CommandError('not_available', notices.hullNoCargoHold);
    }
    await assertGearAccess(client, ship);
    if(ship.installing_item)throw new CommandError('not_available',notices.finishRefitMovingItems);
    const aboardCrusaderId =
      ship.status === 'docked' && !ship.docked_body_id && ship.follow_ship_id
        ? String(ship.follow_ship_id)
        : null;
    if (!aboardCrusaderId && !(ship.status === 'docked' && ship.docked_body_id)) {
      throw new CommandError(
        'not_available',
        notices.dockOneWorldsOrCrusader,
      );
    }
    await requireOpenQuay(client, ship, Date.now());
    const capacity = holdCapacity(ship);
    const itemCargo: string[] = Array.isArray(ship.item_cargo) ? [...ship.item_cargo] : [];
    const used = containersUsedTotal(
      (ship.cargo ?? {}) as Record<string, number>,
      itemCargo,
      Number(ship.vehicle_containers ?? 0),
    );
    if (used + 1 > capacity) {
      throw new CommandError(
        'not_available',
        notices.containersInUse(used, capacity),
      );
    }
    const ids = cargoItemIds(ship);
    if (aboardCrusaderId) {
      const { rows: hostRows } = await client.query(
        `SELECT * FROM ships WHERE id = $1 FOR UPDATE`,
        [aboardCrusaderId],
      );
      const host = hostRows[0];
      if (!host?.crusader_infra || host.owner_id !== playerId) {
        throw new CommandError('not_available', notices.crusaderUnavailable);
      }
      await assertGearAccess(client, host);
      const items = { ...((host.crusader_items ?? {}) as Record<string, number>) };
      if ((items[itemKey] ?? 0) < 1) {
        throw new CommandError('insufficient_resources', notices.noCopiesItemAboardCrusader);
      }
      items[itemKey]! -= 1;
      if (items[itemKey]! <= 0) delete items[itemKey];
      const take = takeStoredItem(host, itemKey);
      ids.push(take.itemId);
      await client.query(`UPDATE ships SET crusader_items = $2, crusader_item_ids = $3 WHERE id = $1`, [
        aboardCrusaderId, JSON.stringify(items), JSON.stringify(take.stores),
      ]);
    } else {
      const { rows: world } = await client.query(
        `SELECT owner_id FROM bodies WHERE id = $1 FOR UPDATE`,
        [ship.docked_body_id],
      );
      if (world[0]?.owner_id !== playerId) {
        throw new CommandError('forbidden', notices.doNotOwnWorld);
      }
      const { rows: taken } = await client.query(
        `DELETE FROM planet_items
         WHERE id = (SELECT id FROM available_planet_items
                     WHERE body_id = $1 AND item_key = $2
                     ORDER BY created_at, id LIMIT 1 FOR UPDATE)
         RETURNING id`,
        [ship.docked_body_id, itemKey],
      );
      if (!taken[0]) {
        throw new CommandError('insufficient_resources', notices.itemOutStockHere);
      }
      await display(client,ship.docked_body_id,Date.now())
      ids.push(taken[0].id);
    }
    itemCargo.push(itemKey);
    await client.query(`UPDATE ships SET item_cargo = $2, item_cargo_ids = $3 WHERE id = $1`, [
      shipId, JSON.stringify(itemCargo), JSON.stringify(ids),
    ]);
    await client.query('COMMIT');
    return { itemCargo };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

/**
 * W6c-b1 — DÉCHARGE un item de la soute vers la balance du lieu de
 * quai. Balance PLEINE → REFUS (le fret ne désassemble jamais — c'est
 * un choix d'entrepôt, pas une perte).
 */
export async function unloadItemCargo(
  pool: pg.Pool,
  playerId: string,
  shipId: string,
  itemKey: string,
): Promise<{ itemCargo: string[] }> {
  const def = catalogueItem(itemKey);
  if (!def) throw new CommandError('not_found', notices.unknownItem);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const ship: Row | undefined = await lockWithCarrier(
      client, shipId, notices.dockOneWorldsOrCrusaderUnload, { owner: playerId },
    );
    if (!ship) throw new CommandError('not_found', notices.shipNotFound);
    if (ship.owner_id !== playerId) {
      throw new CommandError('forbidden', notices.doNotCommandShip);
    }
    const itemCargo: string[] = Array.isArray(ship.item_cargo) ? [...ship.item_cargo] : [];
    const at = itemCargo.indexOf(itemKey);
    if (at === -1) {
      throw new CommandError('insufficient_resources', notices.itemNotHold);
    }
    await assertGearAccess(client, ship);
    if(ship.installing_item)throw new CommandError('not_available',notices.finishRefitMovingItems);
    const aboardCrusaderId =
      ship.status === 'docked' && !ship.docked_body_id && ship.follow_ship_id
        ? String(ship.follow_ship_id)
        : null;
    if (!aboardCrusaderId && !(ship.status === 'docked' && ship.docked_body_id)) {
      throw new CommandError(
        'not_available',
        notices.dockOneWorldsOrCrusaderUnload,
      );
    }
    await requireOpenQuay(client, ship, Date.now());
    const ids = cargoItemIds(ship);
    const itemId = ids.splice(at, 1)[0] ?? null;
    if (aboardCrusaderId) {
      const { rows: hostRows } = await client.query(
        `SELECT * FROM ships WHERE id = $1 FOR UPDATE`,
        [aboardCrusaderId],
      );
      const host = hostRows[0];
      if (!host?.crusader_infra || host.owner_id !== playerId) {
        throw new CommandError('not_available', notices.crusaderUnavailable);
      }
      await assertGearAccess(client, host);
      const items = { ...((host.crusader_items ?? {}) as Record<string, number>) };
      const {reserved: stored, capacity: cap} = await carrierItemSpace(client, host);
      if (stored + 1 > cap) {
        throw new CommandError('not_available', notices.mobileWarehouseFull(stored, cap));
      }
      items[itemKey] = (items[itemKey] ?? 0) + 1;
      await client.query(`UPDATE ships SET crusader_items = $2, crusader_item_ids = $3 WHERE id = $1`, [
        aboardCrusaderId, JSON.stringify(items), JSON.stringify(addStoredItem(host, itemKey, itemId)),
      ]);
    } else {
      const { rows: world } = await client.query(
        `SELECT owner_id FROM bodies WHERE id = $1 FOR UPDATE`,
        [ship.docked_body_id],
      );
      if (world[0]?.owner_id !== playerId) {
        throw new CommandError('forbidden', notices.doNotOwnWorld);
      }
      const { place } = await groundItemDestination(client, ship.docked_body_id);
      if (!place) throw new CommandError('not_available', notices.itemStorageFull);
      await storeItem(client, ship.docked_body_id, itemKey, place.id, itemId);
    }
    itemCargo.splice(at, 1);
    await client.query(`UPDATE ships SET item_cargo = $2, item_cargo_ids = $3 WHERE id = $1`, [
      shipId, JSON.stringify(itemCargo), JSON.stringify(ids),
    ]);
    await client.query('COMMIT');
    return { itemCargo };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

/** Reserve a removal. The simulation checks the hold again before returning
 * the part or recycling it if the store has filled in the meantime. */
export async function uninstallGear(
  pool: pg.Pool,
  playerId: string,
  shipId: string,
  itemKey: string,
  opts: { nowMs?: number; timeScale?: number } = {},
): Promise<{ completesAt: Date }> {
  const nowMs = opts.nowMs ?? Date.now();
  const timeScale = Math.max(opts.timeScale ?? 1, 1e-9);
  const def = catalogueItem(itemKey);
  if (!def || !removableGear(def)) {
    throw new CommandError('not_found', notices.unknownAccessory);
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const ship: Row | undefined = await lockWithCarrier(
      client, shipId, notices.storeHullOrDockCrusader, { owner: playerId, port: true },
    );
    if (!ship) throw new CommandError('not_found', notices.shipNotFound);
    if (ship.owner_id !== playerId) {
      throw new CommandError('forbidden', notices.doNotCommandShip);
    }
    await assertGearAccess(client, ship);
    const worldId = await refitWorld(client, ship, playerId, nowMs);
    const accessories: string[] = Array.isArray(ship.accessories)
      ? ship.accessories
      : [];
    const hull = HULLS[`${ship.hull_category}_${ship.hull_size}` as keyof typeof HULLS];
    if (cradleCapacity([itemKey]) && ship.cradled_probes?.length) {
      throw new CommandError('not_available', notices.cradleUnload);
    }
    const remaining = afterGearRemoval(def, hull, accessories, ship.upgrades ?? {});
    if (!remaining) throw new CommandError('not_available', notices.accessoryNotInstalled);
    if (ship.conversions?.[itemKey] || (itemKey === 'harvest_rig' && ship.harvesting_star_id)
        || (itemKey === 'claim_rig' && ship.claiming_target_id)) {
      throw new CommandError('not_available', notices.stopAccessoryDetaching);
    }
    const occupied = containersUsedTotal(ship.cargo ?? {}, ship.item_cargo, Number(ship.vehicle_containers ?? 0));
    if (occupied > remaining.containers) {
      throw new CommandError('not_available', notices.unloadEnoughCargoRemovingAccessory);
    }
    if (Number(ship.settlers ?? 0) > remaining.pax) {
      throw new CommandError('not_available', notices.disembarkSettlersRemovingTheirBerths);
    }
    // [Interp annoncée 2026-07-22] Si la balance d'items du monde ne
    // peut pas accueillir l'accessoire démonté, il est DÉSASSEMBLÉ sur
    // place à la fin du démontage (50 % du coût rendu) — l'arbitrage de
    // slots ne se bloque jamais.
    const carrierId = worldId ? null : ship.follow_ship_id;
    const space = worldId ? await groundItemSpace(client, worldId)
      : await carrierItemSpace(client, (await client.query(
          'SELECT id,crusader_items FROM ships WHERE id=$1 FOR UPDATE', [carrierId],
        )).rows[0]);
    const completesAt = new Date(nowMs + (UNINSTALL_HOURS * 3_600_000) / timeScale);
    await client.query(
      `UPDATE ships
         SET installing_item = $2, install_started_at = to_timestamp($3 / 1000.0)
       WHERE id = $1`,
      [shipId, `uninstall:${itemKey}`, nowMs],
    );
    await enqueue(client, 'item_uninstalled', completesAt, {
      shipId,
      itemKey,
      startedAtMs: nowMs,
      bodyId: worldId,
      playerId,
      carrierId,
      reserved: space.available > 0,
    });
    await client.query('COMMIT');
    return { completesAt };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

/**
 * W9a — DÉSASSEMBLE un item ENTREPOSÉ : la ligne est détruite,
 * 50 % du coût de fabrication revient au stock [TUNE-v1 interp].
 */
export async function disassembleGear(
  pool: pg.Pool,
  playerId: string,
  planetId: string,
  itemKey: string,
  opts: { nowMs?: number } = {},
): Promise<{ refunded: Record<string, number> }> {
  const nowMs = opts.nowMs ?? Date.now();
  const def = catalogueItem(itemKey);
  if (!def) throw new CommandError('not_found', notices.unknownItem);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: planet } = await client.query(
      `SELECT owner_id FROM bodies WHERE id = $1 AND body_type = 'planet' FOR UPDATE`,
      [planetId],
    );
    if (!planet[0]) throw new CommandError('not_found', notices.planetNotFound);
    if (planet[0].owner_id !== playerId) {
      throw new CommandError('forbidden', notices.planetNotYours);
    }
    await assertOffSiege(client, planetId);
    await requireWorldService(client,planetId,'production',true);
    if(def.design)throw new CommandError('not_available',notices.studyOrShipPlan)
    if (itemKey === COLONIZER_ITEM_KEY) {
      throw new CommandError('not_available', notices.sealedColonyModuleCannotBe);
    }
    const { rows: taken } = await client.query(
      `DELETE FROM planet_items
       WHERE id = (SELECT id FROM available_planet_items
                   WHERE body_id = $1 AND item_key = $2
                   ORDER BY created_at LIMIT 1 FOR UPDATE)
       RETURNING id`,
      [planetId, itemKey],
    );
    if (!taken[0]) {
      throw new CommandError('insufficient_resources', notices.noCopyItemHereDismantle);
    }
    await article(client,nowMs,'scrap:'+taken[0].id,'dismantled',itemKey,1,'recycled')
    await recomputePlanetRates(client, planetId, nowMs);
    const refunded: Record<string, number> = {};
    for (const [resource, amount] of Object.entries(def.fabricationCost)) {
      const back = (amount as number) * DISASSEMBLE_REFUND_FRACTION;
      refunded[resource] = back;
      await client.query(
        `INSERT INTO planet_stock (body_id, resource, amount_t, as_of)
         VALUES ($1, $2, $3, to_timestamp($4 / 1000.0))
         ON CONFLICT (body_id, resource)
         DO UPDATE SET amount_t = planet_stock.amount_t + $3,
                       as_of = to_timestamp($4 / 1000.0)`,
        [planetId, resource, back, nowMs],
      );
    }
    await recomputePlanetRates(client, planetId, nowMs);
    await client.query('COMMIT');
    return { refunded };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}
