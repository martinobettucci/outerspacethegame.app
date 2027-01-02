/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 */
/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/SCHEMA.md §078/078.1 */
import type { FuelLimits } from '../fuelLimits.js';
import type { GateCheck } from './conditionBook.js';
import { routeOf } from './orderMachine.js';
import { departure } from './fleetClock.js';
import type { RefusalDetail } from '../refusals/index.js';
import type { ResourceBundle, ResourceId } from '../resources.js';

export const DEFAULT_PROGRAMME_REFILL = 30;
export const MAX_PROGRAMME_TONNES = 1_000_000;
export const MAX_PROGRAMME_POINTS = 6;
export const MIN_PROGRAMME_POINTS = 2;
export const MAX_PROGRAMME_DAYS = 365;
export type ApprovedPoint = { id: string; x: number; y: number };
export type Consignment = { resource: ResourceId; tons: number; floor: number };
type Head = { period: number; checks: readonly GateCheck[]; start: { x: number; y: number } };
type Pair = { home: ApprovedPoint; away: ApprovedPoint };
export type Shuttle = Head & Pair & { kind: 'shuttle'; out: Consignment; back: Consignment | null };
export type Passage = Head &
  Pair & {
    kind: 'trade';
    fuelLimits?: FuelLimits;
    out: Consignment & { minimum: number };
    back: { resource: ResourceId; tons: number; maximum: number };
    gate: {
      id: string;
      resource: ResourceId | null;
      tollCap: number;
      via?: { entry: ApprovedPoint; exit: ApprovedPoint };
    } | null;
    refillBelow: number;
  };
export type Patrol = Head & {
  kind: 'patrol';
  points: ApprovedPoint[];
  engage: 'hold' | 'retaliate' | 'unknown' | 'all';
};
export type Wing = Head &
  (
    | { kind: 'escort'; leader: string; retaliate: boolean }
    | { kind: 'support'; leader: string; resource: ResourceId; limit: number; floor: number }
  );
export type FlightProgramme = Shuttle | Passage | Patrol | Wing;

export type Manoeuvre =
  | { kind: 'load' | 'unload'; leg: 'out' | 'back'; port: ApprovedPoint; cargo: Consignment }
  | { kind: 'gate' | 'fly' | 'arrive' | 'land'; port: ApprovedPoint }
  | { kind: 'sell' | 'buy' | 'receipts' | 'refill'; port: ApprovedPoint }
  | { kind: 'intercept' | 'meet' | 'guard' | 'transfer'; leader: string };

/** Accepted text is for inspection only. No amount is reconstructed from it. */
export type ServiceSlip = { index: number; at: number; action: string };
export type FlightProgress = {
  current?: ServiceSlip[];
  previous?: ServiceSlip[];
  index: number;
  /** First actual accepted service, including a late resumption on a slot boundary. */
  startedAt?: number;
  /** Remaining authorised net proceeds, in physical fuel cells in this hold. */
  cells?: number;
  /** True amount delivered by a quote, possibly more than the minimum. */
  bought?: number;
  /** Expected identity of the next landing. Never a replacement for server movement. */
  course?: { at: number; x: number; y: number; body: string | null };
};
export type FlightRecord = {
  shipId: string;
  id: string;
  signature: FlightProgramme;
  phase: Manoeuvre['kind'];
  progress: FlightProgress;
  wake: number;
  completed: number;
  anchor: number;
  slot: number;
  due: number | null;
  /** English sentence, for a page that does not know `blockedDetail`. */
  blocked: string | null;
  blockedDetail?: RefusalDetail | null;
  lastAction: string | null;
  lastAt: number | null;
};
export type ProgrammeChange = { id: string; wake: number; command: 'resume' | 'stop' };

export function programmePoints(p: FlightProgramme): ApprovedPoint[] {
  if (p.kind === 'patrol') return p.points;
  if (p.kind === 'trade' && p.gate?.via) return [p.home, p.gate.via.entry, p.gate.via.exit, p.away];
  if (p.kind === 'trade' || p.kind === 'shuttle') return [p.home, p.away];
  return [];
}
const manifest = (c: Consignment) => [{ good: c.resource, amount: c.tons }];
export function programmeTape(p: FlightProgramme): Manoeuvre[] {
  if (p.kind === 'escort' || p.kind === 'support')
    return [
      { kind: 'intercept', leader: p.leader },
      { kind: 'meet', leader: p.leader },
      { kind: p.kind === 'support' ? 'transfer' : 'guard', leader: p.leader },
    ];
  if (p.kind === 'patrol') {
    return routeOf({ kind: 'patrol', targets: p.points.map((q) => q.id) }).map((step) => {
      if (step.kind !== 'fly' && step.kind !== 'arrive') throw Error('Invalid patrol route');
      const place = step.kind === 'fly' ? step.to : step.place;
      const port = p.points.find((point) => point.id === place);
      if (!port) throw Error('Unknown patrol waypoint');
      return { kind: step.kind, port };
    });
  }
  if (p.kind === 'trade') {
    const leg = (port: ApprovedPoint): Manoeuvre[] => [
      { kind: 'fly', port },
      { kind: 'arrive', port },
    ];
    const line = (port: ApprovedPoint): Manoeuvre[] => {
      const from = port.id === p.home.id ? p.away : p.home;
      const via = p.gate?.via;
      const entry = via ? (port.id === p.away.id ? via.entry : via.exit) : from;
      const exit = via ? (port.id === p.away.id ? via.exit : via.entry) : port;
      const path: Manoeuvre[] = [];
      if (p.gate) {
        if (from.id !== entry.id) path.push(...leg(entry));
        path.push({ kind: 'gate', port: exit }, ...leg(exit));
      }
      if (!p.gate || exit.id !== port.id) path.push(...leg(port));
      path.push({ kind: 'land', port });
      return path;
    };
    return [
      { kind: 'load', port: p.home, leg: 'out', cargo: p.out },
      ...line(p.away),
      { kind: 'sell', port: p.away },
      { kind: 'buy', port: p.away },
      ...line(p.home),
      { kind: 'unload', port: p.home, leg: 'back', cargo: { ...p.back, floor: 0 } },
      { kind: 'receipts', port: p.home },
      { kind: 'refill', port: p.home },
    ];
  }
  const route = routeOf({
    kind: 'shuttle',
    home: p.home.id,
    destination: p.away.id,
    outbound: manifest(p.out),
    backhaul: p.back ? manifest(p.back) : null,
  });
  const result: Manoeuvre[] = [];
  for (const step of route) {
    const place = step.kind === 'fly' ? step.to : step.place;
    const port = place === p.home.id ? p.home : p.away;
    if (step.kind === 'load' || step.kind === 'unload') {
      const outbound = (step.kind === 'load') === (port === p.home);
      const cargo = outbound ? p.out : p.back;
      if (cargo) result.push({ kind: step.kind, port, cargo, leg: outbound ? 'out' : 'back' });
    } else result.push({ kind: step.kind, port });
  }
  return result;
}

export function currentManoeuvre(r: FlightRecord) {
  const step = programmeTape(r.signature)[r.progress.index];
  if (!step || step.kind !== r.phase) throw Error('Unrecognised flight instruction');
  return step;
}

/** Fold a confirmed service, never an attempt, into the signed tape. */
export function programmeAdvanced(
  r: FlightRecord,
  nowMs: number,
  scale: number,
  lastAction: string,
  changes: Partial<Omit<FlightProgress, 'index' | 'current' | 'previous'>> = {},
  arrival?: number,
): FlightRecord {
  if (r.blocked !== null || r.due === null || r.due !== nowMs) throw Error('Inactive flight instruction');
  if (arrival !== undefined && (!Number.isSafeInteger(arrival) || arrival < nowMs))
    throw Error('Invalid receipt time');
  const route = programmeTape(r.signature);
  const position = r.progress.index;
  currentManoeuvre(r);
  const next = position + 1;
  const end = next === route.length;
  const slips = [...(r.progress.current ?? []), { index: position, at: nowMs, action: lastAction }];
  const updated: FlightRecord = {
    ...r,
    wake: r.wake + 1,
    phase: route[end ? 0 : next]!.kind,
    completed: r.completed + (end ? 1 : 0),
    lastAction,
    lastAt: nowMs,
    due: arrival ?? nowMs,
    blocked: null,
    progress: end
      ? { index: 0, previous: slips }
      : {
          ...r.progress,
          ...changes,
          current: slips,
          index: next,
          startedAt: r.progress.startedAt ?? nowMs,
        },
  };
  if (end) {
    const when = departure(
      { anchorMs: r.anchor, periodDays: r.signature.period, scale },
      Math.max(nowMs, r.anchor, (r.progress.startedAt ?? nowMs) + 1),
      Math.max(0, r.slot),
    );
    updated.slot = when.slot;
    updated.due = when.atMs;
  }
  return updated;
}

export function programmeMatches(
  r: FlightRecord,
  ownerId: string | null,
  issuedTo: string,
  id: string,
  wake: number,
  due: number,
): boolean {
  return ownerId === issuedTo && r.id === id && r.wake === wake && r.due === due && r.blocked === null;
}

/** Free cargo now and crossings still to pay on this loop. This is
 * evaluated again at the actual crossing against the locked inventory. */
export function tollManifest(
  p: Passage,
  progress: FlightProgress | undefined,
  hold: Readonly<Partial<Record<string, number>>>,
) {
  const tape = programmeTape(p),
    index = progress?.index ?? 0;
  const remaining = tape.slice(index).filter((step) => step.kind === 'gate').length;
  const done = (kind: Manoeuvre['kind']) => tape.slice(0, index).some((step) => step.kind === kind);
  const unit = p.gate?.resource;
  let protectedT = 0;
  if (unit) {
    if (done('load') && !done('sell') && unit === p.out.resource) protectedT += p.out.tons;
    if (done('buy') && !done('unload') && unit === p.back.resource) protectedT += progress?.bought ?? 0;
    if (done('sell') && !done('receipts') && unit === 'fuel_cells') protectedT += progress?.cells ?? 0;
  }
  const aboard = unit ? Number(hold[unit] ?? 0) : 0;
  return { remaining, protectedT, spare: Math.max(0, aboard - protectedT) };
}

/** What may pay an unattended bill. A line toll cannot spend the shipment
 * or its proceeds, or take the cargo promised to an upcoming gate. */
export function programmeSpare(
  p: FlightProgramme, progress: FlightProgress, hold: ResourceBundle, payingGate = false,
): ResourceBundle {
  const available = { ...hold };
  const keep = (resource: ResourceId, tons: number) => {
    available[resource] = Math.max(0, (available[resource] ?? 0) - tons);
  };
  if (p.kind !== 'shuttle' && p.kind !== 'trade') return available;
  const done = programmeTape(p).slice(0, progress.index);
  if (p.kind === 'shuttle') {
    for (const step of done) {
      if (step.kind === 'load' && !done.some(s => s.kind === 'unload' && s.leg === step.leg))
        keep(step.cargo.resource, step.cargo.tons);
    }
  } else {
    const past = (kind: Manoeuvre['kind']) => done.some(s => s.kind === kind);
    if (past('load') && !past('sell')) keep(p.out.resource, p.out.tons);
    if (past('buy') && !past('unload')) keep(p.back.resource, progress.bought ?? 0);
    if (past('sell') && !past('receipts')) keep('fuel_cells', progress.cells ?? 0);
    if (!payingGate && p.gate?.resource)
      keep(p.gate.resource, tollManifest(p, progress, hold).remaining * p.gate.tollCap);
  }
  return available;
}
