/** @spec docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/SCHEMA.md §078/078.1 */
import { checkGateAccess } from './stargates.js';
import type pg from 'pg';
import {
  gateTollMult,
  programmePoints,
  samePosition,
  isCrusader,
  type ApprovedPoint,
  type FlightProgramme,
  type Passage,
  type Plot,
} from '@atg/shared';
import { type ShipRow, evalShipHull, evalShipFuel } from '../sim/shipDrain.js';
import { checkBerth, requireCrewForFlight, requirePortMovement } from './diplomacyPorts.js';
import { requireFlightStores } from './lifeSupport.js';
import { visibleBodies } from './world.js';
import { CommandError } from './planets.js';

export function denied(message: string): never {
  throw new CommandError('not_available', message);
}
export type WorldRow = pg.QueryResultRow &
  Plot & { id: string; body_type: string; owner_id: string | null };
export type Pilot = ShipRow & Plot & { id: string; owner_id: string };
export type FlightContext = {
  c: pg.PoolClient;
  player: string;
  now: number;
  ship: Pilot;
  worlds: Map<string, WorldRow>;
  leader?: Pilot;
  moved: boolean;
};

export function position(ship: Plot) {
  return { x: Number(ship.x), y: Number(ship.y) };
}
export function over(ship: Pilot): string | null {
  return ship.docked_body_id ?? ship.hover_body_id ?? null;
}

/** Lock the bodies before the hulls, including current berths off the route.
 * The first pass is only for discovering lock keys. Never use a pre-lock
 * coordinate, cargo, policy or owner to authorise an effect. */
export async function lockFlight(
  c: pg.PoolClient,
  player: string,
  shipId: string,
  plan: FlightProgramme,
  now: number,
): Promise<FlightContext | null> {
  const ids = 'leader' in plan ? [shipId, plan.leader] : [shipId];
  const { rows: stations } = await c.query(
    'SELECT coalesce(docked_body_id,hover_body_id) AS berth FROM ships WHERE id=ANY($1::uuid[]) AND owner_id=$2',
    [ids, player],
  );
  const points = [
    ...programmePoints(plan).map((w) => w.id),
    ...stations.map((h) => h.berth).filter(Boolean),
  ];
  const { rows: bodies } = await c.query<WorldRow>(
    'SELECT * FROM bodies WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',
    [points],
  );
  const { rows: ships } = await c.query<Pilot>(
    'SELECT * FROM ships WHERE id=ANY($1::uuid[]) AND owner_id=$2 ORDER BY id FOR UPDATE',
    [ids, player],
  );
  const ship = ships.find((h) => h.id === shipId);
  if (!ship) return null;
  const worlds = new Map(bodies.map((b) => [b.id, b]));
  const moved = ships.some((h) => {
    const b = over(h);
    return b !== null && !worlds.has(b);
  });
  return {
    c,
    now,
    player,
    worlds,
    ship,
    leader: 'leader' in plan ? ships.find((h) => h.id === plan.leader) : undefined,
    moved,
  };
}

export function endpoint(ctx: FlightContext, point: ApprovedPoint): WorldRow {
  const w = ctx.worlds.get(point.id);
  if (!w || w.config?.annihilated || !samePosition(position(w), point))
    denied('A waypoint is missing or moved. Stop and review the route on the chart.');
  return w;
}

export async function gateTerms(ctx: FlightContext, p: Passage) {
  if (!p.gate) denied('The gate is missing from this signature.');
  const a = endpoint(ctx, p.gate.via?.entry ?? p.home),
    b = endpoint(ctx, p.gate.via?.exit ?? p.away);
  const {
    rows: [gate],
  } = await ctx.c.query(
    `SELECT * FROM stargates WHERE id=$1 AND status='active'
       AND ((a_body_id=$2 AND b_body_id=$3) OR (a_body_id=$3 AND b_body_id=$2)) FOR UPDATE`,
    [p.gate.id, a.id, b.id],
  );
  if (!gate || !a.owner_id || !b.owner_id)
    denied('Both hosts and an open gate on this route are required.');
  const own = a.owner_id === ctx.player || b.owner_id === ctx.player;
  if (!own) await checkGateAccess(ctx.c, ctx.player, gate, a.id, b.id);
  const posted = Number(gate.toll_amount ?? 0);
  const unit = posted > 0 ? gate.toll_resource : null;
  const due = own || !unit ? 0 : posted * gateTollMult(ctx.ship.accessories ?? []);
  if (unit !== p.gate.resource || due > p.gate.tollCap)
    denied('Gate terms changed. Check the toll resource and the authorised maximum.');
  return { due, unit, entry: a, exit: b };
}

export function leaderOf(ctx: FlightContext): Pilot {
  const { ship, leader } = ctx;
  if (
    !leader ||
    ship.id === leader.id ||
    ['warehoused', 'derelict', 'colonizing'].includes(leader.status) ||
    leader.follow_ship_id
  )
    denied('Choose a different active, independent ship of your fleet.');
  return leader;
}

export async function capable(ctx: FlightContext, p: FlightProgramme) {
  const { ship, c, now } = ctx;
  if (ctx.moved) denied('The berth just changed. Review departure again.');
  if (ship.follow_ship_id || !['docked', 'hovering', 'idle'].includes(ship.status))
    denied('An independent ship at rest is required.');
  if (ship.auto_trade?.length) denied('Switch off hovering purchases before reserving this hold.');
  if (ship.nox_work || ship.claiming_target_id || ship.harvesting_star_id || ship.transfer_target_id)
    denied('Release the current recovery, harvesting or transfer order first.');
  if (['personal', 'probe'].includes(ship.hull_category) || evalShipHull(ship, now).hp <= 0)
    denied('These orders require a crewed service hull.');
  if (p.kind === 'escort' || p.kind === 'patrol') {
    if (ship.hull_category !== 'combat') denied('Choose a combat ship for this commission.');
  }
  if (p.kind === 'trade' && !['cargo', 'civil'].includes(ship.hull_category))
    denied('Choose a trading hull.');
  if ((p.kind === 'trade' || p.kind === 'shuttle') && isCrusader(ship.hull_category, ship.hull_size))
    denied('A Crusader cannot land at a port.');
  await requirePortMovement(c, ship, now);
  await requireCrewForFlight(c, ship);
  requireFlightStores(ship, now);
}

/** No disclosure from a guessed ID, even when the coordinates happen to match. */
export async function knownWaypoints(c: pg.PoolClient, player: string, p: FlightProgramme) {
  for (const point of programmePoints(p)) {
    if (!(await visibleBodies(c, player, { bodyId: point.id })).length)
      throw new CommandError('not_found', 'Select each waypoint from the current chart.');
  }
}
export async function reviewSignature(ctx: FlightContext, p: FlightProgramme) {
  const { c, ship, now, player } = ctx;
  if (!samePosition(position(ship), p.start)) denied('The ship moved. Review the current position.');
  await capable(ctx, p);
  await knownWaypoints(c, player, p);
  for (const point of programmePoints(p)) endpoint(ctx, point);
  if (p.kind === 'shuttle' || p.kind === 'trade') {
    const a = endpoint(ctx, p.home),
      b = endpoint(ctx, p.away);
    if (ship.docked_body_id !== a.id || a.owner_id !== player || ship.status !== 'docked')
      denied('Start at a berth on your own world.');
    if (a.body_type !== 'planet' || b.body_type !== 'planet' || !b.owner_id)
      denied('Choose two inhabited ports.');
    if (p.kind === 'shuttle' && b.owner_id !== player) denied('Supply shuttles serve your own worlds.');
    if (p.kind === 'trade' && p.gate) await gateTerms(ctx, p);
    await checkBerth(c, b.id, { ...ship, flight_origin_id: a.id }, false);
  } else if (p.kind === 'support' || p.kind === 'escort') {
    const leader = leaderOf(ctx);
    if (
      p.kind === 'support' &&
      (leader.hull_category === 'personal' ||
        leader.hull_category === 'probe' ||
        [ship, leader].some((s) => 'fuel_' + evalShipFuel(s, now).type !== p.resource))
    )
      denied('Select two compatible active fuel circuits.');
  }
}
