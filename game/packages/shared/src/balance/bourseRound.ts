/** @spec docs/BACKLOG.md#O3-11 | docs/BOURSE.md §§3/11 | docs/BALANCE_LOG.md Round 34 | docs/MANUAL_PLAN.md §10.83 */
/** @spec docs/BACKLOG.md#O3-7 | docs/BOURSE.md §§3/11 | docs/BALANCE_LOG.md Round 34 */
/** @spec docs/BACKLOG.md#O3-4 | docs/BOURSE.md §§2–5/10/11 | docs/DAT.md §14.31 | docs/SCHEMA.md §087 | docs/BALANCE_LOG.md Round 26 | docs/MANUAL_PLAN.md §10.30 */
/** @spec docs/BACKLOG.md#O3-2 | docs/BACKLOG.md#O6 | docs/BOURSE.md §§2–6/10 | docs/COMBAT.md §5 | docs/DESIGN_GUIDE.md §§3.2-v2/8/11/19 */
import { BPS_BASE, GAME_DAY_SECONDS } from '../constants.js';
import { BOURSE_DEFAULT_SHARE_PCT, BOURSE_BOND_BP, BOURSE_DELIVERY_DAYS, BOURSE_HOUSE_BP, BOURSE_MIN_MT, BOURSE_MAX_MT,
  BOURSE_VITAL_DAYS, BOURSE_MT_PER_T, BOURSE_LATE_DAYS, BOURSE_LOAD_HOURS, allocateBourseLoss, bourseBondMt, bourseShareRoomMt, bourseContainers, bourseHouseFeeMt,
  bourseLock, boursePosition, bourseQuoteMt, bourseTerms, bourseVitalMinimumMt, checkBourseCover, closeBourseDeadlines,
  deliverBourse, matchBourseOrder, settleBourseFills, splitBourseLien, withdrawBourse,
  type BourseLedger, type BourseOrder } from '../bourse.js';
import { COMBAT } from '../combat.js';
import { exchangeDeadline } from '../exchange.js';
import { flightDrive, returnPassage } from '../flight.js';
import { HULLS, MIN_CREW } from '../ships.js';
import { SeededStream } from '../rng.js';
import { agingFlows, growthModulator, GROWTH_EFF_NEUTRAL, NATALITY_BY_RESIDENTIAL, OXYGEN_PER_1000_PER_DAY,
  settlePyramid, stableSplit, STARTER_POP, weightedHeads, type Pyramid } from '../popv2.js';
import { POP_NEEDS_PER_1000_PER_DAY } from '../formulas.js';

/* The shared matcher, collateral and posting rules are authoritative. All balances
 * use integer mT. Only counterfactual rates are supplied by this study. */
export const spotStudy = {
  bondBp: BOURSE_BOND_BP, feeBp: BOURSE_HOUSE_BP, days: BOURSE_DELIVERY_DAYS,
  vitalDays: BOURSE_VITAL_DAYS, min: BOURSE_MIN_MT, max: BOURSE_MAX_MT,
} as const;

function amount(n: number, max: number = spotStudy.max) {
  if (!Number.isSafeInteger(n) || n < 0 || n > max) throw new RangeError('Outside integer book limits');
  return n;
}
const depot = { kind: 'world', bodyId: 'origin' } as const;
const dueAtMs = spotStudy.days * GAME_DAY_SECONDS * 1000;
const empty = (resource: BourseLedger['resource'], placeId = 'Ornev'): BourseLedger =>
  ({ placeId, resource, maturityMs: null, vaultMt: 0, titles: [], liens: [] });

export function lockBond(q: number, bp: number = spotStudy.bondBp) {
  if (bp === spotStudy.bondBp) return bourseBondMt(amount(q), depot);
  return Math.ceil(amount(q) * amount(bp, BPS_BASE) / BPS_BASE);
}
export function receiptFee(q: number, owner = false, bp: number = spotStudy.feeBp) {
  return bourseHouseFeeMt(amount(q), 'recipient', owner ? 'recipient' : 'house', bp);
}
export function quoteFill(base: number, price: number) {
  if (!amount(base)) throw new RangeError('Empty fill');
  return amount(bourseQuoteMt(base, price)) || null;
}

interface SpotOrder {
  author: string;
  side: BourseOrder['side'];
  base: number;
  price: number;
}

function order(spot: SpotOrder, id: string, atMs: number, placeId = 'Ornev'): BourseOrder {
  return { id, playerId: spot.author, side: spot.side, baseMt: spot.base, limitMicros: spot.price,
    base: 'ore', quote: 'water', placeId, maturityMs: null, duration: 24, placedAtMs: atMs,
    depot: { kind: 'world', bodyId: spot.author + '-world' } };
}

/** Run a resting and an incoming order through the real price-time walk. */
export function crossing(resting: SpotOrder, incoming: SpotOrder, house: string) {
  if (!quoteFill(resting.base, resting.price) || !quoteFill(incoming.base, incoming.price))
    return { status: 'dust' } as const;
  const match = matchBourseOrder(order(incoming, 'take', 1), [order(resting, 'post', 0)], house);
  if (!match.ok) {
    if (match.code === 'self_match') return { status: 'self' } as const;
    throw new RangeError(match.code);
  }
  const fill = match.fills[0];
  if (!fill) return { status: 'unmatched' } as const;
  const { baseMt: base, quoteMt: quote, baseFeeMt: feeBase, quoteFeeMt: feeQuote } = fill;
  return { status: 'filled', last: fill.priceMicros, base, quote, feeBase, feeQuote,
    buyer: { base: base - feeBase, quote: -quote }, seller: { base: -base, quote: quote - feeQuote } } as const;
}

/** One debt, oldest claimant withdraws first. Deliver part, split off the lost
 * parcel and exercise its own bond. The remaining lien only settles at expiry.
 * Free stock is a separate input measured at the instant of loss. */
export function closeFreight(titles: readonly number[], delivered: number, burned: number, free: number,
  bondBp: number = spotStudy.bondBp) {
  const debt = amount(titles.reduce((s, t) => s + amount(t), 0));
  if (!debt || amount(delivered) + amount(burned) > debt) throw new RangeError('Overdrawn delivery');
  const bond = lockBond(debt, bondBp);
  const lots = titles.map((amountMt, i) => ({ amountMt, id: 'lot-' + i, playerId: 'holder-' + i, atMs: i }));
  let ledger: BourseLedger = { ...empty('ore'), titles: lots.filter(l => l.amountMt),
    liens: [{ id: 'main', playerId: 'shipper', depotId: 'home', dueAtMs, amountMt: debt, bondMt: bond }] };
  let returned = 0, fromBond = 0, fromFree = 0, haircut = 0;
  if (delivered) {
    const posted = deliverBourse(ledger, 'main', delivered);
    returned = posted.released[0]!.bondMt;
    ledger = posted.ledger;
  }
  const allocations = lots.map(lot => {
    const taken = withdrawBourse(ledger, lot.playerId, lot.amountMt);
    ledger = taken.ledger;
    return { onSite: taken.withdrawnMt, origin: 0, extra: 0, lost: lot.amountMt - taken.withdrawnMt };
  });
  if (burned) {
    const split = burned < debt - delivered;
    if (split) ledger = splitBourseLien(ledger, 'main', 'parcel', burned);
    const loss = allocateBourseLoss(ledger, split ? 'parcel' : 'main', amount(free),
      { resource: 'water', amountMt: spotStudy.min });
    if (loss.returnedReward?.amountMt !== spotStudy.min) throw new Error('Unreturned carrier reward');
    fromBond = loss.fromBondMt;
    fromFree = loss.fromStockMt;
    haircut = loss.writeOffMt;
    ledger = loss.ledger;
  }
  const posted = closeBourseDeadlines(ledger, dueAtMs);
  let originClaims = 0, bonus = 0;
  for (const claim of posted.claims) {
    const row = allocations[lots.findIndex(lot => lot.id === claim.titleId)]!;
    row.origin += claim.principalMt;
    row.extra += claim.bondMt;
    row.lost -= claim.principalMt;
    originClaims += claim.totalMt;
    bonus += claim.bondMt;
  }
  const debit = debt + bond - returned + fromFree;
  if (posted.ledger.vaultMt || posted.ledger.liens.length || posted.ledger.titles.length ||
      debit !== delivered + originClaims + burned || bonus + returned + fromBond !== bond)
    throw new Error('Unbalanced freight settlement');
  return { debt, bond, returned, fromBond, fromFree, haircut, bonus, debit, delivered, burned,
    originClaims, allocations, rewardPaid: delivered === debt };
}

/** Two distinct accounts cross the same pair in both directions. Each fill
 * is fully prefunded. With an allied house fees are an internal transfer.
 * Counterfactual: carry the sub-mT numerator per recipient/place/resource. */
export function washCycle(total: number, slice: number, alliedHouse = false, price = 1_000_000) {
  if (amount(slice) < spotStudy.min || amount(total) < slice || total % slice)
    throw new RangeError('Use equal, admissible slices');
  const buy: SpotOrder = { author: 'A', side: 'buy', base: slice, price };
  const sell: SpotOrder = { author: 'B', side: 'sell', base: slice, price };
  const house = alliedHouse ? 'A' : 'C';
  const first = crossing(sell, buy, house);
  const back = crossing({ ...buy, side: 'sell' }, { ...sell, side: 'buy' }, house);
  if (first.status !== 'filled' || back.status !== 'filled') throw new RangeError('No printable price');
  const n = total / slice;
  const base = n * (first.feeBase + back.feeBase);
  const quote = n * (first.feeQuote + back.feeQuote);
  const payers = alliedHouse ? 1 : 2;
  return { fills: n * 2, last: back.last, house: { base, quote },
    coalition: { base: alliedHouse || !base ? 0 : -base, quote: alliedHouse || !quote ? 0 : -quote },
    carried: { base: payers * receiptFee(total), quote: payers * receiptFee(first.quote * n) } };
}

function post(sell: BourseOrder, buy: BourseOrder, house: string, feeBp: number, base: BourseLedger, quote: BourseLedger) {
  const match = matchBourseOrder(buy, [sell], house, null, feeBp);
  if (!match.ok || match.fills.length !== 1) throw new Error('Expected one legal fill');
  const fill = match.fills[0]!;
  const ledgers = settleBourseFills([{ tradeId: sell.id, fill }], base, quote);
  return { ...ledgers, fill };
}

/** One resting 10 T offer meets independently funded small purchases.
 * Then both players spend their new titles on one reverse block at the very
 * same print. Every limit comes from an integer "give / get" instruction.
 * No buyer exceeds an individual signed lock. */
export function asymmetricWash(houseIsSeller = true, price = 5000, slice = 100) {
  if (amount(slice) < spotStudy.min || 10000 % slice) throw new RangeError('Invalid slice');
  const house = houseIsSeller ? 'A' : 'house';
  const whole = quoteFill(10000, price), tiny = quoteFill(slice, price);
  if (!whole || !tiny) throw new RangeError('Unprintable order');
  function ticket(author: string, side: 'sell' | 'buy', base: number, quote: number, id: string, at: number) {
    const terms = side === 'sell' ? bourseTerms('ore', base, 'water', quote) : bourseTerms('water', quote, 'ore', base);
    if (!terms.ok) throw new RangeError(terms.code);
    return order({ author, side, base, price: terms.terms.limitMicros }, id, at);
  }
  let offer: BourseOrder | null = ticket('A', 'sell', 10000, whole, 'entry', 0);
  let base = empty('ore'), water = empty('water'), firstQuote = 0, firstBond = 0;
  for (let i = 1; i <= 10000 / slice; i++) {
    const bid = ticket('B', 'buy', slice, tiny, 'bid-' + i, i);
    if (!offer) throw new Error('Empty book');
    const take = matchBourseOrder(bid, [offer], house);
    if (!take.ok || take.fills.length !== 1 || take.last?.priceMicros !== price)
      throw new RangeError('Incomplete round trip');
    const fill = take.fills[0]!;
    const posted = settleBourseFills([{ tradeId: 'entry-' + i, fill }], base, water);
    base = posted.base.ledger;
    water = posted.quote.ledger;
    firstQuote += fill.quoteMt;
    firstBond += bourseLock(bid).bondMt;
    offer = take.makers[0]!.remaining;
  }
  // A fragmented buyer used to return the same full block. Price and
  // size remain fixed for that attempt. Never lend the missing fees.
  const offered = Math.max(0, boursePosition(base, 'B'));
  const spending = Math.max(0, boursePosition(water, 'A'));
  const missingBase = Math.max(0, 10000 - offered);
  const missingQuote = Math.max(0, whole - spending);
  // Try the largest *smaller* block that can still print this exact
  // price without introducing new goods. Track both open balances.
  let reversible = Math.min(10000, offered);
  while (reversible >= spotStudy.min &&
    (reversible * price % 1_000_000 !== 0 || reversible * price / 1_000_000 > spending)) reversible--;
  if (reversible < spotStudy.min) reversible = 0;
  let secondQuote = 0;
  if (reversible) {
    const quoted = quoteFill(reversible, price)!;
    const sell = ticket('B', 'sell', reversible, quoted, 'exit', 101);
    const buy = ticket('A', 'buy', reversible, quoted, 'return', 102);
    sell.depot = buy.depot = { kind: 'title' };
    const reverse = post(sell, buy, house, spotStudy.feeBp, base, water);
    if (reverse.fill.priceMicros !== price) throw new Error('Second price moved');
    secondQuote = reverse.fill.quoteMt;
    base = reverse.base.ledger;
    water = reverse.quote.ledger;
  }
  const position = (player: string) => ({ ore: boursePosition(base, player), water: boursePosition(water, player) });
  const a = position('A'), b = position('B'), external = position('house');
  if (a.ore + b.ore + external.ore || a.water + b.water + external.water)
    throw new Error('Round trip did not balance at constant price');
  let payments = water;
  for (const lien of payments.liens) payments = deliverBourse(payments, lien.id, lien.amountMt).ledger;
  return { houseIsSeller, price, slice, a, b, external, paidToA: withdrawBourse(payments, 'A', 10000).withdrawnMt,
    missingBase, missingQuote, reversible, firstQuote, secondQuote, firstBond };
}

/** The ally pays with quote titles already at the place. Compare an outstanding
 * remote lien with both a full net and a resale of just the first net receipt. */
export function shelterStudy(q = 100_000, openingStock = Math.ceil(100 * (q + lockBond(q)) / BOURSE_DEFAULT_SHARE_PCT), sharePct = BOURSE_DEFAULT_SHARE_PCT) {
  const ask = order({ author: 'home', side: 'sell', base: q, price: 1_000_000 }, 'offer', 0);
  const bid = order({ author: 'ally', side: 'buy', base: q, price: 1_000_000 }, 'take', 1);
  bid.depot = { kind: 'title' };
  const stock = openingStock;
  const issue = checkBourseCover(ask, { freeMt: { ore: stock }, lockedMt: 0, sharePct, climate: 'temperate',
    population: { children: 64, actives: 191, seniors: 95 } });
  if (issue) throw new RangeError(issue.code);
  const trade = post(ask, bid, 'house', spotStudy.feeBp, empty('ore'), { ...empty('water'), vaultMt: q,
    titles: [{ id: 'existing', playerId: 'ally', amountMt: q, atMs: 0 }] });
  const lien = trade.base.ledger.liens[0]!;
  const settled = closeBourseDeadlines(trade.base.ledger, lien.dueAtMs);
  const received = (owner: string) => settled.claims.filter(c => c.playerId === owner).reduce((n, c) => n + c.totalMt, 0);
  const atRisk = stock * COMBAT.plunderFraction;
  const resale = boursePosition(trade.base.ledger, 'ally');
  const back = post({ ...bid, id: 'reverse', placedAtMs: 2, side: 'sell', baseMt: resale },
    { ...ask, id: 'unwind', placedAtMs: 3, side: 'buy', baseMt: resale, depot: { kind: 'title' } },
    'house', spotStudy.feeBp, trade.base.ledger, trade.quote.ledger);
  const residualLien = back.base.ledger.liens.reduce((x, l) => x + l.amountMt + l.bondMt, 0);
  const loose = stock - lien.amountMt - lien.bondMt;
  return { stock, sharePct, normalPlunder: atRisk, restingPlunder: atRisk, fullyNettedPlunder: atRisk, residualLien,
    resoldPlunder: (stock - residualLien) * COMBAT.plunderFraction,
    executedPlunder: loose * COMBAT.plunderFraction,
    protectedBase: received('ally') + loose * (1 - COMBAT.plunderFraction) - (stock - atRisk), quoteFee: trade.fill.quoteFeeMt, houseBase: received('house'),
    occupationRefusalPlunder: atRisk, priorLienOverlapHours: Math.max(0, spotStudy.days * 24 - COMBAT.occupationHours) };
}

/** The shared book has no in-flight state. Stress the boundary between §4 and
 * the §5 late return. The second credit is a hypothetical unsafe integration,
 * never an observed server posting. The same tonne needs one unique backing. */
export function lateParcel(q = 100_000) {
  const bond = lockBond(q);
  const claims = closeFreight([q], 0, 0, 0).originClaims;
  const lateShipperClaim = q;
  const funded = q + bond;
  return { funded, deadlineDays: spotStudy.days, lateDays: spotStudy.days + BOURSE_LATE_DAYS,
    claims, lateShipperClaim, uncoveredIfBoth: claims + lateShipperClaim - funded,
    uncoveredAfterReplacement: claims + lateShipperClaim - (funded + q) };
}

/** Accounting experiment mirroring O3.2b/c at 5cde54e without a server
 * invocation. One actual 1 T remote sale, fully backed water titles already
 * in the vault, no reward, no other creditors. The seal is still aboard at
 * maturity and reaches the destination intact within the late window. Mirror closeLien:
 * pay replacement if fully funded, otherwise use the loss waterfall. Compare
 * returning the entire late parcel to the shipper with restoring the missing
 * principal to its former holders before the shipper receives the residue. */
export function overdueRecovery(freeMt: number) {
  const q = BOURSE_MT_PER_T;
  amount(freeMt);
  const sell = order({ author: 'shipper', side: 'sell', base: q, price: 1_000_000 }, 'seller', 0);
  const buy = order({ author: 'buyer', side: 'buy', base: q, price: 1_000_000 }, 'buyer', 1);
  buy.depot = { kind: 'title' };
  const locked = bourseLock(sell).totalMt;
  // Start with full legal coverage. Local activity may spend the
  // unreserved goods while the ship travels. Only freeMt remains at due.
  const opening = Math.max(locked + freeMt, Math.ceil(locked * 100 / BOURSE_DEFAULT_SHARE_PCT));
  if (checkBourseCover(sell, { freeMt: { ore: opening }, lockedMt: 0, climate: 'temperate',
    population: { children: 64, actives: 191, seniors: 95 } }) || checkBourseCover(buy, { availableTitleMt: q }))
    throw new Error('Unfunded overdue test');
  const trade = post(sell, buy, 'house', spotStudy.feeBp, empty('ore'), { ...empty('water'), vaultMt: q,
    titles: [{ id: 'existing', playerId: 'buyer', amountMt: q, atMs: 0 }] });
  const waterReceived = withdrawBourse(trade.quote.ledger, 'shipper', q).withdrawnMt;
  const before = trade.base.ledger;
  const lien = before.liens[0]!;
  const onTime = deliverBourse(before, lien.id, q);
  const paidOnTime = locked - onTime.released[0]!.bondMt;
  const loss = freeMt < q ? allocateBourseLoss(before, lien.id, freeMt) : null;
  const replacement = loss?.fromStockMt ?? q;
  const atDue = closeBourseDeadlines(loss?.ledger ?? before, lien.dueAtMs);
  const paidTo = (id: string) => atDue.claims.filter(c => c.playerId === id).reduce((s, c) => s + c.totalMt, 0);
  const buyerClaim = paidTo('buyer'), houseClaim = paidTo('house');
  const after = closeBourseDeadlines(atDue.ledger, lien.dueAtMs + BOURSE_LATE_DAYS * GAME_DAY_SECONDS * 1000);
  const writtenOff = loss?.writeOffMt ?? 0;
  const intact = q;
  const netDebit = locked + replacement - intact;
  const advantage = paidOnTime - netDebit;
  const restoredAdvantage = paidOnTime - (locked + replacement - (intact - writtenOff));
  if (after.claims.length || after.ledger.titles.length || after.ledger.liens.length ||
      netDebit !== buyerClaim + houseClaim || restoredAdvantage > 0 ||
      Math.max(0, advantage) !== writtenOff) throw new Error('Unbalanced overdue recovery');
  return { opening, consumed: opening - locked - freeMt, freeMt, locked, waterReceived, paidOnTime, replacement, writtenOff, buyerClaim, houseClaim,
    intact, netDebit, advantage, restoredAdvantage, returnAfterRestoration: intact - writtenOff };
}

export function overdueSweep() {
  const rows = Array.from({ length: BOURSE_MT_PER_T + 1 }, (_, free) => overdueRecovery(free));
  return { samples: rows.length, benefits: rows.filter(r => r.advantage > 0).length,
    protectedBenefits: rows.filter(r => r.restoredAdvantage > 0).length,
    boundaries: rows.filter(r => [0, 500, 899, 900, 999, 1000].includes(r.freeMt)) };
}

export function vitalFloor(pyramid: Pyramid, family: 'food' | 'water' | 'oxygen', hostile: boolean,
  days: number = spotStudy.vitalDays) {
  const rate = family === 'oxygen' ? (hostile ? OXYGEN_PER_1000_PER_DAY : 0) : POP_NEEDS_PER_1000_PER_DAY[family];
  if (!(Number.isSafeInteger(days) && days > 0) || Object.values(pyramid).some(n => !(Number.isFinite(n) && n >= 0)))
    throw new RangeError('Invalid reserve');
  if (days === spotStudy.vitalDays) return bourseVitalMinimumMt(family === 'food' ? 'food_1' : family,
    pyramid, hostile ? 'hot' : 'temperate');
  // Counterfactual for the same integer founding pyramid.
  return Math.max(0, Math.ceil(weightedHeads(pyramid) * rate * days - 1e-9));
}

/** Free stock excludes prior locks. The share limit applies to principal AND bond. */
export function canCover(q: number, free: number, held: number, sharePct = BOURSE_DEFAULT_SHARE_PCT, local = false) {
  const bid = order({ author: 'buyer', side: 'buy', base: q, price: 1_000_000 }, 'water', 0);
  if (local) bid.depot = { kind: 'place' };
  return checkBourseCover(bid, { lockedMt: held, freeMt: { water: free }, sharePct, climate: 'temperate',
    population: { children: 64, actives: 191, seniors: 95 } }) === null;
}

/** Three ordinary days of draw after locking the minimum. No inflow, occupied
 * L1 housing, neutral staff efficiency. Growth is still positive under deficits. */
export function vitalStress(hostile: boolean, days: number = spotStudy.vitalDays) {
  const split = stableSplit(STARTER_POP);
  const children = Math.round(split.children), seniors = Math.round(split.seniors);
  let pyramid = { children, seniors, actives: STARTER_POP - children - seniors };
  const water = vitalFloor(pyramid, 'water', hostile, days);
  const oxygen = vitalFloor(pyramid, 'oxygen', hostile, days);
  let spent = 0;
  for (let day = 0; day < spotStudy.vitalDays; day++) {
    spent += weightedHeads(pyramid);
    const flows = agingFlows(pyramid, 1);
    const actives = pyramid.actives + flows.toActives - flows.toSeniors;
    const births = NATALITY_BY_RESIDENTIAL[1] * actives * growthModulator(GROWTH_EFF_NEUTRAL, hostile ? [0, 0, 0] : [0, 0]);
    pyramid = settlePyramid({ children: pyramid.children - flows.toActives + births, actives,
      seniors: pyramid.seniors + flows.toSeniors - flows.seniorDeaths }).pyramid;
  }
  const waterUse = spent * POP_NEEDS_PER_1000_PER_DAY.water;
  return { water, oxygen, waterMargin: water - waterUse, onePercentMargin: Math.ceil(water * 1.01) - waterUse,
    oxygenMargin: oxygen - (hostile ? spent * OXYGEN_PER_1000_PER_DAY : 0) };
}

/** Empty return is excluded. Lower bound: immediate load and shortest path,
 * no waiting for a carrier. Cargo and bond are the engine's own fuel here,
 * so the incremental cost comparison needs no exchange rate. */
export function spotVoyage(load: number, pc: number, days: number = spotStudy.days, scale = 1) {
  const h = HULLS.cargo_s;
  const used = bourseContainers(load * BOURSE_MT_PER_T);
  if (!(Number.isSafeInteger(load * 1000) && load >= 0.1 && used <= h.containers && Number.isFinite(pc) && pc > 0))
    throw new RangeError('Invalid shipment');
  const drive = flightDrive({ hullCategory: h.category, hullSize: h.size, engineType: null, containers: h.containers,
    used, accessories: ['metamorphic_hull'], upgrades: {}, conversions: {} }, 0, false, 86_400_000)!;
  const leg = returnPassage(pc, { ...drive, usable: drive.tank, crewDays: h.survivalCrewDays });
  // tripFor settles due_at <= now before accepting delivery. A tie is late.
  const dueMs = exchangeDeadline(0, days * 24, scale);
  const flightMs = Math.ceil(leg.outboundDays * GAME_DAY_SECONDS * 1000 / scale);
  const bond = lockBond(load * BOURSE_MT_PER_T) / BOURSE_MT_PER_T;
  return { pc, load, crew: MIN_CREW.s, burn: leg.burn, bond, days: leg.outboundDays,
    funded: leg.arrivalFuel >= -1e-9, dueMs, flightMs,
    feasible: leg.arrivalFuel >= -1e-9 && flightMs < dueMs && leg.outboundDays < h.survivalCrewDays,
    defaultSavingU: leg.burn - bond, lateLoad: leg.arrivalFuel >= -1e-9 &&
      flightMs + exchangeDeadline(0, BOURSE_LOAD_HOURS, scale) < dueMs && leg.outboundDays < h.survivalCrewDays };
}

/** Remote payment for the first order, followed by a resale of titles.
 * At a second place the resale instead has to be backed by separate stock. */
export function ornev(feeBp: number = spotStudy.feeBp, samePlace = true) {
  const a = order({ author: 'first', side: 'sell', base: 10000, price: 2000000 }, 'initial', 0);
  const b = order({ author: 'trader', side: 'buy', base: 10000, price: 2000000 }, 'initial-take', 1);
  const bought = post(a, b, 'house', feeBp, empty('ore'), empty('water'));
  const place = samePlace ? 'Ornev' : 'elsewhere';
  const ask = order({ author: 'trader', side: 'sell', base: 7000, price: 2500000 }, 'resale', 2, place);
  const bid = order({ author: 'final', side: 'buy', base: 7000, price: 2500000 }, 'resale-take', 3, place);
  if (samePlace) ask.depot = { kind: 'title' };
  const sold = post(ask, bid, 'house', feeBp, samePlace ? bought.base.ledger : empty('ore', place),
    samePlace ? bought.quote.ledger : empty('water', place));
  const primary = samePlace ? sold : bought;
  return { oreTitle: boursePosition(primary.base.ledger, 'trader'), waterDebt: -boursePosition(primary.quote.ledger, 'trader'),
    secondPlace: samePlace ? null : { oreDebt: -boursePosition(sold.base.ledger, 'trader'),
      waterTitle: boursePosition(sold.quote.ledger, 'trader') },
    releasedWater: sold.quote.released.reduce((x, r) => x + r.principalMt, 0),
    releasedBond: sold.quote.released.reduce((x, r) => x + r.bondMt, 0),
    fees: { ore: bought.fill.baseFeeMt + sold.fill.baseFeeMt, water: bought.fill.quoteFeeMt + sold.fill.quoteFeeMt } };
}

/** A single 10 T limit can meet 100 different small resting orders.
 * Reserving only the rounded block quote would miss these integer carries.
 * An unfunded next fill must be refused under the no-uncovered-trade rule. */
export function roundingExposure(price = 5000) {
  const block = 10000, fill = spotStudy.min;
  const whole = quoteFill(block, price) ?? 0;
  const one = quoteFill(fill, price);
  const split = (one ?? 0) * (block / fill);
  const buyer = orderFor('buyer', 'buy', block);
  const offers = one ? Array.from({ length: block / fill }, (_, i) => orderFor('maker-' + i, 'sell', fill)) : [];
  function orderFor(id: string, side: 'buy' | 'sell', base: number) {
    return order({ author: id, side, base, price }, id, side === 'buy' ? 1 : 0);
  }
  const match = matchBourseOrder(buyer, offers, 'house');
  if (!match.ok) throw new Error(match.code);
  return { price, whole, one, split, blockCover: bourseLock(buyer).totalMt,
    requiredCover: split + lockBond(split), extra: split - whole, executed: match.fills.length,
    spent: match.fills.reduce((x, f) => x + f.quoteMt, 0), cancelled: match.incoming.cancelledMt };
}

/** O3.7: what a conquest still takes of one remote ore stock once the owner
 * opens sharePct of it. The owner signs the largest legal sale, or has a
 * carrier reward accepted, which pledges goods without a bond. A resting order
 * and a reward nobody accepted (O3.11) return to stock before the draw. */
export function shareStudy(sharePct: number, stockMt = 100_000) {
  const world = { freeMt: { ore: stockMt }, lockedMt: 0, sharePct, climate: 'temperate' as const,
    population: { children: 64, actives: 191, seniors: 95 } };
  const room = bourseShareRoomMt(stockMt, 0, sharePct);
  let q = Math.floor(room * BPS_BASE / (BPS_BASE + spotStudy.bondBp));
  while (q && q + lockBond(q) > room) q--;
  if (q >= BOURSE_MIN_MT) {
    const issue = checkBourseCover(order({ author: 'home', side: 'sell', base: q, price: 1_000_000 }, 'sale', 0), world);
    if (issue) throw new RangeError(issue.code);
  } else q = 0;
  const locked = q ? q + lockBond(q) : 0;
  const taken = (mt: number) => mt * COMBAT.plunderFraction;
  return { sharePct, stockMt, soldMt: q, lockedMt: locked, restingPlunder: taken(stockMt),
    tradedPlunder: taken(stockMt - locked), rewardMt: room, acceptedPlunder: taken(stockMt - room) };
}

export function bourseRound(samples = 4096) {
  if (!Number.isSafeInteger(samples) || samples < 1 || samples > 100_000) throw new RangeError('Sample limit');
  const stream = new SeededStream('balance-spot-v1', 'parcel-loss');
  let impaired = 0, principal = 0, writtenOff = 0, burnedTotal = 0, honestBetter = 0;
  const sensitivity = [1000, 2000, 5000, 10000].map(bp => ({ bp, impaired: 0, haircut: 0, held: 0 }));
  for (let i = 0; i < samples; i++) {
    const q = stream.int(100, 1_000_000);
    const delivered = stream.int(0, q), burned = stream.int(0, q - delivered), free = stream.int(0, q);
    const split = stream.int(0, q), fee = receiptFee(split);
    const titles = [split - fee, q - split, fee];
    const shipment = closeFreight(titles, delivered, burned, free);
    for (const point of sensitivity) {
      const row = closeFreight(titles, delivered, burned, free, point.bp);
      if (row.haircut) point.impaired++;
      point.haircut += row.haircut;
      point.held += row.bond;
    }
    const paid = shipment.allocations.reduce((s, row) => s + row.onSite + row.origin + row.extra, 0);
    if (paid + burned !== shipment.debit || shipment.allocations.some(t => t.lost < 0) ||
        shipment.allocations.reduce((s, t) => s + t.lost, 0) !== shipment.haircut)
      throw new Error('Title accounting failed at draw ' + i);
    if (shipment.haircut) impaired++;
    if (shipment.debit > q) honestBetter++;
    principal += q;
    writtenOff += shipment.haircut;
    burnedTotal += burned;
  }
  const bands = [1, 3].flatMap(load => [7, 8, 10].map(days => {
    const legs = Array.from({ length: 91 }, (_, i) => spotVoyage(load, 150 + i, days));
    return { load, days, funded: legs.filter(v => v.funded).length, feasible: legs.filter(v => v.feasible).length,
      afterReservation: legs.filter(v => v.lateLoad).length };
  }));
  return {
    samples, impaired, principal, writtenOff, burnedTotal, honestBetter, bands, sensitivity,
    example: [ornev(0), ornev(), ornev(0, false)],
    rounding: [4999, 5000, 14999, 15000].map(roundingExposure),
    lane: spotVoyage(1, 150),
    bonds: [1000, 2000, 10000].map(bp => {
      const q = 100_000;
      return { bp, defaulted: closeFreight([q], 0, 0, 0, bp), destroyed: closeFreight([q], 0, q, 0, bp),
        restocked: closeFreight([q], 0, q, q, bp) };
    }),
    wash: [10_000, 1_000, 100].map(slice => washCycle(10_000, slice)),
    asymmetric: [asymmetricWash(), asymmetricWash(false), asymmetricWash(true, 10000),
      asymmetricWash(true, 5000, 200), asymmetricWash(true, 2500, 200)],
    highPrint: washCycle(10_000, 100, false, 3_900_000),
    localWash: washCycle(10_000, 10_000, true), shelter: shelterStudy(),
    halfShare: shelterStudy(50_000, 110_000, 50), late: lateParcel(), overdue: overdueSweep(),
    vital: [false, true].flatMap(hostile => [3, 4].map(days => ({ hostile, days, ...vitalStress(hostile, days) }))),
  };
}
