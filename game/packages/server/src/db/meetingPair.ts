/** @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/DAT.md §14.189 */
/** @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 */
/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import {
  BASE_SKY_PC, drawLook, emptyResidents, HULLS, LINE_RADIUS_PC, MIN_CREW, SeededStream, distancePc, lineMeetings, meetingPoint,
  otherPeoples, rollPodNpc, starterStores, unitStats, watchOf, type HullSize, type Plot, type UnitKey,
} from '@atg/shared';
import { config } from '../config.js';
import { recordHull } from '../custody/makers.js';
import { activeForeignAssets, choosePocketCenter, foreignCraft } from '../gen/spawn.js';
import { postAnnouncement, withdrawAnnouncement } from '../services/announcements.js';
import { pingBack, sendHail } from '../services/comms.js';
import { registerPlayer } from '../services/players.js';
import { orderTransaction } from '../services/orderTransaction.js';
import { refuelShip } from '../services/ships.js';
import { gameNow } from '../sim/devClock.js';
import { chartInstant } from '../sim/events.js';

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

interface Lot {
  freighter: string;
  ferry: string;
  /** Armed, crewed and fuelled, so that either captain can strike or answer. */
  escort: string;
  cargo: Record<string, number>;
  items: string[];
  unit?: UnitKey;
  /** Passengers aboard the ferry, from the home world. */
  travellers?: { children: number; actives: number; seniors: number };
}
/** What each captain brings to the table. Six containers against six, so
 * that a large offer does not fit before the other captain makes room. */
export const TABLE_LOTS: Record<'host' | 'guest', Lot> = {
  host: { freighter: 'Packhorse', ferry: 'Lantern', escort: 'Sentinel', cargo: { ore: 1.4, steel_l: 0.25 },
    items: ['armor_l2', 'plan_farm_l2'], unit: 'turret_light', travellers: { children: 6, actives: 30, seniors: 4 } },
  guest: { freighter: 'Caravan', ferry: 'Heron', escort: 'Kestrel', cargo: { water: 1, food_1: 1, oxygen: 1, fuel_cells: 0.5 },
    items: ['survey_suite'] },
};

/** A new account has neither a shipyard, nor characters before its first
 * pods, nor a port for passengers. This lot is given ready, beside the two
 * starting ships, which stay empty and keep their range. */
async function tableLot(pool: pg.Pool, player: string, hauler: string, side: keyof typeof TABLE_LOTS) {
  const lot = TABLE_LOTS[side];
  await orderTransaction(pool, async c => {
    const now = gameNow(), at = new Date(now);
    await chartInstant(c, now);
    const { rows: [berth] } = await c.query(
      'SELECT x,y,docked_body_id AS home,engine_type FROM ships WHERE id=$1 AND owner_id=$2', [hauler, player]);
    const character = async (key: string, ship: string | null) => {
      const roll = rollPodNpc(new SeededStream(config.UNIVERSE_SEED, key));
      const look = drawLook(config.UNIVERSE_SEED, key);
      await c.query(`INSERT INTO npcs(owner_id,people,role,rarity,stat_rolls,bound_host_type,bound_host_id,created_at,gender,face)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [player, ship ? 'human' : roll.people, ship ? 'pilot' : roll.role, ship ? 'common' : roll.rarity,
        ship ? '{}' : JSON.stringify(roll.statRolls), ship && 'ship', ship, at, look.gender, look.face]);
    };
    const hull = async (name: string, category: 'cargo' | 'civil' | 'combat', size: HullSize) => {
      const crew = MIN_CREW[size];
      const { rows: [{ id }] } = await c.query(
        `INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,docked_body_id,docked_at,fuel,survival,
            engine_type,created_at,fuel_as_of,survival_as_of,hull_as_of)
          VALUES($1,$2,$3,$4,$5,$6,'docked',$7,$8,$9,$10,$11,$8,$8,$8,$8) RETURNING id`,
        [player, category, size, name, berth.x, berth.y, berth.home, at,
          JSON.stringify({ [berth.engine_type]: HULLS[`${category}_${size}`].tankU }),
          JSON.stringify(starterStores(watchOf(Array.from({ length: crew }, () => 'human' as const)))), berth.engine_type]);
      await recordHull(c, id, null, now);
      for (let i = 0; i < crew; i++) await character(`table-crew:${side}:${name}:${i}`, id);
      return String(id);
    };
    const freighter = await hull(lot.freighter, 'cargo', 'm');
    await c.query('UPDATE ships SET cargo=$2,item_cargo=$3 WHERE id=$1',
      [freighter, JSON.stringify(lot.cargo), JSON.stringify(lot.items)]);
    if (lot.unit) await c.query(
      `INSERT INTO ground_units(ship_id,owner_id,unit_key,level,hp,status,created_at) VALUES($1,$2,$3,1,$4,'cargo',$5)`,
      [freighter, player, lot.unit, unitStats(lot.unit, 1).hp, at]);
    const ferry = await hull(lot.ferry, 'civil', 's');
    if (lot.travellers) {
      const { children, actives, seniors } = lot.travellers;
      await c.query(`UPDATE ships SET settlers=$2,settlers_children=$3,settlers_actives=$4,settlers_seniors=$5,
          settlers_peoples=$6,settlers_origin_body_id=$7 WHERE id=$1`,
      [ferry, children + actives + seniors, children, actives, seniors, JSON.stringify(otherPeoples(emptyResidents())), berth.home]);
    }
    await hull(lot.escort, 'combat', 'm');
    await character('table-character:' + side, null);
  });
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
  await tableLot(pool, host.playerId, host.spawn.cargoShipId, 'host');
  await tableLot(pool, guest.playerId, guest.spawn.cargoShipId, 'guest');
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
