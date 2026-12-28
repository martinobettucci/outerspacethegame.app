/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 | docs/BALANCE_LOG.md Rounds 32, 74–76 */
import { pacesAfter, planTrip, type TripPace } from './trip.js';
import { worldsOnLine, type LinePoint } from './balance/worldsOnLine.js';
import { hoverDrainMult } from './passives.js';
import { hoverIdleFuelUPerDay } from './ships.js';
import type { ResourceId } from './resources.js';

/** [TUNE] A straight leg meets a world on either rim. */
export const LINE_RADIUS_PC = 1;
export const LINE_STOP_DAYS = 1;
export const LINE_SPARE_DAYS = 1;

export interface LineToll {
  resource: ResourceId;
  tons: number;
}

export interface LineWorld extends LinePoint {
  id: string;
  name: string;
  /** Omitted when this captain is exempt. */
  toll?: LineToll;
}

export function lineMeetings<T extends LinePoint & { id: string }>(
  from: LinePoint, to: LinePoint, worlds: readonly T[], served: readonly string[] = [],
) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const seen = new Set(served);
  return worldsOnLine(from, to, worlds, LINE_RADIUS_PC).flatMap(world => {
    if (seen.has(world.id)) return [];
    seen.add(world.id);
    const share = ((world.x - from.x) * dx + (world.y - from.y) * dy) / (dx * dx + dy * dy);
    return [{ world, share }];
  });
}

/** Only a visible, surviving planet can contribute to a review. */
export function chartStops(
  start: LinePoint, end: LinePoint,
  chart: readonly (LineWorld & { bodyType: string; owned?: boolean; annihilated?: boolean; lineToll?: LineToll })[],
): LineWorld[] {
  return lineMeetings(start, end, chart.filter(b => b.bodyType === 'planet' && !b.annihilated))
    .map(({ world: { id, name, x, y, owned, lineToll } }) =>
      ({ id, name, x, y, ...(lineToll && !owned && { toll: lineToll }) }));
}

export function lineHoverFuel(hull: {
  hullCategory: string; hullSize?: string | null; probeLevel?: number | null; accessories?: readonly string[] | null;
}) {
  return hoverIdleFuelUPerDay(hull.hullCategory, hull.hullSize ?? null, hull.probeLevel ?? undefined)
    * hoverDrainMult(hull.accessories ?? []);
}

/** Time actually moving. A primer expires on the clock, even while the hull
 * hovers. Shares are the successive projections on the remaining segment. */
export function lineFlyingDays(pc: number, paces: readonly TripPace[], shares: readonly number[]) {
  if (paces.length === 1 || !shares.length) return planTrip(pc, paces).days;
  let previous = 0, flying = 0, elapsed = 0;
  for (const share of [...shares, 1]) {
    const stretch = planTrip(pc * (share - previous), pacesAfter(paces, elapsed)).days;
    flying += stretch;
    elapsed += stretch + LINE_STOP_DAYS;
    previous = share;
  }
  return flying;
}

/** Use the worlds already in sight only. Pack one day beyond the planned arrival. */
export function lineReserves(flyingDays: number, count: number, hoverPerDay: number) {
  const days = count * LINE_STOP_DAYS;
  return { days, hover: hoverPerDay * days, spareHover: hoverPerDay * LINE_SPARE_DAYS, packDays: flyingDays + days + LINE_SPARE_DAYS };
}

/** A surprise consumes time but the compulsory watch draws no crew stores.
 * Time after that watch, including a wait for orders, is ordinary hover. */
export function lineStoresClosed(held: { surprise: boolean; until: number } | null | undefined, now: number) {
  return !!held?.surprise && now < held.until;
}

export type LineDelay = 'day' | 'toll' | 'fleet' | 'battle' | 'fuel' | 'stores' | 'orders' | 'busy';
export interface LineEnd extends LinePoint {
  id?: string;
  name?: string;
}

/** The owner's view. No private survey, future event or invisible destination label. */
export interface LineJourney {
  from: LineEnd;
  to: LineEnd;
  stops: LineWorld[];
  /** Earliest arrival including known compulsory days. Waiting for orders has no ETA. */
  arrival: number | null;
  free: boolean;
  held?: {
    ticket: string;
    world: LineWorld;
    until: number;
    surprise: boolean;
    reason: LineDelay;
    extended: boolean;
    returning: boolean;
    paid: boolean;
    together: boolean;
    onwardFuel: number;
    returnFuel: number;
  };
}

export type LineOrder = { ticket: string } & (
  | { action: 'pay'; price: LineToll; fuel?: import('./fuelPayment.js').FuelSignature }
  | { action: 'wait' | 'continue' | 'return' | 'release' }
);
