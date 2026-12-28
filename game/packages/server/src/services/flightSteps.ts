/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 */
/** @spec docs/BACKLOG.md#O2-25 | docs/FLIGHT.md §8/20 | docs/FLEET_INSTRUCTIONS.md §4 | docs/SCHEMA.md §095 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/SCHEMA.md §078/078.1 */
import { notices } from '../messages/catalogue.js';
import {
  FUEL_TRANSFER_RADIUS_PC,
  currentManoeuvre,
  programmeAdvanced,
  programmeTape,
  samePosition,
  type FlightRecord,
  type FlightProgress,
  type ApprovedPoint,
  type Plot,
  type Consignment,
  type Wing,
} from '@atg/shared';
import { config } from '../config.js';
import { evalShipFuel } from '../sim/shipDrain.js';
import { dispatchFlight, landOnClient, shareFuelOnClient } from './ships.js';
import { changePolicy } from './combatOrders.js';
import { requirePortMovement } from './diplomacyPorts.js';
import {
  capable,
  gateTerms,
  denied,
  endpoint,
  leaderOf,
  over,
  position,
  type FlightContext,
} from './flightSnapshot.js';
import { checkDeparture } from './flightReadings.js';
import { crossing, freight, settleTrade } from './flightCargo.js';

type Receipt = {
  text: string;
  changes?: Partial<Omit<FlightProgress, 'index'>>;
  arrival?: number;
};
function distance(a: Plot, b: Plot) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
function onStation(ctx: FlightContext, way: ApprovedPoint) {
  return (
    over(ctx.ship) === way.id &&
    samePosition(position(ctx.ship), way) &&
    (ctx.ship.status === 'docked' || ctx.ship.status === 'hovering')
  );
}

async function fly(ctx: FlightContext, to: Plot, body?: string, keep?: Consignment): Promise<Receipt> {
  const { c, ship, player, now } = ctx,
    from = position(ship);
  const trip = await dispatchFlight(
    c,
    player,
    ship.id,
    body ? { bodyId: body, to, from } : { ...to, from },
    now,
    config.TIME_SCALE,
    'programme',
    keep,
  );
  const at = trip.arrivesAt.getTime();
  return {
    text:
      'Flight paid · ' + trip.distancePc.toFixed(3) + ' pc · ' + Number(trip.fuelBurned.toFixed(4)) + ' u',
    arrival: at,
    changes: { course: { at, ...position(to), body: body ?? null } },
  };
}

async function post(
  ctx: FlightContext,
  posture: 'hold' | 'respond' | 'escort' | 'unknown' | 'all',
  retaliate: boolean,
) {
  const { ship, c, player, now } = ctx;
  if (ship.hull_category !== 'combat') denied(notices.watchNeedsCombatHull);
  if (ship.combat_posture === posture && ship.combat_retaliate === retaliate) return;
  await changePolicy(
    c,
    player,
    {
      action: 'policy',
      shipId: ship.id,
      posture,
      retaliate,
      priority: ship.combat_priority,
      evade: Boolean(ship.combat_evade),
    },
    now,
  );
}

async function accompany(ctx: FlightContext, p: Wing, r: FlightRecord): Promise<Receipt> {
  const { c, ship, player, now } = ctx,
    leader = leaderOf(ctx);
  const inFlight = leader.status === 'transit';
  const goal = inFlight ? { x: Number(leader.dest_x), y: Number(leader.dest_y) } : position(leader);
  const close = distance(position(ship), goal) <= FUEL_TRANSFER_RADIUS_PC;
  if (r.phase === 'intercept') {
    const eta = inFlight ? (leader.line_course?.arrival ?? new Date(leader.arrives_at).getTime()) : now;
    const intercept: Receipt = close
      ? { text: 'At rendezvous', changes: { course: { ...goal, at: now, body: null } } }
      : await fly(ctx, goal);
    return { ...intercept, arrival: Math.max(now, eta, intercept.arrival ?? 0) };
  }
  if (inFlight || !close || !['idle', 'docked', 'hovering', 'stranded'].includes(leader.status))
    denied(notices.leaderLeftRendezvousRegroupRange);
  if (r.phase === 'meet')
    return { text: 'Rendezvous confirmed · ' + distance(ship, goal).toFixed(3) + ' pc' };
  if (p.kind === 'escort' && r.phase === 'guard') {
    await post(ctx, 'escort', p.retaliate);
    return { text: p.retaliate ? 'Escort on watch · return fire' : 'Escort on watch · hold response' };
  }
  if (p.kind !== 'support' || r.phase !== 'transfer') throw Error('Unrecognised wing action');
  const source = evalShipFuel(ship, now),
    sink = evalShipFuel(leader, now);
  if ('fuel_' + source.type !== p.resource || source.type !== sink.type)
    denied(notices.fuelCircuitsIncompatible);
  const units = Math.min(p.limit, source.units - p.floor);
  if (units <= 1e-9) denied(notices.retainedFuelReservePreventsTransfer);
  const done = await shareFuelOnClient(c, player, ship.id, { toShipId: leader.id, units, nowMs: now });
  return { text: 'Supplied ' + Number(done.transferred.toFixed(6)) + ' u · ' + p.resource };
}

async function manoeuvre(ctx: FlightContext, r: FlightRecord): Promise<Receipt> {
  const { ship, now, c, player } = ctx,
    p = r.signature,
    step = currentManoeuvre(r);
  if (ctx.moved) denied(notices.berthJustChangedReviewDeparture);
  if (ship.follow_ship_id || !['idle', 'docked', 'hovering'].includes(ship.status))
    denied(notices.interruptedStationaryIndependentHullRequired);
  if (!r.progress.index) {
    await capable(ctx, p);
    await checkDeparture(ctx, p);
  } else await requirePortMovement(c, ship, now);
  if (p.kind === 'escort' || p.kind === 'support') return accompany(ctx, p, r);
  if (!('port' in step)) throw Error('Missing waypoint for a manoeuvre');
  endpoint(ctx, step.port);
  const previous = programmeTape(p)[r.progress.index - 1];
  if (step.kind === 'fly' || step.kind === 'gate') {
    // A resumed departure still belongs to the reviewed berth. Never
    // silently substitute a mobile world's later position.
    if (previous && 'port' in previous && previous.kind !== 'gate') {
      const source = endpoint(ctx, previous.port);
      if (!onStation(ctx, previous.port)) denied(notices.departureBerthChangedReviewRoute);
      if (previous.kind === 'load' && source.owner_id !== player) denied(notices.departurePortChangedHands);
    }
    // A delayed flight or gate after loading has to read fresh conditions.
    if (previous?.kind === 'load') {
      await capable(ctx, p);
      await checkDeparture(ctx, p, previous.leg === 'back');
    }
    if (
      p.kind === 'trade' &&
      p.gate &&
      (step.kind === 'gate' || previous?.kind === 'load' || previous?.kind === 'buy')
    )
      await gateTerms(ctx, p);
  }
  switch (step.kind) {
    case 'load':
    case 'unload':
      return freight(ctx, r, step);
    case 'gate': {
      if (p.kind !== 'trade') throw Error('Unexpected gate');
      return crossing(ctx, p, r, step.port.id);
    }
    case 'fly': {
      const trip = onStation(ctx, step.port)
        ? {
            text: 'Already on station',
            changes: {
              course: {
                ...position(step.port),
                body: step.port.id,
                at: now,
              },
            },
          }
        : await fly(ctx, step.port, step.port.id, previous?.kind === 'load' ? previous.cargo : undefined);
      if (p.kind === 'patrol' && !r.progress.index)
        await post(ctx, p.engage === 'retaliate' ? 'respond' : p.engage, p.engage !== 'hold');
      return trip;
    }
    case 'arrive': {
      const expected = r.progress.course;
      if (
        !expected ||
        expected.at > now ||
        expected.body !== step.port.id ||
        !samePosition(expected, step.port) ||
        !onStation(ctx, step.port)
      )
        denied(notices.rendezvousMissedCheckShipReviewed);
      return { text: 'On station', changes: { course: undefined } };
    }
    case 'land': {
      if (!onStation(ctx, step.port)) denied(notices.bringShipReviewedPort);
      if (ship.docked_body_id !== step.port.id)
        await landOnClient(c, player, ship.id, { nowMs: now, timeScale: config.TIME_SCALE });
      return { text: 'Landed' };
    }
    case 'buy':
    case 'sell':
    case 'refill':
    case 'receipts': {
      if (p.kind !== 'trade') throw Error('Unexpected settlement');
      return settleTrade(ctx, p, r);
    }
  }
}

export async function executeInstruction(ctx: FlightContext, r: FlightRecord) {
  const paid = await manoeuvre(ctx, r);
  return programmeAdvanced(r, ctx.now, config.TIME_SCALE, paid.text, paid.changes, paid.arrival);
}
