/** @verifies docs/BACKLOG.md#O1-68 | docs/DAT.md §14.102 | docs/SCHEMA.md §122 */
/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7.3 | docs/SCHEMA.md §074–075 | docs/DAT.md §14.5–14.6 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21–14.22 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
import pg from 'pg';
import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import { CHARTER_CELLS, RELAY_CAPACITY } from '@atg/shared';
import { createTestPool } from './helpers.js';
import { CombatSite } from './combatFixtures.js';
import { installGovernor } from '../../src/services/governance.js';
import { buildStargate, setStargateToll } from '../../src/services/stargates.js';
import { factionOrder, proposeFaction } from '../../src/services/diplomacyFactions.js';
import { visibleNews } from '../../src/services/broadcast.js';
import { chronicleColony } from '../../src/services/chronicle.js';
import { config } from '../../src/config.js';
let pool: pg.Pool;
beforeAll(async () => {
  pool = await createTestPool();
});
afterAll(async () => {
  await pool.end();
});
const scale = config.TIME_SCALE;
const stories = async (id: string, time = Date.now() + 1000) =>
  (await visibleNews(pool, id, scale, time)).items;
async function sector() {
  const s = new CombatSite(pool);
  const a = await s.player('Signaller'),
    b = await s.player('Tuner'),
    silent = await s.player('Unseen');
  const origin = await s.planet(a),
    end = await s.planet(a, { dx: 720 });
  await pool.query(
    "UPDATE bodies SET name=CASE WHEN id=$1 THEN 'Keel' ELSE 'Reef' END WHERE id IN ($1,$2)",
    [origin, end],
  );
  const share = async (id: string) =>
    pool.query(`INSERT INTO planet_shares(giver_id,guest_id,body_id,kind) VALUES($1,$2,$3,'planet')`, [
      a,
      b,
      id,
    ]);
  const plan = async () => {
    await s.building(origin, 'stargate_yard');
    for (const resource of ['fuel_cells', 'steel_h', 'crystal_temperate'])
      await s.stock(origin, resource, 800);
    return buildStargate(pool, a, origin, end, { timeScale: scale, nowMs: s.now });
  };
  return { s, a, b, silent, origin, end, share, plan };
}
describe('Relay · authorized editions', () => {
  it('requires both worlds at each reading and stops announcing a retired estimate', async () => {
    const { s, a, b, silent, origin, end, share, plan } = await sector();
    expect(await stories(a)).toEqual([]);
    await share(origin);
    const { gateId, completesAt } = await plan();
    const owner = await stories(a);
    expect(owner).toEqual([
      {
        id: expect.any(String),
        kind: 'gate_planned',
        at: s.now,
        due: completesAt.getTime(),
        origin: 'Keel',
        end: 'Reef',
        controller: 'Signaller',
      },
    ]);
    expect(await stories(b)).toEqual([]);
    expect(await stories(silent)).toEqual([]);
    await share(end);
    expect(await stories(b)).toEqual(owner);
    expect(await stories(b, completesAt.getTime() + 1)).toEqual(owner);
    const event = await s.edge('stargate_built', { gateId });
    await s.apply(event);
    const online = await stories(b, completesAt.getTime() + 10);
    expect(online).toEqual([
      {
        id: expect.any(String),
        kind: 'gate_online',
        at: completesAt.getTime(),
        origin: 'Keel',
        end: 'Reef',
        controller: 'Signaller',
      },
    ]);
    expect(JSON.stringify(online)).not.toMatch(new RegExp([a, b, gateId, origin, end].join('|')));
    await pool.query('INSERT INTO planet_permits(body_id,guest_id,banned) VALUES ($1,$2,true)', [
      origin,
      b,
    ]);
    expect(await stories(b, completesAt.getTime() + 20)).toEqual([]);
    expect(await stories(a, completesAt.getTime() + 20)).toEqual(online);
    await pool.query('DELETE FROM stargates WHERE id=$1', [gateId]);
    expect(await stories(a, completesAt.getTime() + 30)).toEqual([]);
  });
  it('keeps only the effective posted price and distinguishes restoration from a first toll', async () => {
    const { s, a, b, plan, origin, end, share } = await sector();
    const { gateId } = await plan();
    const charge = (amount: number, resource: string | null = 'ore') =>
      setStargateToll(pool, a, gateId, { resource, amount });
    const seen = async () => (await stories(b)).filter((x) => x.kind === 'toll');
    await share(origin);
    await share(end);
    await expect(setStargateToll(pool, b, gateId, { resource: 'ore', amount: 3 })).rejects.toMatchObject({
      code: 'forbidden',
    });
    await charge(0);
    await charge(21, null);
    expect(await seen()).toEqual([]);
    await charge(0.325);
    const first = await seen();
    expect(first).toHaveLength(1);
    expect(first[0]).toMatchObject({ change: 'new', price: { resource: 'ore', amount: 0.325 } });
    await charge(0.325);
    expect(await seen()).toEqual(first);
    await charge(0.325, 'water');
    expect((await seen())[0]).toMatchObject({
      change: 'adjusted',
      price: { resource: 'water', amount: 0.325 },
    });
    await charge(0);
    expect(await seen()).toMatchObject([{ change: 'waived', price: null }]);
    await charge(0.125);
    expect(await seen()).toMatchObject([
      { change: 'restored', price: { resource: 'ore', amount: 0.125 } },
    ]);
    expect(await s.count("SELECT id FROM news_events WHERE gate_id=$1 AND kind='toll'", [gateId])).toBe(4);
    await pool.query('UPDATE bodies SET owner_id=NULL WHERE id=$1', [origin]);
    expect(await stories(a)).toEqual([]);
  });
  it('keeps species and occupation internal even when the owner shares a world', async () => {
    const { s, a, b, origin, share } = await sector();
    const officer = await s.row(
      `INSERT INTO npcs(gender,face,owner_id,people,role,rarity) VALUES ('she',1,$1,'forged','scientist','rare') RETURNING id`,
      [a],
    );
    await share(origin);
    await expect(installGovernor(pool, b, origin, officer!.id)).rejects.toMatchObject({
      code: 'forbidden',
    });
    expect(await stories(a)).toEqual([]);
    await installGovernor(pool, a, origin, officer!.id);
    expect(await stories(a)).toEqual([
      {
        id: expect.any(String),
        at: expect.any(Number),
        kind: 'governor',
        world: 'Keel',
        people: 'forged',
        role: 'scientist',
        gender: 'she',
        face: 1,
      },
    ]);
    expect(await stories(b)).toEqual([]);
    await pool.query('UPDATE bodies SET owner_id=$1 WHERE id=$2', [b, origin]);
    expect(await stories(b)).toEqual([]);
    expect(await stories(a)).toEqual([]);
  });
  it('does not confuse councillors of identical people and role', async () => {
    const { s, a } = await sector();
    const world = await s.planet(a, { size: 'l', dx: 125 });
    const appoint = async () => {
      const npc = await s.row(
        "INSERT INTO npcs(gender,face,owner_id,people,role,rarity) VALUES('she',1,$1,'forged','scientist','rare') RETURNING id",
        [a],
      );
      await installGovernor(pool, a, world, npc!.id);
      return npc!.id as string;
    };
    const first = await appoint();
    const firstLead = (await stories(a))[0]!;
    const second = await appoint();
    const leads = await stories(a);
    expect(leads).toHaveLength(2);
    expect(JSON.stringify(leads)).not.toMatch(new RegExp(first + '|' + second));
    const retained = leads.find((e) => e.id !== firstLead.id);
    await pool.query('UPDATE npcs SET bound_host_type=NULL, bound_host_id=NULL WHERE id=$1', [first]);
    expect(await stories(a)).toEqual([retained]);
    await pool.query('DELETE FROM npcs WHERE id=$1', [second]);
    expect(await stories(a)).toEqual([]);
    expect(await s.count("SELECT id FROM news_events WHERE body_id=$1 AND kind='governor'", [world])).toBe(
      1,
    );
  });
  it('includes a completed appointment if the connection queue was full when the read started', async () => {
    const { s, a, origin } = await sector();
    const url = new URL(config.DATABASE_URL);
    url.pathname = '/atg_test';
    const single = new pg.Pool({ connectionString: url.href, max: 1 });
    const lease = await single.connect();
    const edition = visibleNews(single, a, 3600);
    try {
      expect(single.waitingCount).toBe(1);
      const officer = await s.row(
        "INSERT INTO npcs(gender,face,owner_id,people,role,rarity) VALUES('she',1,$1,'human','scientist','rare') RETURNING id",
        [a],
      );
      await lease.query('SELECT pg_sleep(0.055)');
      const appointed = Date.now();
      await installGovernor(pool, a, origin, officer!.id, appointed);
      const released = Date.now();
      lease.release();
      const result = await edition;
      expect(result.asOf).toBeGreaterThanOrEqual(released);
      expect(result.items).toMatchObject([
        { at: appointed, kind: 'governor', role: 'scientist', people: 'human' },
      ]);
    } finally {
      if (single.waitingCount) lease.release();
      await edition.catch(() => undefined);
      await single.end();
    }
  });
  it('announces an earned charter once, withholds draft, private text, unpaid and retired memberships', async () => {
    const { a, b, s, silent, origin, share } = await sector();
    await s.building(origin, 'faction_hq');
    const { id } = await proposeFaction(pool, a, origin, {
      name: 'Penumbra',
      tag: 'PNM',
      crest: 'dawn',
      charter: 'internal text',
    });
    const c = await s.player('Third');
    for (const founder of [silent, c])
      await pool.query("INSERT INTO faction_members(faction_id,player_id,role) VALUES($1,$2,'founder')", [
        id,
        founder,
      ]);
    await expect(factionOrder(pool, a, id, 'ratify')).rejects.toMatchObject({
      code: 'insufficient_resources',
    });
    expect(await stories(a)).toEqual([]);
    await s.stock(origin, 'fuel_cells', CHARTER_CELLS);
    await factionOrder(pool, a, id, 'ratify');
    const signed = await stories(silent);
    expect(signed).toEqual([
      { id: expect.any(String), kind: 'charter', at: expect.any(Number), name: 'Penumbra', tag: 'PNM' },
    ]);
    expect(await stories(b)).toEqual([]);
    await share(origin);
    expect(await stories(b)).toEqual(signed);
    await factionOrder(pool, silent, id, 'leave', undefined, 'active');
    expect(await stories(silent)).toEqual([]);
    expect(await stories(a)).toEqual(signed);
  });
  it('includes only the extant foundation, refuses rollbacks and excludes obsolete titles', async () => {
    const { s, a, b, origin, share } = await sector();
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      await chronicleColony(c, origin, a, s.now);
      await c.query('ROLLBACK');
    } finally {
      c.release();
    }
    expect(await s.count('SELECT id FROM news_events WHERE body_id=$1', [origin])).toBe(0);
    await pool.query('UPDATE bodies SET colonized_at=$2 WHERE id=$1', [origin, new Date(s.now)]);
    await share(origin);
    expect(await stories(b)).toEqual([]);
    await pool.query(
      `INSERT INTO news_events(kind,occurred_at,actor_id,body_id) VALUES('settled',$1,$2,$3)`,
      [new Date(s.now), a, origin],
    );
    expect(await stories(b)).toEqual([
      { id: expect.any(String), at: s.now, kind: 'settled', founder: 'Signaller', world: 'Keel' },
    ]);
    await pool.query('UPDATE bodies SET colonized_at=$2 WHERE id=$1', [origin, new Date(s.now + 1)]);
    expect(await stories(b)).toEqual([]);
  });
  it('filters before limiting and gives stable order to simultaneous events', async () => {
    const { s, a, b, silent, origin, share } = await sector();
    await share(origin);
    await pool.query(`UPDATE bodies SET colonized_at=$1 WHERE id=$2`, [new Date(s.now), origin]);
    await pool.query(
      `INSERT INTO news_events(kind,occurred_at,actor_id,body_id) VALUES('settled',$1,$2,$3)`,
      [new Date(s.now), a, origin],
    );
    for (let i = 0; i < RELAY_CAPACITY + 3; i++) {
      const body = await s.planet(silent, { dx: 2700 + i });
      await pool.query(
        `WITH fresh AS (UPDATE bodies SET colonized_at=$1,name=$2 WHERE id=$3 RETURNING *)
       INSERT INTO news_events(kind,occurred_at,actor_id,body_id) SELECT 'settled',colonized_at,owner_id,id FROM fresh`,
        [new Date(s.now + 10), 'Hidden ' + i, body],
      );
    }
    expect(await stories(b)).toMatchObject([{ kind: 'settled', world: 'Keel' }]);
    const batch = await stories(silent);
    expect(batch).toHaveLength(RELAY_CAPACITY);
    expect(batch.map((i) => i.id)).toEqual(
      batch
        .map((i) => i.id)
        .sort()
        .reverse(),
    );
    expect(await stories(silent)).toEqual(batch);
  });
});
