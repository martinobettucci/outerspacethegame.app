/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
import type pg from 'pg';
import { siteQuote, STARTER_PRE_UNLOCKED } from '@atg/shared';
import { config } from '../config.js';
import { registerPlayer } from '../services/players.js';
import { levelUpBuilding, planetDetail } from '../services/planets.js';
import { orderSiteRepair } from '../services/structureRepair.js';
import { recomputePlanetRates } from '../sim/rebase.js';
import { DEMO_ACCOUNTS } from './seed.js';
import { selectSolarWorlds } from './solarRoomWorlds.js';

/** Only the local, freshly migrated weather career. The normal account
 * supplies both the pyramid and provisions suited to its peoples. */
export async function seedSolarRoom(pool: pg.Pool) {
  const { rows: [db] } = await pool.query('SELECT current_database() AS name, EXISTS (SELECT FROM players) AS taken');
  if (config.TIME_SCALE !== 1 || !/^atg_dev_proof_[a-z0-9_]+$/.test(db.name) || db.taken)
    throw Error('A fresh local solar visit at the normal clock is required.');
  const at = Date.now(), instant = new Date(at);
  const visits = selectSolarWorlds(config.UNIVERSE_SEED, at);
  const account = DEMO_ACCOUNTS[0];
  const { playerId, spawn } = await registerPlayer(pool, {
    ...account, email: visits[0]!.email, universeSeed: config.UNIVERSE_SEED, luckPepper: config.LUCK_PEPPER,
  }, at);
  const home = spawn.starterPlanetId;
  const fields: { visit: typeof visits[number]; body: string; id: string; revision: number }[] = [];
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    await c.query('UPDATE players SET email=$2 WHERE id=$1', [playerId, account.email]);
    // Leave room for power. Copy the starter's actual foods, including
    // minority peoples, before preparing any works.
    await c.query('UPDATE planet_stock SET amount_t=least(amount_t,40), rate_t_per_day=0, as_of=$2 WHERE body_id=$1',
      [home, instant]);
    for (const visit of visits) {
      let body = home;
      if (visit.name) {
        const { rows: [world] } = await c.query(`
          INSERT INTO bodies(body_type, name, x, y, seed, size, climate, quality, tiles, owner_id,
              population, pop_children, pop_seniors, peoples, pop_as_of, colonized_at, created_at)
            SELECT 'planet', $2, spot.x, spot.y, $3, h.size, $4, h.quality, h.tiles, h.owner_id,
              h.population, h.pop_children, h.pop_seniors, h.peoples, $5, $5::timestamptz - interval '400 days', clock_timestamp()
            FROM bodies h CROSS JOIN LATERAL (
              SELECT h.x + r * cos(a) AS x, h.y + r * sin(a) AS y, r
                FROM generate_series(6,60,3) AS r, generate_series(0,6,0.7) AS a) spot
            WHERE h.id=$1 AND NOT EXISTS (
              SELECT FROM bodies other WHERE abs(other.x-spot.x)<3 AND abs(other.y-spot.y)<3)
            ORDER BY spot.r, spot.x, spot.y LIMIT 1 RETURNING id`,
          [home, visit.name, visit.seed, visit.climate, instant]);
        if (!world) throw Error('No free place for ' + visit.name);
        body = world.id;
        await c.query('INSERT INTO tech_unlocks(body_id, node_key) SELECT $1, unnest($2::text[])', [body, STARTER_PRE_UNLOCKED]);
        await c.query(`INSERT INTO planet_stock(body_id, resource, amount_t, as_of)
          SELECT $1, resource, amount_t, $3 FROM planet_stock WHERE body_id=$2`, [body, home, instant]);
      }
      const hit = visit.state === 'damaged' || visit.state === 'repair';
      const left = visit.state === 'abandoned';
      const { rows: [field] } = await c.query(`
        INSERT INTO buildings(body_id, key, level, tile_index, status, workforce, combat_hp, incident_at,
          abandoned_at, condition_revision)
        VALUES ($1,'solar_field',$2,0,'active',0,$3,$4,$5,$6) RETURNING id, condition_revision`,
        [body, visit.level, hit ? 1 : null, hit ? instant : null, left ? instant : null, hit || left ? 1 : 0]);
      fields.push({ visit, body, id: field.id, revision: field.condition_revision });
    }
    for (const f of fields) await recomputePlanetRates(c, f.body, at);
    await c.query('COMMIT');
  } catch (error) {
    await c.query('ROLLBACK');
    throw error;
  } finally {
    c.release();
  }

  for (const { visit, body, id, revision } of fields) {
    if (visit.state === 'upgrade')
      await levelUpBuilding(pool, playerId, body, id, { nowMs: at, timeScale: 1 });
    if (visit.state === 'repair')
      await orderSiteRepair(pool, playerId, body, id, { revision, ore: siteQuote(visit.level, 1, false).repairOre }, at);

    // Check the private projection that the panel actually gets, including
    // the two ordinary orders and the undiminished rate of the damaged field.
    const world = await planetDetail(pool, playerId, body, at);
    const [field] = world.buildings, [power] = world.power.sites;
    const stopped = ['upgrade', 'repair', 'abandoned'].includes(visit.state);
    if (!field || world.buildings.length !== 1 || field.key !== 'solar_field' || field.id !== id ||
        field.tileIndex !== 0 || field.workforce !== 0 || field.level !== visit.level ||
        !power || world.power.sites.length !== 1 || power.buildingId !== id || power.weather !== visit.weather ||
        power.stop !== (stopped ? 'stopped' : null) || (power.reading.now > 0) === stopped ||
        (visit.state === 'damaged' && field.condition.hp !== 1) ||
        (visit.state === 'upgrade' && (field.upgradeTo !== 2 || field.works?.state !== 'running')) ||
        (visit.state === 'repair' && !world.orders.some(o => o.kind === 'repair' && o.subject?.hostId === id && o.state === 'running')) ||
        (visit.state === 'abandoned' && !field.condition.abandoned))
      throw Error('Unexpected solar field on ' + (visit.name ?? 'the starter'));
  }
}
