/** @spec docs/BACKLOG.md#O4-25 | docs/COMBAT.md §30 | docs/DAT.md §14.151 */
/** @verifies docs/BACKLOG.md#O4-25 | docs/DESIGN_GUIDE.md §10.1.1 | docs/COMBAT.md §30 | docs/DAT.md §14.151 */
/**
 * The garrison pays its shots from the store of the world, in the transaction
 * that resolves them, at a clock of 1 and of 3600.
 */
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { CombatReport } from '@atg/shared';
import { config } from '../../src/config.js';
import { combatBoard, garrisonWorld } from '../../src/services/combatIntel.js';
import { combatReports } from '../../src/services/combatReports.js';
import { planetDetail } from '../../src/services/planets.js';
import { createTestPool } from './helpers.js';
import { CombatSite } from './combatFixtures.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });
const deployed = config.TIME_SCALE;
const setScale = (timeScale: number) => { (config as { TIME_SCALE: number }).TIME_SCALE = timeScale; };
afterAll(() => setScale(deployed));

/** A world and a raider above it. Every store of ammunition starts empty. */
async function siege(owner: 'host' | 'guest' = 'host') {
  const s = new CombatSite(pool);
  const host = await s.player('Host'), raider = await s.player('Raider');
  const guest = owner === 'guest' ? await s.player('Guest') : host;
  const world = await s.planet(host);
  const base = await s.planet(raider, { dx: 40 });
  if (guest !== host) {
    await pool.query('INSERT INTO planet_facilities(body_id,garrison) VALUES($1,true)', [world]);
    await pool.query('INSERT INTO planet_permits(body_id,guest_id,ally) VALUES($1,$2,true)', [world, guest]);
  }
  await s.npc(raider, base);
  await s.building(base, 'military_district', 2);
  const ship = await s.ship(raider, 'Bird', { hover: world, size: 'l', hp: 600 });
  const gun = async (key: 'turret_light' | 'turret_heavy' | 'tank_ground', of = guest, hp = 100_000) => {
    const id = await s.unit(of, world, key, 1, true, false);
    await pool.query('UPDATE ground_units SET hp=$2 WHERE id=$1', [id, hp]);
    return id;
  };
  const raid = () => s.order(raider, { action: 'raid', bodyId: world, shipIds: [ship] });
  const store = async (resource: string) => Number((await s.row(
    'SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource=$2', [world, resource]))?.amount_t ?? 0);
  const hp = async () => Number((await s.row('SELECT hull_hp FROM ships WHERE id=$1', [ship]))?.hull_hp);
  const shots = async (player: string) => (await combatReports(pool, player))
    .flatMap((r: CombatReport) => r.hits.filter((h) => h.ammo));
  /** The next round of this siege, not yet applied. */
  const round = async () => s.edge('combat_round', {
    id: (await s.row('SELECT engagement_id FROM combat_participants WHERE ship_id=$1', [ship]))!.engagement_id,
  }, false);
  return { s, host, raider, guest, world, ship, gun, raid, round, store, hp, shots };
}

describe.each([1, 3600])('the ammunition of the garrison at a clock of %i', (scale) => {
  beforeAll(() => setScale(scale));

  it('gives the last shot of ore to one of two batteries and then holds both', async () => {
    const t = await siege();
    await t.gun('turret_light');
    await t.gun('turret_light');
    await t.s.stock(t.world, 'ore', 0.4);
    await t.raid();
    await t.s.nextRound(t.ship);
    expect(await t.store('ore')).toBeCloseTo(0, 9);
    expect(await t.hp()).toBeCloseTo(600 - 20);
    await t.s.nextRound(t.ship);
    expect(await t.hp()).toBeCloseTo(600 - 20);
    expect(await t.store('ore')).toBeCloseTo(0, 9);
    expect(await t.shots(t.host)).toMatchObject([{ ammo: { world: t.world, power: 0.5, spent: { ore: 0.4 } } }]);
    expect((await t.shots(t.raider))).toEqual([]);
    // The turns after the last shot say that the batteries have no ore.
    const rounds = (await combatReports(pool, t.host)).filter((r) => r.kind === 'round');
    expect(rounds.some((r) => /No ore left for: light turret L1/.test(r.detail))).toBe(true);
    expect(JSON.stringify(await combatReports(pool, t.raider))).not.toMatch(/ore/i);
  });

  it('passes the turn of a dry battery to the next one, in the forecast as in the round', async () => {
    const t = await siege();
    const heavy = await t.gun('turret_heavy'), light = await t.gun('turret_light');
    await t.s.stock(t.world, 'ore', 0.5);
    await t.raid();
    const board = await combatBoard(pool, t.host, t.s.now);
    const ground = board.battles[0]!.ground;
    expect(ground.filter((g) => g.ready).map((g) => g.id)).toEqual([light]);
    expect(ground.find((g) => g.id === heavy)!.ammo).toMatchObject({ power: 0, missing: { resource: 'ore', tons: 1.1 } });
    await t.s.nextRound(t.ship);
    expect(await t.store('ore')).toBeCloseTo(0.1, 9);
    expect(await t.hp()).toBeCloseTo(600 - 20);
  });

  it('fires harder with the best material in stock and never takes both', async () => {
    const t = await siege();
    await t.gun('turret_light');
    await t.s.stock(t.world, 'ore', 1);
    await t.s.stock(t.world, 'carbon', 1);
    await t.s.stock(t.world, 'steel_l', 0.1);
    await t.raid();
    await t.s.nextRound(t.ship);
    expect(await t.hp()).toBeCloseTo(600 - 40);
    expect(await t.store('steel_l')).toBeCloseTo(0, 9);
    expect(await t.store('carbon')).toBeCloseTo(1, 9);
    await t.s.nextRound(t.ship);
    expect(await t.hp()).toBeCloseTo(600 - 40 - 30);
    expect(await t.store('carbon')).toBeCloseTo(0.9, 9);
    expect(await t.store('ore')).toBeCloseTo(0.2, 9);
  });

  it('reads the store with its flow at the time of the round', async () => {
    const t = await siege();
    await t.gun('turret_light');
    await t.raid();
    const event = await t.round();
    // Nothing when the order leaves, one shot by the round.
    const since = event.dueAt.getTime() - 60_000 / scale;
    await pool.query(`INSERT INTO planet_stock(body_id,resource,amount_t,rate_t_per_day,as_of)
      VALUES($1,'ore',0,$2,$3) ON CONFLICT(body_id,resource) DO UPDATE SET amount_t=0,rate_t_per_day=$2,as_of=$3`,
    [t.world, 0.4 * 1440, new Date(since)]);
    await t.s.apply(event);
    expect(await t.hp()).toBeCloseTo(600 - 20);
  });

  it('charges a late round on the store that a later write left, never back in time', async () => {
    const t = await siege();
    await t.gun('turret_light');
    await t.s.stock(t.world, 'ore', 5);
    await t.raid();
    const event = await t.round();
    const later = new Date(event.dueAt.getTime() + 3_600_000);
    await pool.query("UPDATE planet_stock SET as_of=$2 WHERE body_id=$1 AND resource='ore'", [t.world, later]);
    await t.s.apply(event);
    expect(await t.store('ore')).toBeCloseTo(4.6, 9);
    expect((await t.s.row("SELECT as_of FROM planet_stock WHERE body_id=$1 AND resource='ore'", [t.world]))!.as_of.getTime())
      .toBeGreaterThanOrEqual(later.getTime());
  });

  it('charges one shot when two resolutions of a round run at once', async () => {
    const t = await siege();
    await t.gun('turret_light');
    await t.s.stock(t.world, 'ore', 4);
    await t.raid();
    const event = await t.round();
    await Promise.all([t.s.apply(event), t.s.apply(event)]);
    expect(await t.store('ore')).toBeCloseTo(3.6, 9);
    expect(await t.shots(t.host)).toHaveLength(1);
  });

  it('charges the host for the unit of an allied guest, and shows the guest no tonne', async () => {
    const t = await siege('guest');
    const own = await t.s.planet(t.guest, { dx: 80 });
    await t.s.stock(own, 'ore', 7);
    const gun = await t.gun('turret_light');
    await t.s.stock(t.world, 'ore', 4);
    await t.raid();
    await t.s.nextRound(t.ship);
    expect(await t.store('ore')).toBeCloseTo(3.6, 9);
    expect((await t.s.row("SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource='ore'", [own]))!.amount_t).toBe(7);
    expect(await t.shots(t.guest)).toHaveLength(1);
    expect(await t.shots(t.host)).toHaveLength(1);
    expect(await t.shots(t.raider)).toEqual([]);
    const seen = (await garrisonWorld(pool, t.guest, t.world, t.s.now)).units.find((u) => u.id === gun)!;
    expect(seen.ammo).toEqual({ power: 0.5, missing: { resource: 'carbon', power: 0.75 } });
    const owned = (await garrisonWorld(pool, t.host, t.world, t.s.now)).units.find((u) => u.id === gun)!;
    expect(owned.ammo).toMatchObject({ power: 0.5, shots: 9, atPower: 9, missing: { resource: 'carbon', tons: 0.1 } });
    expect(JSON.stringify(await combatBoard(pool, t.raider, t.s.now))).not.toContain('"ammo"');
  });

  it('refuses a manual order to a dry battery, and pays a manual order at the round', async () => {
    const s = new CombatSite(pool);
    const host = await s.player(), visitor = await s.player();
    const world = await s.planet(host);
    const gun = await s.unit(host, world, 'turret_light', 1, true, false);
    const ship = await s.ship(visitor, 'Guest', { category: 'cargo', crew: 1, hp: 160, hover: world });
    const order = () => s.order(host, { action: 'unit_fire', bodyId: world, unitId: gun, targetId: ship });
    await expect(order()).rejects.toThrow(/0\.4 T of ore/);
    expect(await s.count('SELECT 1 FROM hostilities WHERE $1 IN (player_a,player_b)', [host])).toBe(0);
    await s.stock(world, 'ore', 2);
    await order();
    expect(Number((await s.row("SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource='ore'", [world]))!.amount_t)).toBe(2);
    await s.nextRound(ship);
    expect(Number((await s.row("SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource='ore'", [world]))!.amount_t))
      .toBeCloseTo(1.6, 9);
    expect(Number((await s.row('SELECT hull_hp FROM ships WHERE id=$1', [ship]))!.hull_hp)).toBeCloseTo(140);
  });

  it('closes a fight on the last shot without telling the visitor why', async () => {
    const s = new CombatSite(pool);
    const host = await s.player(), visitor = await s.player();
    const world = await s.planet(host);
    const gun = await s.unit(host, world, 'turret_light', 1, true, false);
    const ship = await s.ship(visitor, 'Guest', { category: 'cargo', crew: 1, hp: 160, hover: world });
    await s.stock(world, 'ore', 0.4);
    await s.order(host, { action: 'unit_fire', bodyId: world, unitId: gun, targetId: ship });
    await s.nextRound(ship);
    await s.nextRound(ship);
    const closing = async (player: string) => (await combatReports(pool, player))
      .find((r) => r.title === 'Siege lifted')!.detail;
    // The target is still there for the host: the reason is the empty battery.
    expect(await closing(host)).toBe(
      'No gun or ship can fire. No ore left for: light turret L1. Garrison fire spent 0.4 T ore.');
    expect(await closing(visitor)).toBe('No legal target remains in range.');
  });

  it('keeps the automatic fire of a dry battery quiet', async () => {
    const s = new CombatSite(pool);
    const host = await s.player(), visitor = await s.player();
    const world = await s.planet(host);
    const gun = await s.unit(host, world, 'turret_light', 1, true, false);
    await s.ship(visitor, 'Guest', { category: 'cargo', crew: 1, hp: 160, hover: world });
    await s.order(host, { action: 'unit_policy', bodyId: world, unitId: gun, posture: 'all', priority: 'focus' });
    await s.edge('combat_contact', { unit: gun });
    expect(await s.count('SELECT 1 FROM combat_engagements WHERE body_id=$1', [world])).toBe(0);
    expect(await s.count('SELECT 1 FROM hostilities WHERE $1 IN (player_a,player_b)', [host])).toBe(0);
  });

  it('spends during a descent, a dry battery passing its turn', async () => {
    const s = new CombatSite(pool);
    const a = await s.player(), b = await s.player();
    const world = await s.planet(b);
    await s.planet(b, { dx: 20 });
    const base = await s.planet(a, { dx: -25 });
    await s.npc(a, base);
    await s.building(base, 'military_district', 2);
    const ship = await s.ship(a, 'Bird', { hover: world, hp: 1000 });
    await pool.query(`UPDATE ships SET upgrades='{"armor":2}' WHERE id=$1`, [ship]);
    await s.unit(b, world, 'turret_heavy', 1, true, false);
    await s.unit(b, world, 'turret_light', 1, true, false);
    await s.unit(b, world, 'tank_ground', 1, true, false);
    await s.stock(world, 'ore', 0.9);
    await s.order(a, { action: 'occupy', bodyId: world, shipId: ship });
    const hold = (await s.row('SELECT id FROM combat_operations WHERE actor_id=$1', [ship]))!.id;
    for (let step = 0; step < 3; step++) await s.edge('combat_operation', { landing: hold });
    // Light turret at hover, ground tank on landing; the second landing is dry.
    expect(Number((await s.row("SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource='ore'", [world]))!.amount_t))
      .toBeCloseTo(0.1, 9);
    const spent = (await combatReports(pool, b)).flatMap((r) => r.hits.filter((h) => h.ammo));
    expect(spent.map((h) => h.ammo!.spent.ore)).toEqual([0.4, 0.4]);
    expect((await combatReports(pool, a)).flatMap((r) => r.hits).some((h) => h.ammo)).toBe(false);
    const touchdown = (await combatReports(pool, b)).find((r) => r.kind === 'occupy')!;
    expect(touchdown.detail).toContain('Garrison fire spent 0.8 T ore.');
    expect((await combatReports(pool, a)).find((r) => r.kind === 'occupy')!.detail).not.toMatch(/ore/i);
  });

  it('gives the total spent when the battle ends, and the day of the world in its statistics', async () => {
    const t = await siege();
    const gun = await t.gun('turret_light', t.host, 30);
    await t.s.stock(t.world, 'ore', 2);
    await t.s.stock(t.world, 'steel_l', 0.1);
    await t.raid();
    await t.s.nextRound(t.ship);
    expect(await t.s.count('SELECT 1 FROM ground_units WHERE id=$1', [gun])).toBe(0);
    const end = (await combatReports(pool, t.host)).find((r) => r.kind === 'victory')!;
    expect(end.detail).toContain('Garrison fire spent 0.4 T ore, 0.1 T light steel.');
    expect(end.french?.detail).toContain('Le tir de la garnison a consommé');
    expect((await combatReports(pool, t.raider)).find((r) => r.kind === 'victory')!.detail).not.toMatch(/spent/);
    const detail = await planetDetail(pool, t.host, t.world, end.eventAt + 1);
    expect(detail.ledger.ore?.fired).toMatchObject({ tonnes: 0.4, shots: 1 });
    expect(detail.ledger.steel_l?.fired).toMatchObject({ tonnes: 0.1, shots: 1 });
    // A day later, that day is over.
    const after = await planetDetail(pool, t.host, t.world, end.eventAt + 2 * 86_400_000 / scale);
    expect(after.ledger.ore?.fired).toBeUndefined();
  });
});
