/** @spec docs/BACKLOG.md §P0.4 | docs/GAME_BOOK.md §3/§10/§19/§22/§27 | docs/DESIGN_GUIDE.md §3.3/§8.8 | docs/FLIGHT.md §16/§19 */
import assert from 'node:assert/strict';
import { computeRates, departure, dist, fitFor, pocket, scopePc, shared, sum } from './rules.mjs';
import { around, interpolate } from './pockets.mjs';

// [TUNE] A staffed extraction envelope. Active orders, labor and offtake are
// assumptions. The throughput for each real channel comes from production.ts.
// Area under the rate is integrated up to the exact instant of each dry seam.
export const stages = [
  { start: 2, level: 1, population: shared.STARTER_POP },
  { start: 14, level: 1, population: 600 },
  { start: 60, level: 2, population: 1100 },
  { start: 120, level: 3, population: 1800 },
];
const rateCache = new Map();

function rate(resource, key, level, g, population, runPct) {
  const index = [resource, key, level, g, population, runPct].join('/');
  if (!rateCache.has(index)) {
    const workforce = Math.round(shared.jobsOptimal(key, level, population) * shared.EFFICIENCY_MU);
    const input = {
      planetMultiplier: g, population, storageCapT: shared.BASE_STORAGE_ALLOWANCE_T.s,
      stocks: {}, deposits: { [resource]: 1 },
      industries: [{ key, level, workforce, runPct, buildingId: key, recipe: 'extract:' + resource,
        baseBatchesPerDay: shared.BUILDINGS[key].batchesPerDayByLevel[level - 1] }],
    };
    const daily = -computeRates(input).depositRates[resource];
    assert(daily > 0);
    rateCache.set(index, daily);
  }
  return rateCache.get(index);
}

function plan(w) {
  const crystal = shared.CLIMATE_CRYSTAL[w.climate];
  const cap = shared.planetTechAvailability(w.seed, w.rho).maxLevel.get('crystal_extractor');
  const g = shared.governanceMultiplier({ size: w.size, installedTiers: [], personalShipParked: w.primary }).g;
  const order = new Set(['ore', 'carbon', 'silicon', crystal, 'hydrogen', 'oxygen', ...shared.BASIC_RESOURCES]);
  const channels = [...order].filter(r => r in w.deposits && (r !== crystal || cap));
  // Leave space for the telescope, inherited buildings and converted modules.
  const occupied = new Set(w.ruins.map(r => r.key));
  const required = ['telescope', ...(w.kind === 'starter' ? [] : ['depot', 'spaceport'])];
  const slots = Math.max(0, w.tiles - w.ruins.length - required.filter(k => !occupied.has(k)).length);
  return { channels, cap, g, slots, crystal };
}

export function extract(w, day, policy) {
  if (!w.owner) return;
  const age = day - w.since;
  const { channels, cap, g, slots, crystal } = w.plan ??= plan(w);
  for (const [i, stage] of stages.entries()) {
    let days = Math.min(age, stages[i + 1]?.start ?? age) - Math.max(stage.start, w.worked ?? 0);
    const lines = Math.min(slots, policy.mines[i]);
    while (days > 1e-9) {
      const active = channels.filter(r => w.deposits[r] > 1e-9).slice(0, lines);
      if (!active.length) break;
      const rates = active.map(r => rate(r, r === crystal ? 'crystal_extractor' : 'mine',
        r === crystal ? Math.min(stage.level, cap) : stage.level, g, stage.population, policy.runPct));
      const span = Math.min(days, ...active.map((r, j) => w.deposits[r] / rates[j]));
      for (const [j, r] of active.entries()) {
        const debit = Math.min(w.deposits[r], rates[j] * span);
        w.deposits[r] -= debit;
        w.mined += debit;
      }
      days -= span;
    }
  }
  w.worked = age;
}

// One matching rig, repeated utilitarian runs with assumed demand between
// trips. The idle debit reduces what reaches the tank, never the gross draw.
const rig = fitFor('cargo_s', 0, {}, ['harvest_rig']);
const hauler = departure('cargo_s', rig, 'cold'); // Identical diagonal, all three fuels.
export function rigCycle(pc = shared.HARVEST_D_SAFE_PC) {
  const { drive, stores } = hauler;
  const legPc = pocket.POCKET_STAR_MAX_PC - pc;
  const legDays = legPc / drive.speed;
  const arrivalU = drive.tank * shared.BUILD_FUEL_FRACTION - legPc * drive.burnPerPc;
  const gross = shared.harvestYieldPerDay(pc);
  const net = gross - shared.hoverIdleFuelUPerDay('cargo', 's');
  assert(net > 0 && arrivalU > 0 && shared.harvestHullDamagePerDay(pc) === 0);
  const activeDays = (drive.tank - arrivalU) / net;
  const travelAndWork = 2 * legDays + activeDays;
  assert(travelAndWork < stores.crewDays);
  return { pc, legDays, arrivalU, gross, net, activeDays, travelAndWork,
    deliveredAboveLaunchU: drive.tank * (1 - shared.BUILD_FUEL_FRACTION) - legPc * drive.burnPerPc };
}

export const cycle = rigCycle();

// Co-located rigs follow the same timetable. One footprint suffices for
// the isolation and sight tests, while every rig pays its own stock debit.
export function awayCraft(u, day, policy) {
  const craft = Array.from(u.voyages, at => at(day));
  for (const p of u.players) {
    const age = day - p.day - policy.rigStart;
    const t = age % policy.rigPeriod;
    if (age <= 0 || t <= 0 || t >= cycle.travelAndWork) continue;
    const fraction = Math.min(t / cycle.legDays, 1, (cycle.travelAndWork - t) / cycle.legDays);
    craft.push({ ...interpolate(p.bases[0], p.star, fraction * (1 - cycle.pc / pocket.POCKET_STAR_MAX_PC)),
      stopped: fraction === 1 });
  }
  return craft;
}

export function withdrawn(star, day, policy) {
  if (!star.natal) return 0;
  assert(cycle.travelAndWork < policy.rigPeriod);
  const t = Math.max(0, day - star.natal.day - policy.rigStart - cycle.legDays);
  const full = Math.floor(t / policy.rigPeriod);
  const days = full * cycle.activeDays + Math.min(cycle.activeDays, t - full * policy.rigPeriod);
  const draw = policy.rigs * days * cycle.gross;
  // No forecast is allowed to pass an unmodelled Starfall or refill a dead star.
  assert(draw < star.fuelStock, 'Starfall would require a loss and ash model');
  return draw;
}

// A separate Cargo S winch. Price both legs and the operating time before
// admitting any six-hour pull. The only accessible seam on poison is Nox.
const full = departure('cargo_s', fitFor('cargo_s', rig.containers, {}, ['harvest_rig']), 'cold');
const workDays = rig.containers / shared.NOX_PULL_T * shared.NOX_PULL_HOURS / 24;
const pickupFuel = workDays * shared.hoverIdleFuelUPerDay('cargo', 's');
const fuelPc = (hauler.drive.tank - pickupFuel) / (hauler.drive.burnPerPc + full.drive.burnPerPc);
const crewPc = (hauler.stores.crewDays - workDays) / (1 / hauler.drive.speed + 1 / full.drive.speed);
export const pickupPc = Math.min(fuelPc, crewPc);

export function noxRun(u, player, day, pending) {
  const home = player.bases[0], key = shared.NOX_MATERIAL;
  const options = around(u, home, Math.min(pickupPc, scopePc(home.level)))
    .filter(b => b.climate === 'poison' && b.deposits[key] > 0)
    .sort((a, b) => dist(home, a) - dist(home, b));
  if (!options.length) return;
  const target = options[0];
  const start = day + dist(home, target) / hauler.drive.speed;
  const end = start + workDays, dock = end + dist(home, target) / full.drive.speed;
  const at = now => now < start ? interpolate(home, target, (now - day) / (start - day))
    : now <= end ? { x: target.x, y: target.y, stopped: true }
    : interpolate(target, home, (now - end) / (dock - end));
  u.voyages.add(at);
  pending(Math.ceil(dock), () => u.voyages.delete(at));
  for (let n = 1; n <= rig.containers / shared.NOX_PULL_T; n++) {
    pending(Math.ceil(start + n * shared.NOX_PULL_HOURS / 24), () => {
      const d = shared.winchDebit({ target: rig.containers, delivered: (n - 1) * shared.NOX_PULL_T },
        target.deposits[key], rig.containers - (n - 1) * shared.NOX_PULL_T);
      target.deposits[key] -= d;
      target.nox += d;
    });
  }
}

export function geology(u, day, policy) {
  let initialT = 0, unminedT = 0, minedT = 0, liftedT = 0, inaccessibleT = 0;
  let starterT = 0, starterInitialT = 0, virginT = 0, dryOre = 0;
  for (const w of u.worlds) {
    extract(w, day, policy);
    const left = sum(Object.values(w.deposits));
    assert(Math.abs(w.initial - w.mined - w.nox - left) < 1e-5);
    assert(w.owner || w.mined === 0);
    initialT += w.initial;
    minedT += w.mined;
    liftedT += w.nox;
    unminedT += left;
    if (w.climate === 'poison') inaccessibleT += left - w.deposits[shared.NOX_MATERIAL];
    if (w.eligible && !w.owner) virginT += left;
    if (w.kind === 'starter') {
      starterT += left;
      starterInitialT += w.initial;
      if (w.deposits.ore <= 1e-9) dryOre++;
    }
  }
  return { initialT, unminedT, minedT, liftedT, inaccessibleT, virginT, starterT, starterInitialT, dryOre };
}
