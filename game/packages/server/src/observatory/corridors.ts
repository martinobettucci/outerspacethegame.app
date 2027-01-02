/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import { RESOURCES } from '@atg/shared';
import { currency, prints } from './volume.js';
import { asGoods, records, type Timeline } from './timeline.js';
import { passageSummary, type Passage, type TickQuote, type Goods } from './passageLedger.js';
import type { Observation } from './journal.js';

/** Rations lose their variety when they enter life support. Value a tonne
 * from the last external cell quote of any food variety. Never choose a
 * future quotation, even from a later receipt in the same game millisecond. */
function rates(t: Timeline) {
  const quotes: TickQuote[] = [];
  for (const { give, take, given, taken, at } of prints(t)) {
    if (give === take || (give !== currency && take !== currency) || at >= t.end) continue;
    const resource = give === currency ? take : give;
    const unit = give === currency ? given / taken : taken / given;
    quotes.push({ resource, at: at + 1, unit });
    if (/^food_[123]$/.test(resource)) quotes.push({ resource: 'ration', at: at + 1, unit });
  }
  return quotes;
}

type Account = Record<string, number>;
const MEALS = ['food_1', 'food_2', 'food_3', 'food', 'cultured'];
function post(goods: Goods | null, ledger: Account) {
  if (!goods) return false;
  for (const [key, n] of Object.entries(goods)) {
    if (!Object.hasOwn(RESOURCES, key) || !Number.isFinite(n) || n < 0) return false;
    ledger[key] = (ledger[key] ?? 0) + n;
  }
  return true;
}
function stores(begin: Observation, land: Observation, ledger: Account) {
  const a = asGoods(begin.data, 'stores'),
    b = asGoods(land.data, 'stores');
  if (!a || !b) return false;
  // The meals count together, whatever their kind. A flight observed before the
  // kinds were kept aboard wrote `food` and `cultured`.
  const read = (from: Goods, key: string) => (key !== 'ration' ? Number(from[key])
    : MEALS.some((name) => from[name] != null) ? MEALS.reduce((sum, name) => sum + Number(from[name] ?? 0), 0) : NaN);
  for (const key of ['ration', 'water', 'oxygen']) {
    if (key === 'oxygen' && a[key] == null && b[key] == null) continue;
    const loss = read(a, key) - read(b, key);
    if (!Number.isFinite(loss) || loss < -1e-8) return false;
    if (loss > 1e-10) ledger[key] = loss;
  }
  return true;
}

type Leg = {
  start: Observation;
  land: Observation | null;
  market: Observation[];
  piracy: Observation[];
  tolls: Observation[];
  invalid: boolean;
  closed: boolean;
};
function invoice(leg: Leg, t: Timeline): Passage {
  const { start, land, market, piracy, tolls } = leg,
    d = start.data;
  const from = String(d.from ?? 'missing'),
    to = String(d.to ?? 'missing');
  const paid: Account = {},
    collected: Account = {},
    used: Account = {};
  let complete = !!(
    land &&
    d.from &&
    d.to &&
    d.from !== d.to &&
    land.data.to === d.to &&
    d.escorts === 0 &&
    !leg.invalid
  );
  let priced = post(asGoods(d, 'spent'), used) && !!land && stores(start, land, used);
  let close = land?.at ?? null;
  let current: Observation | null = null;
  const role =
    market.length && !piracy.length ? 'transport' : piracy.length && !market.length ? 'claimant' : null;
  const orders = new Set<unknown>();
  for (const e of [...market, ...piracy, ...tolls]) {
    const f = e.data;
    if (!land || e.at < land.at) {
      complete = false;
      continue;
    }
    if (!current || current.at <= e.at) current = e;
    close = Math.max(close!, e.at);
    if (e.stream === 'bargain') {
      if (f.world !== d.to) complete = false;
      if (
        !post({ [String(f.give)]: Number(f.given) }, paid) ||
        !post({ [String(f.take)]: Number(f.taken) }, collected)
      )
        priced = false;
    } else if (e.stream === 'toll') {
      if (!post({ [String(f.resource)]: Number(f.amount) }, used)) priced = false;
    } else if (f.kind === 'wreck') {
      // A kill establishes the role even when its attacker goes away empty.
      // Wait for the next departure to tell a zero apart from a pending scoop.
      if (!leg.closed && !piracy.some((p) => p.data.kind === 'recovered' && p.data.field === f.field))
        complete = false;
    } else if (f.kind === 'unresolved') {
      priced = false;
    } else if (f.kind === 'order') {
      orders.add(f.operation);
    } else {
      if (f.kind !== 'recovered' && !orders.delete(f.operation)) complete = false;
      if (!post(asGoods(f, 'collected'), collected)) priced = false;
      // A ship or a world changes hands as well as its cargo. No fungible
      // estimate for the rest of that holding was recorded.
      if (f.kind === 'capture' || f.kind === 'conquest') priced = false;
    }
  }
  if (current && land && current.at > land.at) {
    const wait = current.data.wait as { since: number; used: Goods } | null;
    if (!wait || Math.round((wait.since - t.origin) * t.scale) !== land.at) complete = false;
    else {
      const { food, ...rest } = wait.used;
      if (!post(rest, used) || food == null || !Number.isFinite(food) || food < 0) priced = false;
      else used.ration = (used.ration ?? 0) + food;
    }
  }
  if (orders.size) complete = false;
  return {
    id: start.sequence,
    vessel: String(d.ship),
    from,
    to,
    depart: start.at,
    land: close,
    role,
    paid,
    collected,
    used: priced ? used : null,
    complete,
  };
}

/** Pair a completed approach with receipts up to the next departure. A
 * gate jump breaks continuity. A merged debris field cannot prove a kill.
 * Quarantine orphan, interrupted, escorted and mixed business episodes. */
export function passages(t: Timeline) {
  const episodes: Leg[] = [],
    heads = new Map<unknown, Leg>();
  const soleKill = new Map<unknown, Observation>();
  let orphan = 0,
    unattributed = 0,
    gates = 0,
    merges = 0;
  const report = (e: Observation) => (e.at >= t.start && e.at < t.end ? 1 : 0);
  for (const e of t.facts) {
    if (e.at >= t.end) continue;
    if (!['piracy', 'voyage', 'toll', 'bargain'].includes(e.stream)) continue;
    const d = e.data;
    if (e.stream === 'piracy') {
      if (d.kind === 'wreck') soleKill.set(d.field, e);
      if (d.kind === 'merge') {
        const old = soleKill.get(d.field);
        const leg = old && heads.get(old.data.ship);
        if (
          old &&
          leg?.piracy.includes(old) &&
          !leg.piracy.some((p) => p.data.kind === 'recovered' && p.data.field === d.field)
        )
          leg.invalid = true;
        soleKill.delete(d.field);
        merges += report(e);
        continue;
      }
      if (d.kind === 'recovered') {
        const kill = soleKill.get(d.field);
        if (
          !kill ||
          kill.data.owner !== d.owner ||
          kill.data.ship !== d.ship ||
          kill.at < (heads.get(d.ship)?.start.at ?? Infinity)
        ) {
          unattributed += report(e);
          continue;
        }
      }
    }
    if (e.stream === 'voyage' && d.kind === 'depart') {
      const prior = heads.get(d.ship);
      if (prior) prior.closed = true;
      const leg: Leg = {
        start: e,
        land: null,
        market: [],
        piracy: [],
        tolls: [],
        invalid: false,
        closed: false,
      };
      heads.set(d.ship, leg);
      episodes.push(leg);
      continue;
    }
    if (e.stream === 'voyage' && d.kind === 'gate') {
      gates += report(e);
      const prior = heads.get(d.ship);
      if (prior) prior.closed = true;
      heads.delete(d.ship);
      continue;
    }
    if (e.stream === 'bargain' && (!d.owner || d.owner === d.trader)) continue;
    const leg = heads.get(d.ship);
    const owner = e.stream === 'bargain' || e.stream === 'toll' ? d.trader : d.owner;
    if (!leg || leg.start.data.owner !== owner) {
      if (e.stream !== 'toll') orphan += report(e);
      continue;
    }
    switch (e.stream) {
      case 'voyage':
        if (leg.land || d.kind !== 'arrive' || leg.start.data.trip !== d.trip) leg.invalid = true;
        else leg.land = e;
        break;
      case 'piracy':
        leg.piracy.push(e);
        break;
      case 'bargain':
        leg.market.push(e);
        break;
      case 'toll':
        leg.tolls.push(e);
        break;
    }
  }
  const summary = passageSummary(
    episodes.map((leg) => invoice(leg, t)),
    rates(t),
    t.start,
    t.end,
  );
  if (!summary.ok) throw Error('Invalid corridor coverage');
  return {
    ...summary,
    orphan,
    unattributed,
    merges,
    gates,
    observedRecoveries: records(t, 'piracy').filter((e) => e.data.kind === 'recovered').length,
    basis:
      'Directed approach through last receipt, net of sold inputs, flight and observed waiting fuel and rations. Excludes gates, crews serving other hulls and unpriced captures.',
  };
}
