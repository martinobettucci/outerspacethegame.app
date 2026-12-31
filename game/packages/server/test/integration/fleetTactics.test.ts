/** @verifies docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 */
/** @verifies docs/BACKLOG.md#O4-3 | docs/BACKLOG.md#O4-4 | docs/COMBAT.md §§12–13 | docs/SCHEMA.md §089 | docs/DAT.md §§14.34–14.35 | docs/DESIGN_SYSTEM_APP.md §§14.58–14.59 | docs/MANUAL_PLAN.md §§10.35–10.36 */
import { afterAll, beforeAll, describe, it, expect } from 'vitest';
import type pg from 'pg';
import type { FleetTactic } from '@atg/shared';
import { combatBoard } from '../../src/services/combatIntel.js';
import { combatReports } from '../../src/services/combatReports.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;
beforeAll(async () => {
  pool = await createTestPool();
});
afterAll(() => pool.end());

async function arena() {
  const site = new CombatSite(pool),
    a = await site.player('Arden'),
    b = await site.player('Bell'),
    third = await site.player('Keel');
  const prepare = async (id: string, gear: string[] = []) =>
    Promise.all([
      site.npc(a, id, 'ship', 'pilot'),
      site.npc(a, id, 'ship', 'engineer'),
      pool.query('UPDATE ships SET accessories=$2 WHERE id=$1', [id, JSON.stringify(gear)]),
    ]);
  const start = (ships: string[], targetId: string) =>
    site.order(a, { action: 'attack', shipIds: ships, targetId });
  const turn = (
    shipId: string,
    engagementId: string,
    round: number,
    tactic: FleetTactic,
    targetId?: string,
    remember = false,
  ) => ({
    action: 'tactic' as const,
    shipId,
    engagementId,
    round,
    tactic,
    targetId,
    remember,
  });
  const board = (id = a, now = site.now) => combatBoard(pool, id, now);
  const read = (ship: string) => site.row('SELECT * FROM ships WHERE id=$1', [ship]);
  return { site, a, b, third, prepare, start, turn, board, read };
}

describe('fleet attempts are authoritative and projected per observer', () => {
  it('one gun per side even on duplicate orders, no initiative from multiple ships, stale intent or new owner', async () => {
    const { site: s, a, b, third, prepare, start, turn, board, read } = await arena();
    const left = await s.ship(a, 'Gannet'),
      right = await s.ship(a, 'Goshawk'),
      opponent = await s.ship(b, 'Crow');
    await prepare(left);
    await prepare(right);
    await start([left, right, left], opponent);
    const watch = (await board()).battles![0]!;
    const first = watch.ready!,
      second = first === left ? right : left;
    expect(watch.ships.sort()).toEqual([left, right].sort());
    expect(watch.targets).toEqual([opponent]);
    expect((await board(third)).battles).toEqual([]);
    expect((await board(b)).battles![0]?.ready).toBe(opponent);
    const one = turn(first, watch.id, 1, 'evade', opponent, true);
    await expect(s.order(third, one)).rejects.toThrow();
    await expect(s.order(a, { ...one, shipId: second })).rejects.toThrow();
    await expect(s.order(a, { ...one, targetId: right })).rejects.toThrow();
    await expect(s.order(a, { ...one, round: 2 })).rejects.toThrow();
    await expect(s.order(a, one, watch.nextAt)).rejects.toThrow();
    await s.order(a, one);
    await s.order(a, turn(first, watch.id, 1, 'guns'));
    const after = await board();
    expect(after.battles![0]?.nextAt).toBe(watch.nextAt);
    expect(after.ships.find((h) => h.id === first)?.station).toMatchObject({
      standing: 'evade',
      plan: { round: 1, tactic: 'guns' },
    });
    const other = (await board(b)).contacts.find((s) => s.id === first)!;
    expect(other).not.toHaveProperty('station');
    expect(other).not.toHaveProperty('manifest');
    const event = await s.nextRound(first);
    await s.apply(event);
    const seen = await board(a, watch.nextAt);
    expect(seen.battles![0]?.ready).toBe(second);
    expect(seen.battles![0]?.last?.hits).toHaveLength(2);
    expect(seen.battles![0]?.last?.hits.find((h) => h.action)?.action?.tactic).toBe('guns');
    expect(seen.ships.find((h) => h.id === first)?.station?.plan).toBeUndefined();
    expect((await read(opponent))!.hull_hp).toBe(165);
    await expect(s.order(a, one)).rejects.toThrow();
    await s.nextRound(first);
    expect((await read(opponent))!.hull_hp).toBe(135);
    const counter = (await combatReports(pool, b)).find((r) => r.round === 2)!;
    expect(counter.hits.find((h) => h.source === 'Crow')?.damage).toBe(15);
    expect(counter.hits.find((h) => h.target === 'Crow')?.action).toBeUndefined();
    await pool.query('UPDATE ships SET owner_id=$2 WHERE id=$1', [first, third]);
    expect((await read(first))!.combat_tactic).toBe('battery');
    expect((await board(third)).battles).toEqual([]);
  });
  it('refuses an order whose volley closed while it waited, by the clock it was given', async () => {
    const { site: s, a, b, start, prepare, turn, board } = await arena();
    const one = await s.ship(a, 'Tarry'),
      opponent = await s.ship(b, 'Prompt');
    await prepare(one);
    await start([one], opponent);
    const watch = (await board()).battles![0]!;
    const readings = [s.now, watch.nextAt];
    const order = turn(one, watch.id, 1, 'evade');
    await expect(s.order(a, order, () => readings.shift() ?? watch.nextAt)).rejects.toThrow(/window has closed/);
    expect((await board()).ships.find((h) => h.id === one)?.station?.plan).toBeUndefined();
    await s.order(a, order, () => watch.nextAt - 1);
    expect((await board()).ships.find((h) => h.id === one)?.station?.plan).toMatchObject({ round: 1, tactic: 'evade' });
  });
  it('applies paid repairs before both impacts even when an event is delivered twice', async () => {
    const { site: s, a, b, start, prepare, turn, board, read } = await arena();
    const one = await s.ship(a, 'Nacre', { hp: 78 }),
      opponent = await s.ship(b, 'Claw');
    await prepare(one, ['repair_cassette']);
    await start([one], opponent);
    const watch = (await board()).battles![0]!;
    await s.order(a, turn(one, watch.id, 1, 'patch', opponent));
    expect((await read(one))!.accessories).toEqual(['repair_cassette']);
    const event = await s.nextRound(one);
    await s.apply(event);
    expect(await read(one)).toMatchObject({ accessories: [], hull_hp: 60 });
    expect(await read(opponent)).toMatchObject({ hull_hp: 165 });
    await expect(s.order(a, turn(one, watch.id, 2, 'patch'), watch.nextAt)).rejects.toThrow();
    const theirs = await combatReports(pool, b);
    expect(JSON.stringify(theirs)).not.toContain('repair_cassette');
    const own = await combatReports(pool, a);
    expect(own.find((r) => r.round === 1)?.hits.find((h) => h.action)?.action?.patch).toEqual({
      source: 'repair_cassette',
      hp: 12,
    });
  });
  it('uses the actual loose steel only once and keeps cassette in reserve, then a targeted rupture deposits physical junk', async () => {
    const { site: s, a, b, start, prepare, turn, board, read } = await arena();
    const one = await s.ship(a, 'Healer', { hp: 123, cargo: { steel_l: 2 }, size: 'l' }),
      target = await s.ship(b, 'Parcel', { hp: 500, size: 'l', cargo: { gold: 3, ore: 1 } });
    await prepare(one, ['fab_bay', 'repair_cassette']);
    await pool.query("UPDATE ships SET combat_posture='hold',combat_evade=false WHERE id=$1", [target]);
    await start([one], target);
    const battle = (await board()).battles![0]!;
    await s.order(a, turn(one, battle.id, 1, 'patch'));
    await s.nextRound(one);
    expect(await read(one)).toMatchObject({
      cargo: { steel_l: 1 },
      hull_hp: 135,
      accessories: ['fab_bay', 'repair_cassette'],
    });
    await s.order(a, turn(one, battle.id, 2, 'breach'), battle.nextAt);
    await s.nextRound(one);
    expect((await read(target))!.cargo).toEqual({ gold: 2, ore: 1 });
    expect(
      Number(
        (await s.row('SELECT amount_t FROM junk_fields WHERE abs(x-$1)<1 AND abs(y-$2)<1', [s.x, s.y]))
          ?.amount_t,
      ),
    ).toBeCloseTo(1);
    const foreign = (await board(b, battle.nextAt * 2 - s.now)).battles![0]!;
    expect(foreign.last?.hits[0]?.fault).toBe('breach');
    expect(foreign.last?.hits[0]).not.toHaveProperty('floating');
    expect(JSON.stringify(foreign)).not.toMatch(/fab_bay|steel_l|repair_cassette/);
    // A later kill splits only the two tonnes of gold and one of ore still aboard.
    await pool.query('UPDATE ships SET hull_hp=1 WHERE id=$1', [target]);
    await s.nextRound(one);
    expect(await read(target)).toBeUndefined();
    const field = await s.row('SELECT floating FROM junk_fields WHERE abs(x-$1)<1 AND abs(y-$2)<1', [s.x, s.y]);
    expect(field?.floating).toEqual({ gold: 0.3, ore: 0.15 });
  });
  it('redirects a fan attack to the sole active pilot, pressures five opponents without a pilot and respects the same phase', async () => {
    const { site: s, a, b, prepare, start, turn, board, read } = await arena();
    const source = await s.ship(a, 'Split'),
      cargo = await s.ship(b, 'Train', { category: 'cargo', crew: 3 });
    await prepare(source, ['salvo_router']);
    const escorts = [];
    for (let i = 0; i < 4; i++) {
      const v = await s.ship(b, 'Screen ' + i);
      await s.npc(b, v, 'ship', 'pilot');
      await pool.query("UPDATE ships SET combat_posture='escort',combat_evade=false WHERE id=$1", [v]);
      escorts.push(v);
    }
    await start([source], cargo);
    const w = (await board()).battles![0]!,
      defense = (await board(b)).battles![0]!;
    expect(w.targets).toHaveLength(5);
    const active = defense.ready!;
    await s.order(b, turn(active, w.id, 1, 'escort'));
    await s.order(a, turn(source, w.id, 1, 'spread', cargo, true));
    await s.nextRound(source);
    expect((await read(active))!.hull_hp).toBe(174);
    expect((await combatReports(pool, a)).find((r) => r.round === 1)?.hits).toHaveLength(2);
    await s.nextRound(source);
    const next = (await combatReports(pool, a)).find((r) => r.round === 2)!;
    expect(next.hits.filter((h) => h.source === 'Split')).toHaveLength(5);
    const defender = next.hits.find((h) => h.target === 'Split')!;
    expect(defender.replay?.returnDamage).toBe(6);
    expect(next.hits.find((h) => h.target === defender.source)?.replay?.returnDamage).toBe(30);
  });
  it('shows two simultaneous theaters to their captain and a local gun to the planet owner', async () => {
    const { site: s, a, b, third, start, board } = await arena();
    const site = await s.planet(third);
    const u = await s.unit(third, site, 'turret_light', 1, true);
    const one = await s.ship(a, 'Sky');
    const target = await s.ship(b, 'Road');
    const two = await s.ship(a, 'Rain', { hover: site });
    await start([one], target);
    await s.order(a, { action: 'raid', bodyId: site, shipIds: [two] });
    const own = (await board()).battles!;
    expect(own.map((w) => w.mode).sort()).toEqual(['duel', 'raid']);
    expect(own.find((w) => w.mode === 'raid')?.ground).toEqual([]);
    expect((await board(b)).battles?.map((w) => w.mode)).toEqual(['duel']);
    const local = (await board(third)).battles!;
    expect(local).toHaveLength(1);
    expect(local[0]?.ground[0]?.id).toBe(u);
    expect(local[0]?.ships).toEqual([]);
    expect(local[0]?.contacts).toEqual([two]);
  });
});
