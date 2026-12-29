/** @verifies docs/BACKLOG.md#O1-118 | docs/DESIGN_SYSTEM_APP.md §14.209 | docs/GAME_BOOK.md §18 */
/** @spec docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/GAME_BOOK.md §18 | docs/SCHEMA.md §124 | docs/DAT.md §14.112 */
/** @verifies docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/GAME_BOOK.md §18 | docs/SCHEMA.md §124 | docs/DAT.md §14.112 */
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  ACCESSORY_NODES, discountedUnlockCost, GEAR, planetTechAvailability, TECH_NODES, technologySubject,
  type AccessoryNodeKey, type TechNodeKey,
} from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { carriedTo, createTestPool, staffServices, stockRecord } from './helpers.js';

let pool: pg.Pool;
let app: Awaited<ReturnType<typeof buildServer>>;
beforeAll(async () => {
  pool = await createTestPool();
  app = await buildServer({ pool, config: { ...config, UNIVERSE_SEED: randomUUID() } });
});
afterAll(async () => { await app.close(); await pool.end(); });

const KNOWN = 'gear_hull_patch_kit', PART = 'hull_patch_kit';

/** A seed whose DNA holds, or lacks, these technologies. Its workshop can reach
 * every level, so no test builds one that a world could not have. */
function seedWith(present: TechNodeKey[], absent: TechNodeKey[] = [], kind = 'wild'): string {
  for (let i = 0; ; i++) {
    const seed = `${randomUUID()}:${kind}:captain-${i}`, { available, maxLevel } = planetTechAvailability(seed);
    if (present.every((key) => available.has(key) && (key !== 'workshop' || maxLevel.get(key) === 3)) && absent.every((key) => !available.has(key))) return seed;
  }
}

async function captain(seed = seedWith(['workshop', KNOWN])) {
  const reply = await app.inject({ method: 'POST', url: '/auth/register',
    payload: { displayName: 'Maker', email: `${randomUUID()}@test.local`, password: 'testing-new-account-321', politics: 'civic' } });
  expect(reply.statusCode).toBe(201);
  const set = reply.headers['set-cookie'];
  const cookie = (Array.isArray(set) ? set[0] : set)!.split(';')[0]!;
  const world: string = reply.json().starterPlanetId;
  await pool.query('UPDATE bodies SET seed=$2 WHERE id=$1', [world, seed]);
  for (const resource of ['ore', 'silicon', 'steel_l', 'gold', 'phosphor', 'aluminium', 'fuel_cells', 'uranium'])
    await pool.query(`INSERT INTO planet_stock(body_id,resource,amount_t,as_of) VALUES($1,$2,400,now())
      ON CONFLICT(body_id,resource) DO UPDATE SET amount_t=400,as_of=now()`, [world, resource]);
  const send = (method: 'GET' | 'POST', url: string, payload?: object) =>
    app.inject({ method, url, headers: { cookie }, ...(payload ? { payload } : {}) });
  return {
    world, send,
    unlock: (node: string, at = world) => send('POST', `/planets/${at}/unlock`, { node }),
    make: (itemKey: string, at = world) => send('POST', `/planets/${at}/items`, { itemKey }),
    tech: async (at = world) => (await send('GET', `/planets/${at}`)).json().tech as
      { available: string[]; unlocked: string[]; researchCostFactor: number; construction: { rank: number } },
    build: (key: string, level = 1) => pool.query(
      `INSERT INTO buildings(body_id,key,level,tile_index,status,workforce)
       SELECT $1,$2,$3,coalesce(max(tile_index),-1)+1,'active',0 FROM buildings WHERE body_id=$1`, [world, key, level]),
    steel: () => stockRecord(pool, world, 'steel_l'),
  };
}

describe('O2.41 · a study before the manufacture', () => {
  it('refuses the order, takes the price of the study once, then makes both grades', async () => {
    const c = await captain();
    expect((await c.unlock('workshop')).statusCode).toBe(200);
    await c.build('workshop', 3);
    const early = await c.make(PART);
    expect(early.statusCode).toBe(409);
    expect(early.json()).toMatchObject({ error: 'not_unlocked' });
    expect(early.body).toContain('hull patch kit');

    const { available, unlocked, researchCostFactor } = await c.tech();
    expect(available).toContain(KNOWN);
    expect(unlocked).not.toContain(KNOWN);
    const before = await c.steel();
    expect((await c.unlock(KNOWN)).statusCode).toBe(200);
    const after = await c.steel();
    expect(carriedTo(before, after) - after.amount)
      .toBeCloseTo(discountedUnlockCost(TECH_NODES[KNOWN].unlockCost, researchCostFactor).steel_l!, 5);
    expect((await c.tech()).unlocked).toContain(KNOWN);
    expect((await c.unlock(KNOWN)).json()).toMatchObject({ error: 'already_unlocked' });

    for (const item of [PART, `${PART}_enhanced`]) expect((await c.make(item)).statusCode, item).toBe(200);
  });

  it('asks for the host first', async () => {
    const c = await captain();
    const refused = await c.unlock(KNOWN);
    expect(refused.statusCode).toBe(409);
    expect(refused.json()).toMatchObject({ error: 'prereq_missing' });
  });

  it('refuses the study and the manufacture of what the world cannot learn', async () => {
    const c = await captain(seedWith(['workshop'], [KNOWN]));
    await c.unlock('workshop');
    await c.build('workshop', 3);
    for (const refused of [await c.unlock(KNOWN), await c.make(PART), await c.make(`${PART}_enhanced`)]) {
      expect(refused.statusCode).toBe(409);
      expect(refused.json()).toMatchObject({ error: 'not_available' });
      expect(refused.body).toContain('tech DNA');
    }
    expect((await c.tech()).available).not.toContain(KNOWN);
  });

  it('refuses the study of an accessory whose site is capped below its level, and takes nothing', async () => {
    let seed: string;
    for (let i = 0; ; i++) {
      seed = `${randomUUID()}:starter:capped-${i}`;
      const dna = planetTechAvailability(seed);
      if (dna.maxLevel.get('workshop') === 1 && dna.drawn.has(KNOWN)) break;
    }
    const c = await captain(seed);
    expect((await c.unlock('workshop')).statusCode).toBe(200);
    await c.build('workshop');
    expect((await c.tech()).available).not.toContain(KNOWN);
    const before = await c.steel();
    const refused = await c.unlock(KNOWN);
    expect(refused.statusCode).toBe(409);
    expect(refused.json()).toMatchObject({ error: 'not_available' });
    expect(refused.body).toContain('tech DNA');
    const after = await c.steel();
    expect(after.amount).toBeCloseTo(carriedTo(before, after), 5);
    expect((await c.tech()).unlocked).not.toContain(KNOWN);
  });

  it('keeps an accessory unlocked before on a capped site, and names the level it cannot reach', async () => {
    let seed: string;
    for (let i = 0; ; i++) {
      seed = `${randomUUID()}:starter:held-${i}`;
      if (planetTechAvailability(seed).maxLevel.get('workshop') === 1) break;
    }
    const c = await captain(seed);
    await c.build('workshop');
    await pool.query('INSERT INTO tech_unlocks(body_id,node_key) VALUES($1,$2)', [c.world, KNOWN]);
    const { available, unlocked } = await c.tech();
    expect(available).toContain(KNOWN);
    expect(unlocked).toContain(KNOWN);
    const refused = await c.make(PART);
    expect(refused.statusCode).toBe(409);
    expect(refused.json()).toMatchObject({ error: 'not_available' });
    expect(refused.body).toContain('L2+');
  });

  it('never asks a study for the metamorphic hull, the harvest rig, an upgrade or a plan', async () => {
    const c = await captain(seedWith(['workshop'], [KNOWN]));
    await c.build('workshop', 2);
    await c.build('shipyard');
    await pool.query("INSERT INTO planet_stock(body_id,resource,amount_t) VALUES($1,'crystal_temperate',50) ON CONFLICT(body_id,resource) DO UPDATE SET amount_t=50", [c.world]);
    for (const item of ['metamorphic_hull', 'harvest_rig', 'armor_l2']) {
      const made = await c.make(item);
      expect(made.statusCode, `${item} ${made.body}`).toBe(200);
    }
    const colonizer = await c.make('colonizer');
    expect(colonizer.body).toContain('colony program');
    for (const free of ['metamorphic_hull', 'harvest_rig', 'colonizer'])
      expect((await c.unlock(`gear_${free}`)).statusCode).toBe(400);
  });

  it('gives a host that stands without being in the DNA the accessories the seed drew', async () => {
    let seed: string;
    for (let i = 0; ; i++) {
      seed = `${randomUUID()}:wild:ruin-${i}`;
      const dna = planetTechAvailability(seed);
      if (!dna.available.has('workshop') && dna.drawn.has(KNOWN)) break;
    }
    const c = await captain(seed);
    expect((await c.tech()).available).not.toContain(KNOWN);
    // A ruin outside the DNA cannot be raised: only the level it stands at counts.
    await c.build('workshop');
    expect((await c.tech()).available).not.toContain(KNOWN);
    await pool.query("UPDATE buildings SET level=2 WHERE body_id=$1 AND key='workshop'", [c.world]);
    expect((await c.tech()).available).toContain(KNOWN);
    expect((await c.unlock('workshop')).statusCode).toBe(200);
    expect((await c.unlock(KNOWN)).statusCode).toBe(200);
    expect((await c.make(PART)).statusCode).toBe(200);
  });

  it('keeps a known accessory outside the draw, on the screen and in the workshop', async () => {
    const c = await captain(seedWith(['workshop'], [KNOWN]));
    await c.build('workshop', 2);
    await pool.query('INSERT INTO tech_unlocks(body_id,node_key) VALUES($1,$2)', [c.world, KNOWN]);
    const { available, unlocked } = await c.tech();
    expect(available).toContain(KNOWN);
    expect(unlocked).toContain(KNOWN);
    expect((await c.make(PART)).statusCode).toBe(200);
  });

  it('mounts a bought part on a world that knows nothing about it', async () => {
    const c = await captain(seedWith([], ['workshop', KNOWN]));
    await c.build('spaceport');
    await pool.query('INSERT INTO planet_items(body_id,item_key) VALUES($1,$2)', [c.world, PART]);
    const { rows: [hull] } = await pool.query(
      `INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,docked_body_id)
       SELECT owner_id,'cargo','s','Bare',x,y,'warehoused',id FROM bodies WHERE id=$1 RETURNING id`, [c.world]);
    const { installGear } = await import('../../src/services/gear.js');
    const { rows: [body] } = await pool.query('SELECT owner_id FROM bodies WHERE id=$1', [c.world]);
    await expect(installGear(pool, body.owner_id, hull.id, PART)).resolves.toHaveProperty('completesAt');
  });

  it('refuses another captain, and an order without a session', async () => {
    const c = await captain(), intruder = await captain();
    await c.unlock('workshop');
    await c.build('workshop');
    for (const refused of [await intruder.unlock(KNOWN, c.world), await intruder.make(PART, c.world)])
      expect(refused.statusCode).toBe(403);
    expect((await app.inject({ method: 'POST', url: `/planets/${c.world}/unlock`, payload: { node: KNOWN } })).statusCode).toBe(401);
    expect((await c.tech()).unlocked).not.toContain(KNOWN);
  });
});

describe('O1.118 · an unlock belongs to its planet', () => {
  const STUDY = 'prefabrication_1';

  it('gives a second world of the same captain nothing that the first has learned', async () => {
    // Both worlds could learn all of it: a refusal can only be about what was learned.
    const dna = () => seedWith(['workshop', KNOWN, 'spaceport', 'smelter', STUDY]);
    const c = await captain(dna());
    const { rows: created } = await pool.query<{ id: string }>(
      `INSERT INTO bodies(body_type,name,x,y,seed,size,climate,quality,tiles,owner_id,population,pop_as_of,colonized_at)
       SELECT 'planet','Second',930000,930000,$2,'m','temperate','C',24,owner_id,400,now(),now()
         FROM bodies WHERE id=$1 RETURNING id`, [c.world, dna()]);
    const second = created[0]!.id;
    await pool.query('DELETE FROM buildings WHERE body_id=$1', [c.world]);
    for (const world of [c.world, second]) {
      for (const resource of ['ore', 'silicon', 'steel_l', 'gold', 'phosphor', 'aluminium', 'fuel_cells', 'uranium'])
        await pool.query(`INSERT INTO planet_stock(body_id,resource,amount_t,as_of) VALUES($1,$2,400,now())
          ON CONFLICT(body_id,resource) DO UPDATE SET amount_t=400,as_of=now()`, [world, resource]);
      // The sites stand on both worlds: none of the refusals is a missing site.
      await pool.query(`INSERT INTO buildings(body_id,key,level,tile_index,status,workforce)
        VALUES($1,'workshop',3,0,'active',0),($1,'spaceport',1,1,'active',0)`, [world]);
      await staffServices(pool, world);
      await pool.query("INSERT INTO tech_unlocks(body_id,node_key) VALUES($1,'depot') ON CONFLICT DO NOTHING", [world]);
    }
    const build = (world: string, building: string, tileIndex: number) =>
      c.send('POST', `/planets/${world}/build`,
        { building, tileIndex, ...(building === 'smelter' ? { recipe: 'steel_l' } : {}) });
    /** Whole length of the works of a building, whatever the clock speed. */
    const length = async (buildingId: string) => Number((await pool.query(
      'SELECT total_ms FROM works WHERE building_id=$1', [buildingId])).rows[0].total_ms);
    const depot = async (world: string, tileIndex: number) => {
      const placed = await build(world, 'depot', tileIndex);
      expect(placed.statusCode, placed.body).toBe(200);
      return placed.json().buildingId as string;
    };
    const firstBefore = await depot(c.world, 2), secondBefore = await depot(second, 2);
    const firstLength = await length(firstBefore), secondLength = await length(secondBefore);

    for (const node of ['workshop', KNOWN, 'smelter', STUDY]) {
      const learned = await c.unlock(node);
      expect(learned.statusCode, `${node} ${learned.body}`).toBe(200);
    }

    // The first world uses all of it.
    for (const used of [await c.make(PART), await build(c.world, 'smelter', 3), await c.make('plan_smelter')])
      expect(used.statusCode, used.body).toBe(200);
    expect((await c.tech()).construction.rank).toBe(1);
    expect(await length(await depot(c.world, 4))).toBeLessThan(firstLength);

    // The second is refused the accessory, the building and the schema.
    for (const refused of [await c.make(PART, second), await build(second, 'smelter', 3), await c.make('plan_smelter', second)]) {
      expect(refused.statusCode, refused.body).toBe(409);
      expect(refused.json()).toMatchObject({ error: 'not_unlocked' });
    }
    const tech = await c.tech(second);
    for (const node of [KNOWN, 'smelter', STUDY]) {
      expect(tech.available, node).toContain(node);
      expect(tech.unlocked, node).not.toContain(node);
    }
    // Its works keep their length, the one already running and the next one.
    expect(tech.construction.rank).toBe(0);
    expect(await length(secondBefore)).toBe(secondLength);
    expect(await length(await depot(second, 4))).toBe(secondLength);
  });
});

describe('migration 124 · existing worlds', () => {
  it('keeps what a world has made or is making, and nothing that it holds', async () => {
    const c = await captain(), other = await captain();
    const event = (kind: string, payload: object, done: boolean) => pool.query(
      'INSERT INTO events(due_at,kind,payload,processed_at) VALUES(now(),$1,$2,$3)', [kind, payload, done ? new Date() : null]);
    await event('item_fabricated', { bodyId: c.world, itemKey: 'cargo_netting' }, true);
    await event('item_fabricated', { bodyId: c.world, itemKey: 'electrolyzer_l2_enhanced' }, true);
    await event('item_fabricated', { bodyId: c.world, itemKey: 'cryo_larder' }, false);
    for (const itemKey of ['metamorphic_hull', 'harvest_rig', 'colonizer', 'engine_l2', 'plan_mine'])
      await event('item_fabricated', { bodyId: c.world, itemKey }, true);
    await event('item_fabricated', { shipId: randomUUID(), itemKey: 'fab_bay' }, true);
    await event('item_fabricated', { bodyId: randomUUID(), itemKey: 'fab_bay' }, true);
    await event('item_installed', { bodyId: c.world, itemKey: 'jump_primer' }, true);
    const { rows: [factory] } = await pool.query(
      "INSERT INTO buildings(body_id,key,level,tile_index,status) VALUES($1,'smelter',3,8,'active') RETURNING id", [c.world]);
    await pool.query(
      `INSERT INTO work_orders(body_id,factory_building_id,kind,payload,cost,steps_done,steps_total,status)
       VALUES($1,$2,'item',$3,'{}',3,20,'starved')`,
      [c.world, factory.id, { bodyId: c.world, itemKey: 'signal_mirror_enhanced' }]);
    await pool.query("INSERT INTO planet_items(body_id,item_key) VALUES($1,'solar_sails')", [c.world]);

    const sql = await readFile(new URL('../../migrations/124_accessory_studies.sql', import.meta.url), 'utf8');
    const known = async (world: string) => (await pool.query(
      "SELECT node_key FROM tech_unlocks WHERE body_id=$1 AND node_key LIKE 'gear\\_%' ORDER BY 1", [world])).rows.map((row) => row.node_key);
    for (let pass = 0; pass < 2; pass++) {
      await pool.query(sql);
      expect(await known(c.world)).toEqual(['gear_cargo_netting', 'gear_cryo_larder', 'gear_electrolyzer_l2', 'gear_signal_mirror']);
      expect(await known(other.world)).toEqual([]);
    }
  });

  it('names every accessory that the tree held on its day', async () => {
    const sql = await readFile(new URL('../../migrations/124_accessory_studies.sql', import.meta.url), 'utf8');
    const listed = [...sql.slice(sql.indexOf('ARRAY[')).matchAll(/'([a-z0-9_]+)'/g)].map((m) => m[1]);
    // Added later: no world had made or stored one, each captain studies it.
    const later = ['beacon_transponder', 'probe_cradle'];
    expect([...listed, ...later].sort()).toEqual(ACCESSORY_NODES.map(technologySubject).sort());
  });
});

it('gives every accessory a host that can be studied on the same world', () => {
  for (const node of ACCESSORY_NODES as AccessoryNodeKey[])
    expect(TECH_NODES[node].prerequisites).toEqual([GEAR[technologySubject(node)]!.fabricator]);
});
