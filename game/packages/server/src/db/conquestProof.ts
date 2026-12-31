/** @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 */
/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.190, 14.208, 14.233 | docs/MANUAL_PLAN.md §10.211 */
/** @spec docs/BACKLOG.md#O6-95 | docs/DAT.md §14.198 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/BACKLOG.md#O6-83 | docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §§4.1, 11.4 | docs/DAT.md §14.97 */
/** @spec docs/BACKLOG.md#O5-28 | docs/DAT.md §14.143 */
import { plannedEnd } from './finishWorks.js';
/** @spec docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/DAT.md §14.112 */
/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/BALANCE_LOG.md Round 46 */
/** @spec docs/BACKLOG.md#O4-20 | docs/COMBAT.md §§3–5 | docs/DIPLOMACY.md §5 | docs/GAME_BOOK.md §§9, 11, 22 | docs/DESIGN_GUIDE.md §§4.1, 10.3–10.4 | docs/OVERHAUL.md §O6.1 */
/** @spec docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §19 | docs/DAT.md §14.88 */
import type pg from 'pg';
import {
  MIN_CREW, buildingBonus, isGovernorGrade, settleShift, specialityEffects, type NpcRole, type Rarity, type ResourceId,
} from '@atg/shared';
import { orderTrades } from '../services/mixedColony.js';
import { groundDeskCourse, groundSchool, groundReserve, leafletCourse } from './groundCourse.js';
import { prepareGroundFleet, recruitEnvoy, takeGround } from './groundProof.js';
import { config } from '../config.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { assignBuildingPost } from '../services/buildingPosts.js';
import { combatBoard } from '../services/combatIntel.js';
import { fabricateGear, installGear, uninstallGear } from '../services/gear.js';
import { CommandError, placeBuilding } from '../services/planets.js';
import { registerPlayer } from '../services/players.js';
import { openPod, podPricing } from '../services/pods.js';
import {
  assignCrew,
  buildShip,
  fleet,
  landShip,
  listNpcs,
  moveShip,
  provisionShip,
  refuelShip,
  retrieveShip,
  setFleePolicy,
  transferCargo,
  undockShip,
  warehouseShip,
} from '../services/ships.js';
import { visibleBodies } from '../services/world.js';
import { campaign, harvestRysh, pilot, settleRysh } from './orbitalProof.js';
import {
  awaitQuay,
  LOCAL_CAREER_PASSWORD,
  Settlement,
  beginLocalCareer,
  careers,
  takeTurns,
  raised,
  MEDIUM_BERTH,
  type IndustryHost,
} from './proofIndustry.js';

const scale = config.TIME_SCALE;
const day = gameDaysToRealMs(1, scale);
const days = (n: number) => Math.round(n * day);
const say = (facts: Record<string, unknown>) => console.info(JSON.stringify(facts));

export const conquestStages = ['occupation', 'ground', 'leaflet', 'raider', 'cargo', 'council', 'posts'] as const;
export type ConquestStage = (typeof conquestStages)[number];

/** Histories for the journeys of O4.20 and O2.51. Every hull, crew, building and
 * recruit is paid through the ordinary services. The landing, the boarding,
 * the shots, the recycling and the council appointments are left to the players.
 * On Rysh the depot has a keeper and the captain can appoint one at the mine. */
export async function seedConquest(pool: pg.Pool, stage: ConquestStage, desk = false) {
  if (stage === 'occupation' || stage === 'ground' || stage === 'leaflet')
    await seedOccupation(pool, stage, desk);
  else if (stage === 'raider') await seedRaider(pool);
  else if (stage === 'cargo') await (await import('./battleCargoProof.js')).seedBattleCargo(pool);
  else await seedCouncil(pool, stage === 'posts');
}

type Captain = Pick<IndustryHost, 'playerId' | 'bodyId' | 'nowMs'>;
const at = (host: { readonly nowMs: number }) => ({ nowMs: host.nowMs, timeScale: scale });

async function owned(pool: pg.Pool, host: Captain, name: string) {
  const ship = (await fleet(pool, host.playerId, host.nowMs)).find((s) => s.name === name);
  if (!ship) throw Error('The yard did not deliver ' + name + '.');
  return ship;
}

/** One paid pod. The draw stays the game's own. */
async function recruit(pool: pg.Pool, host: Captain, resource: ResourceId) {
  const { npc } = await openPod(
    pool,
    host.playerId,
    { planetId: host.bodyId, resource },
    { universeSeed: config.UNIVERSE_SEED, nowMs: host.nowMs },
  );
  return npc;
}

async function crewUp(pool: pg.Pool, host: Captain, shipId: string, seats: number) {
  const free = (await listNpcs(pool, host.playerId)).filter((n) => !n.boundHostId);
  if (free.length < seats) throw Error('Not enough free crew.');
  for (const n of free.slice(0, seats)) await assignCrew(pool, host.playerId, shipId, n.id, at(host));
}

/* ------------------------------------------------------------------ */
/* Occupation                                                           */
/* ------------------------------------------------------------------ */

/** Days between the registration of the founder and the played visit, then
 * the part of them that the militarist needs to pay for a medium hull. */
const FOUNDER_DAYS = 560;
const INVADER_DAYS = 345;
/** Yard, crew, crossing and approach after the militarist's last district. */
const CAMPAIGN_DAYS = 26;

/** The hull carries rations for fourteen days and the crossing takes ten. It
 * leaves so late that it arrives when the preparation ends, however long the
 * preparation took. The two histories stop this many days before. */
const DEPARTURE_DAYS = 8;

type LandingStage = 'occupation' | 'ground' | 'leaflet';
async function seedOccupation(pool: pg.Pool, stage: LandingStage, desk: boolean) {
  const ground = stage !== 'occupation';
  // At the desk the long crossing belongs to the visit. The final days
  // before the visit cover two shorter trips to the home star.
  const end = Date.now() - days(desk ? 4 : stage==='leaflet' ? leafletCourse.days : ground ? 12 : DEPARTURE_DAYS);
  const clock = await beginLocalCareer(pool, pilot, end, FOUNDER_DAYS, 'returning-local');
  let rysh = '';
  let sail = async () => {};
  await takeTurns(clock, [
    { host: clock, play: async (host) => {
      rysh = await foundRysh(pool, host, end, ground);
    } },
    { host: clock, play: async ({ tick }) => {
      await tick(end - days(INVADER_DAYS + CAMPAIGN_DAYS));
      sail = await armBattalion(pool, clock, tick, end, () => rysh, stage, desk);
    } },
  ]);
  await sail();
}

/** The founder: Draxath, then Rysh with its own harvest, a warehouse and a
 * spare freighter in store. No gun, no patrol. */
async function foundRysh(pool: pg.Pool, host: IndustryHost, end: number, ground: boolean) {
  const parent = new Settlement(pool, host, 'gate', end, 'Draxath');
  // Star fuel is not made at Draxath, and a departing hull fills its tank
  // there. The spare freighter is built and fuelled before the ark leaves.
  let spare = '';
  const { story, truck } = await settleRysh(parent, async (hauler) => {
    await parent.produce({ ore: 95, steel_l: 42, fuel_cells: 12 });
    const keel = await buildShip(
      pool, host.playerId, host.bodyId, { category: 'cargo', size: 's', name: 'Daybreak' }, at(host),
    );
    await host.tick(+keel.completesAt);
    await parent.settleLine();
    spare = (await owned(pool, host, 'Daybreak')).id;
    // Rysh has no star fuel. The hauler leaves with a tank for its five legs.
    await refuelShip(pool, host.playerId, hauler, at(host));
    await refuelShip(pool, host.playerId, spare, { ...at(host), units: 12 });
  });
  await parent.mark('home after the founding');
  await parent.produce({ ore: Math.ceil((await podPricing(pool)).prices.ore) + 40 });
  await recruit(pool, host, 'ore');
  await crewUp(pool, host, spare, MIN_CREW.s);
  await provisionShip(pool, host.playerId, spare, at(host));

  const colony = story.host;
  const carry = async (id: string, direction: 'load' | 'unload', resource: string, tons: number) => {
    await awaitQuay(pool, host, id);
    await transferCargo(pool, host.playerId, id, { direction, resource, tons }, at(host));
  };
  await carry(spare, 'load', 'ore', 3);
  const crossing = await moveShip(pool, host.playerId, spare, { bodyId: colony.bodyId }, at(host));
  await host.tick(+crossing.arrivesAt);
  await landShip(pool, host.playerId, spare, at(host));
  await carry(spare, 'unload', 'ore', 3);
  // Housing opens and closes during the harvest. Set the goal before its first class.
  if (ground) await orderTrades(pool,host.playerId,colony.bodyId,groundSchool.rysh,host.nowMs);
  // The visit must fall inside the window: the second world is pushed harder.
  await harvestRysh(story, true);
  await campaign(story, { ore: 95, steel_l: 40 });
  await story.build(['warehouse']);
  await warehouseShip(pool, host.playerId, spare, at(host));
  await story.mark('reserve in store');
  // Live on until the visit. The colony feeds itself, shift after shift.
  host.arrived?.();
  while (end - host.nowMs > days(10)) {
    await campaign(story, {});
    await story.pass(Math.min(days(3), end - host.nowMs));
  }
  await story.mark('open to visitors');
  say({ truck, spare });
  return colony.bodyId;
}

/** The militarist: the ordinary combat career, a medium hull with three
 * recruits. The returned order is the flight that ends above Rysh. */
async function armBattalion(
  pool: pg.Pool, clock: IndustryHost, tick: IndustryHost['tick'], end: number, colony: () => string, stage: LandingStage, desk: boolean,
) {
  const ground = stage !== 'occupation';
  const guest = await registerPlayer(pool, {
    ...careers.combat, password: LOCAL_CAREER_PASSWORD,
    universeSeed: config.UNIVERSE_SEED, luckPepper: config.LUCK_PEPPER,
  }, clock.nowMs, 'returning-local');
  const { planetDetail } = await import('../services/planets.js');
  const host: IndustryHost = {
    ...guest, bodyId: guest.spawn.starterPlanetId, registeredAtMs: clock.nowMs,
    get nowMs() { return clock.nowMs; }, tick,
    // This story closes its own economy the length of the campaign before the end.
    arrived: (fixedMs = 0) => clock.arrived?.(fixedMs + days(CAMPAIGN_DAYS), host.registeredAtMs),
    detail: () => planetDetail(pool, guest.playerId, guest.spawn.starterPlanetId, clock.nowMs),
  };
  const story = new Settlement(pool, host, 'combat', end - days(CAMPAIGN_DAYS), 'Velix',
    raised(careers.combat.facilities, desk ? {...MEDIUM_BERTH,telescope:3} : MEDIUM_BERTH),
    desk ? groundDeskCourse.harvest : {});
  // The desk's list is long: its depots are not crewed for all of it (O6.95).
  if (desk) story.aheadT = 150;
  await story.mark('registered');
  await story.start();
  // The desk asks for much more: its ore mine and its foundry are raised (O6.95).
  if (desk) await story.raiseOreMine();
  const envoyId = stage === 'leaflet' ? await recruitEnvoy(story) : undefined;
  // Set aside the extra silicon and carbon before closing the mines.
  await story.finance(desk ? groundDeskCourse.reserve : ground ? groundReserve : {}, undefined, desk);
  await story.present();
  await warehouseShip(pool, host.playerId, guest.spawn.cargoShipId, at(host));
  if (ground) {
    const ships = await prepareGroundFleet(pool, host, end, desk, envoyId);
    await tick(end);
    return () => takeGround(pool, clock, host, colony(), ships);
  }
  const keel = await buildShip(
    pool, host.playerId, host.bodyId, { category: 'combat', size: 'm', name: 'Comet Watch' }, at(host),
  );
  await tick(+keel.completesAt);
  const hull = await owned(pool, host, 'Comet Watch');
  for (let i = 1; i < MIN_CREW.m; i++) await recruit(pool, host, 'ore');
  await crewUp(pool, host, hull.id, MIN_CREW.m);
  await refuelShip(pool, host.playerId, hull.id, at(host));
  await provisionShip(pool, host.playerId, hull.id, at(host));
  const rysh = (await visibleBodies(pool, host.playerId)).find((b) => b.id === colony() || b.name === 'Rysh');
  const here = await host.detail();
  if (!rysh) throw Error('Rysh is out of sight.');
  const pc = Math.hypot(rysh.x - here.x, rysh.y - here.y);
  say({ from: here.name, pc });
  await tick(end);
  return async () => {
    await clock.tick(Math.max(clock.nowMs, Date.now() - days(pc / 22 + 0.4)));
    const flight = await moveShip(pool, host.playerId, hull.id, { bodyId: rysh.id }, at(host));
    // A quick machine ends the two histories before the hull arrives.
    await new Promise((wake) => setTimeout(wake, Math.max(0, +flight.arrivesAt - Date.now())));
    await clock.tick(Date.now());
    const board = await combatBoard(pool, host.playerId, host.nowMs);
    const target = board.targets.find((t) => t.id === rysh.id);
    say({
      hours: (24 * (host.nowMs - +flight.arrivesAt)) / day,
      authority: board.militaryAuthority, lock: target?.occupyLock ?? null,
      ships: board.ships.map((s) => [s.name, s.status, s.stats.canFire]),
    });
    if (!board.militaryAuthority || !target || target.occupyLock) throw Error('The landing is not possible.');
  };
}

/* ------------------------------------------------------------------ */
/* Raider                                                               */
/* ------------------------------------------------------------------ */

/** An industrial captain with a light fighter, a freighter with a junk
 * collector and a second one with an arc furnace. A visitor who took too
 * little fuel runs dry above the port, with the crew alive. */
async function seedRaider(pool: pg.Pool) {
  const end = Date.now();
  const outfitting = 12;
  const host = await beginLocalCareer(pool, careers.flight, end - days(outfitting), 345, 'returning-local');
  const story = new Settlement(pool, host, 'flight', end - days(outfitting), 'Ornev', [
    ['telescope', 2], ['spaceport', 2], ['warehouse'], ['shipyard'], ['workshop', 2], ['smelter', 1, 'steel_l'],
  ], undefined, ['junk_collector', 'arc_furnace']);
  await story.start();
  // The second smelter needs a trace of uranium that Ornev does not mine.
  await story.build(['mine', 1, 'extract:uranium']);
  await story.finance();
  await story.present();

  const { playerId, bodyId } = host;
  const hauler = host.spawn.cargoShipId;
  await warehouseShip(pool, playerId, hauler, at(host));
  let ready = host.nowMs;
  for (const [category, name] of [['combat', 'Grapnel'], ['cargo', 'Crucible']] as const) {
    const keel = await buildShip(pool, playerId, bodyId, { category, size: 's', name }, at(host));
    ready = Math.max(ready, +keel.completesAt);
  }
  for (const key of ['junk_collector', 'arc_furnace'])
    ready = Math.max(ready, +(await fabricateGear(pool, playerId, bodyId, key, at(host))).completesAt);
  await host.tick(ready);
  const crucible = await owned(pool, host, 'Crucible');
  if (crucible.status !== 'warehoused') await warehouseShip(pool, playerId, crucible.id, at(host));

  // The visitor calls while the workshop still fits the two freighters.
  const guest = await registerPlayer(pool, {
    email: 'freight-87@atg.local', displayName: 'Outbound', politics: 'civic', password: LOCAL_CAREER_PASSWORD,
    universeSeed: config.UNIVERSE_SEED, luckPepper: config.LUCK_PEPPER,
  }, host.nowMs, 'returning-local');
  const glass = await placeBuilding(pool, guest.playerId, guest.spawn.starterPlanetId, 'telescope', 0, at(host));
  await host.tick(plannedEnd(glass));
  const sky = await visibleBodies(pool, guest.playerId);
  const port = sky.find((b) => b.id === bodyId);
  const origin = sky.find((b) => b.id === guest.spawn.starterPlanetId);
  if (!port || !origin) throw Error('The visitor does not see the port.');
  const pc = Math.hypot(port.x - origin.x, port.y - origin.y);
  say({ visitorPc: pc });
  const cargo = guest.spawn.cargoShipId;
  await transferCargo(pool, guest.playerId, cargo, { resource: 'ore', tons: 3, direction: 'load' }, at(host));
  await setFleePolicy(pool, guest.playerId, cargo, false);
  const crossing = await moveShip(pool, guest.playerId, cargo, { bodyId }, at(host));
  const arrival = +crossing.arrivesAt;

  for (const [id, key] of [[hauler, 'junk_collector'], [crucible.id, 'arc_furnace']] as const) {
    const strip = await uninstallGear(pool, playerId, id, 'metamorphic_hull', at(host));
    await host.tick(+strip.completesAt);
    const fit = await installGear(pool, playerId, id, key, at(host));
    await host.tick(+fit.completesAt);
    const berth = await retrieveShip(pool, playerId, id, at(host));
    await host.tick(+berth.readyAt);
  }
  const grapnel = await owned(pool, host, 'Grapnel');
  for (let i = 0; i < 2; i++) await recruit(pool, host, 'ore');
  for (const [id, units] of [[grapnel.id, 30], [hauler, 20], [crucible.id, 20]] as const) {
    await crewUp(pool, host, id, MIN_CREW.s);
    await refuelShip(pool, playerId, id, { ...at(host), units });
    // The first hauler kept its rations in store.
    if (id !== hauler) await provisionShip(pool, playerId, id, at(host));
  }
  if (host.nowMs > arrival) say({ late: (host.nowMs - arrival) / day });
  await host.tick(Math.max(host.nowMs, arrival));
  await survey(pool, host, guest.playerId, cargo, port, crossing.fuelBurned / pc);
  await host.tick(end);
  await undockShip(pool, playerId, grapnel.id);
  const board = await combatBoard(pool, playerId);
  say({
    contacts: board.contacts.map((c) => [c.name, c.ownerName, c.status, c.protected, c.manifest?.hp]),
    ships: board.ships.map((s) => [s.name, s.status, s.stats.canFire, s.stats.air]),
    adrift: (end - arrival) / day,
  });
  if (board.contacts.find((c) => c.id === cargo)?.status !== 'stranded') throw Error('The visitor still has fuel.');
}

/** The captain looks around the port, then comes back above it on the last
 * of the tank. Every parsec is burned by an ordinary course. */
async function survey(
  pool: pg.Pool, host: IndustryHost, playerId: string, shipId: string,
  port: { id: string; x: number; y: number }, burnPerPc: number,
) {
  const hull = (await fleet(pool, playerId, host.nowMs)).find((s) => s.id === shipId)!;
  const left = Object.values(hull.fuel).reduce((sum, u) => sum + (u ?? 0), 0);
  const reach = (left / 2 / burnPerPc) * 0.97;
  const out = await moveShip(pool, playerId, shipId, { x: port.x + reach, y: port.y }, at(host));
  await host.tick(+out.arrivesAt);
  const back = await moveShip(pool, playerId, shipId, { bodyId: port.id }, at(host));
  await host.tick(+back.arrivesAt);
  say({ left, reach, burned: out.fuelBurned + back.fuelBurned });
}

/* ------------------------------------------------------------------ */
/* Council                                                              */
/* ------------------------------------------------------------------ */

/** A large industrial colony without any governor. Its owner opens pods, ten
 * a day at most, until three engineers can sit and two of them are rare with
 * different construction figures: a player compares those two cards. */
async function seedCouncil(pool: pg.Pool, posts: boolean) {
  const end = Date.now();
  const host = await beginLocalCareer(pool, pilot, end, COUNCIL_DAYS, 'returning-local');
  const { story, flagship } = await settleRysh(
    new Settlement(pool, host, 'gate', end, 'Draxath'), undefined, true);
  await harvestRysh(story);
  await campaign(story, { ore: 150 });
  const colony = story.host;
  let opened = 0;
  const officers = async () =>
    (await listNpcs(pool, host.playerId)).filter(
      (n) => !n.boundHostId && n.role === 'engineer' && isGovernorGrade(n.rarity as Rarity),
    );
  const engineers = async () => (await officers()).length;
  /** The draw of a pod is not chosen: keep opening until the two cards are there. */
  const cast = async () => {
    const free = await officers();
    // The new colony grows food. It does not yet make cells for the Forged.
    if (posts) return free.filter((n) => n.people !== 'forged').length >= 2;
    const figures = free.filter((n) => n.rarity === 'rare').flatMap((n) =>
      specialityEffects({ ...n, role: n.role as NpcRole, rarity: n.rarity as Rarity })
        .map((effect) => effect.value.toFixed(4)));
    return free.length >= 3 && new Set(figures).size >= 2;
  };
  // Nobody holds aluminium yet. A captain who spends it as it leaves the
  // mine pays every pod near the floor price.
  await story.build(['mine', 1, 'extract:aluminium']);
  for (let level = 2; level <= 3; level++) {
    await campaign(story, { ore: 150, steel_l: 60 });
    await story.upgrade((site) => site.recipe === 'extract:aluminium');
  }
  while (!(await cast())) {
    if (end - host.nowMs < days(40)) throw Error('No council cast in ' + opened + ' pods. Prepare again.');
    await campaign(story, {});
    for (let shift = 0; shift < 12 && !(await cast()); shift++) {
      await story.run(await story.world, { aluminium: 90 }, 0.5);
      await story.pass(days(0.5));
      opened += await openPods(pool, colony);
    }
    say({ opened, engineers: await engineers(), age: Math.round(story.age) });
  }
  await story.close((site) => site.recipe === 'extract:aluminium');
  say({ opened, engineers: await engineers(), age: Math.round(story.age) });
  // Stop the shifts early enough for the demolitions that close the history.
  host.arrived?.(days(30));
  while (end - host.nowMs > days(30)) {
    await campaign(story, { ore: 150 });
    await story.pass(Math.min(days(3), end - host.nowMs));
  }
  if (posts) {
    await story.close((site) => site.key === 'residential' || site.recipe === 'extract:hydrogen');
    await story.pass(end - host.nowMs);
    const world = await story.world;
    const depot = world.buildings.filter((b) => b.key === 'depot' && b.status === 'active')
      .sort((a, b) => a.tileIndex! - b.tileIndex!)[0]!;
    const [keeper, recruit] = (await officers()).filter((n) => n.people !== 'forged');
    await assignBuildingPost(pool, host.playerId, colony.bodyId, depot.id, keeper!.id, end);
    await story.run(await story.world, { ore: (world.stock.ore?.amount ?? 0) + 40 }, 0.5);
    const ready = await story.world;
    const mine = ready.buildings.find((b) => b.recipe === 'extract:ore')!;
    const shift = ready.shift;
    if (!shift || !ready.buildings.find((b) => b.id === depot.id)?.holder?.bonus || mine.holder
      || !(mine.effBatchesPerDay! > 0) || mine.level !== 3) throw Error('Posts are not ready on Rysh.');
    const gain = buildingBonus(mine.key, { role: 'engineer', statRolls: recruit!.statRolls });
    const after = settleShift({ ...shift, posts: shift.posts.map((p) =>
      p.buildingId === mine.id ? { ...p, postBonus: gain } : p) })
      .rates.industries.find((p) => p.buildingId === mine.id)!.effBatchesPerDay;
    if (!(Math.round(after * 100) / 100 > mine.effBatchesPerDay!)) throw Error('No visible gain on Rysh.');
    say({ stage: 'posts', staffed: depot.tileIndex! + 1, vacant: mine.tileIndex! + 1,
      before: mine.effBatchesPerDay, after, opened });
    return;
  }
  // Five plots stay free for the visit, where housing may stand. The large
  // mine closes too: with an industry of level 3, a building order is paid
  // in steps and shows no clock.
  await story.close((site) => site.key === 'residential' || (site.level >= 3 && !!site.recipe));
  await story.pass(end - host.nowMs);
  await undockShip(pool, host.playerId, flagship);
  await story.mark('open seats');
  const world = await story.world;
  const free = world.tiles - world.buildings.length;
  if (free < 5 || (world.stock.ore?.amount ?? 0) < 60) throw Error('No room for the five building orders. ' + free);
}

/** As many pods as the aluminium in store pays for, up to the daily limit. */
async function openPods(pool: pg.Pool, host: IndustryHost) {
  for (let opened = 0; ; opened++) {
    const price = (await podPricing(pool)).prices.aluminium;
    if (((await host.detail()).stock.aluminium?.amount ?? 0) < price) return opened;
    try {
      await recruit(pool, host, 'aluminium');
    } catch (refusal) {
      if (refusal instanceof CommandError && refusal.code === 'not_available') return opened;
      throw refusal;
    }
  }
}
const COUNCIL_DAYS = 900;
