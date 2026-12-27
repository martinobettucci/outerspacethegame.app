/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_GUIDE.md §§3.3, 6.0 | docs/MANUAL_PLAN.md §10.134 */
/** Two short seams in the ordinary local universe. Both mines work from
 * registration until their own dry event. Only the second is converted.
 * prepareCareer guards the database and begins a fresh local history. */
import type pg from 'pg';
import { EFFICIENCY_MU, GENERIC_MINE, STORAGE_BRAKE_START } from '@atg/shared';
import { config } from '../config.js';
import { registerPlayer } from '../services/players.js';
import {
  levelUpBuilding, placeBuilding, planetDetail, restructureMine, setBuildingSettings,
} from '../services/planets.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { beginLocalCareer, LOCAL_CAREER_PASSWORD } from './proofIndustry.js';
import { plannedEnd } from './finishWorks.js';

export const seamAccounts = [
  { email: 'seam-760@atg.local', displayName: 'Horizon', politics: 'civic' },
  { email: 'seam-2160@atg.local', displayName: 'Pioneer', politics: 'civic' },
] as const;

export async function seedSeam(pool: pg.Pool) {
  const end = Date.now(), timeScale = config.TIME_SCALE;
  const day = gameDaysToRealMs(1, timeScale);
  const clock = await beginLocalCareer(pool, seamAccounts[0], end, 58);
  const second = await registerPlayer(pool, {
    ...seamAccounts[1], password: LOCAL_CAREER_PASSWORD,
    universeSeed: config.UNIVERSE_SEED, luckPepper: config.LUCK_PEPPER,
  }, clock.registeredAtMs);
  const sites = [clock, second].map(({ playerId, spawn }) => {
    const bodyId = spawn.starterPlanetId;
    return {
      playerId, bodyId, mine: '',
      read: () => planetDetail(pool, playerId, bodyId, clock.nowMs),
    };
  });
  const opts = () => ({ nowMs: clock.nowMs, timeScale });
  const together = async (giveOrder: (site: typeof sites[number]) => Promise<{ completesAt: Date | null }>) => {
    let due = clock.nowMs;
    for (const site of sites) due = Math.max(due, plannedEnd(await giveOrder(site)));
    await clock.tick(due);
  };
  const crew = async () => {
    for (const site of sites) {
      const world = await site.read();
      const mine = world.buildings.find(b => b.id === site.mine)!;
      const elsewhere = world.buildings.reduce((n, b) => n + (b.id === site.mine ? 0 : b.workforce), 0);
      const workforce = Math.min(Math.round(EFFICIENCY_MU * mine.workforceOptimal), world.workforceAssignable - elsewhere - 1);
      if (workforce <= 0) throw new Error('No crew for the demonstration mine.');
      await setBuildingSettings(pool, site.playerId, site.bodyId, site.mine, { workforce }, clock.nowMs);
    }
  };

  const plot = 4;
  await together(async site => {
    const order = await placeBuilding(pool, site.playerId, site.bodyId, 'mine', plot, { ...opts(), recipe: 'extract:ore' });
    site.mine = order.buildingId;
    return order;
  });
  const upgrade = () => together(s => levelUpBuilding(pool, s.playerId, s.bodyId, s.mine, opts()));
  await upgrade();
  await crew();
  // Let the second level earn the ore for its depots and final level.
  // Leave the first plot free to use the old concession after delivery.
  await clock.tick(clock.nowMs + 4 * day);
  for (const site of sites) {
    for (let tile = 1; tile < 10; tile++) if (tile !== plot)
      await placeBuilding(pool, site.playerId, site.bodyId, 'depot', tile, opts());
  }
  await upgrade();
  await crew();
  await clock.tick(end - 3 * day);
  for (const site of sites) {
    const world = await site.read();
    const seam = world.deposits.find(d => d.resource === 'ore');
    const mine = world.buildings.find(b => b.id === site.mine);
    if (!seam || seam.remainingT || mine?.level !== GENERIC_MINE.level || mine.status !== 'active' ||
        mine.effBatchesPerDay || world.storageU >= STORAGE_BRAKE_START ||
        Object.entries(GENERIC_MINE.cost).some(([good, n]) => (world.stock[good]?.amount ?? 0) < n))
      throw new Error('The local world ' + world.name + ' must have a dry, funded level 3 mine.');
    console.info(JSON.stringify({ world: world.name, ore: seam.initialT, left: seam.remainingT, storage: world.storageU }));
  }
  const fitted = sites[1]!;
  const delivery = await restructureMine(pool, fitted.playerId, fitted.bodyId, fitted.mine, opts());
  if (plannedEnd(delivery) > end) throw new Error('The second mine cannot finish in time.');
  await clock.tick(end);
  const mine = (await fitted.read()).buildings.find(b => b.id === fitted.mine);
  if (mine?.recipe !== GENERIC_MINE.recipe || mine.effBatchesPerDay !== GENERIC_MINE.totalPerDay)
    throw new Error('The second mine did not start its full production.');
}
