/** @spec docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/FLIGHT.md §8/21 | docs/SCHEMA.md §095 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 | docs/FLIGHT.md §21 | docs/BALANCE_LOG.md Round 25 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §8/9/20/21 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §8.8/10.4 | docs/MANUAL_PLAN.md §5 */
import { fieldFraction } from './combat.js';
import { RAM_SCOOP } from './conversions.js';
import { GAME_DAY_SECONDS } from './constants.js';
import {
  evalJunkAmount, JUNK_CELL_PC, JUNK_DECAY_KEEP_PER_DAY, JUNK_FIELD_EPSILON_T, JUNK_IMPACT_HP_PER_T, junkCellOf, junkHazardHpPerDay,
} from './junk.js';
import { scoopArc, type ScoopArc } from './courseLeg.js';
import { legInstant, type LegBend } from './trip.js';
import { junkDamageMult, starFieldWearMult } from './passives.js';
import {
  HAZARD_RADIUS_PC, HULL_WEAR_FLOOR_HP, HULL_WEAR_FRACTION_PER_DAY,
  segmentCircleSpan, shieldForStarField, type ShieldKind,
} from './wear.js';

type Point = { x: number; y: number };
export interface HazardLeg {
  start: Point;
  end: Point;
  startMs: number;
  endMs: number;
  timeScale: number;
  /** Changes of speed on the way, on the same clock as startMs. */
  bends?: readonly LegBend[];
}
export interface HazardHull {
  hp: number;
  maxHp: number;
  shields: Partial<Record<ShieldKind, boolean>>;
  accessories: readonly string[];
  /** Effect of the engine on the climate field of a star. Radio zones ignore it. */
  fieldWear?: number;
}
export interface HazardBody extends Point {
  id: string;
  bodyType: string;
  name: string;
  starFuelType: string | null;
  starFieldPc: number | null;
  flaring: boolean;
  /** Server only. A review sees only the present warning bit. */
  flareAtMs?: number;
}
export interface HazardField extends Point {
  id: string;
  amountT: number;
  /** A chart observation is already evaluated at the time of review. */
  asOfMs?: number;
}
export interface CourseHazard {
  id: string;
  name: string;
  kind: ShieldKind | 'flare' | 'black_hole' | 'debris' | 'departure' | 'arrival';
  atMs: number;
  damageHp: number;
  shielded?: boolean;
  stoppedHpPerDay?: number;
}
export interface HazardAssessment {
  hp: number;
  sources: CourseHazard[];
  destroyedAtMs?: number;
}

const inside = (a: Point, b: Point) =>
  junkCellOf(a.x) === junkCellOf(b.x) && junkCellOf(a.y) === junkCellOf(b.y);

/** Milliseconds after departure at which a share of the leg is flown. */
function legClock({ startMs, endMs, bends = [] }: HazardLeg) {
  const turns = bends.map(b => ({ atMs: b.atMs - startMs, share: b.share }));
  return (share: number) => legInstant(0, endMs - startMs, share, turns);
}

/** Clip the whole course, even when settling only an interval. An endpoint
 * cell belongs to station keeping. At a high edge a reverse flight may
 * enter the adjacent cell immediately without having started in it. */
export function debrisPassage(leg: HazardLeg, field: Point): number | null {
  if (leg.endMs <= leg.startMs || inside(leg.start, field) || inside(leg.end, field)) return null;
  const f = fieldFraction(leg.start, leg.end, field, JUNK_CELL_PC);
  return f === null ? null : Math.max(leg.startMs + 1, Math.ceil(leg.startMs + legClock(leg)(f)));
}

/** Signed instantaneous HP/day, including any served repair. */
export function stoppedRate(hp: number, net: number, kinetic: number) {
  return hp <= HULL_WEAR_FLOOR_HP && net < 0 ? Math.max(net, -Math.max(0, kinetic)) || 0 : net;
}

// A field thins by the same fraction every day, so its wear is an
// exponential with a finite total. The other sources stay linear.
const THINNING = -Math.log(JUNK_DECAY_KEEP_PER_DAY);
const ground = (kinetic: number, days: number) => kinetic * -Math.expm1(-THINNING * days) / THINNING;

/** Debris HP/day left after some days in an untouched field. */
export function kineticAfter(kinetic: number, days: number) {
  return Math.max(0, kinetic) * Math.exp(-THINNING * Math.max(0, days));
}

/** Bisect a monotone crossing. low is before it and high at or after it. */
function crossing(low: number, high: number, passed: (days: number) => boolean) {
  for (let n = 0; n < 80; n++) {
    const mid = (low + high) / 2;
    if (mid === low || mid === high) break;
    if (passed(mid)) high = mid;
    else low = mid;
  }
  return high;
}

/** Days until a losing toll meets the floor, debris included. */
function floorDays(hp: number, others: number, kinetic: number) {
  const room = hp - Math.min(hp, HULL_WEAR_FLOOR_HP);
  if (!(room > 0)) return 0;
  const alone = room / -others;
  return kinetic > 0 ? crossing(0, alone, t => ground(kinetic, t) - others * t >= room) : alone;
}

/** Net and kinetic are the rates when the interval starts. The net rate is
 * signed and already includes the kinetic part and any workshop repair.
 * Only debris can continue below the toll floor, and only with the mass
 * that is left in the field. */
export function stoppedHull(hp: number, net: number, kinetic: number, days: number) {
  if (days <= 0) return hp;
  const k = Math.max(0, kinetic), others = net + k;
  const lost = debrisLossDays(hp, net, k);
  if (lost !== null && days >= lost) return 0;
  if (others >= 0) return hp + others * days - ground(k, days);
  const atFloor = floorDays(hp, others, k);
  if (days < atFloor) return hp + others * days - ground(k, days);
  return Math.max(0, Math.min(hp, HULL_WEAR_FLOOR_HP) - (ground(k, days) - ground(k, atFloor)));
}

/** Null when the field thins out before it can take the last hull point.
 * Match stoppedHull on both sides of the end of a temporary pull. */
export function debrisLossDays(
  hp: number, net: number, kinetic: number, work?: { days: number; wearPerDay: number },
): number | null {
  if (work && work.days > 0 && work.wearPerDay > 0) {
    const active = net - work.wearPerDay;
    const during = debrisLossDays(hp, active, kinetic);
    if (during !== null && during <= work.days) return during;
    const left = kineticAfter(kinetic, work.days);
    const later = debrisLossDays(stoppedHull(hp, active, kinetic, work.days), net + kinetic - left, left);
    return later === null ? null : work.days + later;
  }
  if (!(net < 0 && kinetic > 0)) return null;
  const others = net + kinetic;
  if (others > 0) {
    // A repair that outlasts the field. The hull is lowest when both match.
    const lowest = Math.log(kinetic / others) / THINNING;
    const spent = (t: number) => hp + others * t - ground(kinetic, t) <= 0;
    return spent(lowest) ? crossing(0, lowest, spent) : null;
  }
  const atFloor = others < 0 ? floorDays(hp, others, kinetic) : 0;
  const due = others < 0 ? Math.min(hp, HULL_WEAR_FLOOR_HP) + ground(kinetic, atFloor) : hp;
  const share = due * THINNING / kinetic;
  return share < 1 ? -Math.log1p(-share) / THINNING : null;
}

/** Days until a repair has filled the hull, while the debris thins out. */
export function repairedDays(hp: number, maxHp: number, net: number, kinetic: number): number | null {
  const k = Math.max(0, kinetic), others = net + k;
  if (!(others > 0) || debrisLossDays(hp, net, k) !== null) return null;
  if (!k) return Math.max(0, maxHp - hp) / others;
  const lowest = Math.max(0, Math.log(k / others) / THINNING);
  return crossing(lowest, Math.max(lowest, (maxHp - hp + k / THINNING) / others),
    t => hp + others * t - ground(k, t) >= maxHp);
}

/** Price (fromMs, untilMs] on the actual clock. Settle overlapping tolls
 * together up to each impact, so that the floor can never absorb a hit
 * or restore a fraction of hull. Times in the sweep are offsets to retain
 * precision for small chords far from the epoch. */
export function assessHazards(
  leg: HazardLeg, hull: HazardHull, bodies: readonly HazardBody[], fields: readonly HazardField[],
  fromMs = leg.startMs, untilMs = leg.endMs,
): HazardAssessment {
  const { start, end, startMs, endMs, timeScale } = leg;
  const duration = endMs - startMs;
  const at = legClock(leg);
  const lo = Math.max(0, fromMs - startMs), hi = Math.min(duration, untilMs - startMs);
  const result: HazardAssessment = { hp: hull.hp, sources: [] };
  if (hi <= lo || (start.x === end.x && start.y === end.y)) return result;
  const immune = hull.maxHp <= 0;
  const dayMs = GAME_DAY_SECONDS * 1000 / timeScale;
  const daily = hull.maxHp * HULL_WEAR_FRACTION_PER_DAY * starFieldWearMult(hull.accessories);
  const plating = junkDamageMult(hull.accessories);
  const fieldWear = hull.fieldWear ?? 1;
  const weight = (source: CourseHazard) => source.kind === 'flare' || source.kind === 'black_hole' ? 1 : fieldWear;
  type Edge = { offset: number; source: CourseHazard; action: 'start' | 'stop' | 'hit'; impact?: number };
  const edges: Edge[] = [];

  function disc(body: HazardBody, kind: ShieldKind | 'flare' | 'black_hole', radius: number, since = startMs) {
    const span = segmentCircleSpan(start.x, start.y, end.x, end.y, body.x, body.y, radius);
    if (!span) return;
    const enter = Math.max(lo, at(span.entry), since - startMs);
    const leave = Math.min(hi, at(span.exit));
    if (enter >= leave) return;
    const shield = kind === 'flare' || kind === 'black_hole' ? 'radio' : kind;
    const source = {
      id: body.id, name: body.name, kind, atMs: startMs + enter, damageHp: 0, shielded: !!hull.shields[shield],
    };
    result.sources.push(source);
    if (!immune && !source.shielded) edges.push(
      { offset: enter, source, action: 'start' }, { offset: leave, source, action: 'stop' },
    );
  }
  for (const body of bodies) {
    if (body.bodyType === 'black_hole') disc(body, 'black_hole', HAZARD_RADIUS_PC);
    if (body.bodyType !== 'star') continue;
    const kind = shieldForStarField(body.starFuelType);
    if (kind) disc(body, kind, body.starFieldPc ?? 0);
    if (body.flaring) disc(body, 'flare', HAZARD_RADIUS_PC, body.flareAtMs);
  }
  for (const field of fields) {
    const departure = inside(start, field);
    const arrival = inside(end, field);
    const atMs = arrival ? endMs : departure ? startMs : debrisPassage(leg, field);
    if (atMs == null || atMs < (field.asOfMs ?? startMs) || atMs - startMs > hi ||
        (departure ? lo > 0 : atMs - startMs <= lo)) continue;
    const tons = evalJunkAmount(field.amountT, field.asOfMs ?? startMs, atMs, timeScale);
    if (tons <= JUNK_FIELD_EPSILON_T) continue;
    const source: CourseHazard = {
      id: field.id, name: 'Debris', kind: arrival ? 'arrival' : departure ? 'departure' : 'debris',
      atMs, damageHp: 0,
    };
    result.sources.push(source);
    if (immune) continue;
    if (arrival || departure) source.stoppedHpPerDay = junkHazardHpPerDay(tons) * plating;
    else edges.push({ offset: atMs - startMs, source, action: 'hit', impact: tons * JUNK_IMPACT_HP_PER_T * plating });
  }

  result.sources.sort((a, b) => a.atMs - b.atMs);
  edges.sort((a, b) => a.offset - b.offset);
  const active = new Set<CourseHazard>();
  let last = lo;
  for (const edge of edges) {
    if (active.size && edge.offset > last) {
      const room = Math.max(0, result.hp - HULL_WEAR_FLOOR_HP);
      const total = [...active].reduce((sum, source) => sum + weight(source), 0);
      const lost = Math.min(room, (edge.offset - last) / dayMs * daily * total);
      result.hp -= lost;
      for (const source of active) source.damageHp += lost * weight(source) / total;
    }
    last = edge.offset;
    if (edge.action === 'start') active.add(edge.source);
    else if (edge.action === 'stop') active.delete(edge.source);
    else {
      edge.source.damageHp = Math.min(result.hp, edge.impact!);
      result.hp -= edge.source.damageHp;
      if (result.hp <= 0) {
        result.destroyedAtMs = edge.source.atMs;
        break;
      }
    }
  }
  return result;
}

/** The scoop is a separate launch charge. It measures the matching
 * chord in parsecs, whereas climate wear measures time. */
export function scoopAlong(
  start: Point, end: Point, bodies: readonly HazardBody[],
  fit: { engineType: string | null; runPct: number; enhanced: boolean },
) {
  const arcs: ScoopArc[] = [];
  const unitsPerPc = RAM_SCOOP.fuelUPerPcAt100 * (fit.runPct / 100);
  if (fit.engineType) {
    for (const body of bodies) {
      if (body.bodyType !== 'star' || body.starFuelType !== fit.engineType) continue;
      const arc = scoopArc(start, end, body, body.starFieldPc ?? 0, unitsPerPc);
      if (arc) arcs.push(arc);
    }
  }
  const pc = arcs.reduce((sum, arc) => sum + arc.to - arc.from, 0) * Math.hypot(end.x - start.x, end.y - start.y);
  return {
    arcs, fuel: arcs.reduce((sum, arc) => sum + arc.units, 0),
    wear: pc * RAM_SCOOP.wearHpPerPc * (fit.enhanced ? RAM_SCOOP.wearMultEnhanced : RAM_SCOOP.wearMult),
  };
}
