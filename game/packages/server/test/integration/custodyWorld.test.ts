/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @verifies docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @verifies docs/BACKLOG.md#O5-27 | docs/DAT.md §14.98 | docs/SCHEMA.md §138 */
/** @verifies docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import { randomUUID } from 'node:crypto';
import { describe, it, beforeAll, afterAll, expect, beforeEach } from 'vitest';
import type { Pool, PoolClient } from 'pg';
import { config } from '../../src/config.js';
import { COMBAT } from '@atg/shared';
import { conquer } from '../../src/services/combatPlunder.js';
import { DamageList } from '../../src/services/stellarReports.js';
import { evacuateStores } from '../../src/services/stellarLoss.js';
import { gateOnClient } from '../../src/services/stargates.js';
import { createTestPool, readyTestHull, LUCK_PEPPER } from './helpers.js';
import { registerPlayer } from '../../src/services/players.js';
import { loadOwnedPlanet } from '../../src/services/planets.js';
import { lockWorlds } from '../../src/services/exchangeBase.js';
import { moveUnitFreight } from '../../src/services/combatStorage.js';
import { refuelShip, transferCargo, provisionShip } from '../../src/services/ships.js';
import { runAutoTrade } from '../../src/services/hoverTrade.js';
import { requireWorldService, worldMode } from '../../src/custody/worldAccess.js';
import { assignBuildingPost } from '../../src/services/buildingPosts.js';
import { packSubject, custodyInventory, releaseSubject } from '../../src/custody/deposit.js';
import { hitWorld, loseHost } from '../../src/custody/incidents.js';
import { processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';

let pool: Pool, actor: string, guest: string, home: string, w: string;
const D = 86400000;
const base = Date.UTC(2025, 1, 1);
const scale = config.TIME_SCALE;
const now = { at: base, scale };
const packing = Math.round((2 * D) / scale);
const due = base + packing;
const pick = async (sql: string, ...values: unknown[]) => (await pool.query(sql, values)).rows[0];
const order = (id = w) => ({ hostId: id, subjectId: id, kind: 'world' as const, requestId: randomUUID() });
const prepare = () => packSubject(pool, actor, order(), now);
const view = () => custodyInventory(pool, actor, w, base);
const release = (id: string, at: number, user = actor) =>
  releaseSubject(pool, user, { receiptId: id, revision: 1 }, { at, scale });
const phase = async (id: string) =>
  (await pick('SELECT phase FROM custody_receipts WHERE id=$1', id)).phase;
async function through(ms: number) {
  const result = await processDueEvents(pool, baseHandlers(scale), { nowMs: ms });
  expect(result.failed).toBe(0);
}
async function tx<T>(body: (c: PoolClient) => Promise<T>) {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const result = await body(c);
    await c.query('COMMIT');
    return result;
  } catch (err) {
    await c.query('ROLLBACK');
    throw err;
  } finally {
    c.release();
  }
}
beforeAll(async () => {
  pool = await createTestPool();
  const spawn = (name: string) =>
    registerPlayer(pool, {
      displayName: name,
      email: name + '@test.local',
      password: 'Example-Bay-384',
      universeSeed: 'sleet', luckPepper: LUCK_PEPPER,
      politics: 'civic',
    });
  const first = await spawn('Portman');
  actor = first.playerId;
  guest = (await spawn('Walker')).playerId;
  home = first.spawn.starterPlanetId;
  await pick('UPDATE players SET created_at=$1 WHERE id=$2', new Date(base - 86 * D), actor);
});
afterAll(() => pool.end());
beforeEach(async () => {
  // Only the isolated integration database. Each case begins at the
  // same simulation cursor with one scheduled job in its own settlement.
  await pool.query('DELETE FROM events');
  w = (
    await pick(
      "INSERT INTO bodies(body_type,name,x,y,seed,owner_id,size,climate,quality,tiles,population,pop_as_of,colonized_at) VALUES('planet','Beryl',103,55,$1,$2,'m','temperate','C',24,201,$3,$3) RETURNING id",
      randomUUID(),
      actor,
      new Date(base),
    )
  ).id;
  await pick(
    "INSERT INTO planet_stock(body_id,resource,amount_t,rate_t_per_day,as_of) VALUES($1,'ore',9,2,$2),($1,'water',12,0,$2),($1,'food_1',12,0,$2)",
    w,
    new Date(base),
  );
  await pick("INSERT INTO events(due_at,kind,payload) VALUES ($1,'pop_daily',$2)", new Date(due + 800), {
    bodyId: w,
  });
});
describe('protected colony counter', () => {
  it('protects the home, authority, minimum age and invisible records', async () => {
    expect((await custodyInventory(pool, actor, home, base)).planet.blocked).toBe('home');
    await expect(packSubject(pool, actor, order(home), now)).rejects.toThrow();
    await expect(packSubject(pool, guest, order(), now)).rejects.toThrow();
    await expect(custodyInventory(pool, guest, w, base)).rejects.toThrow();
    await expect(packSubject(pool, actor, order(), { ...now, at: base - 84 * D })).rejects.toThrow(
      /young/,
    );
    await expect(packSubject(pool, actor, { ...order(), subjectId: home }, now)).rejects.toThrow();
    expect((await view()).planet).toMatchObject({ receipt: null, blocked: null, population: 201 });
  });
  it('rechecks the same title, admits only one claimant, seals once, then restarts once', async () => {
    const p = order();
    const [a, b] = await Promise.all([packSubject(pool, actor, p, now), packSubject(pool, actor, p, now)]);
    expect(b.id).toBe(a.id);
    await expect(prepare()).rejects.toThrow();
    expect(a.dueMs).toBe(due);
    await through(due - 1);
    expect((await view()).planet.receipt).toMatchObject({ phase: 'packing', id: a.id });
    expect(await tx((c) => loadOwnedPlanet(c, actor, w))).toHaveProperty('quality', 'C');
    await expect(tx((c) => lockWorlds(c, [w]))).rejects.toThrow();
    await through(due);
    const { planet } = await view();
    expect(planet.receipt).toMatchObject({ phase: 'sealed', sealedMs: due, revision: 1 });
    expect(planet.calendar).toMatchObject({
      total: 1,
      nextMs: 800,
      groups: [{ key: 'people', count: 1, nextMs: 800 }],
    });
    const stock = async () =>
      pick("SELECT amount_t,rate_t_per_day FROM planet_stock WHERE resource='ore' AND body_id=$1", w);
    expect(Number((await stock()).amount_t)).toBeCloseTo(13, 5);
    expect(Number((await stock()).rate_t_per_day)).toBe(0);
    await expect(tx((c) => loadOwnedPlanet(c, actor, w))).rejects.toThrow();
    await expect(tx((c) => lockWorlds(c, [w, home]))).rejects.toThrow();
    await expect(release(a.id, due + 50, guest)).rejects.toThrow();
    await expect(
      releaseSubject(pool, actor, { receiptId: a.id, revision: 0 }, { at: due + 50, scale }),
    ).rejects.toThrow();
    const open = due + 61 * D;
    await expect(
      releaseSubject(
        pool,
        actor,
        { receiptId: a.id, revision: 1, recipientId: guest },
        { at: open, scale },
      ),
    ).rejects.toThrow();
    const results = await Promise.all([release(a.id, open), release(a.id, open)]);
    expect(results[0]).toEqual(results[1]);
    expect(results[0].phase).toBe('released');
    expect((await view()).planet.receipt).toBeNull();
    expect(Number((await stock()).amount_t)).toBeCloseTo(13, 5);
    expect(
      await pick(
        "SELECT count(*)::int AS n,min(due_at) AS resume FROM events WHERE kind='pop_daily' AND payload->>'bodyId'=$1 AND processed_at IS NULL",
        w,
      ),
    ).toMatchObject({ n: 1, resume: new Date(open + 800) });
    expect(await tx((c) => loadOwnedPlanet(c, actor, w))).toHaveProperty('quality', 'C');
  });
  it('keeps the lines of a farm, and the days that a refit still needs', async () => {
    const day = Math.round(D / scale), ready = due + day;
    const farm = (lines: object[]) => [{ recipe: 'food_1', on: true }, { recipe: 'food_2', on: false }, ...lines];
    const { id } = await pick(
      "INSERT INTO buildings(body_id,key,level,status,workforce,tile_index,recipe,lines) VALUES($1,'farm',3,'active',20,1,'food_1',$2) RETURNING id",
      w, JSON.stringify(farm([{ recipe: 'food_3', on: true, readyAt: new Date(ready).toISOString(), worksMs: day }])));
    await pick("INSERT INTO events(due_at,kind,payload) VALUES($1,'retool_complete',$2)", new Date(ready), { buildingId: id, line: 'food_3' });
    const lines = async () => (await pick('SELECT lines FROM buildings WHERE id=$1', id)).lines;
    const asleep = await prepare();
    await through(due);
    // Nothing ends while the world sleeps.
    const open = due + 70 * D;
    await through(open);
    expect((await lines())[2]).toHaveProperty('readyAt');
    await release(asleep.id, open);
    expect(await lines()).toEqual(farm([{ recipe: 'food_3', on: true, readyAt: new Date(open + day).toISOString(), worksMs: day }]));
    expect((await pick("SELECT due_at FROM events WHERE kind='retool_complete' AND processed_at IS NULL AND payload->>'buildingId'=$1", id)).due_at)
      .toEqual(new Date(open + day));
    await through(open + day);
    expect(await lines()).toEqual(farm([{ recipe: 'food_3', on: true }]));
  });
  it('separates admission from damage, receipts, external movement and paid activities', async () => {
    const first = await prepare();
    await tx((c) => hitWorld(c, w, base + 1, 0));
    expect(await phase(first.id)).toBe('packing');
    await tx((c) => hitWorld(c, w, base + 1, 1));
    expect(await phase(first.id)).toBe('interrupted');
    const second = await packSubject(pool, actor, order(), { at: base + 2, scale });
    await through(second.dueMs);
    await tx((c) => hitWorld(c, w, second.dueMs + 1, 12));
    expect(await phase(second.id)).toBe('sealed');
    for (const action of [
      'observation',
      'outbound',
      'departure',
      'guestPickup',
      'crossingFree',
      'combat',
      'foreclose',
      'externalFlight',
    ] as const) {
      await tx((c) => requireWorldService(c, w, action));
    }
    for (const action of [
      'production',
      'credits',
      'staff',
      'hostSupply',
      'civilLanding',
      'garrison',
      'install',
      'crossingPaid',
      'newCustody',
      'exodus',
      'newMarket',
    ] as const) {
      await expect(tx((c) => requireWorldService(c, w, action))).rejects.toMatchObject({
        code: 'not_available',
      });
    }
    expect(
      await tx((c) =>
        runAutoTrade(
          c,
          {
            id: randomUUID(),
            status: 'hovering',
            owner_id: guest,
            hover_body_id: w,
            auto_trade: [{ resource: 'ore', belowT: 2, buyT: 1 }],
          },
          second.dueMs + 5,
        ),
      ),
    ).toBe(0);
  });
  it.each([false, true])(
    'keeps the orbit open but refuses a paid crossing with a sealed endpoint (reversed %s)',
    async (reverse) => {
      const { id } = await pick(
        "INSERT INTO stargates(a_body_id,b_body_id,owner_id,status,toll_resource,toll_amount) VALUES ($1,$2,$3,'active','ore',1) RETURNING id",
        reverse ? home : w,
        reverse ? w : home,
        actor,
      );
      const origin = reverse ? home : w;
      const visitor = (
        await pick(
          `INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,hover_body_id,fuel,cargo)
      SELECT $1,'cargo','s','Evening',x,y,'hovering',id,'{"cold":5}','{"ore":2}' FROM bodies WHERE id=$2 RETURNING id`,
          guest,
          origin,
        )
      ).id;
      await readyTestHull(pool, visitor);
      const order = await prepare();
      await through(due);
      expect(await phase(order.id)).toBe('sealed');
      const before = await pick(
        "SELECT amount_t,as_of FROM planet_stock WHERE body_id=$1 AND resource='ore'",
        w,
      );
      const passage = () => tx((c) => gateOnClient(c, guest, visitor, id, { nowMs: due + 211 }));
      await expect(passage()).rejects.toMatchObject({ code: 'not_available' });
      expect(await pick('SELECT cargo,status FROM ships WHERE id=$1', visitor)).toEqual({
        cargo: { ore: 2 },
        status: 'hovering',
      });
      expect((await pick('SELECT last_a_to_b FROM stargates WHERE id=$1', id)).last_a_to_b).toBeNull();
      await pick('UPDATE stargates SET toll_resource=NULL,toll_amount=0 WHERE id=$1', id);
      await passage();
      expect(await pick('SELECT cargo,status FROM ships WHERE id=$1', visitor)).toEqual({
        cargo: { ore: 2 },
        status: 'idle',
      });
      expect(
        await pick("SELECT amount_t,as_of FROM planet_stock WHERE body_id=$1 AND resource='ore'", w),
      ).toEqual(before);
      expect(await phase(order.id)).toBe('sealed');
    },
  );
  it.each(['nova', 'extinction', 'capture'] as const)(
    'closes the right at %s and disposes of suspended appointments',
    async (reason) => {
      const a = await prepare();
      await through(due);
      await tx(async (c) => {
        await c.query('SELECT id FROM bodies WHERE id=$1 FOR UPDATE', [w]);
        if (reason === 'capture') {
          const before = (
            await c.query("SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource='ore'", [w])
          ).rows[0];
          await conquer(
            c,
            { id: randomUUID(), actor_id: randomUUID(), body_id: w, owner_id: guest, defender_id: actor },
            'Beryl',
            due + 931,
          );
          const after = (
            await c.query("SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource='ore'", [w])
          ).rows[0];
          expect(Number(after.amount_t)).toBeCloseTo(Number(before.amount_t) * COMBAT.plunderFraction, 6);
        } else {
          if (reason === 'nova')
            await evacuateStores(c, { id: w, x: 103, y: 55 }, due + 931, new DamageList('Merope'));
          else await loseHost(c, w, due + 931, reason);
          await c.query('UPDATE bodies SET owner_id=NULL WHERE id=$1', [w]);
        }
      });
      expect((await pick('SELECT owner_id FROM bodies WHERE id=$1', w)).owner_id).toBe(
        reason === 'capture' ? guest : null,
      );
      expect(await phase(a.id)).toBe(reason === 'capture' ? 'conquered' : 'lost');
      expect(await worldMode(pool, w)).toBe('active');
      expect(await pick('SELECT 1 FROM custody_paused WHERE receipt_id=$1', a.id)).toBeUndefined();
      const job = await pick(
        "SELECT due_at FROM events WHERE kind='pop_daily' AND payload->>'bodyId'=$1 AND processed_at IS NULL",
        w,
      );
      if (reason === 'capture') expect(+job.due_at).toBe(due + 1731);
      else expect(job).toBeUndefined();
      await expect(release(a.id, due + 1000)).rejects.toThrow();
    },
  );

  const hauler = async (who = guest) =>
    String(
      (
        await pick(
          "INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,docked_body_id,docked_at,fuel) VALUES ($1,'cargo','s','Star rat',103,55,'docked',$2,$3,$4) RETURNING id",
          who,
          w,
          new Date(base),
          { gas: 2 },
        )
      ).id,
    );
  const asset = async (who: string, status: 'stored' | 'escrow') =>
    String(
      (
        await pick(
          "INSERT INTO ground_units(body_id,owner_id,unit_key,hp,level,status) VALUES($1,$2,'turret_light',70,1,$3) RETURNING id",
          w,
          who,
          status,
        )
      ).id,
    );
  it.each(['stored', 'escrow'] as const)(
    'lets a guest remove their own %s unit but refuses new deliveries',
    async (status) => {
      const id = await asset(guest, status),
        ship = await hauler();
      const owned = await asset(actor, 'stored'),
        carrier = await hauler(actor);
      await prepare();
      await through(due);
      await expect(tx((c) => moveUnitFreight(c, actor, w, owned, carrier, 'load'))).rejects.toThrow();
      await tx((c) => moveUnitFreight(c, guest, w, id, ship, 'load'));
      await expect(tx((c) => moveUnitFreight(c, guest, w, id, ship, 'unload'))).rejects.toThrow();
      expect(await pick('SELECT ship_id,status,owner_id FROM ground_units WHERE id=$1', id)).toMatchObject(
        { ship_id: ship, status: 'cargo', owner_id: guest },
      );
    },
  );
  it('cannot pay with a stopped world or receive its supplies', async () => {
    const ship = await hauler(actor);
    await prepare();
    await through(due);
    await expect(refuelShip(pool, actor, ship, { nowMs: due + 10 })).rejects.toThrow(/Supplies/);
    await expect(provisionShip(pool, actor, ship, { nowMs: due + 10 })).rejects.toThrow(/Supplies/);
    await expect(
      transferCargo(
        pool,
        actor,
        ship,
        { direction: 'load', resource: 'ore', tons: 1 },
        { nowMs: due + 10 },
      ),
    ).rejects.toThrow(/Supplies/);
    expect(
      Number(
        (await pick("SELECT amount_t FROM planet_stock WHERE resource='ore' AND body_id=$1", w)).amount_t,
      ),
    ).toBeCloseTo(13, 5);
  });
  it('ignores a stale open status at the exact expiration and rechecks a later conflicting offer', async () => {
    const ship = await hauler();
    const deal = await pick(
      "INSERT INTO manual_offers(body_id,buyer_id,ship_id,get_resource,get_t,give_resource,give_t,created_at,expires_at) VALUES($1,$2,$3,'water',2,'ore',2,$4,$5) RETURNING id",
      w,
      guest,
      ship,
      new Date(base - 100),
      new Date(base + 10),
    );
    expect((await view()).planet.blocked).toBe('openMarket');
    await expect(prepare()).rejects.toThrow();
    const h = await packSubject(pool, actor, order(), { at: base + 10, scale });
    await pick('UPDATE manual_offers SET expires_at=$2 WHERE id=$1', deal.id, new Date(h.dueMs + 1));
    await through(h.dueMs);
    expect(await phase(h.id)).toBe('interrupted');
    expect(await worldMode(pool, w)).toBe('active');
  });
  it('does not use a sleeping berth to endorse a new personnel handover', async () => {
    const beneficiary = (
      await registerPlayer(pool, {
        displayName: 'Courier',
        email: 'courier@test.local',
        password: 'Example-Bay-384',
        universeSeed: 'sleet', luckPepper: LUCK_PEPPER,
        politics: 'civic',
      })
    ).playerId;
    const person = await pick(
      "INSERT INTO npcs(gender,face,owner_id,role,people,rarity,stat_rolls) VALUES ('she',1,$1,'merchant','vess','epic',$2) RETURNING id",
      actor,
      { ability: 21 },
    );
    const held = await packSubject(
      pool,
      actor,
      { kind: 'npc', hostId: actor, subjectId: person.id, requestId: randomUUID() },
      now,
    );
    const post = await pick("INSERT INTO buildings(body_id,key,tile_index,status) VALUES($1,'depot',0,'active') RETURNING id", w);
    await expect(assignBuildingPost(pool, actor, w, post.id, person.id, base)).rejects.toMatchObject({ code: 'not_available' });
    const ship = await hauler(beneficiary);
    await prepare();
    await through(due);
    expect(await phase(held.id)).toBe('sealed');
    await expect(assignBuildingPost(pool, actor, w, post.id, person.id, due)).rejects.toMatchObject({ code: 'not_available' });
    const give = () =>
      releaseSubject(
        pool,
        actor,
        { receiptId: held.id, revision: 1, recipientId: beneficiary },
        { at: due + 61 * D, scale },
      );
    await expect(give()).rejects.toThrow(/docked/);
    await pick('UPDATE ships SET docked_body_id=$2 WHERE id=$1', ship, home);
    expect((await give()).phase).toBe('released');
  });
});
