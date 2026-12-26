/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §§O6.2–O6.5 | docs/FLIGHT.md §§1–6/12 | docs/DESIGN_GUIDE.md §§1–8/11–12/17/19 | docs/BALANCE_LOG.md Rounds 9–12 */
import { STORAGE_BRAKE_START } from '../formulas.js';
import { opening, OPENINGS, type Milestone, type OpeningOptions, type Snapshot } from './starterRound.js';
import { researchFirst, starterStress } from './starterStress.js';
import { STUDY_SEED } from './starterWorld.js';

type Run = ReturnType<typeof opening>;
const times: Milestone[] = ['starterShip', 'probe', 'survey', 'firstFlight', 'trade', 'ore2', 'ore3', 'smelter',
  'housing', 'secondSmelter', 'refinery', 'port', 'yard', 'firstBuild', 'colonyKit', 'refill', 'crew', 'embark',
  'landfall', 'owned'];

function sampleSize(n: number) {
  if (!Number.isSafeInteger(n) || n < 1 || n > 10000) throw new RangeError('Invalid cohort size');
  return n;
}

/** Nearest ranks over observed times only. The count is always part of the statistic. */
function describe(vals: number[]) {
  const n = vals.length;
  vals.sort((a, b) => a - b);
  const at = (p: number) => vals[Math.max(0, Math.ceil(p * n) - 1)] ?? null;
  return { n, min: at(0), p10: at(0.1), median: at(0.5), p90: at(0.9), max: at(1),
    mean: n ? vals.reduce((s, v) => s + v, 0) / n : null };
}

function daily(rows: Snapshot[], i: number) {
  const mean = (f: (s: Snapshot) => number) => rows.reduce((v, r) => v + f(r), 0) / rows.length;
  const food = (s: Snapshot) => (s.stock.food_1 ?? 0) + (s.stock.food_3 ?? 0);
  return { day: i + 1, population: describe(rows.map(s => s.population)),
    natural: mean(s => s.natural), illness: mean(s => s.illness), unemployment: mean(s => s.unemployment),
    famine: mean(s => s.famine), births: mean(s => s.births), employed: mean(s => s.employed),
    vacancies: mean(s => s.vacancies), minWater: Math.min(...rows.map(s => s.stock.water ?? 0)),
    minFood: Math.min(...rows.map(food)), maxFill: Math.max(...rows.map(s => s.storage)),
    braking: rows.filter(s => s.storage > STORAGE_BRAKE_START).length, dead: rows.filter(s => !s.population).length,
    locks: rows.filter(s => s.noOrePath).length };
}

function totals(rows: string[]) {
  const counts: Record<string, number> = {};
  for (const key of rows) counts[key] = (counts[key] ?? 0) + 1;
  return counts;
}

function clockPair(first: Run, other: Run) {
  const comparable = (run: Run) => [run.blocked, run.snapshots, run.audit, run.finalStock, run.tank, run.deadInTransit];
  if (JSON.stringify(comparable(first)) !== JSON.stringify(comparable(other)))
    throw new Error('Ledger drift ' + first.seed);
  let largest = 0;
  for (const t of times) {
    const a = first.dates[t], b = other.dates[t];
    if (a === b) continue;
    if (a == null || b == null) throw new Error('Milestone drift ' + first.seed);
    largest = Math.max(largest, Math.abs(a - b) * 86400);
  }
  if (largest > 3.600001) throw new Error('More than one accelerated millisecond of drift');
  return largest;
}

/** Suppress long per-command traces in the aggregate. Use opening(index, {traceShifts:true})
 * to reproduce all stock, fuel and gas decisions for any individual. */
export function cohort(samples: number, options: OpeningOptions = {}, compareClocks = false) {
  if (compareClocks && (options.history === 'fresh' || options.scale === 3600))
    throw new RangeError('Compare from ordinary speed with a returning account');
  let maxDriftSeconds = 0;
  const runs = Array.from({ length: sampleSize(samples) }, (_, i) => {
    const run = opening(i, options);
    if (compareClocks) maxDriftSeconds = Math.max(maxDriftSeconds, clockPair(run, opening(i, { ...options, scale: 3600 })));
    const { audit, ...rest } = run;
    const hires = audit.filter(entry => entry.event.startsWith('hire ')).map(entry => entry.event.slice(5));
    return { ...rest, hires };
  });
  const days = Array.from({ length: 10 }, (_, i) => daily(runs.map(r => r.snapshots[i]!), i));
  const milestones = Object.fromEntries(times.map(t => {
    const recorded = runs.flatMap(r => r.dates[t] == null ? [] : [r.dates[t]!]);
    return [t, { ...describe(recorded), byDay10: recorded.filter(d => d <= 10).length }];
  })) as Record<Milestone, ReturnType<typeof describe> & { byDay10: number }>;
  const late = runs.filter(r => r.blocked?.startsWith('horizon:'));
  const voyagers = runs.filter(r => r.dates.firstFlight != null);
  const stalls = runs.filter(r => r.snapshots.some(s => s.noOrePath)).length;
  return { samples, policy: runs[0]!.policy, history: runs[0]!.history, scale: runs[0]!.scale, compareClocks,
    maxDriftSeconds, days, milestones, stalls, blocked: totals(runs.map(r => r.blocked ?? 'none')),
    noTemperate: runs.filter(r => !r.temperate).length,
    severeClimateOwned: runs.filter(r => r.dates.owned != null && r.expeditionClimate !== 'temperate').length,
    tradeBefore8: runs.filter(r => (r.dates.trade ?? Infinity) < 8).length,
    noUnassistedReturn: voyagers.filter(r => r.returnShort > 0).length,
    missingReturnU: describe(voyagers.map(r => r.returnShort)),
    hiredWith: totals(runs.flatMap(r => r.hires)),
    crewWaitDays: describe(runs.filter(r => r.dates.crew != null).map(r => r.dates.crew! - r.dates.colonyKit!)),
    transitLoss: describe(runs.filter(r => r.dates.embark != null).map(r => r.deadInTransit)),
    touched: runs.filter(r => r.injected).length, addedOre: runs.reduce((n, r) => n + r.injected, 0),
    replacement: runs.filter(r => r.missing > 0).length, peakBrake: runs.filter(r => r.brake).length,
    unpaid: late.map(r => ({ index: r.index, reason: r.blocked, bill: r.bill, ore: r.finalStock.ore,
      steel: r.finalStock.steel_l, deposit: r.originalOre, left: r.oreLeft })),
    ownedSeeds: runs.filter(r => r.dates.owned != null).map(r => r.index) };
}

function trapSweep(samples: number, guard: boolean) {
  const rows = Array.from({ length: samples }, (_, i) => researchFirst(i, guard));
  return { guard, stops: totals(rows.map(r => r.stop)), immediate: rows.filter(r => r.immediate).length,
    trapped: rows.filter(r => r.trapped).length, byStop: totals(rows.filter(r => r.trapped).map(r => r.stop)),
    first: rows.find(r => r.trapped) ?? null };
}

export function campaignRound(samples = 1024) {
  sampleSize(samples);
  const baseline = OPENINGS.map(policy => cohort(samples, { policy }, true));
  const standard = baseline.find(row => row.policy === 'reserve')!;
  const winners = new Set(standard.ownedSeeds);
  const sensitivity: OpeningOptions[] = [
    { oreFloor: 1310 }, { oreFloor: 1350 }, { oreFloor: 1375 }, { oreFloor: 1400 },
    { diversify: true }, { civilSteel: 90 }, { allowExtreme: true },
  ];
  const matched = (row: typeof standard) => {
    const current = new Set(row.ownedSeeds);
    return { gained: row.ownedSeeds.filter(i => !winners.has(i)).length,
      lost: standard.ownedSeeds.filter(i => !current.has(i)).length };
  };
  return { samples, seed: STUDY_SEED, baseline: baseline.map(r => ({ ...r, ...matched(r) })),
    fresh: ([1, 3600] as const).flatMap(scale => (['control', 'reserve'] as const).map(policy =>
      cohort(samples, { policy, history: 'fresh', scale }))),
    sensitivity: sensitivity.map(change => {
      const row = cohort(samples, change);
      return { change, ...row, ...matched(row) };
    }),
    cargoFirst: cohort(samples, { cargoFirst: true }),
    research: [trapSweep(samples, false), trapSweep(samples, true)], stress: starterStress() };
}

/** Prospective check. The deposit threshold was chosen on 0..1023, never on this set.
 * Above the floor the counterfactual is identical, so reuse the reference receipt. */
export function holdoutRound(samples = 2048) {
  sampleSize(samples);
  const first = 1024, floor = 1375;
  let changed = 0, added = 0, control = 0, normal = 0, raised = 0;
  let saved = 0, lost = 0, fuelFailures = 0, trap = 0, guard = 0;
  const before = [], after = [];
  for (let index = first; index < first + samples; index++) {
    const original = opening(index, { policy: 'control' });
    const main = opening(index);
    const high = main.originalOre < floor ? opening(index, { oreFloor: floor }) : main;
    if (original.dates.owned != null) control++;
    if (original.blocked === 'voyage fuel') fuelFailures++;
    if (main.dates.owned != null) normal++;
    if (high.dates.owned != null) raised++;
    if (high.injected) changed++;
    if (main.dates.owned == null && high.dates.owned != null) saved++;
    if (main.dates.owned != null && high.dates.owned == null) lost++;
    if (researchFirst(index).trapped) trap++;
    if (researchFirst(index, true).trapped) guard++;
    added += high.injected;
    if (main.blocked?.startsWith('horizon:')) before.push(index);
    if (high.blocked?.startsWith('horizon:')) after.push(index);
  }
  return { first, samples, floor, control, normal, raised, changed, added, saved, lost,
    fuelFailures, trap, guard, before, after };
}
