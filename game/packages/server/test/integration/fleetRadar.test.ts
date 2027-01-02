/** @verifies docs/BACKLOG.md#O2-34 | docs/COMBAT.md §19 | docs/FLIGHT.md §26 | docs/DAT.md §14.42 | docs/MANUAL_PLAN.md §10.42 */
/** @verifies docs/BACKLOG.md#O4-7 | docs/BACKLOG.md#O4-8 | docs/COMBAT.md §18 | docs/SCHEMA.md §094 | docs/DAT.md §14.41 | docs/DESIGN_SYSTEM_APP.md §14.64 | docs/MANUAL_PLAN.md §10.41 */
/** @verifies docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
import { threatHistory, trackedContact } from '../../src/services/fleetRadar.js';
import { BASE_SKY_PC, SHIP_SCAN_PC } from '../../src/services/world.js';
import { afterAll, beforeAll, describe, it, expect } from 'vitest';
import type pg from 'pg';
import { combatBoard } from '../../src/services/combatIntel.js';
import { fleetDesk } from '../../src/services/formations.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;
beforeAll(async () => {
  pool = await createTestPool();
});
afterAll(() => pool.end());

async function scene() {
  const s = new CombatSite(pool),
    a = await s.player('Neris'),
    b = await s.player('Sol'),
    other = await s.player('Far');
  const cannon = await s.ship(a, 'Vesper'),
    civil = await s.ship(a, 'Independent', { category: 'cargo', dx: 1 });
  const victim = await s.ship(b, 'Dawn', { category: 'cargo', hp: 2 });
  const watch = await s.ship(other, 'Witness', { category: 'probe' });
  const picture = (p: string, now = s.now) => combatBoard(pool, p, now);
  const point = async (id: string, offset: number) =>
    pool.query('UPDATE ships SET x=$2 WHERE id=$1', [id, s.x + offset]);
  const attack = () => s.order(a, { action: 'attack', shipIds: [cannon], targetId: victim });
  return { s, a, b, other, cannon, civil, victim, watch, picture, point, attack };
}
describe('Personal hostility stops at the last radar, history survives', () => {
  it('limits expedition echoes even through a second-level probe or a strategic telescope', async () => {
    const { s, b, cannon, picture, attack } = await scene();
    await attack();
    const survey = await s.ship(b, 'Long look', { category: 'probe', dx: 100 });
    await pool.query('UPDATE ships SET probe_level=2 WHERE id=$1', [survey]);
    const keys = ['id', 'name', 'ownerName', 'protected', 'hostile'].sort();
    const contact = async () => (await fleetDesk(pool, b, s.now)).contacts.find((s) => s.id === cannon)!;
    expect((await picture(b)).contacts.find((c) => c.id === cannon)!.tier).toBe(1);
    const probe = await contact();
    expect(Object.keys(probe).sort()).toEqual(keys);
    expect(probe.hostile?.radar).toMatchObject({ planet: false, ship: { name: 'Long look' } });
    const world = await s.planet(b);
    await s.building(world, 'telescope', 3);
    const strategic = (await picture(b)).contacts.find((c) => c.id === cannon)!;
    expect(strategic.tier).toBe(3);
    expect(strategic.manifest).toBeDefined();
    expect(strategic).toHaveProperty('destination');
    expect(strategic).toHaveProperty('heading');
    const echo = await contact();
    expect(Object.keys(echo).sort()).toEqual(keys);
    expect(echo.hostile?.radar).toMatchObject({ planet: true, ship: { name: 'Long look' } });
  });
  it('witnesses the ship, not the sovereign, and does not share with a third observer', async () => {
    const { s, a, b, other, cannon, civil, victim, picture, attack } = await scene();
    await attack();
    await attack();
    const contacts = (await picture(b)).contacts;
    const hostile = contacts.find((v) => v.id === cannon)!;
    expect(hostile.hostile).toMatchObject({ victim: 'Dawn', observedAt: s.now });
    expect(hostile.manifest).toBeUndefined();
    expect(contacts.find((v) => v.id === civil)?.hostile).toBeUndefined();
    expect((await picture(other)).contacts.find((v) => v.id === cannon)?.hostile).toBeUndefined();
    const report = await threatHistory(pool, b, s.now, contacts);
    expect(report).toHaveLength(1);
    expect(report[0]?.contactId).toBe(cannon);
    for (const p of [a, other]) expect(await trackedContact(pool, p, report[0]!.id, s.now)).toBeNull();
    expect(await trackedContact(pool, b, report[0]!.id, s.now - 1)).toBeNull();
    await s.nextRound(cannon);
    expect(await s.row('SELECT FROM ships WHERE id=$1 AND owner_id=$2', [victim, b])).toBeUndefined();
    const lost = (await picture(b, s.now + 1)).contacts;
    expect(lost.find((v) => v.id === cannon)).toBeUndefined();
    const [record] = await threatHistory(pool, b, s.now + 1, lost);
    expect(record).toEqual({
      id: report[0]!.id,
      name: 'Vesper',
      attacker: 'Neris',
      victim: 'Dawn',
      observedAt: s.now,
    });
    expect(await trackedContact(pool, b, report[0]!.id, s.now + 1)).toBeNull();
    await s.ship(b, 'Reserve', { dx: 1 });
    const reacquired = (await picture(b)).contacts.find((v) => v.id === cannon)?.hostile;
    const { radar, ...memory } = hostile.hostile!;
    expect(radar?.ship?.name).toBe('Dawn');
    expect(reacquired).toMatchObject({ ...memory, radar: { planet: false, ship: { name: 'Reserve' } } });
  });
  it('hands off beyond the planet to a moving combat ship and breaks contact one step outside its range', async () => {
    const { s, b, cannon, victim, picture, point, attack } = await scene();
    await s.planet(b);
    await attack();
    const sighting = (await picture(b)).contacts.find((v) => v.id === cannon)!.hostile!;
    await point(victim, 0);
    const guard = await s.ship(b, 'Swift', { dx: BASE_SKY_PC - 10 });
    const cross = BASE_SKY_PC + 30;
    await pool.query(
      `UPDATE ships SET status='transit',origin_x=x,origin_y=y,dest_x=$2,dest_y=y,departed_at=$3,arrives_at=$4 WHERE id=$1`,
      [guard, s.x + BASE_SKY_PC + 70, new Date(s.now), new Date(s.now + 8000)],
    );
    await point(cannon, BASE_SKY_PC);
    expect(await trackedContact(pool, b, sighting.sightingId, s.now)).toBeTruthy();
    await point(cannon, cross + SHIP_SCAN_PC);
    const seen = (await picture(b, s.now + 4000)).contacts.find((v) => v.id === cannon)!;
    const { radar, ...memory } = sighting;
    expect(radar?.planet).toBe(true);
    expect(seen.hostile).toMatchObject({
      ...memory,
      radar: {
        planet: false,
        ship: { name: 'Swift', dx: SHIP_SCAN_PC, dy: 0, margin: 0, radius: SHIP_SCAN_PC },
      },
    });
    expect(seen.tier).toBe(0);
    for (const field of ['heading', 'destination', 'manifest']) expect(seen).not.toHaveProperty(field);
    await point(cannon, cross + SHIP_SCAN_PC + 0.01);
    expect(await trackedContact(pool, b, sighting.sightingId, s.now + 4000)).toBeNull();
    expect((await picture(b, s.now + 4000)).contacts.find((v) => v.id === cannon)).toBeUndefined();
    expect((await picture(b, s.now + 4010)).contacts.find((v) => v.id === cannon)?.hostile).toMatchObject({
      ...memory,
      radar: { planet: false, ship: { name: 'Swift' } },
    });
  });
  it('keeps the original call sign on rename and cuts a sale or capture permanently even after resale', async () => {
    const { s, a, b, other, cannon, picture, attack } = await scene();
    await attack();
    const original = (await picture(b)).contacts.find((v) => v.id === cannon)!;
    await pool.query("UPDATE ships SET name='Morning' WHERE id=$1", [cannon]);
    const sight = (await picture(b)).contacts;
    expect(sight.find((v) => v.id === cannon)).toMatchObject({
      name: 'Morning',
      hostile: original.hostile,
    });
    expect((await threatHistory(pool, b, s.now, sight))[0]!.name).toBe('Vesper');
    for (const owner of [other, a]) {
      await pool.query('UPDATE ships SET owner_id=$1 WHERE id=$2', [owner, cannon]);
      const fresh = (await picture(b)).contacts;
      expect(fresh.find((v) => v.id === cannon)?.hostile).toBeUndefined();
      expect(await trackedContact(pool, b, original.hostile!.sightingId, s.now)).toBeNull();
      expect((await threatHistory(pool, b, s.now, fresh))[0]!.contactId).toBeUndefined();
    }
  });
});
