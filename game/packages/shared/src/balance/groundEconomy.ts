/** @spec docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 */
/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §§5, 29 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/BALANCE_LOG.md Round 53 */
import { BUILDINGS } from '../buildings.js';
import { wearChassis } from '../chassis.js';
import { COMBAT } from '../combat.js';
import { BASE_STORAGE_ALLOWANCE_T, efficiency, industryEfficiency } from '../formulas.js';
import { groundColony, type GroundSite } from '../groundAssault.js';
import { crossWithParty, joinColony, partySize, type GroundColony } from '../groundParty.js';
import { boardingCapacity, GROWTH_EFF_NEUTRAL, growthModulator, jobsOptimal, NATALITY_BY_RESIDENTIAL } from '../popv2.js';
import { ageResidents, headcount, residentTotals, settleResidents } from '../residents.js';
import { ALL_RESOURCE_IDS } from '../resources.js';
import { SeededStream } from '../rng.js';
import { crewNeeded } from '../serviceCrew.js';
import { settleShift } from '../shiftRule.js';
import { MIN_CREW } from '../ships.js';
import { GAME_DAY_SECONDS } from '../constants.js';
import { advanceSchool } from '../school.js';
import { advanceWorks, usedGrams, type PacedWork } from '../pacedWorks.js';
import { censusTrades, SPECIALISTS, tradeCounts, tradeFactor, tradeTotal } from '../trades.js';
import { AMMO_WORLDS } from './ammunitionRound.js';
import { assault, district, screened, theatre, type Assault, type Theatre } from './groundScenario.js';

const POPULATION = 1100;
const seams = ['ore', 'carbon', 'silicon'] as const;
const sites: GroundSite[] = [
  { id: '0-homes', key: 'residential', level: 2, status: 'active' },
  { id: '1-quay', key: 'spaceport', level: 2, status: 'active' },
  ...seams.map(id => ({ id, key: 'mine', level: 3, status: 'active' } as const)),
];
const staff = sites.map(s => crewNeeded(s.key, s.level, POPULATION));
const jobs = staff.reduce((a, b) => a + b);
const stocks = { ...Object.fromEntries(ALL_RESOURCE_IDS.map(id => [id, 1])), ...AMMO_WORLDS.established.stock };
type Housing = 0 | 1 | 2 | 3;

/** Two working worlds, same real shifts on either side. Each mine works a
 * different deposit. Neutral governance, settled teams and regular exports. */
export function workingWorlds(seed: string, index: number): Theatre {
  const t = theatre(seed, index);
  const r = new SeededStream(seed, 'shifts:' + index);
  const ids = sites.map(s => s.id);
  return screened({ ...t, size: 'm', sites, priority: r.shuffle(ids), standing: r.shuffle(ids),
    origin: district(POPULATION, t.attack, r), colony: district(POPULATION, t.defence, r) }, t.guns);
}

export function mineShift(world: GroundColony) {
  const census = residentTotals(world.residents);
  const actives = boardingCapacity(census).actives;
  const seats = staff.map(n => n * actives / jobs);
  if (!seats.every(Number.isSafeInteger)) throw new Error('Use whole reference shifts');
  return extraction(world, seats, 2);
}

function extraction(world: GroundColony, seats: number[], housing: Housing) {
  const census = residentTotals(world.residents);
  const actives = census.actives;
  const assigned = seats.reduce((sum, n) => sum + n, 0);
  const posts = seams.map((buildingId, i) => {
    const recipe = 'extract:' + buildingId;
    return { buildingId, key: 'mine', level: 3 as const, recipe, runPct: 100, workforce: seats[i + 2]!,
      baseBatchesPerDay: BUILDINGS.mine.batchesPerDayByLevel![2] * tradeFactor(recipe, world.trades.active, actives) };
  });
  const services = [{ key: 'spaceport' as const, level: 2 as const, workforce: seats[1]! },
    ...(housing ? [{ key: 'residential' as const, level: housing, workforce: seats[0]! }] : [])];
  const result = settleShift({
    world: { residents: world.residents, population: headcount(census), planetMultiplier: 1, stocks, deposits: stocks },
    services, posts, repairs: [], storageBaseT: BASE_STORAGE_ALLOWANCE_T.m, depotBonusT: 0,
    actives, assigned, attending: tradeTotal(world.trades.training),
  });
  return { jobs: assigned, output: result.rates.industries.reduce((n, p) => n + p.effBatchesPerDay, 0),
    hands: result.hands, residential: result.crewed.rates.residential ?? 1 };
}

/** Separate replacement clock, starting from the depleted census. Refill
 * housing, then the quay, then the mines daily. Imported meals and water
 * cover needs but give no local growth credit. No immigration or new chassis. */
export function recover(before: GroundColony, after: GroundColony, housing: Housing, horizon = 90) {
  const goal = residentTotals(before.residents).actives;
  const baseline = mineShift(before).output;
  let lostDays = 0;
  const target = tradeCounts({}, 100);
  for (const k of SPECIALISTS) {
    target[k] = Math.ceil(100 * (before.trades.active?.[k] ?? 0) / goal - 1e-9);
    target.civilian -= target[k];
  }
  let residents = after.residents, trades = { ...after.trades, target };
  let adults: number | null = null, rationKg = 0;
  let course: PacedWork | undefined;
  const dayMs = GAME_DAY_SECONDS * 1000;
  for (let d = 0; d <= horizon; d++) {
    const census = residentTotals(residents);
    if (census.actives + 1e-9 >= goal) {
      adults ??= d;
      if (SPECIALISTS.every(k => (trades.active?.[k] ?? 0) >= (before.trades.active?.[k] ?? 0))) {
        return { adults, skills: d, rationKg, lostDays };
      }
    }
    if (d === horizon) break;
    const total = headcount(census);
    let free = boardingCapacity(census).actives;
    const shifts = sites.map(s => {
      const level = s.key === 'residential' ? housing : s.level;
      if (!level) return { crew: 0, optimal: 1 };
      const needed = crewNeeded(s.key, level, total);
      const crew = Math.min(free, needed);
      free -= crew;
      return { crew, optimal: jobsOptimal(s.key, level, total) };
    });
    const day = extraction({ residents, trades }, shifts.map(p => p.crew), housing);
    lostDays += 1 - day.output / baseline;
    const mean = day.jobs * day.hands ? shifts.reduce((sum, p, i) => {
      const curve = sites[i]!.key === 'mine' ? industryEfficiency : efficiency;
      return sum + p.crew * curve(p.crew * day.hands / p.optimal);
    }, 0) / day.jobs : GROWTH_EFF_NEUTRAL;
    const births = NATALITY_BY_RESIDENTIAL[housing] * day.residential * growthModulator(mean, [0, 0]);
    const aged = ageResidents(residents);
    const next = wearChassis(aged.residents, 1, 1);
    const retired = residentTotals(next).seniors - census.seniors + aged.deaths;
    for (const p of ['human', 'vess'] as const) next[p].children += births * next[p].actives;
    const settled = settleResidents(next);
    residents = settled.residents;
    const rolls = censusTrades(trades, census, settled.pyramid, retired);
    // Imported food and cells are ample here. Charge a class only during
    // the day its members actually miss, before enrolling the next one.
    if (course) {
      const imports = { food_2: 100, food_3: 100, fuel_cells: 100 };
      course = advanceWorks([course], { stock: imports, base: {}, kept: {} }, dayMs, dayMs).works[0]!;
      rationKg += Object.values(usedGrams(course)).reduce((sum, grams) => sum + grams, 0) / 1000;
    }
    const lesson = advanceSchool(rolls, residents, housing > 0, dayMs, course);
    trades = { ...lesson.trades, target };
    course = lesson.work;
  }
  return { adults, skills: null, rationKg, lostDays };
}

function bill() {
  return { n: 0, hours: 0, attackDead: 0, crewLost: 0, defenceDead: 0, joined: 0, returned: 0,
    attackDays: 0, defenceDays: 0, restartDays: 0, oreShot: 0, orePassed: 0,
    homeRecovery: 0, localRecovery: 0, before: 0, after: 0, lostJobs: 0, adultDays: 0, skillDays: 0, rationKg: 0, censored: 0 };
}

function price(b: ReturnType<typeof bill>, t: Theatre, run: Assault) {
  const { entry, loaded, battle, trip } = run;
  const full = mineShift(t.origin), thin = mineShift(loaded.home);
  const back = crossWithParty(entry.aboard, [], 0);
  const home = joinColony(loaded.home, back.alive);
  const recovery = recover(t.origin, home, 2);
  b.n++;
  b.before += full.output;
  b.after += thin.output;
  b.lostJobs += full.jobs - thin.jobs;
  b.returned += partySize(back.alive);
  b.attackDead += partySize(trip.dead) + partySize(entry.dead) + partySize(back.dead);
  if (run.outcome === 'wreck') b.crewLost += MIN_CREW.m;
  if (recovery.adults === null || recovery.skills === null) b.censored++;
  else {
    b.adultDays += recovery.adults;
    b.skillDays += recovery.skills;
    b.rationKg += recovery.rationKg;
    b.homeRecovery += recovery.lostDays;
  }
  // One flight day each way for a turn. A wreck is priced through the loss.
  const days = 1 + (run.outcome === 'turned' ? 1 : (battle?.hour ?? 0) / 24);
  b.attackDays += days * (1 - thin.output / full.output);
  b.oreShot += (t.stock.ore ?? 0) - (entry.stock.ore ?? 0);
  if (!battle) return;
  b.hours += battle.hour;
  b.attackDead += partySize(battle.attackDead);
  b.defenceDead += partySize(battle.defenceDead);
  b.joined += partySize(battle.attacker);
  const local = groundColony(battle);
  if (Math.abs(residentTotals(local.residents).actives - (jobs + partySize(battle.attacker)
    - partySize(battle.defenceDead))) > 1e-8) throw new Error('Settlement census');
  if (battle.outcome === 'taken') b.orePassed += (entry.stock.ore ?? 0) * COMBAT.plunderFraction;
  if (battle.outcome === 'repelled') {
    const rebuilt = recover(t.colony, local, 2);
    if (rebuilt.skills === null) b.censored++;
    else b.localRecovery += rebuilt.lostDays;
  }
  const kept = mineShift(battle.reserve).output / mineShift(t.colony).output;
  for (const p of battle.posts) {
    if (p.key !== 'mine') continue;
    b.defenceDays += (p.idleHours + (battle.hour - p.idleHours) * (1 - kept)) / (24 * seams.length);
    b.restartDays += p.restart / (24 * seams.length);
  }
}

export function costs(count: number, seed: string) {
  const rows = { taken: bill(), repelled: bill(), wreck: bill(), turned: bill() };
  for (let i = 0; i < count; i++) {
    const t = workingWorlds(seed, i);
    const run = assault(t, 'both');
    if (run.outcome === 'fighting' || run.outcome === 'cancelled') throw new Error('No outcome');
    price(rows[run.outcome], t, run);
    price(rows.turned, t, assault(t, 'none'));
  }
  return rows;
}
