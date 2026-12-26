/** @spec docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/FLIGHT.md §8/20 | docs/SCHEMA.md §095 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-25 | docs/FLIGHT.md §8/12/20 | docs/DESIGN_GUIDE.md §9.1 | docs/MANUAL_PLAN.md §5 */
import type { Plot } from './orbitals.js';
import { activeFuelSlot, FUEL_ORDER_DEFAULT } from './ships.js';
import type { LegBend } from './trip.js';
import { segmentCircleCrossingPc } from './wear.js';

export const MIN_FLIGHT_PC = 0.5;
type Tank = Record<string, number>;
export interface FuelDraw {
  grade: string;
  units: number;
}

/** Owner's statement. No field locations or future crossings leave the server. */
export interface FlightPayment {
  id: string;
  draws: FuelDraw[];
  /** Changes of speed on the way. Absent when the leg is flown at one speed. */
  bends?: LegBend[];
  scoop?: { grade: string; unearned: number; limit: number };
}

export interface FlightTurn extends Plot {
  returned: Tank;
}

export interface ScoopArc {
  from: number;
  to: number;
  units: number;
}

const fraction = (value: number) => Math.min(1, Math.max(0, value));

export function legPoint(start: Plot, end: Plot, progress: number): Plot {
  const t = fraction(progress);
  return { x: start.x + (end.x - start.x) * t, y: start.y + (end.y - start.y) * t };
}

/** Use the same length as the hull toll. The chord is centred on the
 * projected star, unless clipped by the start or end of the leg. */
export function scoopArc(
  start: Plot, end: Plot, star: Plot, radius: number, unitsPerPc: number,
): ScoopArc | null {
  const pc = segmentCircleCrossingPc(start.x, start.y, end.x, end.y, star.x, star.y, radius);
  if (!(radius > 0 && pc > 0 && unitsPerPc > 0)) return null;
  const dx = end.x - start.x, dy = end.y - start.y;
  const centre = ((star.x - start.x) * dx + (star.y - start.y) * dy) / (dx * dx + dy * dy);
  const span = fraction(pc / Math.hypot(dx, dy));
  const from = Math.max(0, Math.min(1 - span, centre - span / 2));
  const to = from + span;
  return to > from ? { from, to, units: pc * unitsPerPc } : null;
}

/** The server keeps field intervals private and publishes only this balance. */
export function unearnedPickup(credited: number, arcs: readonly ScoopArc[], progress: number): number {
  const earned = arcs.reduce((sum, arc) =>
    sum + arc.units * fraction((progress - arc.from) / (arc.to - arc.from)), 0);
  return Math.max(0, credited - earned);
}

/** Pay once and keep the exact debit sequence, including fractional compartments. */
export function prepayBurn(
  tank: Tank, engine: string | null, selector: readonly string[] | null, units: number,
): { fuel: Tank; draws: FuelDraw[] } | null {
  if (!Number.isFinite(units) || units < 0) return null;
  const fuel = { ...tank };
  const draws: FuelDraw[] = [];
  const order = engine ? [engine] : new Set([
    activeFuelSlot(tank, selector), ...(selector ?? []), ...FUEL_ORDER_DEFAULT, ...Object.keys(tank),
  ]);
  let left = units;
  for (const grade of order) {
    if (left <= 0) break;
    const available = fuel[grade] ?? 0;
    if (!(available > 0) || !Number.isFinite(available)) continue;
    const debit = Math.min(available, left);
    draws.push({ grade, units: debit });
    fuel[grade] = available - debit;
    left -= debit;
  }
  const rounding = Number.EPSILON * units * (draws.length + 1);
  return left > rounding ? null : { fuel, draws };
}

/** Distance consumes the front of the recorded sequence. Reordering the
 * selector, changing loads or losing a boost cannot reprice that burn. */
export function returnUnflown(
  tank: Tank, draws: readonly FuelDraw[], progress: number, scoop?: FlightPayment['scoop'],
): { fuel: Tank; returned: Tank } {
  const fuel = { ...tank }, returned: Tank = {};
  if (progress >= 1) return { fuel, returned };
  let spent = fraction(progress) * draws.reduce((total, d) => total + d.units, 0);
  for (const { grade, units } of draws) {
    const used = Math.min(spent, units);
    spent -= used;
    if (units <= used) continue;
    const credit = units - used;
    returned[grade] = (returned[grade] ?? 0) + credit;
    fuel[grade] = (fuel[grade] ?? 0) + credit;
  }
  // The old collection estimate is an advance, never extra range for a turn.
  if (scoop) {
    const { grade, unearned, limit } = scoop;
    fuel[grade] = Math.min(limit, Math.max(0, (fuel[grade] ?? 0) - unearned));
  }
  return { fuel, returned };
}
