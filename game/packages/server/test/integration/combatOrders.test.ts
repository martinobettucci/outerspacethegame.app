/** @verifies docs/BACKLOG.md#O4-21 | docs/COMBAT.md §29.6 */
/** @verifies docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @verifies docs/BACKLOG.md#O4 | docs/COMBAT.md §2–5/§9 | docs/FLIGHT.md §14 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §7 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { GAME_DAY_SECONDS, unitStats } from '@atg/shared';
import { lockFleets } from '../../src/services/hullLocks.js';
import { config } from '../../src/config.js';
import { combatTransaction } from '../../src/services/combatRules.js';
import { hullRows, fighters } from '../../src/services/combatHulls.js';
import { visibleShipOwner } from '../../src/services/combatIntel.js';
import { contactAtRest } from '../../src/services/combatWatch.js';
import { completeLanding, portBrief } from '../../src/services/diplomacyPorts.js';
import { createTestPool } from './helpers.js';
import { CombatSite } from './combatFixtures.js';

let pool: pg.Pool;
beforeAll(async () => {
  pool = await createTestPool();
});
afterAll(async () => {
  await pool.end();
});

async function contact() {
  const s = new CombatSite(pool),
    a = await s.player(),
    b = await s.player(),
    bodyId = await s.planet(a);
  const unit = (name: 'turret_light' | 'tank_ground' = 'turret_light') => s.unit(a, bodyId, name, 1, true);
  const target = (name: string) => s.ship(b, name, { category: 'cargo', crew: 1, hp: 160, hover: bodyId });
  const fire = (unitId: string, targetId: string) =>
    s.order(a, { action: 'unit_fire', bodyId, unitId, targetId });
  const hp = async (id: string) => (await s.row('SELECT hull_hp FROM ships WHERE id=$1', [id]))?.hull_hp;
  const hail = () =>
    pool.query(
      'INSERT INTO channels(player_a,player_b) VALUES(LEAST($1::uuid,$2::uuid), GREATEST($1::uuid,$2::uuid))',
      [a, b],
    );
  return { s, a, b, bodyId, unit, target, hp, fire, hail };
}

describe('O4 · contacts and per-battery orders', () => {
  it('changes only the selected focus without a free volley, then obeys hold', async () => {
    const { s, a, bodyId, unit, target, hp, fire } = await contact();
    const left = await unit(),
      right = await unit();
    const one = await target('One'),
      two = await target('Two'),
      three = await target('Three');
    await fire(left, one);
    const reading = () =>
      s.row('SELECT id,round_no,next_at FROM combat_engagements WHERE body_id=$1', [bodyId]);
    const start = await reading();
    await fire(right, two);
    await fire(left, three);
    expect(await reading()).toEqual(start);
    expect(
      await s.count(
        "SELECT id FROM events WHERE kind='combat_round' AND processed_at IS NULL AND payload->>'id'=$1",
        [start!.id],
      ),
    ).toBe(1);
    await s.nextRound(one);
    expect(await hp(one)).toBeCloseTo(160);
    const first = await hp(two), third = await hp(three);
    expect([first, third].filter(n => n < 160)).toHaveLength(1);
    expect(left < right ? third : first).toBeCloseTo(160 - unitStats('turret_light',1).attack);
    await s.nextRound(one);
    expect(await hp(three)).toBeCloseTo(await hp(two));
    expect(await hp(three)).toBeLessThan(160);
    expect(await hp(one)).toBe(160);
    const previous = await hp(three);
    await s.order(a, { action: 'unit_policy', unitId: left, bodyId, posture: 'hold', priority: 'focus' });
    await s.nextRound(two);
    expect(await hp(three)).toBe(previous);
    expect(await hp(two)).toBeLessThan(previous);
  });
  it('does not turn a single manual order into an attack from all unknown-only batteries', async () => {
    const { s, unit, target, hp, fire, hail } = await contact();
    const first = await unit(),
      second = await unit(),
      ship = await target('Guest');
    await pool.query("UPDATE ground_units SET posture='unknown' WHERE id=$1", [second]);
    await hail();
    await fire(first, ship);
    await s.nextRound(ship);
    expect(await hp(ship)).toBeCloseTo(160 - unitStats('turret_light', 1).attack);
  });
  it('recognises a guest that exchanged hails while a shot was pending', async () => {
    const { s, a, unit, target, bodyId, hp, hail } = await contact();
    const unitId = await unit(),
      ship = await target('Signatory');
    await s.order(a, { action: 'unit_policy', unitId, bodyId, posture: 'unknown', priority: 'weakest' });
    await s.edge('combat_contact', { unit: unitId, target: ship });
    await hail();
    await s.nextRound(ship);
    expect(await hp(ship)).toBe(160);
  });
  it('gives a ground-only battery another look at landing without raising 0.3 hp to 1', async () => {
    const { s, unit, target, bodyId, hp } = await contact();
    const gun = await unit('tank_ground'),
      ship = await target('Drop');
    await pool.query("UPDATE ground_units SET posture='all' WHERE id=$1", [gun]);
    await pool.query('UPDATE ships SET hull_hp=.3 WHERE id=$1', [ship]);
    const port = await s.building(bodyId, 'spaceport', 3);
    await pool.query(`UPDATE buildings SET config='{"landing":"everyone"}' WHERE id=$1`, [port]);
    await combatTransaction(pool, async (c) => {
      await lockFleets(c, [ship], [bodyId]);
      const {
        rows: [before],
      } = await c.query('SELECT * FROM ships WHERE id=$1 FOR UPDATE', [ship]);
      await completeLanding(c, before, bodyId, s.now, config.TIME_SCALE);
    });
    expect(await hp(ship)).toBeCloseTo(0.3);
    await s.edge('combat_contact', { target: ship, unit: gun });
    expect(await s.count('SELECT 1 FROM combat_participants WHERE ship_id=$1', [ship])).toBe(1);
  });
  it('ends a hold when a defense arrives at open coordinates even if the ship leaves again', async () => {
    const { s, a, b, bodyId } = await contact();
    await s.building(bodyId, 'spaceport', 1);
    const authority = await s.planet(b, { dx: -25 });
    await s.npc(b, authority);
    await s.building(authority, 'military_district', 2);
    const shipId = await s.ship(b, 'Talon', { size: 'm', hover: bodyId });
    const before = await portBrief(pool, a, bodyId);
    await s.planet(a, { dx: 25 });
    await s.order(b, { action: 'occupy', bodyId, shipId });
    const hold = await s.row('SELECT id FROM combat_operations WHERE actor_id=$1', [shipId]);
    expect(hold).toBeDefined();
    expect((await portBrief(pool, a, bodyId)).free).toEqual(before.free);
    const guard = await s.ship(a, 'Sentry', { dx: 1.04 });
    await combatTransaction(pool, async (c) => { await lockFleets(c, [guard]); await contactAtRest(c, guard, s.now + 1); });
    expect(await s.count('SELECT id FROM combat_operations WHERE actor_id=$1', [shipId])).toBe(1);
    await pool.query('UPDATE ships SET x=x-0.09 WHERE id=$1', [guard]);
    await combatTransaction(pool, async (c) => { await lockFleets(c, [guard]); await contactAtRest(c, guard, s.now + 2); });
    await pool.query('UPDATE ships SET x=x+6 WHERE id=$1', [guard]);
    expect(await s.count('SELECT id FROM combat_operations WHERE actor_id=$1', [shipId])).toBe(0);
    await s.edge('combat_operation', { id: hold!.id });
    expect((await s.row('SELECT owner_id FROM bodies WHERE id=$1', [bodyId]))?.owner_id).toBe(a);
  });
  it('projects escort sight and launch-assisted speed from the course, not old host coordinates', async () => {
    const s = new CombatSite(pool),
      a = await s.player(),
      b = await s.player();
    const carrier = await s.ship(a, 'Carrier', { size: 'l' });
    const escort = await s.ship(a, 'Wing', { size: 's', status: 'hovering' });
    const berth = await s.ship(a, 'Passenger', { size: 'm', status: 'docked' });
    const origin = await s.ship(b, 'A');
    const middle = await s.ship(b, 'B', { dx: 350 });
    await pool.query('UPDATE ships SET follow_ship_id=$1 WHERE id=ANY($2::uuid[])', [
      carrier,
      [escort, berth],
    ]);
    const duration = Math.round((GAME_DAY_SECONDS * 1000) / config.TIME_SCALE);
    await pool.query(
      `UPDATE ships SET status='transit',origin_x=x,origin_y=y,dest_x=x+700,dest_y=y,departed_at=$2,arrives_at=$3 WHERE id=$1`,
      [carrier, new Date(s.now), new Date(s.now + duration)],
    );
    const mid = s.now + duration / 2;
    expect(await visibleShipOwner(pool, a, origin, mid)).toBeNull();
    expect(await visibleShipOwner(pool, a, middle, mid)).toBe(b);
    expect(await visibleShipOwner(pool, b, berth, mid)).toBeNull();
    for (const role of await fighters(
      pool,
      await hullRows(pool, 's.id=ANY($1::uuid[])', [[carrier, escort]]),
      mid,
    )) {
      expect(role.position.x).toBeCloseTo(s.x + 350);
      expect(role.stats.speed).toBeCloseTo(700);
    }
  });
});
