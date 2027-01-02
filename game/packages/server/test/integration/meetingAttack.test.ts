/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §§14.134, 14.231 */
/** @verifies docs/BACKLOG.md#O6-74 | docs/DAT.md §§14.134, 14.231 */
/** @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 | docs/SCHEMA.md §166 */
/** @verifies docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 | docs/SCHEMA.md §166 */
import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type pg from 'pg';
import type { FastifyInstance } from 'fastify';
import {
  GAME_DAY_SECONDS, HULLS, MEETING_SHIPS, MIN_CREW, refusals, type AttackReading, type CombatHull, type HullSize,
  type MeetingPage, type MeetingReview, type MeetingStamp, type MeetingTerms, type TableReading, type TableRecords,
} from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { createPool } from '../../src/db/pool.js';
import { tableOrder } from '../../src/services/exchangeTable.js';
import { meetingOrder } from '../../src/services/meetings.js';
import { CommandError } from '../../src/services/planets.js';
import { createSession } from '../../src/services/sessions.js';
import { changeUnit } from '../../src/services/combatGround.js';
import { attackAtMeeting } from '../../src/services/meetingAttack.js';
import { channelFor, signedSides, type Meeting } from '../../src/services/meetingState.js';
import { gameNow, withSavedClock, withGameClock } from '../../src/sim/devClock.js';
import { lockTimeline, processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

type Pilot = { id: string; home: string; command: string; cargo: string; escort: string; cookie: string };
const settings = { ...config, ATG_DEV_CLOCK: true };
const day = GAME_DAY_SECONDS * 1000 / settings.TIME_SCALE;
const { notices } = refusals;
let start: number;
class AttackSite extends CombatSite { override readonly now = start; }
let pool: pg.Pool, app: FastifyInstance, site: AttackSite, a: Pilot, b: Pilot, stranger: Pilot;
let channel: string, meetings: string, table: string, terms: MeetingTerms, stamp: MeetingStamp;

beforeAll(async () => {
  pool = await createTestPool();
  app = await buildServer({ pool, config: settings });
}, 60_000);
afterAll(async () => {
  await app?.close();
  if (pool) {
    await pool.query('TRUNCATE dev_clock');
    await pool.end();
  }
});

/** An account whose first shield is over, with one hauler and one gun. */
async function captain(name: string, dx: number): Promise<Pilot> {
  const id = await site.player(name);
  await pool.query('UPDATE players SET created_at=$2 WHERE id=$1', [id, new Date(start - 60 * 86_400_000)]);
  const home = await site.planet(id, { dx });
  const command = await site.ship(id, name + ' command', { category: 'personal', dock: home, dx });
  const cargo = await site.ship(id, name + ' cargo', { category: 'cargo', size: 's', dock: home, dx, crew: 1 });
  const escort = await site.ship(id, name + ' escort', { dock: home, dx });
  const { token } = await createSession(pool, id);
  return { id, home, command, cargo, escort, cookie: 'atg_session=' + token };
}
/** The initial shield, around a world two meetings away at most. */
const young = (p: Pilot) => Promise.all([
  pool.query('UPDATE players SET created_at=$2 WHERE id=$1', [p.id, new Date(start)]),
  pool.query('UPDATE bodies SET is_starter=true,starter_owner_id=$1,starter_primary=true WHERE id=$2', [p.id, p.home]),
]);
const get = (p: Pilot, path: string, server = app) => server.inject({ method: 'GET', url: path, headers: { cookie: p.cookie } });
const post = (p: Pilot, payload: object, path = meetings, server = app) =>
  server.inject({ method: 'POST', url: path, payload, headers: { cookie: p.cookie } });

// Move the saved clock, never a request parameter.
async function until(at: number) {
  await pool.query('UPDATE dev_clock SET seen_ms=$1 WHERE revision=1', [Math.ceil(at)]);
  await withGameClock(pool, settings, async () => {
    expect((await processDueEvents(pool, baseHandlers(settings.TIME_SCALE))).failed).toBe(0);
  });
}
async function decide(p: Pilot, order: object) {
  const r = await post(p, order);
  expect(r.statusCode, r.body).toBe(200);
  const { id, revision } = r.json<MeetingStamp>();
  return { id, revision };
}
const reviewFor = async (p: Pilot, ships: string[]) => {
  const r = await post(p, { terms, ships }, meetings + '/review');
  expect(r.statusCode, r.body).toBe(200);
  return r.json<MeetingReview>();
};

/** Both captains sign and leave. The meeting is not yet reached. */
async function setOut() {
  const fleet = (p: Pilot) => [p.command, p.cargo, p.escort];
  terms = { x: site.x + 6, y: site.y, date: start + 2 * day, limit: MEETING_SHIPS };
  const first = await decide(a, { kind: 'propose', terms, ships: fleet(a) });
  stamp = await decide(b, { kind: 'accept', ...first, ships: fleet(b) });
  for (const p of [a, b]) {
    const { review } = await reviewFor(p, fleet(p));
    await decide(p, { kind: 'depart', ...stamp, review });
  }
}
beforeEach(async () => {
  start = gameNow() + 120_000;
  await pool.query('TRUNCATE dev_clock, economic_observations, observation_intervals, events, npcs, ships, bodies, players CASCADE');
  await pool.query(`INSERT INTO dev_clock(revision,base,speed,wall_ms,world_ms,remainder,seen_ms)
    VALUES(1,$1,$1,$2,$2,0,$2)`, [settings.TIME_SCALE, start]);
  site = new AttackSite(pool);
  a = await captain('Aria', 0);
  b = await captain('Bela', 12);
  stranger = await captain('Cyra', 500);
  for (const p of [a, b]) for (const good of ['water', 'food_1', 'food_2']) await site.stock(p.home, good, 500);
  channel = String((await site.row('INSERT INTO channels(player_a,player_b,opened_at) VALUES($1,$2,$3) RETURNING id',
    [...[a.id, b.id].sort(), new Date(start)]))!.id);
  meetings = `/channels/${channel}/meetings`;
  table = `/channels/${channel}/table`;
}, 60_000);
const meet = async () => { await setOut(); await until(start + day); };

/** One more hull of a captain, at the point of the meeting. */
async function hull(p: Pilot, name: string, category: CombatHull, size: HullSize, { berth = true, dx = 6 } = {}) {
  const id = await site.ship(p.id, name, { category, size, dx, crew: MIN_CREW[size],
    fuel: HULLS[`${category}_${size}` as keyof typeof HULLS].tankU });
  if (berth) {
    await pool.query('UPDATE ships SET meeting_id=$2,meeting_arrived_at=$3 WHERE id=$1', [id, stamp.id, new Date(start + day)]);
    await pool.query('UPDATE meeting_sides SET roster=array_append(roster,$3) WHERE meeting_id=$1 AND player_id=$2', [stamp.id, p.id, id]);
  }
  return id;
}
const ship = async (id: string) => (await site.row('SELECT * FROM ships WHERE id=$1', [id]))!;
const reading = async (p: Pilot, server = app) => {
  const r = await get(p, meetings + '/attack', server);
  expect(r.statusCode, r.body).toBe(200);
  expect(r.headers['cache-control']).toBe('private, no-store');
  return r.json<AttackReading>();
};
const refused = async (p: Pilot, notice: { en: string }) => {
  const r = await get(p, meetings + '/attack');
  expect(r.statusCode, r.body).toBe(409);
  expect(r.json().message).toBe(notice.en);
};
const order = (review: string) => ({ kind: 'attack' as const, ...stamp, review });
async function strike(p: Pilot, server = app) {
  const r = await post(p, order((await reading(p, server)).review), meetings, server);
  expect(r.statusCode, r.body).toBe(200);
  return r.json<{ id: string; revision: number; battle: string }>().battle;
}
const members = async (battle: string) => Object.fromEntries((await pool.query(
  'SELECT s.name,p.side FROM combat_participants p JOIN ships s ON s.id=p.ship_id WHERE engagement_id=$1', [battle])).rows
  .map(r => [r.name, r.side]));
const nothing = async () => {
  expect((await pool.query('SELECT FROM combat_engagements')).rowCount).toBe(0);
  expect((await pool.query('SELECT FROM hostilities')).rowCount).toBe(0);
  expect((await site.row('SELECT phase,battle FROM meetings WHERE id=$1', [stamp.id]))).toEqual({ phase: 'agreed', battle: null });
  for (const p of [a, b]) expect((await ship(p.command)).status).toBe('idle');
};

describe('O3.17 · the attack', () => {
  beforeEach(meet);

  it('ends the meeting and the table, sends both commanders home and opens one ordinary battle at the point', async () => {
    await pool.query(`UPDATE ships SET cargo='{"ore":2}' WHERE id=$1`, [b.cargo]);
    const sit = async (p: Pilot, body: object) => (await post(p, body, table)).json<TableReading>();
    const sat = await sit(b, { kind: 'sit' });
    await sit(b, { kind: 'offer', meeting: sat.meeting, revision: sat.revision, lines: [{ kind: 'resource', ship: b.cargo, key: 'ore', tons: 1 }] });
    const told = await reading(a);
    expect(told).toMatchObject({ opposite: 2, voids: false, ally: false });
    expect(told.ships.map(s => [s.name, s.armed, s.docked])).toEqual([['Aria escort', true, true], ['Aria cargo', false, true]]);
    const battle = await strike(a);

    expect(await members(battle)).toEqual({
      'Aria escort': 'attack', 'Aria cargo': 'attack', 'Bela escort': 'defense', 'Bela cargo': 'defense' });
    expect(await site.row('SELECT initiator_id,defender_id,mode,body_id FROM combat_engagements WHERE id=$1', [battle]))
      .toEqual({ initiator_id: a.id, defender_id: b.id, mode: 'duel', body_id: null });
    expect(await site.row('SELECT phase FROM meetings WHERE id=$1', [stamp.id])).toEqual({ phase: 'ended' });
    expect((await pool.query('SELECT FROM meeting_tables')).rowCount).toBe(0);
    expect((await ship(b.cargo)).cargo).toEqual({ ore: 2 });
    for (const p of [a, b]) {
      expect(await ship(p.command)).toMatchObject({ status: 'transit', dest_body_id: p.home });
      const { current, history } = (await get(p, meetings)).json<MeetingPage>();
      expect(current?.attack).toMatchObject({ battle, open: true, mine: p === a, home: expect.any(Number) });
      expect(history.at(-1)?.kind).toBe('attack');
      expect((await post(p, { kind: 'sit' }, table)).json().message).toBe(notices.tableClosed.en);
      await refused(p, notices.attackOver);
    }
    expect((await pool.query('SELECT FROM hostilities')).rowCount).toBe(1);

    // The first round comes by the ordinary queue, and both sides fire.
    await until(+(await site.row('SELECT next_at FROM combat_engagements WHERE id=$1', [battle]))!.next_at);
    const rounds = await pool.query("SELECT player_id FROM combat_reports WHERE incident_id=$1 AND round_no=1", [battle]);
    expect(new Set(rounds.rows.map(r => r.player_id))).toEqual(new Set([a.id, b.id]));
    const wear = await Promise.all([a.escort, b.escort].map(ship));
    expect(wear.filter(s => s.hull_hp !== null).length).toBeGreaterThan(0);

    const landing = Math.max(...await Promise.all([a, b].map(async p => +(await ship(p.command)).arrives_at)));
    await until(landing);
    for (const p of [a, b]) expect(await ship(p.command)).toMatchObject({ status: 'docked', docked_body_id: p.home, meeting_id: null });
  });

  it('tells the name to the captain attacked alone', async () => {
    const news = () => site.count('SELECT FROM news_events', []);
    const before = await news();
    const battle = await strike(a);
    const read = async (p: Pilot, path: string) => (await get(p, path)).body;
    const talk = `/channels/${channel}/messages`;
    expect(await read(b, talk)).toContain(`"attack":{"battle":"${battle}","open":true}`);
    expect(await read(b, '/combat/reports')).toContain('Aria attacked your fleet.');
    expect(await read(a, '/combat/reports')).toContain('You attacked the fleet of Bela.');
    // A third captain stands on the spot, and reads the ordinary chart.
    await pool.query('UPDATE ships SET x=$2,y=$3,status=$4,docked_body_id=NULL WHERE id=$1', [stranger.escort, terms.x, terms.y, 'idle']);
    for (const path of ['/combat', '/combat/reports', '/galaxy', '/galaxy/radar', '/news', '/comms', '/meetings', '/bourse']) {
      const r = await get(stranger, path);
      expect(r.statusCode, path).toBe(200);
      expect(r.body, path).not.toMatch(/attacked your fleet|You attacked|Attack(ed)? at the meeting/);
      expect(r.body, path).not.toContain(stamp.id);
      expect(r.body, path).not.toContain(battle);
    }
    for (const path of [talk, meetings, meetings + '/attack']) expect((await get(stranger, path)).statusCode, path).toBe(403);
    expect(await news()).toBe(before);
    const others = await pool.query('SELECT FROM combat_reports WHERE player_id<>ALL($1::uuid[])', [[a.id, b.id]]);
    expect(others.rowCount).toBe(0);
  });

  it('lets a waiting gun in, sends a waiting hauler home and leaves a ship in another battle there', async () => {
    await hull(b, 'Late gun', 'combat', 's', { berth: false });
    const idle = await hull(b, 'Late hauler', 'cargo', 's', { berth: false });
    const guard = await hull(b, 'Guard', 'combat', 'm', { berth: false, dx: 7 });
    await pool.query("UPDATE ships SET combat_posture='escort' WHERE id=$1", [guard]);
    const busy = await hull(b, 'Busy', 'cargo', 's');
    const { rows: [other] } = await pool.query(`INSERT INTO combat_engagements(initiator_id,defender_id,mode,started_at,next_at)
      VALUES($1,$2,'duel',$3,$4) RETURNING id`, [stranger.id, b.id, new Date(start + day), new Date(start + 3 * day)]);
    await pool.query("INSERT INTO combat_participants(ship_id,engagement_id,side,joined_round) VALUES($1,$2,'defense',0)", [busy, other.id]);
    const names = Object.keys(await members(await strike(a)));
    expect(names).toEqual(expect.arrayContaining(['Late gun', 'Guard', 'Bela escort']));
    expect(names).not.toContain('Late hauler');
    expect(names).not.toContain('Busy');
    expect(await members(other.id)).toEqual({ Busy: 'defense' });
    expect(await site.count('SELECT FROM combat_participants WHERE ship_id=$1', [idle])).toBe(0);
  });
});

describe('O3.17 · refusals by direct request', () => {
  beforeEach(meet);
  const body = () => order('0'.repeat(64));

  it('serves only the two captains, with a complete order', async () => {
    expect((await app.inject({ method: 'GET', url: meetings + '/attack' })).statusCode).toBe(401);
    expect((await app.inject({ method: 'POST', url: meetings, payload: body() })).statusCode).toBe(401);
    expect((await get(stranger, meetings + '/attack')).statusCode).toBe(403);
    expect((await post(stranger, body())).statusCode).toBe(403);
    expect((await app.inject({ method: 'POST', url: meetings, payload: body(),
      headers: { cookie: a.cookie, 'x-atg-viewer': b.id } })).statusCode).toBe(403);
    for (const bad of [{ kind: 'attack', ...stamp }, { ...body(), review: 'x' }, { ...body(), target: b.command }])
      expect((await post(a, bad)).statusCode).toBe(400);
    expect((await get(a, meetings + '/attack?ship=1')).statusCode).toBe(400);
    await nothing();
  });

  it('refuses without a gun, without a target, with a stale reading or a stale meeting', async () => {
    const said = async (payload: object, notice: { en: string }) => {
      const r = await post(a, payload);
      expect(r.statusCode, r.body).toBe(409);
      expect(r.json().message).toBe(notice.en);
    };
    const { review } = await reading(a);
    await said({ ...order(review), revision: stamp.revision - 1 }, notices.meetingChanged);
    const late = await hull(b, 'Late', 'cargo', 's');
    await said(order(review), notices.attackChanged);
    await pool.query('DELETE FROM npcs WHERE bound_host_id=$1', [a.escort]);
    await refused(a, notices.attackUnarmed);
    await said(order(review), notices.attackUnarmed);
    expect((await reading(b)).ships[0]).toMatchObject({ name: 'Bela escort', armed: true });
    await site.npc(a.id, a.escort, 'ship');
    await site.npc(a.id, a.escort, 'ship');
    await site.npc(a.id, a.escort, 'ship');
    await pool.query('UPDATE ships SET x=x+20 WHERE id=ANY($1)', [[b.cargo, b.escort, late]]);
    await refused(a, notices.attackNothing);
    await said(order(review), notices.attackNothing);
    await nothing();
  });

  it('refuses while a fleet is away and once the window has closed', async () => {
    const { review } = await reading(a);
    await pool.query('UPDATE ships SET x=x+1 WHERE id=$1', [b.command]);
    await refused(a, notices.attackOver);
    expect((await post(a, order(review))).statusCode).toBe(409);
    await pool.query('UPDATE ships SET x=x-1 WHERE id=$1', [b.command]);
    await nothing();
    await until(start + 3 * day);
    await refused(a, notices.attackOver);
    expect((await post(a, order(review))).statusCode).toBe(409);
    expect((await pool.query('SELECT FROM combat_engagements')).rowCount).toBe(0);
  });

  it('ends the help of a shared faction and says so first', async () => {
    const { rows: [house] } = await pool.query(
      `INSERT INTO factions(owner_id,name,tag,crest,charter,minted_at) VALUES($1,'Pact','PACT','dawn','',$2) RETURNING id`,
      [a.id, new Date(start)]);
    await pool.query("INSERT INTO faction_members(faction_id,player_id,role) VALUES($1,$2,'owner'),($1,$3,'member')", [house.id, a.id, b.id]);
    expect(await reading(a)).toMatchObject({ ally: true });
    expect(Object.values(await members(await strike(a))).sort()).toEqual(['attack', 'attack', 'defense', 'defense']);
  });
});

describe('O6.74 · a withdrawal and a meeting attack', () => {
  beforeEach(meet);

  it.each(['withdrawal', 'attack'])('orders the world before the fleet, %s first', async first => {
    // Neither commander's return names this world as its destination.
    const host = await site.planet(b.id, { dx: 55 });
    await site.building(host, 'warehouse');
    const unit = await site.unit(a.id, host, 'turret_light', 1, true);
    await pool.query('INSERT INTO planet_facilities(body_id,garrison) VALUES($1,true)', [host]);
    await pool.query('INSERT INTO planet_permits(body_id,guest_id,ally) VALUES($1,$2,true)', [host, a.id]);
    const { review } = await reading(a);
    const left = await pool.connect();
    const right = await pool.connect().catch(error => { left.release(); throw error; });
    // Pin one saved instant on these two connections. Run the services inside
    // explicit transactions so no retry can hide a deadlock or lock timeout.
    let pending: Promise<PromiseSettledResult<unknown>[]> | undefined;
    try {
      await withSavedClock(pool, left, settings.TIME_SCALE, async now => {
        for (const c of [left, right]) {
          await c.query('BEGIN');
          await c.query("SET LOCAL lock_timeout='6s'");
          await c.query("SET LOCAL statement_timeout='8s'");
        }
        const pid = async (c: pg.PoolClient) => (await c.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
        const waitFor = async (holder: pg.PoolClient, waiter: number) => {
          await expect.poll(async () => (await holder.query(
            'SELECT pg_backend_pid()=ANY(pg_blocking_pids($1)) AS blocked', [waiter])).rows[0].blocked,
          { timeout: 3500, interval: 10 }).toBe(true);
        };
        const attack = async () => {
          await lockTimeline(left, 'order');
          await channelFor(left, channel, a.id, true);
          const { rows: [m] } = await left.query<Meeting>('SELECT * FROM meetings WHERE id=$1 FOR UPDATE', [stamp.id]);
          return attackAtMeeting(left, m!, await signedSides(left, stamp.id), a.id, review);
        };
        const withdraw = () => changeUnit(right, a.id, host, unit, 'withdraw', now);
        if (first === 'withdrawal') {
          await withdraw();
          const attacker = await pid(left);
          pending = Promise.allSettled([attack()]);
          await waitFor(right, attacker);
          // Before §14.231 the attack already holds this escort while waiting
          // for host in unitAt. NOWAIT fails with 55P03 instead of hanging.
          expect((await right.query('SELECT id FROM ships WHERE id=$1 FOR UPDATE NOWAIT', [a.escort])).rowCount).toBe(1);
          await right.query('COMMIT');
          expect(await pending).toMatchObject([{ status: 'fulfilled' }]);
          await left.query('COMMIT');
        } else {
          await attack();
          const guest = await pid(right);
          pending = Promise.allSettled([withdraw()]);
          await waitFor(left, guest);
          await left.query('COMMIT');
          expect(await pending).toMatchObject([{
            status: 'rejected', reason: { code: 'forbidden', refusal: notices.hostNotGrantedGarrisonRights },
          }]);
          await right.query('ROLLBACK');
        }
      });
    } catch (error) {
      // Release the blocker first even if the bounded observation failed.
      const [holder, waiter] = first === 'withdrawal' ? [right, left] : [left, right];
      await holder.query('ROLLBACK');
      await pending;
      await waiter.query('ROLLBACK');
      throw error;
    } finally {
      left.release();
      right.release();
    }
    expect(await site.row('SELECT status,posture,warehouse_id FROM ground_units WHERE id=$1', [unit]))
      .toEqual({ status: 'impounded', posture: 'hold', warehouse_id: null });
    expect(await site.count("SELECT FROM events WHERE kind='combat_ground' AND payload->>'phase'='impound' AND payload->>'unitId'=$1", [unit])).toBe(1);
    expect(await site.count('SELECT FROM hostilities', [])).toBe(1);
    expect(await site.count('SELECT FROM combat_engagements', [])).toBe(1);
  });

  it('leaves a foreign garrison outside both captains alone', async () => {
    const visitor = await site.player('Visitor');
    const unit = await site.unit(visitor, stranger.home, 'turret_light', 1, true);
    await strike(a);
    expect(await site.row('SELECT status FROM ground_units WHERE id=$1', [unit])).toEqual({ status: 'installed' });
  });
});

describe('O3.17 · one winner', () => {
  beforeEach(meet);
  /** Independent transactions inside one reading of the calendar. */
  const together = (runs: (() => Promise<unknown>)[]) =>
    withGameClock(pool, settings, () => Promise.allSettled(runs.map(run => run())));
  const known = (results: PromiseSettledResult<unknown>[]) => {
    for (const r of results) if (r.status === 'rejected') expect(r.reason).toBeInstanceOf(CommandError);
    return results.filter(r => r.status === 'fulfilled').length;
  };

  it('opens one battle for a double order and for two captains who strike together', async () => {
    const [mine, theirs] = [order((await reading(a)).review), order((await reading(b)).review)];
    const results = await together([a, a, b, b].map(p => () => meetingOrder(pool, p.id, channel, p === a ? mine : theirs)));
    expect(known(results)).toBe(1);
    expect((await pool.query('SELECT FROM combat_engagements')).rowCount).toBe(1);
    expect((await pool.query("SELECT FROM meeting_history WHERE kind='attack'")).rowCount).toBe(1);
    expect((await pool.query('SELECT FROM messages WHERE battle IS NOT NULL')).rowCount).toBe(1);
  });

  it('completes the exchange or opens the battle, never half of each', async () => {
    await pool.query(`UPDATE ships SET cargo='{"ore":2}' WHERE id=$1`, [a.cargo]);
    await pool.query(`UPDATE ships SET cargo='{"water":2}' WHERE id=$1`, [b.cargo]);
    const on = async (p: Pilot, body: object) => {
      const r = await post(p, body, table);
      expect(r.statusCode, r.body).toBe(200);
      return r.json<TableReading>();
    };
    const sat = async (p: Pilot) => { const { meeting, revision } = await on(p, { kind: 'sit' }); return { meeting, revision }; };
    await sat(b);
    await on(a, { kind: 'offer', ...await sat(a), lines: [{ kind: 'resource', ship: a.cargo, key: 'ore', tons: 1 }] });
    await on(b, { kind: 'offer', ...await sat(b), lines: [{ kind: 'resource', ship: b.cargo, key: 'water', tons: 1 }] });
    await on(a, { kind: 'agree', ...await sat(a) });
    const seal = { kind: 'agree' as const, ...await sat(b) }, hit = order((await reading(a)).review);
    const [sealed, struck] = await together([() => tableOrder(pool, b.id, channel, seal), () => meetingOrder(pool, a.id, channel, hit)]);
    expect(known([sealed!, struck!])).toBe(1);
    const passed = sealed!.status === 'fulfilled';
    expect((await ship(a.cargo)).cargo).toEqual(passed ? { ore: 1, water: 1 } : { ore: 2 });
    expect((await ship(b.cargo)).cargo).toEqual(passed ? { ore: 1, water: 1 } : { water: 2 });
    expect((await get(a, table + '/records')).json<TableRecords>().records).toHaveLength(passed ? 1 : 0);
    expect((await pool.query('SELECT FROM combat_engagements')).rowCount).toBe(passed ? 0 : 1);
    // After the exchange, a new reading is enough.
    if (passed) expect(Object.keys(await members(await strike(a)))).toHaveLength(4);
  });

  it('carries the reading, the battle and the way home through a restart', async () => {
    const { review } = await reading(a);
    const restarted = createPool(pool.options.connectionString!);
    const other = await buildServer({ pool: restarted, config: settings });
    let battle: string;
    try {
      const r = await post(a, order(review), meetings, other);
      expect(r.statusCode, r.body).toBe(200);
      battle = r.json().battle;
    } finally {
      await other.close();
      await restarted.end();
    }
    expect((await get(b, meetings)).json<MeetingPage>().current?.attack).toMatchObject({ battle, open: true, mine: false });
    await until(+(await site.row('SELECT next_at FROM combat_engagements WHERE id=$1', [battle]))!.next_at);
    expect(await site.count('SELECT FROM combat_reports WHERE incident_id=$1 AND round_no=1', [battle])).toBeGreaterThan(0);
  });
});

describe('O3.17 · the first shield of an account', () => {
  const exposed = async (...ids: string[]) => Promise.all(ids.map(async id => (await ship(id)).berth_exposed));

  it('is lifted at the berth alone, whoever strikes, and comes back when the ship leaves', async () => {
    await young(b);
    expect(await reviewForAny(b)).toMatchObject({ unshielded: true });
    expect(await reviewForAny(a)).not.toHaveProperty('unshielded');
    await setOut();
    expect((await get(b, meetings)).json<MeetingPage>().current).toMatchObject({ unshielded: true });
    expect(await exposed(b.cargo, b.escort)).toEqual([false, false]);
    await until(start + day);
    expect(await exposed(b.command, b.cargo, b.escort)).toEqual([false, true, true]);
    const waiting = await hull(b, 'Waiting', 'combat', 's', { berth: false });
    expect(await exposed(waiting)).toEqual([false]);

    // A third captain finds the same ship without its shield, and the other one with it.
    await pool.query('UPDATE ships SET x=$2,y=$3,status=$4,docked_body_id=NULL WHERE id=$1', [stranger.escort, terms.x, terms.y, 'idle']);
    const hit = (targetId: string) => post(stranger, { action: 'attack', shipIds: [stranger.escort], targetId }, '/combat/orders');
    const safe = await hit(waiting);
    expect(safe.statusCode, safe.body).toBeGreaterThanOrEqual(400);

    const course = await post(b, { x: terms.x + 2, y: terms.y }, '/ships/' + b.escort + '/move');
    expect(course.statusCode, course.body).toBe(200);
    expect(await exposed(b.cargo, b.escort)).toEqual([true, false]);
    const open = await hit(b.cargo);
    expect(open.statusCode, open.body).toBe(200);
    // Struck by someone else, its account keeps the shield.
    expect((await site.row('SELECT shield_voided_at FROM players WHERE id=$1', [b.id]))!.shield_voided_at).toBeNull();
  });

  it('stays with the worlds and the waiting ships of the captain attacked', async () => {
    await young(b);
    await meet();
    await hull(b, 'Waiting', 'combat', 's', { berth: false });
    const names = Object.keys(await members(await strike(a)));
    expect(names).toContain('Bela cargo');
    expect(names).not.toContain('Waiting');
    expect((await site.row('SELECT shield_voided_at FROM players WHERE id=$1', [b.id]))!.shield_voided_at).toBeNull();
    // The battle goes on after the meeting. The ship is still at its berth.
    expect(await exposed(b.cargo)).toEqual([true]);
  });

  it('ends for good when its own account strikes, and the reading says so first', async () => {
    await young(a);
    await meet();
    expect(await reading(a)).toMatchObject({ voids: true });
    await strike(a);
    expect((await site.row('SELECT shield_voided_at FROM players WHERE id=$1', [a.id]))!.shield_voided_at).not.toBeNull();
  });
  const reviewForAny = async (p: Pilot) => {
    terms = { x: site.x + 6, y: site.y, date: start + 2 * day, limit: MEETING_SHIPS };
    return reviewFor(p, [p.command, p.cargo, p.escort]);
  };
});

const migration = (back = false) => readFile(new URL('../../migrations/' +
  (back ? 'return/' : '') + '166_meeting_attack.sql', import.meta.url), 'utf8');
it('reverses and reapplies 166 without losing the meeting, the message or the battle', async () => {
  await meet();
  const battle = await strike(a);
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    await c.query(await migration(true));
    expect((await c.query(`SELECT FROM information_schema.columns WHERE (table_name,column_name) IN
      (('meetings','battle'),('messages','battle'),('ships','berth_exposed'))`)).rowCount).toBe(0);
    expect((await c.query("SELECT FROM meeting_history WHERE meeting_id=$1 AND kind='end'", [stamp.id])).rowCount).toBe(1);
    expect((await c.query("SELECT FROM messages WHERE channel_id=$1 AND body='Attacked at the meeting.'", [channel])).rowCount).toBe(1);
    expect((await c.query('SELECT FROM combat_engagements WHERE id=$1', [battle])).rowCount).toBe(1);
    await c.query(await migration());
    expect((await c.query('SELECT FROM ships WHERE berth_exposed')).rowCount).toBe(0);
    await c.query('UPDATE ships SET x=x+1 WHERE id=$1', [b.cargo]);
  } finally { await c.query('ROLLBACK'); c.release(); }
});

it('opens a battle of 64 ships a side in a fixed number of statements', async () => {
  const measure = async () => {
    const { review } = await reading(a);
    let queries = 0;
    const connect = pool.connect.bind(pool) as (done?: unknown) => Promise<pg.PoolClient>;
    const spied = new Map<pg.PoolClient, pg.PoolClient['query']>();
    (pool as { connect: unknown }).connect = async (done?: unknown) => {
      if (done) return connect(done);
      const c = await connect();
      if (!spied.has(c)) {
        const query = c.query;
        spied.set(c, query);
        (c as { query: unknown }).query = (...args: unknown[]) => { queries++; return (query as (...x: unknown[]) => unknown).apply(c, args); };
      }
      return c;
    };
    const began = performance.now();
    let r;
    try { r = await post(a, order(review)); } finally {
      (pool as { connect: unknown }).connect = connect;
      for (const [c, query] of spied) (c as { query: unknown }).query = query;
    }
    expect(r.statusCode, r.body).toBe(200);
    return { queries, ms: Math.round((performance.now() - began) * 10) / 10 };
  };
  await meet();
  const small = await measure();
  await pool.query('TRUNCATE combat_engagements CASCADE');
  await pool.query('DELETE FROM hostilities');
  // The same meeting again, with every signed berth taken.
  await pool.query("UPDATE meetings SET phase='agreed',battle=NULL,revision=$2 WHERE id=$1", [stamp.id, stamp.revision]);
  await pool.query("UPDATE meeting_sides SET passage='away' WHERE meeting_id=$1", [stamp.id]);
  await pool.query(`UPDATE ships SET status='idle',x=$2,y=$3,dest_body_id=NULL,dest_x=NULL,dest_y=NULL,origin_x=NULL,origin_y=NULL,
    departed_at=NULL,arrives_at=NULL,flight_leg=NULL,meeting_id=$4,meeting_arrived_at=$5 WHERE id=ANY($1)`,
  [[a.command, b.command, a.cargo, b.cargo, a.escort, b.escort], terms.x, terms.y, stamp.id, new Date(start + day)]);
  for (const p of [a, b]) for (let i = 3; i < MEETING_SHIPS; i++) await hull(p, `Hull ${i}`, i % 2 ? 'combat' : 'cargo', 's');
  const full = await measure();
  console.info(`O3.17 PostgreSQL ${MEETING_SHIPS} ships a side`, JSON.stringify({ small, full }));
  expect((await pool.query('SELECT FROM combat_participants')).rowCount).toBe(2 * (MEETING_SHIPS - 1));
  expect(full.queries).toBeLessThanOrEqual(small.queries + 6);
}, 120_000);
