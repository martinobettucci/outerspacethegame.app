/** @verifies docs/BACKLOG.md §P0.4 | docs/GAME_BOOK.md §19/§22/§27 | docs/DESIGN_GUIDE.md §2.2b/§8.3 | docs/FLIGHT.md §8/§12 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { dimensions, horizons, policies, seedName, simulate } from './campaign.mjs';
import { metric, metrics, replicates } from './frontier.mjs';
import { round, shared, sum, summary } from './rules.mjs';
import { cases, forecast, fuels, sets } from './flight.mjs';
import { variants } from './sensitivity.mjs';

const load = name => JSON.parse(readFileSync(new URL(name + '.json', import.meta.url), 'utf8'));
const a = load('frontier'), b = load('chemistry'), c = load('sensitivity');
const unpack = row => Object.fromEntries(a.columns.map((k, i) => [k, row[i]]));
const get = (policy, scenario, n, day) =>
  a.groups.find(g => g.policy === policy && g.scenario === scenario && g.n === n && g.day === day);
const total = obj => sum(Object.values(obj));
const close = (x, y) => assert(Math.abs(x - y) < 1e-4, x + ' != ' + y);

test('all profiles, horizons, population requests and seed counts are present', () => {
  for (const data of [a, b, c]) {
    assert.equal(data.trials, replicates);
    assert.equal(data.status, '[TUNE]');
  }
  assert.deepEqual(a.policies, policies);
  assert.deepEqual(a.dimensions, dimensions);
  assert.deepEqual(a.horizons, horizons);
  assert.equal(a.groups.length, 108);
  for (const p in policies) for (const h in horizons) for (const n of dimensions.sizes) {
    for (const day of dimensions.days) {
      const row = get(p, h, n, day);
      assert.equal(row.planned, h === 'steady' ? n + Math.round(n * day / 365) : n);
      assert.equal(row.raw.length, replicates);
      if (h === 'closed') assert.equal(row.present.mean, n);
    }
  }
});

test('stocks, withdrawals, reservations, matched access and discovery are bounded in every run', () => {
  assert.deepEqual(a.columns, c.columns);
  for (const g of [...a.groups, ...c.groups]) for (const row of g.raw) {
    assert.equal(row.length, a.columns.length);
    assert(row.every(v => Number.isFinite(v) && v >= 0));
    const r = unpack(row);
    if ('planned' in g) assert.equal(r.players + r.failedJoins, g.planned);
    else assert.equal(r.players + r.failedJoins, g.scenario === 'closed' ? g.n : 2 * g.n);
    assert(r.starters >= r.players && r.stars >= r.players && r.stars <= r.players + r.bonus);
    assert(r.near <= r.worlds && r.starterT <= r.starterInitialT);
    assert(r.starterT + r.virginT + r.inaccessibleT <= r.unminedT + 1e-5);
    close(r.initialT, r.minedT + r.liftedT + r.unminedT);
    assert(r.withdrawnU < r.starStockU && r.mostDrawnShare < 1 - shared.STAR_FLARE_FRACTION);
    assert.equal(r.flares, 0);
    assert(r.neverLocated <= r.ruins && r.ruins <= r.allRuins && r.ruinSites <= r.ruins);
    assert(r.ruinSites <= r.worlds);
    const reserved = r.attempted - r.missed - r.colonies;
    assert(reserved >= 0 && r.fitted <= r.worlds - reserved);
    assert(r.direct <= r.extended && r.extended <= r.fitted && r.inSightDirect <= r.direct);
    assert(r.matchDirect <= r.matchExtended && r.matchExtended <= r.matchFitted);
    for (const k of ['direct', 'extended', 'fitted']) {
      const suffix = k[0].toUpperCase() + k.slice(1);
      const m = r['match' + suffix];
      assert(m <= r[k] && m + r['without' + suffix] <= r.players);
    }
  }
});

test('closed runs never gain worlds, unmined tonnes, stars or unseen ruins', () => {
  for (const p in policies) for (const n of dimensions.sizes) {
    const rows = dimensions.days.map(d => get(p, 'closed', n, d).raw.map(unpack));
    for (let i = 0; i < replicates; i++) {
      for (let j = 1; j < rows.length; j++) {
        const prev = rows[j - 1][i], r = rows[j][i];
        for (const k of ['worlds', 'unminedT', 'stars', 'ruins', 'neverLocated']) assert(r[k] <= prev[k]);
        for (const k of ['allRuins', 'starStockU', 'initialT', 'bonus']) assert.equal(r[k], prev[k]);
        assert(r.withdrawnU >= prev.withdrawnU && r.minedT >= prev.minedT);
      }
    }
  }
});

test('means and nearest-rank bands recompute from all raw universes', () => {
  for (const g of a.groups) {
    const rows = g.raw.map(unpack);
    assert.deepEqual(g.present, summary(rows.map(r => r.players)));
    for (const k of metrics) {
      const values = rows.map(r => metric(r, k)).filter(x => x != null);
      assert.deepEqual(g.stats[k], values.length ? summary(values) : null);
    }
  }
});

test('paired sensitivity deltas preserve the base, denominator and seed order', () => {
  assert.deepEqual(c.variants, variants);
  assert.equal(c.groups.length, 12);
  for (const g of c.groups) {
    const original = get(variants[g.name].base, g.scenario, g.n, c.day).raw.map(unpack);
    const changed = g.raw.map(unpack);
    assert.equal(changed.length, original.length);
    for (const [k, stats] of Object.entries(g.values)) {
      const read = r => k === 'failedJoins' || k === 'players' ? r[k] : metric(r, k);
      const base = original.map(read), after = changed.map(read);
      assert.deepEqual(stats.base, summary(base));
      assert.deepEqual(stats.changed, summary(after));
      assert.deepEqual(stats.difference, summary(after.map((v, i) => v - base[i])));
    }
    if (g.name === 'noProbes') assert(changed.every(r => r.launches === 0));
  }
});

test('equal population comparisons exclude the same incomplete pairs on both sides', () => {
  assert.equal(c.equalPopulation.length, 12);
  for (const g of c.equalPopulation) {
    const matched = get('mixed', 'matched', g.n, g.day).raw.map(unpack);
    const closed = get('mixed', 'closed', g.n, g.day).raw.map(unpack);
    assert.deepEqual(g.excluded, matched.flatMap((r, i) => r.players === g.n ? [] : [i]));
    assert.equal(g.pairs, replicates - g.excluded.length);
    for (const [k, stats] of Object.entries(g.compare)) {
      const select = rows => rows.filter((_, i) => !g.excluded.includes(i)).map(r => r[k] / g.n);
      const one = select(closed), two = select(matched);
      assert.deepEqual(stats.closed, summary(one));
      assert.deepEqual(stats.matched, summary(two));
      assert.deepEqual(stats.difference, summary(two.map((v, i) => v - one[i])));
    }
  }
});

test('replay of mixed ten-founder cohort agrees at each checkpoint', () => {
  const simulated = simulate({ founders: 10, adds: 10, days: dimensions.days,
    seed: seedName(10, 0), policy: policies.mixed });
  for (const [day, r] of simulated)
    assert.deepEqual(r, unpack(get('mixed', 'steady', 10, day).raw[0]));
});

test('every row of the chemistry grid replays using the shared formulas', () => {
  assert.deepEqual(b.sets, sets);
  assert.deepEqual(b.fuels, fuels);
  const grid = [...cases()];
  assert.equal(grid.length, 1725);
  assert.deepEqual(b.grid, grid.map(({ key, profile, pc, field }) => [key, profile.name, pc, field]));
  for (const [set, r] of Object.entries(b.results)) {
    assert.equal(r.raw.length, b.grid.length * fuels.length);
    assert.deepEqual(Object.keys(r.byHull), shared.ALL_HULL_KEYS);
    for (const [i, { key, profile, pc, field }] of grid.entries()) {
      for (const [j, fuel] of fuels.entries()) {
        const quote = forecast(key, profile, pc, field, set, fuel);
        const row = r.raw[i * fuels.length + j];
        assert.deepEqual(row, b.fields.map(k => typeof quote[k] === 'number' ? round(quote[k]) : quote[k]));
        if (!shared.HULLS[key]) assert.deepEqual(row, b.results.current.raw[i * fuels.length]);
        if (quote.returnReady) assert(quote.outward);
      }
    }
    for (const fuel of fuels) {
      for (const [k, value] of Object.entries(r.byFuel[fuel]))
        assert.equal(sum(Object.values(r.byHull).map(h => h[fuel][k])), value);
    }
  }
});

test('conditional dominance, supply and trade comparisons reconcile', () => {
  const supply = b.supply.total;
  const N = replicates * sum(dimensions.sizes);
  assert.equal(total(supply.natal), N);
  assert.equal(sum(supply.masks), N);
  assert.equal(supply.masks[0], 0);
  for (const site of b.supply.sites) {
    const closed = get('mixed', 'closed', site.n, 30).raw.map(unpack);
    site.raw.forEach((s, i) => {
      assert.equal(total(s.stars), closed[i].stars);
      close(total(s.units), closed[i].starStockU);
      assert.equal(total(s.natal), site.n);
      assert.equal(sum(s.masks), site.n);
    });
  }
  for (const [k, r] of Object.entries(b.results)) {
    const trade = supply.trade[k];
    assert.equal(trade.delivered, supply.trade.current.delivered + trade.gainedDelivery - trade.lostDelivery);
    assert(trade.returned <= trade.delivered && trade.empty <= N);
    for (const card of [r.local, r.equal]) {
      assert.equal(card.multipleViable + total(card.soleFeasible), card.comparable);
      for (const f of fuels) {
        assert(card.soleFeasible[f] <= card.best[f] && card.best[f] <= card.nondominated[f]);
        assert(card.soleFeasible[f] <= card.bestWithSignature[f] &&
          card.bestWithSignature[f] <= card.nondominatedWithSignature[f]);
        assert(card.nondominated[f] <= card.opportunities[f]);
      }
      for (const t of card.service) assert.equal(total(t.fastest) + t.ties, card.multipleViable);
    }
  }
});

test('decisions distinguish strict dominance from a sole feasible route', () => {
  const flat = b.results.flat, economy = b.results.economy;
  assert.equal(flat.equal.best.hot, flat.equal.comparable);
  assert.equal(flat.local.best.hot, flat.local.opportunities.hot);
  assert(flat.equal.bestWithSignature.hot < flat.equal.best.hot);
  for (const card of [economy.equal, economy.local]) {
    assert.deepEqual(card.best, card.soleFeasible);
    assert.deepEqual(card.bestWithSignature, card.soleFeasible);
    for (const f of fuels) assert(card.service.some(t => t.fastest[f] > 0));
  }
  for (const row of Object.values(economy.byFuel)) assert.equal(row.lostOut + row.lostBack, 0);
  assert.equal(b.supply.total.trade.economy.lostEmpty + b.supply.total.trade.economy.lostDelivery, 0);
});
