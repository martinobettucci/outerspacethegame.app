/** @verifies docs/BACKLOG.md#O6-72 | docs/DAT.md §14.27 */
/** @verifies docs/BACKLOG.md#O5-24 | docs/GAME_BOOK.md §16 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §3/§7.7 | docs/SCHEMA.md §123 | docs/DAT.md §14.103 */
/** An article leaves, comes back and leaves again, and its claim names who
 * made it. Refusals are asked over HTTP with the cookie of the person. */
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { COLONIZER_ITEM_KEY, CRUSADER, makerShare } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { archiveCustody, custodyInventory, packSubject, releaseSubject } from '../../src/custody/deposit.js';
import { notices } from '../../src/messages/catalogue.js';
import { collectExchangeClaim } from '../../src/services/exchangeBase.js';
import { unloadItemCargo } from '../../src/services/gear.js';
import { maybeGrantFreeColonizer } from '../../src/services/planets.js';
import { processDueEvents, type GameEvent } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';
import { LOCAL_STACK_MARK } from './reservation.js';

const day = 86_400_000;
const root = '/registry/custody';
type Kind = 'ship' | 'unit' | 'npc' | 'article' | 'card';
interface Person { id: string; home: string; cookie: string; name: string }
let pool: pg.Pool;
let app: FastifyInstance;
/** The counter reads this address as the mark of a local game. The server
 * under test only uses the pool given to it. */
const local = {
  ...config, ATG_LOCAL_REGISTRY: true, UNIVERSE_SEED: randomUUID(),
  DATABASE_URL: LOCAL_STACK_MARK,
};

async function join(name: string): Promise<Person> {
  const reply = await app.inject({ method: 'POST', url: '/auth/register',
    payload: { email: `${randomUUID()}@test.local`, displayName: name, password: 'testing-new-account-321', politics: 'industrialist' } });
  expect(reply.statusCode, reply.body).toBe(201);
  const header = reply.headers['set-cookie'];
  const { playerId: id, starterPlanetId: home } = reply.json();
  await pool.query("UPDATE players SET created_at=now()-interval '300 days' WHERE id=$1", [id]);
  return { id, home, name, cookie: (Array.isArray(header) ? header[0] : header)!.split(';')[0]! };
}
const call = (p: Person, suffix: string, payload?: Record<string, unknown>) => app.inject({
  method: payload ? 'POST' : 'GET', url: root + suffix, payload,
  headers: { 'x-atg-viewer': p.id, origin: config.CLIENT_ORIGIN, cookie: p.cookie },
});
const one = async (sql: string, values: unknown[] = []) => (await pool.query(sql, values)).rows[0];
async function within<T>(action: (c: pg.PoolClient) => Promise<T>) {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const value = await action(c);
    await c.query('COMMIT');
    return value;
  } catch (error) {
    await c.query('ROLLBACK');
    throw error;
  } finally {
    c.release();
  }
}
async function run(nowMs: number) {
  expect((await processDueEvents(pool, baseHandlers(), { nowMs })).failed).toBe(0);
}
const makerRow = (id: string) => one('SELECT kind,maker_id FROM asset_makers WHERE subject_id=$1', [id]);

let turn = 900_000_000;
const deliver = (s: CombatSite, kind: GameEvent['kind'], payload: Record<string, unknown>) =>
  s.apply({ id: String(++turn), kind, dueAt: new Date(s.now), payload });

/** An article built by the workshop of this world, through its real event. */
async function made(p: Person, itemKey = 'plan_mine') {
  await deliver(new CombatSite(pool), 'item_fabricated', { bodyId: p.home, itemKey, playerId: p.id });
  const row = await one('SELECT id FROM planet_items WHERE body_id=$1 AND item_key=$2 ORDER BY created_at DESC,id LIMIT 1', [p.home, itemKey]);
  return String(row.id);
}
const order = (p: Person, subjectId: string, kind: Kind = 'card') =>
  ({ hostId: kind === 'npc' ? p.id : p.home, subjectId, kind, requestId: randomUUID() });
async function sealed(p: Person, subjectId: string, at: number, kind: Kind = 'card') {
  const receipt = await packSubject(pool, p.id, order(p, subjectId, kind), { at, scale: 3600 });
  await run(receipt.dueMs);
  return { receiptId: receipt.id, revision: 1, sealedMs: receipt.dueMs };
}
const entry = async (p: Person, id: string) =>
  (await archiveCustody(pool, p.id, {})).entries.find((x) => x.id === id)!;

beforeAll(async () => {
  pool = await createTestPool();
  app = await buildServer({ pool, config: local });
});
afterAll(async () => {
  await app?.close();
  await pool?.end();
});

describe('an article that came back may leave again', () => {
  it('gives a second packing, a second claim and sixty new days, and refuses the first claim by name', async () => {
    const p = await join('Keeper');
    const id = await made(p);
    const start = Date.now() - 130 * day;
    const first = await sealed(p, id, start);
    const firstBody = { receiptId: first.receiptId, revision: first.revision };
    await releaseSubject(pool, p.id, firstBody, { at: start + day });

    // A lost answer may be asked again while no other claim exists.
    const again = await call(p, '/release', firstBody);
    expect(again.statusCode, again.body).toBe(200);
    expect(again.json().phase).toBe('released');

    const second = await sealed(p, id, start + 2 * day);
    expect(second.receiptId).not.toBe(first.receiptId);
    const [now, before] = [await entry(p, second.receiptId), await entry(p, first.receiptId)];
    expect(now).toMatchObject({ phase: 'sealed', superseded: false, unlockMs: second.sealedMs + 60 * day });
    expect(before).toMatchObject({ phase: 'released', superseded: true, unlockMs: first.sealedMs + 60 * day });

    for (const revision of [1, 2]) {
      const replay = await call(p, '/release', { ...firstBody, revision });
      expect(replay.statusCode, replay.body).toBe(409);
      expect(replay.json().message).toBe(notices.claimVoidExportedAgain.en);
    }
    // The refused replay changed nothing: the live claim still works, once.
    expect((await entry(p, second.receiptId)).phase).toBe('sealed');
    const back = await call(p, '/release', { receiptId: second.receiptId, revision: 1 });
    expect(back.statusCode, back.body).toBe(200);
    expect((await pool.query('SELECT id FROM planet_items WHERE id=$1', [id])).rowCount).toBe(1);
    expect((await call(p, '/release', firstBody)).statusCode).toBe(409);
  });

  it('keeps the former claim void after the second one has ended or was interrupted', async () => {
    const p = await join('Twice');
    const id = await made(p);
    const start = Date.now() - 90 * day;
    const first = await sealed(p, id, start);
    await releaseSubject(pool, p.id, { receiptId: first.receiptId, revision: 1 }, { at: start + day });
    const pending = await packSubject(pool, p.id, order(p, id), { at: start + 2 * day, scale: 3600 });
    await pool.query("DELETE FROM events WHERE kind='custody_due' AND payload->>'receiptId'=$1", [pending.id]);
    const replay = await call(p, '/release', { receiptId: first.receiptId, revision: 1 });
    expect(replay.json().message).toBe(notices.claimVoidExportedAgain.en);
  });

  it('two orders sent together give one claim, on a first export and on a second', async () => {
    const p = await join('Racer');
    const id = await made(p);
    const together = async () => {
      const replies = await Promise.all([1, 2, 3].map(() => call(p, '/pack', order(p, id))));
      expect(replies.map((r) => r.statusCode).sort()).toEqual([200, 409, 409]);
      return replies.find((r) => r.statusCode === 200)!.json().id as string;
    };
    const active = async () => (await pool.query(
      "SELECT id FROM custody_receipts WHERE subject_id=$1 AND phase IN ('packing','sealed')", [id])).rows;
    const first = await together();
    expect(await active()).toEqual([{ id: first }]);
    // Close the first one without waiting two game days at speed 1.
    await within(async (c) => {
      await c.query("UPDATE custody_receipts SET phase='interrupted',revision=1,ended_ms=ordered_ms,reason='damage' WHERE id=$1", [first]);
      await c.query("INSERT INTO custody_events SELECT id,1,'interrupted',ended_ms,'damage' FROM custody_receipts WHERE id=$1", [first]);
    });
    const second = await together();
    expect(second).not.toBe(first);
    expect(await active()).toEqual([{ id: second }]);
    expect((await pool.query('SELECT id FROM custody_receipts WHERE subject_id=$1', [id])).rowCount).toBe(2);
  });

  it.each(['ship', 'unit', 'npc', 'article'] as const)('serves a %s twice', async (kind) => {
    const p = await join('Captain ' + kind);
    const yard = (await one(
      `INSERT INTO buildings(body_id,key,level,tile_index,status,workforce) VALUES($1,'warehouse',1,1,'active',0) RETURNING id`, [p.home])).id;
    const id = kind === 'article' ? await made(p, 'junk_collector') : String((await one(
      kind === 'ship'
        ? `INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,docked_body_id,warehouse_id)
             SELECT $1,'cargo','s','Copper Gull',x,y,'warehoused',$2,$3 FROM bodies WHERE id=$2 RETURNING id`
        : kind === 'unit'
          ? `INSERT INTO ground_units(owner_id,body_id,warehouse_id,unit_key,level,hp) VALUES($1,$2,$3,'tank_ground',2,75) RETURNING id`
          : `INSERT INTO npcs(gender,face,owner_id,role,people,rarity,stat_rolls) VALUES('she',1,$1,'merchant','vess','epic','{"ability":21}') RETURNING id`,
      kind === 'npc' ? [p.id] : [p.id, p.home, yard])).id);
    const start = Date.now() - 70 * day;
    const first = await sealed(p, id, start, kind);
    await releaseSubject(pool, p.id, { receiptId: first.receiptId, revision: 1 }, { at: start + day });
    const second = await sealed(p, id, start + 2 * day, kind);
    expect((await entry(p, second.receiptId)).phase).toBe('sealed');
    expect((await call(p, '/release', { receiptId: first.receiptId, revision: 1 })).statusCode).toBe(409);
    await releaseSubject(pool, p.id, { receiptId: second.receiptId, revision: 1 }, { at: start + 3 * day });
    expect((await entry(p, second.receiptId)).phase).toBe('released');
  });
});

describe('each article keeps the account that made it', () => {
  it('names the owner of the workshop at the delivery, a conqueror included', async () => {
    const s = new CombatSite(pool);
    const [a, b] = [await s.player('Founder'), await s.player('Conqueror')];
    const world = await s.planet(a);
    await deliver(s, 'item_fabricated', { bodyId: world, itemKey: 'plan_mine', playerId: a });
    await pool.query('UPDATE bodies SET owner_id=$2 WHERE id=$1', [world, b]);
    await deliver(s, 'item_fabricated', { bodyId: world, itemKey: 'plan_farm', playerId: a });
    await deliver(s, 'ship_built', { planetId: world, playerId: a, category: 'cargo', size: 's', name: 'Wren', engine: 'cold' });
    const { rows } = await pool.query(
      'SELECT i.item_key,m.maker_id,m.kind FROM planet_items i JOIN asset_makers m ON m.subject_id=i.id WHERE i.body_id=$1 ORDER BY 1', [world]);
    expect(rows).toEqual([
      { item_key: 'plan_farm', maker_id: b, kind: 'item' }, { item_key: 'plan_mine', maker_id: a, kind: 'item' },
    ]);
    const hull = await one("SELECT id,accessory_ids FROM ships WHERE name='Wren' AND owner_id=$1", [b]);
    expect(await makerRow(hull.id)).toEqual({ kind: 'ship', maker_id: b });
    // The fitting that a hull is born with keeps the same maker once removed.
    expect(await makerRow(hull.accessory_ids.metamorphic_hull)).toEqual({ kind: 'item', maker_id: b });
  });

  it('records ground units of a district and of a Crusader', async () => {
    const s = new CombatSite(pool);
    const a = await s.player('Marshal');
    const world = await s.planet(a);
    const district = await s.building(world, 'military_district');
    await s.building(world, 'warehouse');
    const queue = await one(
      `INSERT INTO unit_queue(district_id,unit_key,level,duration_ms,ready_at) VALUES ($1,'turret_light',1,1000,$2) RETURNING id`,
      [district, new Date(s.now)]);
    await deliver(s, 'combat_ground', { phase: 'build', queue: queue.id, ready: s.now });
    const ark = await s.ship(a, 'Ark', { size: 'l' });
    await pool.query('UPDATE ships SET crusader_infra=$2 WHERE id=$1', [ark, CRUSADER.infra]);
    await deliver(s, 'unit_built', { shipId: ark, playerId: a, unitKey: 'tank_ground', level: 1, size: 's' });
    const { rows } = await pool.query(
      'SELECT m.maker_id,m.kind FROM ground_units u LEFT JOIN asset_makers m ON m.subject_id=u.id WHERE u.owner_id=$1', [a]);
    expect(rows).toEqual([{ maker_id: a, kind: 'unit' }, { maker_id: a, kind: 'unit' }]);
  });

  it('gives an article made aboard a Crusader an identity that survives its unloading', async () => {
    const p = await join('Skipper');
    const s = new CombatSite(pool);
    const ark = await s.ship(p.id, 'Ark', { size: 'l' });
    await pool.query(`UPDATE ships SET crusader_infra=$2,crusader_items='{"cargo_netting":1}' WHERE id=$1`, [ark, CRUSADER.infra]);
    await deliver(s, 'item_fabricated', { shipId: ark, itemKey: 'cargo_netting', playerId: p.id });
    const { crusader_items, crusader_item_ids } = await one('SELECT * FROM ships WHERE id=$1', [ark]);
    expect(crusader_items).toEqual({ cargo_netting: 2 });
    const [former, id] = crusader_item_ids.cargo_netting;
    expect(former).toBeNull(); // Older stock had no identity and gets no maker.
    expect(await makerRow(id)).toEqual({ kind: 'item', maker_id: p.id });
    const hauler = await one("SELECT id FROM ships WHERE owner_id=$1 AND hull_category='cargo'", [p.id]);
    await pool.query('UPDATE ships SET item_cargo=$2,item_cargo_ids=$3 WHERE id=$1',
      [hauler.id, JSON.stringify(['cargo_netting']), JSON.stringify([id])]);
    await unloadItemCargo(pool, p.id, hauler.id, 'cargo_netting');
    expect(await one('SELECT id FROM planet_items WHERE id=$1', [id])).toBeTruthy();
  });

  it('says that nobody made what the game gave', async () => {
    const p = await join('Newcomer');
    const hauler = await one("SELECT id FROM ships WHERE owner_id=$1 AND hull_category='cargo'", [p.id]);
    expect(await makerRow(hauler.id)).toEqual({ kind: 'ship', maker_id: null });
    await pool.query("INSERT INTO tech_unlocks(body_id,node_key) VALUES($1,'colony_program') ON CONFLICT DO NOTHING", [p.home]);
    await new CombatSite(pool).building(p.home, 'spaceport');
    await pool.query("UPDATE bodies SET free_colonizer_granted=false WHERE id=$1", [p.home]);
    expect(await within((c) => maybeGrantFreeColonizer(c, p.home))).toBe(true);
    const gift = await one('SELECT id FROM planet_items WHERE body_id=$1 AND item_key=$2', [p.home, COLONIZER_ITEM_KEY]);
    expect(await makerRow(gift.id)).toEqual({ kind: 'item', maker_id: null });
  });
});

describe('the claim names the maker and the share', () => {
  const share = makerShare.MAKER_SHARE_BP;
  it('writes them on the receipt and shows them before the order', async () => {
    const p = await join('Artisan');
    const id = await made(p);
    const old = (await one("INSERT INTO planet_items(body_id,item_key) VALUES($1,'plan_farm') RETURNING id", [p.home])).id;
    const npc = (await one("INSERT INTO npcs(gender,face,owner_id,role,people,rarity) VALUES('she',1,$1,'merchant','vess','epic') RETURNING id", [p.id])).id;
    const reply = await call(p, '?hostId=' + p.home);
    expect(reply.statusCode, reply.body).toBe(200);
    const counter = reply.json();
    const good = (x: string) => counter.goods.find((g: { id: string }) => g.id === x);
    expect(good(id).maker).toEqual({ state: 'account', name: 'Artisan', own: true, shareBp: share });
    expect(good(old).maker).toEqual({ state: 'unrecorded', name: null, own: false, shareBp: 0 });
    expect(counter.reserves.find((r: { id: string }) => r.id === npc).maker).toEqual({ state: 'none', name: null, own: false, shareBp: 0 });
    expect(counter.planet.maker).toEqual({ state: 'none', name: null, own: false, shareBp: 0 });

    const packed = await call(p, '/pack', order(p, id));
    const plain = await call(p, '/pack', order(p, old));
    expect(await one('SELECT maker_state,maker_id,share_bp FROM custody_receipts WHERE id=$1', [packed.json().id]))
      .toEqual({ maker_state: 'account', maker_id: p.id, share_bp: share });
    expect(await one('SELECT maker_state,maker_id,share_bp FROM custody_receipts WHERE id=$1', [plain.json().id]))
      .toEqual({ maker_state: 'unrecorded', maker_id: null, share_bp: 0 });
    // The receipt keeps its terms, whatever is recorded afterwards.
    await pool.query('INSERT INTO asset_makers(subject_id,kind,maker_id) VALUES ($1,$2,$3)', [old, 'item', p.id]);
    expect((await entry(p, plain.json().id)).maker).toEqual({ state: 'unrecorded', name: null, own: false, shareBp: 0 });
    expect((await entry(p, packed.json().id)).maker).toEqual({ state: 'account', name: 'Artisan', own: true, shareBp: share });
  });

  it('follows the article to its buyer, tells the maker how many claims name them and nothing else', async () => {
    const [maker, buyer] = [await join('Forgemaster'), await join('Collector')];
    const id = await made(maker);
    const start = Date.now() - 140 * day;
    const first = await sealed(maker, id, start);
    const ship = (await one("SELECT id FROM ships WHERE owner_id=$1 AND hull_category='cargo'", [buyer.id])).id;
    await pool.query('UPDATE ships SET docked_body_id=$2 WHERE id=$1', [ship, maker.home]);
    const handover = start + 62 * day;
    const terms = { receiptId: first.receiptId, revision: 1, recipientId: buyer.id };
    await releaseSubject(pool, maker.id, terms, { at: handover });
    const claim = await one('SELECT id FROM exchange_claims WHERE item_id=$1', [id]);
    await collectExchangeClaim(pool, buyer.id, { claimId: claim.id, shipId: ship }, handover);
    await pool.query('UPDATE ships SET docked_body_id=$2 WHERE id=$1', [ship, buyer.home]);
    await unloadItemCargo(pool, buyer.id, ship, 'plan_mine');

    expect((await call(maker, '/history')).json().namedIn).toEqual([]);
    const second = await sealed(buyer, id, handover + day);
    expect((await entry(buyer, second.receiptId)).maker)
      .toEqual({ state: 'account', name: 'Forgemaster', own: false, shareBp: share });

    const seen = await call(maker, '/history');
    expect(seen.json().namedIn).toEqual([{ shareBp: makerShare.MAKER_SHARE_BP, claims: 1 }]);
    for (const secret of [buyer.id, buyer.home, second.receiptId, 'Collector']) expect(seen.body).not.toContain(secret);
    expect((await call(buyer, '/history')).json().namedIn).toEqual([]);
    // A former holder learns nothing of the new export, and moves nothing.
    const replay = await call(maker, '/release', terms);
    expect(replay.statusCode, replay.body).toBe(200);
    expect((await entry(maker, first.receiptId)).superseded).toBe(false);
    expect((await entry(buyer, second.receiptId)).phase).toBe('sealed');
    expect((await call(maker, '/release', { receiptId: second.receiptId, revision: 1 })).statusCode).toBe(404);
  });
});

describe('migration 123 on a universe that already plays', () => {
  it('writes a maker only where the records prove one', async () => {
    const s = new CombatSite(pool);
    const [a, b] = [await s.player('Elder'), await s.player('Neighbour')];
    const world = await s.planet(a);
    const [proved, shared, silent] = [await s.unit(a, world, 'tank_ground'), await s.unit(a, world, 'tank_ground'), await s.unit(a, world, 'tank_ground')];
    const habitat = await s.planet(b, { dx: 9 });
    const natural = await s.planet(a, { dx: 30 });
    const item = (await one("INSERT INTO planet_items(body_id,item_key) VALUES($1,'plan_mine') RETURNING id", [world])).id;
    const origin = (await one('SELECT universe FROM observation_origin')).universe;
    const sql = await readFile(new URL('../../migrations/123_asset_makers.sql', import.meta.url), 'utf8');
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      await c.query(`DROP INDEX custody_maker; ALTER TABLE custody_receipts DROP COLUMN maker_state,DROP COLUMN maker_id,DROP COLUMN share_bp; DROP TABLE asset_makers`);
      const report = (player: string, unit: string, title = 'Reserve ready · Frosthaven') => c.query(
        "INSERT INTO combat_reports(player_id,incident_id,event_at,kind,title,detail) VALUES ($1,$2,now(),'ground',$3,'x')", [player, unit, title]);
      await report(b, proved); // Built by another account, then captured.
      await report(a, shared);
      await report(b, shared);
      await report(a, silent, 'Withdrawal · Frosthaven');
      await c.query(`UPDATE bodies SET config='{"artificial":true}' WHERE id=$1`, [habitat]);
      await c.query("INSERT INTO news_events(kind,occurred_at,actor_id,body_id) SELECT 'settled',created_at,$2,id FROM bodies WHERE id=$1", [habitat, a]);
      await c.query("INSERT INTO news_events(kind,occurred_at,actor_id,body_id) SELECT 'settled',created_at,$2,id FROM bodies WHERE id=$1", [natural, a]);
      const past = (kind: string, subject: string, host: string) => c.query(
        `INSERT INTO custody_receipts(universe,owner_id,request_id,kind,subject_id,host_id,label,phase,ordered_ms,due_ms)
           VALUES($1,$2,$3,$4,$5,$6,'Old','packing',1,2)`, [origin, a, randomUUID(), kind, subject, host]);
      await past('world', natural, natural);
      await past('npc', randomUUID(), a);
      await past('card', item, world);
      await c.query(sql);
      const { rows: makers } = await c.query('SELECT subject_id,kind,maker_id FROM asset_makers WHERE subject_id=ANY($1::uuid[]) ORDER BY kind',
        [[proved, shared, silent, habitat, natural, item]]);
      expect(makers).toEqual([
        { subject_id: proved, kind: 'unit', maker_id: b }, { subject_id: habitat, kind: 'world', maker_id: a },
      ]);
      const { rows: receipts } = await c.query("SELECT kind,maker_state,maker_id,share_bp FROM custody_receipts WHERE label='Old' ORDER BY kind");
      expect(receipts).toEqual([
        { kind: 'card', maker_state: 'unrecorded', maker_id: null, share_bp: 0 },
        { kind: 'npc', maker_state: 'none', maker_id: null, share_bp: 0 },
        { kind: 'world', maker_state: 'none', maker_id: null, share_bp: 0 },
      ]);
    } finally {
      await c.query('ROLLBACK');
      c.release();
    }
  });

  it('refuses a share without a maker and a maker without its state', async () => {
    const p = await join('Clerk');
    const { id } = (await call(p, '/pack', order(p, await made(p)))).json();
    for (const change of ["maker_id=NULL", "maker_state='none'", 'share_bp=10001', "maker_state='unrecorded',maker_id=NULL"]) {
      await expect(pool.query(`UPDATE custody_receipts SET ${change} WHERE id=$1`, [id])).rejects.toMatchObject({ code: '23514' });
    }
    const stock = await custodyInventory(pool, p.id, p.home);
    expect(stock.goods.some((g) => g.receipt?.id === id)).toBe(true);
  });
});
