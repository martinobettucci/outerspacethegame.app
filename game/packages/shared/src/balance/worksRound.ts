/** @spec docs/BACKLOG.md#O5-28 | docs/DESIGN_GUIDE.md §6.0 | docs/BALANCE_LOG.md Round 57 */
/** The first ten days of a new world, with constructions paid at the order and
 * with constructions paid as they progress. One build order for each speciality
 * of a Sovereign, four ways to play it: many works at once, one at a time, many at
 * once without a look at the warning of the review, and the same captain who
 * then abandons the youngest works until the others start again.
 * Production, meals and works go through the rules that the server applies. */
import { BUILDINGS, BUILD_HOURS_BY_LEVEL, type BuildingKey } from '../buildings.js';
import { governancePrivileges } from '../diplomacy.js';
import { abandonReturns, advanceWorks, keptForPeople, newWork, outlook, startShortfall, toTonnes, usedGrams, workDone, type PacedWork } from '../pacedWorks.js';
import { residentNeeds } from '../residents.js';
import { resolveCost, type ResourceBundle, type ResourceId } from '../resources.js';
import { STARTER_PRE_UNLOCKED, TECH_NODES, planetTechAvailability, type TechNodeKey } from '../techtree.js';
import { ARCHETYPES, type Archetype } from '../types.js';
import { DAY_MS, count, entries, mass, settleDay, shift, starterWorld, type Line } from './starterWorld.js';

export const PAYMENTS = ['at the order', 'as it goes'] as const;
export const PACES = ['many', 'one', 'blind', 'rescued'] as const;
export type Payment = (typeof PAYMENTS)[number];
export type Pace = (typeof PACES)[number];
const DAYS = 10, HOUR_MS = DAY_MS / 24;

type Step = { key: BuildingKey; output?: ResourceId; recipe?: Line['recipe']; level?: 2 | 3 };
const mine = (output: ResourceId): Step => ({ key: 'mine', output });
const base = [mine('ore'), mine('carbon'), mine('silicon'), mine('hydrogen')];
const table: Step[] = [mine('oxygen'), { key: 'waterworks', output: 'water', recipe: 'water' }, { key: 'farm', output: 'food_3', recipe: 'food_3' }];
/** What each speciality needs first on its way to its own buildings, all of a
 * later tier than ten days can reach. */
export const BUILD_ORDERS: Record<Archetype, readonly Step[]> = {
  militarist: [...base, { key: 'probe_pad' }, ...table, mine('uranium'), { key: 'smelter', output: 'steel_l', recipe: 'steel_l' }, { key: 'mine', output: 'ore', level: 2 }],
  industrialist: [...base, { key: 'mine', output: 'ore', level: 2 }, mine('uranium'), { key: 'smelter', output: 'steel_l', recipe: 'steel_l' }, ...table, { key: 'mine', output: 'carbon', level: 2 }],
  mercantile: [...base, { key: 'market' }, ...table, { key: 'depot' }, { key: 'depot' }, { key: 'mine', output: 'ore', level: 2 }],
  scientific: [...base, { key: 'telescope' }, ...table, mine('lithium'), { key: 'telescope', level: 2 }, { key: 'lab' }],
  civic: [...base, ...table, { key: 'residential' }, { key: 'residential', level: 2 }, { key: 'mine', output: 'ore', level: 2 }],
  diplomatic: [...base, { key: 'telescope' }, { key: 'probe_pad' }, { key: 'market' }, ...table, { key: 'market', level: 2 }],
};

/** The first worlds of the study whose plans allow the whole order. */
export function worldsFor(speciality: Archetype, wanted: number): number[] {
  const found: number[] = [];
  for (let i = 0; found.length < wanted; i++) {
    const { maxLevel } = planetTechAvailability(starterWorld(i, true).seed);
    if (BUILD_ORDERS[speciality].every(({ key, level = 1 }) => (maxLevel.get(key as TechNodeKey) ?? 0) >= level)) found.push(i);
  }
  return found;
}

type Site = Line & { site: number; step: Step; work: PacedWork | null; target: 1 | 2 | 3 };

/** Ten days of one world, an hour at a time. */
export function tenDays(index: number, speciality: Archetype, payment: Payment, pace: Pace) {
  const world = starterWorld(index, true), stock = world.stock;
  const fast = governancePrivileges([speciality]).industrialDuration;
  const known = new Set<string>(STARTER_PRE_UNLOCKED), sites: Site[] = [];
  const queue = [...BUILD_ORDERS[speciality]];
  const life = { over: 0, illness: 0, deadlines: {} };
  const ends: number[] = [];
  let rates: ResourceBundle = {};
  let hour = 0, lost = 0, invested = 0, stopped = 0, ordered = 0, deaths = 0, breach = 0, atOnce = 0, firstEmpty: number | null = null;
  const working = () => sites.filter((s) => s.work);
  const blind = pace === 'blind' || pace === 'rescued';
  const kept = () => keptForPeople(residentNeeds(world.folk!, false, 0), world.folk!);
  const has = (cost: ResourceBundle) => entries(cost).every(([r, n]) => (stock[r] ?? 0) >= n);
  const pay = (cost: ResourceBundle) => { for (const [r, n] of entries(cost)) stock[r] = (stock[r] ?? 0) - n; };

  /** Gives an order of the list. False when the store does not allow it yet, or
   * when a captain who reads the review sees that nothing brings the end. */
  const order = (step: Step): boolean => {
    const { key, level = 1 } = step, def = BUILDINGS[key];
    const standing = level > 1 ? sites.find((s) => s.key === key && s.output === step.output && s.level === level - 1 && !s.work) : undefined;
    if (level > 1 && !standing) return false;
    if (level === 1 && !known.has(key)) {
      if (!TECH_NODES[key as TechNodeKey].prerequisites.every((k) => known.has(k))) return false;
      const plan = resolveCost(TECH_NODES[key as TechNodeKey].unlockCost, 'temperate');
      if (!has(plan)) return false;
      pay(plan);
      known.add(key);
    }
    const cost = resolveCost(level > 1 ? def.levelUpCost[level - 2]! : def.placementCost, 'temperate');
    const work = newWork(cost, Math.round(BUILD_HOURS_BY_LEVEL[level - 1]! * HOUR_MS * fast), String(ordered));
    if (payment === 'at the order') {
      if (!has(cost)) return false;
      pay(cost);
      invested += mass(cost);
      work.prepaid = true;
    } else if (startShortfall(work, { stock, kept: kept() }, DAY_MS).length) return false;
    else if (!blind || (pace === 'rescued' && lost > 0)) {
      const flow = { ...rates };
      if (standing?.output) flow[standing.output] = 0;
      const seen = outlook([...working().map((s) => s.work!), work], { stock, base: flow, kept: kept() }, DAY_MS).get(work.id)!;
      if (seen.endMs === null) return false;
    }
    if (standing) Object.assign(standing, { work, step, target: level, active: false, workforce: 0 });
    else sites.push({ key, output: step.output, recipe: step.recipe, level: 1, target: 1, workforce: 0, runPct: 0, active: false, site: ordered, step, work });
    ordered++;
    return true;
  };

  /** Twice a day the captain looks: when nothing brings the end of any work, the
   * youngest that holds the missing good is given up, and ordered again later. */
  const rescue = () => {
    const open = working().sort((a, b) => Number(a.work!.id) - Number(b.work!.id));
    const seen = outlook(open.map((s) => s.work!), { stock, base: rates, kept: kept() }, DAY_MS);
    const stuck = open.filter((s) => s.work!.state === 'waiting' && seen.get(s.work!.id)!.endMs === null);
    const good = stuck[0]?.work!.waitingFor[0];
    const young = good && open.filter((s) => (usedGrams(s.work!)[good] ?? 0) > 0).at(-1);
    if (!young || open.length < 2 && young.target === 1) return;
    const back = abandonReturns(young.work!);
    lost += mass(toTonnes(usedGrams(young.work!))) - mass(back);
    for (const [r, n] of entries(back)) stock[r] = (stock[r] ?? 0) + n;
    if (young.target > 1) Object.assign(young, { work: null, target: young.level, active: true });
    else sites.splice(sites.indexOf(young), 1);
    queue.push(young.step);
  };

  for (; hour < DAYS * 24; hour++) {
    if (pace === 'rescued' && hour % 12 === 11) rescue();
    for (const step of [...queue])
      if ((pace !== 'one' || !working().length) && order(step)) queue.splice(queue.indexOf(step), 1);
    atOnce = Math.max(atOnce, working().length);
    const goals: ResourceBundle = { ore: 400, carbon: 120, silicon: 120, hydrogen: 120, lithium: 40, uranium: 40, steel_l: 60, food_3: 60, water: 80 };
    rates = shift(world, sites, goals, 1 / 24);
    const open = working().sort((a, b) => Number(a.work!.id) - Number(b.work!.id));
    if (open.length) {
      const reserve = kept(), before = { ...stock };
      const next = advanceWorks(open.map((s) => s.work!), { stock, base: {}, kept: reserve }, HOUR_MS, DAY_MS);
      Object.assign(stock, next.stock);
      for (const [r, floor] of Object.entries(reserve) as [ResourceId, number][])
        if ((stock[r] ?? 0) < (before[r] ?? 0) - 1e-9 && (stock[r] ?? 0) < floor - 1e-6) breach++;
      if (payment === 'as it goes') invested += mass(before) - mass(stock);
      next.works.forEach((w, i) => {
        const site = open[i]!;
        site.work = w;
        if (w.state === 'waiting') { stopped++; firstEmpty ??= hour / 24; }
        if (!workDone(w)) return;
        Object.assign(site, { work: null, active: true, level: site.target });
        ends.push((hour + 1) / 24);
      });
    }
    if ((hour + 1) % 24 === 0) {
      const day = settleDay(world, sites, rates, (hour + 1) / 24, 1, life);
      deaths += day.unemployment + day.illness + day.famine;
    }
  }
  return {
    index, speciality, payment, pace, ordered, finished: ends.length, orders: BUILD_ORDERS[speciality].length, ends, invested, lost, stopped, atOnce, firstEmpty,
    /** A production of ten days: what the worlds hold, on top of what they built. */
    held: mass(stock), oreRate: sites.filter((s) => s.active && s.output === 'ore').length, population: count(world.pyramid), deaths, breach,
    hungry: Object.keys(life.deadlines).length > 0,
  };
}

const median = (list: number[]) => {
  const sorted = [...list].sort((a, b) => a - b), half = sorted.length >> 1;
  return sorted.length % 2 ? sorted[half]! : (sorted[half - 1]! + sorted[half]!) / 2;
};

/** One line for each speciality, payment and way to play. */
export function worksRound(worlds = 64) {
  return ARCHETYPES.flatMap((speciality) => {
    const indexes = worldsFor(speciality, worlds);
    return PAYMENTS.flatMap((payment) => PACES.map((pace) => {
      const runs = indexes.map((i) => tenDays(i, speciality, payment, pace));
      /** Day of the n-th building, counting day ten for one that is not there. */
      const nth = (n: number) => median(runs.map((r) => r.ends[n - 1] ?? DAYS));
      return {
        speciality, payment, pace, worlds, orders: runs[0]!.orders,
        finished: median(runs.map((r) => r.finished)), third: nth(3), sixth: nth(6),
        meanEnd: median(runs.map((r) => (r.ends.reduce((a, b) => a + b, 0) + DAYS * (r.orders - r.ends.length)) / r.orders)),
        invested: median(runs.map((r) => r.invested)), lost: median(runs.map((r) => r.lost)), stoppedHours: median(runs.map((r) => r.stopped)), atOnce: median(runs.map((r) => r.atOnce)),
        deaths: Math.max(...runs.map((r) => r.deaths)), breaches: runs.reduce((n, r) => n + r.breach, 0),
        hungry: runs.filter((r) => r.hungry).length, population: median(runs.map((r) => r.population)),
      };
    }));
  });
}

/** The best that a loop of starts and abandons can bring back, over every
 * building, every level and every hundredth of the work: a share of what went
 * in. Above a half, the loop would be worth a look; above one, it would pay. */
export function bestAbandon() {
  let best = 0, tried = 0;
  for (const def of Object.values(BUILDINGS))
    for (const [i, cost] of [def.placementCost, ...def.levelUpCost].entries())
      for (let part = 1; part <= 100; part++) {
        const totalMs = BUILD_HOURS_BY_LEVEL[i]! * HOUR_MS;
        const work = { ...newWork(resolveCost(cost, 'temperate'), totalMs), doneMs: Math.floor((totalMs * part) / 100) };
        const taken = toTonnes(usedGrams(work)), back = abandonReturns(work);
        for (const [r, n] of entries(taken)) if (n > 0) best = Math.max(best, (back[r] ?? 0) / n);
        tried++;
      }
  return { best, tried };
}
