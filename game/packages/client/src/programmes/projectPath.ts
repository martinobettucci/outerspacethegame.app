/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DESIGN_SYSTEM.md §§6,9 | docs/DESIGN_SYSTEM_APP.md §14.165 | docs/MANUAL_PLAN.md §10.143 */
/** @spec docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 26 | docs/FLIGHT.md §8/20 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 25 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
import {
  chartStops, lineHoverFuel, lineReserves,
  containersUsedTotal,
  flightDrive,
  fuelAndStores,
  GAME_DAY_SECONDS,
  programmeTape,
  FUEL_TRANSFER_RADIUS_PC,
  STARGATE_EXIT_SCATTER_MAX_PC,
  type FlightProgramme,
  type FlightFit,
  type Plot,
} from '@atg/shared';
import type { ShipView, GalaxyBody } from '../api';
import { pressure } from '../components/recovery';
import type { WorldSnapshot, Language } from './logbook';
import type { RangeLeg } from './RouteEndurance';

/** A uniform preview over the same sequence of stops used by the server.
 * Estimate at ordinary speed so a transient engine boost cannot promise
 * a later passage. Never credit unobserved pickups or a future trade.
 * Include the longest legal approach after gate scatter in both directions. */
export function projectPath(
  plan: FlightProgramme,
  ship: ShipView,
  bodies: readonly GalaxyBody[],
  fleet: readonly ShipView[],
  lang: Language,
  stock?: WorldSnapshot,
) {
  const cargo = { ...ship.cargo };
  const fit: FlightFit = {
    hullCategory: ship.hullCategory,
    hullSize: ship.hullSize,
    engineType: ship.engineType,
    containers: ship.containers,
    accessories: ship.accessories,
    upgrades: ship.upgrades as FlightFit['upgrades'],
    conversions: {},
    used: 0,
  };
  const base = flightDrive(fit, 0, false, GAME_DAY_SECONDS * 1000);
  if (!base) return null;
  const active = 'fuel_' + ship.fuelType;
  const awaiting = 'out' in plan && plan.out.resource === active ? plan.out.tons + plan.out.floor : 0;
  const available = stock?.stock[active]?.amount ?? 0;
  let at: Plot = plan.start,
    dispersed = false,
    directLaunch = false,
    afterPurchase = false;
  const legs: RangeLeg[] = [];
  for (const step of programmeTape(plan)) {
    if ('cargo' in step) {
      const key = step.cargo.resource;
      cargo[key] = Math.max(0, (cargo[key] ?? 0) + (step.kind === 'load' ? 1 : -1) * step.cargo.tons);
      continue;
    }
    if (plan.kind === 'trade') {
      if (step.kind === 'sell')
        cargo[plan.out.resource] = Math.max(0, (cargo[plan.out.resource] ?? 0) - plan.out.tons);
      if (step.kind === 'buy') afterPurchase = true;
    }
    if (step.kind !== 'gate' && step.kind !== 'fly' && step.kind !== 'intercept') continue;
    let name: string, to: Plot;
    if ('leader' in step) {
      const leader = fleet.find((h) => h.id === step.leader);
      if (!leader) return null;
      name = leader.name;
      to =
        leader.status === 'transit' && leader.mission
          ? { x: leader.mission.destX, y: leader.mission.destY }
          : leader;
    } else {
      name =
        bodies.find((q) => q.id === step.port.id)?.name ?? (lang === 'fr' ? 'Hors champ' : 'Off chart');
      to = step.port;
    }
    const distance = Math.hypot(at.x - to.x, at.y - to.y);
    const gate = step.kind === 'gate';
    const pc = dispersed
      ? STARGATE_EXIT_SCATTER_MAX_PC
      : step.kind === 'intercept' && distance <= FUEL_TRANSFER_RADIUS_PC
        ? 0
        : distance;
    if (dispersed) name = (lang === 'fr' ? 'Approche max. · ' : 'Max approach · ') + name;
    if (!legs.length && !gate && pc > 0) directLaunch = true;
    // At purchase the remaining change is not known. Use a fully loaded
    // return for trade instead of making up the (fractional) sale proceeds.
    fit.used = afterPurchase
      ? fit.containers
      : containersUsedTotal(cargo, ship.itemCargo, ship.vehicleContainers);
    const drive = flightDrive(fit, 0, false, GAME_DAY_SECONDS * 1000)!;
    const flyingDays = gate ? 0 : pc / drive.ordinarySpeed;
    // The exit point of a gate is not drawn yet. Never invent a straight
    // segment between the two mouths or infer a stop from hidden scatter.
    const stops = !gate && !dispersed && pc > 0 ? chartStops(at, to, bodies) : [];
    const reserve = lineReserves(flyingDays, stops.length, lineHoverFuel(ship));
    legs.push({
      name, pc, gate, stops,
      ...(!gate && pc > 0 && { reserve }),
      days: flyingDays + reserve.days,
      burn: gate ? 0 : pc * drive.burnPerPc + reserve.hover,
    });
    dispersed = gate;
    at = to;
  }
  const holds = fuelAndStores(fit, base, ship, directLaunch ? Math.max(0, available - awaiting) : 0);
  return {
    legs,
    fuel: holds.tank,
    launchRefill: holds.topUp,
    crewDays: holds.crewDays,
    alarmDays: ship.fleeArmed ? (pressure(ship)?.alarm ?? null) : null,
    scope: plan.kind === 'support' || plan.kind === 'escort' ? ('intercept' as const) : plan.kind,
  };
}
