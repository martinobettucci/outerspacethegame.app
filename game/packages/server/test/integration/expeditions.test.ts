/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @verifies docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @verifies docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 */
/** @verifies docs/BACKLOG.md#O2-34 | docs/COMBAT.md §19 | docs/FLIGHT.md §26 | docs/DAT.md §14.42 | docs/MANUAL_PLAN.md §10.42 */
/** @verifies docs/BACKLOG.md#O4-7 | docs/BACKLOG.md#O4-8 | docs/COMBAT.md §18 | docs/SCHEMA.md §094 | docs/DAT.md §14.41 | docs/DESIGN_SYSTEM_APP.md §14.64 | docs/MANUAL_PLAN.md §10.41 */
/** @verifies docs/BACKLOG.md#O4-6 | docs/COMBAT.md §16 | docs/SCHEMA.md §093 | docs/DAT.md §14.39 | docs/DESIGN_SYSTEM_APP.md §14.63 | docs/MANUAL_PLAN.md §10.40 */
/** @verifies docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
/** @spec docs/BACKLOG.md#O2-33 | docs/FLIGHT.md §25 | docs/COMBAT.md §§14–15 | docs/SCHEMA.md §092 | docs/DAT.md §14.38 | docs/DESIGN_SYSTEM_APP.md §14.62 | docs/MANUAL_PLAN.md §10.39 */
import type { ExpeditionDraft, ExpeditionWing, Objective } from '@atg/shared';
import { engineTravel, FLEET_REVIEW_MS } from '@atg/shared';
import { config } from '../../src/config.js';
import { revokeChart } from '../../src/services/diplomacyCharts.js';
import { assignBuildingPost } from '../../src/services/buildingPosts.js';
import { orderTransaction } from '../../src/services/orderTransaction.js';
import { recomputePlanetRates } from '../../src/sim/rebase.js';
import { reviewFlight } from '../../src/services/fleetTravel.js';
import { sendExpedition, stopPursuit } from '../../src/services/expeditions.js';
import {
  fleetDesk,
  fleetRegister,
  organizeFleet,
  dissolveFleet,
  missionLog,
} from '../../src/services/formations.js';
import { roundMs } from '../../src/services/combatOrders.js';
import { afterAll, beforeAll, describe, it, expect } from 'vitest';
import type pg from 'pg';
import { combatBoard } from '../../src/services/combatIntel.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;
beforeAll(async () => {
  pool = await createTestPool();
});
afterAll(() => pool.end());

async function base() {
  const s = new CombatSite(pool),
    me = await s.player('Neris'),
    them = await s.player('Nova'),
    spy = await s.player('Skipper');
  const read = (id: string) => s.row('SELECT * FROM ships WHERE id=$1', [id]);
  const log = (id: string) => s.row('SELECT * FROM fleet_expeditions WHERE id=$1', [id]);
  const point = (dx = 8): Objective => ({ kind: 'point', x: s.x + dx, y: s.y });
  const wing = (members: string[]) => organizeFleet(pool, me, { name: 'Carina', members });
  const plot = async (wing: ExpeditionWing, goal: Objective = point(), at = s.now) => {
    const draft: ExpeditionDraft = { wing, goal };
    const cost = await reviewFlight(pool, me, draft, at);
    const confirm = (when = at) => sendExpedition(pool, me, draft, cost.signature, when);
    return { draft, cost, confirm };
  };
  const dispatch = async (wing: ExpeditionWing, goal: Objective = point(), at = s.now) => {
    const plan = await plot(wing, goal, at);
    return { ...plan, ...(await plan.confirm(at)) };
  };
  const muster = (id: string, leg = 1) => s.edge('fleet_muster', { id, leg });
  const arrive = (id: string) => s.edge('ship_arrival', { shipId: id });
  const intercept = async (dx = 0) => {
    const left = await s.ship(me, 'Runner', { dx }),
      right = await s.ship(them, 'Quartz', { dx: dx + 0.5 });
    await s.order(them, { action: 'attack', shipIds: [right], targetId: left });
    const picture = await combatBoard(pool, me, s.now);
    const id = picture.battles![0]!.id;
    const mark = picture.contacts.find((v) => v.id === right)!.hostile!.sightingId;
    return { left, right, id, mark };
  };
  return { s, me, them, spy, read, log, point, wing, plot, dispatch, muster, arrive, intercept };
}
describe('Timed relief and a separate vengeance order', () => {
  it('commits to the exact hostile in a crowded duel without accepting the first match', async () => {
    const { s, me, them, dispatch } = await base();
    const guard = await s.ship(me, 'Watcher');
    const enemies = [await s.ship(them, 'Starboard'), await s.ship(them, 'Port')].sort();
    await s.order(them, { action: 'attack', shipIds: enemies, targetId: guard });
    const board = await combatBoard(pool, me, s.now);
    const target = enemies[1]!;
    const mark = board.contacts.find((c) => c.id === target)!.hostile!;
    const hunter = await s.ship(me, 'Admiral');
    const sent = await dispatch(
      { solo: hunter },
      { kind: 'vengeance', sightingId: mark.sightingId, reserve: 2, extraPc: 4 },
    );
    expect(sent.result).toBe('engaged');
    expect(
      (await s.row('SELECT focus_ship_id FROM combat_participants WHERE ship_id=$1', [hunter]))!
        .focus_ship_id,
    ).toBe(target);
    expect((await fleetDesk(pool, me, s.now)).missions.find((m) => m.id === sent.id)!.battleId).toBe(
      board.battles![0]!.id,
    );
  });
  it('does not replace a marked victim destroyed by the exact volley where the chase would join', async () => {
    const { s, me, them, plot } = await base();
    const guard = await s.ship(me, 'Watcher');
    const target = await s.ship(them, 'Weak', { hp: 1 });
    const other = await s.ship(them, 'Fresh');
    await s.order(them, { action: 'attack', shipIds: [target, other], targetId: guard });
    const board = await combatBoard(pool, me, s.now);
    const sightingId = board.contacts.find((c) => c.id === target)!.hostile!.sightingId;
    const hunter = await s.ship(me, 'Seeker');
    const due = board.battles![0]!.nextAt;
    // Explicit aim makes the loss independent of UUID ordering in the attacking group.
    await s.order(me, {
      action: 'tactic',
      shipId: guard,
      engagementId: board.battles![0]!.id,
      round: 1,
      tactic: 'battery',
      targetId: target,
    });
    const order = await plot(
      { solo: hunter },
      { kind: 'vengeance', sightingId, reserve: 2, extraPc: 4 },
      due - 1,
    );
    await expect(order.confirm(due)).rejects.toBeTruthy();
    await s.nextRound(guard);
    expect(await s.row('SELECT id FROM ships WHERE id=$1', [target])).toBeUndefined();
    expect(await s.count('SELECT FROM combat_participants WHERE ship_id=$1', [hunter])).toBe(0);
    expect((await combatBoard(pool, me, due)).battles![0]!.contacts).toEqual([other]);
  });
  it('refuses inserting a direct strike or surface attack into a turn already due', async () => {
    for (const ground of [true, false]) {
      const { s, me, them } = await base();
      const site = await s.planet(me);
      const defender = await s.ship(me, 'Defender');
      const original = await s.ship(them, 'First', { hover: site });
      if (ground) await s.unit(me, site, 'turret_light', 1, true);
      const attack = (id: string) =>
        ground
          ? { action: 'raid' as const, bodyId: site, shipIds: [id] }
          : { action: 'attack' as const, shipIds: [id], targetId: defender };
      await s.order(them, attack(original));
      const second = await s.ship(them, 'Second', { hover: site });
      const { nextAt } = (await combatBoard(pool, them, s.now)).battles![0]!;
      for (const when of [nextAt, nextAt + 1])
        await expect(s.order(them, attack(second), when)).rejects.toMatchObject({ code: 'not_available' });
      await s.nextRound(original);
      await s.order(them, attack(second), nextAt);
      expect(
        (await s.row('SELECT joined_round FROM combat_participants WHERE ship_id=$1', [second]))!
          .joined_round,
      ).toBe(1);
    }
  });
  it('lets a defender reach a threatened battery without changing the atmospheric turn or landing', async () => {
    const { s, me, them, dispatch, read } = await base();
    const bodyId = await s.planet(me);
    const gun = await s.unit(me, bodyId, 'turret_light', 1, true);
    const raider = await s.ship(them, 'Sparrow', { hover: bodyId });
    await s.order(them, { action: 'raid', bodyId, shipIds: [raider] });
    const board = async (when = s.now) => (await combatBoard(pool, me, when)).battles![0]!;
    const opening = await board();
    expect(opening.ground).toMatchObject([{ id: gun, ready: true }]);
    const reserve = await s.ship(me, 'Alcyone', { hover: bodyId });
    const order = await dispatch({ solo: reserve }, { kind: 'relief', battleId: opening.id });
    expect(order.result).toBe('joined');
    const after = await board();
    expect(after.nextAt).toBe(opening.nextAt);
    expect(after.ground).toMatchObject([{ id: gun, ready: true }]);
    expect(after.ships).toEqual([reserve]);
    expect(after.airTurn).toBeUndefined();
    await s.nextRound(raider);
    const upcoming = await board(after.nextAt);
    expect(upcoming.airTurn).toBe(reserve);
    expect(upcoming.ground.every((g) => !g.ready)).toBe(true);
    expect((await read(reserve))!.status).toBe('hovering');
  });
  it('joins two existing formations in one command without a free shot, a new engagement or a new deadline', async () => {
    const { s, me, spy, intercept, dispatch, plot, wing } = await base();
    const { left, right, id } = await intercept();
    const blue = await wing([left]);
    const [r, t] = [await s.ship(me, 'Second'), await s.ship(me, 'Third')];
    const support = await organizeFleet(pool, me, { name: 'Lynx', members: [r, t] });
    const goal = { kind: 'relief' as const, battleId: id };
    const foreign = await s.ship(spy, 'Enemy');
    await expect(reviewFlight(pool, spy, { wing: { solo: foreign }, goal }, s.now)).rejects.toBeTruthy();
    const before = await combatBoard(pool, me, s.now);
    await s.npc(me, left, 'ship', 'pilot');
    await s.order(me, {
      action: 'tactic',
      shipId: left,
      engagementId: id,
      round: 1,
      tactic: 'evade',
      targetId: right,
    });
    const result = await dispatch({ group: support }, goal);
    expect(result.result).toBe('joined');
    expect(result.cost.instant).toBe(true);
    const { battles } = await combatBoard(pool, me, s.now);
    expect(battles).toHaveLength(1);
    const after = battles![0]!;
    expect(after.id).toBe(id);
    expect(after.ready).toBe(left);
    expect(
      await s.count('SELECT FROM combat_participants WHERE engagement_id=$1 AND entry_cohort=1', [id]),
    ).toBe(2);
    expect(
      await s.count('SELECT FROM combat_participants WHERE engagement_id=$1 AND entry_cohort=0', [id]),
    ).toBe(2);
    expect(after.nextAt).toBe(before.battles![0]!.nextAt);
    expect(after.formations?.map((v) => v.id).sort()).toEqual([blue.id, support.id].sort());
    expect(after.ships.sort()).toEqual([r, t, left].sort());
    await s.nextRound(left);
    const next = (await combatBoard(pool, me, after.nextAt)).battles![0]!;
    expect(next.last?.hits).toHaveLength(2);
    expect(next.last?.hits.some((h) => h.action?.tactic === 'evade')).toBe(true);
    expect([r, t]).toContain(next.ready);
    expect(
      await s.count(
        "SELECT FROM combat_participants WHERE engagement_id=$1 AND side='defense' AND fired_round=1",
        [id],
      ),
    ).toBe(1);
    await expect(plot({ group: support }, goal, after.nextAt)).rejects.toThrow();
  });
  it('keeps ship arrival and a coincident volley in causal order, even on reversed event delivery', async () => {
    const { s, me, intercept, dispatch, arrive, muster, log } = await base();
    const world = await s.planet(me, { dx: -0.01 });
    const reserve = await s.ship(me, 'Lift', { dock: world, dx: -0.01 });
    const { id, left } = await intercept();
    const result = await dispatch({ solo: reserve }, { kind: 'relief', battleId: id });
    const convoy = (await combatBoard(pool, me, s.now)).battles![0]!;
    expect(convoy.relief).toEqual([{ id: result.id, name: 'Lift', dueAt: result.arrivesAt }]);
    expect(result.cost.firstShot!).toBeGreaterThan(result.arrivesAt);
    // A previous exchange can schedule the next round after the physical
    // arrival is already queued. Both queues now have the same timestamp.
    await pool.query('UPDATE combat_engagements SET next_at=$1 WHERE id=$2', [
      new Date(result.arrivesAt),
      id,
    ]);
    await pool.query("UPDATE events SET due_at=$1 WHERE kind='combat_round' AND payload->>'id'=$2", [
      new Date(result.arrivesAt),
      id,
    ]);
    const volley = await s.edge('combat_round', { id }, false);
    await arrive(reserve);
    const receipt = await muster(result.id);
    await s.apply(volley);
    await s.apply(receipt);
    expect((await log(result.id))!.outcome).toBe('joined');
    const picked = await s.row(
      'SELECT joined_round,fired_round FROM combat_participants WHERE ship_id=$1',
      [reserve],
    );
    expect(picked).toEqual({ joined_round: 1, fired_round: null });
    expect(
      (await s.row('SELECT fired_round FROM combat_participants WHERE ship_id=$1', [left]))!.fired_round,
    ).toBe(1);
    const battle = (await combatBoard(pool, me, result.arrivesAt)).battles![0]!;
    expect(battle.round).toBe(1);
    expect(battle.nextAt).toBe(result.arrivesAt + roundMs());
  });
  it('arrives too late, keeps the known assailant, then requires explicit vengeance', async () => {
    const { s, me, intercept, dispatch, log, arrive, muster } = await base();
    const reserve = await s.ship(me, 'Help', { dx: 8 });
    const { id, left, mark, right } = await intercept();
    const relief = await dispatch({ solo: reserve }, { kind: 'relief', battleId: id });
    await pool.query('UPDATE ships SET hull_hp=1 WHERE id=$1', [left]);
    await s.nextRound(left);
    await arrive(reserve);
    await muster(relief.id);
    expect((await log(relief.id))!.outcome).toBe('late');
    const desk = await fleetDesk(pool, me, relief.arrivesAt);
    expect(desk.battles).toHaveLength(0);
    expect(desk.contacts[0]?.hostile?.sightingId).toBe(mark);
    const chase = await dispatch(
      { solo: reserve },
      { kind: 'vengeance', sightingId: mark, reserve: 2, extraPc: 8 },
      relief.arrivesAt,
    );
    expect(chase.result).toBe('engaged');
    const next = (await combatBoard(pool, me, chase.arrivesAt)).battles![0]!;
    expect(next.id).not.toBe(id);
    expect(next.ships).toEqual([reserve]);
    expect(next.contacts).toEqual([right]);
    const receipt = async () =>
      (await fleetDesk(pool, me, chase.arrivesAt)).missions.find((m) => m.id === chase.id)!;
    expect(await receipt()).toMatchObject({ result: 'engaged', battleId: next.id });
    expect((await missionLog(pool, me, [])).find((m) => m.id === chase.id)).not.toHaveProperty('battleId');
    await pool.query('DELETE FROM combat_engagements WHERE id=$1', [next.id]);
    expect(await receipt()).not.toHaveProperty('battleId');
    expect((await log(chase.id))!.joined_engagement_id).toBeNull();
  });
});
async function prey() {
  const api = await base();
  const { s, me, intercept, dispatch } = api;
  const scout = await s.ship(me, 'Hunter', { dx: -10 });
  const { left, right, mark } = await intercept();
  await pool.query('UPDATE ships SET hull_hp=1 WHERE id=$1', [left]);
  const first = await s.nextRound(left);
  const now = first.dueAt.getTime();
  const goal = { kind: 'vengeance' as const, sightingId: mark, reserve: 3, extraPc: 14 };
  const track = (extraPc = 14) => dispatch({ solo: scout }, { ...goal, extraPc }, now);
  return { ...api, scout, right, mark, now, goal, track };
}
describe('Paid pursuit under the last scanner', () => {
  it('stops a pursuit at the instant a borrowed telescope loses the extra range of its holder', async () => {
    const { s, me, spy, right, now, track, log } = await prey();
    // The target is 265 pc from the lens. With a full crew its horizon
    // goes from 260 pc to 274.4 pc, enough to see the target only on duty.
    const world = await s.planet(spy, { dx: 281 });
    const telescope = await s.building(world, 'telescope', 1);
    await s.stock(world, 'water', 10);
    await s.stock(world, 'food_1', 10);
    const person = await s.row(
      `INSERT INTO npcs(owner_id,gender,face,people,role,rarity,stat_rolls)
       VALUES($1,'she',1,'human','scientist','rare',$2) RETURNING id`, [spy, { intel_bonus: 0.18 }]);
    await pool.query(`INSERT INTO planet_shares(giver_id,guest_id,body_id,kind,telescope_id)
      VALUES($1,$2,$3,'telescope',$4)`, [spy, me, world, telescope]);
    await pool.query('UPDATE ships SET x=$2 WHERE id=$1', [right, s.x + 16]);
    const seen = async () => (await combatBoard(pool, me, now)).contacts.some((contact) => contact.id === right);
    expect(await seen()).toBe(false);
    await assignBuildingPost(pool, spy, world, telescope, person!.id, now);
    expect(await seen()).toBe(true);
    const chase = await track();
    expect(chase.result).toBe('flying');
    await s.stock(world, 'water', 0);
    await orderTransaction(pool, (c) => recomputePlanetRates(c, world, now + 1));
    expect((await log(chase.id))!.outcome).toBe('lost');
  });

  it('loses the chase on revocation of the last borrowed scope even if re-granted before arrival', async () => {
    const { s, me, spy, right, scout, now, track, arrive, muster, read, log } = await prey();
    const site = await s.planet(spy, { dx: 16 });
    const telescope = await s.building(site, 'telescope', 1);
    const share = async () =>
      await s.row(
        `INSERT INTO planet_shares(giver_id,guest_id,body_id,kind,telescope_id)
      VALUES($1,$2,$3,'telescope',$4) RETURNING id`,
        [spy, me, site, telescope],
      );
    const grant = (await share())!;
    await pool.query('UPDATE ships SET x=$2 WHERE id=$1', [right, s.x + 16]);
    const source = (await combatBoard(pool, me, now)).contacts.find((c) => c.id === right)!;
    expect(source.hostile?.radar).toEqual({ planet: true });
    const raid = await track();
    expect(raid.result).toBe('flying');
    const paid = (await read(scout))!.fuel;
    await revokeChart(pool, spy, grant.id, now + 1);
    expect((await log(raid.id))!.outcome).toBe('lost');
    expect((await combatBoard(pool, me, now + 1)).contacts.find((s) => s.id === right)).toBeUndefined();
    await share();
    expect(
      (await combatBoard(pool, me, now + 2)).contacts.find((s) => s.id === right)?.hostile,
    ).toBeDefined();
    await arrive(scout);
    await muster(raid.id);
    expect((await log(raid.id))!.outcome).toBe('lost');
    expect((await read(scout))!.fuel).toEqual(paid);
    expect(await s.count('SELECT FROM combat_participants WHERE ship_id=$1', [scout])).toBe(0);
  });
  it('follows a newly observed position, debits each leg once and ignores stale receipts', async () => {
    const { s, scout, me, right, track, arrive, muster, read, log } = await prey();
    const mission = await track();
    expect(mission.result).toBe('flying');
    await pool.query('UPDATE ships SET x=x+6 WHERE id=$1', [right]);
    const first = await arrive(scout);
    const sign = await muster(mission.id);
    const second = (await read(scout))!;
    expect(second.status).toBe('transit');
    expect(second.dest_x).toBe(s.x + 6.5);
    expect(second.fuel.cold).toBeCloseTo(50 - 0.4 * 16.5 * engineTravel('civil', 'cold').burn);
    expect((await log(mission.id))!.remaining_pc).toBeCloseTo(8);
    await s.apply(first);
    await s.apply(sign);
    expect((await read(scout))!.fuel.cold).toBeCloseTo(second.fuel.cold);
    expect((await read(scout))!.status).toBe('transit');
    await arrive(scout);
    await muster(mission.id, 2);
    expect((await log(mission.id))!.outcome).toBe('engaged');
    expect((await combatBoard(pool, me, second.arrives_at.getTime())).battles![0]?.contacts).toEqual([
      right,
    ]);
  });
  it('cuts the pursuit but not the paid movement for a manual stop or depleted approved distance', async () => {
    for (const stop of [false, true]) {
      const { s, me, spy, scout, right, arrive, muster, track, read, log } = await prey();
      const active = await track(4);
      await pool.query('UPDATE ships SET x=x+6 WHERE id=$1', [right]);
      if (stop) {
        await expect(stopPursuit(pool, spy, active.id)).rejects.toBeTruthy();
        await stopPursuit(pool, me, active.id);
      }
      await arrive(scout);
      await muster(active.id);
      const at = (await read(scout))!;
      expect(at.status).toBe('idle');
      expect(at.x).toBe(s.x + 0.5);
      expect(at.fuel.cold).toBeCloseTo(50 - 0.4 * 10.5 * engineTravel('civil', 'cold').burn);
      expect((await log(active.id))!.outcome).toBe(stop ? 'stopped' : 'reserve');
    }
  });
  it('loses the mark between two sightings even if the contact returns before the paid leg ends', async () => {
    const { s, me, scout, right, arrive, muster, track, read, log, now, goal } = await prey();
    // The observed ship leaves at once for the other end of the field.
    await pool.query(
      `UPDATE ships SET status='transit',origin_x=x,origin_y=y,dest_x=x+30,dest_y=y,departed_at=$1,arrives_at=$2
     WHERE id=$3`,
      [new Date(now), new Date(now + 10000), right],
    );
    const active = await track();
    const edge = await s.edge('pursuit_scan', { id: active.id });
    expect(edge.dueAt.getTime()).toBeLessThan(active.arrivesAt);
    expect((await log(active.id))!.outcome).toBe('lost');
    expect((await fleetDesk(pool, me, edge.dueAt.getTime())).contacts).toEqual([]);
    await pool.query(
      "UPDATE ships SET status='idle',x=$1,departed_at=NULL,arrives_at=NULL,dest_x=NULL,dest_y=NULL WHERE id=$2",
      [s.x + 2, right],
    );
    await arrive(scout);
    await muster(active.id);
    const desk = await fleetDesk(pool, me, active.arrivesAt);
    expect(desk.contacts[0]?.hostile?.sightingId).toBe(goal.sightingId);
    expect(desk.battles).toHaveLength(0);
    expect((await read(scout))!.status).toBe('idle');
  });
  it('never grants an observer a second owners pursuit or opens fire across peace', async () => {
    const { s, me, spy, scout, them, goal, track, muster, arrive, log, now } = await prey();
    const bystander = await s.ship(spy, 'Kite');
    await expect(reviewFlight(pool, spy, { wing: { solo: bystander }, goal }, now)).rejects.toBeTruthy();
    const active = await track();
    await pool.query(
      'DELETE FROM hostilities WHERE player_a=LEAST($1::uuid,$2::uuid) AND player_b=GREATEST($1::uuid,$2::uuid)',
      [me, them],
    );
    await arrive(scout);
    await muster(active.id);
    expect((await log(active.id))!.outcome).toBe('refused');
    expect((await combatBoard(pool, me, active.arrivesAt)).battles).toHaveLength(0);
  });
});
