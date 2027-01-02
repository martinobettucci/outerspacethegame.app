/** @verifies docs/BACKLOG.md#O6-73 | docs/FLIGHT.md §14 | docs/DAT.md §14.100 */
/** Many hulls lost at once cost each the same: the cell of the debris and the world
 * below them are settled after the last loss, not after each one. */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { config } from '../../src/config.js';
import { destroyShip } from '../../src/services/combatDamage.js';
import { combatTransaction } from '../../src/services/combatRules.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { groupedLosses } from '../../src/sim/lossSettlement.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });

/** Idle hulls outside the blast, in the debris cell of the hulls it breaks. */
const SURVIVORS = 3;

/** A spent star, `lost` hulls in its blast and the survivors of the same cell. Where
 * the hulls stand decides which helper of the nova destroys them. */
async function blast(lost: number, where: 'space' | 'port' | 'orbit') {
  const s = new CombatSite(pool);
  const owner = await s.player('Aurora');
  // A world of the blast stands 0.1 pc into the cell, with the hulls.
  const world = where === 'space' ? undefined : await s.planet(owner, { dx: 0.1 });
  for (let i = 0; i < lost; i++) {
    await s.ship(owner, 'Barque', { category: 'cargo', dx: 0.1,
      ...(where === 'port' && { dock: world }), ...(where === 'orbit' && { hover: world }) });
  }
  const survivors: string[] = [];
  for (let i = 0; i < SURVIVORS; i++) survivors.push(await s.ship(owner, 'Witness', { dx: 0.4 }));
  const star = (await s.row(
    `INSERT INTO bodies(body_type,name,x,y,seed,star_class,star_fuel_stock,star_fuel_initial,star_fuel_as_of,r_nova)
     VALUES('star','Spent',$1,$2,$3,'m',0,100,$4,2) RETURNING id`,
    [s.x - 1.7, s.y, randomUUID(), new Date(s.now)]))!;
  return { s, star: String(star.id), survivors };
}

/** The statements which the nova sends, and among them the writes of a stopped hull. */
async function nova(lost: number, where: 'space' | 'port' | 'orbit') {
  const { s, star, survivors } = await blast(lost, where);
  let queries = 0;
  const rebased: string[] = [];
  await combatTransaction(pool, async (c) => {
    const send = c.query.bind(c) as (...args: unknown[]) => unknown;
    c.query = ((...args: unknown[]) => {
      queries++;
      if (String(args[0]).includes('UPDATE ships SET hull_hp = $2, hull_wear_hp_per_day = $3')) {
        rebased.push(String((args[1] as unknown[])[0]));
      }
      return send(...args);
    }) as typeof c.query;
    try {
      await baseHandlers(config.TIME_SCALE).star_supernova!(c,
        { id: '0', kind: 'star_supernova', dueAt: new Date(s.now), payload: { bodyId: star } });
    } finally {
      delete (c as { query?: unknown }).query;
    }
  });
  expect(await s.count('SELECT 1 FROM ships WHERE x BETWEEN $1 AND $1 + 1 AND y=$2', [s.x, s.y])).toBe(SURVIVORS);
  return { queries, rebased, survivors };
}

describe('a nova that takes many hulls of one cell', () => {
  it.each([['in open space', 'space'], ['in the port of a world it burns', 'port'],
    ['over a world it burns', 'orbit']] as const)('costs in proportion to the hulls %s', async (_, where) => {
    const small = await nova(10, where);
    const large = await nova(40, where);
    console.log(`${where}: 10 hulls ${small.queries} queries, ${small.rebased.length} hull writes; `
      + `40 hulls ${large.queries} queries, ${large.rebased.length} hull writes`);
    // With the square, each of the thirty added hulls costs more than the first ten.
    expect((large.queries - small.queries) / 30).toBeLessThanOrEqual(small.queries / 10);
    // A supernova leaves no debris, so the hulls that it spares are not settled at all.
    for (const run of [small, large]) {
      expect(run.rebased.filter((id) => run.survivors.includes(id))).toEqual([]);
    }
  }, 60_000);
});

/** Four hulls over a world with a workshop, lost two at one instant and two later, among
 * a full hull and a damaged one in the port and a worn one in open space. */
async function settled(grouped: boolean, at: number) {
  const s = new CombatSite(pool);
  const owner = await s.player('Aurora');
  const world = await s.planet(owner, { dx: 0.1 });
  await s.building(world, 'workshop');
  await s.stock(world, 'steel_l', 500);
  const before = new Date(at - 3_600_000);
  await pool.query('UPDATE bodies SET pop_as_of=$2 WHERE id=$1', [world, before]);
  await pool.query('UPDATE planet_stock SET as_of=$2 WHERE body_id=$1', [world, before]);
  const lost: string[] = [];
  for (let i = 0; i < 4; i++) {
    lost.push(await s.ship(owner, 'Barque', { category: 'cargo', dx: 0.1, hover: world, cargo: { steel_l: 40 + i } }));
  }
  const survivors = [
    await s.ship(owner, 'Berthed', { dx: 0.1, dock: world }),
    await s.ship(owner, 'Mending', { dx: 0.1, dock: world, hp: 100 }),
    await s.ship(owner, 'Worn', { dx: 0.4, hp: 200 }),
  ];
  await pool.query('UPDATE ships SET hull_as_of=$2 WHERE id=ANY($1::uuid[])', [survivors, before]);
  await pool.query('UPDATE ships SET hull_wear_hp_per_day=-5 WHERE id=$1', [survivors[2]]);
  await combatTransaction(pool, async (c) => {
    const losses = async () => {
      for (const [i, id] of lost.entries()) {
        const { rows: [ship] } = await c.query('SELECT * FROM ships WHERE id=$1', [id]);
        await destroyShip(c, ship, { x: ship.x, y: ship.y }, i < 2 ? at - 600_000 : at);
      }
    };
    await (grouped ? groupedLosses(c, losses) : losses());
  });
  const name = (id: string) => survivors.indexOf(id);
  const hulls = (await pool.query(
    `SELECT id,hull_hp,hull_wear_hp_per_day,hull_kinetic_hp_per_day,hull_repair_hp_per_day,hull_as_of
       FROM ships WHERE id=ANY($1::uuid[])`, [survivors])).rows.map(({ id, ...hull }) => ({ ship: name(id), ...hull }))
    .sort((a, b) => a.ship - b.ship);
  const edges = (await pool.query(
    `SELECT DISTINCT kind,due_at,payload->>'shipId' AS ship FROM events WHERE processed_at IS NULL
       AND payload->>'shipId'=ANY($1::text[])`, [survivors])).rows
    // A port wakes once for all its full hulls, under the name of any of them.
    .map((e) => `${e.kind === 'hull_repaired' ? 'port' : name(e.ship)} ${e.kind} ${e.due_at.toISOString()}`)
    .sort();
  const debris = (await pool.query('SELECT amount_t,as_of FROM junk_fields WHERE x BETWEEN $1 AND $1+1 AND y BETWEEN $2 AND $2+1',
    [s.x, s.y])).rows;
  const stock = (await pool.query('SELECT resource,amount_t,rate_t_per_day FROM planet_stock WHERE body_id=$1 ORDER BY resource',
    [world])).rows;
  return { hulls, edges, debris, stock };
}

it('leaves the debris, the wear, the dates of loss and the accounts of losses settled one by one', async () => {
  const at = Date.now();
  const alone = await settled(false, at);
  expect(alone.debris).toHaveLength(1);
  expect(alone.hulls[2]!.hull_kinetic_hp_per_day).toBeGreaterThan(0);
  expect(await settled(true, at)).toEqual(alone);
}, 60_000);

it('settles the cell once after a volley which breaks both duellists', async () => {
  const s = new CombatSite(pool);
  const [us, them, other] = [await s.player('Aurora'), await s.player('Raiders'), await s.player('Bystanders')];
  const target = await s.ship(them, 'Ward', { size: 'l', hp: 1, dx: 0.1 });
  const raider = await s.ship(us, 'Raider', { size: 'l', hp: 1, dx: 0.1 });
  const witness = await s.ship(other, 'Witness', { category: 'cargo', dx: 0.4 });
  await s.order(us, { action: 'attack', shipIds: [raider], targetId: target });
  const battle = (await s.row('SELECT engagement_id FROM combat_participants WHERE ship_id=$1', [raider]))!;
  const event = await s.edge('combat_round', { id: battle.engagement_id }, false);
  let writes = 0;
  await combatTransaction(pool, async (c) => {
    const send = c.query.bind(c) as (...args: unknown[]) => unknown;
    c.query = ((...args: unknown[]) => {
      if (String(args[0]).includes('UPDATE ships SET hull_hp = $2, hull_wear_hp_per_day = $3')
        && (args[1] as unknown[])[0] === witness) writes++;
      return send(...args);
    }) as typeof c.query;
    try {
      await baseHandlers(config.TIME_SCALE).combat_round!(c, event);
    } finally {
      delete (c as { query?: unknown }).query;
    }
  });
  expect(await s.count('SELECT 1 FROM ships WHERE id=ANY($1::uuid[])', [[target, raider]])).toBe(0);
  expect(writes).toBe(1);
}, 60_000);
