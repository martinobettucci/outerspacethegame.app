/** @spec docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 */
/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2 | docs/DAT.md §14.90 */
/** @spec docs/BACKLOG.md#O6-18 | docs/OVERHAUL.md §O6.18 | docs/BALANCE_LOG.md §17 | docs/GAME_BOOK.md §12 | docs/GAME_BIBLE.md §3 | docs/DESIGN_GUIDE.md §4.2 */
/** @spec docs/BACKLOG.md#O6-19 | docs/OVERHAUL.md §O6.19 | docs/BALANCE_LOG.md §18 | docs/GAME_BOOK.md §10/12 | docs/GAME_BIBLE.md §3 | docs/POP_V2_PLAN.md | docs/DESIGN_GUIDE.md §3.2-v2 */
/** Off-line comparisons. No exports to the client or authoritative simulation. */
import { planSupplies, type Basket, type Party, type Needs } from './rationPlanner.js';
import { runBlockade, type Lane, type StressCase } from './blockade.js';
import { HULLS } from '../ships.js';
import { industryEfficiency, POP_NEEDS_PER_1000_PER_DAY } from '../formulas.js';
import { weightedHeads, jobsOptimal } from '../popv2.js';
import { RECIPES } from '../recipes.js';

/** The hypotheses of round 17, on the crew ration of that day. The table
 * served by the game is PEOPLE_NEEDS (BALANCE_LOG Round 35). */
export const diets: Needs = {
  general: { water: 10, air: 0.6, food: 10 },
  synthetic: { water: 3, charge: 2.5 },
  adapted: { water: 8, air: 0.3, cultured: 8, substitute: 10, silicon: 1 },
};
const mealSilicon = RECIPES.food_3.inputs.silicon! / RECIPES.food_3.outputs.food_3!;
const cellSilicon =
  RECIPES.cells_from_temperate.inputs.silicon! / RECIPES.cells_from_temperate.outputs.fuel_cells!;
export const watches = {
  human: { general: 1, synthetic: 0, adapted: 0 },
  forged: { general: 0, synthetic: 1, adapted: 0 },
  vess: { general: 0, synthetic: 0, adapted: 1 },
  mixed: { general: 1, synthetic: 1, adapted: 1 },
};
export const stocks = (days: number, c: Party, adapter = false): Basket => {
  const { general: g, synthetic: s, adapted: a } = diets;
  const { general: h, synthetic: f, adapted: v } = c;
  const kg = (n: number) => Math.round(n * days * 1e9) / 1e9;
  return {
    water: kg(h * g.water + f * s.water + v * a.water),
    air: kg(g.air * h + a.air * v),
    regular: kg(h * g.food + (adapter ? v * a.substitute : 0)),
    cultured: kg(adapter ? 0 : a.cultured * v),
    charge: kg(s.charge * f),
    silicon: kg(adapter ? a.silicon * v : 0),
  };
};
function mass(s: Basket) {
  return Object.values(s).reduce((a, b) => a + b, 0);
}
// The starter holds old generic rations. Treat them as regular in the naive migration.
const starter: Basket = { regular: 2000, water: 2000, air: 2000, silicon: 0, charge: 0, cultured: 0 };
export function watchTrials() {
  return Object.entries(watches).map(([name, c]) => {
    const days = HULLS.cargo_s.survivalCrewDays;
    const heads = c.general + c.synthetic + c.adapted;
    const per = stocks(1, c);
    const initial = planSupplies(c, starter, diets, days, false);
    const reserve = stocks(200, c);
    return {
      name,
      heads,
      kgDaily: mass(per),
      equalMassDays: (mass(stocks(days, watches.human)) * heads) / mass(per),
      starterDays: initial.supportedDays,
      missing: initial.shortage,
      nominalKg: mass(stocks(days, c)),
      pioneerKg: mass(reserve),
      pioneerDays: planSupplies(c, reserve, diets, 201, false).supportedDays,
      siliconPerDay: per.charge * cellSilicon + per.cultured * mealSilicon,
    };
  });
}

export const policies = {
  shared: 'balanced',
  parts: ['parts', 'meals', 'fleet'],
  meals: ['meals', 'fleet', 'parts'],
  fleet: ['fleet', 'parts', 'meals'],
} as const satisfies Record<string, StressCase['strategy']>;
export type Priority = keyof typeof policies;
// Daily stress at constant census, 35 active members per community.
// Each crew runs a separate level 1 refinery. The common output index
// is normalized at their shared optimum (no individual folklore bonus).
export function colonyTrial(policy: Priority) {
  const forgings = 35;
  const vess = { children: 10, actives: 35, seniors: 5 };
  const headcount = 2 * 50 + forgings;
  const seats = jobsOptimal('refinery', 1, headcount);
  const demand: Record<Lane, number> = {
    parts: forgings * 0.4, // 0.4 kg Si / active chassis / day
    meals: weightedHeads(vess) * POP_NEEDS_PER_1000_PER_DAY.food * mealSilicon,
    fleet: 24 * cellSilicon, // 24 kg of cells / day
  };
  const day = demand.parts + demand.meals + demand.fleet;
  const shipments = Array.from({ length: 16 }, (_, i) => (i < 4 ? day : i < 12 ? day / 2 : day * 1.5));
  const buffers = { ...demand };
  const report = runBlockade({
    days: shipments.length,
    initial: 0,
    shipments,
    buffers,
    capacities: { parts: 28, meals: 88, fleet: 24 },
    demand,
    strategy: policies[policy],
  });
  const online = report.timeline.map((r) => {
    const output = (n: number) => industryEfficiency(n / seats);
    // Biological hunger is expressed in ration-days; it does not instantly kill workers.
    return {
      day: r.day + 1,
      parts: r.fraction.parts,
      meals: r.fraction.meals,
      fleet: r.fraction.fleet,
      idle: forgings * (1 - r.fraction.parts),
      lostShifts: output(forgings) - output(forgings * r.fraction.parts),
    };
  });
  const recovery = online.find((r) => r.day > 12 && r.parts === 1 && r.meals === 1 && r.fleet === 1)?.day;
  return {
    policy,
    demand,
    day,
    report,
    shipments,
    online,
    recovery,
    fullReserve:
      1 +
      (report.timeline.find(
        (row) =>
          row.day >= 12 && Object.entries(demand).every(([k, n]) => row.buffers[k as Lane] >= n - 1e-8),
      )?.day ?? -1),
    idle: report.missed.parts / 0.4,
    missedMeals: report.missed.meals / mealSilicon,
    missedCharge: report.missed.fleet / cellSilicon,
    lostShifts: online.reduce((s, r) => s + r.lostShifts, 0),
  };
}
