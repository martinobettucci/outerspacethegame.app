/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 */
/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.134 */
/** @spec docs/BACKLOG.md#O6-72 | docs/DAT.md §14.88 */
/** @spec docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.1 | docs/FLIGHT.md §14 | docs/SCHEMA.md §121 | docs/DAT.md §14.100 */
/** @spec docs/BACKLOG.md#O2-43 | docs/GAME_BOOK.md §14 | docs/FLIGHT.md §14 | docs/DAT.md §14.84 | docs/MANUAL_PLAN.md §10.84 */
/** What leaves with a Crusader: its berths, its escorts and, by default,
 * every other own hull hovering there that could be ordered into escort. */
import { gameNow } from '../sim/devClock.js';
import type pg from 'pg';
import {
  ESCORT_RANGE_PC, isCrusader, takenLines, travelsWith, type CompanyHull, type Notice,
} from '@atg/shared';
import { notices } from '../messages/catalogue.js';
import { wakeCarrier } from '../sim/convoy.js';
import {
  evalShipFuel, evaluatedSlots, rebaseShipDrain, survivalOverdue, type ShipRow,
} from '../sim/shipDrain.js';
import { checkDeparture } from '../sim/stoppedHazards.js';
import { assertShipFree } from './combatRules.js';
import { foundingWorld, loadFoundingSupplies, passengersOf, unsupplied } from './foundingSupplies.js';
import { requireClearLines, requireCrewForFlight, requirePortMovement } from './diplomacyPorts.js';
import { refreshOrbit } from './lifeSupport.js';
import { CommandError } from './planets.js';
import { effectiveDrive, shipPosition } from './ships.js';

type Row = ShipRow & pg.QueryResultRow;

export function carriesCompany(host: pg.QueryResultRow): boolean {
  return isCrusader(host.hull_category, host.hull_size) && !!host.crusader_infra && !host.follow_ship_id;
}

/** The hulls named by an order, with everything that may leave beside a carrier: its
 * escorts, its guests and the hulls of the captain within escort range. */
export async function companyHulls(c: pg.PoolClient, playerId: string, shipIds: string[]): Promise<string[]> {
  const { rows } = await c.query<{ id: string }>(
    `SELECT id FROM ships WHERE id=ANY($1::uuid[]) AND owner_id=$2
     UNION SELECT s.id FROM ships h JOIN ships s ON s.owner_id=h.owner_id AND (s.follow_ship_id=h.id
       OR (s.follow_ship_id IS NULL AND s.status IN ('idle','hovering')
           AND (s.x-h.x)*(s.x-h.x)+(s.y-h.y)*(s.y-h.y) <= $3))
     WHERE h.id=ANY($1::uuid[]) AND h.owner_id=$2 AND h.crusader_infra IS NOT NULL`,
    [shipIds, playerId, ESCORT_RANGE_PC ** 2 + 1e-9],
  );
  return rows.map((row) => row.id);
}

async function companyRows(c: pg.PoolClient, host: Row, nowMs: number) {
  const { rows } = await c.query<Row>(
    `SELECT * FROM ships WHERE owner_id=$1 AND id<>$2 AND (
       (follow_ship_id=$2 AND status IN ('hovering','docked'))
       OR (follow_ship_id IS NULL AND status IN ('idle','hovering','stranded'))) ORDER BY name,id`,
    [host.owner_id, host.id],
  );
  // A carrier under way only has what already follows it.
  const stopped = ['idle', 'hovering'].includes(host.status);
  const at = shipPosition(host as never, nowMs);
  return rows.filter((row) => {
    if (row.follow_ship_id) return true;
    const p = shipPosition(row as never, nowMs);
    return stopped && Math.hypot(p.x - at.x, p.y - at.y) <= ESCORT_RANGE_PC + 1e-9;
  });
}

async function refused(check: () => Promise<unknown>): Promise<Notice | null> {
  try {
    await check();
    return null;
  } catch (error) {
    if (error instanceof CommandError) return error.refusal;
    throw error;
  }
}

/** Why a hovering hull would stay. It is never a reason to hold the carrier. */
async function stays(c: pg.PoolClient, hull: Row, nowMs: number, planetBound: boolean): Promise<Notice | null> {
  if (hull.line_course?.held) return notices.lineHeld;
  if (['probe', 'personal'].includes(hull.hull_category)) return notices.hullCannotEscortCrusader;
  if (isCrusader(hull.hull_category, hull.hull_size as never)) return notices.crusaderCannotEscortAnotherCrusader;
  if (hull.status === 'stranded') return notices.companyStranded;
  if (hull.nox_work || hull.claiming_target_id || hull.harvesting_star_id)
    return notices.stopCurrentOperationJoiningCarrier;
  if (hull.settlers > 0 && !planetBound) return notices.companySettlers;
  // Leaving would take the supplies of a colony from this world, or hold the
  // carrier when they are missing. The captain orders that, never a default.
  if (unsupplied([hull]).length && (await c.query('SELECT 1 FROM bodies WHERE id=$1 AND owner_id=$2',
    [hull.hover_body_id, hull.owner_id])).rowCount) return notices.companyExpedition;
  // A standing order of its own is never cancelled by another hull leaving.
  if ((await c.query('SELECT 1 FROM ship_programmes WHERE ship_id=$1', [hull.id])).rowCount)
    return notices.companyProgramme;
  if ((await c.query('SELECT 1 FROM fleet_passages WHERE ship_id=$1 AND NOT released LIMIT 1', [hull.id])).rowCount)
    return notices.companyMission;
  return refused(async () => {
    await requirePortMovement(c, hull, nowMs);
    await requireClearLines(c, [hull]);
    await requireCrewForFlight(c, hull, nowMs);
    await checkDeparture(c, { ...hull }, nowMs);
  });
}

/** An ordered hull keeps the departure's own refusals. Show them early. */
async function blocks(c: pg.PoolClient, hull: Row, nowMs: number): Promise<Notice | null> {
  if (survivalOverdue(hull, nowMs)) return notices.checkEveryGuestDeparture;
  return refused(() => assertShipFree(c, hull.id));
}

/** Escort order and default departure attach a hull in the same way. */
export async function attachEscort(c: pg.PoolClient, guest: pg.QueryResultRow, host: pg.QueryResultRow, nowMs: number) {
  if (guest.line_course?.held) throw new CommandError('not_available', notices.lineHeld);
  await c.query(
    `UPDATE ships SET status='hovering', hover_body_id=NULL, docked_body_id=NULL, docked_at=NULL,
       follow_ship_id=$2, x=$3, y=$4 WHERE id=$1`,
    [guest.id, host.id, host.x, host.y],
  );
  const { rows: [fresh] } = await c.query('SELECT * FROM ships WHERE id=$1', [guest.id]);
  await rebaseShipDrain(c, fresh, nowMs, 'none', { survivalServed: true });
  await wakeCarrier(c, host.id, nowMs);
  await refreshOrbit(c, guest as ShipRow, nowMs);
}

export interface CompanyChoice {
  keepBehind: ReadonlySet<string>;
  /** Hulls that receive their own order in the same departure. */
  ordered?: ReadonlySet<string>;
}

/** Settle the company under the departure locks, before the carrier moves. */
export async function musterCompany(
  c: pg.PoolClient, host: pg.QueryResultRow, nowMs: number,
  { keepBehind, ordered, planetBound, release }: CompanyChoice & {
    planetBound: boolean;
    release: (hull: pg.QueryResultRow) => Promise<void>;
  },
) {
  for (const hull of await companyRows(c, host as Row, nowMs)) {
    const kept = keepBehind.has(hull.id);
    if (hull.follow_ship_id) {
      if (!kept) continue;
      if (hull.status === 'docked') throw new CommandError('not_available', notices.companyBerthed);
      await release(hull);
    } else if (!kept && !ordered?.has(hull.id) && !(await stays(c, hull, nowMs, planetBound))) {
      await attachEscort(c, hull, host, nowMs);
    }
  }
}

/** The list a captain reads before departure. It changes nothing. */
export async function describeCompany(
  c: pg.PoolClient, host: pg.QueryResultRow, nowMs: number, timeScale: number,
  { planetBound, ordered }: { planetBound: boolean; ordered?: ReadonlySet<string> },
): Promise<CompanyHull[]> {
  const list: CompanyHull[] = [];
  for (const hull of await companyRows(c, host as Row, nowMs)) {
    if (ordered?.has(hull.id)) continue;
    const place = !hull.follow_ship_id ? 'near' : hull.status === 'docked' ? 'berth' : 'escort';
    const reason = place === 'near'
      ? await stays(c, hull, nowMs, planetBound)
      : await blocks(c, hull, nowMs);
    const { stats } = await effectiveDrive(c, hull, shipPosition(hull as never, nowMs), nowMs, timeScale);
    const { type } = evalShipFuel(hull, nowMs);
    const slots = evaluatedSlots(hull, nowMs);
    const units = hull.engine_type ? Number(slots[type] ?? 0)
      : Object.values(slots).reduce((sum, value) => sum + Number(value), 0);
    list.push({
      id: hull.id, name: hull.name, ...(hull.issued_name && { issuedName: hull.issued_name }), hullCategory: hull.hull_category, hullSize: hull.hull_size,
      place, follows: place !== 'near' || !reason, settlers: hull.settlers,
      fuel: { units, capacity: stats.tank, grade: type },
      ...(reason && { reason: { en: reason.en, fr: reason.fr } }),
    });
  }
  return list;
}

/** The load of each escort that a departure towards this world would take, as
 * the departure shares it. A refusal of that world stays with the order.
 * @spec docs/BACKLOG.md#O6-72 | docs/DAT.md §14.88 */
export async function nameFoundingSupplies(
  c: pg.PoolClient, host: pg.QueryResultRow, hulls: CompanyHull[],
  { to, keepBehind, nowMs }: { to: string; keepBehind: ReadonlySet<string>; nowMs: number },
) {
  const world = await foundingWorld(c, host.owner_id, [host], { bodyId: to });
  const leaving = hulls.filter((hull) => travelsWith(hull, keepBehind));
  if (!world || !leaving.length) return;
  const { rows } = await c.query('SELECT * FROM ships WHERE id=ANY($1::uuid[]) ORDER BY id', [leaving.map((h) => h.id)]);
  let parts: Awaited<ReturnType<typeof loadFoundingSupplies>> | undefined;
  await refused(async () => {
    parts = await loadFoundingSupplies(c, world, [host, ...rows], nowMs, 'preview');
  });
  for (const row of rows) {
    const part = parts?.get(row.id);
    const hull = leaving.find((h) => h.id === row.id);
    if (part && hull) hull.foundingSupplies = takenLines(part, passengersOf(row));
  }
}

/** Read only: the database refuses any write made while describing. */
export async function readCompany(
  pool: pg.Pool, playerId: string, shipId: string,
  { planetBound, timeScale, to, keepBehind = new Set(), nowMs = gameNow() }: {
    planetBound: boolean; timeScale: number; to?: string; keepBehind?: ReadonlySet<string>; nowMs?: number;
  },
): Promise<{ hulls: CompanyHull[] }> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const { rows: [host] } = await client.query('SELECT * FROM ships WHERE id=$1', [shipId]);
    if (!host) throw new CommandError('not_found', notices.shipNotFound);
    if (host.owner_id !== playerId) throw new CommandError('forbidden', notices.doNotCommandShip);
    const hulls = carriesCompany(host)
      ? await describeCompany(client, host, nowMs, timeScale, { planetBound })
      : [];
    if (to) await nameFoundingSupplies(client, host, hulls, { to, keepBehind, nowMs });
    return { hulls };
  } finally {
    await client.query('ROLLBACK').catch(() => undefined);
    client.release();
  }
}
