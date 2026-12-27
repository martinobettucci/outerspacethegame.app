/** @verifies docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 26 | docs/FLIGHT.md §8/20/21 | docs/SCHEMA.md §095 | docs/MANUAL_PLAN.md §5 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import {
  CRUSADER, engagementRadius, engineTravel, entryWindow, HULLS, HULL_WEAR_FRACTION_PER_DAY, JUNK_CELL_PC,
  type FlightDestination,
} from '@atg/shared';
import { createTestPool } from './helpers.js';
import { CombatSite } from './combatFixtures.js';
import { config } from '../../src/config.js';
import { gameDaysToRealMs } from '../../src/sim/lazy.js';
import { fleet, moveShip, shipPosition } from '../../src/services/ships.js';
import { combatTransaction } from '../../src/services/combatRules.js';
import { hullRows, recordedSpeed } from '../../src/services/combatHulls.js';
import { depositJunkAt } from '../../src/services/junk.js';
import { reviewFlight } from '../../src/services/fleetTravel.js';
import { sendExpedition } from '../../src/services/expeditions.js';
import { breakInSight } from '../../src/services/pursuitWatch.js';
import { foreignCraft } from '../../src/gen/spawn.js';
import { combatBoard } from '../../src/services/combatIntel.js';
import { organizeFleet } from '../../src/services/formations.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });
const timeScale = config.TIME_SCALE;
const day = gameDaysToRealMs(1, timeScale);
const { burn, wear } = engineTravel('cargo', 'cold');

/** A small freighter flies 24 pc a day, 36 with the primer. Its boost ends
 * after a quarter of a day here, nine parsecs from the start. */
async function setup(boostDays = 0.25) {
  const s = new CombatSite(pool);
  const captain = await s.player(), other = await s.player('Tower');
  const prime = (ship: string, days: number) => pool.query(
    `UPDATE ships SET accessories='["jump_primer"]',conversions=$2 WHERE id=$1`,
    [ship, { jump_primer: { runPct: 0, boostUntilMs: s.now + days * day } }],
  );
  const id = await s.ship(captain, 'Swift', { category: 'cargo', size: 's', crew: 1 });
  await prime(id, boostDays);
  const hull = async (ship = id) => (await s.row('SELECT * FROM ships WHERE id=$1', [ship]))!;
  const at = async (t: number, ship = id) => shipPosition((await hull(ship)) as Parameters<typeof shipPosition>[0], t).x - s.x;
  const fly = (to: FlightDestination, nowMs = s.now, ship = id) => moveShip(pool, captain, ship, to, { nowMs, timeScale });
  const plot = (dx: number, dy = 0) => ({ x: s.x + dx, y: s.y + dy });
  const view = async (t: number, ship = id) => (await fleet(pool, captain, t)).find((v) => v.id === ship)!;
  const star = (dx: number, radius: number) => pool.query(
    `INSERT INTO bodies(body_type,name,x,y,seed,star_class,star_fuel_type,r_nova,star_fuel_initial,star_fuel_stock)
       VALUES ('star','Sol',$1,$2,$3,'s','hot',$4,1000,1000)`, [s.x + dx, s.y, randomUUID(), 2 * radius],
  );
  return { s, captain, other, id, prime, hull, at, fly, plot, view, star };
}

it('arrives at the end of a two-speed trip and shows each position on the way', async () => {
  const { s, id, at, fly, plot, view, hull } = await setup();
  const r = await fly(plot(24));
  // 9 pc at 36 pc a day, then 15 pc at 24 pc a day.
  expect(r.arrivesAt.getTime()).toBe(s.now + Math.ceil(0.875 * day));
  expect(r.fuelBurned).toBeCloseTo(24 * 0.25 * burn, 9);
  expect(await at(s.now + day / 8)).toBeCloseTo(4.5, 2);
  expect(await at(s.now + day / 4)).toBeCloseTo(9, 2);
  expect(await at(s.now + 0.5 * day)).toBeCloseTo(15, 2);
  // The owner's chart receives the same bend, with nothing else about the way.
  const { payment } = (await view(s.now)).mission!;
  expect(payment).toEqual({
    id: (await hull()).flight_leg.id, balance: (await hull()).fuel, draws: [{ grade: 'cold', units: r.fuelBurned }],
    bends: [{ atMs: expect.closeTo(s.now + day / 4, 1), share: expect.closeTo(9 / 24, 3) }],
  });
  // The charge expires and clears its state. The recorded leg does not move.
  await pool.query("UPDATE ships SET conversions='{}' WHERE id=$1", [id]);
  expect((await view(s.now + 0.5 * day)).x - s.x).toBeCloseTo(15, 2);
  await s.edge('ship_arrival', { shipId: id });
  expect(await hull()).toMatchObject({ status: 'idle', x: s.x + 24, flight_leg: null });
});

it('records a plain leg when the boost covers the trip or has already ended', async () => {
  const { s, fly, plot, hull, prime, id } = await setup(2);
  expect((await fly(plot(24))).arrivesAt.getTime()).toBe(s.now + Math.ceil((day * 24) / 36));
  expect(await hull()).toMatchObject({ flight_leg: { draws: expect.any(Array) } });
  expect((await hull()).flight_leg).not.toHaveProperty('bends');
  await prime(id, 0);
  const at = s.now + day / 10;
  const slow = await fly(plot(24, 5), at);
  const from = plot(3.6);
  expect(slow.turn!.x).toBeCloseTo(from.x, 2);
  expect(slow.arrivesAt.getTime() - at).toBeCloseTo((slow.distancePc / 24) * day, -1);
  expect((await hull()).flight_leg).not.toHaveProperty('bends');
});

it('turns from the real position before and after the boost, and returns the fuel of the way not flown', async () => {
  const { s, fly, plot, hull } = await setup();
  await fly(plot(24));
  // Still boosted: 4.5 pc flown in an eighth of a day. The new course keeps the same end of boost.
  const early = s.now + day / 8;
  const second = await fly(plot(4.5, 24), early);
  expect(second.turn!.x).toBeCloseTo(s.x + 4.5, 2);
  expect(second.turn!.unburned.cold).toBeCloseTo(19.5 * 0.25 * burn, 2);
  expect((await hull()).flight_leg.bends[0].atMs).toBeCloseTo(s.now + day / 4, 1);
  expect((second.arrivesAt.getTime() - early) / day).toBeCloseTo(0.125 + 19.5 / 24, 3);
  // Past the boost: 4.5 pc more at full speed, then 6 pc in a quarter of a day.
  const late = s.now + day / 2;
  const third = await fly(plot(24, 10.5), late);
  expect(third.turn!.y).toBeCloseTo(s.y + 10.5, 2);
  expect(third.turn!.unburned.cold).toBeCloseTo(13.5 * 0.25 * burn, 2);
  expect((await hull()).flight_leg).not.toHaveProperty('bends');
  expect((third.arrivesAt.getTime() - late) / day).toBeCloseTo(19.5 / 24, 3);
});

it('meets a patrol and debris at the instant the hull is really there', async () => {
  const { s, other, id, fly, plot, at } = await setup();
  const reach = engagementRadius({});
  const patrol = await s.ship(other, 'Sentinel', { dx: 15 + reach });
  await pool.query("UPDATE ships SET combat_posture='unknown' WHERE id=$1", [patrol]);
  await combatTransaction(pool, (c) => depositJunkAt(c, s.x + 12, s.y, 3, s.now, null));
  await fly(plot(24));
  const contact = await s.edge('combat_contact', { watcher: patrol, target: id }, false);
  expect((Number(contact.payload.crossing) - s.now) / day).toBeCloseTo(0.5, 6);
  expect(await at(Number(contact.payload.crossing))).toBeCloseTo(15, 6);
  const debris = await s.edge('combat_crossing', { ship: id }, false);
  const [field] = (await pool.query('SELECT x FROM junk_fields WHERE id=$1', [debris.payload.field])).rows;
  expect(await at(debris.dueAt.getTime())).toBeCloseTo(field.x - JUNK_CELL_PC / 2 - s.x, 2);
  // Debris dropped during the flight reads the same clock.
  await combatTransaction(pool, (c) => depositJunkAt(c, s.x + 20, s.y, 3, s.now + day / 8, null));
  const events = await pool.query(
    `SELECT due_at,payload FROM events WHERE kind='combat_crossing' AND payload->>'ship'=$1 AND payload->>'field'<>$2`,
    [id, debris.payload.field],
  );
  expect(events.rows).toHaveLength(1);
  expect(await at(events.rows[0].due_at.getTime())).toBeGreaterThan(19);
  expect(await at(events.rows[0].due_at.getTime())).toBeLessThan(20.5);
});

it('loses a pursued hull at the instant it really leaves the scanner, fixed or moving', async () => {
  const { s, captain, id, fly, plot, prime } = await setup();
  const { arrivesAt } = await fly(plot(24));
  const row = async (ship: string) => (await hullRows(pool, 's.id=$1', [ship]))[0]!;
  const target = await row(id);
  // A fixed scanner of 15 pc: 9 pc at full speed, then 6 pc at ordinary speed.
  const fixed = breakInSight(target, [{ x: s.x, y: s.y, radius: 15, level: 0 }], s.now, arrivesAt.getTime());
  expect(Math.abs(fixed! - (s.now + day / 2))).toBeLessThanOrEqual(2);
  // A moving scanner keeps its own boost for longer. Both slow down at different
  // times. It pulls ahead by 12 pc a day once the target slows down.
  const hunter = await s.ship(captain, 'Hunter', { category: 'cargo', size: 's', crew: 1 });
  await prime(hunter, 0.5);
  await fly(plot(36), s.now, hunter);
  const lost = breakInSight(
    target, [{ x: s.x, y: s.y, radius: 1.5, level: 0, motion: await row(hunter) }], s.now, arrivesAt.getTime(),
  );
  expect(Math.abs(lost! - (s.now + 0.375 * day))).toBeLessThanOrEqual(2);
});

it('reports the real position of a foreign hull under way to the placement of new pockets', async () => {
  const { s, other, id } = await setup();
  // Half of the way took an hour at full speed. The rest takes nine. A straight reading would say a tenth.
  await pool.query(
    `UPDATE ships SET status='transit',origin_x=x,origin_y=y,dest_x=x+1000,dest_y=y,
       departed_at=now()-interval '1 hour',arrives_at=now()+interval '9 hours',flight_leg=$2 WHERE id=$1`,
    [id, { id: randomUUID(), draws: [], bends: [{ atMs: Date.now(), share: 0.5 }] }],
  );
  const client = await pool.connect();
  try {
    const craft = await foreignCraft(client, other);
    expect(craft.some((c) => c.y === s.y && Math.abs(c.x - s.x - 500) < 5)).toBe(true);
  } finally {
    client.release();
  }
});

it('gives combat the speed of the moment', async () => {
  const { s, captain, id, fly, plot } = await setup();
  const escort = await s.ship(captain, 'Guard', { category: 'cargo', size: 's', crew: 1 });
  await fly(plot(24));
  await pool.query("UPDATE ships SET follow_ship_id=$2,status='hovering' WHERE id=$1", [escort, id]);
  for (const ship of [id, escort]) {
    const [row] = await hullRows(pool, 's.id=$1', [ship]);
    expect(recordedSpeed(row!, s.now + day / 8)).toBeCloseTo(36, 1);
    expect(recordedSpeed(row!, s.now + day / 2)).toBeCloseTo(24, 1);
  }
});

it('charges a stellar field for the time really spent in it, on each part of the course', async () => {
  const { s, id, fly, plot, star, hull } = await setup();
  // The field spans 3 pc to 15 pc: 6 pc at full speed, then 6 pc at ordinary speed.
  await star(9, 6);
  const hp = HULLS.cargo_s.armorHp;
  const perDay = hp * HULL_WEAR_FRACTION_PER_DAY * wear;
  await fly(plot(24));
  await s.edge('ship_arrival', { shipId: id });
  expect((await hull()).hull_hp).toBeCloseTo(hp - perDay * (6 / 36 + 6 / 24), 3);

  const turned = await setup();
  await turned.star(9, 6);
  await turned.fly(turned.plot(24));
  // Twelve parsecs flown: 6 pc of the field at full speed, 3 pc at ordinary speed.
  await turned.fly(turned.plot(12, 30), turned.s.now + (0.25 + 3 / 24) * day);
  expect((await turned.hull()).hull_hp).toBeCloseTo(hp - perDay * (6 / 36 + 3 / 24), 3);
});

it('charges an escort that joined on the way for its own part of a two-speed course', async () => {
  const { s, captain, star, prime, fly, plot, hull } = await setup();
  const host = await s.ship(captain, 'Ark', { size: 'l', fuel: 80 });
  await pool.query('UPDATE ships SET crusader_infra=$2 WHERE id=$1', [host, CRUSADER.infra]);
  await prime(host, 0.25);
  await star(9, 6);
  const speed = HULLS.combat_l.speedPcPerDay;
  await fly(plot(24), s.now, host);
  const joined = s.now + day / 8;
  const escort = await s.ship(captain, 'Outside', { category: 'cargo', size: 's', crew: 1 });
  await pool.query("UPDATE ships SET follow_ship_id=$2,status='hovering',created_at=$3 WHERE id=$1", [escort, host, new Date(joined)]);
  await s.edge('ship_arrival', { shipId: host });
  const hp = HULLS.cargo_s.armorHp;
  const from = (speed * 1.5) / 8, bend = (speed * 1.5) / 4;
  const fast = Math.max(0, Math.min(15, bend) - Math.max(3, from)), slow = 15 - Math.max(3, bend);
  const days = fast / (speed * 1.5) + slow / speed;
  expect((await hull(escort)).hull_hp).toBeCloseTo(hp - hp * HULL_WEAR_FRACTION_PER_DAY * wear * days, 3);
});

it('keeps a fleet together at the slowest hull of each moment', async () => {
  const { s, captain, id, prime, hull, at } = await setup();
  const mate = await s.ship(captain, 'Second', { category: 'cargo', size: 's', crew: 1 });
  await prime(mate, 0.5);
  const slow = await s.ship(captain, 'Third', { category: 'cargo', size: 's', crew: 1 });
  const goal = { kind: 'point' as const, x: s.x + 24, y: s.y };
  const members = [id, mate];
  const pair = await organizeFleet(pool, captain, { name: 'Carina', members });
  const draft = { wing: { group: { id: pair.id, revision: pair.revision } }, goal };
  const review = await reviewFlight(pool, captain, draft, s.now);
  expect(review.speed).toBeCloseTo(36, 9);
  expect(review.paces).toHaveLength(2);
  expect(review.arrivals).toBe(s.now + Math.ceil(0.875 * day));
  // One minute of reading on the accelerated clock may cost distance, never the approval.
  const later = s.now + Math.min(60_000, Math.floor(day / 16));
  const sent = await sendExpedition(pool, captain, draft, review.signature, later);
  expect(sent.arrivesAt).toBeGreaterThan(review.arrivals);
  const hulls = await Promise.all(members.map((m) => hull(m)));
  expect(hulls[0]!.arrives_at).toEqual(hulls[1]!.arrives_at);
  expect(hulls[0]!.flight_leg.bends).toEqual(hulls[1]!.flight_leg.bends);
  for (const t of [day / 8, day / 4, day / 2]) expect(await at(s.now + t, mate)).toBeCloseTo(await at(s.now + t, id), 9);

  // A hull without a primer sets one ordinary speed for everyone.
  const third = await setup();
  const plain = await third.s.ship(third.captain, 'Plain', { category: 'cargo', size: 's', crew: 1 });
  const mixed = await organizeFleet(pool, third.captain, { name: 'Lyra', members: [third.id, plain] });
  const ordinary = await reviewFlight(pool, third.captain,
    { wing: { group: { id: mixed.id, revision: mixed.revision } }, goal: { ...goal, x: third.s.x + 24, y: third.s.y } }, third.s.now);
  expect(ordinary).not.toHaveProperty('paces');
  expect(ordinary.arrivals).toBe(third.s.now + Math.ceil(day));
  expect((await hull(slow)).status).toBe('idle');
});

it('gives a primed warship on station a real turn, without a flight', async () => {
  const s = new CombatSite(pool);
  const me = await s.player(), them = await s.player('Tower');
  const defender = await s.ship(me, 'Runner'), raider = await s.ship(them, 'Quartz', { dx: 0.5 });
  await s.order(them, { action: 'attack', shipIds: [raider], targetId: defender });
  const fight = (await combatBoard(pool, me, s.now)).battles![0]!;
  const help = await s.ship(me, 'Help');
  await pool.query(
    `UPDATE ships SET accessories='["jump_primer"]',conversions=$2 WHERE id=$1`,
    [help, { jump_primer: { runPct: 0, boostUntilMs: s.now + 2 * day } }],
  );
  const draft = { wing: { solo: help }, goal: { kind: 'relief' as const, battleId: fight.id } };
  const plan = await reviewFlight(pool, me, draft, s.now);
  expect(plan).toMatchObject({ instant: true, distance: 0, delayMs: 0 });
  expect(plan).not.toHaveProperty('paces');
  expect(entryWindow(plan, s.now)).toEqual({ round: plan.firstRound, at: plan.firstShot });
  expect((await sendExpedition(pool, me, draft, plan.signature, s.now)).result).toBe('joined');
});

it('refuses an approved departure once the boost it counted on has ended', async () => {
  const { s, captain, id, plot } = await setup(0.001);
  const draft = { wing: { solo: id }, goal: { kind: 'point' as const, ...plot(24) } };
  const review = await reviewFlight(pool, captain, draft, s.now);
  await expect(sendExpedition(pool, captain, draft, review.signature, s.now + Math.ceil(0.001 * day)))
    .rejects.toMatchObject({ code: 'not_available' });
});

it('keeps the promise of a ship that already flew a whole leg at boosted speed', async () => {
  const { s, id, fly, plot, at, hull } = await setup();
  // The previous release recorded one speed for the leg, whatever the end of the boost.
  const promised = new Date(s.now + Math.ceil((day * 24) / 36));
  await pool.query(
    `UPDATE ships SET status='transit',origin_x=x,origin_y=y,dest_x=x+24,dest_y=y,departed_at=$2,arrives_at=$3,
       fuel='{"cold":44}',flight_leg=$4 WHERE id=$1`,
    [id, new Date(s.now), promised, { id: randomUUID(), draws: [{ grade: 'cold', units: 6 }] }],
  );
  expect(await at(s.now + day / 2)).toBeCloseTo(18, 2);
  const turned = await fly(plot(18, 12), s.now + day / 2);
  expect(turned.turn!.unburned.cold).toBeCloseTo(1.5, 3);
  expect((turned.arrivesAt.getTime() - s.now) / day).toBeCloseTo(1, 3);
  expect((await hull()).flight_leg).not.toHaveProperty('bends');
});
