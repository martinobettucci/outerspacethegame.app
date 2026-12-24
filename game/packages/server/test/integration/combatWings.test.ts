/** @verifies docs/BACKLOG.md#O4-11 | docs/COMBAT.md §22 | docs/ANIMATION.md §10 | docs/ASSET_PIPELINE.md §10.5 | docs/DESIGN_SYSTEM_APP.md §14.71 | docs/DAT.md §14.50 | docs/MANUAL_PLAN.md §10.50 */
/** @verifies docs/BACKLOG.md#O4-10 | docs/COMBAT.md §21 | docs/DAT.md §14.48 | docs/DESIGN_SYSTEM_APP.md §14.69 | docs/MANUAL_PLAN.md §10.48 */
/** @verifies docs/BACKLOG.md#O4-9 | docs/FLEET_INSTRUCTIONS.md §10 | docs/COMBAT.md §20 | docs/DAT.md §14.47 | docs/DESIGN_SYSTEM_APP.md §14.68 | docs/MANUAL_PLAN.md §10.47 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { combatBoard } from '../../src/services/combatIntel.js';
import { organizeFleet } from '../../src/services/formations.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';
let pool: pg.Pool;
beforeAll(async () => {
  pool = await createTestPool();
});
afterAll(() => pool.end());

async function setup() {
  const s = new CombatSite(pool),
    us = await s.player('Neris'),
    them = await s.player('Nova');
  const wing = (members: string[], name = 'Carina', player = us) =>
    organizeFleet(pool, player, { name, members });
  const picture = (player = us) => combatBoard(pool, player, s.now);
  return { s, us, them, wing, picture };
}
describe('O4.9 · formation combat authority', () => {
  it('attacks with all fighters under a logistics flagship, protects the victim locally and flags only actual aggressors', async () => {
    const { s, us, them, wing, picture } = await setup();
    const home = await s.ship(us, 'Beacon', { category: 'cargo' }),
      a = await s.ship(us, 'A'),
      b = await s.ship(us, 'B');
    const group = await wing([home, a, b]);
    const targetId = await s.ship(them, 'Moon', { category: 'cargo' });
    const guardian = await s.ship(them, 'Dawn'),
      hold = await s.ship(them, 'Gale'),
      silent = await s.ship(them, 'Silent'),
      far = await s.ship(them, 'Scouter', { dx: 1 });
    const passer = await s.ship(them, 'Seeker');
    await pool.query("UPDATE ships SET combat_posture='hold' WHERE id=$1", [hold]);
    await pool.query('UPDATE ships SET combat_retaliate=false WHERE id=$1', [silent]);
    const escort = await wing([guardian, targetId, hold, silent, far], 'Shield', them);
    const attack = (shipIds: string[]) => s.order(us, { action: 'attack', targetId, shipIds, group });
    for (const ids of [[a], [b, a, a], [a, b, home], [a, passer]])
      await expect(attack(ids)).rejects.toMatchObject({ code: 'not_available' });
    await expect(
      s.order(us, { action: 'attack', shipIds: [a, b], targetId, group: escort }),
    ).rejects.toBeTruthy();
    expect((await picture()).wings).toEqual([group]);
    await attack([b, a]);
    const own = await picture(),
      other = await picture(them);
    expect(
      own.ships
        .filter((k) => k.engagement)
        .map((k) => k.id)
        .sort(),
    ).toEqual([a, b].sort());
    expect(
      other.ships
        .filter((k) => k.engagement)
        .map((k) => k.id)
        .sort(),
    ).toEqual([guardian, targetId].sort());
    expect(
      other.contacts
        .filter((k) => k.hostile)
        .map((k) => k.id)
        .sort(),
    ).toEqual([a, b].sort());
    expect(other.wings).toEqual([escort]);
    await expect(attack([a, b])).rejects.toMatchObject({ code: 'not_available' });
    await s.nextRound(a);
    const after = await picture(them);
    expect(after.ships.filter((k) => k.hp < k.maxHp)).toHaveLength(1);
  });
  it('rejects a stale or split group, a lost member, an unstaffed fighter or one out of range without changing the existing local order', async () => {
    const { s, us, them, wing, picture } = await setup();
    const a = await s.ship(us, 'A'),
      b = await s.ship(us, 'B', { crew: 0 }),
      c = await s.ship(us, 'C', { dx: 54 }),
      targetId = await s.ship(them, 'Sable');
    const group = await wing([a, b, c]);
    const attack = (current: typeof group) =>
      s.order(us, { action: 'attack', targetId, shipIds: current.members, group: current });
    await expect(attack(group)).rejects.toMatchObject({ code: 'not_available' });
    const split = await organizeFleet(pool, us, { name: 'Carina', members: [a, c], current: group });
    await expect(attack(split)).rejects.toMatchObject({ code: 'not_available' });
    await pool.query('DELETE FROM ships WHERE id=$1', [c]);
    await expect(attack(split)).rejects.toMatchObject({ code: 'not_available' });
    const current = (await picture()).wings![0]!;
    const revised = await organizeFleet(pool, us, { name: 'Vela', members: [a], current });
    await expect(attack(current)).rejects.toMatchObject({ code: 'not_available' });
    expect((await picture()).ships.every((k) => !k.engagement)).toBe(true);
    await attack(revised);
    expect((await picture()).ships.find((k) => k.id === a)?.engagement).toBeTruthy();
  });
  it('withdraws just the mobile wing in this duel and skips existing requests, without resetting clocks', async () => {
    const { s, us, them, wing, picture } = await setup();
    const a = await s.ship(us, 'Eagle'),
      b = await s.ship(us, 'Bird'),
      c = await s.ship(us, 'Rook', { category: 'cargo', fuel: 0 }),
      d = await s.ship(us, 'Kite'),
      e = await s.ship(us, 'Hawk'),
      f = await s.ship(us, 'Lark', { dx: 80 }),
      targetId = await s.ship(them, 'Sable');
    const group = await wing([a, b, c, d, f]),
      other = await wing([e], 'Vela');
    await pool.query("UPDATE ships SET combat_posture='escort' WHERE id=$1", [e]);
    await s.order(them, { action: 'attack', shipIds: [targetId], targetId: c });
    const status = async () => (await picture()).ships.filter((k) => k.engagement);
    const before = await status();
    const battle = before[0]!.engagement!.id!;
    expect(before.map((k) => k.id).sort()).toEqual([a, b, c, d, e].sort());
    expect(before.find((k) => k.id === c)?.engagement?.mobile).toBe(false);
    const leave = (members: string[], shipId = a, engagementId = battle, player = us) =>
      s.order(player, { action: 'retreat', shipId, formation: { ...group, members, engagementId } });
    for (const ids of [
      [a, b],
      [a, b, d, f],
      [a, b, d, e],
      [a, b, d, d],
      [a, b, c, d],
    ])
      await expect(leave(ids)).rejects.toBeTruthy();
    await expect(leave([a, b, d], a, other.id)).rejects.toBeTruthy();
    await expect(leave([a, b, d], e)).rejects.toBeTruthy();
    await expect(leave([a, b, d], a, battle, them)).rejects.toBeTruthy();
    expect((await status()).some((k) => k.engagement?.retreating)).toBe(false);
    await s.order(us, { action: 'retreat', shipId: d });
    await expect(leave([a, b, d])).rejects.toBeTruthy();
    await leave([b, a]);
    const after = await status();
    expect(
      after
        .filter((k) => k.engagement?.retreating)
        .map((k) => k.id)
        .sort(),
    ).toEqual([a, b, d].sort());
    expect(after.map((k) => [k.id, k.engagement!.round])).toEqual(
      before.map((k) => [k.id, k.engagement!.round]),
    );
  });
  it('commits a named surface strike over the same world and preserves the battery lock', async () => {
    const { s, us, them, wing, picture } = await setup();
    const bodyId = await s.planet(them);
    await s.unit(them, bodyId, 'turret_light', 1, true);
    const a = await s.ship(us, 'Sword', { hover: bodyId, size: 'l' }),
      b = await s.ship(us, 'Sabre'),
      cargo = await s.ship(us, 'Port', { category: 'cargo' });
    const group = await wing([a, b, cargo]);
    const target=(await picture()).targets.find(t=>t.id===bodyId)!
    expect(target.appearance).toEqual({climate:'temperate',size:'m',artificial:false})
    expect((await picture(them)).targets.some(t=>t.id===bodyId)).toBe(false)
    const raid = (shipIds: string[]) => s.order(us, { action: 'raid', bodyId, shipIds, group });
    await expect(raid([a, b])).rejects.toBeTruthy();
    await expect(raid([a])).rejects.toBeTruthy();
    await pool.query("UPDATE ships SET hover_body_id=$2,status='hovering' WHERE id=$1", [b, bodyId]);
    await raid([a, b]);
    const live = (await picture()).ships.filter((k) => k.engagement);
    expect(live.map((k) => k.id).sort()).toEqual([a, b].sort());
    await expect(
      s.order(us, {
        action: 'retreat',
        shipId: a,
        formation: { ...group, members: [a, b], engagementId: live[0]!.engagement!.id! },
      }),
    ).rejects.toThrow(/Structures/);
  });
});

async function alliance(s: CombatSite, a: string, b: string) {
  const rec = await s.row(
    `INSERT INTO factions(owner_id,name,tag,crest,charter,minted_at)
 VALUES($1::uuid,'F'||$1::uuid::text,upper(left($1::uuid::text,5)),'orbit','Allied',now()) RETURNING id`,
    [a],
  );
  await pool.query(
    "INSERT INTO faction_members(faction_id,player_id,role) VALUES($1,$2,'owner'),($1,$3,'member')",
    [rec!.id, a, b],
  );
}
describe('O4.10 · converging tactical orders', () => {
  it('admits a local wing of an escort only once the allied ship itself is attacked', async () => {
    const { s, us, them, wing, picture } = await setup();
    const friend = await s.player('Cygnus');
    await alliance(s, them, friend);
    const guard = await s.ship(friend, 'Guard'),
      mate = await s.ship(friend, 'Partner');
    await wing([guard, mate], 'Haven', friend);
    await pool.query("UPDATE ships SET combat_posture='escort' WHERE id=$1", [guard]);
    const pilot = await s.ship(us, 'Eagle'),
      two = await s.ship(us, 'Boreal'),
      targetId = await s.ship(them, 'Dock', { category: 'cargo' });
    await s.order(us, { action: 'attack', shipIds: [pilot], targetId });
    expect((await picture(friend)).ships.filter((k) => k.engagement).map((k) => k.id)).toEqual([guard]);
    await s.order(us, { action: 'attack', shipIds: [two], targetId: guard });
    const players = (await picture(friend)).ships;
    expect(players.filter((k) => k.engagement)).toHaveLength(2);
    expect(players[1]!.engagement?.id).toBe(players[0]!.engagement?.id);
    expect((await picture(friend)).contacts.filter((k) => k.hostile).map((k) => k.id)).toEqual([two]);
  });
  it('serializes competing orders by two allied captains and leaves the personal vessel on the private roll', async () => {
    const { s, us, them, wing, picture } = await setup();
    const friend = await s.player('Hesper');
    await alliance(s, us, friend);
    const targetId = await s.ship(them, 'Zenith'),
      pilot = await s.ship(us, 'Fire'),
      a = await s.ship(us, 'Dart'),
      b = await s.ship(friend, 'Night'),
      p = await s.ship(us, 'Vault', { category: 'personal' });
    const group = await wing([p, a]);
    await s.order(us, { action: 'attack', shipIds: [pilot], targetId });
    const first = (await picture()).ships.find((k) => k.id === pilot)!.engagement!;
    await Promise.all([
      s.order(us, { action: 'attack', group, shipIds: [a], targetId }),
      s.order(friend, { action: 'attack', shipIds: [b], targetId }),
    ]);
    const self = await picture(),
      side = await picture(friend);
    expect(self.wingSupport).toEqual([{ id: p, name: 'Vault', category: 'personal' }]);
    expect(self.ships.some((k) => k.id === p)).toBe(false);
    expect(side.wingSupport).toBeUndefined();
    for (const k of [...self.ships, ...side.ships])
      expect(k.engagement).toMatchObject({ id: first.id, round: first.round, nextAt: first.nextAt });
  });
  it('protects the first exchange from two independent captains converging on a new contact', async () => {
    const { s, us, them, wing, picture } = await setup();
    const stranger = await s.player('Clay'),
      a = await s.ship(us, 'East'),
      b = await s.ship(stranger, 'West'),
      targetId = await s.ship(them, 'Zenith');
    const group = await wing([a]);
    const races = await Promise.allSettled([
      s.order(us, { action: 'attack', group, shipIds: [a], targetId }),
      s.order(stranger, { action: 'attack', shipIds: [b], targetId }),
    ]);
    expect(races.filter((k) => k.status === 'fulfilled')).toHaveLength(1);
    expect(races.find((k) => k.status === 'rejected')).toMatchObject({
      reason: { code: 'not_available' },
    });
    expect((await picture(them)).contacts.filter((k) => k.hostile)).toHaveLength(1);
  });
});
