/** @spec docs/BACKLOG.md#O6-43 | docs/BACKLOG.md §P0.4 | docs/BACKLOG.md#O6-26 | docs/MVP.md §1 | docs/OVERHAUL.md §O6.1 | docs/GAME_BOOK.md §§3, 7, 19 | docs/DESIGN_GUIDE.md §§2.2, 8 */
/**
 * A young universe with a sky full of scouts.
 * One Sovereign holds one world and keeps five scouts on station around it.
 * A new pocket opens 150–240 pc from an owned world and keeps 150 pc from
 * foreign craft while it can. Five craft on that ring leave no such centre,
 * so the next founding world must open among them.
 * Every order goes through the game's own services and pays its price.
 */
import type pg from 'pg';
import { config } from '../config.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { placeBuilding } from '../services/planets.js';
import { buildProbe, sendProbe } from '../services/ships.js';
import { beginLocalCareer } from './proofIndustry.js';

const SATURATED_CAREER = {
  email: 'full-sky@atg.local',
  displayName: 'Warden',
  politics: 'diplomatic',
} as const;
const SCOUTS = 5;
/** Any radius from 144 to 242 pc crowds the whole ring with five craft. */
const STATION_PC = 187;
const DAYS = 10;

export async function seedSaturated(pool: pg.Pool) {
  const timeScale = config.TIME_SCALE;
  const day = gameDaysToRealMs(1, timeScale);
  const host = await beginLocalCareer(pool, SATURATED_CAREER, Date.now(), DAYS);
  const start = host.registeredAtMs;
  const { playerId, bodyId } = host;
  const taken = (await host.detail()).buildings.map((site) => site.tileIndex);
  const tiles = Array.from({ length: 10 }, (_, i) => i).filter((i) => !taken.includes(i));
  const now = () => ({ nowMs: host.nowMs, timeScale });

  for (const recipe of ['extract:ore', 'extract:silicon'])
    await placeBuilding(pool, playerId, bodyId, 'mine', tiles.shift()!, { ...now(), recipe });
  await placeBuilding(pool, playerId, bodyId, 'probe_pad', null, now());
  await host.tick(start + 5 * day);
  const { x, y } = await host.detail();
  for (let i = 0; i < SCOUTS; i++) {
    await buildProbe(pool, playerId, bodyId, { ...now(), level: 1 });
    const turn = (2 * Math.PI * i) / SCOUTS;
    await sendProbe(
      pool,
      playerId,
      bodyId,
      { x: x + STATION_PC * Math.cos(turn), y: y + STATION_PC * Math.sin(turn) },
      now(),
    );
  }
  await host.tick(start + DAYS * day);
  return host;
}
