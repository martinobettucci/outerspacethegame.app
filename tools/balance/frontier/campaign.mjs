/** @spec docs/BACKLOG.md §P0.4 | docs/GAME_BOOK.md §3/§4/§19/§22/§27 | docs/DESIGN_GUIDE.md §2.2b/§3.3/§8.3 | docs/BALANCE_LOG.md Round 12/13/15 */
import assert from 'node:assert/strict';
import { departure, dist, fitFor, round, scopePc, shared, sum, trip } from './rules.mjs';
import { around, interpolate, join, look, settle, universe } from './pockets.mjs';
import { awayCraft, geology, noxRun, withdrawn } from './extraction.mjs';
import { launch, scoutDay } from './scouting.mjs';

// [TUNE] Capacity scenarios, not frequencies inferred from the small returning
// cohort. Endowment, recruitment, construction and continuing demand are assumed.
export const policies = {
  late: { earlyDay: 225, lateDay: 225, repeat: 225, upgradedFrom: null,
    telescope: [7, 90, 240], probeStart: 90, probePeriod: 120, chain: false,
    mines: [1, 1, 2, 2], runPct: 25, rigStart: 60, rigPeriod: 30, rigs: 1, noxPeriod: 120 },
  mixed: { earlyDay: 49, lateDay: 225, repeat: 180, upgradedFrom: null,
    telescope: [3, 30, 90], probeStart: 45, probePeriod: 60, chain: false,
    mines: [1, 2, 3, 3], runPct: 50, rigStart: 30, rigPeriod: 14, rigs: 1, noxPeriod: 60 },
  intensive: { earlyDay: 49, lateDay: 49, repeat: 60, upgradedFrom: 120,
    telescope: [2, 14, 30], probeStart: 20, probePeriod: 20, chain: true,
    mines: [1, 3, 4, 5], runPct: 100, rigStart: 15, rigPeriod: 8, rigs: 4, noxPeriod: 30 },
};

function civil(key, upgrades, accessories = [], cargo = { water: 1 }) {
  const h = shared.HULLS[key];
  const used = shared.containersUsedTotal(cargo, [shared.COLONIZER_ITEM_KEY]);
  assert(shared.canSettleWithHull(h) && shared.minimumEmbarkation() <= h.pax);
  const { drive, stores } = departure(key, fitFor(key, used, upgrades, accessories), 'cold');
  return { drive, stores, range: Math.min(stores.fuelRange, stores.crewRange) };
}
export const basic = civil('civil_m', {});
export const minimal = civil('civil_m', {}, [], {});
export const upgraded = civil('civil_m', { fuel: 3 });
export const long = civil('civil_l', { fuel: 3 });
export const fitted = civil('civil_l', { fuel: 3 },
  ['course_optimizer_enhanced', 'trim_vanes_enhanced', 'cargo_netting_enhanced']);

function order(u, player, day, policy, pending) {
  u.orders++;
  const ship = policy.upgradedFrom != null && day - player.day >= policy.upgradedFrom ? upgraded
    : policy.colonizerOnly ? minimal : basic;
  let origin, best, pc = Infinity;
  for (const b of player.bases) {
    if (day - b.since < shared.COLONY_GRACE_DAYS) continue;
    for (const w of around(u, b, Math.min(ship.range, scopePc(b.level)))) {
      if (!w.eligible || w.owner || w.pending) continue;
      const d = dist(b, w);
      if (d >= 0.5 && d < pc) { best = w; pc = d; origin = b; }
    }
  }
  if (!best) { u.unmet++; return; }
  const leg = trip(pc, ship.drive, ship.stores);
  assert(leg.outward);
  const due = day + Math.ceil(leg.outboundDays + shared.COLONY_ESTABLISH_HOURS / 24);
  // Optimistic, coordinated reservations avoid lost expeditions. Count
  // the planet as unowned until arrival and establishment have elapsed.
  best.pending = true;
  const at = now => interpolate(origin, best, Math.min(1, (now - day) / leg.outboundDays));
  u.voyages.add(at);
  pending(due, () => { u.voyages.delete(at); settle(u, player, best, due); });
}

// One simultaneous, distinct target per Sovereign. An augmenting path
// can reassign earlier choices so that a flexible player never blocks a
// player with only one destination. Inputs are sets of world references.
export function maximumMatching(options) {
  const taken = new Map();
  const seen = new Int32Array(options.length);
  function claim(i, stamp) {
    if (seen[i] === stamp) return false;
    seen[i] = stamp;
    for (const w of options[i]) {
      if (!taken.has(w)) { taken.set(w, i); return true; }
    }
    for (const w of options[i]) {
      if (claim(taken.get(w), stamp)) { taken.set(w, i); return true; }
    }
    return false;
  }
  for (let i = 0; i < options.length; i++) claim(i, i + 1);
  return taken.size;
}

export function reach(u, localShip = basic) {
  const direct = new Set(), extended = new Set(), geared = new Set(), known = new Set();
  const shortChoices = [], longChoices = [], bestChoices = [];
  let withoutDirect = 0, withoutExtended = 0, withoutFitted = 0;
  for (const player of u.players) {
    const a = new Set(), b = new Set(), c = new Set();
    for (const home of player.bases) {
      for (const w of around(u, home, fitted.range)) {
        if (!w.eligible || w.owner || w.pending) continue;
        const d = dist(home, w);
        if (d < 0.5) continue;
        c.add(w);
        geared.add(w);
        if (d > long.range) continue;
        b.add(w);
        extended.add(w);
        if (d <= localShip.range) {
          a.add(w);
          direct.add(w);
          if (d <= scopePc(home.level)) known.add(w);
        }
      }
    }
    shortChoices.push(a);
    longChoices.push(b);
    bestChoices.push(c);
    if (!a.size) withoutDirect++;
    if (!b.size) withoutExtended++;
    if (!c.size) withoutFitted++;
  }
  return { direct: direct.size, extended: extended.size, fitted: geared.size, inSightDirect: known.size,
    withoutDirect, withoutExtended, withoutFitted, matchDirect: maximumMatching(shortChoices),
    matchExtended: maximumMatching(longChoices), matchFitted: maximumMatching(bestChoices) };
}

export function snapshot(u, day, policy) {
  const free = u.worlds.filter(b => b.eligible && !b.owner);
  const unknown = free.filter(b => b.ruins.length && !b.inspected);
  const draws = u.stars.map(s => withdrawn(s, day, policy));
  const stock = sum(u.stars.map(s => s.fuelStock));
  const starters = u.owned.filter(w => w.kind === 'starter').length;
  const bonus = u.worlds.filter(w => w.kind === 'bonus').length;
  const colonies = u.owned.length - starters;
  assert.equal(u.candidates, bonus + u.skips);
  assert.equal(u.orders, u.unmet + colonies + free.filter(w => w.pending).length);
  assert.equal(u.worlds.filter(w => w.eligible).length, u.owned.length + free.length);
  const values = {
    players: u.players.length, failedJoins: u.failedJoins,
    worlds: free.length, near: free.filter(w => w.kind === 'wild').length,
    starters, colonies, attempted: u.orders, missed: u.unmet, bonus, skipped: u.skips,
    blockedSight: u.blockedSight, blockedNova: u.blockedNova, blockedCraft: u.blockedCraft,
    ...reach(u, policy.colonizerOnly ? minimal : basic), ...geology(u, day, policy),
    stars: u.stars.filter((s, i) => s.fuelStock > draws[i]).length,
    flares: u.stars.filter((s, i) => shared.starIsFlaring(s.fuelStock - draws[i], s.fuelStock)).length,
    starStockU: stock, withdrawnU: sum(draws), mostDrawnShare: Math.max(...draws.map((v, i) => v / u.stars[i].fuelStock)),
    allRuins: sum(u.worlds.map(w => w.ruins.length)), ruins: sum(unknown.map(w => w.ruins.length)),
    neverLocated: sum(unknown.filter(w => !w.located).map(w => w.ruins.length)),
    ruinSites: unknown.length, launches: u.launches,
  };
  assert(Object.values(values).every(v => Number.isFinite(v) && v >= 0));
  return Object.fromEntries(Object.entries(values).map(([k, v]) => [k, round(v)]));
}

export function simulate({ seed, founders, adds, days, policy }) {
  const u = universe(seed);
  const events = new Map();
  const pending = (day, f) => {
    if (!events.has(day)) events.set(day, []);
    events.get(day).push(f);
  };
  const last = Math.max(...days);
  for (let i = 0; i < founders; i++) assert(join(u, 0), 'Founding cohort must fit');
  const readings = new Map();
  if (days.includes(0)) readings.set(0, snapshot(u, 0, policy));
  for (let day = 1; day <= last; day++) {
    for (const f of events.get(day) ?? []) f();
    events.delete(day);
    for (const home of u.owned) {
      const age = day - home.since;
      const level = policy.telescope.indexOf(age) + 1;
      if (level > home.level) look(u, home, level);
    }
    const target = founders + Math.round(adds * day / last);
    // One request per prospective player, no replacement seed or silent retry.
    if (u.players.length + u.failedJoins < target) u.craft = awayCraft(u, day, policy);
    while (u.players.length + u.failedJoins < target) join(u, day);
    scoutDay(u, policy);
    const expeditions = [];
    for (const player of u.players) {
      const age = day - player.day;
      const first = player.early ? policy.earlyDay : policy.lateDay;
      if (age >= first && (age - first) % policy.repeat === 0) expeditions.push(player);
      if (age >= policy.probeStart && (age - policy.probeStart) % policy.probePeriod === 0)
        launch(u, player);
      if (age > 0 && age % policy.noxPeriod === 0) noxRun(u, player, day, pending);
    }
    for (const p of expeditions.sort((a, b) => a.priority - b.priority)) order(u, p, day, policy, pending);
    if (days.includes(day)) readings.set(day, snapshot(u, day, policy));
  }
  return readings;
}

export const dimensions = { sizes: [10, 50, 200], days: [30, 90, 180, 365] };
export const seedName = (n, index) => 'P0.4-frontier-' + n + '-' + index;
export const horizons = {
  closed: 'All N founding Sovereigns at day 0',
  steady: 'N founders plus round(N * day / 365) admission requests',
  matched: 'N/2 founders plus round(N/2 * day / horizon) requests, independent run per horizon',
};
