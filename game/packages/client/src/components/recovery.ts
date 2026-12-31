/** @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 | docs/DESIGN_SYSTEM_APP.md §14.235 | docs/MANUAL_PLAN.md §10.212 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §4.2 | docs/DESIGN_SYSTEM_APP.md §14.106 | docs/MANUAL_PLAN.md §10.90 */
/** @spec docs/BACKLOG.md#O1-67 | docs/GAME_BOOK.md §22 | docs/FLIGHT.md §§13, §15, §22 | docs/DAT.md §14.83 | docs/DESIGN_SYSTEM.md §§7, §9 | docs/DESIGN_SYSTEM_APP.md §14.100, §14.106 | docs/MANUAL_PLAN.md §10.82, §10.90 | docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2, §8.8 */
/** @spec docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
/** @spec docs/BACKLOG.md#O2-16 | docs/FLIGHT.md §15 | docs/DESIGN_SYSTEM_APP.md §14.31 | docs/MANUAL_PLAN.md §10.9 | docs/OVERHAUL.md §O6.16 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §12/§13 | docs/GAME_BOOK.md §6/22 | docs/DESIGN_GUIDE.md §3.5/8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.13/14.28–14.29 | docs/MANUAL_PLAN.md §10.7 | docs/OVERHAUL.md §O6.16 */
import { gameNow } from '../hooks/devClock';
import {
  HULLS,
  claimInReach,
  crewMeals,
  crewNeeds,
  crewSize,
  mealDays,
  survivalCapacityMult,
  survivalDrainMult,
  fleeAlarmFraction,
  SURVIVAL_ALARM_FRACTION,
  junkCellOf,
  ALL_RESOURCE_IDS, cargoIntake,
  type HullCategory,
  type HullSize,
} from '@atg/shared';
import { crewNeedKeys, firstLossDays, shipOutlook } from '../watch/crewReserves';
import type { ShipView, DerelictView, JunkFieldView } from '../api';

export type Signal = { kind: 'wreck' | 'junk'; id: string };
export type RecoveryMark =
  | (Signal & { kind: 'wreck'; point: DerelictView })
  | (Signal & { kind: 'junk'; point: JunkFieldView });

export function recoveryMark(
  last: Signal | null,
  hulls: DerelictView[],
  scrap: JunkFieldView[],
): RecoveryMark | null {
  if (last?.kind === 'wreck') {
    const point = hulls.find((h) => h.id === last.id);
    return point ? { point, id: point.id, kind: 'wreck' } : null;
  }
  if (last?.kind === 'junk') {
    const point = scrap.find((f) => f.id === last.id);
    return point ? { point, id: point.id, kind: 'junk' } : null;
  }
  return null;
}

export function sameCell(a: { x: number; y: number }, b: { x: number; y: number }) {
  return junkCellOf(a.x) === junkCellOf(b.x) && junkCellOf(a.y) === junkCellOf(b.y);
}

/** A survey can propose a ship. Only the flight and recovery services
 * authorize a change of state. Never borrow the position of a carrier. */
export function recoveryCraft(mark: RecoveryMark, fleet: ShipView[]) {
  const point = mark.point;
  const list = fleet
    .filter(
      (s) =>
        (mark.kind === 'wreck' ? s.claimRig : s.junkCollector) &&
        ['docked', 'idle', 'hovering', 'stranded'].includes(s.status) &&
        !s.followShipId &&
        !s.mission &&
        (!s.claimingTargetId || s.claimingTargetId === mark.id),
    )
    .map((ship) => {
      const distance = Math.hypot(ship.x - point.x, ship.y - point.y);
      const here = mark.kind === 'wreck' ? claimInReach(ship, point) : sameCell(ship, point);
      return {
        ship,
        distance,
        here,
        // A stranded rig needs tank service first. A ship in port at
        // the location must undock before it can work the site.
        available: ship.status !== 'stranded' && (here ? ship.status !== 'docked' : ship.crewCount > 0),
        bearing: ((Math.atan2(point.x - ship.x, ship.y - point.y) * 180) / Math.PI + 360) % 360,
      };
    });
  list.sort(
    (a, b) =>
      Number(b.available) - Number(a.available) ||
      Number(b.here) - Number(a.here) ||
      a.distance - b.distance ||
      a.ship.id.localeCompare(b.ship.id),
  );
  return list[0];
}

/** Why a ship cannot leave for a debris field now. */
export type HoldReason = 'flight' | 'escort' | 'stored' | 'fuel' | 'crew' | 'undock' | 'claim';
export interface DebrisCraft {
  ship: ShipView;
  collector: boolean;
  fits?: boolean;
  distance: number;
  /** Already in the cell of the field. */
  here: boolean;
  reason?: HoldReason;
}

/** Ships that a captain can send to a debris field. For loose cargo
 * prefer room in the cell. For fragments prefer a collector. A ship that cannot leave keeps its row and says why.
 * The course review and the server still decide.
 * @spec docs/BACKLOG.md#O1-67 | docs/FLIGHT.md §§13, 15, 22 | docs/DESIGN_SYSTEM_APP.md §14.100 */
export function debrisCraft(field: Pick<JunkFieldView, 'x' | 'y' | 'floating'>, fleet: readonly ShipView[]): DebrisCraft[] {
  return fleet
    .filter((s) => s.junkCollector || !['personal', 'probe'].includes(s.hullCategory))
    .map((ship) => {
      const here = sameCell(ship, field);
      const reason: HoldReason | undefined =
        ship.mission || ship.status === 'transit'
          ? 'flight'
          : ship.followShipId
            ? 'escort'
            : ship.status === 'warehoused'
              ? 'stored'
              : ship.status === 'stranded'
                ? 'fuel'
                : ship.claimingTargetId
                  ? 'claim'
                  : here
                    ? ship.status === 'docked'
                      ? 'undock'
                      : undefined
                    : ship.crewCount > 0
                      ? undefined
                      : 'crew';
      return {
        ship,
        collector: !!ship.junkCollector,
        fits: field.floating && ALL_RESOURCE_IDS.some(key =>
          !!ship.cargo && cargoIntake(key, field.floating![key] ?? 0, ship) > 0),
        distance: Math.hypot(ship.x - field.x, ship.y - field.y),
        here,
        reason,
      };
    })
    .sort(
      (a, b) =>
        Number(b.fits && b.here && !b.reason) - Number(a.fits && a.here && !a.reason) ||
        Number(!!b.fits) - Number(!!a.fits) ||
        Number(b.collector) - Number(a.collector) ||
        Number(!!a.reason) - Number(!!b.reason) ||
        a.distance - b.distance ||
        (a.ship.id < b.ship.id ? -1 : 1),
    );
}

type ClaimFleet = readonly Pick<ShipView, 'id' | 'claimingTargetId'>[];

/** `targets` maps a wreck to null once a fleet reading has shown the claim,
 * or to its deadline while only the signature is known. */
export interface ClaimWatch {
  fleet: ClaimFleet;
  targets: ReadonlyMap<string, number | null>;
  withdrawn?: ReadonlySet<string>;
}

export function signClaim(watch: ClaimWatch, id: string, untilMs: number): ClaimWatch {
  return {
    ...watch,
    targets: new Map(watch.targets).set(id, untilMs),
    withdrawn: new Set([...watch.withdrawn ?? []].filter(w => w !== id)),
  };
}

/** The captain already knows. An older reading must not revive the watch. */
export function withdrawClaim(watch: ClaimWatch, id: string): ClaimWatch {
  return {
    ...watch,
    targets: new Map([...watch.targets].filter(([w]) => w !== id)),
    withdrawn: new Set(watch.withdrawn).add(id),
  };
}

/** A refreshed chart is not evidence that an order ended. Compare only
 * successive fleet readings, including a fast win between two polls. A
 * reading that left before the signature proves nothing either. */
export function observeClaims(previous: ClaimWatch, fleet: ClaimFleet, nowMs = gameNow()) {
  const ended: { id: string; recovered: boolean }[] = [];
  if (previous.fleet === fleet) return { state: previous, ended };
  const active = new Set(fleet.flatMap(s => s.claimingTargetId ? [s.claimingTargetId] : []));
  const withdrawn = new Set([...previous.withdrawn ?? []].filter(id => active.has(id)));
  const targets = new Map<string, number | null>();
  for (const id of active) if (!withdrawn.has(id)) targets.set(id, null);
  for (const [id, until] of previous.targets) {
    if (active.has(id)) continue;
    const recovered = fleet.some(s => s.id === id);
    if (recovered || until === null || nowMs >= until) ended.push({ id, recovered });
    else targets.set(id, until);
  }
  const state: ClaimWatch = { fleet, targets, withdrawn };
  return { state, ended };
}

/** Full identifiers authorize commands. Short codes label observed contacts. */
export function recoveryChoices(
  wrecks: readonly DerelictView[],
  ship: Pick<ShipView, 'x' | 'y'>,
  reviewed: string | null,
) {
  return wrecks
    .map((w) => ({ w, d: Math.hypot(w.x - ship.x, w.y - ship.y), reviewed: w.id === reviewed }))
    .filter((o) => claimInReach(ship, o.w))
    .sort((a, b) => Number(b.reviewed) - Number(a.reviewed) || a.d - b.d || a.w.id.localeCompare(b.w.id));
}
/** Short names engraved on the tubes of the rack. */
export const tubeNames = {
  en: { food: 'FOOD', water: 'H2O', oxygen: 'O2', cells: 'CELL' },
  fr: { food: 'VIVRES', water: 'H2O', oxygen: 'O2', cells: 'PILES' },
} as const;
/** Reserves against the rated days of the hull, for the people aboard. */
export function pressure(
  s: Pick<ShipView, 'crewPeople' | 'hullCategory' | 'hullSize' | 'survival' | 'accessories'>,
) {
  const hull = HULLS[(s.hullCategory + '_' + s.hullSize) as `${HullCategory}_${HullSize}`];
  if (!hull || !crewSize(s.crewPeople)) return null;
  const rated = hull.survivalCrewDays * survivalCapacityMult(s.accessories);
  const nominal = rated / survivalDrainMult(s.accessories);
  if (!(nominal > 0)) return null;
  const threshold = fleeAlarmFraction(s.accessories, SURVIVAL_ALARM_FRACTION);
  const outlook = shipOutlook(s);
  const days = firstLossDays(outlook, s.crewPeople) ?? 0;
  const full = crewNeeds(s.crewPeople, rated);
  return {
    // The three foods are one tube, filled in days of real meals.
    reserves: crewNeedKeys(s.crewPeople).map((key) => {
      if (key === 'food') return { key, fill: mealDays(s.survival, crewMeals(s.crewPeople)) / rated };
      const stock = s.survival[key];
      return { key, fill: stock == null ? null : stock / full[key] };
    }),
    outlook,
    days,
    nominal,
    extra: Math.max(0, days - nominal),
    alarm: nominal * threshold,
    threshold,
  };
}
