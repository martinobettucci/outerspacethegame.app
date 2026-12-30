/** @spec docs/BACKLOG.md#O6-95 | docs/DAT.md §14.196 */
/** @spec docs/BACKLOG.md#O5-28 | docs/DAT.md §14.143 */
import { plannedEnd } from './finishWorks.js';
/** @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
import type pg from 'pg';
import { config } from '../config.js';
import { bourseDesk } from '../bourse/readings.js';
import { configureAccess } from '../services/diplomacyAccess.js';
import { registerPlayer } from '../services/players.js';
import { placeBuilding } from '../services/planets.js';
import { moveShip } from '../services/ships.js';
import { visibleBodies } from '../services/world.js';
import { beginLocalCareer, careers, LOCAL_CAREER_PASSWORD } from './proofIndustry.js';

/** Three ordinary accounts in the default local development universe. Both
 * outsiders pay for sight and make a real visit. No market action before
 * the first player opens the receiver. Each account keeps its own stock. */
export async function seedClearing(pool: pg.Pool) {
  const host = await beginLocalCareer(pool, careers.commerce, Date.now(), 15);
  const opts = () => ({ nowMs: host.nowMs, timeScale: config.TIME_SCALE });
  const visit = async (user: string, name: string) =>
    registerPlayer(
      pool,
      {
        email: user + '@atg.local',
        displayName: name,
        password: LOCAL_CAREER_PASSWORD,
        politics: 'civic',
        universeSeed: config.UNIVERSE_SEED,
        luckPepper: config.LUCK_PEPPER,
      },
      host.nowMs,
    );
  const pilots = [await visit('freight-87', 'Outbound'), await visit('trader-12', 'Mailboat')];
  let due = host.nowMs;
  for (const site of [host, ...pilots]) {
    const build = await placeBuilding(
      pool,
      site.playerId,
      site.spawn.starterPlanetId,
      'telescope',
      0,
      opts(),
    );
    due = Math.max(due, plannedEnd(build));
  }
  await host.tick(due);
  const sky = await visibleBodies(pool, host.playerId);
  for (const pilot of pilots) {
    const sight = await visibleBodies(pool, pilot.playerId);
    if (!sky.some((b) => b.ownerId === pilot.playerId) || !sight.some((b) => b.id === host.bodyId))
      throw Error('Missing contact on the actual sky.');
    await configureAccess(pool, host.playerId, host.bodyId, {
      kind: 'permit',
      guestId: pilot.playerId,
      settings: { ally: true, combat: false, banned: false },
    });
    const outbound = await moveShip(
      pool,
      pilot.playerId,
      pilot.spawn.personalShipId,
      { bodyId: host.bodyId },
      opts(),
    );
    due = Math.max(due, +outbound.arrivesAt);
    console.info('Inward passage', outbound.distancePc, outbound.fuelBurned);
  }
  await host.tick(due);
  // The visitors have landed: the story only waits from here (O6.95).
  host.arrived?.();
  await host.tick(Date.now());
  for (const pilot of [host, ...pilots]) {
    const desk = await bourseDesk(pool, pilot.playerId);
    const seen =
      pilot === host ||
      !!(
        await pool.query('SELECT 1 FROM bourse_visits WHERE player_id=$1 AND body_id=$2', [
          pilot.playerId,
          host.bodyId,
        ])
      ).rowCount;
    if (
      !seen ||
      desk.places.some((p) => p.open) ||
      desk.options.length ||
      desk.orders.length ||
      desk.positions.length
    )
      throw Error('Missing visit or non-empty exchange.');
    console.info(
      JSON.stringify({
        ports: desk.places.map((p) => p.name),
        ores: desk.depots.map((d) => [d.free.ore, d.free.silicon]),
      }),
    );
  }
}
