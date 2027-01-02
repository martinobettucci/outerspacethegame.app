/** @verifies docs/BACKLOG.md#O6-72 | docs/DAT.md §14.27 */
/** @verifies docs/BACKLOG.md#O2-37 | docs/FLIGHT.md §5 | docs/GAME_BOOK.md §14/19 */
/** @verifies docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { createTestPool } from './helpers.js';
import { LOCAL_STACK_MARK } from './reservation.js';
import { buildServer } from '../../src/api/server.js';
import { loadConfig } from '../../src/config.js';
import {
  archiveCustody,
  custodyInventory,
  packSubject,
  releaseSubject,
} from '../../src/custody/deposit.js';
import { hitStore, loseHost } from '../../src/custody/incidents.js';
import { processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { assignCrew, retrieveShip, listNpcs, setFleePolicy } from '../../src/services/ships.js';
import { levelUpBuilding } from '../../src/services/planets.js';
import { installGovernor } from '../../src/services/governance.js';
import { changeUnit } from '../../src/services/combatGround.js';
import { moveUnitFreight } from '../../src/services/combatStorage.js';
import { assignDisplay, canLaunchPurchase, saleAssets } from '../../src/services/exchangeInventory.js';
import { assertUnreservedStore } from '../../src/custody/mobileGuard.js';
let app: FastifyInstance, pool: pg.Pool;
type Owner = { cookie: string; id: string; home: string };
let a: Owner, b: Owner;
const settings = {
  ...loadConfig(),
  ATG_LOCAL_REGISTRY: true,
  DATABASE_URL: LOCAL_STACK_MARK,
};
const root = '/registry/custody';
async function register(tag: string) {
  const res = await app.inject({
    method: 'POST',
    url: '/auth/register',
    payload: {
      email: tag + '@atg.local',
      displayName: tag,
      password: 'Deck-issued-43',
      politics: 'industrialist',
    },
  });
  expect(res.statusCode).toBe(201);
  const raw = res.headers['set-cookie'];
  return {
    cookie: (Array.isArray(raw) ? raw[0] : raw)!.split(';')[0]!,
    id: res.json().playerId,
    home: res.json().starterPlanetId,
  };
}
const headers = (p: Owner) => ({ 'x-atg-viewer': p.id, origin: settings.CLIENT_ORIGIN, cookie: p.cookie });
const call = (p: Owner, suffix = '', payload?: Record<string, unknown>) =>
  app.inject({ method: payload ? 'POST' : 'GET', url: root + suffix, headers: headers(p), payload });
beforeAll(async () => {
  pool = await createTestPool();
  app = await buildServer({ pool, config: settings });
  a = await register('Surveyor');
  b = await register('Broadside');
});
afterAll(async () => {
  await app?.close();
  await pool?.end();
});

const day = 86_400_000;
async function docked(p: Owner) {
  const {
    rows: [s],
  } = await pool.query(
    "SELECT id FROM ships WHERE owner_id=$1 AND hull_category='cargo' AND status='docked' ORDER BY created_at,id",
    [p.id],
  );
  return String(s.id);
}
async function within<T>(action: (c: pg.PoolClient) => Promise<T>) {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const value = await action(c);
    await c.query('COMMIT');
    return value;
  } catch (e) {
    await c.query('ROLLBACK');
    throw e;
  } finally {
    c.release();
  }
}
async function run(nowMs: number) {
  expect((await processDueEvents(pool, baseHandlers(), { nowMs })).failed).toBe(0);
}
type Kind = 'ship' | 'unit' | 'npc';
async function row(sql: string, ...values: unknown[]) {
  return (await pool.query(sql, values)).rows[0];
}
let count = 0;
async function inventory() {
  const p = await register('Officer' + ++count);
  await row("UPDATE players SET created_at=now()-interval '170 days' WHERE id=$1", p.id);
  const yard = (
    await row(
      `INSERT INTO buildings(body_id,key,level,tile_index,status,workforce)
 VALUES($1,'warehouse',1,1,'active',0) RETURNING id`,
      p.home,
    )
  ).id;
  async function add(kind: Kind) {
    const subject =
      kind === 'ship'
        ? await row(
            `INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,docked_body_id,warehouse_id)
    SELECT $1,'cargo','s','Copper Gull',x,y,'warehoused',$2,$3 FROM bodies WHERE id=$2 RETURNING id`,
            p.id,
            p.home,
            yard,
          )
        : kind === 'unit'
          ? await row(
              `INSERT INTO ground_units(owner_id,body_id,warehouse_id,unit_key,level,hp)
    VALUES($1,$2,$3,'tank_ground',2,75) RETURNING id`,
              p.id,
              p.home,
              yard,
            )
          : await row(
              `INSERT INTO npcs(gender,face,owner_id,role,people,rarity,stat_rolls)
    VALUES('she',1,$1,'merchant','vess','epic','{"ability":21}') RETURNING id`,
              p.id,
            );
    return {
      hostId: kind === 'npc' ? p.id : p.home,
      kind,
      subjectId: String(subject.id),
      requestId: randomUUID(),
    };
  }
  const at = Date.now() - 65 * day;
  const clock = { at, scale: 3600 };
  const start = (cmd: Awaited<ReturnType<typeof add>>) => packSubject(pool, p.id, cmd, clock);
  const get = async (id: string, time = at) =>
    (await custodyInventory(pool, p.id, p.home, time)).reserves.find((r) => r.id === id);
  return { p, yard, clock, start, get, add };
}
const keys = ['ship', 'unit', 'npc'] as const;
describe('physical mobile custody', () => {
  it.each(keys)('seals and restores a %s in place with a single journal entry', async (kind) => {
    const { p, yard, clock, add, start, get } = await inventory();
    const cmd = await add(kind);
    const { subjectId: id } = cmd;
    const prior = await get(id);
    expect(prior).toMatchObject({
      kind,
      blocked: null,
      receipt: null,
      warehouseTile: kind === 'npc' ? null : 2,
    });
    const [r, retry] = await Promise.all([start(cmd), start(cmd)]);
    expect(retry).toEqual(r);
    await expect(start({ ...cmd, requestId: randomUUID() })).rejects.toThrow();
    await expect(start({ ...cmd, hostId: kind === 'npc' ? p.home : p.id })).rejects.toThrow();
    expect(await get(id)).toMatchObject({ receipt: { phase: 'packing' } });
    const blocked = async () => {
      if (kind === 'npc') {
        expect((await listNpcs(pool, p.id)).some((v) => v.id === id)).toBe(false);
        await expect(assignCrew(pool, p.id, await docked(p), id)).rejects.toThrow();
        await expect(installGovernor(pool, p.id, p.home, id)).rejects.toThrow();
      } else {
        await expect(levelUpBuilding(pool, p.id, p.home, yard)).rejects.toThrow(/sealed/);
        await expect(assertUnreservedStore(pool, yard)).rejects.toThrow(/sealed/);
        await expect(
          assignDisplay(pool, p.id, { kind, assetId: id, bodyId: p.home, warehouseId: null }),
        ).rejects.toThrow();
        if (kind === 'ship') {
          await expect(setFleePolicy(pool, p.id, id, false)).rejects.toThrow(/seal/);
          await expect(retrieveShip(pool, p.id, id)).rejects.toThrow(/seal/);
          await expect(assignCrew(pool, p.id, id, (await add('npc')).subjectId)).rejects.toThrow(/seal/);
        } else {
          await expect(
            within((c) => changeUnit(c, p.id, p.home, id, 'install', clock.at)),
          ).rejects.toThrow(/seal/);
          const carrier = await docked(p);
          await expect(
            within((c) => moveUnitFreight(c, p.id, p.home, id, carrier, 'load')),
          ).rejects.toThrow(/seal/);
        }
      }
      const sale = await within(async (c) => {
        const world = await row('SELECT * FROM bodies WHERE id=$1', p.home);
        return saleAssets(c, world, p.id, clock.at, { kind, assetId: id });
      });
      expect(sale.some((x) => x.id === id)).toBe(false);
    };
    await blocked();
    await run(r.dueMs - 1);
    expect((await get(id))?.receipt?.phase).toBe('packing');
    await run(r.dueMs);
    const sealed = (await get(id, r.dueMs))!.receipt!;
    expect(sealed).toMatchObject({ phase: 'sealed', sealedMs: r.dueMs, unlockMs: r.dueMs + 60 * day });
    await blocked();
    const rev = { receiptId: r.id, revision: sealed.revision };
    const when = { at: r.dueMs + 1 };
    await expect(releaseSubject(pool, b.id, rev, when)).rejects.toThrow();
    const first = await releaseSubject(pool, p.id, rev, when);
    expect(first).toMatchObject({ phase: 'released' });
    expect(await releaseSubject(pool, p.id, rev, when)).toEqual(first);
    expect(await get(id)).toEqual(prior);
    if (kind === 'npc') expect((await listNpcs(pool, p.id)).some((v) => v.id === id)).toBe(true);
    expect((await archiveCustody(pool, p.id, { page: 0, limit: 10 })).total).toBe(1);
  });
  it.each(keys)(
    'requires presence even with a mature %s and transfers once on the real boundary',
    async (kind) => {
      const { p, yard, add, start, get } = await inventory();
      const cmd = await add(kind),
        id = cmd.subjectId;
      const r = await start(cmd);
      await run(r.dueMs);
      const { revision, unlockMs } = (await get(id))!.receipt!;
      const give = (at: number) =>
        releaseSubject(pool, p.id, { receiptId: r.id, revision, recipientId: b.id }, { at });
      const visitor = await docked(b);
      await expect(give(unlockMs!)).rejects.toThrow();
      await row('UPDATE ships SET docked_body_id=$2 WHERE id=$1', visitor, p.home);
      await expect(give(unlockMs! - 1)).rejects.toThrow();
      const [a1, a2] = await Promise.all([give(unlockMs!), give(unlockMs!)]);
      expect(a1).toEqual(a2);
      expect(a1.phase).toBe('released');
      expect(await get(id)).toBeUndefined();
      if (kind === 'npc') {
        expect(await row('SELECT * FROM npcs WHERE id=$1', id)).toMatchObject({
          owner_id: b.id,
          bound_host_type: null,
          bound_host_id: null,
          people: 'vess',
          role: 'merchant',
          rarity: 'epic',
          stat_rolls: { ability: 21 },
        });
      } else {
        const stored =
          kind === 'ship'
            ? await row('SELECT * FROM ships WHERE id=$1', id)
            : await row('SELECT * FROM ground_units WHERE id=$1', id);
        expect(stored).toMatchObject({
          owner_id: b.id,
          warehouse_id: yard,
          ...(kind === 'unit'
            ? { hp: 75, level: 2, status: 'stored', body_id: p.home }
            : { status: 'warehoused', docked_body_id: p.home }),
        });
        expect(await canLaunchPurchase(pool, id, b.id, p.home, kind)).toBe(true);
        expect(await canLaunchPurchase(pool, id, b.id, p.home, kind === 'unit' ? 'ship' : 'unit')).toBe(
          false,
        );
        expect(await canLaunchPurchase(pool, id, b.id, b.home, kind)).toBe(false);
        expect(await canLaunchPurchase(pool, randomUUID(), b.id, p.home, kind)).toBe(false);
        if (kind === 'unit') await within((c) => moveUnitFreight(c, b.id, p.home, id, visitor, 'load'));
      }
      await row('UPDATE ships SET docked_body_id=$2 WHERE id=$1', visitor, b.home);
    },
  );
  it('only admits available records in their real storage, including a full size balance', async () => {
    const { p, add, start, get, yard, clock } = await inventory();
    const hull = await add('ship'),
      unit = await add('unit'),
      person = await add('npc');
    const expectBlocked = async (order: typeof hull, issue: string) => {
      expect((await get(order.subjectId))?.blocked).toBe(issue);
      await expect(start(order)).rejects.toThrow();
    };
    await row('UPDATE buildings SET config=\'{"visibility":"public"}\' WHERE id=$1', yard);
    await expectBlocked(hull, 'displayed');
    await expectBlocked(unit, 'displayed');
    await row("UPDATE buildings SET config='{}' WHERE id=$1", yard);
    await row('UPDATE ground_units SET warehouse_id=NULL WHERE id=$1', unit.subjectId);
    await expectBlocked(unit, 'yard');
    await row('UPDATE ships SET cargo=\'{"ore":0.1}\' WHERE id=$1', hull.subjectId);
    await expectBlocked(hull, 'hold');
    await row("UPDATE ships SET cargo='{}',settlers=1,settlers_actives=1 WHERE id=$1", hull.subjectId);
    await expectBlocked(hull, 'hold');
    await row('UPDATE ships SET settlers=0,settlers_actives=0 WHERE id=$1', hull.subjectId);
    const until = clock.at + 10;
    await row('UPDATE npcs SET account_bound_until=$2 WHERE id=$1', person.subjectId, new Date(until));
    await expectBlocked(person, 'bound');
    expect((await get(person.subjectId, until))?.blocked).toBeNull();
    await row(
      "UPDATE npcs SET bound_host_type='ship',bound_host_id=$2 WHERE id=$1",
      person.subjectId,
      hull.subjectId,
    );
    await expectBlocked(hull, 'crewed');
    await expect(start(person)).rejects.toThrow();
    await row('UPDATE npcs SET bound_host_type=NULL,bound_host_id=NULL WHERE id=$1', person.subjectId);
    for (let i = 0; i < 5; i++) await add('ship');
    expect((await get(hull.subjectId))!.vehicle?.berth).toMatchObject({ capacity: 6, used: 6 });
    expect((await get(hull.subjectId))!.blocked).toBeNull();
    const other = await add('ship');
    await expectBlocked(hull, 'full');
    await row('DELETE FROM ships WHERE id=$1', other.subjectId);
    expect((await start(hull)).phase).toBe('packing');
    expect((await get(hull.subjectId))!.vehicle?.berth).toMatchObject({ capacity: 6, used: 6 });
  });
  it('keeps unposted people independent of actual damage and loss of a warehouse', async () => {
    const { p, yard, add, start, get, clock } = await inventory();
    const records = await Promise.all(keys.map(add));
    const seals = [];
    for (const record of records) seals.push(await start(record));
    const time = clock.at + 1;
    await within((c) => hitStore(c, yard, time, 0));
    await within((c) => hitStore(c, randomUUID(), time, 1));
    for (const cmd of records) expect((await get(cmd.subjectId))?.receipt?.phase).toBe('packing');
    await within((c) => hitStore(c, yard, time + 1, 1));
    for (const cmd of records)
      expect((await get(cmd.subjectId))?.receipt?.phase ?? null).toBe(
        cmd.kind === 'npc' ? 'packing' : null,
      );
    await within((c) => loseHost(c, p.home, time + 2, 'capture'));
    await run(seals[0]!.dueMs);
    const history = await archiveCustody(pool, p.id, { page: 0, limit: 10 });
    expect(history.entries.map((e) => e.phase).sort()).toEqual(['interrupted', 'interrupted', 'sealed']);
  });
  it('blocks stale releases after conquest and keeps live health if the store alone was lost', async () => {
    const { p, add, yard, start, get } = await inventory();
    const tank = await add('unit'),
      ship = await add('ship');
    const s = await start(ship),
      u = await start(tank);
    await run(s.dueMs);
    const now = u.dueMs + 6;
    await within((c) => hitStore(c, yard, now, 100));
    await row('DELETE FROM buildings WHERE id=$1', yard);
    expect((await get(tank.subjectId))!.receipt?.phase).toBe('sealed');
    expect(
      (await releaseSubject(pool, p.id, { receiptId: u.id, revision: 1 }, { at: now + 1 })).phase,
    ).toBe('released');
    expect(await row('SELECT hp,warehouse_id FROM ground_units WHERE id=$1', tank.subjectId)).toEqual({
      hp: 75,
      warehouse_id: null,
    });
    await within((c) => loseHost(c, p.home, now + 2, 'capture'));
    await expect(
      releaseSubject(pool, p.id, { receiptId: s.id, revision: 1 }, { at: now + 3 }),
    ).rejects.toThrow();
    expect(
      (await archiveCustody(pool, p.id, { page: 0, limit: 10 })).entries.map((e) => e.phase).sort(),
    ).toEqual(['conquered', 'released']);
  });
  it('rejects a posting that changes before the due event and never clones lost hardware', async () => {
    const { p, add, start } = await inventory();
    const hull = await add('ship'),
      person = await add('npc');
    const s = await start(hull);
    await start(person);
    await row('DELETE FROM ships WHERE id=$1', hull.subjectId);
    await row(
      "UPDATE npcs SET bound_host_type='planet',bound_host_id=$2 WHERE id=$1",
      person.subjectId,
      p.home,
    );
    await run(s.dueMs + 1);
    const ended = await archiveCustody(pool, p.id, { page: 0, limit: 10 });
    expect(ended.entries.map((e) => e.phase)).toEqual(['lost', 'lost']);
    expect(await row('SELECT 1 FROM ships WHERE id=$1', hull.subjectId)).toBeUndefined();
    expect((await row('SELECT bound_host_id FROM npcs WHERE id=$1', person.subjectId)).bound_host_id).toBe(
      p.home,
    );
  });

  it('recognizes both new and old mixed-case retrieval orders', async () => {
    const { p, add, start, get, clock } = await inventory();
    // A stored hull only leaves into a free berth.
    await row("INSERT INTO buildings(body_id,key,level,tile_index,status,workforce) VALUES($1,'spaceport',1,2,'active',0)", p.home);
    const hull = await add('ship'),
      id = hull.subjectId;
    await setFleePolicy(pool, p.id, id, false);
    expect((await row('SELECT flee_armed FROM ships WHERE id=$1', id)).flee_armed).toBe(false);
    await retrieveShip(pool, p.id, id.toUpperCase(), { nowMs: clock.at, timeScale: 3600 });
    const ev = await row(
      "SELECT id,payload FROM events WHERE kind='ship_retrieved' AND lower(payload->>'shipId')=$1",
      id,
    );
    expect(ev.payload.shipId).toBe(id);
    await row(
      "UPDATE events SET payload=jsonb_set(payload,'{shipId}',to_jsonb($2::text)) WHERE id=$1",
      ev.id,
      id.toUpperCase(),
    );
    expect((await get(id))?.blocked).toBe('busy');
    await expect(retrieveShip(pool, p.id, id)).rejects.toThrow(/Redeployment is already in progress/);
    await expect(start(hull)).rejects.toThrow();
  });
  it('prevents a stale departure from bypassing the physical lock', async () => {
    const { p, add, start, get, clock } = await inventory();
    const hull = await add('ship'),
      id = hull.subjectId;
    await start(hull);
    await row(
      "INSERT INTO events(kind, due_at, payload) VALUES ('ship_retrieved',$1,$2)",
      new Date(clock.at + 5),
      { shipId: id.toUpperCase(), bodyId: p.home, ownerId: p.id },
    );
    await run(clock.at + 6);
    expect((await get(id))?.receipt?.phase).toBe('packing');
    expect((await row('SELECT status FROM ships WHERE id=$1', id)).status).toBe('warehoused');
  });
  it('serializes competing packing and departure on the physical ship', async () => {
    const { p, add, start, get, clock } = await inventory();
    const hull = await add('ship'),
      id = hull.subjectId;
    let jobs!: Promise<PromiseSettledResult<unknown>[]>;
    await within(async (c) => {
      await c.query('SELECT id FROM ships WHERE id=$1 FOR UPDATE', [id]);
      jobs = Promise.allSettled([
        start(hull),
        retrieveShip(pool, p.id, id.toUpperCase(), { nowMs: clock.at, timeScale: 3600 }),
      ]);
    });
    const outcomes = await jobs;
    expect(outcomes.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const order = await row(
      "SELECT payload FROM events WHERE kind='ship_retrieved' AND processed_at IS NULL AND lower(payload->>'shipId')=$1",
      id,
    );
    expect(!!order).toBe(outcomes[1]!.status === 'fulfilled');
    expect(!!(await get(id))?.receipt).toBe(!order);
  });
  it('excludes a running processor but ignores spent momentum', async () => {
    const { add, start, get, clock } = await inventory();
    const hull = await add('ship'),
      id = hull.subjectId;
    for (const active of [{ runPct: 25 }, { runPct: 0, processEndsAtMs: clock.at + 1 }]) {
      await row('UPDATE ships SET conversions=$1 WHERE id=$2', { module: active }, id);
      expect((await get(id))?.blocked).toBe('busy');
      await expect(start(hull)).rejects.toThrow();
    }
    await row(
      'UPDATE ships SET conversions=$1 WHERE id=$2',
      { jump_primer: { runPct: 0, boostUntilMs: clock.at - 1 } },
      id,
    );
    expect((await get(id))?.blocked).toBeNull();
    await start(hull);
  });
});
