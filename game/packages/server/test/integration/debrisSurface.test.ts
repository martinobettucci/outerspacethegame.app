/** @spec docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §10.4 | docs/DAT.md §14.193 */
/** @verifies docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §10.4 | docs/FLIGHT.md §21 | docs/DAT.md §14.193 */
/** One landing or one take-off through a debris field costs one hit, whatever
 * the path, and never a second one after a retry or a late worker. */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { LANDING_WEAR_FRACTION,
  COLONIZER_ITEM_KEY, HULLS, JUNK_DECAY_KEEP_PER_DAY, JUNK_HIT_MAX_HP, junkHitHp,
} from '@atg/shared';
import { config } from '../../src/config.js';
import { colonizeShip } from '../../src/services/colonization.js';
import { abandonGround } from '../../src/services/combatGround.js';
import { combatReports } from '../../src/services/combatReports.js';
import { combatTransaction } from '../../src/services/combatRules.js';
import { depositJunkAt } from '../../src/services/junk.js';
import { fleet, landShip, moveShip, undockShip } from '../../src/services/ships.js';
import { traverseStargate } from '../../src/services/stargates.js';
import type { GameEvent } from '../../src/sim/events.js';
import { gameDaysToRealMs } from '../../src/sim/lazy.js';
import { CombatSite } from './combatFixtures.js';
import { district } from './groundFixtures.js';
import { createTestPool, staffTestHull } from './helpers.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });

const day = gameDaysToRealMs(1, config.TIME_SCALE);
/** Above the ceiling, so that a hit costs the same all along a test. */
const DENSE = 200;
const HIT = JUNK_HIT_MAX_HP;
const small = HULLS.cargo_s.armorHp;

const cover = (s: CombatSite, tonnes = DENSE, dx = 0, at = s.now) =>
  combatTransaction(pool, (c) => depositJunkAt(c, s.x + dx, s.y, tonnes, at));
const row = async (id: string) => (await pool.query('SELECT * FROM ships WHERE id=$1', [id])).rows[0];
const hp = async (id: string) => Number((await row(id)).hull_hp);
/** The moves for which the mailbox of a captain holds a debris letter, oldest first. */
const letters = async (player: string) => (await combatReports(pool, player))
  .filter((r) => r.kind === 'hazard').reverse()
  .map((r) => `${r.title.replace('Debris ', '')} ${r.detail}`);
const occurs = (kind: GameEvent['kind'], dueAt: number, payload: Record<string, unknown>): GameEvent =>
  ({ id: '0', kind, dueAt: new Date(dueAt), payload });

async function port(dx = 0) {
  const s = new CombatSite(pool), owner = await s.player('Dock');
  const world = await s.planet(owner, { dx });
  await s.building(world, 'spaceport');
  await s.stock(world, 'fuel_cells', 100);
  const hull = (name: string, at: 'dock' | 'hover', who = owner) =>
    s.ship(who, name, { category: 'cargo', size: 's', crew: 1, hp: small, dx, [at]: world });
  return { s, owner, world, hull };
}

describe('a hull that lands or takes off under a debris field', () => {
  it('pays each order once, and nothing on the ground', async () => {
    const { s, owner, hull } = await port();
    const id = await hull('Gull', 'hover');
    // Every landing also rubs one per cent off the hull (GB §22).
    const down = small * (1 - LANDING_WEAR_FRACTION) - HIT;
    await cover(s);
    const land = () => landShip(pool, owner, id, { nowMs: s.now, timeScale: config.TIME_SCALE });
    await land();
    expect(await hp(id)).toBeCloseTo(down, 6);
    await expect(land()).rejects.toMatchObject({ code: 'not_available' });
    expect(await letters(owner)).toEqual(['landing · Gull 3.0 HP lost.']);
    expect(await row(id)).toMatchObject({ status: 'docked', hull_kinetic_hp_per_day: 0, hull_wear_hp_per_day: 0 });
    expect((await fleet(pool, owner, s.now + 30 * day)).find((v) => v.id === id)!.hull)
      .toMatchObject({ hp: down, wearPerDay: 0 });

    // Two orders at once: one ship leaves, one hit.
    const both = await Promise.allSettled([undockShip(pool, owner, id), undockShip(pool, owner, id)]);
    expect(both.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(await hp(id)).toBeCloseTo(down - HIT, 2);
    expect(await letters(owner)).toEqual(['landing · Gull 3.0 HP lost.', 'take-off · Gull 3.0 HP lost.']);
    expect(Number((await row(id)).hull_kinetic_hp_per_day)).toBeGreaterThan(0);
  });

  it('pays the take-off of a trip from the ground, and no crossing for the field that it leaves', async () => {
    const { s, owner, hull } = await port();
    const [ground, orbit] = [await hull('Ground', 'dock'), await hull('Orbit', 'hover')];
    await cover(s);
    for (const id of [ground, orbit]) {
      await moveShip(pool, owner, id, { x: s.x + 12, y: s.y }, { nowMs: s.now, timeScale: config.TIME_SCALE });
      expect(await s.count("SELECT 1 FROM events WHERE kind='combat_crossing' AND payload->>'ship'=$1", [id])).toBe(0);
    }
    expect(await hp(ground)).toBeCloseTo(small - HIT, 6);
    expect(await hp(orbit)).toBeCloseTo(small, 6);
    expect(await letters(owner)).toEqual(['take-off · Ground 3.0 HP lost.']);
  });

  it('pays an eviction at its own date, whenever the worker comes and however often', async () => {
    const { s, world, hull } = await port();
    const guest = await s.player('Guest');
    const id = await hull('Tern', 'dock', guest);
    await pool.query('UPDATE ships SET docked_at=$2 WHERE id=$1', [id, new Date(s.now)]);
    await cover(s, 20);
    const due = s.now + day;
    const event = occurs('dock_eviction', due, { shipId: id, bodyId: world, landedAtMs: s.now });
    await s.apply(event);
    const after = await row(id);
    expect(after).toMatchObject({ status: 'hovering', hull_as_of: new Date(due) });
    expect(Number(after.hull_hp)).toBeCloseTo(small - junkHitHp(20 * JUNK_DECAY_KEEP_PER_DAY), 6);
    await s.apply(event);
    expect(await row(id)).toEqual(after);
    expect(await letters(guest)).toEqual(['take-off · Tern 1.0 HP lost.']);
  });

  it('pays when a stored hull goes straight to orbit', async () => {
    const s = new CombatSite(pool), host = await s.player('Host'), guest = await s.player('Guest');
    const world = await s.planet(host);
    const id = await s.ship(guest, 'Parked', { category: 'cargo', size: 's', dock: world, status: 'warehoused', crew: 1, hp: small });
    await pool.query('UPDATE ships SET guest_parked=true WHERE id=$1', [id]);
    await cover(s);
    const event = occurs('ship_retrieved', s.now + 1, { shipId: id, bodyId: world, ownerId: guest, toOrbit: true });
    await s.apply(event);
    await s.apply(event);
    expect(await row(id)).toMatchObject({ status: 'hovering' });
    expect(await hp(id)).toBeCloseTo(small - HIT, 6);
    expect(await letters(guest)).toEqual(['take-off · Parked 3.0 HP lost.']);
  });

  it.each(['cancel', 'abandon'] as const)('pays a forced landing, then its end by %s', async (end) => {
    const s = new CombatSite(pool), a = await s.player('Raider'), b = await s.player('Colonist');
    const base = await s.planet(a, { dx: -25 });
    await s.npc(a, base);
    await s.building(base, 'military_district', 2);
    const bodyId = await s.planet(b);
    await s.planet(b, { dx: 25 });
    const full = HULLS.combat_m.armorHp;
    const shipId = await s.ship(a, 'Bird', { hover: bodyId, hp: full });
    await cover(s);
    await s.order(a, { action: 'occupy', shipId, bodyId });
    expect(await row(shipId)).toMatchObject({ status: 'docked', hull_kinetic_hp_per_day: 0 });
    expect(await hp(shipId)).toBeCloseTo(full - HIT, 6);
    const at = s.now + 1;
    const operationId = (await s.row('SELECT id FROM combat_operations WHERE actor_id=$1', [shipId]))!.id;
    const stop = () => end === 'cancel' ? s.order(a, { action: 'cancel', operationId }, at)
      : combatTransaction(pool, (c) => abandonGround(c, bodyId, at, false));
    await stop();
    await stop().catch(() => undefined);
    expect(await row(shipId)).toMatchObject({ status: 'hovering' });
    expect(await hp(shipId)).toBeCloseTo(full - 2 * HIT, 6);
    expect(await letters(a)).toEqual(['landing · Bird 3.0 HP lost.', 'take-off · Bird 3.0 HP lost.']);
  });

  it('pays when a party withdraws and its corridor ship leaves the ground', async () => {
    const d = await district(pool);
    const { id, touch } = await d.first();
    await cover(d.s, DENSE, 0, touch);
    const before = await hp(d.actorId) || HULLS.combat_m.armorHp;
    const withdraw = () => d.order({ action: 'withdraw', operationId: id, version: 0 }, touch);
    await withdraw();
    await withdraw().catch(() => undefined);
    expect(await d.ship(d.actorId)).toMatchObject({ status: 'hovering' });
    expect(await hp(d.actorId)).toBeCloseTo(before - HIT, 4);
    expect(await letters(d.a)).toEqual(['take-off · Bridge 3.0 HP lost.']);
  }, 60_000);

  it('pays on the way into a gate from the ground, never on the way out', async () => {
    const { s, owner, world, hull } = await port();
    const far = await s.planet(owner, { dx: 300 });
    const gate = (await s.row(
      "INSERT INTO stargates(a_body_id,b_body_id,owner_id,status) VALUES($1,$2,$3,'active') RETURNING id", [world, far, owner]))!.id;
    const [ground, orbit] = [await hull('Ground', 'dock'), await hull('Orbit', 'hover')];
    await cover(s);
    await cover(s, DENSE, 300);
    await traverseStargate(pool, owner, ground, gate, { nowMs: s.now });
    await expect(traverseStargate(pool, owner, ground, gate, { nowMs: s.now + 1_000 })).rejects.toThrow();
    await traverseStargate(pool, owner, orbit, gate, { nowMs: s.now + 1_000 });
    expect(await row(ground)).toMatchObject({ status: 'idle' });
    expect(await hp(ground)).toBeCloseTo(small - HIT, 6);
    // The second ship has waited a second in orbit.
    expect(small - await hp(orbit)).toBeLessThan(0.01);
    expect(await letters(owner)).toEqual(['take-off · Ground 3.0 HP lost.']);
  });

  it('pays when settlers touch down, and again when their colony fails', async () => {
    const s = new CombatSite(pool), owner = await s.player('Founder'), home = await s.planet(owner, { dx: -4 });
    const wild = (await s.row(
      `INSERT INTO bodies(body_type,name,x,y,seed,size,climate,quality,tiles,population)
         VALUES('planet','Landfall',$1,$2,$3,'m','temperate','C',8,0) RETURNING id`, [s.x, s.y, randomUUID()]))!.id as string;
    const full = HULLS.civil_m.armorHp;
    const id = await s.ship(owner, 'Ark', { category: 'civil', hover: wild, hp: full });
    await staffTestHull(pool, id);
    await pool.query(
      `UPDATE ships SET item_cargo=$2,settlers=250,settlers_children=0,settlers_actives=250,settlers_seniors=0,
         settlers_origin_body_id=$3,founding_supplies='{"food_2":12,"water":12,"oxygen":8}',
         survival='{"food_2":20,"water":20,"oxygen":10}' WHERE id=$1`, [id, JSON.stringify([COLONIZER_ITEM_KEY]), home]);
    await cover(s);
    await colonizeShip(pool, owner, id, { nowMs: s.now, timeScale: config.TIME_SCALE });
    expect(await row(id)).toMatchObject({ status: 'colonizing', hull_kinetic_hp_per_day: 0 });
    expect(await hp(id)).toBeCloseTo(full - HIT, 6);
    await pool.query('UPDATE ships SET founding_supplies=NULL WHERE id=$1', [id]);
    const event = await s.edge('colony_established', { shipId: id });
    await s.apply(event);
    expect(await row(id)).toMatchObject({ status: 'hovering' });
    expect(await hp(id)).toBeCloseTo(full - 2 * HIT, 6);
    expect(await letters(owner)).toEqual(['landing · Ark 3.0 HP lost.', 'take-off · Ark 3.0 HP lost.']);
  });

  it('spares a commander, whose craft is not a hull that wears', async () => {
    const { s, owner, world } = await port();
    const id = await s.ship(owner, 'Command', { category: 'personal', dock: world });
    await cover(s);
    const before = (await row(id)).hull_hp;
    await undockShip(pool, owner, id);
    expect((await row(id)).hull_hp).toBe(before);
    expect(await letters(owner)).toEqual([]);
  });
});
