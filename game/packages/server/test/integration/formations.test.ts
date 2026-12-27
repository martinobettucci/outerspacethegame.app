/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/GAME_BOOK.md §6/§12 | docs/DAT.md §14.90 | docs/SCHEMA.md §116 */
/** @verifies docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 */
/** @verifies docs/BACKLOG.md#O2-34 | docs/COMBAT.md §19 | docs/FLIGHT.md §26 | docs/DAT.md §14.42 | docs/MANUAL_PLAN.md §10.42 */
/** @verifies docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
/** @spec docs/BACKLOG.md#O2-33 | docs/FLIGHT.md §25 | docs/COMBAT.md §§14–15 | docs/SCHEMA.md §092 | docs/DAT.md §14.38 | docs/DESIGN_SYSTEM_APP.md §14.62 | docs/MANUAL_PLAN.md §10.39 */
import type { ExpeditionDraft, ExpeditionWing, Objective } from '@atg/shared';
import { engineTravel, FLEET_REVIEW_MS } from '@atg/shared';
import { config } from '../../src/config.js';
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
/** The first tank takes its trip only. The second one takes what is left of ten units. */
const trip = 4 * engineTravel('civil', 'cold').burn;
const shares = [trip, 10 - trip].map((u) => expect.closeTo(u, 9));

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
describe('Formation command, signing and physical departures', () => {
  it('excludes a second command, changes the leader, rejects a stale revision and preserves the next officer on transfer or loss', async () => {
    const { s, me, them, wing } = await base();
    const a = await s.ship(me, 'Crown'),
      b = await s.ship(me, 'Meteor'),
      c = await s.ship(me, 'Xenon'),
      other = await s.ship(them, 'Moon');
    const group = await wing([a, b, c]);
    await expect(wing([b])).rejects.toMatchObject({ code: 'not_available' });
    await expect(wing([a, a])).rejects.toMatchObject({ code: 'not_available' });
    await expect(wing([other])).rejects.toMatchObject({ code: 'not_found' });
    await expect(dissolveFleet(pool, them, group)).rejects.toBeTruthy();
    const next = await organizeFleet(pool, me, { current: group, name: 'Gemini', members: [b, a, c] });
    expect(next.revision).toBeGreaterThan(group.revision);
    await expect(dissolveFleet(pool, me, group)).rejects.toBeTruthy();
    await pool.query('UPDATE ships SET owner_id=$1 WHERE id=$2', [them, b]);
    expect((await fleetRegister(pool, me))[0]!.members).toEqual([a, c]);
    expect(await fleetRegister(pool, them)).toEqual([]);
    await pool.query('DELETE FROM ships WHERE id=$1', [a]);
    const [last] = await fleetRegister(pool, me);
    expect(last!.members).toEqual([c]);
    await dissolveFleet(pool, me, last!);
    expect(await fleetRegister(pool, me)).toEqual([]);
  });
  it('keeps individual fuel costs and one arrival for a probe and a freighter, even if split in transit', async () => {
    const { s, me, read, wing, dispatch, arrive, muster, log } = await base();
    const scout = await s.ship(me, 'Finch', { category: 'probe' }),
      slow = await s.ship(me, 'Ox', { category: 'cargo', crew: 3 });
    const group = await wing([scout, slow]);
    const flight = await dispatch({ group });
    expect(flight.cost.charges).toHaveLength(2);
    expect(flight.cost.speed).toBe(flight.cost.charges.find((p) => p.id === slow)!.speed);
    const a = (await read(scout))!,
      b = (await read(slow))!;
    expect(a.arrives_at).toEqual(b.arrives_at);
    expect(a.fuel.cold).toBeCloseTo(50 - 0.05 * 8);
    expect(a.fuel.cold).toBeGreaterThan(b.fuel.cold);
    expect(a.status).toBe('transit');
    await dissolveFleet(pool, me, group);
    expect((await read(scout))!.arrives_at).toEqual(a.arrives_at);
    await arrive(scout);
    await arrive(slow);
    const event = await muster(flight.id);
    await s.apply(event);
    expect((await log(flight.id))!.outcome).toBe('arrived');
    expect((await read(scout))!.x).toBe(s.x + 8);
    expect((await read(slow))!.x).toBe(s.x + 8);
    expect((await read(slow))!.fuel.cold).toBeCloseTo(b.fuel.cold);
  });
  it('prevents a changed point, changed speed, old review, foreign caller or replay from spending twice', async () => {
    const { s, me, spy, read, plot, point } = await base();
    const probe = await s.ship(me, 'Vigil', { category: 'probe' });
    const first = await plot({ solo: probe });
    const second = await plot({ solo: probe });
    await expect(first.confirm()).rejects.toBeTruthy();
    await expect(
      sendExpedition(pool, spy, second.draft, second.cost.signature, s.now),
    ).rejects.toBeTruthy();
    await expect(
      sendExpedition(pool, me, { ...second.draft, goal: point(10) }, second.cost.signature, s.now),
    ).rejects.toBeTruthy();
    await expect(second.confirm(s.now + FLEET_REVIEW_MS)).rejects.toBeTruthy();
    expect((await read(probe))!.status).toBe('idle');
    const [left, right] = await Promise.allSettled([second.confirm(), second.confirm()]);
    expect([left, right].filter((t) => t.status === 'fulfilled')).toHaveLength(1);
    expect((await read(probe))!.fuel.cold).toBeCloseTo(49.6);
    expect(
      await s.count("SELECT FROM events WHERE kind='ship_arrival' AND payload->>'shipId'=$1", [probe]),
    ).toBe(1);
    const ship = await s.ship(me, 'Fleet');
    const third = await plot({ solo: ship });
    await pool.query("UPDATE ships SET upgrades='{\u0022engine\u0022:2}' WHERE id=$1", [ship]);
    await expect(third.confirm()).rejects.toBeTruthy();
    expect((await read(ship))!.status).toBe('idle');
  });
  it('commits nothing when the last ship has too little food or no fuel or comes from another position', async () => {
    const { s, me, plot, read, wing } = await base();
    const a = await s.ship(me, 'One'),
      b = await s.ship(me, 'Two');
    const group = await wing([a, b]);
    const order = await plot({ group });
    await pool.query('UPDATE ships SET survival=$1 WHERE id=$2', [{ food_2: 0.000001, water: 50 }, b]);
    await expect(order.confirm()).rejects.toThrow(/Two/);
    await pool.query('UPDATE ships SET survival=$1,fuel=$2 WHERE id=$3', [
      { food_2: 20, water: 20 },
      { cold: 0.00001 },
      b,
    ]);
    await expect(order.confirm()).rejects.toThrow(/Two/);
    await pool.query('UPDATE ships SET x=x+1 WHERE id=$1', [b]);
    await expect(order.confirm()).rejects.toThrow();
    expect((await read(a))!.fuel.cold).toBe(50);
    expect((await read(a))!.status).toBe('idle');
    expect(
      await s.count(
        "SELECT FROM events WHERE kind='ship_arrival' AND payload->>'shipId'=ANY($1::text[])",
        [[a, b]],
      ),
    ).toBe(0);
  });
  it('caps each top-up at the signed allocation even on a growing berth', async () => {
    const { s, me, read, wing, plot, point } = await base();
    const world = await s.planet(me);
    await s.stock(world, 'fuel_cold', 10);
    const members = [
      await s.ship(me, 'Sea', { dock: world, fuel: 0 }),
      await s.ship(me, 'Coast', { dock: world, fuel: 0 }),
    ];
    const group = await wing(members);
    const bill = await plot({ group }, point(10));
    expect(bill.cost.charges.map((r) => r.loaded).sort()).toEqual(shares);
    await pool.query(
      "UPDATE planet_stock SET amount_t=amount_t+1 WHERE body_id=$1 AND resource='fuel_cold'",
      [world],
    );
    await bill.confirm(s.now + 1);
    for (const entry of bill.cost.charges)
      expect((await read(entry.id))!.fuel.cold).toBeCloseTo(entry.loaded - entry.consumed);
    expect(
      Number(
        (await s.row("SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource='fuel_cold'", [
          world,
        ]))!.amount_t,
      ),
    ).toBeCloseTo(1);
  });
  it('keeps the same lock order when a new review competes with the prior departure', async () => {
    for (const reverse of [false, true]) {
      const { s, me, wing, plot, point } = await base();
      const a = await s.ship(me, 'First'),
        b = await s.ship(me, 'Second');
      const group = await wing([a, b]);
      const old = await plot({ group }, point(10));
      const launch = () => old.confirm();
      const inspect = () => plot({ group }, point(7));
      const result = await Promise.allSettled(reverse ? [launch(), inspect()] : [inspect(), launch()]);
      expect(result.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      for (const r of result) if (r.status === 'rejected') expect(r.reason.code).toBe('not_available');
      expect(await s.count('SELECT FROM fleet_expeditions WHERE owner_id=$1', [me])).toBeLessThanOrEqual(
        1,
      );
      expect(
        await s.count("SELECT FROM ships WHERE id=ANY($1::uuid[]) AND status='transit'", [[a, b]]),
      ).not.toBe(1);
    }
  });
  it('sets aside later bills at a common berth instead of letting the first tank take all', async () => {
    const { s, me, read, wing, dispatch, point } = await base();
    const world = await s.planet(me);
    await s.stock(world, 'fuel_cold', 10);
    const a = await s.ship(me, 'North', { dock: world, fuel: 0 }),
      b = await s.ship(me, 'South', { dock: world, fuel: 0 });
    const group = await wing([a, b]);
    const flight = await dispatch({ group }, point(10));
    expect(flight.cost.charges.map((r) => r.loaded).sort()).toEqual(shares);
    expect((await read(a))!.fuel.cold + (await read(b))!.fuel.cold).toBeCloseTo(10 - 2 * trip);
    expect(
      (await s.row("SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource='fuel_cold'", [
        world,
      ]))!.amount_t,
    ).toBeCloseTo(0);
  });
});
