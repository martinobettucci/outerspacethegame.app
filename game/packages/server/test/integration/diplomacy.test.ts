/** @verifies docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §2–4/§9 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §5 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestPool } from './helpers.js';
import { CombatSite } from './combatFixtures.js';
import { factionOrder } from '../../src/services/diplomacyFactions.js';
import { sendAtTable, tableHistory } from '../../src/services/diplomacyTables.js';
import { chartDesk, settleReport } from '../../src/services/diplomacyCharts.js';
import { declareHostility, respondHostility } from '../../src/services/diplomacyAccess.js';
import { diplomaticCommand } from '../../src/services/diplomacyCore.js';

let pool: pg.Pool;
beforeAll(async () => {
  pool = await createTestPool();
});
afterAll(async () => {
  await pool.end();
});

async function pair() {
  const s = new CombatSite(pool),
    a = await s.player('Vire'),
    b = await s.player('Roen');
  const port = await s.planet(a);
  await pool.query(
    'INSERT INTO channels(player_a,player_b) VALUES(LEAST($1::uuid,$2::uuid),GREATEST($1::uuid,$2::uuid))',
    [a, b],
  );
  return { s, a, b, port };
}
async function company(role = 'member') {
  const sample = await pair(),
    { s, a, b, port } = sample;
  const f = randomUUID(),
    room = randomUUID();
  const tag = ('T' + s.x.toString(36)).slice(-5).toUpperCase();
  await pool.query(
    `INSERT INTO factions(id,owner_id,seat_id,name,tag,crest,charter,minted_at)
 VALUES($1,$2,$3,$4,$5,'dawn','First principles',now())`,
    [f, a, port, 'F' + f, tag],
  );
  await pool.query(
    `INSERT INTO faction_members(faction_id,player_id,role) VALUES($1,$2,'owner'),($1,$3,$4)`,
    [f, a, b, role],
  );
  await pool.query(`INSERT INTO diplomatic_rooms(id,host_id,faction_id,name) VALUES($1,$2,$3,'Concord')`, [
    room,
    a,
    f,
  ]);
  const membership = async () =>
    (await s.row('SELECT role FROM faction_members WHERE faction_id=$1 AND player_id=$2', [f, b]))!.role;
  return { ...sample, room, f, membership };
}
async function reportOffer() {
  const sample = await pair(),
    { s, a, b, port } = sample;
  const vessel = await s.ship(b, 'Ledger', { category: 'cargo', crew: 1, cargo: { ore: 2 }, dock: port });
  const id = randomUUID();
  await pool.query(
    `INSERT INTO scan_reports(id,giver_id,guest_id,port_id,target_name,report,resource,tons,status)
 VALUES($1,$2,$3,$4,'Frosthaven','{"tier":4,"snapshot":"dawn"}','ore',1,'offered')`,
    [id, a, b, port],
  );
  return { ...sample, vessel, id };
}

// Synchronize on the actual PostgreSQL wait, without racing a fixed delay.
async function blocked(
  lock: (client: pg.PoolClient) => Promise<unknown>,
  attempt: () => Promise<unknown>,
  beforeRelease?: () => Promise<unknown>,
) {
  const c = await pool.connect();
  let finished: Promise<unknown> | undefined;
  try {
    await c.query('BEGIN');
    await lock(c);
    finished = attempt().then(
      (value) => ({ value }),
      (error) => error,
    );
    const expires = Date.now() + 2500;
    for (;;) {
      // Newer pool connections may have joined after the first statistics snapshot.
      await c.query('SELECT pg_stat_clear_snapshot()');
      const {
        rows: [row],
      } = await c.query(`SELECT EXISTS(
       SELECT 1 FROM pg_stat_activity WHERE datname=current_database() AND pid<>pg_backend_pid()
        AND pg_backend_pid()=ANY(pg_blocking_pids(pid))
     ) AS blocked`);
      if (row.blocked) break;
      if (Date.now() > expires) throw Error('Expected the command to wait on admission');
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    await beforeRelease?.();
    await c.query('COMMIT');
    return await finished;
  } catch (error) {
    await c.query('ROLLBACK');
    await finished;
    throw error;
  } finally {
    c.release();
  }
}

describe('O3 · sharing rights survive neither revocation nor a change of consent', () => {
  it('requires a pardon and cannot replace a live or blocked seat by changing UUID case', async () => {
    const { a, b, f, membership } = await company();
    await expect(factionOrder(pool, a, f, 'invite', b.toUpperCase())).rejects.toMatchObject({
      code: 'not_available',
    });
    expect(await membership()).toBe('member');
    await factionOrder(pool, a, f, 'ban', b);
    await expect(factionOrder(pool, a.toUpperCase(), f, 'invite', b.toUpperCase())).rejects.toThrow(/ban/);
    expect(await membership()).toBe('banned');
    await factionOrder(pool, a, f, 'pardon', b);
    await factionOrder(pool, a, f, 'invite', b);
    expect(await membership()).toBe('invited');
  });
  it('never promotes a pending signature to consent or a withdrawal to resignation', async () => {
    const { f, b, membership } = await company('invited');
    await expect(factionOrder(pool, b, f, 'accept')).rejects.toThrow(/latest charter/);
    await expect(factionOrder(pool, b, f, 'accept', undefined, 'draft')).rejects.toThrow(/latest charter/);
    expect(await membership()).toBe('invited');
    await factionOrder(pool, b, f, 'accept', undefined, 'active');
    await expect(factionOrder(pool, b, f, 'leave', undefined, 'draft')).rejects.toThrow(/latest charter/);
    expect(await membership()).toBe('member');
    await factionOrder(pool, b, f, 'leave', undefined, 'active');
    expect(await membership()).toBe('retired');
  });
  for (const action of ['read', 'send'])
    it('checks a ban that commits during a faction ' + action, async () => {
      const { s, a, b, f, room } = await company();
      await sendAtTable(pool, a, room, 'Only members can read this.');
      expect(await tableHistory(pool, b, room)).toHaveLength(1);
      const refusal = await blocked(
        (c) =>
          c.query("UPDATE faction_members SET role='banned' WHERE faction_id=$1 AND player_id=$2", [f, b]),
        () =>
          action === 'read'
            ? tableHistory(pool, b, room)
            : sendAtTable(pool, b, room, 'Should not appear.'),
      );
      expect(refusal).toMatchObject({ code: 'forbidden' });
      expect(await s.count('SELECT id FROM diplomatic_messages WHERE room_id=$1', [room])).toBe(1);
    });
  for (const change of ['exclude', 'war'])
    it('withdraws access to a local table during ' + change, async () => {
      const { s, a, b, port } = await pair();
      await s.npc(a, port, 'planet', 'diplomat');
      const room = randomUUID();
      await pool.query(
        "INSERT INTO diplomatic_rooms(id,host_id,body_id,name) VALUES($1,$2,$3,'Neutral')",
        [room, a, port],
      );
      await pool.query("INSERT INTO diplomatic_guests(room_id,player_id,state) VALUES($1,$2,'joined')", [
        room,
        b,
      ]);
      await sendAtTable(pool, b, room, 'Welcome.');
      const result = await blocked(
        async (c) => {
          if (change === 'war') {
            await declareHostility(c, a, b);
            return;
          }
          await c.query('SELECT id FROM bodies WHERE id=$1 FOR UPDATE', [port]);
          await c.query('INSERT INTO planet_permits(body_id,guest_id,banned) VALUES ($1,$2,true)', [
            port,
            b,
          ]);
        },
        () => tableHistory(pool, b, room),
      );
      expect(result).toMatchObject({ code: 'forbidden' });
    });
  for (const action of ['declare', 'attack'])
    it('settles no purchase after a concurrent ' + action, async () => {
      const { s, a, b, port, vessel, id } = await reportOffer();
      const result = await blocked(
        (c) => c.query('SELECT id FROM ships WHERE id=$1 FOR UPDATE', [vessel]),
        () => settleReport(pool, b, id, 'buy', vessel),
        () =>
          action === 'declare'
            ? respondHostility(pool, a, b, 'war')
            : diplomaticCommand(pool, (c) => declareHostility(c, a, b)),
      );
      expect(result).toMatchObject({ code: 'forbidden' });
      expect((await s.row('SELECT cargo FROM ships WHERE id=$1', [vessel]))!.cargo.ore).toBe(2);
      expect(
        await s.count("SELECT 1 FROM planet_stock WHERE body_id=$1 AND resource='ore' AND amount_t>0", [
          port,
        ]),
      ).toBe(0);
      expect((await chartDesk(pool, b)).reports[0]).toMatchObject({ id, report: null, offered: true });
    });
  it('keeps a delivered copy through later war and never collects twice', async () => {
    const { s, a, b, vessel, id } = await reportOffer();
    await settleReport(pool, b, id, 'buy', vessel);
    await respondHostility(pool, a, b, 'war');
    await expect(settleReport(pool, b, id, 'buy', vessel)).rejects.toMatchObject({
      code: 'not_available',
    });
    expect((await s.row('SELECT cargo FROM ships WHERE id=$1', [vessel]))!.cargo.ore).toBe(1);
    expect((await chartDesk(pool, b)).reports[0]).toMatchObject({
      id,
      report: { tier: 4, snapshot: 'dawn' },
      offered: false,
    });
  });
  it('keeps the oldest offer reachable with 101 tied receipts and hides foreign cursors', async () => {
    const { s, a, b, id } = await reportOffer();
    const stranger = await s.player();
    await pool.query(
      `INSERT INTO scan_reports(giver_id,guest_id,target_name,report,status,created_at)
    SELECT $1,$2,'Image '||i,'{"tier":4}','delivered',now()+interval '1 second'
    FROM generate_series(1,101) i`,
      [a, b],
    );
    const first = await chartDesk(pool, b);
    expect(first.reports).toHaveLength(25);
    expect((await chartDesk(pool, stranger, first.before!)).reports).toHaveLength(0);
    const known = new Set<string>();
    let page = first;
    for (let i = 0; i < 6; i++) {
      for (const entry of page.reports) {
        expect(known.has(entry.id)).toBe(false);
        known.add(entry.id);
      }
      if (!page.before) break;
      page = await chartDesk(pool, b, page.before);
    }
    expect(known.size).toBe(102);
    expect(page.before).toBeNull();
    expect(page.reports.at(-1)).toMatchObject({ id, report: null, offered: true });
    await settleReport(pool, b, id, 'decline');
    expect((await s.row('SELECT status FROM scan_reports WHERE id=$1', [id]))!.status).toBe('declined');
  });
});
