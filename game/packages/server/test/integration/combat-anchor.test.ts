/** @verifies docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 */
/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/GAME_BOOK.md §6/§12 | docs/DAT.md §14.90 | docs/SCHEMA.md §116 */
/** @verifies docs/BACKLOG.md#O4 | docs/COMBAT.md §2–§3/§5/§7 | docs/MASTER_PLAN.md §W3/§W6 | docs/FLIGHT.md §2/§12–§13 | docs/DESIGN_GUIDE.md §8.1/§10 */
/** @verifies docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §21 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §10.4 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  COMBAT, CREW_OXYGEN_PER_DAY, GEAR, HULLS, MIN_CREW, PROBE, PEOPLE_NEEDS,
  GAME_DAY_SECONDS, hoverIdleFuelUPerDay, JUNK_DECAY_KEEP_PER_DAY, junkCellOf, junkWearDrive, probeBuildCost, probeHoverUPerDay,
} from '@atg/shared';
import { config } from '../../src/config.js';
import { combatBoard } from '../../src/services/combatIntel.js';
import { roundMs } from '../../src/services/combatOrders.js';
import { combatReports } from '../../src/services/combatReports.js';
import { combatTransaction, gameHoursMs } from '../../src/services/combatRules.js';
import { anchorTransferFuel, cancelAnchorTransfer } from '../../src/services/ships.js';
import { rebaseShipDrain } from '../../src/sim/shipDrain.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool?.end(); });

const timeScale = config.TIME_SCALE;
const cargo = { ore: 1.5, silicon: 0.5 };
const provisions = { food_2: 4, water: 4, oxygen: 0.24 };
const mediumShot = HULLS.combat_m.slots.weapon * COMBAT.batteries.m.air[0];
const silent = { anchored: true, stats: { canFire: false, air: 0, ground: 0 } };
const armed = {
  anchored: false,
  stats: {
    canFire: true,
    air: HULLS.combat_l.slots.weapon * COMBAT.batteries.l.air[0],
    ground: HULLS.combat_l.slots.weapon * COMBAT.batteries.l.ground[0],
  },
};
const cleared = {
  transfer_target_id: null, transfer_fuel_type: null, transfer_units: null, transfer_started_at: null,
};

async function stores(s: CombatSite, id: string) {
  return s.row(
    `SELECT fuel, fuel_as_of, survival, cargo, item_cargo, item_cargo_ids, hull_hp,
            transfer_target_id, transfer_fuel_type, transfer_units, transfer_started_at
       FROM ships WHERE id=$1`, [id],
  );
}

async function pending(s: CombatSite, probe: string) {
  return s.count(
    `SELECT 1 FROM events WHERE kind='fuel_transfer_complete'
       AND processed_at IS NULL AND payload->>'probeId'=$1`, [probe],
  );
}

/** Separate the pump from the two idle charges. The tanker burns hot fuel
 * first, the receiver's engine takes cold fuel, and gas must stay untouched. */
function balances(start: number, end: number) {
  const hours = (end - start) * timeScale / 3_600_000;
  const moved = hours * PROBE.transferUPerHour;
  const probeBurn = hours * probeHoverUPerDay(3) / 24;
  const shipBurn = hours * hoverIdleFuelUPerDay('combat', 'l') / 24;
  const crewDays = MIN_CREW.l * hours / 24;
  return { moved, probeBurn, shipBurn, crewDays };
}

function expectFreight(ship: pg.QueryResultRow | undefined, rig: string, crewDays: number) {
  expect(ship?.cargo).toEqual(cargo);
  expect(ship?.item_cargo).toEqual(['claim_rig']);
  expect(ship?.item_cargo_ids).toEqual([rig]);
  const foodAndWater = crewDays * PEOPLE_NEEDS.human.food;
  expect(ship?.survival).toEqual({
    food_1: 0, food_3: 0,
    food_2: expect.closeTo(provisions.food_2 - foodAndWater, 10),
    water: expect.closeTo(provisions.water - foodAndWater, 10),
    oxygen: expect.closeTo(provisions.oxygen - crewDays * CREW_OXYGEN_PER_DAY, 10),
    cells: 0,
  });
}

async function anchor(s: CombatSite, owner: string, receiver: string, nowMs: number) {
  const probe = await s.ship(owner, 'Tanker', { category: 'probe' });
  await combatTransaction(pool, async (c) => {
    const { rows } = await c.query(
      `UPDATE ships SET probe_level=3, fuel='{"cold":40,"hot":6,"gas":4}',
         fuel_order='["hot","cold","gas"]', survival='{}' WHERE id=$1 RETURNING *`, [probe],
    );
    await rebaseShipDrain(c, rows[0], nowMs, 'tank');
  });
  const plan = await anchorTransferFuel(pool, owner, probe, { toShipId: receiver, units: 20, nowMs, timeScale });
  expect(plan).toMatchObject({ unitsPlanned: 20, fuelType: 'cold' });
  const completion = await s.edge('fuel_transfer_complete', { probeId: probe }, false);
  return { probe, completion };
}

async function encounter(options: { hp?: number; fuel?: number; dual?: boolean } = {}) {
  const s = new CombatSite(pool);
  const owner = await s.player('Relief');
  const enemy = await s.player('Interceptor');
  const gunner = await s.ship(enemy, 'Bird', { dx: -0.125, hp: HULLS.combat_m.armorHp });
  const receiver = await s.ship(owner, 'Crusader', {
    size: 'l', fuel: options.fuel ?? 20, hp: options.hp, dx: 0.25, cargo,
  });
  const rig = randomUUID();
  await combatTransaction(pool, async (c) => {
    const { rows } = await c.query(
      `UPDATE ships SET item_cargo='["claim_rig"]', item_cargo_ids=$2, accessories=$3, survival=$4
         WHERE id=$1 RETURNING *`,
      [receiver, JSON.stringify([rig]), JSON.stringify(options.dual ? ['advanced_refueling_system'] : []), provisions],
    );
    await rebaseShipDrain(c, rows[0], s.now, 'tank');
  });
  const { probe, completion } = await anchor(s, owner, receiver, s.now);
  // Place the first volley half a game hour into the one-hour transfer.
  const contactAt = s.now + gameHoursMs(0.5) - roundMs();
  const attack = (targetId: string) =>
    s.order(enemy, { action: 'attack', shipIds: [gunner], targetId }, contactAt);
  return { s, owner, enemy, gunner, receiver, rig, probe, completion, attack, contactAt };
}

describe('O4 · exposed tanker lines', () => {
  it('refuses fire, boarding and a foreign cancellation without touching the live transfer', async () => {
    const { s, owner, enemy, gunner, receiver, probe, completion } = await encounter();
    const prize = await s.ship(enemy, 'Empty hold', { category: 'cargo', crew: 0 });
    const before = [await stores(s, probe), await stores(s, receiver)];
    const board = await combatBoard(pool, owner, s.now);
    const watch = await combatBoard(pool, enemy, s.now);
    for (const shipId of [probe, receiver]) {
      expect(board.ships.find((ship) => ship.id === shipId)).toMatchObject(silent);
      expect(watch.contacts.find((ship) => ship.id === shipId)).toMatchObject({ protected: false });
      await expect(s.order(owner, { action: 'attack', shipIds: [shipId], targetId: gunner }))
        .rejects.toMatchObject({ code: 'not_available' });
      await expect(s.order(owner, { action: 'board', shipId, targetId: prize }))
        .rejects.toMatchObject({ code: 'not_available' });
      await expect(s.order(enemy, { action: 'board', shipId: gunner, targetId: shipId }))
        .rejects.toMatchObject({ code: 'not_available' });
    }
    await expect(cancelAnchorTransfer(pool, enemy, probe, { nowMs: s.now, timeScale }))
      .rejects.toMatchObject({ code: 'forbidden' });
    await expect(s.order(enemy, { action: 'attack', shipIds: [receiver], targetId: probe }))
      .rejects.toMatchObject({ code: 'not_found' });
    expect(await s.count('SELECT 1 FROM combat_participants WHERE ship_id=ANY($1::uuid[])',
      [[probe, receiver, gunner]])).toBe(0);
    expect(await s.count('SELECT 1 FROM combat_operations WHERE owner_id IN ($1,$2)', [owner, enemy])).toBe(0);
    expect([await stores(s, probe), await stores(s, receiver)]).toEqual(before);
    expect(await s.edge('fuel_transfer_complete', { probeId: probe }, false)).toEqual(completion);
  });

  it('takes a hit while silenced, cancels once at the volley and returns fire in the very next round', async () => {
    const { s, owner, gunner, receiver, rig, probe, completion, attack, contactAt } = await encounter();
    await attack(receiver);
    await expect(s.order(owner, { action: 'retreat', shipId: receiver }, contactAt))
      .rejects.toMatchObject({ code: 'not_available' });
    const first = await s.nextRound(receiver);
    const at = first.dueAt.getTime();
    expect(at).toBeLessThan(completion.dueAt.getTime());
    const board = await combatBoard(pool, owner, at);
    expect(board.ships.find((ship) => ship.id === receiver)).toMatchObject({
      ...silent, hp: HULLS.combat_l.armorHp - mediumShot, retaliate: true, posture: 'respond',
    });
    expect(board.latestSalvo?.hits).toMatchObject([
      { target: 'Crusader', damage: mediumShot, replay: { returnDamage: 0, to: { ownId: receiver } } },
    ]);
    expect((await stores(s, gunner))?.hull_hp).toBe(HULLS.combat_m.armorHp);

    const { moved, probeBurn, shipBurn, crewDays } = balances(s.now, at);
    const result = await cancelAnchorTransfer(pool, owner, probe, { nowMs: at, timeScale });
    expect(result.fuelType).toBe('cold');
    expect(result.moved).toBeCloseTo(moved, 10);
    const donor = await stores(s, probe);
    const recipient = await stores(s, receiver);
    expect(donor).toMatchObject({ ...cleared, fuel_as_of: first.dueAt });
    expect(donor!.fuel).toEqual({ cold: expect.closeTo(40 - moved, 10), hot: expect.closeTo(6 - probeBurn, 10), gas: 4 });
    expect(donor!.cargo).toEqual({});
    expect(donor!.item_cargo).toEqual([]);
    expect(recipient!.fuel).toEqual({ cold: expect.closeTo(20 + moved - shipBurn, 10) });
    expectFreight(recipient, rig, crewDays);
    expect(donor!.fuel.cold + donor!.fuel.hot + donor!.fuel.gas + recipient!.fuel.cold
      + probeBurn + shipBurn).toBeCloseTo(70, 10);
    expect(await pending(s, probe)).toBe(0);
    await expect(cancelAnchorTransfer(pool, owner, probe, { nowMs: at, timeScale }))
      .rejects.toMatchObject({ code: 'not_available' });
    await expect(anchorTransferFuel(pool, owner, probe, { toShipId: receiver, units: 5, nowMs: at, timeScale }))
      .rejects.toMatchObject({ code: 'not_available' });
    expect((await combatBoard(pool, owner, at)).ships.find((ship) => ship.id === receiver)).toMatchObject(armed);

    await s.nextRound(receiver);
    expect(await stores(s, gunner)).toBeUndefined();
    const loss = (await combatReports(pool, owner)).find((r) => r.kind === 'lost');
    expect(loss).toMatchObject({ round: 2, hits: expect.arrayContaining([
      expect.objectContaining({ source: 'Crusader', target: 'Bird', damage: armed.stats.air }),
    ]) });
    const survivor = await stores(s, receiver);
    expect(survivor?.hull_hp).toBe(HULLS.combat_l.armorHp - 2 * mediumShot);
    await s.apply(completion);
    expect(await stores(s, probe)).toEqual(donor);
    expect(await stores(s, receiver)).toEqual(survivor);
  });

  it('credits only the fuel already pumped when the second salvo kills the attached tanker', async () => {
    const { s, owner, gunner, receiver, rig, probe, completion, attack, contactAt } = await encounter();
    await attack(probe);
    await expect(s.order(owner, { action: 'retreat', shipId: probe }, contactAt))
      .rejects.toMatchObject({ code: 'not_available' });
    const first = await s.nextRound(probe);
    const board = await combatBoard(pool, owner, first.dueAt.getTime());
    expect(board.ships.find((ship) => ship.id === probe)).toMatchObject({
      ...silent, hp: PROBE.maxHp - mediumShot, engagement: { round: 1 },
    });
    expect(board.ships.find((ship) => ship.id === receiver)).toMatchObject(silent);
    expect((await stores(s, probe))?.transfer_target_id).toBe(receiver);
    const lethal = await s.nextRound(probe);
    const at = lethal.dueAt.getTime();
    const { moved, shipBurn, crewDays } = balances(s.now, at);
    expect(at).toBeLessThan(completion.dueAt.getTime());
    expect(await stores(s, probe)).toBeUndefined();
    expect(await pending(s, probe)).toBe(0);
    const survivor = await stores(s, receiver);
    expect(survivor!.fuel).toEqual({ cold: expect.closeTo(20 + moved - shipBurn, 10) });
    expectFreight(survivor, rig, crewDays);
    const after = await combatBoard(pool, owner, at);
    expect(after.ships.find((ship) => ship.id === receiver)).toMatchObject(armed);
    expect(after.latestSalvo).toMatchObject({ kind: 'lost', round: 2, hits: [
      { replay: { to: { category: 'probe', ownId: probe }, targetLost: true, returnDamage: 0 } },
    ] });
    await s.apply(lethal);
    expect(await stores(s, receiver)).toEqual(survivor);
    await s.order(owner, { action: 'attack', shipIds: [receiver], targetId: gunner }, at);
    // The destroyed tanker and the stationary receiver share one debris
    // cell. Charge only the time between salvos, with no crossing hit.
    const mass = Object.values(probeBuildCost(3)).reduce((sum, tons) => sum + tons, 0);
    const rate = junkWearDrive(mass * COMBAT.salvageFraction);
    const reply = await s.nextRound(receiver);
    expect(await stores(s, gunner)).toBeUndefined();
    const afterReturnFire = await stores(s, receiver);
    const days = (reply.dueAt.getTime() - at) / (GAME_DAY_SECONDS * 1000 / timeScale);
    expect(days).toBeGreaterThan(0);
    const worn = rate * (1 - JUNK_DECAY_KEEP_PER_DAY ** days) / -Math.log(JUNK_DECAY_KEEP_PER_DAY);
    expect(afterReturnFire?.hull_hp).toBeCloseTo(HULLS.combat_l.armorHp - worn - mediumShot, 8);
    await s.apply(completion);
    expect(await stores(s, receiver)).toEqual(afterReturnFire);
  });

  it('keeps the receiver silent until the last line finishes and shares the remaining tank space', async () => {
    // Both pumps can quote 20 at attachment. The first delivery reduces the second one's room.
    const full = HULLS.combat_l.tankU;
    const { s, owner, gunner, receiver, probe, completion } = await encounter({ dual: true, fuel: full - 20 });
    const second = await anchor(s, owner, receiver, s.now + gameHoursMs(0.25));
    const at = s.now + gameHoursMs(0.5);
    const { moved } = balances(s.now, at);
    await cancelAnchorTransfer(pool, owner, probe, { nowMs: at, timeScale });
    await s.apply(completion);
    const { ships } = await combatBoard(pool, owner, completion.dueAt.getTime());
    expect(ships.find((ship) => ship.id === probe)?.anchored).toBe(false);
    expect(ships.find((ship) => ship.id === second.probe)).toMatchObject(silent);
    expect(ships.find((ship) => ship.id === receiver)).toMatchObject(silent);
    await expect(s.order(owner, { action: 'attack', shipIds: [receiver], targetId: gunner },
      completion.dueAt.getTime())).rejects.toMatchObject({ code: 'not_available' });
    await s.apply(second.completion);
    const end = second.completion.dueAt.getTime();
    const { shipBurn } = balances(s.now, end);
    const final = await combatBoard(pool, owner, end);
    expect(final.ships.find((ship) => ship.id === receiver)).toMatchObject(armed);
    expect((await stores(s, receiver))?.fuel.cold).toBeCloseTo(full, 10);
    expect((await stores(s, probe))?.fuel.cold).toBeCloseTo(40 - moved, 10);
    const room = 20 - moved + shipBurn;
    expect((await stores(s, second.probe))?.fuel.cold).toBeCloseTo(40 - room, 10);
    expect(await pending(s, second.probe)).toBe(0);
  });

  it('debits each surviving tanker up to the loss of a receiver with two active lines', async () => {
    const { s, owner, receiver, probe, completion, attack } = await encounter({ hp: mediumShot, dual: true });
    const later = s.now + gameHoursMs(0.25);
    const second = await anchor(s, owner, receiver, later);
    await attack(receiver);
    const lethal = await s.nextRound(receiver);
    expect(await stores(s, receiver)).toBeUndefined();
    for (const [id, started, stale] of [[probe, s.now, completion], [second.probe, later, second.completion]] as const) {
      const { moved, probeBurn } = balances(started, lethal.dueAt.getTime());
      const donor = await stores(s, id);
      expect(donor).toMatchObject({ ...cleared, fuel_as_of: lethal.dueAt });
      expect(donor!.fuel).toEqual({ cold: expect.closeTo(40 - moved, 10), hot: expect.closeTo(6 - probeBurn, 10), gas: 4 });
      expect(await pending(s, id)).toBe(0);
      await s.apply(stale);
      expect(await stores(s, id)).toEqual(donor);
    }
    // Fuel is lost. The tiny silicon share disperses at once, outside debris.
    const mass = Object.values(HULLS.combat_l.buildCost).concat(Object.values(GEAR.claim_rig!.fabricationCost),
      Object.values(cargo)).reduce((sum, tons) => sum + tons, 0);
    const debris = await s.row('SELECT amount_t,floating FROM junk_fields WHERE cell_x=$1 AND cell_y=$2',
      [junkCellOf(s.x + 0.25), junkCellOf(s.y)]);
    const separated = (cargo.ore + cargo.silicon) * COMBAT.cargoSurvival;
    expect(debris?.amount_t).toBeCloseTo((mass - separated) * COMBAT.salvageFraction, 10);
    expect(debris?.floating).toEqual({ ore: cargo.ore * COMBAT.cargoSurvival });
  });

  it.each([1, 2, 3] as const)('refuses boarding both ways and destroys a free L%i probe once', async (level) => {
    const s = new CombatSite(pool);
    const owner = await s.player(), enemy = await s.player();
    const probe = await s.ship(owner, 'Scout', { category: 'probe' });
    await pool.query('UPDATE ships SET probe_level=$2 WHERE id=$1', [probe, level]);
    const gunner = await s.ship(enemy, 'Patrol', { size: 'l', dx: 0.25 });
    const prize = await s.ship(enemy, 'Prize', { category: 'cargo', crew: 0 });
    await expect(s.order(owner, { action: 'board', shipId: probe, targetId: prize }))
      .rejects.toMatchObject({ code: 'not_available' });
    await expect(s.order(enemy, { action: 'board', shipId: gunner, targetId: probe }))
      .rejects.toMatchObject({ code: 'not_available' });
    const order = { action: 'attack' as const, shipIds: [gunner], targetId: probe };
    await s.order(enemy, order);
    const hit = await s.nextRound(probe);
    await s.apply(hit);
    expect(await stores(s, probe)).toBeUndefined();
    await expect(s.order(enemy, order, hit.dueAt.getTime())).rejects.toMatchObject({ code: 'not_found' });
    expect((await combatReports(pool, owner)).filter((r) => r.kind === 'lost')).toHaveLength(1);
    const mass = Object.values(probeBuildCost(level)).reduce((sum, tons) => sum + tons, 0);
    const debris = await s.row('SELECT amount_t FROM junk_fields WHERE cell_x=$1 AND cell_y=$2',
      [junkCellOf(s.x), junkCellOf(s.y)]);
    expect(debris?.amount_t).toBeCloseTo(mass * COMBAT.salvageFraction, 10);
  });
});
