/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
import { ARTIFICIAL_LAND, BUILDINGS, planStockKey, type BuildingKey, type PlanetSize, type ResourceBundle, type SchemaLevel } from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { pocketLuckStream, rollPlanet, rollPocketLuck, rollStarterPlanet } from '../gen/rolls.js';
import { creditBundle, levelUpBuilding, placeBuilding, planetDetail, unlockNode, useBuildingPlan } from '../services/planets.js';
import { storeItem } from '../services/itemStorage.js';
import { drawnTechDna } from '../services/worldDna.js';
import { gameNow } from '../sim/devClock.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { recomputePlanetRates } from '../sim/rebase.js';
import { beginLocalCareer, type IndustryHost } from './proofIndustry.js';

/** The design that the three worlds lack. It asks for the telescope, which
 * every DNA holds, and it takes no recipe. */
export const FOREIGN_DESIGN = 'obs_station' satisfies BuildingKey;
const LOGIN = 'shore-builder@atg.local';
const HISTORY_DAYS = 16;
const day = () => gameDaysToRealMs(1, config.TIME_SCALE);

/** Three shores drawn by the game itself: the starter where the player builds,
 * a neighbour with room for two plots, and a third one that runs short. The
 * search reads the draw of each candidate, and changes none of them. */
export function findShores(universe: string, luckPepper: string) {
  const lacks = (seed: string) => !drawnTechDna({ seed }).available.has(FOREIGN_DESIGN);
  const shore = (seed: string, sizes: PlanetSize[]) => {
    const world = rollPlanet(seed);
    return world.climate === 'temperate' && world.tiles >= 6 && sizes.includes(world.size);
  };
  for (let n = 0; n < 200_000; n++) {
    const email = `quay-${n}@atg.local`, home = `${universe}:starter:${email}`, wild = `${universe}:wild:${email}:`;
    if (!lacks(home) || !lacks(wild + 0) || !shore(wild + 0, ['m', 'l']) || !shore(wild + 1, ['s', 'm', 'l'])) continue;
    if (!drawnTechDna({ seed: wild + 1 }).available.has('residential') || rollStarterPlanet(home).tiles < 6) continue;
    const luck = rollPocketLuck(pocketLuckStream(luckPepper, email));
    if (luck.starters === 1 && luck.wilds >= 2) return email;
  }
  throw new Error('No three shores for the artificial land.');
}

/** Goods brought by an earlier trade. What is built with them afterwards goes
 * through the commands of the player, with their prices and their times. */
async function bring(pool: pg.Pool, body: string, goods: ResourceBundle, at: number, schemas: SchemaLevel[] = []) {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    await c.query('SELECT id FROM bodies WHERE id=$1 FOR UPDATE', [body]);
    await recomputePlanetRates(c, body, at);
    await creditBundle(c, body, goods, at);
    for (const level of schemas) await storeItem(c, body, planStockKey(FOREIGN_DESIGN, level), null);
    await recomputePlanetRates(c, body, at);
    await c.query('COMMIT');
  } catch (error) {
    await c.query('ROLLBACK');
    throw error;
  } finally {
    c.release();
  }
}

/** The people of the starter have settled a second shore of the pocket. */
async function settle(pool: pg.Pool, body: string, home: string, name: string, at: number) {
  const { rowCount } = await pool.query(
    `UPDATE bodies b SET owner_id=h.owner_id,name=$3,population=h.population,pop_children=h.pop_children,
       pop_seniors=h.pop_seniors,peoples=h.peoples,pop_as_of=$4,colonized_at=$4
      FROM bodies h WHERE b.id=$1 AND h.id=$2 AND b.owner_id IS NULL`, [body, home, name, new Date(at)]);
  if (!rowCount) throw new Error('This shore is already taken.');
  await bring(pool, body, { water: 260, oxygen: 60, food_1: 90, food_2: 90, food_3: 90 }, at);
}

const materials = (...bundles: object[]): ResourceBundle => {
  const sum: Record<string, number> = {};
  for (const bundle of bundles) for (const [good, tons] of Object.entries(bundle)) sum[good] = (sum[good] ?? 0) + (tons as number);
  return sum;
};

export async function seedLand(pool: pg.Pool) {
  const end = gameNow(), timeScale = config.TIME_SCALE;
  const host = await beginLocalCareer(pool, {
    email: findShores(config.UNIVERSE_SEED, config.LUCK_PEPPER), displayName: 'Shorewright', politics: 'industrialist',
  }, end, HISTORY_DAYS);
  await pool.query('UPDATE players SET email=$2 WHERE id=$1', [host.playerId, LOGIN]);
  const { playerId, bodyId: home } = host;
  const [carrier, dark] = host.spawn.wildPlanetIds as [string, string];
  const opts = () => ({ nowMs: host.nowMs, timeScale });
  const land = BUILDINGS[ARTIFICIAL_LAND], station = BUILDINGS[FOREIGN_DESIGN];
  await settle(pool, carrier, home, 'Long Quay', host.nowMs);
  await settle(pool, dark, home, 'Low Tide', host.nowMs);

  const structure = async (body: string, cells: number) => {
    await bring(pool, body, materials(land.unlockCost, land.placementCost, { fuel_cells: cells }), host.nowMs);
    await unlockNode(pool, playerId, body, ARTIFICIAL_LAND, host.nowMs);
    return (await placeBuilding(pool, playerId, body, ARTIFICIAL_LAND, null, opts())).buildingId;
  };
  const read = (body: string) => planetDetail(pool, playerId, body, host.nowMs);
  const until = (days: number) => host.tick(Math.round(host.registeredAtMs + days * day()));
  // Low Tide keeps about nine days of cells after its works.
  const first = await structure(carrier, 420);
  await structure(dark, 36);
  await until(4.1);
  const quay = await read(carrier);
  if (quay.land?.plots !== 1) throw new Error('The first plot is not open.');

  await bring(pool, carrier, materials(BUILDINGS.telescope.unlockCost, BUILDINGS.telescope.placementCost,
    station.placementCost, land.levelUpCost[0]!), host.nowMs, [2]);
  await learn(pool, host, carrier, 'telescope');
  await useBuildingPlan(pool, playerId, carrier, FOREIGN_DESIGN, host.nowMs);
  await placeBuilding(pool, playerId, carrier, FOREIGN_DESIGN, quay.tiles, opts());
  const low = await read(dark);
  await bring(pool, dark, materials(BUILDINGS.depot.unlockCost, BUILDINGS.depot.placementCost,
    BUILDINGS.residential.unlockCost, BUILDINGS.residential.placementCost), host.nowMs);
  await learn(pool, host, dark, 'depot');
  await learn(pool, host, dark, 'residential');
  await placeBuilding(pool, playerId, dark, 'residential', low.tiles, opts());
  await until(5);
  await levelUpBuilding(pool, playerId, carrier, first, opts());
  await until(12);

  // The player builds everything here: the goods, and two schemas to read.
  await until(HISTORY_DAYS - 0.5);
  await learn(pool, host, home, 'telescope');
  await bring(pool, home, materials(land.unlockCost, land.placementCost, station.placementCost, { fuel_cells: 14 }), host.nowMs, [1, 2]);
  await host.tick(end);

  const [open, long, short] = [await read(home), await read(carrier), await read(dark)];
  const status = (w: typeof open, key: string) => w.buildings.find((b) => b.key === key)?.status;
  if (open.land?.buildingId || !open.tech.schemas[FOREIGN_DESIGN] || open.tech.available.includes(FOREIGN_DESIGN))
    throw new Error('Expected a bare shore and a foreign schema on the first world.');
  if (long.land?.plots !== 2 || !long.land.powered || status(long, FOREIGN_DESIGN) !== 'active' || !long.tech.foreign[FOREIGN_DESIGN])
    throw new Error('Expected a foreign building at work on artificial land.');
  if (short.land?.powered !== false || status(short, 'residential') !== 'unpowered')
    throw new Error('Expected a plot without power.');
}

/** Study once, with the price of the world, brought when it is missing. */
async function learn(pool: pg.Pool, host: IndustryHost, body: string, node: BuildingKey) {
  if ((await planetDetail(pool, host.playerId, body, host.nowMs)).tech.unlocked.includes(node)) return;
  await bring(pool, body, materials(BUILDINGS[node].unlockCost), host.nowMs);
  await unlockNode(pool, host.playerId, body, node, host.nowMs);
}
