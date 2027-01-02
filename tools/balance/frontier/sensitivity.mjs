/** @spec docs/BACKLOG.md §P0.4 | docs/BACKLOG.md#O6-26 | docs/GAME_BOOK.md §19/§22/§27 | docs/DESIGN_GUIDE.md §2.2b */
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import { dimensions, minimal, policies, seedName, simulate } from './campaign.mjs';
import { metric } from './frontier.mjs';
import { report, summary } from './rules.mjs';

// Paired diagnostic runs after observing access pressure and placement
// failures. Change one activity while retaining the other budgets.
export const variants = {
  frequentOrders: { base: 'mixed', scenarios: ['closed'],
    change: { earlyDay: 49, lateDay: 49, repeat: 60 } },
  colonizerOnly: { base: 'mixed', scenarios: ['closed'],
    change: { colonizerOnly: true } },
  noProbes: { base: 'intensive', scenarios: ['closed', 'steady'],
    change: { probeStart: 366 } },
};
const keys = ['players', 'failedJoins', 'worlds', 'unminedT', 'stars', 'ruins',
  'matchDirect', 'matchExtended', 'matchFitted', 'withoutDirect', 'missRate'];
const value = (r, k) => ['players', 'failedJoins'].includes(k) ? r[k] : metric(r, k);

// Equal realized population, paired on the same seed. The primary panel
// keeps every failed request, including the two incomplete mixed histories.
function equalPopulation(data) {
  const rows = [];
  const at = k => data.columns.indexOf(k);
  for (const n of dimensions.sizes) for (const day of dimensions.days) {
    const raw = h => data.groups.find(g => g.n === n && g.day === day &&
      g.policy === 'mixed' && g.scenario === h).raw;
    const closed = raw('closed'), matched = raw('matched');
    const kept = [], excluded = [];
    matched.forEach((v, i) => (v[at('players')] === n ? kept : excluded).push(i));
    const compare = {};
    for (const k of ['worlds', 'unminedT', 'stars', 'ruins']) {
      const read = batch => kept.map(i => batch[i][at(k)] / n);
      const a = read(closed), b = read(matched);
      compare[k] = { closed: summary(a), matched: summary(b),
        difference: summary(b.map((v, i) => v - a[i])) };
    }
    rows.push({ n, day, pairs: kept.length, excluded, compare });
  }
  return rows;
}

export function paired(data) {
  const groups = [];
  const day = 365;
  for (const [name, { base, scenarios, change }] of Object.entries(variants)) {
    assert.deepEqual(policies[base], data.policies[base]);
    for (const n of dimensions.sizes) {
      for (const scenario of scenarios) {
        const ref = data.groups.find(g => g.n === n && g.day === day &&
          g.scenario === scenario && g.policy === base);
        const before = ref.raw.map(row => Object.fromEntries(data.columns.map((k, i) => [k, row[i]])));
        const after = before.map((_, i) => simulate({
          seed: seedName(n, i), founders: n, adds: scenario === 'closed' ? 0 : n,
          days: [day], policy: { ...policies[base], ...change },
        }).get(day));
        const values = {};
        for (const k of keys) {
          const control = before.map(r => value(r, k));
          const variant = after.map(r => value(r, k));
          assert([...control, ...variant].every(Number.isFinite));
          values[k] = { base: summary(control), changed: summary(variant),
            difference: summary(variant.map((x, i) => x - control[i])) };
        }
        groups.push({ name, n, scenario, values, raw: after.map(r => data.columns.map(k => r[k])) });
      }
    }
  }
  return { status: '[TUNE]', variants, day, trials: data.trials, columns: data.columns,
    colonizerOnly: { rangePc: minimal.range, note: 'Omit optional water freight on Civil M departures and direct reach only. Keep the colonizer, settlers, sealed kit and crew reserves.' },
    units: 'Same raw totals and seed order as frontier.json. Players and failures are counts. Other values use the same normalized metrics. Differences are changed minus paired base.',
    equalPopulation: equalPopulation(data), groups };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const data = JSON.parse(readFileSync(new URL('./frontier.json', import.meta.url), 'utf8'));
  process.stdout.write(report(paired(data)));
}
