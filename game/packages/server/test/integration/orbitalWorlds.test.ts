/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O1-69 | docs/BROADCAST.md §7.1 | docs/DAT.md §14.109 */
/** @verifies docs/BACKLOG.md#O5-24 | docs/OPTIONAL_SERVICES.md §7.7 | docs/SCHEMA.md §123 | docs/DAT.md §14.103 */
/** @verifies docs/BACKLOG.md#O5-21 | docs/ARTIFICIAL_WORLDS.md §2/§3 */
/** @verifies docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §6 | docs/FLIGHT.md §8/§9 | docs/DAT.md §14.11 | docs/DESIGN_SYSTEM_APP.md §14.27 | docs/MANUAL_PLAN.md §10.5 */
import { baseHandlers } from '../../src/sim/handlers.js';
import { moveShip } from '../../src/services/ships.js';
/** @verifies docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–5 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import type pg from 'pg';
import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import {
  blankHabitat,
  COLONIZER_ITEM_KEY,
  driftQuote,
  habitatManifest,
  type HabitatLaunch,
  type OrbitalContribution,
  type Plot,
  outstanding,
  HABITAT,
} from '@atg/shared';
import { createTestPool } from './helpers.js';
import { CombatSite } from './combatFixtures.js';
import { deliverHabitat, launchHabitat } from '../../src/services/orbitalWorlds.js';
import { moveHabitat } from '../../src/services/orbitalDrive.js';
import { traverseStargate } from '../../src/services/stargates.js';
import { placeBuilding, planetDetail, retoolBuilding } from '../../src/services/planets.js';
import { config } from '../../src/config.js';
let pool: pg.Pool;
beforeAll(async () => {
  pool = await createTestPool();
});
afterAll(async () => {
  await pool.end();
});
function days(d: number) {
  return Math.ceil((d * 86400000) / config.TIME_SCALE);
}
async function yard() {
  const s = new CombatSite(pool),
    a = await s.player(),
    b = await s.player('visitor');
  const w = await s.planet(a),
    buildingId = await s.building(w, 'artificial_planet_yard');
  await s.npc(a, w, 'planet', 'engineer');
  await pool.query("INSERT INTO tech_unlocks(body_id,node_key) VALUES($1,'artificial_planet_yard')", [w]);
  await s.stock(w, 'steel_h', 15000);
  await s.stock(w, 'fuel_cells', 8200);
  await s.stock(w, 'crystal_temperate', 2000);
  await s.stock(w, 'water', 500);
  await s.stock(w, 'food_1', 20);
  await s.stock(w, 'food_2', 500);
  await pool.query('INSERT INTO planet_items(body_id,item_key) SELECT $1,$2 FROM generate_series(1,10)', [
    w,
    COLONIZER_ITEM_KEY,
  ]);
  const f = blankHabitat();
  const offer: OrbitalContribution = {
    buildingId,
    id: null,
    revision: 0,
    delivery: { ...f.total },
    total: f.total,
  };
  const deliver = (order = offer) => deliverHabitat(pool, a, w, order, s.now);
  return { s, a, b, w, buildingId, offer, deliver };
}
async function ready() {
  const x = await yard();
  const { s, a, w, buildingId, deliver } = x;
  const receipt = await deliver();
  const at = Date.parse(receipt.readyAt!);
  expect(receipt.assembling).toBe(true);
  for (let i = 0; i < receipt.total.cores; i++) await s.edge('work_step', { bodyId: w, projectId: receipt.id });
  expect(await s.count("SELECT FROM works WHERE kind='habitat' AND body_id=$1", [w])).toBe(0);
  // Keep the launch test independent of the meals of the assembly days.
  await s.stock(w, 'water', 500);
  await s.stock(w, 'food_1', 20);
  await s.stock(w, 'food_2', 500);
  await pool.query("UPDATE planet_stock SET as_of=$2 WHERE body_id=$1 AND resource IN ('water','food_1','food_2')", [w, new Date(at)]);
  const cabin = habitatManifest(
    { children: 350, actives: 4530, seniors: 120 },
    { food_1: 100, water: 100, fuel_cells: 200 },
    'temperate',
  );
  const proposal: HabitatLaunch = {
    buildingId,
    id: receipt.id!,
    name: 'Telamon',
    x: s.x + 20,
    y: s.y,
    residents: cabin.residents,
  };
  const launch = (offer = proposal, now = at) => launchHabitat(pool, a, w, offer, now);
  return { ...x, at, launch, proposal };
}
async function floating() {
  const x = await ready();
  const { habitatId: id, gateId } = await x.launch();
  const { s, a, at } = x;
  const point = { x: s.x + 20, y: s.y };
  const move = (to: Plot = { x: point.x + 0.5, y: s.y }, from = point) =>
    moveHabitat(pool, a, id, { ...to, from, cells: driftQuote(from, to)!.cells }, at);
  const tick = (run = true) => s.edge('orbital_step', { bodyId: id }, run);
  const read = () => s.row('SELECT x,y,owner_id,population FROM bodies WHERE id=$1', [id]);
  const cells = async () =>
    Number(
      (await s.row("SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource='fuel_cells'", [id]))
        ?.amount_t,
    );
  return { ...x, id, gateId, point, move, tick, read, cells };
}
describe('orbital industry', () => {
  it('serializes competing receipts and requires every physical core', async () => {
    const { s, a, w, buildingId, offer, deliver } = await yard();
    const order = { ...offer, delivery: { steel: 1245, cells: 15, crystal: 100, cores: 3 } };
    const result = await Promise.allSettled([deliver(order), deliver(order)]);
    expect(result.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const d = await planetDetail(pool, a, w);
    expect(d.stock.steel_h?.amount).toBe(15000);
    expect(d.colony.stored).toBe(10);
    const h = d.orbital!.hull;
    expect(h.revision).toBe(1);
    expect(h.readyAt).toBe(null);
    const last = { ...offer, id: h.id, revision: h.revision, delivery: outstanding(h) };
    await pool.query(
      'DELETE FROM planet_items WHERE id IN (SELECT id FROM planet_items WHERE body_id=$1 LIMIT 1)',
      [w],
    );
    await pool.query("UPDATE buildings SET status='constructing' WHERE id=$1", [buildingId]);
    await expect(deliver(last)).rejects.toThrow(/yard/);
    await pool.query("UPDATE buildings SET status='active' WHERE id=$1", [buildingId]);
    const funded = await deliver(last);
    expect(Date.parse(funded.readyAt!) - s.now).toBe(days(60));
    expect((await planetDetail(pool, a, w, s.now)).colony.stored).toBe(9);
    await expect(deliver(last)).rejects.toMatchObject({ code: 'not_available' });
    for (let i = 0; i < 10; i++) await s.edge('work_step', { projectId: h.id });
    const waiting = (await planetDetail(pool, a, w, Date.parse(funded.readyAt!))).orders[0]!;
    expect(waiting.subject?.parts).toEqual({ fitted: 9, total: 10, waiting: true });
    expect(waiting.state).toBe('waiting');
    await pool.query('INSERT INTO planet_items(body_id,item_key) VALUES ($1,$2)', [w, COLONIZER_ITEM_KEY]);
    const retry = await s.edge('work_step', { projectId: h.id });
    expect((await planetDetail(pool, a, w, +retry.dueAt)).colony.stored).toBe(0);
    expect(await s.count("SELECT FROM works WHERE kind='habitat' AND body_id=$1", [w])).toBe(0);
  });
  it('keeps the hull until ready and checks the chosen coordinate, age roster and provisions', async () => {
    const { s, launch, w, at, proposal } = await ready();
    await expect(launch(proposal, at - 1)).rejects.toThrow(/ready/);
    await expect(launch({ ...proposal, name: '   ' })).rejects.toThrow(/printable/);
    await expect(launch({ ...proposal, x: s.x + 0.5 })).rejects.toThrow(/at least 1 pc/);
    await expect(launch({ ...proposal, x: s.x + 61 })).rejects.toThrow(/Survey this place first/);
    await expect(
      launch({ ...proposal, residents: { ...proposal.residents, children: 80 } }),
    ).rejects.toThrow(/passenger/);
    const { children, actives, seniors } = proposal.residents;
    await expect(
      launch({ ...proposal, residents: { children: children + 3, actives: actives - 3, seniors } }),
    ).rejects.toThrow(/passenger/);
    await s.stock(w, 'water', 49);
    await expect(launch()).rejects.toThrow(/water/);
    await s.stock(w, 'water', 500);
    await pool.query('UPDATE buildings SET workforce=4500 WHERE id=$1', [proposal.buildingId]);
    const done = await Promise.allSettled([launch(), launch()]);
    expect(done.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(
      (await s.row('SELECT workforce FROM buildings WHERE id=$1', [proposal.buildingId]))!.workforce,
    ).toBe(4530 - proposal.residents.actives);
    expect(await s.count('SELECT FROM orbital_projects WHERE body_id=$1', [w])).toBe(0);
    expect(await s.count('SELECT FROM stargates WHERE a_body_id=$1', [w])).toBe(1);
  });
  /** @verifies docs/BACKLOG.md#O5-21 | docs/ARTIFICIAL_WORLDS.md §2 | docs/DAT.md §14.104 */
  it('accepts a birthday since the review and boards the count of the server', async () => {
    const { s, launch, proposal } = await ready();
    const { children, actives, seniors } = proposal.residents;
    const { habitatId } = await launch({ ...proposal, residents: { children: children + 1, actives: actives - 1, seniors } });
    expect(
      await s.row('SELECT pop_children children, population - pop_children - pop_seniors actives, pop_seniors seniors FROM bodies WHERE id=$1', [habitatId]),
    ).toEqual(proposal.residents);
  });
  it('uses the parent cohorts and supplies once, opens the gate, creates a finite sealed living deck', async () => {
    const { s, w, a, id, proposal } = await floating();
    const world = await planetDetail(pool, a, id);
    expect(world.civil.artificial).toBe(true);
    expect(world.popCap).toBe(21120);
    expect(world.quality).toBe('C');
    expect(world.population).toBe(200);
    expect(world.tiles).toBeGreaterThanOrEqual(8);
    expect(world.tiles).toBeLessThanOrEqual(12);
    expect(world.buildings.map((q) => q.key).sort()).toEqual(['spaceport', 'warehouse']);
    expect(world.pyramid).toMatchObject(proposal.residents);
    const source = (await s.row(
      'SELECT population,pop_seniors,pop_children,demo_counters FROM bodies WHERE id=$1',
      [w],
    ))!;
    expect(source.population).toBe(4800);
    expect(source.pop_seniors + proposal.residents.seniors).toBe(120);
    expect(source.pop_children + proposal.residents.children).toBe(350);
    expect(source.demo_counters.exodus).toEqual(proposal.residents);
    expect(await s.count('SELECT FROM deposits WHERE body_id=$1', [id])).toBe(0);
    expect(
      await s.count(
        "SELECT FROM news_events WHERE (body_id=$1 OR peer_body_id=$1) AND kind IN ('gate_online','settled')",
        [id],
      ),
    ).toBe(2);
    expect(await s.row("SELECT settlers FROM news_events WHERE body_id=$1 AND kind='settled'", [id])).toEqual({
      settlers: { human: 200, forged: 0, vess: 0 },
    });
    expect(world.stock.fuel_cells?.amount).toBe(200);
    expect(world.stock.water?.amount).toBe(50);
    expect((world.stock.food_1?.amount ?? 0) + (world.stock.food_2?.amount ?? 0)).toBeCloseTo(50, 1);
    expect(world.colony.stored).toBe(0);
    expect(await s.row('SELECT kind,maker_id FROM asset_makers WHERE subject_id=$1', [id])).toEqual({
      kind: 'world',
      maker_id: a,
    });
    expect((await planetDetail(pool, a, w)).orbital?.hull).toEqual({ ...blankHabitat(), revision: 2 });
  });
  it('blocks new mines, inherited trace mining and retargeting on fabricated surfaces', async () => {
    const { s, a, id } = await floating();
    await pool.query("INSERT INTO tech_unlocks(body_id,node_key) VALUES ($1,'mine')", [id]);
    await expect(placeBuilding(pool, a, id, 'mine', 4, { recipe: 'extract:ore' })).rejects.toMatchObject({
      code: 'recipe_invalid',
    });
    const pit = await s.building(id, 'mine');
    await pool.query("UPDATE buildings SET recipe='extract:ore' WHERE id=$1", [pit]);
    await expect(retoolBuilding(pool, a, id, pit, 'extract:silicon')).rejects.toMatchObject({
      code: 'recipe_invalid',
    });
    const d = await planetDetail(pool, a, id);
    expect(d.stock.ore?.ratePerDay ?? 0).toBe(0);
  });
});

describe('orbital course', () => {
  it('makes a real departure wait for the locked step and cancels both stale chart reviews', async () => {
    const { s, a, w, id, at, move, tick, point } = await floating();
    const home = await s.ship(a, 'Berth', { category: 'personal', dock: id, dx: 20 });
    const inbound = await s.ship(a, 'Relay', { category: 'personal', dock: w });
    const order = { bodyId: id, from: { x: s.x, y: s.y }, to: point };
    const bill = async () =>
      s.row('SELECT x,status,fuel,docked_body_id FROM ships WHERE id=$1', [inbound]);
    const before = await bill();
    await move();
    const event = await tick(false);
    const clock = { timeScale: config.TIME_SCALE, nowMs: event.dueAt.getTime() + 1 };
    const actor = await pool.connect();
    try {
      await actor.query('BEGIN');
      const step = baseHandlers(config.TIME_SCALE).orbital_step!;
      await step(actor, event);
      const result = moveShip(pool, a, inbound, order, clock).then(
        () => null,
        (e) => e as Error,
      );
      let queued = false;
      for (let n = 0; n < 100; n++) {
        await actor.query('SELECT pg_stat_clear_snapshot()');
        const blocked = await actor.query(`SELECT 1 FROM pg_stat_activity WHERE datname=current_database()
        AND pg_backend_pid()=ANY(pg_blocking_pids(pid))`);
        if (blocked.rowCount) {
          queued = true;
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 5));
      }
      await actor.query('COMMIT');
      expect(queued).toBe(true);
      expect(await result).toMatchObject({
        code: 'not_available',
        message: expect.stringMatching(/destination moved/),
      });
    } finally {
      await actor.query('ROLLBACK');
      actor.release();
    }
    expect(await bill()).toEqual(before);
    await expect(moveShip(pool, a, home, { bodyId: w, from: point }, clock)).rejects.toThrow(
      /departure position/,
    );
    await expect(moveShip(pool, a, home, { bodyId: w }, clock)).rejects.toThrow(/departure position/);
    await expect(moveShip(pool, a, inbound, { bodyId: id }, clock)).rejects.toThrow(/destination moved/);
    expect(await s.row('SELECT status,docked_body_id FROM ships WHERE id=$1', [home])).toMatchObject({
      status: 'docked',
      docked_body_id: id,
    });
    const revised = { ...point, x: point.x + 0.05 };
    const twoFlights = await Promise.all([
      moveShip(pool, a, inbound, { ...order, to: revised }, clock),
      moveShip(pool, a, home, { bodyId: w, from: revised, to: order.from }, clock),
    ]);
    for (const flight of twoFlights) expect(flight.distancePc).toBeCloseTo(20.05, 7);
  });

  it('rejects a stale gate identifier with no chart sight before revealing the new location', async () => {
    const { s, b, id, at, point } = await floating();
    const guest = await s.ship(b, 'Observer', { category: 'personal', dx: 150 });
    const unknown = await moveShip(pool, b, guest, { bodyId: id, to: point }, { nowMs: at }).catch(
      (e) => e,
    );
    expect(unknown).toMatchObject({ code: 'not_found' });
    const absent = await moveShip(
      pool,
      b,
      guest,
      { bodyId: '11111111-1111-4111-8111-111111111111', to: point },
      { nowMs: at },
    ).catch((e) => e);
    expect(unknown.message).toBe(absent.message);
    expect(await s.row('SELECT status,fuel FROM ships WHERE id=$1', [guest])).toMatchObject({
      status: 'idle',
      fuel: { cold: 50 },
    });
  });
  it.each(['docked', 'hovering'])(
    'keeps a %s guest attached on a forbidden short approach',
    async (status) => {
      const { s, a, id, at, point } = await floating();
      const host = await s.ship(a, 'Mobile dock', { size: 'l', dx: 19.75 });
      const guest = await s.ship(a, 'Shuttle', { size: 's', dx: 19.75, status });
      await pool.query(
        `UPDATE ships SET crusader_infra='{"residential":3,"factoriesL3":true}' WHERE id=$1`,
        [host],
      );
      await pool.query(
        `UPDATE ships SET follow_ship_id=$1,survival='{"food_2":10,"water":10,"oxygen":10}' WHERE id=$2`,
        [host, guest],
      );
      await expect(moveShip(pool, a, guest, { bodyId: id, to: point }, { nowMs: at })).rejects.toThrow(
        /destination is too close/,
      );
      expect(
        await s.row('SELECT status,follow_ship_id,fuel FROM ships WHERE id=$1', [guest]),
      ).toMatchObject({ status, follow_ship_id: host, fuel: { cold: 50 } });
    },
  );

  it('opens only one course, moves visitors and stored craft, detaches observers, and replays the last edge safely', async () => {
    const { s, a, b, id, at, move, tick, read, cells } = await floating();
    const docked = await s.ship(b, 'Visitor', { dock: id, dx: 20 });
    const stored = await s.ship(a, 'Stored', { dock: id, dx: 20, crew: 0, status: 'warehoused' });
    const high = await s.ship(a, 'Watch', { hover: id, dx: 20 });
    const stuck = await s.ship(b, 'Damaged', { hover: id, dx: 20, status: 'stranded', fuel: 0 });
    const crew = await s.unit(a, id, 'turret_light', 1, true);
    const result = await Promise.allSettled([move(), move()]);
    expect(result.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(await cells()).toBe(200);
    const initial = await tick(false);
    await s.apply({ ...initial, dueAt: new Date(initial.dueAt.getTime() - 1) });
    expect((await read())!.x).toBe(s.x + 20);
    await s.apply(initial);
    await s.apply(initial);
    expect((await read())!.x).toBeCloseTo(s.x + 20.05, 9);
    const hull = (id: string) =>
      s.row('SELECT x,y,status,docked_body_id,hover_body_id,fuel_rate_u_per_day FROM ships WHERE id=$1', [
        id,
      ]);
    expect(await hull(high)).toMatchObject({ status: 'idle', hover_body_id: null, x: s.x + 20 });
    expect((await hull(high))!.fuel_rate_u_per_day).toBeLessThan(0);
    expect(await hull(stuck)).toMatchObject({ status: 'stranded', hover_body_id: null, x: s.x + 20 });
    for (let i = 2; i <= 10; i++) {
      const next = await tick();
      expect(next.dueAt.getTime()).toBe(at + Math.ceil((days(1) * i) / 10));
      if (i === 10) await s.apply(next);
    }
    expect((await read())!.x).toBe(s.x + 20.5);
    expect(await hull(docked)).toMatchObject({ status: 'docked', x: s.x + 20.5, docked_body_id: id });
    expect(await hull(stored)).toMatchObject({ status: 'warehoused', x: s.x + 20.5, docked_body_id: id });
    expect(await s.count('SELECT FROM ground_units WHERE id=$1 AND body_id=$2', [crew, id])).toBe(1);
    expect(await s.count('SELECT FROM orbital_courses WHERE body_id=$1', [id])).toBe(0);
    expect(await cells()).toBe(0);
  });
  it('rejects blocked corridors, excessive distances and incorrect spend', async () => {
    const { s, point, move, at, a, id, cells } = await floating();
    await s.planet(a, { dx: 21.3 });
    await expect(move()).rejects.toThrow(/clearance/);
    await expect(
      moveHabitat(pool, a, id, { x: s.x + 9, y: s.y, from: point, cells: 4400 }, at),
    ).rejects.toThrow(/range/);
    await expect(
      moveHabitat(pool, a, id, { x: s.x + 19.5, y: s.y, from: point, cells: 199 }, at),
    ).rejects.toThrow(/range/);
    const accepted = await move({ x: s.x + 19, y: s.y });
    expect(accepted.cells).toBe(400);
    expect((await planetDetail(pool, a, id, at)).orders.find(w => w.kind === 'course')?.stop?.goods).toContain('fuel_cells');
    expect(await cells()).toBe(200);
  });
  it('never resumes a course after a temporary transfer and keeps unburnt cells', async () => {
    const { s, read, id, a, b, move, cells, tick } = await floating();
    await move();
    await tick();
    await tick();
    await pool.query('UPDATE bodies SET owner_id=$2 WHERE id=$1', [id, b]);
    await pool.query('UPDATE bodies SET owner_id=$2 WHERE id=$1', [id, a]);
    const stop = await tick();
    await s.apply(stop);
    expect((await read())!.x).toBeCloseTo(s.x + 20.1, 8);
    expect(await cells()).toBe(160);
    expect(await s.count('SELECT FROM orbital_courses WHERE body_id=$1', [id])).toBe(0);
  });
  it('flies to the paid point, retains passengers at a miss and cannot take a remote gate', async () => {
    const { s, a, id, w, at, move, tick, gateId } = await floating();
    const lost = await s.ship(a, 'Passengers', { category: 'civil', crew: 3, status: 'transit' });
    await pool.query(
      `UPDATE ships SET departed_at=$2,arrives_at=$3,dest_body_id=$4,
   origin_x=x,origin_y=y,dest_x=x+20,dest_y=y,settlers=200,settlers_origin_body_id=$5,
   survival='{"food_2":2,"water":2,"oxygen":2}',settlers_children=50,settlers_actives=140,settlers_seniors=10 WHERE id=$1`,
      [lost, new Date(at), new Date(at + days(0.2)), id, w],
    );
    await move({ x: s.x + 20.1, y: s.y });
    await tick();
    await tick();
    const event = await s.row(
      `INSERT INTO events(due_at,kind,payload) VALUES ($1,'ship_arrival',$2) RETURNING id`,
      [new Date(at + days(0.2)), { shipId: lost }],
    );
    expect(event!.id).toBeTruthy();
    await s.edge('ship_arrival', { shipId: lost });
    expect(await s.row('SELECT * FROM ships WHERE id=$1', [lost])).toMatchObject({
      status: 'idle',
      x: s.x + 20,
      hover_body_id: null,
      settlers: 200,
    });
    await expect(traverseStargate(pool, a, lost, gateId, { nowMs: at + days(0.2) })).rejects.toMatchObject(
      { code: 'not_available' },
    );
    const next = await moveShip(
      pool,
      a,
      lost,
      { bodyId: id, to: { x: s.x + 20.1, y: s.y } },
      { nowMs: at + days(0.2) + 1, timeScale: config.TIME_SCALE },
    );
    expect(next.fuelBurned).toBeGreaterThan(0);
    expect(next.distancePc).toBeCloseTo(0.1, 8);
    await s.edge('ship_arrival', { shipId: lost });
    expect(
      await s.row('SELECT status,hover_body_id,settlers FROM ships WHERE id=$1', [lost]),
    ).toMatchObject({ status: 'hovering', hover_body_id: id, settlers: 190 });
  });
  it('uses the moving coordinate as the center of the physical gate exit', async () => {
    const { s, w, a, gateId, at, move, tick } = await floating();
    const visitor = await s.ship(a, 'Coming home', { category: 'personal', dock: w });
    await move();
    for (let i = 0; i < 10; i++) await tick();
    const crossed = await traverseStargate(pool, a, visitor, gateId, { nowMs: at + days(1) + 1 });
    expect(Math.hypot(crossed.x - (s.x + 20.5), crossed.y - s.y)).toBeCloseTo(crossed.scatterPc, 7);
  });
});

describe('receipt and position boundaries', () => {
  it('retires old billing revisions and rejects fake permits before checking a reserved berth', async () => {
    const { s, a, w, launch, proposal, offer, deliver } = await ready();
    const { habitatId } = await launch();
    await s.stock(w, 'steel_h', 15000);
    await s.stock(w, 'crystal_temperate', 2000);
    await s.stock(w, 'fuel_cells', 8000);
    await pool.query(
      'INSERT INTO planet_items(body_id,item_key) SELECT $1,$2 FROM generate_series(1,10)',
      [w, COLONIZER_ITEM_KEY],
    );
    await expect(deliver(offer)).rejects.toMatchObject({ code: 'not_available' });
    expect((await planetDetail(pool, a, w)).stock.steel_h?.amount).toBe(15000);
    await expect(launch({ ...proposal, id: habitatId })).rejects.toThrow(/ready/);
    await expect(launch({ ...proposal, id: habitatId, x: s.x + 5 })).rejects.toThrow(/ready/);
  });
  it('recomputes hull exposure when a dock crosses into a debris field and when leaving it', async () => {
    const { s, a, id, point, move, at, tick } = await floating();
    const docked = await s.ship(a, 'Warehouse tender', {
      dock: id,
      dx: 20,
      category: 'cargo',
      size: 's',
      crew: 0,
      hp: 80,
    });
    const hull = () => s.row('SELECT hull_hp,hull_wear_hp_per_day FROM ships WHERE id=$1', [docked]);
    const end = { x: point.x + 1.1, y: point.y };
    await s.stock(id, 'fuel_cells', 500);
    await pool.query(
      'INSERT INTO junk_fields(cell_x,cell_y,x,y,amount_t,as_of) VALUES ($1,$2,$3,$4,2,$5)',
      [(point.x + 0.5) * 2, point.y * 2, point.x + 0.5, point.y, new Date(at)],
    );
    const plan = await move(end);
    for (let n = 0; n < 10; n++) await tick();
    expect((await hull())!.hull_wear_hp_per_day).toBeLessThan(0);
    for (let n = 10; n < plan.steps; n++) await tick();
    expect((await hull())!.hull_hp).toBeLessThan(80);
    expect((await hull())!.hull_wear_hp_per_day).toBe(0);
  });
  it('clears both the orbital yard and course when the nova leaves only an ash record', async () => {
    const { s, id, w, at, move, read } = await floating();
    await move();
    await pool.query(
      'INSERT INTO orbital_projects(body_id,revision,paid_steel,paid_cells,paid_crystal,paid_cores) VALUES ($1,3,200,0,0,0)',
      [w],
    );
    const star = await s.row(
      `INSERT INTO bodies(body_type,name,x,y,seed,star_class,star_fuel_type,star_fuel_stock,star_fuel_initial,r_nova,star_fuel_as_of)
  VALUES('star','Zero',$1,$2,gen_random_uuid()::text,'s','hot',0,100,30,$3) RETURNING id`,
      [s.x + 10, s.y, new Date(at)],
    );
    await pool.query("INSERT INTO events(due_at,kind,payload) VALUES ($1,'star_supernova',$2)", [
      new Date(at),
      { bodyId: star!.id },
    ]);
    await s.edge('star_supernova', { bodyId: star!.id });
    expect((await read())!.population).toBe(0);
    expect(await s.count('SELECT FROM orbital_projects WHERE body_id=$1', [w])).toBe(0);
    expect(await s.count('SELECT FROM orbital_courses WHERE body_id=$1', [id])).toBe(0);
    expect(
      await s.count(
        "SELECT FROM events WHERE payload->>'bodyId'=$1 AND kind='orbital_step' AND processed_at IS NULL",
        [id],
      ),
    ).toBe(0);
  });
});
