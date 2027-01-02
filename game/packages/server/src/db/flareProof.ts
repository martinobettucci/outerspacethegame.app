/** @spec docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/DAT.md §14.112 */
/** @spec docs/BACKLOG.md#O6-36 | docs/BACKLOG.md#O2-24 | docs/DAT.md §§14.16/14.51 | docs/GAME_BOOK.md §§6/22/27 | docs/DESIGN_GUIDE.md §9.3 | docs/FLIGHT.md §16 */
/** @spec docs/BACKLOG.md#O2-24 | docs/GAME_BOOK.md §6/22/27 | docs/DESIGN_GUIDE.md §9.3 | docs/FLIGHT.md §16 | docs/DAT.md §14.16 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
/** @spec docs/BACKLOG.md#O2-20 | docs/FLIGHT.md §18 | docs/GAME_BOOK.md §21/§22 | docs/ANIMATION.md §5 | docs/DESIGN_SYSTEM_APP.md §14.35 | docs/DAT.md §14.17 | docs/MANUAL_PLAN.md §10.14 | docs/AUDIO_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O2-19 | docs/FLIGHT.md §17 | docs/GAME_BOOK.md §21/§22 | docs/ANIMATION.md §2 | docs/DESIGN_SYSTEM_APP.md §14.34 | docs/DAT.md §14.16 | docs/MANUAL_PLAN.md §10.13 */
import type pg from 'pg';
import { config } from '../config.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { fabricateGear, installGear, uninstallGear } from '../services/gear.js';
import { warehouseShip, retrieveShip, assignCrew } from '../services/ships.js';
import { Settlement, careers, beginLocalCareer, type IndustryHost } from './proofIndustry.js';

/** One local scenario begins with a sun exhausted by a previous
 * civilisation. Everything after registration uses ordinary orders.
 * No runs against an existing campaign, seed DB or normal player. */
export async function seedFlare(pool: pg.Pool, full = false, winch = false) {
  const {
    rows: [db],
  } = await pool.query('SELECT current_database() AS name');
  if (
    config.ATG_TEST_ENDPOINTS ||
    !(winch ? /^atg_dev_proof_nox_[0-9]+$/ : /^atg_dev_proof_flare_[0-9]+$/).test(db.name)
  )
    throw Error('Use an empty local flare career');
  const end = Date.now(),
    scale = config.TIME_SCALE;
  const host = await beginLocalCareer(pool, careers.commerce, end, 340);
  let solarName = '';
  if (!winch) {
    const sun = await pool.query(
      `UPDATE bodies SET star_fuel_stock=$2
   WHERE id=$1 AND body_type='star' AND star_fuel_stock=star_fuel_initial
    AND star_fuel_initial>1000 AND COALESCE(star_fuel_rate_u_per_day,0)=0
    AND NOT EXISTS (SELECT 1 FROM ships WHERE harvesting_star_id=$1)
    RETURNING name,star_class`,
      [host.spawn.starId, full ? 48 : 7.5],
    );
    if (sun.rowCount !== 1) throw Error('Scenario requires a new pocket');
    solarName = sun.rows[0].name;
  }
  const settlement = new Settlement(pool, host, 'commerce', end - Math.ceil(gameDaysToRealMs(8, scale)),
    undefined, undefined, undefined, []);
  await settlement.start();
  await settlement.finance();
  await settlement.present();
  await fitCollector(pool, host);
  await host.tick(end);
  console.info(
    JSON.stringify({
      phase: winch ? 'fitted winch' : 'late-life scenario',
      ending: winch ? 'untouched system' : full ? 'full tank' : 'depletion',
      star: solarName,
      world: (await host.detail()).name,
    }),
  );
}

export async function fitCollector(
  pool: pg.Pool, host: IndustryHost, key: 'harvest_rig' | 'jump_primer' = 'harvest_rig',
) {
  const owner = host.playerId,
    ship = host.spawn.cargoShipId;
  const clock = () => ({ nowMs: host.nowMs, timeScale: config.TIME_SCALE });
  const rig = await fabricateGear(pool, owner, host.bodyId, key, clock());
  await host.tick(rig.completesAt.getTime());
  const stored = await warehouseShip(pool, owner, ship, clock());
  if (stored.crewReleased !== 1) throw Error('Missing navigator');
  const strip = await uninstallGear(pool, owner, ship, 'metamorphic_hull', clock());
  await host.tick(strip.completesAt.getTime());
  const fit = await installGear(pool, owner, ship, key, clock());
  await host.tick(fit.completesAt.getTime());
  const retrieve = await retrieveShip(pool, owner, ship, clock());
  await host.tick(retrieve.readyAt.getTime());
  await assignCrew(pool, owner, ship, host.spawn.pilotNpcId, clock());
}
