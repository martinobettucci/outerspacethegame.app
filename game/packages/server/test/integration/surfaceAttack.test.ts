/** @verifies docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
/** @verifies docs/BACKLOG.md#O4-14 | docs/COMBAT.md §25 | docs/ANIMATION.md §12 | docs/DESIGN_SYSTEM_APP.md §14.74 | docs/MANUAL_PLAN.md §10.53 | docs/DAT.md §14.54 */
/** @verifies docs/BACKLOG.md#O4-12 | docs/COMBAT.md §§4–5/14/23 | docs/DAT.md §14.52 | docs/DESIGN_SYSTEM_APP.md §14.72 | docs/MANUAL_PLAN.md §10.51 */
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { COMBAT, HULLS, UNITS } from '@atg/shared';
import { localPlan } from '../../src/services/colonyPlan.js';
import { combatBoard, garrisonWorld } from '../../src/services/combatIntel.js';
import { isUnderSiege } from '../../src/services/combatRules.js';
import { createTestPool } from './helpers.js';
import { CombatSite } from './combatFixtures.js';
let pool: pg.Pool;
beforeAll(async () => {
  pool = await createTestPool();
});
afterAll(async () => {
  await pool.end();
});
async function orbit() {
  const s = new CombatSite(pool),
    a = await s.player(),
    b = await s.player();
  const bodyId = await s.planet(b);
  const depot = await s.building(bodyId, 'depot');
  const refinery = await s.building(bodyId, 'refinery');
  const gun = await s.unit(b, bodyId, 'turret_light', 1, true);
  const ship = await s.ship(a, 'Horizon', { size: 'l', hover: bodyId });
  const focus = () => s.order(a, { action: 'raid', bodyId, shipIds: [ship], buildingId: refinery });
  const health = async (id: string) =>
    (await s.row('SELECT combat_hp FROM buildings WHERE id=$1', [id]))?.combat_hp;
  return { s, a, b, bodyId, depot, refinery, gun, ship, focus, health };
}
describe('O4.12 · shooting across the surface screen', () => {
  it('protects the selected structure through the last defensive shot, then strikes only that structure', async () => {
    const { s, a, bodyId, depot, refinery, gun, ship, focus, health } = await orbit();
    const home = await s.planet(a, { dx: 30 });
    const scope = await s.building(home, 'telescope', 2);
    const target = async () => (await combatBoard(pool, a, s.now)).targets.find((w) => w.id === bodyId);
    expect((await target())?.buildings).toBeUndefined();
    await expect(focus()).rejects.toThrow();
    expect(await isUnderSiege(pool, bodyId)).toBe(false);
    await pool.query('UPDATE buildings SET level=3 WHERE id=$1', [scope]);
    expect((await target())?.buildings?.map((b) => b.id)).toEqual([depot, refinery]);
    await focus();
    const survey = async () => (await combatBoard(pool, a, s.now)).battles?.[0]?.world;
    const surveyed = await survey();
    expect(surveyed).toMatchObject({
      id: bodyId,
      altitude: 'hover',
      terrain: { climate: 'temperate', artificial: false },
    });
    expect(surveyed?.terrain?.plots).toBeUndefined();
    expect(surveyed?.terrain?.plan).toEqual({
      kind: 'survey',
      buildings: [
        { id: depot, level: 1, key: 'depot' },
        { id: refinery, level: 1, key: 'refinery' },
      ],
    });
    await pool.query('UPDATE buildings SET level=2 WHERE id=$1', [scope]);
    expect((await survey())?.terrain?.plan).toBeUndefined();
    await pool.query('UPDATE buildings SET level=3 WHERE id=$1', [scope]);
    await s.nextRound(ship);
    expect(await s.row('SELECT id FROM ground_units WHERE id=$1', [gun])).toBeUndefined();
    expect((await s.row('SELECT hull_hp FROM ships WHERE id=$1', [ship]))?.hull_hp).toBe(
      HULLS.combat_l.armorHp - UNITS.turret_light.atkL1,
    );
    expect(await health(refinery)).toBeNull();
    expect(await health(depot)).toBeNull();
    expect(await isUnderSiege(pool, bodyId)).toBe(true);
    await s.nextRound(ship);
    expect(await health(refinery)).toBeLessThan(COMBAT.buildingHp[0]);
    expect(await health(depot)).toBeNull();
    for (let i = 0; i < 14 && (await isUnderSiege(pool, bodyId)); i++) await s.nextRound(ship);
    expect(await isUnderSiege(pool, bodyId)).toBe(false);
    expect(await health(refinery)).toBeUndefined();
    expect(await health(depot)).toBeNull();
  });
  it('lets a visitor return surface fire but never extend the response to a building', async () => {
    const { s, a, b, bodyId, depot, refinery, gun, ship, health } = await orbit();
    await s.order(b, { action: 'unit_fire', bodyId, unitId: gun, targetId: ship });
    const defending = (await combatBoard(pool, b, s.now)).battles?.[0]?.world;
    const plan = defending?.terrain?.plan;
    expect(defending).toMatchObject({
      id: bodyId,
      altitude: 'hover',
      terrain: { plots: 12, size: 'm', artificial: false, climate: 'temperate' },
    });
    expect(plan).toMatchObject({
      kind: 'local',
      staffed: true,
      perimeter: [{ id: gun, key: 'turret_light', level: 1, powered: true }],
    });
    expect(plan?.buildings).toHaveLength(2);
    expect(plan?.buildings).toContainEqual(
      expect.objectContaining({ id: depot, key: 'depot', tileIndex: 0 }),
    );
    expect(plan?.buildings).toContainEqual(
      expect.objectContaining({ id: refinery, key: 'refinery', tileIndex: 1 }),
    );
    expect((await garrisonWorld(pool, b, bodyId, s.now)).terrain).toEqual(defending?.terrain);
    const foreign = (await combatBoard(pool, a, s.now)).battles?.[0]?.world;
    expect(foreign?.terrain).toEqual({ size: 'm', artificial: false, climate: 'temperate' });
    expect(await localPlan(pool, a, bodyId)).toBeUndefined();
    await s.nextRound(ship);
    expect(await s.row('SELECT id FROM ground_units WHERE id=$1', [gun])).toBeUndefined();
    expect(await isUnderSiege(pool, bodyId)).toBe(false);
    expect(await health(refinery)).toBeNull();
    expect(await health(depot)).toBeNull();
  });
  it('grounds a docked target, filters the reserves, and preserves damage on a recognized plot', async () => {
    const s = new CombatSite(pool),
      a = await s.player(),
      b = await s.player();
    const bodyId = await s.planet(b);
    const stored = await s.unit(b, bodyId, 'tank_combined', 2, false);
    const empty = await localPlan(pool, b, bodyId);
    expect(empty).toEqual({ kind: 'local', buildings: [], perimeter: [], staffed: true });
    const depot = await s.building(bodyId, 'depot');
    await pool.query('UPDATE buildings SET combat_hp=1,incident_at=$2 WHERE id=$1', [
      depot,
      new Date(s.now),
    ]);
    const gun = await s.unit(b, bodyId, 'tank_ground', 1, true);
    const ship = await s.ship(a, 'Starling', { dock: bodyId, category: 'cargo' });
    await s.order(b, { action: 'unit_fire', bodyId, unitId: gun, targetId: ship });
    const home = (await combatBoard(pool, b, s.now)).battles?.[0]?.world;
    expect(home).toMatchObject({
      id: bodyId,
      altitude: 'landed',
      terrain: { plan: { buildings: [{ id: depot, condition: { hp: 1, incidentAt: s.now } }] } },
    });
    expect(JSON.stringify(home)).not.toContain(stored);
    const away = (await combatBoard(pool, a, s.now)).battles?.[0]?.world;
    expect(away?.altitude).toBe('landed');
    expect(away?.terrain?.plan).toBeUndefined();
  });
  it('respects disabled retaliation and cannot override a defense opener with a new raid', async () => {
    const { s, a, b, bodyId, gun, ship } = await orbit();
    await pool.query('UPDATE ships SET combat_retaliate=false WHERE id=$1', [ship]);
    await s.order(b, { action: 'unit_fire', bodyId, unitId: gun, targetId: ship });
    await expect(s.order(a, { action: 'raid', bodyId, shipIds: [ship] })).rejects.toThrow();
    await s.nextRound(ship);
    expect((await s.row('SELECT hp FROM ground_units WHERE id=$1', [gun]))?.hp).toBe(
      UNITS.turret_light.hpL1,
    );
    expect((await s.row('SELECT hull_hp FROM ships WHERE id=$1', [ship]))?.hull_hp).toBe(
      HULLS.combat_l.armorHp - UNITS.turret_light.atkL1,
    );
  });
});
