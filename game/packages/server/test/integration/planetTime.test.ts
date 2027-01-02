/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O5-24 | docs/OPTIONAL_SERVICES.md §7.7 | docs/SCHEMA.md §123 | docs/DAT.md §14.103 */
/** @verifies docs/BACKLOG.md#O5-6e | docs/OPTIONAL_SERVICES.md §3/4/7.5 | docs/GAME_BOOK.md §7/10/16 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24 */
import { randomUUID } from 'node:crypto';
import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import type { Pool, PoolClient } from 'pg';
import { createTestPool, LUCK_PEPPER } from './helpers.js';
import { config } from '../../src/config.js';
import { registerPlayer } from '../../src/services/players.js';
import { newReceipt, type Receipt } from '../../src/custody/receiptWrites.js';
import { parkWorld, wakeWorld, lostWorld } from '../../src/custody/planetTime.js';
import { isCurrentAlarm } from '../../src/custody/hungerAlarm.js';
import { recomputePlanetRates, loadProductionSnapshot } from '../../src/sim/rebase.js';
import { itemFabricated, popClock, popDaily, depositDry, stockEdge } from '../../src/sim/handlers.js';
import { type EventKind } from '../../src/sim/events.js';
import { finishSiteRepair } from '../../src/services/structureRepair.js';

let pool: Pool, player: string, universe: string, home: string;
const T = Date.UTC(2026, 1, 1);
const days = (n: number) => Math.round((n * 86400000) / config.TIME_SCALE);
const delta = days(10);
const WAKE = T + delta;
const at = (n: number) => new Date(T + n);
beforeAll(async () => {
  pool = await createTestPool();
  const a = await registerPlayer(pool, {
    email: 'cold-storage@test.local',
    displayName: 'Gimbal',
    password: 'Storage-test-347',
    universeSeed: 'suspension', luckPepper: LUCK_PEPPER,
    politics: 'civic',
  });
  player = a.playerId;
  home = a.spawn.starterPlanetId;
  universe = (await pool.query('SELECT universe FROM observation_origin')).rows[0].universe;
});
afterAll(() => pool.end());
async function colony(c: PoolClient) {
  const one = async (sql: string, ...values: unknown[]) => (await c.query(sql, values)).rows[0];
  const w = String(
    (
      await one(
        `INSERT INTO bodies(body_type,name,x,y,seed,owner_id,size,climate,quality,tiles,
 population,pop_as_of,colonized_at,clock_deadlines) VALUES
 ('planet','Kara',101.1,199.3,$1,$2,'m','temperate','C',24,200,$3,$4,$5) RETURNING id`,
        randomUUID(),
        player,
        at(-days(0.5)),
        at(-days(8)),
        { water: at(days(1.7)).toISOString() },
      )
    ).id,
  );
  await one(
    `INSERT INTO planet_stock(body_id,resource,amount_t,rate_t_per_day,as_of)
 VALUES ($1,'ore',12,4,$2),($1,'food_1',20,-1,$2),($1,'water',0,0,$2)`,
    w,
    at(-days(0.5)),
  );
  await one(
    "INSERT INTO deposits(body_id,resource,initial_t,amount_t,rate_t_per_day,as_of) VALUES($1,'ore',1000,988,-4,$2)",
    w,
    at(-days(0.5)),
  );
  const { receipt: r } = await newReceipt(c, {
    universe,
    subjectId: w,
    hostId: w,
    kind: 'world',
    ownerId: player,
    requestId: randomUUID(),
    label: 'Kara',
    orderedMs: T - days(2),
    dueMs: T,
    maker: { state: 'unrecorded', makerId: null, shareBp: 0 },
  });
  const schedule = async (kind: EventKind, offset: number, payload: Record<string, unknown>) => {
    const { id } = await one(
      'INSERT INTO events(kind,due_at,payload) VALUES ($1,$2,$3) RETURNING id',
      kind,
      at(offset),
      payload,
    );
    return String(id);
  };
  const daily = await schedule('pop_daily', days(0.5), { bodyId: w });
  const alarm = await schedule('pop_clock', days(1.7), { bodyId: w, family: 'water' });
  const sealId = await schedule('custody_due', 0, { receiptId: r.id });
  const park = () => parkWorld(c, r, sealId);
  const body = () => one('SELECT * FROM bodies WHERE id=$1', w);
  const due = async (id: string) => +(await one('SELECT due_at FROM events WHERE id=$1', id)).due_at;
  const paused = async () =>
    (
      await c.query(
        'SELECT event_id::text AS id,kind FROM custody_paused WHERE receipt_id=$1 ORDER BY event_id',
        [r.id],
      )
    ).rows.map((x) => x.id);
  return { w, r, one, body, daily, alarm, park, sealId, schedule, due, paused };
}
async function isolated(trial: (c: PoolClient, f: Awaited<ReturnType<typeof colony>>) => Promise<void>) {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    await trial(c, await colony(c));
  } finally {
    await c.query('ROLLBACK');
    c.release();
  }
}
describe('domestic calendar', () => {
  it('banks a half day, freezes ten days, resumes with a half day left and one remaining alarm', () =>
    isolated(async (c, { w, park, daily, alarm, body, paused, due, schedule, one }) => {
      const exhausted = await schedule('deposit_dry', days(4), { bodyId: w, resource: 'ore' });
      const edge = await schedule('stock_edge', days(3), { bodyId: w });
      const sealed = await park();
      expect(sealed).toMatchObject({ phase: 'sealed', sealedMs: T });
      expect(await paused()).toEqual([daily, alarm]);
      expect(
        (
          await c.query('SELECT id FROM events WHERE id=ANY($1::bigint[])', [
            [daily, alarm, edge, exhausted],
          ])
        ).rowCount,
      ).toBe(0);
      for (const time of [T, T + days(0.25), T + days(5), WAKE]) {
        const snap = await recomputePlanetRates(c, w, time);
        expect(snap?.stocks.ore).toBeCloseTo(14, 6);
        expect(snap?.deposits.ore).toBeCloseTo(986, 6);
        expect(snap?.stocks.food_1).toBeCloseTo(19.5, 6);
        expect(snap?.population).toBe(200);
        expect(snap?.rates.stockRates).toEqual({});
        expect(snap?.rates.popNeeds.water).toBe(0);
        expect((await body()).pop_as_of).toEqual(at(-days(0.5)));
      }
      expect((await loadProductionSnapshot(c, w, WAKE))?.sealedMs).toBe(T);
      const released = await wakeWorld(c, sealed, WAKE);
      expect(released.phase).toBe('released');
      expect(await paused()).toEqual([]);
      expect(await due(daily)).toBe(WAKE + days(0.5));
      expect(await due(alarm)).toBe(WAKE + days(1.7));
      const live = await body();
      expect(+live.colonized_at).toBe(T - days(8));
      expect(+live.pop_as_of).toBe(WAKE - days(0.5));
      expect(isCurrentAlarm(live.clock_deadlines, 'water', T + days(1.7))).toBe(false);
      expect(isCurrentAlarm(live.clock_deadlines, 'water', WAKE + days(1.7))).toBe(true);
      expect(
        (
          await one(
            "SELECT count(*)::int AS n FROM events WHERE kind='pop_daily' AND payload->>'bodyId'=$1",
            w,
          )
        ).n,
      ).toBe(1);
      const again = await loadProductionSnapshot(c, w, WAKE);
      expect(again?.rates.popNeeds.water).toBeGreaterThan(0);
      expect(again?.sealedMs).toBeUndefined();
      expect(again?.stocks.ore).toBeCloseTo(14, 6);
      await expect(wakeWorld(c, sealed, WAKE + 1)).rejects.toThrow();
    }));
  it('retains the original id of a same-time successor while refusing an older queue head', () =>
    isolated(async (c, { w, park, schedule, due, paused, one, sealId, r }) => {
      const equal = await schedule('pop_daily', 0, { bodyId: w });
      const before = await schedule('pop_daily', -1, { bodyId: w });
      await expect(park()).rejects.toMatchObject({ reason: 'due-event' });
      expect(await paused()).toEqual([]);
      await one('UPDATE events SET due_at=$1 WHERE id=$2', at(0), before);
      await expect(parkWorld(c, r, equal)).rejects.toMatchObject({ reason: 'due-event' });
      expect(await paused()).toEqual([]);
      await one('UPDATE events SET processed_at=now() WHERE id=$1', before);
      expect(BigInt(equal)).toBeGreaterThan(BigInt(sealId));
      await wakeWorld(c, await park(), WAKE);
      expect(await due(equal)).toBe(WAKE);
    }));
  it('moves a blocked garrison order by its phase and leaves an incoming raider alone', () =>
    isolated(async (c, { w, one, schedule, due, park, paused, daily, alarm }) => {
      const district = await one(
        "INSERT INTO buildings(body_id,key,level,status,tile_index) VALUES ($1,'military_district',1,'active',1) RETURNING id",
        w,
      );
      const ready = T - days(0.4);
      const queue = String(
        (
          await one(
            "INSERT INTO unit_queue(district_id,unit_key,level,duration_ms,ready_at,blocked) VALUES ($1,'turret_light',1,220,$2,true) RETURNING id",
            district.id,
            new Date(ready),
          )
        ).id,
      );
      const u = await one(
        "INSERT INTO ground_units(body_id,owner_id,unit_key,level,hp,status,service_at,transition_at) VALUES($1,$2,'turret_light',1,70,'returning',$3,$4) RETURNING id",
        w,
        player,
        at(240),
        at(900),
      );
      const build = await schedule('combat_ground', 500, { queue, ready, phase: 'build' });
      const service = await schedule('combat_ground', 240, {
        unitId: u.id,
        phase: 'service',
        ready: T + 240,
      });
      const deploy = await schedule('combat_ground', 900, {
        unitId: u.id,
        phase: 'deploy',
        ready: T + 900,
      });
      const incoming = await schedule('combat_contact', 220, { bodyId: w });
      const raid = await schedule('combat_round', 230, { bodyId: w });
      const mob = await schedule('combat_ground', 150, { unitId: u.id, phase: 'impound' });
      const sealed = await park();
      expect(await paused()).toEqual([daily, alarm, build, service, deploy]);
      await wakeWorld(c, sealed, WAKE, true);
      expect(await due(build)).toBe(WAKE + 500);
      expect((await one('SELECT payload FROM events WHERE id=$1', build)).payload.ready).toBe(
        ready + delta,
      );
      expect(+(await one('SELECT ready_at FROM unit_queue WHERE id=$1', queue)).ready_at).toBe(
        ready + delta,
      );
      const v = await one('SELECT * FROM ground_units WHERE id=$1', u.id);
      expect(+v.service_at).toBe(WAKE + 240);
      expect(+v.transition_at).toBe(WAKE + 900);
      for (const [id, ms] of [
        [service, 240],
        [deploy, 900],
      ] as const) {
        expect((await one('SELECT payload FROM events WHERE id=$1', id)).payload.ready).toBe(WAKE + ms);
      }
      expect(await due(incoming)).toBe(T + 220);
      expect(await due(raid)).toBe(T + 230);
      expect(await due(mob)).toBe(T + 150);
      await expect(wakeWorld(c, sealed, WAKE + 1)).rejects.toThrow();
    }));

  it('resumes ongoing jobs once and retains damage that supersedes a booked repair', () =>
    isolated(async (c, { w, one, schedule, park, due, daily, alarm, paused }) => {
      const build = await one(
        "INSERT INTO buildings(body_id,key,level,status,tile_index,completes_at) VALUES($1,'mine',1,'constructing',1,$2) RETURNING id",
        w,
        at(250),
      );
      const factory = await one(
        "INSERT INTO buildings(body_id,key,level,status,tile_index) VALUES ($1,'workshop',1,'active',2) RETURNING id",
        w,
      );
      const subject = { bodyId: w, hostId: factory.id, itemKey: 'harvest_rig' };
      const { id: workId } = await one(
        `INSERT INTO works(body_id,host_id,kind,payload,price,total_ms,done_ms,as_of,started_at,state,due_at)
         VALUES ($1,$2,'item',$3,'{}',904,600,$4,$5,'running',$6) RETURNING id`,
        w, factory.id, subject, at(0), at(-600), at(304),
      );
      const construction = await schedule('construction_complete', 250, { buildingId: build.id });
      const step = await schedule('item_fabricated', 304, { ...subject, workId });
      const item = await schedule('item_fabricated', 603, { bodyId: w });
      const keel = await schedule('ship_built', 701, { planetId: w });
      const carrier = await schedule('ship_built', 227, { planetId: w, crusaderShipId: randomUUID() });
      const ship = await one(
        "INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,docked_body_id) VALUES($1,'cargo','l','Freighter',101.1,199.3,'docked',$2) RETURNING id",
        player,
        w,
      );
      const payload = { shipId: ship.id, itemKey: 'weapon_l2' };
      const onboard = await schedule('item_fabricated', 130, payload);
      const mixed = await schedule('item_fabricated', 352, { bodyId: w, ...payload });
      const repairs = [];
      for (const slot of [3, 4]) {
        const { id: buildingId } = await one(
          "INSERT INTO buildings(body_id,key,level,status,tile_index,combat_hp,repair_due_at,condition_revision) VALUES ($1,'mine',1,'active',$2,150,$3,2) RETURNING id",
          w,
          slot,
          at(802),
        );
        const payload = { buildingId, bodyId: w, playerId: player, revision: 2 };
        const id = await schedule('structure_mended', 802, payload);
        repairs.push({ id, payload });
      }
      const sealed = await park();
      expect(await paused()).toEqual([
        daily,
        alarm,
        construction,
        step,
        item,
        keel,
        mixed,
        ...repairs.map((r) => r.id),
      ]);
      await itemFabricated(c, { id: onboard, dueAt: at(130), kind: 'item_fabricated', payload });
      expect((await one('SELECT crusader_items FROM ships WHERE id=$1', ship.id)).crusader_items).toEqual({
        weapon_l2: 1,
      });
      expect(await one('SELECT 1 FROM planet_items WHERE body_id=$1', w)).toBeUndefined();
      const hit = repairs[0]!.payload.buildingId;
      await one(
        'UPDATE buildings SET combat_hp=19,repair_due_at=NULL,condition_revision=3 WHERE id=$1',
        hit,
      );
      await wakeWorld(c, sealed, WAKE);
      expect(await due(carrier)).toBe(T + 227);
      expect(await due(onboard)).toBe(T + 130);
      expect(await due(mixed)).toBe(WAKE + 352);
      await itemFabricated(c, {
        id: mixed,
        dueAt: new Date(await due(mixed)),
        kind: 'item_fabricated',
        payload: { bodyId: w, ...payload },
      });
      expect((await one('SELECT item_key FROM planet_items WHERE body_id=$1', w)).item_key).toBe(
        'weapon_l2',
      );
      expect(+(await one('SELECT completes_at FROM buildings WHERE id=$1', build.id)).completes_at).toBe(
        WAKE + 250,
      );
      const active = await one('SELECT * FROM works WHERE id=$1', workId);
      expect(Number(active.done_ms)).toBe(600);
      expect(+active.due_at).toBe(WAKE + 304);
      const live = await c.query(`SELECT due_at,payload FROM events WHERE processed_at IS NULL
        AND kind='item_fabricated' AND payload->>'workId'=$1`, [workId]);
      expect(live.rows).toEqual([{ due_at: new Date(WAKE + 304), payload: { ...subject, workId } }]);
      for (const [id, ms] of [
        [construction, 250],
        [item, 603],
        [keel, 701],
      ] as const)
        expect(await due(id)).toBe(WAKE + ms);
      for (const repair of repairs) {
        expect(await due(repair.id)).toBe(WAKE + 802);
        await finishSiteRepair(c, {
          ...repair,
          kind: 'structure_mended',
          dueAt: new Date(await due(repair.id)),
        });
      }
      const hp = async (id: string) =>
        (await one('SELECT combat_hp FROM buildings WHERE id=$1', id)).combat_hp;
      expect(Number(await hp(hit))).toBe(19);
      expect(await hp(repairs[1]!.payload.buildingId)).toBeNull();
    }));
  it('holds funded climate and orbital stages in phase with each due date', () =>
    isolated(async (c, { w, one, schedule, park, due }) => {
      const building = await one(
        "INSERT INTO buildings(body_id,key,level,status,tile_index) VALUES ($1,'terraformer',1,'active',1) RETURNING id",
        w,
      );
      const cycle = await one(
        "INSERT INTO terraform_cycles(body_id,building_id,owner_id,grade,started_at,due_at) VALUES ($1,$2,$3,'E',$4,$5) RETURNING id",
        w,
        building.id,
        player,
        at(-400),
        at(68),
      );
      await one(
        'INSERT INTO orbital_projects(body_id,revision,paid_steel,paid_cells,paid_crystal,paid_cores,started_at,ready_at) VALUES($1,1,15000,8000,2000,10,$2,$3)',
        w,
        at(-20),
        at(870),
      );
      const climate = await schedule('terraform_complete', 68, { bodyId: w, orderId: cycle.id });
      const seal = await park();
      await wakeWorld(c, seal, WAKE);
      const cycleAfter = await one('SELECT * FROM terraform_cycles WHERE id=$1', cycle.id);
      const project = await one('SELECT * FROM orbital_projects WHERE body_id=$1', w);
      expect(+cycleAfter.started_at).toBe(WAKE - 400);
      expect(+cycleAfter.due_at).toBe(WAKE + 68);
      expect(await due(climate)).toBe(WAKE + 68);
      expect(+project.started_at).toBe(WAKE - 20);
      expect(+project.ready_at).toBe(WAKE + 870);
    }));
  it('annuls all local events on destruction and leaves external schedules intact', () =>
    isolated(async (c, { w, one, schedule, park, daily, alarm, paused, due }) => {
      const external = await schedule('combat_round', 200, { bodyId: w });
      const seal = await park();
      expect((await lostWorld(c, seal, WAKE, 'nova')).phase).toBe('lost');
      expect(await paused()).toEqual([]);
      expect(
        await one('SELECT 1 FROM events WHERE id = ANY($1::bigint[])', [daily, alarm]),
      ).toBeUndefined();
      expect(await due(external)).toBe(T + 200);
      await expect(wakeWorld(c, seal, WAKE + 1)).rejects.toThrow();
    }));
  it('rejects starter worlds and any change of title before the seal', () =>
    isolated(async (c, { w, r, one, park, sealId, paused }) => {
      await expect(parkWorld(c, { ...r, subjectId: home, hostId: home }, sealId)).rejects.toThrow('title');
      await one('UPDATE bodies SET owner_id=NULL WHERE id=$1', w);
      await expect(park()).rejects.toThrow('title');
      expect(await paused()).toEqual([]);
    }));

  it('switches hovering craft to tanks, stops repairs and preserves landed shelter', () =>
    isolated(async (c, { w, one, park, paused, daily, alarm }) => {
      const high = await one(
        "INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,hover_body_id,fuel,fuel_as_of) VALUES($1,'cargo','s','Float',101.1,199.3,'hovering',$2,$3,$4) RETURNING id",
        player,
        w,
        { gas: 22 },
        at(-38),
      );
      const low = await one(
        "INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,docked_body_id,docked_at,hull_hp,hull_as_of) VALUES($1,'cargo','s','Rig',101.1,199.3,'docked',$2,$3,30,$3) RETURNING id",
        player,
        w,
        at(-1),
      );
      await one(
        "INSERT INTO buildings(body_id,key,level,status,tile_index) VALUES ($1,'workshop',1,'active',1)",
        w,
      );
      await one(
        "INSERT INTO planet_stock(body_id,resource,amount_t,rate_t_per_day,as_of) VALUES ($1,'fuel_gas',33,0,$2),($1,'steel_l',42,0,$2)",
        w,
        at(-99),
      );
      const craft = (id: string) => one('SELECT * FROM ships WHERE id=$1', id);
      await recomputePlanetRates(c, w, T - 1);
      expect(Number((await craft(high.id)).fuel_rate_u_per_day)).toBe(0);
      expect(Number((await craft(low.id)).hull_wear_hp_per_day)).toBeGreaterThan(0);
      const seal = await park();
      expect(await paused()).toEqual([daily, alarm]);
      const stranded = await craft(high.id);
      const safe = await craft(low.id);
      expect(Number(stranded.fuel_rate_u_per_day)).toBeLessThan(0);
      expect(Number(safe.hull_wear_hp_per_day)).toBe(0);
      expect(+safe.docked_at).toBe(T - 1);
      expect(Number(safe.hull_hp)).toBeGreaterThanOrEqual(30);
      await wakeWorld(c, seal, WAKE);
      const off = await craft(high.id);
      const repaired = await craft(low.id);
      expect(Number(off.fuel_rate_u_per_day)).toBe(0);
      expect(off.fuel.gas).toBeCloseTo(22 + 10 * Number(stranded.fuel_rate_u_per_day), 5);
      expect(repaired.hull_hp).toBe(safe.hull_hp);
      expect(Number(repaired.hull_wear_hp_per_day)).toBeGreaterThan(0);
      expect(+repaired.docked_at).toBe(T - 1);
    }));

  it('discards stale edges and a superseded hunger alarm without erasing the true one', () =>
    isolated(async (c, { w, park, body, one, daily, alarm }) => {
      const seal = await park();
      const before = await body();
      const d = async () =>
        Number((await one('SELECT amount_t FROM deposits WHERE body_id=$1', w)).amount_t);
      const held = await d();
      const pastDue = { id: daily, dueAt: at(days(0.5)), payload: { bodyId: w } };
      await popDaily(c, { ...pastDue, kind: 'pop_daily' });
      await stockEdge(c, { ...pastDue, kind: 'stock_edge' });
      await depositDry(c, { ...pastDue, kind: 'deposit_dry', payload: { bodyId: w, resource: 'ore' } });
      const expired = {
        id: alarm,
        dueAt: at(days(1.7)),
        kind: 'pop_clock' as const,
        payload: { bodyId: w, family: 'water' },
      };
      await popClock(c, expired);
      const during = await body();
      expect(during.clock_deadlines).toEqual(before.clock_deadlines);
      expect(during.population).toEqual(before.population);
      expect(during.pop_as_of).toEqual(before.pop_as_of);
      expect(await d()).toEqual(held);
      await wakeWorld(c, seal, WAKE);
      const after = await body();
      await popClock(c, { ...expired, dueAt: new Date(WAKE + 2) });
      const saved = await body();
      expect(saved.clock_deadlines).toEqual(after.clock_deadlines);
      expect(saved.owner_id).toBe(player);
      expect(saved.population).toEqual(before.population);
      await popClock(c, { ...expired, dueAt: new Date(WAKE + days(1.7)) });
      expect((await body()).owner_id).toBeNull();
    }));

  it('preserves schedules of outside forces and normalizes a local UUID on rebase', () =>
    isolated(async (c, { w, park, daily, alarm, paused, one, schedule, due }) => {
      const other = (
        await one(
          "INSERT INTO players(email,password_hash,display_name,politics) VALUES ('outsider@test.local','ineligible','Outside','civic') RETURNING id",
        )
      ).id;
      const alien = await one(
        "INSERT INTO ground_units(body_id,owner_id,unit_key,level,hp,status,service_at,transition_at) VALUES($1,$2,'turret_light',1,70,'returning',$3,$4) RETURNING id",
        w,
        other,
        at(240),
        at(900),
      );
      const guard = await schedule('combat_ground', 240, {
        unitId: alien.id,
        phase: 'service',
        ready: T + 240,
      });
      const move = await schedule('combat_ground', 900, {
        unitId: alien.id,
        phase: 'deploy',
        ready: T + 900,
      });
      await one('UPDATE events SET payload=$2 WHERE id=$1', daily, { bodyId: w.toUpperCase() });
      const seal = await park();
      expect(await paused()).toEqual([daily, alarm]);
      await wakeWorld(c, seal, WAKE);
      expect(await due(guard)).toBe(T + 240);
      expect(await due(move)).toBe(T + 900);
      const enemy = await one('SELECT service_at,transition_at FROM ground_units WHERE id=$1', alien.id);
      expect(+enemy.service_at).toBe(T + 240);
      expect(+enemy.transition_at).toBe(T + 900);
      expect(
        (
          await one(
            "SELECT count(*)::int AS n FROM events WHERE kind='pop_daily' AND lower(payload->>'bodyId')=$1 AND processed_at IS NULL",
            w,
          )
        ).n,
      ).toBe(1);
      expect(await due(daily)).toBe(WAKE + days(0.5));
    }));
  it('waits for the seal before assessing exhaustion on a separate connection', async () => {
    const a = await pool.connect(),
      b = await pool.connect();
    let running: Promise<void> | undefined;
    try {
      await a.query('BEGIN');
      const { w, one, park } = await colony(a);
      await a.query('COMMIT');
      await a.query('BEGIN');
      await park();
      await b.query('BEGIN');
      await b.query("SET LOCAL lock_timeout='5s'");
      const processId = (await b.query('SELECT pg_backend_pid() AS id')).rows[0].id;
      running = depositDry(b, {
        id: '303',
        kind: 'deposit_dry',
        dueAt: at(40),
        payload: { bodyId: w, resource: 'ore' },
      });
      let blocked = false;
      const limit = Date.now() + 2500;
      while (!blocked && Date.now() < limit) {
        blocked = (await one('SELECT pg_backend_pid()=ANY(pg_blocking_pids($1)) AS blocked', processId))
          .blocked;
      }
      expect(blocked).toBe(true);
      await a.query('COMMIT');
      await running;
      expect(
        Number(
          (await b.query("SELECT amount_t FROM deposits WHERE body_id=$1 AND resource='ore'", [w])).rows[0]
            .amount_t,
        ),
      ).toBeCloseTo(986, 6);
      await b.query('COMMIT');
    } finally {
      await a.query('ROLLBACK');
      await running?.catch(() => {});
      await b.query('ROLLBACK');
      a.release();
      b.release();
    }
  });
});
