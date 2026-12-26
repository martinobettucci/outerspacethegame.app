/** @verifies docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.1/12.8 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { unitStats, unitVoice, type CombatBoard, type Gender, type GroundWorld, type People } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import type { ShipView } from '../../src/services/ships.js';
import { rebaseShipSurvival } from '../../src/sim/shipDrain.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;
let app: Awaited<ReturnType<typeof buildServer>>;
beforeAll(async () => {
  pool = await createTestPool();
  app = await buildServer({ pool, config: { ...config, UNIVERSE_SEED: randomUUID() } });
});
afterAll(async () => { await app.close(); await pool.end(); });

async function captain(displayName: string) {
  const made = await app.inject({ method: 'POST', url: '/auth/register', payload: {
    displayName, email: randomUUID() + '@test.local', password: 'testing-new-account-321', politics: 'diplomatic',
  } });
  const raw = made.headers['set-cookie'], cookie = (Array.isArray(raw) ? raw[0] : raw)!.split(';')[0]!;
  const read = async <T>(url: string) => {
    const reply = await app.inject({ method: 'GET', url, headers: { cookie } });
    expect(reply.statusCode).toBe(200);
    return reply.json() as T;
  };
  const fleet = async () => (await read<{ ships: ShipView[] }>('/fleet')).ships;
  return {
    id: made.json().playerId as string,
    fleet,
    hull: async (id: string) => (await fleet()).find((ship) => ship.id === id)!,
    board: () => read<CombatBoard>('/combat'),
    garrison: (world: string) => read<GroundWorld>(`/combat/world/${world}`),
  };
}

let listed = 0;
/** One character aboard, listed in the manifest after those added before. */
async function aboard(s: CombatSite, owner: string, ship: string, people: People, gender: Gender, role: string) {
  await pool.query(
    `INSERT INTO npcs(owner_id,people,role,rarity,bound_host_type,bound_host_id,gender,face,created_at)
     VALUES($1,$2,$3,'common','ship',$4,$5,1,$6)`,
    [owner, people, role, ship, gender, new Date(s.now + listed++)]);
}
const boardShip = (board: CombatBoard, id: string) => board.ships.find((ship) => ship.id === id)!;

describe('the voice of a ship', () => {
  it('is the pilot, else the first of the manifest, else nobody, on the fleet and the board', async () => {
    const s = new CombatSite(pool), me = await captain('Holder');
    const piloted = await s.ship(me.id, 'Piloted', { size: 'm', crew: 0 });
    await aboard(s, me.id, piloted, 'human', 'she', 'engineer');
    await aboard(s, me.id, piloted, 'vess', 'he', 'pilot');
    const unpiloted = await s.ship(me.id, 'Unpiloted', { size: 'm', crew: 0 });
    await aboard(s, me.id, unpiloted, 'vess', 'androgynous', 'merchant');
    await aboard(s, me.id, unpiloted, 'human', 'he', 'soldier');
    const empty = await s.ship(me.id, 'Empty', { size: 'm', crew: 0 });
    const board = await me.board();
    for (const [id, voice] of [
      [piloted, { people: 'vess', gender: 'he' }],
      [unpiloted, { people: 'vess', gender: 'androgynous' }],
      [empty, null],
    ] as const) {
      expect((await me.hull(id)).voice).toEqual(voice);
      expect(boardShip(board, id).voice).toEqual(voice);
    }
  });

  it('passes over a Forged on standby, and everybody in stasis', async () => {
    const s = new CombatSite(pool), me = await captain('Sleeper');
    const ship = await s.ship(me.id, 'Standby', { category: 'cargo', size: 'm' });
    await aboard(s, me.id, ship, 'forged', 'he', 'pilot');
    await aboard(s, me.id, ship, 'human', 'she', 'engineer');
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('UPDATE ships SET survival=$2 WHERE id=$1',
        [ship, { food: 60, cultured: 0, water: 60, oxygen: 60, cells: 0, silicon: 0 }]);
      const { rows: [row] } = await client.query('SELECT * FROM ships WHERE id=$1 FOR UPDATE', [ship]);
      await rebaseShipSurvival(client, row, s.now);
      await client.query('COMMIT');
    } finally {
      client.release();
    }
    expect((await me.hull(ship)).survival.standby).toBe(true);
    expect((await me.hull(ship)).voice).toEqual({ people: 'human', gender: 'she' });
    expect(boardShip(await me.board(), ship).voice).toEqual({ people: 'human', gender: 'she' });
    await pool.query('UPDATE ships SET conversions=$2 WHERE id=$1',
      [ship, { cryo_stasis_pod: { processEndsAtMs: s.now + 3_600_000 } }]);
    expect((await me.hull(ship)).voice).toBeNull();
    expect(boardShip(await me.board(), ship).voice).toBeNull();
  });

  it('never tells another player who is aboard', async () => {
    const s = new CombatSite(pool), me = await captain('Watched'), other = await captain('Watcher');
    const ship = await s.ship(me.id, 'Courier', { category: 'cargo', size: 's' });
    await aboard(s, me.id, ship, 'vess', 'she', 'pilot');
    const lookout = await s.planet(other.id, { dx: 2 });
    await s.building(lookout, 'telescope', 3);
    const board = await other.board();
    const contact = board.contacts.find((c) => c.id === ship)!;
    expect(contact.tier).toBe(3);
    expect(contact).not.toHaveProperty('voice');
    expect(contact.manifest).not.toHaveProperty('voice');
    expect(board.ships.map((v) => v.id)).not.toContain(ship);
    expect((await other.fleet()).map((v) => v.id)).not.toContain(ship);
  });
});

describe('the voice of a ground unit', () => {
  const residents = (world: string, peoples: object, population = 5000, children = 350, seniors = 120) =>
    pool.query('UPDATE bodies SET population=$2,pop_children=$3,pop_seniors=$4,peoples=$5 WHERE id=$1',
      [world, population, children, seniors, peoples]);
  const vessOnly = { vess: { children: 350, actives: 4530, seniors: 120 } };

  it('comes from the residents of its world, stays, and follows them', async () => {
    const s = new CombatSite(pool), me = await captain('Garrison');
    const world = await s.planet(me.id);
    const unit = await s.unit(me.id, world, 'turret_light');
    const voice = async () => (await me.garrison(world)).units.find((u) => u.id === unit)!.voice;
    await residents(world, vessOnly);
    const first = await voice();
    expect(first).toEqual(unitVoice(unit, { human: 0, forged: 0, vess: 5000 }));
    expect(first?.people).toBe('vess');
    expect(await voice()).toEqual(first);
    await residents(world, {});
    expect(await voice()).toEqual({ people: 'human', gender: first!.gender });
    await residents(world, {}, 0, 0, 0);
    expect(await voice()).toBeNull();
  });

  it('is silent as freight, and speaks from the mobile world that keeps it', async () => {
    const s = new CombatSite(pool), me = await captain('Carrier');
    const freighter = await s.ship(me.id, 'Freighter', { category: 'cargo', size: 'm' });
    const ark = await s.ship(me.id, 'Ark', { size: 'l', crew: 0 });
    await pool.query('UPDATE ships SET crusader_infra=$2,crusader_pop=$3 WHERE id=$1', [ark,
      { residential: 3, factoriesL3: true },
      { children: 0, actives: 100, seniors: 0, peoples: { vess: { actives: 100 } } }]);
    const make = async (ship: string, status: string) => (await s.row(
      `INSERT INTO ground_units(ship_id,owner_id,unit_key,level,hp,status)
       VALUES($1,$2,'turret_light',1,$3,$4) RETURNING id`,
      [ship, me.id, unitStats('turret_light', 1).hp, status]))!.id as string;
    const carried = await make(freighter, 'cargo');
    const kept = await make(ark, 'stored');
    const board = await me.board();
    expect(boardShip(board, freighter).freight.find((u) => u.id === carried)!.voice).toBeNull();
    expect(boardShip(board, ark).freight.find((u) => u.id === kept)!.voice)
      .toEqual(unitVoice(kept, { human: 0, forged: 0, vess: 100 }));
  });

  it('is served to nobody but its owner, and only from a world they own', async () => {
    const s = new CombatSite(pool), host = await captain('Hostess'), ally = await captain('Ally');
    const world = await s.planet(host.id);
    await residents(world, vessOnly);
    await pool.query('INSERT INTO planet_permits(body_id,guest_id,ally) VALUES($1,$2,true)', [world, ally.id]);
    const mine = await s.unit(host.id, world, 'turret_light');
    const theirs = await s.unit(ally.id, world, 'turret_light');
    const seenByHost = (await host.garrison(world)).units;
    expect(seenByHost.find((u) => u.id === mine)!.voice?.people).toBe('vess');
    expect(seenByHost.find((u) => u.id === theirs)).not.toHaveProperty('voice');
    const seenByAlly = (await ally.garrison(world)).units;
    expect(seenByAlly.find((u) => u.id === theirs)!.voice).toBeNull();
    expect(seenByAlly.map((u) => u.id)).not.toContain(mine);
  });
});
