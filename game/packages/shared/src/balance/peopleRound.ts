/** @spec docs/BACKLOG.md#O2-39 | docs/BALANCE_LOG.md Round 39 | docs/DESIGN_GUIDE.md §3.2/§4.2 */
/** Off-line round: what three peoples change to the delay of the second colony, what
 * they take in ninety days, and when a workshop pays. No database, no server. */
import { CHASSIS_COST, CHASSIS_PARTS_T, OVERHAUL_COST, WEAR_PER_DAY, WORKSHOP_CHASSIS_PER_DAY } from '../chassis.js';
import { mealDays } from '../meals.js';
import { FORGED_OUTPUT, NEW_TEAM_LOSS, VESS_SAVING } from '../mixedTeams.js';
import { headcount, hungryPeoples, peopleCounts, residentNeeds, residentTotals } from '../residents.js';
import { opening, type OpeningOptions } from './starterRound.js';
import { starterWorld } from './starterWorld.js';

const spread = (values: number[]) => {
  const v = [...values].sort((a, b) => a - b), at = (p: number) => v[Math.max(0, Math.ceil(p * v.length) - 1)] ?? null;
  return { n: v.length, p10: at(0.1), median: at(0.5), p90: at(0.9) };
};

export const MIXES = {
  humans: {}, mixed: { mixed: true }, unsettled: { mixed: true, newTeams: true },
} satisfies Record<string, OpeningOptions>;

/** The careers of Round 9 on the same worlds, with and without three peoples. */
export function secondColonyRound(samples = 256) {
  const rows = Object.fromEntries(Object.entries(MIXES).map(([name, options]) =>
    [name, Array.from({ length: samples }, (_, i) => opening(i, options))])) as Record<keyof typeof MIXES, ReturnType<typeof opening>[]>;
  return Object.entries(rows).map(([mix, runs]) => {
    const both = runs.flatMap((run, i) => run.dates.owned != null && rows.humans[i]!.dates.owned != null
      ? [run.dates.owned - rows.humans[i]!.dates.owned!] : []);
    const blocked: Record<string, number> = {};
    for (const run of runs) if (run.blocked) blocked[run.blocked] = (blocked[run.blocked] ?? 0) + 1;
    return { mix, yard: spread(runs.flatMap((r) => r.dates.yard ?? [])), firstBuild: spread(runs.flatMap((r) => r.dates.firstBuild ?? [])),
      owned: spread(runs.flatMap((r) => r.dates.owned ?? [])), delay: spread(both),
      day10: runs.reduce((n, r) => n + r.snapshots[9]!.population, 0) / samples,
      births10: runs.reduce((n, r) => n + r.snapshots[9]!.births, 0) / samples,
      residentsAtDeparture: spread(runs.filter((r) => r.dates.embark != null).map((r) => r.populationAtDecision)),
      worn: spread(runs.filter((r) => r.folk && r.dates.embark != null)
        .map((r) => r.folk!.forged.seniors / headcount(r.folk!.forged))),
      standby: runs.filter((r) => r.table && r.table.awake < 1).length,
      hungry: runs.filter((r) => r.table && r.folk && hungryPeoples(residentNeeds(r.folk, false, 0), r.table).length > 0).length, blocked };
  });
}

/** What the three peoples of a starting world take from its stock each day. */
export function starterTableRound(samples = 1024) {
  const worlds = Array.from({ length: samples }, (_, i) => starterWorld(i, true));
  const days = (key: 'cells' | 'parts', stock: 'fuel_cells' | 'silicon') =>
    spread(worlds.map((w) => (w.stock[stock] ?? 0) / residentNeeds(w.folk!, false, 0)[key]));
  return { forged: spread(worlds.map((w) => peopleCounts(w.folk!).forged)), vess: spread(worlds.map((w) => peopleCounts(w.folk!).vess)),
    actives: spread(worlds.map((w) => residentTotals(w.folk!).actives)), cellsDays: days('cells', 'fuel_cells'),
    mealsDays: spread(worlds.map((w) => mealDays(w.stock, residentNeeds(w.folk!, false, 0).meals))), partsDays: days('parts', 'silicon') };
}

/** One Forged over a year of a hundred days: price of standing still or of being kept up. */
export function upkeepRound(days = 100) {
  const silicon = CHASSIS_PARTS_T * days, wear = (rate: number) => rate * days;
  return { maintained: { silicon: silicon + wear(WEAR_PER_DAY.maintained) * OVERHAUL_COST.silicon,
    steel: wear(WEAR_PER_DAY.maintained) * OVERHAUL_COST.steel_l, overhauls: wear(WEAR_PER_DAY.maintained) },
  neglected: { silicon: wear(WEAR_PER_DAY.neglected) * OVERHAUL_COST.silicon,
    steel: wear(WEAR_PER_DAY.neglected) * OVERHAUL_COST.steel_l, overhauls: wear(WEAR_PER_DAY.neglected) },
  chassis: CHASSIS_COST,
  /** Forged that a workshop at its best crew can keep in service for ever, by level. */
  kept: WORKSHOP_CHASSIS_PER_DAY.map((n) => n / WEAR_PER_DAY.maintained),
  bestTeam: { forged: 1 + FORGED_OUTPUT, vessInputs: 1 - VESS_SAVING, firstDay: 1 - NEW_TEAM_LOSS } };
}

export function peopleRound(samples = 256) {
  return { samples, table: starterTableRound(), upkeep: upkeepRound(), careers: secondColonyRound(samples) };
}
