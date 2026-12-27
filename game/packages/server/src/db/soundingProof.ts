/** @spec docs/BACKLOG.md#O1-68 | docs/GAME_BOOK.md §12 | docs/DAT.md §14.102 | docs/SCHEMA.md §122 */
/** @spec docs/BACKLOG.md#O2-42 | docs/GEAR_CATALOG.md §3 | docs/DAT.md §14.85 */
import type pg from 'pg';
import { MIN_CREW, drawLook } from '@atg/shared';
import { config } from '../config.js';
import { registerPlayer } from '../services/players.js';

/**
 * A captain for the dated scan proof: a crewed war hull carrying the sounding
 * pulse, already hovering over a wild world, and one older scan of a second
 * world that kept no picture. Only the war hulls M and L can mount the pulse;
 * laying and fitting one is not what this demonstration is about.
 */
export async function seedSounding(pool: pg.Pool) {
  const { playerId, spawn } = await registerPlayer(pool, {
    email: 'sounding-242@atg.local',
    password: 'OrbitStage-47',
    displayName: 'Sounder',
    politics: 'militarist',
    universeSeed: config.UNIVERSE_SEED,
    luckPepper: config.LUCK_PEPPER,
  });
  const { rows: worlds } = await pool.query(
    `SELECT w.id, w.name, w.x, w.y FROM bodies w, bodies home
     WHERE home.id = $1 AND w.id = ANY($2::uuid[])
     ORDER BY (w.x - home.x)^2 + (w.y - home.y)^2`,
    [spawn.starterPlanetId, spawn.wildPlanetIds],
  );
  const [sounded, older] = worlds;
  if (!sounded || !older) throw new Error('Two wild worlds are needed near home.');
  const { rows: [hull] } = await pool.query(
    `INSERT INTO ships (owner_id, hull_category, hull_size, name, x, y, status,
        hover_body_id, fuel, engine_type, accessories, cargo, survival)
     VALUES ($1, 'combat', 'm', 'Long Ear', $2, $3, 'hovering', $4, '{"cold":90}', 'cold',
        '["deep_scan_pulse"]', '{}', '{"food_2":20,"water":20,"oxygen":5}') RETURNING id`,
    [playerId, sounded.x, sounded.y, sounded.id],
  );
  await pool.query(
    `INSERT INTO npcs (owner_id, people, role, rarity, bound_host_type, bound_host_id, stat_rolls, gender, face)
     SELECT $1, 'human', 'engineer', 'common', 'ship', $2, '{}', gender, face
       FROM jsonb_to_recordset($3::jsonb) AS look(gender text, face smallint)`,
    [playerId, hull.id, JSON.stringify(
      Array.from({ length: MIN_CREW.m }, (_, i) => drawLook(config.UNIVERSE_SEED, `sounding:${playerId}:${i}`)))],
  );
  await pool.query(
    `INSERT INTO player_body_intel (player_id, body_id, tier, granted_at)
     VALUES ($1, $2, 3, '2026-07-30T12:00:00Z')`,
    [playerId, older.id],
  );
  console.info(JSON.stringify({ sounded: sounded.name, older: older.name }));
}
