/** @spec docs/BACKLOG.md#O1-69 | docs/BROADCAST.md §7.1 | docs/SCHEMA.md §128 | docs/DAT.md §14.109 */
/** @verifies docs/BACKLOG.md#O1-69 | docs/BROADCAST.md §§3/4/7.1 | docs/SCHEMA.md §128 | docs/DAT.md §14.109 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { reviewedDocket, settlerManifestTotal, type OtherPeoples, type Pyramid } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { requestCharter, resolveCharter } from '../../src/services/charters.js';
import { foundHolding } from '../../src/services/firstResidents.js';
import { createTestPool, readyTestHull, staffTestHull } from './helpers.js';

let pool: pg.Pool;
let app: FastifyInstance;
const run = randomUUID().slice(0, 8);
type Reader = { id: string; cookie: string; home: string };

async function reader(tag: string, name: string): Promise<Reader> {
  const res = await app.inject({
    method: 'POST',
    url: '/auth/register',
    payload: { email: `peoples-${tag}-${run}@test.local`, password: 'Hold-steady-857', displayName: name, politics: 'industrialist' },
  });
  expect(res.statusCode).toBe(201);
  const set = res.headers['set-cookie'];
  const cookie = (Array.isArray(set) ? set[0]! : set!).split(';')[0]!;
  const me = await app.inject({ method: 'GET', url: '/me', headers: { cookie } });
  return { id: me.json().player.id, cookie, home: res.json().starterPlanetId };
}
/** Puts a reader far from everything: the draw of the homes can place one within sight of the new colony. */
async function farAway(who: Reader, offset: number) {
  const at = [2_000_000, 2_000_000 + offset];
  await pool.query('UPDATE bodies SET x=$2,y=$3 WHERE owner_id=$1', [who.id, ...at]);
  await pool.query('UPDATE ships SET x=$2,y=$3 WHERE owner_id=$1', [who.id, ...at]);
}
/** The request a reader makes without the screen. */
async function news(who: Reader) {
  const res = await app.inject({ method: 'GET', url: '/news', headers: { cookie: who.cookie, 'x-atg-viewer': who.id } });
  expect(res.statusCode).toBe(200);
  return { raw: res.body, items: res.json().items as Record<string, unknown>[] };
}
async function transport(owner: string, body: string, origin: string, manifest: Pyramid, peoples: OtherPeoples) {
  const {
    rows: [ship],
  } = await pool.query(
    `INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,docked_body_id,
   settlers,settlers_children,settlers_actives,settlers_seniors,settlers_origin_body_id,settlers_peoples)
   SELECT $1,'civil','m','Daybreak',x,y,'docked',id,$3,$4,$5,$6,$7,$8 FROM bodies WHERE id=$2 RETURNING id`,
    [owner, body, settlerManifestTotal(manifest), manifest.children, manifest.actives, manifest.seniors, origin, peoples],
  );
  await staffTestHull(pool, ship.id);
  await readyTestHull(pool, ship.id);
  return { shipId: ship.id as string, manifest };
}

let founder: Reader, guest: Reader, stranger: Reader;
let world = '';

beforeAll(async () => {
  pool = await createTestPool();
  app = await buildServer({ pool, config });
  founder = await reader('a', 'Pathfinder');
  guest = await reader('b', 'Neighbour');
  stranger = await reader('c', 'Outsider');
  await farAway(guest, 0);
  await farAway(stranger, 10_000);
  const { docket } = await requestCharter(pool, founder.id, { requestId: randomUUID(), worlds: 5, minimumGrade: null });
  const issued = await resolveCharter(pool, founder.id, reviewedDocket(docket), 'confirm');
  world = issued.docket.worlds[0]!.id;
  await pool.query("UPDATE bodies SET climate='temperate',tiles=8,name='Harbinger' WHERE id=$1", [world]);
});
afterAll(async () => {
  await app?.close();
  await pool?.end();
});

describe('Relay · the peoples of a new colony', () => {
  it('writes the settlers of every transport and names them from the largest', async () => {
    const main = await transport(
      founder.id,
      world,
      founder.home,
      { children: 40, actives: 120, seniors: 39 },
      { vess: { children: 30, actives: 80, seniors: 20 } },
    );
    const extra = await transport(
      founder.id,
      world,
      founder.home,
      { children: 0, actives: 1, seniors: 0 },
      { forged: { actives: 1 } },
    );
    await foundHolding(pool, founder.id, world, [main, extra]);
    const { rows } = await pool.query("SELECT settlers FROM news_events WHERE kind='settled' AND body_id=$1", [world]);
    expect(rows).toEqual([{ settlers: { human: 69, forged: 1, vess: 130 } }]);
    const own = await news(founder);
    expect(own.items).toEqual([
      {
        id: expect.any(String),
        at: expect.any(Number),
        kind: 'settled',
        world: 'Harbinger',
        founder: 'Pathfinder',
        peoples: ['vess', 'human', 'forged'],
      },
    ]);
  });

  it('never draws the mix again from the world', async () => {
    const before = (await news(founder)).items;
    await pool.query(
      "UPDATE bodies SET population=900,pop_children=0,pop_seniors=0,peoples='{\"forged\":{\"actives\":900}}' WHERE id=$1",
      [world],
    );
    expect((await news(founder)).items).toEqual(before);
  });

  it('gives the direct request of a reader without rights nothing about that colony', async () => {
    const unsigned = await app.inject({ method: 'GET', url: '/news' });
    expect(unsigned.statusCode).toBe(401);
    expect(unsigned.body).not.toContain('vess');
    for (const other of [guest, stranger]) {
      const seen = await news(other);
      expect(seen.items).toEqual([]);
      expect(seen.raw).not.toMatch(/Harbinger|peoples|vess/);
    }
    const spoof = await app.inject({
      method: 'GET',
      url: '/news',
      headers: { cookie: stranger.cookie, 'x-atg-viewer': founder.id },
    });
    expect(spoof.statusCode).toBe(403);
    expect(spoof.body).not.toContain('vess');
  });

  it('follows the same rights as before: a shared world shows the report, a withdrawn one hides it', async () => {
    await pool.query(`INSERT INTO planet_shares(giver_id,guest_id,body_id,kind) VALUES($1,$2,$3,'planet')`, [
      founder.id,
      guest.id,
      world,
    ]);
    expect((await news(guest)).items).toEqual((await news(founder)).items);
    expect((await news(stranger)).items).toEqual([]);
    await pool.query('DELETE FROM planet_shares WHERE guest_id=$1', [guest.id]);
    expect((await news(guest)).items).toEqual([]);
  });

  it('leaves a report written without a mix as it was', async () => {
    await pool.query("UPDATE news_events SET settlers=NULL WHERE kind='settled' AND body_id=$1", [world]);
    expect((await news(founder)).items).toEqual([
      { id: expect.any(String), at: expect.any(Number), kind: 'settled', world: 'Harbinger', founder: 'Pathfinder' },
    ]);
  });

  it('keeps the mix on founding reports only, as an object', async () => {
    await expect(
      pool.query("UPDATE news_events SET settlers='[1]' WHERE kind='settled' AND body_id=$1", [world]),
    ).rejects.toMatchObject({ constraint: 'news_settlers_subject' });
    const other = founder.home;
    const {
      rows: [gate],
    } = await pool.query(
      `INSERT INTO stargates(a_body_id,b_body_id,owner_id,status,created_at) VALUES($1,$2,$3,'active',now()) RETURNING id`,
      [world, other, founder.id],
    );
    await expect(
      pool.query(
        `INSERT INTO news_events(kind,occurred_at,actor_id,body_id,peer_body_id,gate_id,settlers)
         VALUES('gate_online',now(),$1,$2,$3,$4,'{}')`,
        [founder.id, world, other, gate.id],
      ),
    ).rejects.toMatchObject({ constraint: 'news_settlers_subject' });
  });
});
