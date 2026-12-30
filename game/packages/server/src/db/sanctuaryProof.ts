/** @spec docs/BACKLOG.md#O6-95 | docs/DAT.md §14.196 */
/** @spec docs/BACKLOG.md#O5-28 | docs/DAT.md §14.143 */
import { plannedEnd } from './finishWorks.js';
/** @spec docs/BACKLOG.md#O3-6 | docs/DIPLOMACY.md §§1/3 | docs/EXCHANGE.md §7 | docs/COMBAT.md §1 | docs/GAME_BOOK.md §§11/12/19/23 | docs/DAT.md §14.9 */
/**
 * A neutral harbour with a seated Diplomat, its owner's second world and
 * one visitor with a freighter and a small fighter. Everything is built,
 * recruited, bought and flown through ordinary commands on past dates.
 * Calendar time is required: characters stay bound to an account for
 * sixty real days, the founding world for forty-five.
 */
import type pg from 'pg';
import { DOCK_DWELL_HOURS_MAX, isGovernorGrade, POD_DAILY_CAP, POD_NPC_ACCOUNT_BIND_DAYS, type BuildingKey, type Rarity } from '@atg/shared';
import { config } from '../config.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { installGovernor } from '../services/governance.js';
import { placeBuilding, planetDetail, setBuildingSettings } from '../services/planets.js';
import { registerPlayer } from '../services/players.js';
import { assignDisplay } from '../services/exchangeInventory.js';
import { buyOrBid, createSale } from '../services/exchange.js';
import { exchangeBoard } from '../services/exchangeBoard.js';
import { portBrief } from '../services/diplomacyPorts.js';
import { visibleBodies } from '../services/world.js';
import { openPod, podPricing } from '../services/pods.js';
import {
  assignCrew, buildShip, fleet, landShip, listNpcs, moveShip, provisionShip, refuelShip, retrieveShip,
  transferCargo, undockShip, warehouseShip,
} from '../services/ships.js';
import { beginLocalCareer, LOCAL_CAREER_PASSWORD, Settlement, takeTurns, type IndustryHost } from './proofIndustry.js';

const HISTORY_DAYS = 360;
/** Goods that pay for recruits, with the tonnage each one keeps at home. */
const PURSE = { oxygen: 0, hydrogen: 0, silicon: 20, carbon: 45 } as const;
/** The visitor registers this long before the present. */
const VISIT_DAYS = 19;
/** Two cockpits, then the pilot sold to the visitor. */
const PILOTS = 3;
const day = gameDaysToRealMs(1, config.TIME_SCALE);

/** Feed the second world for good and pay for recruits with its spare goods. */
async function hinterland(pool: pg.Pool, host: IndustryHost, end: number) {
  const plan = new Settlement(pool, host, 'diplomacy', end, 'second world', []);
  await plan.build(
    ['mine', 1, 'extract:hydrogen'], ['mine', 1, 'extract:oxygen'], ['mine', 1, 'extract:carbon'],
    ['mine', 1, 'extract:silicon'], ['mine', 1, 'extract:ore'], ['waterworks', 1, 'water'],
  );
  // Fresh water first. The fields would otherwise drain the drinking supply.
  await plan.produce({ water: 120, ore: 45, carbon: 70, hydrogen: 12 });
  await plan.build(['farm', 1, 'food_3'], ['residential']);
  await plan.produce({ water: 40, food_3: 40, ore: 45 });
  await plan.upgrade((b) => b.recipe === 'extract:oxygen');
  let pods = 0;
  let pilots = 0;
  let diplomat = '';
  const complete = () => !!diplomat && pilots >= PILOTS;
  // A recruit is bound for sixty days. Each turn of the loop lasts one day.
  const lastRecruit = end - (VISIT_DAYS + POD_NPC_ACCOUNT_BIND_DAYS + 1) * day;
  while (end - host.nowMs > 9 * day) {
    const { buildings, population } = await plan.world;
    const housing = buildings.some((b) => b.key === 'residential');
    if (housing && population > 480) await plan.close((b) => b.key === 'residential');
    if (!housing && population < 330) await plan.build(['residential']);
    // One pod in forty-three holds the Diplomat. More than three hundred can
    // be paid before the last useful day, mostly in oxygen, which nobody hoards.
    const recruiting = !complete() && plan.age > 60 && host.nowMs < lastRecruit;
    const world = await plan.world;
    if (Object.keys(world.clockDeadlines).length) throw new Error('The second world is running out of supplies.');
    const days = await plan.run(world, { water: 90, food_3: 90, ore: 60, carbon: 60,
      ...(recruiting && { hydrogen: 25, oxygen: 25, silicon: 45, carbon: 80 }) }, recruiting ? 1 : 3);
    await plan.pass(Math.min(days * day, end - host.nowMs));
    for (let today = 0; recruiting && !complete() && today < POD_DAILY_CAP; today++) {
      const { prices } = await podPricing(pool);
      const { stock } = await plan.world;
      const key = (Object.keys(PURSE) as (keyof typeof PURSE)[]).filter((k) => (stock[k]?.amount ?? 0) >= prices[k] + PURSE[k])
        .sort((a, b) => prices[a] - prices[b])[0];
      if (!key) break;
      const { npc } = await openPod(pool, host.playerId, { planetId: host.bodyId, resource: key },
        { universeSeed: config.UNIVERSE_SEED, nowMs: host.nowMs });
      pods++;
      if (!isGovernorGrade(npc.rarity as Rarity)) pilots++;
      else if (npc.role === 'diplomat') diplomat ||= npc.id;
      if (complete()) {
        console.log(JSON.stringify({ career: 'sanctuary', pods, day: plan.age, pilots }));
        host.arrived?.(end - lastRecruit);
      }
    }
  }
}

/** Work towards a level-three district, then open the port around it. */
async function harbour(pool: pg.Pool, host: IndustryHost, end: number) {
  const plan = new Settlement(pool, host, 'diplomacy', end, 'sanctuary', [], { oxygen: 12 });
  await plan.mark('registered');
  await plan.start();
  await plan.build(['mine', 1, 'extract:gold']);
  const learn: BuildingKey[] = ['spaceport', 'warehouse', 'market', 'shipyard', 'diplomatic_district'];
  await plan.produce({ ore: 130, steel_l: 55, fuel_cells: 55, gold: 100, carbon: 20 }, learn);
  // Pause births for one project. The food reserve must last to the end.
  await plan.close((b) => b.key === 'residential');
  await plan.build(['diplomatic_district']);
  await plan.produce({ ore: 390, carbon: 15, steel_l: 155, fuel_cells: 155, gold: 90 });
  await plan.upgrade((b) => b.key === 'diplomatic_district');
  await plan.build(['residential']);
  await plan.mark('district 2');
  await plan.produce({ ore: 755, steel_l: 305, fuel_cells: 305, gold: 60 });
  await plan.upgrade((b) => b.key === 'diplomatic_district');
  await plan.mark('district 3');
  await plan.produce({ ore: 230, steel_l: 135, fuel_cells: 160, carbon: 20, silicon: 25 });
  await plan.close((b) => !['depot', 'diplomatic_district'].includes(b.key) && b.recipe !== 'extract:ore');
  await plan.build(['telescope', 2], ['spaceport'], ['warehouse'], ['market'], ['shipyard'], ['residential']);
  await plan.mark('port open');
  await receive(pool, plan);
}

/** Two fighters, one seated Diplomat, then a visitor who buys and crews one. */
async function receive(pool: pg.Pool, plan: Settlement) {
  const { host, end } = plan;
  const { playerId, bodyId } = host;
  const options = () => ({ nowMs: host.nowMs, timeScale: config.TIME_SCALE });
  const hulls = [];
  let fed = '';
  for (const name of ['Breakwater', 'Grey Heron']) {
    const { completesAt } = await buildShip(pool, playerId, bodyId, { category: 'combat', size: 's', name }, options());
    await host.tick(completesAt.getTime());
    const hull = (await fleet(pool, playerId, host.nowMs)).find((s) => s.name === name)!;
    const crew = (await listNpcs(pool, playerId)).find((n) => !n.boundHostId && !isGovernorGrade(n.rarity as Rarity));
    if (!crew) throw new Error('No recruit left for a cockpit.');
    await assignCrew(pool, playerId, hull.id, crew.id, options());
    await refuelShip(pool, playerId, hull.id, options());
    await provisionShip(pool, playerId, hull.id, options());
    hulls.push(hull.id);
    fed = crew.people;
  }
  const [guard, sold] = hulls as [string, string];

  const diplomat = (await listNpcs(pool, playerId)).find((n) => n.role === 'diplomat' && isGovernorGrade(n.rarity as Rarity));
  if (!diplomat) throw new Error('No Diplomat of governor grade was recruited in this history.');
  const arrival = end - VISIT_DAYS * day;
  const released = Math.max(...(await listNpcs(pool, playerId)).map((n) => Date.parse(n.accountBoundUntil ?? '') || 0));
  if (released > arrival) throw new Error('The recruits are still bound to this account.');
  await installGovernor(pool, playerId, bodyId, diplomat.id, host.nowMs);
  const sites = (await plan.world).buildings;
  const site = (key: BuildingKey) => sites.find((b) => b.key === key && b.status === 'active')!.id;
  await setBuildingSettings(pool, playerId, bodyId, site('spaceport'),
    { landing: 'everyone', dwellHours: DOCK_DWELL_HOURS_MAX, reservedForSelf: 0 }, host.nowMs);
  await setBuildingSettings(pool, playerId, bodyId, site('warehouse'), { visibility: 'public' }, host.nowMs);
  await warehouseShip(pool, playerId, sold, options());
  await assignDisplay(pool, playerId, { bodyId, kind: 'ship', assetId: sold, warehouseId: site('warehouse') }, host.nowMs);
  await plan.run(await plan.world, {}, 1);
  await plan.mark('governor seated');
  host.arrived?.(VISIT_DAYS * day);
  while (host.nowMs < arrival) await plan.pass(Math.min(5 * day, arrival - host.nowMs));

  // The visitor flies in on its own fuel and pays from its own hold.
  // A new home is drawn around either of the two older worlds. This address
  // lands within one tank of the harbour in both cases.
  const guest = await registerPlayer(pool, {
    email: 'voyager-8482@atg.local', displayName: 'Longreach', password: LOCAL_CAREER_PASSWORD,
    politics: 'civic', universeSeed: config.UNIVERSE_SEED, luckPepper: config.LUCK_PEPPER,
  }, host.nowMs);
  const freighter = guest.spawn.cargoShipId;
  const telescope = await placeBuilding(pool, guest.playerId, guest.spawn.starterPlanetId, 'telescope', 0, options());
  await host.tick(plannedEnd(telescope));
  const seen = (await visibleBodies(pool, guest.playerId)).find((b) => b.id === bodyId);
  if (!seen) throw new Error('The visitor cannot see the harbour.');
  await refuelShip(pool, guest.playerId, freighter, options());
  await transferCargo(pool, guest.playerId, freighter, { resource: 'ore', tons: 3, direction: 'load' }, options());
  const flight = await moveShip(pool, guest.playerId, freighter, { bodyId }, options());
  await host.tick(flight.arrivesAt.getTime());
  await landShip(pool, guest.playerId, freighter, options());

  // Two fixed prices: the fighter, then a pilot free of the sixty-day bond.
  // The reserves aboard were loaded for one people: the pilot sold with the fighter must live on them.
  const able = (await listNpcs(pool, playerId)).filter((n) => !n.boundHostId && n.people === fed && !isGovernorGrade(n.rarity as Rarity));
  const pilot = able.find((n) => n.role === 'pilot') ?? able[0]!;
  for (const [kind, assetId] of [['ship', sold], ['npc', pilot.id]] as const) {
    const asset = (await exchangeBoard(pool, playerId, bodyId, host.nowMs)).selected!.assets
      .find((a) => a.kind === kind && a.id === assetId);
    if (!asset || asset.blocked) throw new Error(`Unavailable for sale: ${asset?.blocked ?? kind}.`);
    const sale = await createSale(pool, playerId, { bodyId, marketId: site('market'), slotIndex: 0,
      kind, assetId, resource: 'ore', reserveT: 0.5, bond: asset.bond }, host.nowMs);
    await buyOrBid(pool, guest.playerId, { listingId: sale.id, shipId: freighter, action: 'buy', amountT: 0.5 }, host.nowMs);
  }
  await assignCrew(pool, guest.playerId, sold, pilot.id, options());
  const { readyAt } = await retrieveShip(pool, guest.playerId, sold, options());
  await host.tick(readyAt.getTime());
  await host.tick(end);
  // The two launches use the present time, like any order given today.
  await undockShip(pool, guest.playerId, sold);
  await undockShip(pool, playerId, guard);
  await plan.mark('open to players');
  console.log(JSON.stringify({ port: seen.name, pc: +flight.distancePc.toFixed(1),
    sanctuary: (await portBrief(pool, guest.playerId, bodyId)).sanctuary,
    ships: (await fleet(pool, guest.playerId)).map((s) => [s.name, s.status]) }));
}

export async function seedSanctuary(pool: pg.Pool) {
  if (config.TIME_SCALE !== 1) throw new Error('Prepare the sanctuary in calendar time, TIME_SCALE=1.');
  const end = Date.now();
  const host = await beginLocalCareer(pool, {
    email: 'haven-27847@atg.local', displayName: 'Harbourmaster', politics: 'diplomatic',
  }, end, HISTORY_DAYS);
  const { rows: [second] } = await pool.query(
    'SELECT id FROM bodies WHERE owner_id=$1 AND id<>$2', [host.playerId, host.bodyId]);
  if (!second) throw new Error('The founder needs a second world.');
  const other: IndustryHost = { ...host, bodyId: second.id,
    detail: () => planetDetail(pool, host.playerId, second.id, host.nowMs) };
  await takeTurns(host, [
    { host, play: (h) => harbour(pool, h, end) },
    { host: other, play: (h) => hinterland(pool, h, end) },
  ]);
}
