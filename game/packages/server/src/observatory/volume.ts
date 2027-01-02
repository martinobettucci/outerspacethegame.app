/** @spec docs/BACKLOG.md#O6-45 | docs/OBSERVATORY.md §§1, 2, 4.1, 5 | docs/BOURSE.md §2 | docs/BALANCE_LOG.md M8 | docs/SCHEMA.md §079 */
/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import { RESOURCES, unitBuildCost } from '@atg/shared';
import { appraise, estimateQuotes, type ExchangePrint } from './costBasis.js';
import { observeSupply } from './moneySupply.js';
import {
  measureSingleBidderReserveAuctions,
  measureTradeVolumes,
  measureHubIncome,
  type TradeLeg,
  type AuctionRecord,
  type HubIncomeRecord,
  type TradeChannel,
  type MeasureResult,
} from './tradeMeasures.js';
import { records, asGoods, big, DAY, chronology, type Span, type Timeline } from './timeline.js';
import type { Observation } from './journal.js';

export const currency = 'fuel_cells';
export function supply(t: Timeline) {
  const readings = records(t, 'census', true);
  const snapshot = (at: number) => {
    const found = readings.filter((e) => e.at === at);
    const d = found[0]?.data;
    if (!d || found.some((e) => e.data.cells !== d.cells || e.data.residents !== d.residents)) return null;
    return {
      universe: t.universe,
      at,
      cells: Number(d.cells),
      residents: Number(d.residents),
      complete: d.complete === true,
    };
  };
  const opening = snapshot(t.start),
    closing = snapshot(t.end);
  return {
    opening: opening && { cells: opening.cells, residents: opening.residents },
    closing: closing && { cells: closing.cells, residents: closing.residents },
    ...observeSupply({
      universe: t.universe,
      from: t.start,
      until: t.end,
      opening,
      closing,
      worlds: records(t, 'registration').map((e) => ({
        id: e.key,
        at: e.at,
        universe: t.universe,
        deposits: asGoods(e.data, 'deposits') ?? {},
      })),
    }),
  };
}

/** An arbitrary private item id must never become part of a public grouping key. */
export function commodity(resource: unknown) {
  const code = String(resource);
  if (Object.hasOwn(RESOURCES, code)) return code;
  const kind = code.split(':')[0]!;
  return ['item', 'npc', 'ship', 'planet', 'unit', 'card'].includes(kind) ? kind : 'article';
}
export function arm(good: unknown, quantity: unknown): TradeLeg {
  const code = commodity(good);
  return {
    asset:
      code === currency
        ? { kind: 'currency', code }
        : code.startsWith('fuel_')
          ? { kind: 'fuel', fuelKind: code.slice(5) }
          : { kind: 'resource', code },
    quantity: big(Number(quantity)),
  };
}
function unwrap<T>(value: MeasureResult<T>) {
  if (!value.ok)
    throw Error(
      'Invalid economic data ' + value.issues.map((i) => [i.stream, i.field, i.code].join('/')).join(', '),
    );
  return value.value;
}
const basis = (t: Timeline) => ({ startTick: t.start, endTick: t.end });
export function trades(t: Timeline) {
  const bargains = records(t, 'bargain');
  const volumes = unwrap(
    measureTradeVolumes({
      window: basis(t),
      trades: bargains.map(({ sequence, at, data: d }) => ({
        eventId: sequence,
        occurredAtTick: at,
        channel: d.channel as TradeChannel,
        given: arm(d.give, d.given),
        received: arm(d.take, d.taken),
      })),
    }),
  );
  return { samples: bargains.length, unit: 'millionths of a tonne or an article', groups: volumes.groups };
}

export function sold(t: Timeline) {
  const fixed = records(t, 'settlement').filter((e) => e.data.method === 'fixed');
  const receipts = new Map<string, { tender: string; count: number; tons: number }>();
  for (const { data } of fixed) {
    const tender = commodity(data.resource);
    const row = receipts.get(tender) ?? { tender, count: 0, tons: 0 };
    row.count++;
    row.tons += Number(data.paid);
    receipts.set(tender, row);
  }
  const timed = records(t, 'auction');
  const settled = timed.filter((e) => e.data.outcome === 'sold');
  const singles = settled.filter((e) => e.data.bidders === 1);
  // Bidder cardinality was measured under the unique listing, bidder constraint.
  const auctions: AuctionRecord[] = singles.map(({ sequence, at, data: d }) => ({
    eventId: sequence,
    closedAtTick: at,
    state: 'settled',
    currency: commodity(d.resource),
    reserveMinor: big(Number(d.reserve)),
    closingMinor: big(Number(d.paid)),
    bidderIds: ['sole'],
  }));
  const study = unwrap(measureSingleBidderReserveAuctions({ window: basis(t), auctions }));
  const matches = study.groups.reduce((n, g) => n + g.matchedCount, 0);
  return {
    fixed: fixed.length,
    fixedTenders: [...receipts.values()],
    timed: timed.length,
    settled: settled.length,
    oneBidder: singles.length,
    atReserve: matches,
    share: singles.length ? matches / singles.length : null,
    byTender: study.groups.map((g) => ({
      tender: g.currency,
      eligible: g.settledCount,
      unknown: g.unknownCount,
      atReserve: g.matchedCount,
    })),
  };
}

export function prints(t: Timeline): ExchangePrint[] {
  return records(t, 'bargain', true).flatMap(({ data: d, at, sequence: id }) => {
    if (
      !d.owner ||
      d.trader === d.owner ||
      !Object.hasOwn(RESOURCES, String(d.give)) ||
      !Object.hasOwn(RESOURCES, String(d.take)) ||
      Number(d.given) <= 0 ||
      Number(d.taken) <= 0
    )
      return [];
    return [
      {
        id,
        at,
        give: String(d.give),
        take: String(d.take),
        given: Number(d.given),
        taken: Number(d.taken),
      },
    ];
  });
}
export function quotations(t: Timeline) {
  const transactions = prints(t);
  return (until: number) =>
    estimateQuotes(until === 0 ? [] : transactions, currency, 0, Math.max(1, until), 1);
}

export function income(t: Timeline) {
  const costs = quotations(t);
  const packageCost = Object.fromEntries(
    Object.entries(unitBuildCost('turret_heavy', 1)).map(([k, v]) => [k, Number(v) * 6]),
  );
  const replacement = appraise(packageCost, costs(t.end));
  const income: HubIncomeRecord[] = [];
  const codes = new Map<string, string>();
  const codeFor = (world: string) => {
    let id = codes.get(world);
    if (!id) {
      id = 'hub-' + codes.size;
      codes.set(world, id);
    }
    return id;
  };
  const receipts = (e: Observation, units: number | null, basis: 'commission' | 'net_margin') => {
    income.push({
      eventId: e.sequence,
      hubId: codeFor(String(e.data.world)),
      occurredAtTick: e.at,
      currency,
      basis,
      amountMinor: big(units),
    });
  };
  const terms = chronology(t, 'empire').spans;
  /** A right exercised on a place without a Sovereign still pays its former
   * owner. That is no income of a hub. A fee older than the first reign seen
   * on its world has no exposure to be measured against and is set apart too.
   * A world never observed keeps its fees, with an unknown daily rate. */
  const reigns = new Map<string, Span[]>();
  for (const { data } of records(t, 'empire', true)) reigns.set(String(data.subject), []);
  for (const s of terms) reigns.get(s.subject)!.push(s);
  const hosted = ({ at, data }: Observation) =>
    reigns.get(String(data.world))?.some((s) => s.start <= at && at < (s.end ?? Infinity)) ?? true;
  const fees = records(t, 'house_fee');
  const kept = fees.filter(hosted);
  const book = costs(t.start);
  for (const e of [...records(t, 'bargain'), ...records(t, 'toll'), ...kept]) {
    const d = e.data;
    if (!d.owner || d.trader === d.owner) continue;
    const prices = e.at === 0 ? book : costs(e.at);
    const quote = (key: unknown, n: unknown) => {
      const code = String(key);
      if (!Object.hasOwn(RESOURCES, code) || (e.at === 0 && code !== currency)) return null;
      return appraise({ [code]: Number(n) }, prices).amount;
    };
    if (e.stream !== 'bargain') receipts(e, quote(d.resource, d.amount), 'commission');
    else if (d.channel === 'liquidity_pool') receipts(e, quote(d.give, d.fee), 'commission');
    else {
      const gross = quote(d.give, d.given),
        cost = quote(d.take, d.taken);
      receipts(e, gross === null || cost === null ? null : gross - cost, 'net_margin');
    }
  }
  const hubs = new Set(income.map((r) => r.hubId));
  const exposures = terms
    .filter(
      (s) => codes.has(s.subject) && s.start < t.end && (s.end ?? t.end) > Math.max(s.start, t.start),
    )
    .map((s) => ({
      eventId: s.id,
      hubId: codeFor(s.subject),
      startTick: s.start,
      endTick: Math.min(t.end, s.end ?? t.end),
    }));
  const study = unwrap(
    measureHubIncome({
      window: basis(t),
      ticksPerDay: DAY,
      income,
      exposures,
      fortificationCosts: [...hubs].map((hubId, i) => ({
        hubId,
        eventId: 'cost' + i,
        currency,
        costMinor: big(replacement.amount),
      })),
    }),
  );
  return {
    receipts: income.length,
    hubs: hubs.size,
    exchangeFees: kept.length,
    feesOutsideHubs: fees.length - kept.length,
    unpriced: income.filter((i) => i.amountMinor === null).length,
    unit: 'millionths of a cell tonne',
    packageCost,
    replacement,
    groups: study.groups.map(({ observedTicks, commission, netMargin, coverage }) => ({
      observedTicks,
      commission,
      netMargin,
      coverage: coverage.map(({ byCommission, byNetMargin }) => ({ byCommission, byNetMargin })),
    })),
  };
}
