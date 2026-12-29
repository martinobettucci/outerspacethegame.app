/** @spec docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §10.4 | docs/FLIGHT.md §21 | docs/DAT.md §14.193 | docs/BALANCE_LOG.md Round 86 */
/** @spec docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/FLIGHT.md §8/21 | docs/SCHEMA.md §095 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 | docs/FLIGHT.md §21 | docs/BALANCE_LOG.md Round 25 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §8/9/20/21 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §8.8/10.4 | docs/MANUAL_PLAN.md §5 */
import { fieldFraction } from './combat.js';
import { RAM_SCOOP } from './conversions.js';
import { GAME_DAY_SECONDS } from './constants.js';
import {
  evalJunkAmount, isLiveJunk, JUNK_CELL_PC, JUNK_DECAY_KEEP_PER_DAY, JUNK_LAST_POINT_SHARE, junkCellOf, junkHitHp,
  junkHitLeaves, junkWearHpPerDay,
} from './junk.js';
import { scoopArc, type ScoopArc } from './courseLeg.js';
import { legInstant, type LegBend } from './trip.js';
import { starFieldWearMult } from './passives.js';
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
  /** The ship still stands on the ground. A review then adds the hit of the
   * take-off. The server charges that hit when the ship leaves the ground,
   * so a leg in flight never carries this mark. */
  fromGround?: boolean;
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
  kind: ShieldKind | 'flare' | 'black_hole' | 'debris' | 'takeoff' | 'arrival';
  atMs: number;
  damageHp: number;
  shielded?: boolean;
  /** Arrival only: a day in orbit there, and the hit of a landing there.
   * Neither is part of the cost of the trip. */
  stoppedHpPerDay?: number;
  landingHp?: number;
}
export interface HazardAssessment {
  hp: number;
  sources: CourseHazard[];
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

const served = (drive: number, most: number) => Math.min(Math.max(0, drive), most);

/** Signed HP/day to store with a hull. At the floor only debris still wears.
 * `drive` is the debris wear before its ceiling `most` (junk.ts). */
export function stoppedRate(hp: number, net: number, drive: number, most: number) {
  return hp <= HULL_WEAR_FLOOR_HP && net < 0 ? Math.max(net, -served(drive, most)) || 0 : net;
}

/** Signed HP/day to show: the last hull point wears more slowly. */
export function shownRate(hp: number, net: number, drive: number, most: number) {
  const rate = stoppedRate(hp, net, drive, most);
  return hp <= HULL_WEAR_FLOOR_HP && rate < 0 ? rate * JUNK_LAST_POINT_SHARE : rate;
}

// A field thins by the same fraction every day. Its wear stays at the ceiling
// until the field is thin enough, then follows an exponential with a finite
// total. The other sources stay linear.
const THINNING = -Math.log(JUNK_DECAY_KEEP_PER_DAY);
const levelDays = (drive: number, most: number) => drive > most ? Math.log(drive / most) / THINNING : 0;

/** Debris wear before its ceiling, left after some days in an untouched field. */
export function driveAfter(drive: number, days: number) {
  return Math.max(0, drive) * Math.exp(-THINNING * Math.max(0, days));
}

/** HP that debris takes over some days. */
function ground(drive: number, most: number, days: number) {
  const level = Math.min(days, levelDays(drive, most));
  return level * most + served(drive, most) * -Math.expm1(-THINNING * (days - level)) / THINNING;
}

/** Days for debris to take some HP. Null when the field thins out before. */
function grindDays(drive: number, most: number, hp: number): number | null {
  if (hp <= 0) return 0;
  const level = levelDays(drive, most);
  if (hp <= level * most) return hp / most;
  const share = (hp - level * most) * THINNING / served(drive, most);
  return share < 1 ? level - Math.log1p(-share) / THINNING : null;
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

/** Days until a hull under debris is on its last point. */
function floorDays(hp: number, others: number, drive: number, most: number): number | null {
  const room = hp - Math.min(hp, HULL_WEAR_FLOOR_HP);
  if (!(room > 0)) return 0;
  if (!(others < 0)) return grindDays(drive, most, room);
  return crossing(0, room / -others, t => ground(drive, most, t) - others * t >= room);
}

/** The net rate includes the debris at the start of the interval. No repair
 * meets debris: a workshop serves ships on the ground, which take none. */
const beside = (net: number, drive: number, most: number) => Math.min(0, net + served(drive, most));

/** `net` and `drive` are the rates when the interval starts. The net rate is
 * signed and already includes the debris wear or any workshop repair. Only
 * debris can go below the floor of the tolls, and there it slows down. */
export function stoppedHull(hp: number, net: number, drive: number, most: number, days: number) {
  if (days <= 0) return hp;
  if (!(drive > 0 && most > 0)) {
    return net < 0 ? Math.max(Math.min(hp, HULL_WEAR_FLOOR_HP), hp + net * days) : hp + net * days;
  }
  const lost = debrisLossDays(hp, net, drive, most);
  if (lost !== null && days >= lost) return 0;
  const others = beside(net, drive, most);
  const atFloor = floorDays(hp, others, drive, most);
  if (atFloor === null || days < atFloor) return hp + others * days - ground(drive, most, days);
  return Math.max(0, Math.min(hp, HULL_WEAR_FLOOR_HP)
    - (ground(drive, most, days) - ground(drive, most, atFloor)) * JUNK_LAST_POINT_SHARE);
}

/** Null when the field thins out before it can take the last hull point.
 * Match stoppedHull on both sides of the end of a temporary pull. */
export function debrisLossDays(
  hp: number, net: number, drive: number, most: number, work?: { days: number; wearPerDay: number },
): number | null {
  if (!(net < 0 && drive > 0 && most > 0)) return null;
  if (work && work.days > 0 && work.wearPerDay > 0) {
    const active = net - work.wearPerDay;
    const during = debrisLossDays(hp, active, drive, most);
    if (during !== null && during <= work.days) return during;
    const left = driveAfter(drive, work.days);
    const later = debrisLossDays(stoppedHull(hp, active, drive, most, work.days),
      net + served(drive, most) - served(left, most), left, most);
    return later === null ? null : work.days + later;
  }
  const atFloor = floorDays(hp, beside(net, drive, most), drive, most);
  if (atFloor === null) return null;
  const last = Math.max(0, Math.min(hp, HULL_WEAR_FLOOR_HP));
  return grindDays(drive, most, ground(drive, most, atFloor) + last / JUNK_LAST_POINT_SHARE);
}

/** Price (fromMs, untilMs] on the actual clock. Settle overlapping tolls
 * together up to each impact, so that the order of the hits is the order
 * of the flight and no floor restores a fraction of hull. Times in the sweep are offsets to retain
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
    const massAt = (ms: number) => evalJunkAmount(field.amountT, field.asOfMs ?? startMs, ms, timeScale);
    const add = (kind: 'takeoff' | 'debris' | 'arrival', ms: number) => {
      const source: CourseHazard = { id: field.id, name: 'Debris', kind, atMs: ms, damageHp: 0 };
      result.sources.push(source);
      return source;
    };
    const departure = inside(start, field), arrival = inside(end, field);
    if (departure && leg.fromGround && lo === 0 && isLiveJunk(massAt(startMs))) {
      const source = add('takeoff', startMs);
      if (!immune) edges.push({ offset: 0, source, action: 'hit', impact: junkHitHp(massAt(startMs), hull.accessories) });
    }
    if (departure && !arrival) continue;
    const atMs = arrival ? endMs : debrisPassage(leg, field);
    if (atMs == null || atMs < (field.asOfMs ?? startMs) || atMs - startMs > hi || atMs - startMs <= lo) continue;
    const tons = massAt(atMs);
    if (!isLiveJunk(tons)) continue;
    const source = add(arrival ? 'arrival' : 'debris', atMs);
    if (immune) continue;
    const hit = junkHitHp(tons, hull.accessories);
    if (arrival) {
      source.stoppedHpPerDay = junkWearHpPerDay(tons, hull.accessories);
      source.landingHp = hit;
    } else edges.push({ offset: atMs - startMs, source, action: 'hit', impact: hit });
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
      const left = junkHitLeaves(result.hp, edge.impact!);
      edge.source.damageHp = result.hp - left;
      result.hp = left;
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
