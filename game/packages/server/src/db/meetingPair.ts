/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { BASE_SKY_PC, LINE_RADIUS_PC, SeededStream, distancePc, lineMeetings, meetingPoint, type Plot } from '@atg/shared';
import { config } from '../config.js';
import { activeForeignAssets, choosePocketCenter, foreignCraft } from '../gen/spawn.js';
import { postAnnouncement, withdrawAnnouncement } from '../services/announcements.js';
import { pingBack, sendHail } from '../services/comms.js';
import { registerPlayer } from '../services/players.js';
import { refuelShip } from '../services/ships.js';
import { gameNow } from '../sim/devClock.js';

type Star = Plot & { r_nova: number };
type Obstacle = Plot & { body_type?: string };
const pocketRange = 165;
const anchor = { email: 'horizon@atg.local', password: 'demo-password-4', displayName: 'Horizon', politics: 'industrialist' } as const;

/** Draw the actual pocket before registering. No override of the spawn
 * distance, star clearance, first crew, stock or luck. 165 pc leaves
 * the second hauler at most 110 pc each way on a full tank. */
export async function nearbyMeridian(
  seed: string, home: Plot, worlds: Plot[], ships: Plot[], stars: Star[],
) {
  const unsafe = async (x: number, y: number) => stars.some(s => distancePc({ x, y }, s) < s.r_nova);
  for (let i = 1; i <= 4096; i++) {
    const email = 'meridian-' + i + '@atg.local';
    const center = await choosePocketCenter(new SeededStream(seed, 'pocket:' + email), worlds, ships, unsafe);
    if (distancePc(center, home) <= pocketRange)
      return { email, password: 'demo-password-5', displayName: 'Meridian ' + i, politics: 'mercantile' } as const;
  }
  throw new Error('Seed : aucune poche voisine pour le voyage de démonstration.');
}

export function meetingFix(from: Plot, to: Plot, bodies: Obstacle[]) {
  const heading = Math.atan2(to.y - from.y, to.x - from.x);
  const own = [{ ...from, radius: BASE_SKY_PC }];
  const worlds = bodies.filter(b => !b.body_type || b.body_type === 'planet')
    .map(({ x, y }, i) => ({ id: String(i), x, y }));
  let best: { point: Plot; stops: number } | undefined;
  for (const distance of [58, 57, 59, 56]) for (let i = 0; i < 21; i++) {
    const angle = heading + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.02;
    const point = { x: Math.round(from.x + distance * Math.cos(angle)), y: Math.round(from.y + distance * Math.sin(angle)) };
    if (distancePc(to, point) > 110 || !meetingPoint(point, own, bodies)) continue;
    const stops = Math.max(lineMeetings(from, point, worlds).length, lineMeetings(to, point, worlds).length);
    if (!stops) return point;
    if (!best || stops < best.stops) best = { point, stops };
  }
  if (best) return best.point;
  throw new Error('Seed : aucun point libre pour le voyage de démonstration.');
}

/** Keep the first-contact pair free for a new hail. These captains answer
 * a real notice once. A later seed respects departures and withdrawals. */
export async function meetingPair(pool: pg.Pool) {
  if ((await pool.query('SELECT FROM players WHERE email=$1', [anchor.email])).rowCount) return;
  const awaken = async (account: typeof anchor | Awaited<ReturnType<typeof nearbyMeridian>>) => {
    const pilot = await registerPlayer(pool, {
      ...account, universeSeed: config.UNIVERSE_SEED, luckPepper: config.LUCK_PEPPER,
    }, gameNow());
    await refuelShip(pool, pilot.playerId, pilot.spawn.cargoShipId);
    return pilot;
  };
  const host = await awaken(anchor);
  const home = host.spawn.pocketCenter;
  const c = await pool.connect();
  let meridian: Awaited<ReturnType<typeof nearbyMeridian>>;
  try {
    const newPlayer = randomUUID();
    const worlds = await activeForeignAssets(c, newPlayer);
    const ships = await foreignCraft(c, newPlayer);
    const { rows } = await c.query<Star>("SELECT x,y,r_nova FROM bodies WHERE body_type='star'");
    meridian = await nearbyMeridian(config.UNIVERSE_SEED, home, worlds, ships, rows);
  } finally { c.release(); }
  const guest = await awaken(meridian);
  const notice = await postAnnouncement(pool, host.playerId, { kind: 'looking', good: 'water', amount: 1, days: 3 });
  const { pingId } = await sendHail(pool, guest.playerId, 'announcement', notice.id);
  await pingBack(pool, host.playerId, pingId);
  await withdrawAnnouncement(pool, host.playerId, notice.id);
  const { rows } = await pool.query<Obstacle>(
    `SELECT x,y,body_type FROM bodies WHERE x BETWEEN $1::float8-$3::float8 AND $1+$3
        AND y BETWEEN $2::float8-$3 AND $2+$3`,
    [home.x, home.y, pocketRange + LINE_RADIUS_PC],
  );
  const { x, y } = meetingFix(home, guest.spawn.pocketCenter, rows);
  console.log(`Seed : Horizon ↔ ${meridian.displayName} (${meridian.email}), canal ouvert. Horizon propose (${x}, ${y}) pc à 192 h de jeu.`);
}
