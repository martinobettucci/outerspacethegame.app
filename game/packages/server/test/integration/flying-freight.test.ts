/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/GAME_BOOK.md §6/§12 | docs/DAT.md §14.90 | docs/SCHEMA.md §116 */
/** @verifies docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 */
/** @verifies docs/BACKLOG.md#O2-25 | docs/FLIGHT.md §8/20 | docs/SCHEMA.md §095 | docs/MANUAL_PLAN.md §5 */
import { traverseStargate } from '../../src/services/stargates.js';
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.5 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
import { config } from '../../src/config.js';
import { crusaderDaily, shipArrival } from '../../src/sim/handlers.js';
import { separateHull } from '../../src/services/combatDamage.js';
import { afterAll, beforeAll, it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { engineTravel, HULLS, CRUSADER, GEAR } from '@atg/shared';
import { createTestPool, readyTestHull, staffTestHull, LUCK_PEPPER } from './helpers.js';
import { registerPlayer } from '../../src/services/players.js';
import { fabricateGearAboard, uninstallGear, loadItemCargo } from '../../src/services/gear.js';
import {
  buildShipAboard,
  moveShip,
  dockAtCrusader,
  fleet,
  hoverAtCrusader,
  transferCargo,
  undockFromCrusader,
} from '../../src/services/ships.js';

let pool: pg.Pool;
let owner: string;
let other: string;
const run = randomUUID();
const one = async (sql: string, v: unknown[]) => (await pool.query(sql, v)).rows[0];
beforeAll(async () => {
  pool = await createTestPool();
  const players = [] as string[];
  for (const i of [1, 2]) {
    const p = await registerPlayer(pool, {
      email: 'dock-' + run + '-' + i + '@test.local',
      password: 'stage-pilote-77',
      displayName: i === 1 ? 'Aurora' : 'Mistral',
      politics: 'industrialist',
      universeSeed: run, luckPepper: LUCK_PEPPER,
    });
    players.push(p.playerId);
  }
  owner = players[0]!;
  other = players[1]!;
});
afterAll(() => pool.end());

async function carrier(stock: Record<string, number> = {}): Promise<string> {
  const { id } = await one(
    `INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,fuel,engine_type,crusader_stock,crusader_pop,crusader_infra,cargo)
    VALUES($1,'combat','l','Eclipse',8804,4100,'idle','{"cold":100}','cold',$2,'{"children":5,"actives":50,"seniors":5}',$3,'{}')
    RETURNING id`,
    [owner, stock, CRUSADER.infra],
  );
  return id;
}

async function lighter(cargo: Record<string, number> = {}): Promise<string> {
  const { id } = await one(
    `INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,fuel,engine_type,cargo)
    VALUES($1,'cargo','s','Forward',8804,4100,'idle','{"cold":54}','cold',$2) RETURNING id`,
    [owner, cargo],
  );
  await readyTestHull(pool, id);
  return id;
}

const balances = async (id: string) =>
  one('SELECT cargo,crusader_stock,fuel FROM ships WHERE id=$1', [id]);
const manifest = (
  carrierId: string,
  direction: 'load' | 'unload',
  tons: number,
  resource = 'steel_l',
) => ({ carrierId, direction, tons, resource });

it('moves fractional mass through a flying berth without filling the service tank or bypassing occupied containers', async () => {
  const host = await carrier({ oxygen: 50 });
  const ferry = await lighter({ steel_l: 2.75 });
  await dockAtCrusader(pool, owner, ferry, host);
  await transferCargo(pool, owner, ferry, manifest(host, 'unload', 1.375));
  expect(await balances(host)).toMatchObject({
    crusader_stock: { steel_l: 1.375, oxygen: 50 },
    cargo: {},
    fuel: { cold: 100 },
  });
  await transferCargo(pool, owner, host, manifest(host, 'load', 0.875));
  expect((await balances(host)).cargo).toEqual({ steel_l: 0.875 });
  const stored = await balances(host);
  await expect(transferCargo(pool, owner, host, manifest(host, 'load', 3.1, 'oxygen'))).rejects.toThrow(
    /containers/,
  );
  expect(await balances(host)).toEqual(stored);
  await transferCargo(pool, owner, host, manifest(host, 'unload', 0.875));
  await transferCargo(pool, owner, ferry, manifest(host, 'load', 1.375));
  expect((await balances(ferry)).cargo).toEqual({ steel_l: 2.75 });
  expect(await balances(host)).toEqual({ cargo: {}, crusader_stock: { oxygen: 50 }, fuel: { cold: 100 } });
});

it('does not redirect a stale consignment to a new berth or accept a flying escort, an impostor or a committed ship', async () => {
  const host = await carrier(),
    replacement = await carrier();
  const ferry = await lighter({ steel_l: 2 });
  const send = () => transferCargo(pool, owner, ferry, manifest(host, 'unload', 2));
  await hoverAtCrusader(pool, owner, ferry, host);
  await expect(send()).rejects.toThrow(/Moor/);
  await undockFromCrusader(pool, owner, ferry);
  await dockAtCrusader(pool, owner, ferry, replacement);
  await expect(send()).rejects.toThrow(/Moor/);
  await expect(
    transferCargo(pool, other, ferry, manifest(replacement, 'unload', 2)),
  ).rejects.toMatchObject({ code: 'forbidden' });
  await one(
    `INSERT INTO combat_operations(kind,actor_id,target_id,owner_id,defender_id,started_at,due_at)
   VALUES ('board',$1,$2,$3,$4,now(),now()+interval '1 hour') RETURNING id`,
    [replacement, host, owner, other],
  );
  await expect(transferCargo(pool, owner, ferry, manifest(replacement, 'unload', 2))).rejects.toThrow(
    /committed/,
  );
  await expect(
    buildShipAboard(pool, owner, replacement, { category: 'cargo', size: 's', name: 'Bianca' }),
  ).rejects.toThrow(/committed/);
  await expect(fabricateGearAboard(pool, owner, replacement, 'cargo_netting')).rejects.toThrow(
    /committed/,
  );
  expect((await balances(ferry)).cargo).toEqual({ steel_l: 2 });
  expect((await balances(host)).crusader_stock).toEqual({});
  expect((await balances(replacement)).crusader_stock).toEqual({});
});

it('serialises two arrivals at the last tonne and conserves the refused cargo', async () => {
  const host = await carrier({ oxygen: CRUSADER.stockCapT - 1 });
  const a = await lighter({ steel_l: 1 }),
    b = await lighter({ steel_l: 1 });
  await dockAtCrusader(pool, owner, a, host);
  await dockAtCrusader(pool, owner, b, host);
  const results = await Promise.allSettled(
    [a, b].map((id) => transferCargo(pool, owner, id, manifest(host, 'unload', 1))),
  );
  expect(results.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
  expect(results.find((r) => r.status === 'rejected')).toMatchObject({
    reason: { code: 'not_available', message: expect.stringMatching(/storage/) },
  });
  expect((await balances(host)).crusader_stock).toEqual({ steel_l: 1, oxygen: CRUSADER.stockCapT - 1 });
  expect(((await balances(a)).cargo.steel_l ?? 0) + ((await balances(b)).cargo.steel_l ?? 0)).toBe(1);
});

it('exposes an owner-scoped FIFO and the next bill for each mobile workshop', async () => {
  const host = await carrier();
  for (const gear of ['cargo_netting', 'cargo_netting_enhanced'])
    await fabricateGearAboard(pool, owner, host, gear);
  const queue = (await fleet(pool, owner)).find((s) => s.id === host)!.crusader!.orders;
  expect(queue).toHaveLength(2);
  expect(queue[0]).toMatchObject({
    name: 'cargo_netting',
    position: 1,
    stepsDone: 0,
    stepsTotal: expect.any(Number),
    nextCost: { steel_l: GEAR.cargo_netting!.fabricationCost.steel_l! },
  });
  expect(queue[1]).toMatchObject({ name: 'cargo_netting_enhanced', position: 2, status: 'queued' });
  expect((await fleet(pool, other)).find((s) => s.id === host)).toBeUndefined();
});

it('unmoors into the exact friendly orbit for a planetary shuttle without giving a free landing', async () => {
  const host = await carrier(),
    guest = await lighter(),
    escort = await lighter();
  const home = await one("SELECT id,x,y FROM bodies WHERE owner_id=$1 AND body_type='planet'", [owner]);
  const foreign = await one("SELECT id FROM bodies WHERE owner_id=$1 AND body_type='planet'", [other]);
  await dockAtCrusader(pool, owner, guest, host);
  await hoverAtCrusader(pool, owner, escort, host);
  const info = async () => (await fleet(pool, owner)).find((s) => s.id === host)!.crusader!.docks;
  const order = { crusaderId: host, orbitBodyId: home.id };
  expect(await info()).toEqual({ s: 1, m: 0, l: 0 });
  await expect(undockFromCrusader(pool, owner, guest, order)).rejects.toThrow(/orbit/);
  await one("UPDATE ships SET status='hovering',x=$2+1.0::float8,y=$3,hover_body_id=$4 WHERE id=$1", [
    host,
    home.x,
    home.y,
    home.id,
  ]);
  await expect(undockFromCrusader(pool, owner, guest, order)).rejects.toThrow(/orbit/);
  await one('UPDATE ships SET x=$2 WHERE id=$1', [host, home.x]);
  await expect(
    undockFromCrusader(pool, owner, guest, { ...order, orbitBodyId: foreign.id }),
  ).rejects.toThrow(/orbit/);
  await expect(undockFromCrusader(pool, owner, guest, { ...order, crusaderId: escort })).rejects.toThrow(
    /orbit/,
  );
  await one("UPDATE ships SET survival='{}' WHERE id=$1", [guest]);
  await expect(undockFromCrusader(pool, owner, guest, order)).rejects.toThrow(/no food aboard/);
  await one(`UPDATE ships SET survival='{"food_2":4,"water":4,"oxygen":0.24}' WHERE id=$1`, [guest]);
  expect(await info()).toEqual({ s: 1, m: 0, l: 0 });
  await expect(undockFromCrusader(pool, owner, guest, order)).resolves.toEqual({ status: 'hovering' });
  expect(await info()).toEqual({ s: 0, m: 0, l: 0 });
  expect(
    await one('SELECT x,y,status,hover_body_id,docked_body_id,follow_ship_id FROM ships WHERE id=$1', [
      guest,
    ]),
  ).toEqual({
    x: home.x,
    y: home.y,
    status: 'hovering',
    hover_body_id: home.id,
    docked_body_id: null,
    follow_ship_id: null,
  });
  await expect(undockFromCrusader(pool, owner, guest, order)).rejects.toThrow();
  await expect(undockFromCrusader(pool, owner, escort)).resolves.toEqual({ status: 'idle' });
});

const row = async (id: string) => one('SELECT * FROM ships WHERE id=$1', [id]);
async function handler(kind: 'crusader_daily' | 'ship_arrival', id: string, dueAt: Date) {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const r = await c.query(
      `DELETE FROM events WHERE processed_at IS NULL AND kind=$1 AND payload->>'shipId'=$2 RETURNING id,payload`,
      [kind, id],
    );
    expect(r.rows).toHaveLength(1);
    const event = { id: r.rows[0].id, kind, dueAt, payload: r.rows[0].payload };
    if (kind === 'crusader_daily') await crusaderDaily(c, event);
    else await shipArrival(c, event);
    await c.query('COMMIT');
  } catch (error) {
    await c.query('ROLLBACK');
    throw error;
  } finally {
    c.release();
  }
}

it('keeps counting guests through a resident oxygen loss and starts the daily ledger again on a deserted hull', async () => {
  const host = await carrier({ water: 2, food_3: 2, oxygen: 0 });
  const inside = await lighter(),
    outside = await lighter();
  const start = Date.now();
  await dockAtCrusader(pool, owner, inside, host, { nowMs: start });
  await hoverAtCrusader(pool, owner, outside, host, { nowMs: start });
  const day = Math.ceil(86400000 / config.TIME_SCALE);
  await handler('crusader_daily', host, new Date(start + day));
  expect((await row(host)).crusader_pop.actives).toBe(0);
  expect((await row(inside)).survival.food_2).toBeCloseTo(3.999, 6);
  expect((await row(inside)).survival.oxygen).toBeCloseTo(0.2394, 6);
  expect((await row(outside)).fuel.cold).toBeCloseTo(53.8, 6);
  await one(
    `UPDATE ships SET crusader_stock='{"oxygen":12,"water":10,"food_3":8,"fuel_cold":4}' WHERE id=$1`,
    [host],
  );
  await handler('crusader_daily', host, new Date(start + 2 * day));
  const stock = (await row(host)).crusader_stock;
  expect(stock.oxygen).toBeCloseTo(12 - 2 * 0.0006, 8);
  expect(stock.food_3).toBeLessThan(8);
  expect(stock.fuel_cold).toBeCloseTo(3.8, 6);
  expect((await row(inside)).survival.food_2).toBeCloseTo(3.999, 6);
  // Empty larder and an empty tank never buy endless travel.
  await one("UPDATE ships SET crusader_stock='{}' WHERE id=$1", [host]);
  await one(`UPDATE ships SET survival='{"food_2":0.0006,"water":0.005,"oxygen":0.8}' WHERE id=$1`, [inside]);
  await one(`UPDATE ships SET fuel='{"cold":0.05}' WHERE id=$1`, [outside]);
  await handler('crusader_daily', host, new Date(start + 3 * day));
  expect(await row(inside)).toMatchObject({
    status: 'derelict',
    owner_id: null,
    follow_ship_id: null,
    survival: { food_2: 0 },
  });
  expect(await row(outside)).toMatchObject({
    status: 'stranded',
    owner_id: owner,
    follow_ship_id: null,
    fuel: { cold: 0 },
  });
  expect(
    await one(
      "SELECT 1 FROM events WHERE processed_at IS NULL AND kind='crusader_daily' AND payload->>'shipId'=$1",
      [host],
    ),
  ).toBeUndefined();
  const next = await lighter();
  await dockAtCrusader(pool, owner, next, host, { nowMs: start + 3 * day });
  await handler('crusader_daily', host, new Date(start + 4 * day));
  expect((await row(next)).survival.food_2).toBeCloseTo(3.999, 6);
});

it('declines a fourth container while a cargo net is coming off, including item cargo', async () => {
  const host = await carrier({ steel_l: 30 });
  const guest = await lighter({ steel_l: 3 });
  await one(`UPDATE ships SET accessories='["cargo_netting"]' WHERE id=$1`, [guest]);
  await one(`UPDATE ships SET crusader_items='{"mooring_winch":1}' WHERE id=$1`, [host]);
  await dockAtCrusader(pool, owner, guest, host);
  await uninstallGear(pool, owner, guest, 'cargo_netting');
  await expect(loadItemCargo(pool, owner, guest, 'mooring_winch')).rejects.toThrow(/refit/);
  await expect(transferCargo(pool, owner, guest, manifest(host, 'load', 1))).rejects.toThrow(/work/);
  expect((await row(host)).crusader_items).toEqual({ mooring_winch: 1 });
  expect((await row(guest)).item_cargo).toEqual([]);
});

it('does not continue the captured or abandoned manufacturing line or bill the next owner', async () => {
  const host = await carrier({ steel_l: 70, fuel_cells: 25 });
  const nowMs = Date.now();
  await fabricateGearAboard(pool, owner, host, 'cargo_netting', { nowMs });
  await buildShipAboard(pool, owner, host, { category: 'cargo', size: 's', name: 'Orbit' }, { nowMs });
  const { rows: original } = await pool.query('SELECT id FROM works WHERE ship_id=$1 AND closed_at IS NULL', [host]);
  expect(original).toHaveLength(2);
  const command = await row(host);
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    await separateHull(c, command, { x: command.x, y: command.y }, nowMs);
    await c.query('UPDATE ships SET owner_id=$2 WHERE id=$1', [host, other]);
    await c.query('COMMIT');
  } finally {
    c.release();
  }
  expect(await one('SELECT 1 FROM works WHERE ship_id=$1 AND closed_at IS NULL', [host])).toBeUndefined();
  expect(
    await one(
      "SELECT 1 FROM events WHERE payload->>'workId'=ANY($1::text[]) AND processed_at IS NULL",
      [original.map((r) => r.id)],
    ),
  ).toBeUndefined();
  expect((await row(host)).crusader_stock.steel_l).toBe(70);
});

async function harbour(x: number) {
  return (
    await one(
      `INSERT INTO bodies(body_type,name,x,y,seed,size,climate,quality,tiles,owner_id,population,pop_as_of)
     VALUES('planet','Luna',$1,4100,$2,'m','temperate','C',10,$3,0,now()) RETURNING id`,
      [x, randomUUID(), owner],
    )
  ).id;
}

it('settles each actual passenger manifest and escort wear on the moving leg, including a partial release', async () => {
  const source = await harbour(8804),
    dest = await harbour(8828);
  await one(
    `INSERT INTO bodies(body_type,name,x,y,seed,star_class,star_fuel_type,star_fuel_stock,star_fuel_initial,star_fuel_as_of,r_nova)
   VALUES('star','Arc',8816,4100,$1,'s','hot',960,960,now(),8)`,
    [randomUUID()],
  );
  const host = await carrier({ oxygen: 100, water: 45, food_1: 50, fuel_cold: 28 });
  await readyTestHull(pool, host);
  const inside = await lighter(),
    outside = await lighter(),
    partial = await lighter();
  for (const id of [inside, outside]) {
    await one(
      `UPDATE ships SET hull_category='civil',hull_size='m',settlers=200,settlers_actives=200,settlers_origin_body_id=$2 WHERE id=$1`,
      [id, source],
    );
    await staffTestHull(pool, id, 1);
  }
  const t = Date.now();
  const options = { nowMs: t, timeScale: config.TIME_SCALE };
  await dockAtCrusader(pool, owner, inside, host, options);
  await hoverAtCrusader(pool, owner, outside, host, options);
  await hoverAtCrusader(pool, owner, partial, host, options);
  await expect(moveShip(pool, owner, host, { x: 8830, y: 4100 }, options)).rejects.toMatchObject({
    code: 'not_available',
  });
  const travel = await moveShip(pool, owner, host, { bodyId: dest }, options);
  const mid = { nowMs: Math.floor((travel.arrivesAt.getTime() + t) / 2) };
  await expect(undockFromCrusader(pool, owner, inside, mid)).rejects.toThrow(/passenger/);
  await expect(moveShip(pool, owner, outside, { bodyId: source }, { ...options, ...mid })).rejects.toThrow(
    /passenger/,
  );
  await undockFromCrusader(pool, owner, partial, mid);
  const cut = await row(partial);
  expect(cut.x).toBeCloseTo(8816, 3);
  expect(cut.hull_hp).toBeCloseTo(HULLS.cargo_s.armorHp * (1 - (0.05 * engineTravel('cargo', 'cold').wear) / 3), 6);
  expect(cut.hull_wear_hp_per_day).toBeCloseTo(-4);
  await handler('ship_arrival', host, travel.arrivesAt);
  expect((await row(inside)).settlers).toBe(190);
  expect((await row(outside)).settlers).toBe(190);
  expect((await row(inside)).hull_hp).toBe(HULLS.civil_m.armorHp);
  expect((await row(outside)).hull_hp).toBeCloseTo(HULLS.civil_m.armorHp * (1 - (0.05 * 2 * engineTravel('civil', 'cold').wear) / 3), 6);
  expect((await row(outside)).hull_wear_hp_per_day).toBe(0);
  expect(
    (
      await one('SELECT loss_carry FROM settler_routes WHERE origin_body_id=$1 AND dest_body_id=$2', [
        source,
        dest,
      ])
    ).loss_carry,
  ).toBeCloseTo(0);
});

it('carries stowed ships to the exact gate exit but requires an exterior escort to take its own passage', async () => {
  const source = await harbour(8804),
    dest = await harbour(9107);
  const { id: gate } = await one(
    "INSERT INTO stargates(a_body_id,b_body_id,owner_id,status) VALUES($1,$2,$3,'active') RETURNING id",
    [source, dest, owner],
  );
  const host = await carrier(),
    guest = await lighter(),
    escort = await lighter();
  await readyTestHull(pool, host);
  await one("UPDATE ships SET status='hovering',hover_body_id=$2 WHERE id=$1", [host, source]);
  await dockAtCrusader(pool, owner, guest, host);
  await hoverAtCrusader(pool, owner, escort, host);
  await expect(traverseStargate(pool, owner, host, gate)).rejects.toThrow(/cross separately/);
  await undockFromCrusader(pool, owner, escort);
  await one('UPDATE ships SET settlers=2,settlers_actives=2,settlers_origin_body_id=$2 WHERE id=$1', [
    guest,
    source,
  ]);
  await expect(traverseStargate(pool, owner, host, gate)).rejects.toThrow(/Settlers/);
  await one('UPDATE ships SET settlers=0,settlers_actives=0,settlers_origin_body_id=NULL WHERE id=$1', [
    guest,
  ]);
  const exit = await traverseStargate(pool, owner, host, gate);
  expect(await row(guest)).toMatchObject({ x: exit.x, y: exit.y, follow_ship_id: host, status: 'docked' });
  expect(await row(escort)).toMatchObject({ x: 8804, y: 4100, follow_ship_id: null, status: 'idle' });
});
