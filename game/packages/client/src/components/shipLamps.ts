/** @spec docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/FLIGHT.md §21 | docs/DAT.md §14.193 | docs/DESIGN_SYSTEM.md §§1.5, 6–9 | docs/DESIGN_SYSTEM_APP.md §14.195 | docs/MANUAL_PLAN.md §10.173 */
/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/DESIGN_SYSTEM_APP.md §14.106 | docs/MANUAL_PLAN.md §10.90 */
/** @spec docs/BACKLOG.md#O1-63 | docs/DESIGN_SYSTEM_APP.md §14.5 | docs/DESIGN_SYSTEM.md §7 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-89 | docs/DESIGN_SYSTEM_APP.md §14.5 */
import { debrisLossDays, FOOD_RESOURCES, junkWearMost, totalFuelUnits } from '@atg/shared';
import type { ShipView } from '../api';
import type { Bank } from '../i18n/banks';
import { pressure } from './recovery';

/** `urgent` asks for a decision. `active` marks work that continues on its own. */
export type Lamp = 'urgent' | 'active';
/** The ship fields a lamp reads. */
export type LampReading = Pick<
  ShipView,
  | 'hullCategory' | 'hullSize' | 'status' | 'custody' | 'hull' | 'fuel' | 'tankU' | 'crewPeople' | 'survival'
  | 'accessories' | 'anchoredProbeId' | 'retrievesAt' | 'installingItem' | 'establishesAt' | 'noxWork'
  | 'claimingTargetId' | 'harvestingStarId' | 'transfer' | 'morphingShield' | 'conversions' | 'crusader'
>;

/** The gauges of the Flight tab and its lamp turn amber at the same reading. */
export const lowGauge = (amount: number, max: number) => max > 0 && amount < max / 4;

function reservesLow(ship: LampReading) {
  const rack = pressure(ship);
  return !!rack && rack.days <= rack.alarm;
}

function carrierStarved({ crusader }: LampReading) {
  if (!crusader?.pop) return false;
  const { children, actives, seniors } = crusader.pop;
  if (children + actives + seniors <= 0) return false;
  const { stock } = crusader;
  return !(stock.oxygen! > 0) || !(stock.water! > 0) || !FOOD_RESOURCES.some((key) => (stock[key] ?? 0) > 0);
}

/** One lamp at most for each family of orders. Work that waits on a condition,
 * such as an armed standing order, is not in progress and stays dark. */
export function shipLamps(ship: LampReading, programme?: { blocked?: unknown }): Partial<Record<Bank, Lamp>> {
  // Debris only asks for a decision when the field can outlast the hull.
  const debris = debrisLossDays(ship.hull.hp, -ship.hull.wearPerDay, ship.hull.kineticPerDay ?? 0,
    junkWearMost(ship.accessories)) !== null;
  const flying = ship.status === 'transit';
  const machines = Object.values(ship.conversions);
  const lamp = (urgent: boolean, active: boolean): Lamp | undefined =>
    urgent ? 'urgent' : active ? 'active' : undefined;
  const lamps: Record<Bank, Lamp | undefined> = {
    Flight: lamp(
      lowGauge(totalFuelUnits(ship.fuel), ship.tankU) || lowGauge(ship.hull.hp, ship.hull.maxHp) || reservesLow(ship) ||
        (debris && flying) || !!programme?.blocked,
      !!programme || !!ship.anchoredProbeId,
    ),
    Berth: lamp(false, !!ship.retrievesAt || ship.custody === 'packing'),
    Hold: lamp(false, !!ship.installingItem),
    Cabin: lamp(false, ship.status === 'colonizing' || !!ship.establishesAt),
    Trade: undefined,
    Systems: lamp(
      carrierStarved(ship) ||
        (debris && !flying) ||
        // The server throttles a machine to zero when its input runs out.
        machines.some((m) => m.runPct === 0 && !m.processEndsAtMs && !m.boostUntilMs),
      !!ship.noxWork || !!ship.claimingTargetId || !!ship.harvestingStarId || !!ship.transfer ||
        !!ship.morphingShield || machines.length > 0 || !!ship.crusader?.orders.length,
    ),
  };
  return Object.fromEntries(Object.entries(lamps).filter(([, value]) => value));
}
