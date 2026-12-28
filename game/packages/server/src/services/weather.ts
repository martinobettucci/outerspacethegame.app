/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O2-53 | docs/DAT.md §14.160 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM.md §9 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/MANUAL_PLAN.md §10.141 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/DAT.md §14.146 */
import { gameNow } from '../sim/devClock.js';
import { loadProductionSnapshot } from '../sim/rebase.js';
import { privatePower, skySource } from '../sim/skyGeneration.js';
import type pg from 'pg';
import {
  GENERATOR_KEYS,
  BASE_SKY_PC, PROBE_SCAN_PC, SHIP_SCAN_PC, TELESCOPE_SCOPE_PC_PER_LEVEL,
  observedSky, weatherBulletin, worldSky, type Climate, type SkyObservation, type WeatherBulletin,
} from '@atg/shared';
import type { Config } from '../config.js';
import { mayReadBulletin, visibleBodyIds } from './world.js';

export { skySeed } from '../sim/skyGeneration.js';

type SkyClock = Pick<Config, 'UNIVERSE_SEED' | 'TIME_SCALE'>;
type Body = { id: string; owner_id: string | null; seed: string; climate: Climate; artificial: boolean };
const fields = `b.id, b.owner_id, b.seed, b.climate, b.config @> '{"artificial":true}' AS artificial`;
const hasSky = `b.body_type='planet' AND b.climate IS NOT NULL AND b.config->>'annihilated' IS NULL`;

export { mayReadBulletin };

export async function bulletinFor(
  db: pg.Pool, playerId: string, bodyId: string, clock: SkyClock,
): Promise<WeatherBulletin | null> {
  const { rows: [body] } = await db.query<Body & { equipped: boolean; weather_level: number }>(
    `${visibleBodyIds()}
     SELECT ${fields}, v.weather_level,
            b.owner_id=$1 AND EXISTS (SELECT FROM buildings g WHERE g.body_id=b.id AND g.key=ANY($8::text[])) AS equipped
       FROM visible v JOIN bodies b ON b.id=v.id WHERE b.id=$7 AND ${hasSky}`,
    [playerId, BASE_SKY_PC, TELESCOPE_SCOPE_PC_PER_LEVEL, PROBE_SCAN_PC, SHIP_SCAN_PC, false, bodyId, GENERATOR_KEYS],
  );
  if (!body || !mayReadBulletin(playerId, body)) return null;
  const now = gameNow();
  const result = weatherBulletin(skySource(body, clock), now, clock.TIME_SCALE);
  if (body.owner_id !== playerId || !body.equipped) return result;
  const client = await db.connect();
  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const snap = await loadProductionSnapshot(client, body.id, now);
    await client.query('COMMIT');
    // Ownership or climate could change between the two reads. Never
    // attach a new owner's buildings to the previous owner's weather.
    if (!snap || snap.ownerId !== playerId || snap.climate !== body.climate || snap.artificial !== body.artificial) return null;
    result.power = privatePower(body, snap, now, clock);
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/** A chart observer, a crew fighting on site or a garrison watching the ground
 * in activeBattles can see the present picture. A stored report grants no sight. */
export async function presentSkies(
  db: pg.Pool, playerId: string, clock: SkyClock, bodyId?: string,
): Promise<SkyObservation> {
  const { rows } = await db.query<Body>(
    `${visibleBodyIds()}, sites AS (
       SELECT id FROM visible
       UNION SELECT e.body_id FROM combat_engagements e
         JOIN ground_units g ON g.body_id=e.body_id AND g.owner_id=$1
         WHERE e.mode <> 'duel' AND (e.mode='raid' OR e.initiator_id=$1)
           AND g.powered AND g.status IN ('installed','returning')
       UNION SELECT e.body_id FROM combat_engagements e
         JOIN combat_participants p ON p.engagement_id=e.id
         JOIN ships s ON s.id=p.ship_id AND s.owner_id=$1
         WHERE e.mode <> 'duel' AND COALESCE(s.docked_body_id,s.hover_body_id)=e.body_id
     )
     SELECT ${fields} FROM sites JOIN bodies b ON b.id=sites.id
       WHERE ${hasSky} AND ($7::uuid IS NULL OR b.id=$7)`,
    [playerId, BASE_SKY_PC, TELESCOPE_SCOPE_PC_PER_LEVEL, PROBE_SCAN_PC, SHIP_SCAN_PC, false, bodyId ?? null],
  );
  const atMs = gameNow(), skies: SkyObservation['skies'] = {};
  for (const body of rows) skies[body.id] = observedSky(worldSky(skySource(body, clock), atMs, clock.TIME_SCALE));
  return { atMs, skies };
}
