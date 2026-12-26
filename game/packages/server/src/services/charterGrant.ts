/** @spec docs/BACKLOG.md#O5-20 | docs/GAME_BOOK.md §19 | docs/DESIGN_GUIDE.md §§16, 19 | docs/OPTIONAL_SERVICES.md §§5.1/5.5 | docs/DAT.md §14.108 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { notices } from '../messages/catalogue.js';
import { randomBytes } from 'node:crypto';
import type pg from 'pg';
import {
  CHARTER_MIN_PC,
  CHARTER_TRIES,
  UNIVERSE_SIZE_PC,
  SeededStream,
  worldCharter as charter,
  charterLocations,
  type DeedEntry,
} from '@atg/shared';
import { QUALITY_WEIGHTS, rollName, rollCharterPlanet } from '../gen/rolls.js';
import { SPAWN_ADVISORY_LOCK_KEY } from '../gen/spawn.js';
import { observe } from '../observatory/journal.js';
import { unavailable } from './exchangeBase.js';

/** These are the generator's weights at the same precision as the tickets on the panel. */
export const naturalOdds: charter.GradeWeights = Object.freeze(
  Object.fromEntries(QUALITY_WEIGHTS.map(([key, p]) => [key, Math.round(p * 100)])) as Record<
    charter.Grade,
    number
  >,
);
export function price(order: charter.CharterOrder, depositPercent: number) {
  const quote = charter.quoteCharter(order, naturalOdds, depositPercent);
  if (!quote.ok) unavailable(notices.unsupportedCharterReviewPriceBoard);
  return quote.value;
}
export function localOffers(depositPercent: number) {
  return ([1, 5] as const).flatMap((worlds) =>
    ([null, 'E', 'D', 'C'] as const).map((minimumGrade) => price({ worlds, minimumGrade }, depositPercent)),
  );
}

type WorldSlot = {
  seed: string;
  entry: Omit<DeedEntry, 'id'>;
  deposits: ReturnType<typeof rollCharterPlanet>['planet']['deposits'];
};

/** Independent per-world streams for the ordinary planet generator, and a
 * single position stream which alone pays for rejected positions. No
 * request identifier chosen by the customer participates in the roll. */
export function planCharter(
  seed: string,
  order: charter.CharterOrder,
  origin: charter.Point,
  occupied: readonly charter.Point[],
  depositPercent = 100,
): WorldSlot[] {
  const random = new SeededStream(seed, 'grant-positions');
  const rolls = Array.from({ length: order.worlds }, (_, i) => {
    const key = seed + ':planet:' + i;
    return { seed: key, ...rollCharterPlanet(key, order.minimumGrade, depositPercent) };
  });
  const clear = charter.minimumSeparation(CHARTER_MIN_PC, occupied);
  const batch = charter.settleCharter(
    {
      order,
      weights: naturalOdds,
      centroid: origin,
      stream: {
        next() {
          return { done: false, value: Math.max(Number.EPSILON, random.float()) };
        },
      },
      maxAttemptsPerWorld: CHARTER_TRIES,
      isSeparated: (candidate, siblings) =>
        candidate.x >= 0 &&
        candidate.y >= 0 &&
        candidate.x < UNIVERSE_SIZE_PC &&
        candidate.y < UNIVERSE_SIZE_PC &&
        clear(candidate, siblings),
    },
    rolls.map((r) => r.drawnGrade),
  );
  if (!batch.ok) unavailable(notices.noSafePlacementOrderWhole);
  return batch.value.worlds.map((w, i) => {
    const { planet, seed, drawnGrade } = rolls[i]!;
    if (w.grade !== planet.quality || w.drawnGrade !== drawnGrade)
      throw Error('Grade changed during placement');
    const { x, y } = w.position;
    return {
      seed,
      deposits: planet.deposits,
      entry: {
        name: rollName(seed, 'planet'),
        x,
        y,
        distance: Math.hypot(origin.x - x, origin.y - y),
        size: planet.size,
        tiles: planet.tiles,
        climate: planet.climate,
        grade: w.grade,
        drawnGrade,
        attempts: w.attempts,
      },
    };
  });
}

export async function grantWorlds(
  c: pg.PoolClient,
  owner: string,
  docket: string,
  universe: string,
  order: charter.CharterOrder,
  depositPercent: number,
  now: number,
) {
  await c.query('SELECT pg_advisory_xact_lock($1)', [SPAWN_ADVISORY_LOCK_KEY.toString()]);
  const owned = await c.query<charter.Point>(
    "SELECT x,y FROM bodies WHERE body_type='planet' AND owner_id=$1 ORDER BY id FOR UPDATE",
    [owner],
  );
  if (!owned.rows.length) unavailable(notices.noWorldAvailableAsCentre);
  const origin = charterLocations.compensatedCentroid(owned.rows);
  const obstacles = await c.query<charter.Point>('SELECT x,y FROM bodies');
  // The draw starts here, after the payment. The buyer read the docket number with the
  // quote, so nothing known before may seed it, or a docket could be chosen and another
  // abandoned. The seed is stored with the world, which keeps the roll repeatable.
  const secret = randomBytes(16).toString('hex');
  const candidates = planCharter(
    universe + ':deed:' + docket + ':' + secret,
    order,
    origin,
    obstacles.rows,
    depositPercent,
  );
  const worlds: DeedEntry[] = [];
  for (const { seed, entry: e, deposits } of candidates) {
    const {
      rows: [world],
    } = await c.query<{ id: string }>(
      `INSERT INTO bodies(body_type,name,x,y,seed,size,climate,quality,tiles,
     owner_id,charter_id,awaiting_founders,population,pop_children,pop_seniors,pop_as_of,created_at)
     VALUES ('planet',$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,true,0,0,0,$11,$11) RETURNING id`,
      [e.name, e.x, e.y, seed, e.size, e.climate, e.grade, e.tiles, owner, docket, new Date(now)],
    );
    if (!world) throw Error('Missing world after registration');
    const amounts: Record<string, number> = {};
    for (const { resource, initialT } of deposits) {
      await c.query(
        'INSERT INTO deposits(body_id,resource,initial_t,amount_t,as_of) VALUES($1,$2,$3,$3,$4)',
        [world.id, resource, initialT, new Date(now)],
      );
      amounts[resource] = initialT;
    }
    await observe(c, 'registration', world.id, now, { deposits: amounts });
    worlds.push({ ...e, id: world.id });
  }
  return { origin, worlds };
}
