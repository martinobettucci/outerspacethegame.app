/** @spec docs/BACKLOG.md §P0.4 | docs/GAME_BOOK.md §19/§22/§27 | docs/DESIGN_GUIDE.md §2.2b/§3.3/§8.3 | docs/BALANCE_LOG.md Round 10/12/15 */
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { pocket, report, rolls, shared, summary, round } from './rules.mjs';
import { basic, dimensions, fitted, horizons, long, policies, seedName, simulate, upgraded } from './campaign.mjs';
import { cycle, pickupPc, stages } from './extraction.mjs';
import { survey } from './scouting.mjs';

export const replicates = 64;
export const metrics = [
  'worlds', 'unminedT', 'stars', 'ruins', 'near', 'virginT', 'starterT', 'usableT',
  'direct', 'extended', 'withoutDirect', 'withoutExtended', 'dryOre', 'neverLocated',
  'fitted', 'withoutFitted', 'matchDirect', 'matchExtended', 'matchFitted',
  'ruinSites', 'leftShare', 'starterLeftShare', 'knownRuinShare', 'starDrawShare', 'missRate',
];

export function metric(r, key) {
  switch (key) {
    case 'usableT': return (r.unminedT - r.inaccessibleT) / r.players;
    case 'leftShare': return r.unminedT / r.initialT;
    case 'starterLeftShare': return r.starterT / r.starterInitialT;
    case 'knownRuinShare': return r.allRuins ? 1 - r.ruins / r.allRuins : null;
    case 'starDrawShare': return r.withdrawnU / r.starStockU;
    case 'missRate': return r.attempted ? r.missed / r.attempted : null;
    case 'dryOre': return r.dryOre / r.starters;
    default: return r[key] / r.players;
  }
}

export function frontier(trials = replicates) {
  assert(Number.isSafeInteger(trials) && trials > 0);
  const groups = [];
  let columns;
  for (const [name, policy] of Object.entries(policies)) {
    for (const n of dimensions.sizes) {
      for (const scenario of Object.keys(horizons)) {
        const readings = new Map(dimensions.days.map(d => [d, []]));
        const founders = scenario === 'matched' ? n / 2 : n;
        const adds = scenario === 'closed' ? 0 : founders;
        const windows = scenario === 'matched' ? dimensions.days.map(d => [d]) : [dimensions.days];
        for (let i = 0; i < trials; i++) {
          for (const days of windows) {
            const batch = simulate({ seed: seedName(n, i), founders, adds, days, policy });
            for (const [day, r] of batch) readings.get(day).push(r);
          }
        }
        for (const [day, batch] of readings) {
          columns ??= Object.keys(batch[0]);
          const stats = {};
          for (const key of metrics) {
            const xs = batch.map(r => metric(r, key)).filter(x => x != null);
            stats[key] = xs.length ? summary(xs) : null;
          }
          groups.push({ policy: name, scenario, n, day, planned: batch[0].players + batch[0].failedJoins,
            present: summary(batch.map(r => r.players)), stats,
            raw: batch.map(r => columns.map(k => r[k])) });
        }
      }
    }
  }
  return {
    status: '[TUNE]', trials, dimensions, horizons, policies, pocket, stages, survey, cycle, pickupPc,
    simulation: 'Game days. Order and refit budgets are assumptions. No account, payment or DB.',
    admissions: 'One request per new Sovereign. After 512 centre misses, count one failure with no assets or replacement. Denominators use actual admissions in that universe.',
    seeds: 'P0.4-frontier-{n}-{index}, zero-based, same order as each raw array.',
    rawUnits: 'Universe totals. T tonnes, U propulsion units. mostDrawnShare is the largest individual star debit fraction. blockedSight/Nova count rejected attempts. blockedCraft counts pocket-center retries due to ships.',
    reach: 'Physical one-way range from any owned world, excluding reserved targets. direct = basic, extended = long, fitted = enhanced accessories. match = maximum simultaneous distinct targets, one per Sovereign. No sight or readiness requirement.',
    statistics: 'Per Sovereign, except dryOre per starter, shares and missRate per order. Arithmetic mean and nearest-rank p10/p90 across universes. Null when no denominator.',
    geology: 'unminedT includes all seams, usableT excludes non-Nox on poison, virginT counts unowned colonizable worlds only. No stocks, fuel, traces or junk.',
    civilPc: { basic: round(basic.range), upgraded: round(upgraded.range), long: round(long.range),
      fitted: round(fitted.range) },
    rigStress: { maxGrossPerRigDay: shared.harvestYieldPerDay(0), minInitialS: 2_500_000,
      sourcedFrom: 'rollStar: S multiplier ' + rolls.STAR_SIZE_MULT.s + ', minimum stock at lower bound of its uniform draw',
      minContinuousRigsToDrainInYear: Math.ceil(2_500_000 / (shared.harvestYieldPerDay(0) * 365)) },
    columns, groups,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  process.stdout.write(report(frontier(process.argv[2] ? Number(process.argv[2]) : replicates)));
