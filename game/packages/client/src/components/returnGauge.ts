/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/DESIGN_SYSTEM_APP.md §14.106 | docs/MANUAL_PLAN.md §10.90 */
/** @spec docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 26 | docs/FLIGHT.md §8/20 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 25 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/** @spec docs/BACKLOG.md#O2-22 | docs/FLIGHT.md §19.1 | docs/GAME_BOOK.md §8/22/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/ANIMATION.md §5.2 | docs/DESIGN_SYSTEM_APP.md §14.37 | docs/MANUAL_PLAN.md §10.16 */
import {
  NOX_MATERIAL,
  NOX_PULL_T,
  NOX_PULL_HOURS,
  containersUsedTotal,
  roomForNox,
  flightDrive,
  fuelAndStores,
  GAME_DAY_SECONDS,
  winchProgress,
  type InstalledUpgrades,
} from '@atg/shared';
import type { GalaxyBody, ShipView } from '../api';

type Shelter = Pick<
  GalaxyBody,
  'id' | 'name' | 'x' | 'y' | 'owned' | 'bodyType' | 'annihilated' | 'climate' | 'artificial' | 'awaitingFounders'
>;
type Rig = Pick<
  ShipView,
  | 'noxWork'
  | 'x'
  | 'y'
  | 'hoverBodyId'
  | 'status'
  | 'fuel'
  | 'fuelRatePerDay'
  | 'survival'
  | 'crewPeople'
  | 'engineType'
  | 'hullCategory'
  | 'hullSize'
  | 'cargo'
  | 'itemCargo'
  | 'vehicleContainers'
  | 'containers'
  | 'upgrades'
  | 'accessories'
  | 'followShipId'
>;
export const MANOEUVRE_HOURS = NOX_PULL_HOURS;
const shift = NOX_PULL_HOURS / 24;

/** A conditional estimate only. A shorter lift still costs a full cycle.
 * The nearest stationary home is chosen by distance, not by whether
 * the port happens to have a free slot on screen today. */
export function returnGauge(s: Rig, chart: readonly Shelter[], orderT: number, at: number) {
  if (
    s.status !== 'hovering' ||
    s.followShipId ||
    !s.hoverBodyId ||
    !Number.isFinite(at) ||
    !Number.isFinite(orderT) ||
    orderT < 0
  )
    return null;
  const job = s.noxWork;
  if (job && job.world !== s.hoverBodyId) return null;
  let world: Shelter | undefined,
    pc = Infinity;
  for (const candidate of chart) {
    if (
      !candidate.owned ||
      candidate.annihilated ||
      candidate.awaitingFounders ||
      candidate.artificial ||
      candidate.bodyType !== 'planet' ||
      candidate.climate === 'poison' ||
      candidate.id === s.hoverBodyId
    )
      continue;
    const gap = Math.hypot(candidate.x - s.x, candidate.y - s.y);
    if (Number.isFinite(gap) && (gap < pc || (gap === pc && world && candidate.id < world.id))) {
      world = candidate;
      pc = gap;
    }
  }
  if (!world) return null;
  const room = roomForNox({
    containers: s.containers,
    cargo: s.cargo,
    itemCargo: s.itemCargo,
    vehicleContainers: s.vehicleContainers ?? 0,
  });
  const elapsed = job ? winchProgress(job, at) : 0;
  const drain = Math.max(0, -s.fuelRatePerDay);
  function estimate(added: number, extraHours = 0) {
    const cargo = { ...s.cargo, [NOX_MATERIAL]: (s.cargo[NOX_MATERIAL] ?? 0) + added };
    const fit = {
      hullCategory: s.hullCategory,
      hullSize: s.hullSize,
      engineType: s.engineType,
      containers: s.containers,
      used: containersUsedTotal(cargo, s.itemCargo, s.vehicleContainers),
      upgrades: s.upgrades as InstalledUpgrades,
      accessories: s.accessories,
      conversions: {},
    };
    const drive = flightDrive(fit, at, false, GAME_DAY_SECONDS * 1000);
    if (!drive || drive.ordinarySpeed <= 0 || fit.used > s.containers) return null;
    const stores = fuelAndStores(fit, drive, s);
    const pulls = Math.ceil(Math.max(0, added - 1e-9) / NOX_PULL_T);
    const wait = shift * Math.max(0, pulls - elapsed) + extraHours / 24;
    const days = pc / drive.ordinarySpeed;
    const idle = drain * wait,
      burn = drive.burnPerPc * pc;
    const fuel = stores.usable - burn - idle;
    const life = stores.crewDays === null ? null : stores.crewDays - days - wait;
    if (![fuel, life ?? 0, days, wait, idle, burn].every(Number.isFinite)) return null;
    return {
      fuel,
      life,
      resource: stores.limiting,
      burn,
      days,
      wait,
      idle,
      pulls,
      ready: fuel >= -1e-9 && (life === null || life > 1e-9),
    };
  }
  const predicted = estimate(job ? Math.max(0, job.target - job.delivered) : orderT);
  const direct = estimate(0);
  if (!direct || !predicted) return null;
  // Both slot occupancy and the number of cycles are monotone in
  // kilograms. Binary search works even at discontinuous payload steps.
  let lo = 0,
    hi = job ? 0 : Math.floor(room * 1000 + 1e-6);
  if (!Number.isSafeInteger(hi)) return null;
  while (lo < hi) {
    const mid = lo + Math.ceil((hi - lo) / 2);
    if (estimate(mid / 1000, MANOEUVRE_HOURS)?.ready) lo = mid;
    else hi = mid - 1;
  }
  return { id: world.id, name: world.name, pc, predicted, direct, maxKg: job ? null : lo };
}
