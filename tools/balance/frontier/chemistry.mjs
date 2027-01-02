/** @spec docs/BACKLOG.md §P0.4 | docs/GAME_BOOK.md §8/§19/§22/§27 | docs/DESIGN_GUIDE.md §8.1–8.4 | docs/FLIGHT.md §8/§12 */
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { cases, courses, dominance, forecast, fuels, monitor, profiles, sets } from './flight.mjs';
import { availability, grades } from './supply.mjs';
import { report, round, shared } from './rules.mjs';
import { replicates } from './frontier.mjs';

const keyed = f => Object.fromEntries(fuels.map(k => [k, f()]));
const zeros = () => keyed(() => 0);
const service = [0, 0.5, 1].map(d => shared.HARVEST_D_SAFE_PC + d).map(pc => ({
  pc, net: shared.harvestYieldPerDay(pc) - shared.hoverIdleFuelUPerDay('cargo', 's'),
}));
const scoring = () => ({ equal: scorecard(), local: scorecard() });
function scorecard() {
  return { comparable: 0, multipleViable: 0, opportunities: zeros(), soleFeasible: zeros(),
    best: zeros(), bestWithSignature: zeros(), nondominated: zeros(), nondominatedWithSignature: zeros(),
    service: service.map(x => ({ ...x, fastest: zeros(), ties: 0, gaps: [] })) };
}

function score(card, legs, allowed, weight) {
  if (allowed.length < 2 || !weight) return;
  const ordinary = dominance(legs, allowed, false);
  if (!ordinary.viable.length) return;
  card.comparable += weight;
  for (const f of allowed) card.opportunities[f] += weight;
  if (ordinary.viable.length > 1) {
    card.multipleViable += weight;
    for (const rate of card.service) {
      // One matching Cargo S rig-day is the opportunity cost of 1/net
      // days per unit. No waiting, market price, port or repair assumed.
      const days = f => legs[f].outboundDays + legs[f].burn / rate.net;
      const sorted = ordinary.viable.map(days).sort((a, b) => a - b);
      const fastest = sorted[0];
      rate.gaps.push([(sorted[1] - fastest) * 24 * 60, weight]);
      const best = ordinary.viable.filter(f => days(f) <= fastest + 1e-10);
      if (best.length > 1) rate.ties += weight;
      else rate.fastest[best[0]] += weight;
    }
  } else card.soleFeasible[ordinary.viable[0]] += weight;
  const signature = dominance(legs, allowed, true);
  for (const f of ordinary.best) card.best[f] += weight;
  for (const f of ordinary.frontier) card.nondominated[f] += weight;
  for (const f of signature.best) card.bestWithSignature[f] += weight;
  for (const f of signature.frontier) card.nondominatedWithSignature[f] += weight;
}

function finish(card) {
  for (const rate of card.service) {
    let remaining = Math.ceil(card.multipleViable / 2);
    rate.overRetool = 0;
    rate.medianMarginMinutes = null;
    for (const [gap, weight] of rate.gaps.sort(([a], [b]) => a - b)) {
      if (remaining > 0 && weight >= remaining) rate.medianMarginMinutes = round(gap);
      remaining -= weight;
      if (gap > 60 * shared.RETOOL_HOURS) rate.overRetool += weight;
    }
    delete rate.gaps;
  }
}

function readiness() {
  return { cells: 0, outward: 0, returned: 0, lostOut: 0, gainedOut: 0, lostBack: 0, gainedBack: 0 };
}

function count(row, now, base) {
  row.cells++;
  row.outward += Number(now.outward);
  row.returned += Number(now.returnReady);
  row.lostOut += Number(base.outward && !now.outward);
  row.gainedOut += Number(!base.outward && now.outward);
  row.lostBack += Number(base.returnReady && !now.returnReady);
  row.gainedBack += Number(!base.returnReady && now.returnReady);
}

const fields = ['outboundDays', 'homeDays', 'burn', 'arrivalFuel', 'fuelMargin', 'crewMargin',
  'hp', 'visibleDays', 'rimDays', 'outward', 'returnReady'];

export function chemistry(trials = replicates) {
  assert(Number.isSafeInteger(trials) && trials > 0);
  const supply = availability(trials);
  const results = Object.fromEntries(Object.keys(sets).map(s =>
    [s, { ...scoring(), byFuel: keyed(readiness), byHull: {}, raw: [] }]));
  const grid = [];
  for (const { key, profile, pc, field } of cases()) {
    grid.push([key, profile.name, pc, field]);
    const baseline = forecast(key, profile, pc, field, 'current', fuels[0]);
    for (const [set, r] of Object.entries(results)) {
      const legs = {};
      for (const fuel of fuels) {
        const leg = forecast(key, profile, pc, field, set, fuel);
        if (!shared.HULLS[key] || set === 'current') assert.deepEqual(leg, baseline);
        legs[fuel] = leg;
        r.raw.push(fields.map(k => typeof leg[k] === 'number' ? round(leg[k]) : leg[k]));
        if (shared.HULLS[key]) {
          count(r.byFuel[fuel], leg, baseline);
          const hull = r.byHull[key] ??= keyed(readiness);
          count(hull[fuel], leg, baseline);
        }
      }
      if (!shared.HULLS[key]) continue;
      score(r.equal, legs, fuels, 1);
      supply.total.masks.forEach((weight, mask) => score(r.local, legs, grades(mask), weight));
    }
  }
  const fits = {};
  for (const key of [...shared.ALL_HULL_KEYS, 'probe', 'personal']) fits[key] = profiles(key);
  for (const r of Object.values(results)) { finish(r.equal); finish(r.local); }
  return {
    status: '[TUNE]', trials, sets, fuels, courses, monitor, fits, grid, fields, supply, results,
    modifiers: ['speed and ordinary speed', 'burn per pc', 'unshielded transit field HP/day',
      'counterfactual hostile scan radius against this hull'],
    gridKey: '[hull, fit, pc, field]. Raw rows indexed by grid index * fuel count + fuel index. Unrounded comparisons. HP and exposure are outward forecasts only. Infeasible legs are quotes, never counted as completed.',
    supplyKey: 'Same founding seeds as frontier. Bits 1/2/4 cold/hot/gas. Natal only at birth. Local is optimistic visible tanker sourcing. Each site raw array is ordered by seed. Distance sums nearest foreign starter pc. Trade carries 1 T outward then returns empty with an assumed matching natal seller.',
    scoring: 'Among typed one-way quotes with at least two available grades and at least one viable, strict Pareto wins include sole feasible cases. Compare lower ETA, burn and actual HP loss, then add central and grazing exposure days. Nondominated includes ties. Local weights identical mission grids by measured home masks. Counts are conditional comparisons, not traffic frequencies.',
    serviceKey: 'Among cells with two or more viable choices, minimize outbound days + burn / net matching Cargo S rig yield. No transport or repairs. Median gap to second by nearest rank, in game minutes. overRetool counts gaps exceeding the ordinary yard retool delay. An existing engine cannot be retuned.',
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  process.stdout.write(report(chemistry(process.argv[2] ? Number(process.argv[2]) : replicates)));
