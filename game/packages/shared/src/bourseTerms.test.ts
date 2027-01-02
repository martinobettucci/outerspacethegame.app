/** @verifies docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
import { describe, expect, it } from 'vitest';
import { EXCHANGE_HOUR_MS, exchangeDeadline } from './exchange.js';
import { SeededStream } from './rng.js';
import type { ResourceId } from './resources.js';
import {
  BOURSE_DELIVERY_DAYS, BOURSE_TERM_DAYS, bourseBook, bourseExecution, bourseHouseFeeMt, bourseLock,
  bourseOptionLock, bourseOptionPayment, boursePosition, bourseQuoteMt, bourseTermEnd,
  buyBourseOption, cancelBourseListing, checkBourseLock, closeBourseDeadlines, deliverBourse,
  exerciseBourseOption, expireBourseOption, listBourseOption, matchBourseOrder, matureBourse,
  compareBoursePlaces, recoverBourseForward, returnBourseTitleCover, settleBourseFills, withdrawBourse, writeBourseOption,
  type BourseDepot, type BourseLedger, type BourseLock, type BourseOption, type BourseOrder,
  type BoursePosting, type BourseTermDays,
} from './bourse.js';

const day = 24 * EXCHANGE_HOUR_MS;
const placeId = 'Ornev', owner = 'house';
const premiumFee = bourseHouseFeeMt(503, 'writer', owner);
const here = { kind: 'place' } as const, title = { kind: 'title' } as const;
const away = (bodyId: string): BourseDepot => ({ kind: 'world', bodyId });

function empty(resource: ResourceId, maturityMs: number | null = null): BourseLedger {
  return { resource, placeId, maturityMs, vaultMt: 0, titles: [], liens: [] };
}

function order(id: string, side: 'sell' | 'buy', maturityMs: number | null, patch: Partial<BourseOrder> = {}): BourseOrder {
  return { id, playerId: id, placeId, side, maturityMs, placedAtMs: 100, duration: 168, depot: away(id),
    base: 'ore', quote: 'water', baseMt: 1000, limitMicros: 2_000_000, ...patch };
}

function option(patch: Partial<BourseOption> = {}): BourseOption {
  return { id: 'contract', placeId, writerId: 'writer', writerDepot: away('mine'), holderId: null,
    base: 'ore', quote: 'water', kind: 'call', baseMt: 1000, strikeMicros: 2_000_000,
    premium: { resource: 'carbon', amountMt: 503 }, listed: true, writtenAtMs: 0, expiresAtMs: 7 * day,
    ...patch };
}

describe('Dated books', () => {
  it.each([1, 3600])('opens exact game tenors and rolls from the due time at ×%i', (scale) => {
    expect(BOURSE_TERM_DAYS).toEqual([7, 14, 28]);
    for (const days of BOURSE_TERM_DAYS) {
      const open = 1_798_900_000_000;
      const end = bourseTermEnd(open, days, scale);
      expect(end).toBe(open + days * day / scale);
      const forward: BourseLedger = { ...empty('ore', end),
        titles: [{ id: 'a', atMs: open, playerId: 'buyer', amountMt: 101 }],
        liens: [{ id: 'b', dueAtMs: end, playerId: 'seller', depotId: 'mine', amountMt: 101, bondMt: 11 }] };
      expect(() => matureBourse(empty('ore'), forward, end - 1, scale)).toThrow('pending_maturity');
      expect(() => withdrawBourse(forward, 'buyer', 101)).toThrow('pending_maturity');
      expect(() => deliverBourse(forward, 'b', 101)).toThrow('pending_maturity');
      expect(() => closeBourseDeadlines(forward, end)).toThrow('pending_maturity');
      const posted = matureBourse(empty('ore'), forward, end + 50, scale);
      const due = exchangeDeadline(end, BOURSE_DELIVERY_DAYS * 24, scale);
      expect(posted.ledger).toMatchObject({ maturityMs: null, liens: [{ dueAtMs: due, bondMt: 11 }] });
      expect(closeBourseDeadlines(posted.ledger, due - 1).claims).toEqual([]);
      expect(closeBourseDeadlines(posted.ledger, due).claims).toMatchObject([{ totalMt: 112 }]);
      expect(forward.liens[0]!.dueAtMs).toBe(end);
    }
    for (const days of [0, -7, 1, 7.5, 21, 365]) {
      expect(() => bourseTermEnd(0, days as BourseTermDays, scale)).toThrow('invalid_duration');
    }
    expect(() => bourseTermEnd(Number.MAX_SAFE_INTEGER, 7)).toThrow('invalid_time');
  });

  it('crosses only one date and removes even unexpired orders exactly at maturity', () => {
    const due = 7 * day;
    const makers = [null, due, due + 1].map((date, n) => order('ask' + n, 'sell', date));
    const bid = order('buyer', 'buy', due, { placedAtMs: due - 1 });
    const m = matchBourseOrder(bid, makers, owner);
    expect(m).toMatchObject({ ok: true, fills: [{ restingOrderId: 'ask1', maturityMs: due }] });
    expect(bourseBook(bid, makers, null, due).asks).toEqual([]);
    expect(bourseExecution({ ...bid, atMs: due }, makers, owner).blocked).toBe('invalid_time');
    expect(matchBourseOrder({ ...bid, placedAtMs: due }, makers, owner)).toEqual({ ok: false, code: 'invalid_time' });
    expect(() => matureBourse(empty('water'), empty('ore', due), due)).toThrow('wrong_ledger');
    expect(() => matureBourse(empty('ore'), { ...empty('ore', due), placeId: 'Other' }, due)).toThrow('wrong_ledger');
  });

  it('compares the selected tenor across places with different dates without leaking spot depth', () => {
    const series = new Map([[placeId, 7 * day], ['Tair', 7 * day + 500]]);
    const places = [...series].map(([place, maturity], i) => ({
      placeId: place, ownerId: owner, open: true, visited: true, last: null, trip: null,
      orders: [
        order('spot', 'sell', null, { placeId: place, limitMicros: 10_000 }),
        order('other', 'sell', maturity + 1, { placeId: place, limitMicros: 20_000 }),
        order('valid', 'sell', maturity, { placeId: place, limitMicros: 1_000_000 + i * 500_000 }),
      ],
    }));
    const rows = compareBoursePlaces({ base: 'ore', quote: 'water', maturityMs: null, playerId: 'buyer',
      baseMt: 1000, side: 'buy', atMs: 200 }, places, 'price', series);
    expect(rows).toMatchObject([
      { placeId, baseMt: 1000, averageMicros: 1_000_000 },
      { placeId: 'Tair', baseMt: 1000, averageMicros: 1_500_000 },
    ]);
  });

  it('nets both signs against spot at promotion and keeps each original lot, bond and deadline', () => {
    const spot: BourseLedger = { ...empty('ore'), vaultMt: 190,
      titles: [{ id: 's1', playerId: 'A', amountMt: 501, atMs: 1 }],
      liens: [{ id: 's2', playerId: 'B', depotId: 'port', amountMt: 311, bondMt: 32, dueAtMs: 10 * day }] };
    const fwd: BourseLedger = { ...empty('ore', 7 * day), vaultMt: 50,
      titles: [{ id: 'f1', playerId: 'B', amountMt: 751, atMs: 2 }],
      liens: [{ id: 'f2', playerId: 'A', depotId: 'mine', amountMt: 701, bondMt: 71, dueAtMs: 7 * day }] };
    const before = JSON.stringify([spot, fwd]);
    const result = matureBourse(spot, fwd, 7 * day);
    expect(result.ledger).toEqual({ ...empty('ore'), vaultMt: 240,
      titles: [{ id: 'f1', playerId: 'B', amountMt: 440, atMs: 2 }],
      liens: [{ id: 'f2', playerId: 'A', depotId: 'mine', amountMt: 200, bondMt: 21,
        dueAtMs: (7 + BOURSE_DELIVERY_DAYS) * day }] });
    expect(result.released).toMatchObject([
      { lienId: 's2', depotId: 'port', principalMt: 311, bondMt: 32 },
      { lienId: 'f2', depotId: 'mine', principalMt: 501, bondMt: 50 },
    ]);
    expect(JSON.stringify([spot, fwd])).toBe(before);
  });

  it('recovers only the affected forward lots on destruction and leaves surviving dates intact', () => {
    const ledger: BourseLedger = { ...empty('ore', 14 * day), vaultMt: 300,
      titles: [{ id: 'old', playerId: 'A', amountMt: 500, atMs: 0 },
        { id: 'new', playerId: 'B', amountMt: 800, atMs: 1 }],
      liens: ['lost', 'kept'].map((id) => ({
        id, playerId: 'C', depotId: id, amountMt: 500, bondMt: 50, dueAtMs: 14 * day,
      })) };
    const remote = recoverBourseForward(ledger, 'lost');
    expect(remote.claims).toMatchObject([{ playerId: 'A', totalMt: 550 }]);
    expect(remote.vaulted).toEqual([]);
    expect(remote.ledger.liens).toMatchObject([{ id: 'kept' }]);
    expect(remote.ledger.maturityMs).toBe(14 * day);
    const all = recoverBourseForward(remote.ledger, placeId);
    expect(all.claims).toMatchObject([{ playerId: 'B', totalMt: 550 }]);
    expect(all.vaulted).toMatchObject([{ playerId: 'B', amountMt: 300 }]);
    expect(all.ledger).toEqual(empty('ore', 14 * day));
  });
});

describe('An indivisible covered right', () => {
  it.each(['call', 'put'] as const)('locks the exact %s legs with half-up quotes and remote bonds', (kind) => {
    const o = option({ kind, baseMt: 101, strikeMicros: 1_500_000 });
    const ore = { resource: 'ore', principalMt: 101, bondMt: 11, totalMt: 112 };
    const water = { resource: 'water', principalMt: 152, bondMt: 16, totalMt: 168 };
    const call = kind === 'call';
    expect(writeBourseOption(o, owner)).toEqual(call ? ore : water);
    const paid = buyBourseOption(o, 'buyer', away('station'), owner, 1, empty('carbon'), 'sale');
    expect(paid.held).toEqual({ resource: 'carbon', principalMt: 503, bondMt: 51, totalMt: 554 });
    expect(paid.posting.ledger.liens).toMatchObject([{ amountMt: 503, bondMt: 51, dueAtMs: 1 + BOURSE_DELIVERY_DAYS * day }]);
    expect(boursePosition(paid.posting.ledger, 'writer')).toBe(503 - premiumFee);
    expect(boursePosition(paid.posting.ledger, owner)).toBe(premiumFee);
    const result = exerciseBourseOption(paid.next, 'buyer', away('station'), owner, 3,
      'exercise', empty('ore'), empty('water'));
    expect(result.held).toEqual(call ? water : ore);
    expect(result.fill).toMatchObject({ priceMicros: 1_500_000, maturityMs: null, baseMt: 101, quoteMt: 152 });
    expect(result.base.ledger.liens).toMatchObject([{ playerId: call ? 'writer' : 'buyer', amountMt: 101, bondMt: 11 }]);
    expect(result.quote.ledger.liens).toMatchObject([{ playerId: call ? 'buyer' : 'writer', amountMt: 152, bondMt: 16 }]);
    expect(o.holderId).toBeNull();
    expect(paid.next.holderId).toBe('buyer');
  });

  it('resells only the whole option, fees the actual seller and blocks a stale or early exercise', () => {
    const first = buyBourseOption(option(), owner, here, owner, 0, empty('carbon'), 'first');
    expect(first.posting.ledger.vaultMt).toBe(503);
    expect(() => listBourseOption(first.next, 'writer', 500, 1)).toThrow('not_holder');
    const offer = listBourseOption(first.next, owner, 602, 1);
    expect(offer).toEqual({ ...first.next, listed: true, premium: { resource: 'carbon', amountMt: 602 } });
    expect(cancelBourseListing(offer, owner, 2)).toEqual({ ...offer, listed: false });
    expect(() => buyBourseOption(offer, owner, here, owner, 2, empty('carbon'), 'same')).toThrow('self_match');
    expect(() => buyBourseOption(offer, 'writer', away('x'), owner, 2, empty('carbon'), 'x')).toThrow('self_match');
    const resale = buyBourseOption(offer, 'B', away('port'), owner, 2, first.posting.ledger, 'second');
    expect(resale.recipientId).toBe(owner);
    expect(resale.feeMt).toBe(0);
    expect(boursePosition(resale.posting.ledger, 'writer')).toBe(503 - premiumFee);
    expect(boursePosition(resale.posting.ledger, owner)).toBe(602 + premiumFee);
    const exercise = (id: string, at: number) => exerciseBourseOption(resale.next, id, away('depot'), owner, at,
      'exercise', empty('ore'), empty('water'));
    expect(() => exercise(owner, 3)).toThrow('not_holder');
    expect(() => exercise('B', 7 * day)).toThrow('option_expired');
    expect(exercise('B', 7 * day - 1).fill.buyer.playerId).toBe('B');
    expect(expireBourseOption(resale.next, 7 * day - 1)).toBeNull();
    expect(expireBourseOption(resale.next, 7 * day)).toEqual(bourseOptionLock(option()));
    expect(cancelBourseListing(option(), 'writer', 0)).toBeNull();
    expect(() => cancelBourseListing(resale.next, 'writer', 3)).toThrow('not_listed');
  });

  it('returns physical title collateral through spot netting and honors an on-site writer after transfer', () => {
    const written = option({ writerDepot: title, holderId: 'buyer', listed: false });
    const ledger: BourseLedger = { ...empty('ore'),
      titles: [{ id: 'other', playerId: 'C', atMs: 1, amountMt: 500 }],
      liens: [{ id: 'debt', playerId: 'writer', depotId: 'station', amountMt: 500, bondMt: 50, dueAtMs: 9 * day }] };
    const returned = returnBourseTitleCover(written, ledger, 7 * day);
    expect(returned.ledger.vaultMt).toBe(1000);
    expect(returned.released).toMatchObject([{ principalMt: 500, bondMt: 50 }]);
    expect(boursePosition(returned.ledger, 'writer')).toBe(500);
    const result = exerciseBourseOption({ ...written, writerDepot: here }, 'buyer', away('home'),
      'successor', 5, 'strike', empty('ore'), empty('water'));
    expect(result.base.ledger.vaultMt).toBe(1000);
    expect(boursePosition(result.base.ledger, 'buyer')).toBe(1000 - bourseHouseFeeMt(1000, 'buyer', 'successor'));
    expect(boursePosition(result.quote.ledger, 'successor')).toBe(5);
    expect(boursePosition(result.quote.ledger, 'writer')).toBe(1995);
  });

  it('rejects invalid legs, unfunded cover, malformed prices, wrong places and worthless ticks', () => {
    for (const [patch, code] of [
      [{ baseMt: 99 }, 'invalid_amount'], [{ base: 'water' }, 'same_resource'],
      [{ strikeMicros: 1 }, 'zero_quote'], [{ strikeMicros: -1 }, 'invalid_limit'],
      [{ baseMt: 1_000_000_000, strikeMicros: Number.MAX_SAFE_INTEGER }, 'overflow'],
      [{ holderId: 'writer' }, 'invalid_option'], [{ expiresAtMs: 0 }, 'invalid_time'],
      [{ premium: { resource: 'ore', amountMt: 0 } }, 'invalid_premium'],
      [{ writerDepot: away(placeId) }, 'invalid_depot'],
    ] as const) expect(() => bourseOptionLock(option(patch))).toThrow(code);
    expect(() => writeBourseOption(option({ writerDepot: here }), owner)).toThrow('invalid_depot');
    expect(() => writeBourseOption(option({ holderId: 'B' }), owner)).toThrow('invalid_option');
    const held = writeBourseOption(option(), owner);
    const stock = { population: { children: 0, actives: 0, seniors: 0 },
      freeMt: { ore: 2198 }, sharePct: 50, lockedMt: 0, climate: 'temperate' as const };
    expect(checkBourseLock(held, away('mine'), stock)).toMatchObject({ code: 'share_cap', missingMt: 1 });
    expect(checkBourseLock({ ...held, bondMt: 0 }, away('mine'), stock)).toMatchObject({ code: 'invalid_stock' });
    expect(() => bourseOptionPayment(option(), 'buy', 'B', here, owner, 1)).toThrow('invalid_depot');
    expect(() => buyBourseOption(option(), owner, here, owner, 1, empty('ore'), 'p')).toThrow('wrong_ledger');
    expect(() => buyBourseOption(option(), owner, here, owner, 1, empty('carbon', 5), 'p')).toThrow('pending_maturity');
    expect(() => buyBourseOption(option(), 'B', title, owner, 1, empty('carbon'), 'p')).toThrow('insufficient_title');
    expect(() => buyBourseOption(option(), 'B', away('mine'), owner, 7 * day, empty('carbon'), 'p'))
      .toThrow('option_expired');
  });

  it.each([1, 3600])('pays by title without adding goods, then measures each strike lien at ×%i', (scale) => {
    const held: BourseLedger = { ...empty('carbon'), vaultMt: 600,
      titles: [{ id: 'buyer-title', playerId: 'buyer', atMs: 0, amountMt: 600 }] };
    const o = option();
    const sale = buyBourseOption(o, 'buyer', title, owner, 1, held, 'payment', scale);
    expect(sale.held.bondMt).toBe(0);
    expect(boursePosition(sale.posting.ledger, 'buyer')).toBe(97);
    expect(sale.posting.ledger).toMatchObject({ vaultMt: 600, liens: [] });
    const paid = buyBourseOption(o, 'buyer', away('station'), owner, 1, empty('carbon'), 'remote', scale);
    expect(paid.posting.ledger.liens[0]!.dueAtMs).toBe(exchangeDeadline(1, BOURSE_DELIVERY_DAYS * 24, scale));
    const strike = exerciseBourseOption(sale.next, 'buyer', away('station'), owner, 11, 'strike',
      empty('ore'), empty('water'), scale);
    for (const posting of [strike.base, strike.quote]) {
      expect(posting.ledger.liens[0]!.dueAtMs).toBe(exchangeDeadline(11, BOURSE_DELIVERY_DAYS * 24, scale));
    }
  });
});

describe('Seeded custody across overlapping books and options', () => {
  it.each([1, 3600])('audits every movement of three resources, including resale and default, at ×%i', (scale) => {
    const rng = new SeededStream('O3.2e/' + scale, 'forwards-and-options');
    const people = [owner, 'A', 'B', 'C'] as const;
    const units = ['ore', 'water', 'carbon'] as const;
    type Unit = typeof units[number];
    const pick = <T>(a: readonly T[]): T => a[rng.int(0, a.length - 1)]!;
    const depot = (id: string) => id === owner && rng.int(0, 1) ? here : away(id);
    const spot = () => ({ ore: empty('ore'), water: empty('water'), carbon: empty('carbon') });
    const accounts = new Map(people.map((p) => [String(p), { ore: 10_000_000, water: 10_000_000, carbon: 10_000_000 }]));
    const claims = { ore: 0, water: 0, carbon: 0 };
    const count = { checks: 0, fills: 0, resales: 0, expires: 0, exercised: 0, calls: 0, puts: 0,
      promoted: 0, releases: 0, delivered: 0, defaults: 0 };
    const check = (v: boolean, what: string) => {
      if (!v) throw new Error('Movement ' + count.checks + ' ' + what);
    };
    function pay(player: string, held: BourseLock, sign = -1) {
      const account = accounts.get(player)!;
      account[held.resource as Unit] += sign * held.totalMt;
      check(account[held.resource as Unit] >= 0, 'overdrawn ' + player);
    }
    function post(p: BoursePosting) {
      for (const r of p.released) {
        count.releases++;
        accounts.get(r.playerId)![p.ledger.resource as Unit] += r.principalMt + r.bondMt;
      }
      return p.ledger;
    }

    for (let round = 0; round < 100; round++) {
      const periodDays = 29 + BOURSE_DELIVERY_DAYS;
      const now = 1_798_900_000_000 + Math.ceil(round * periodDays * day / scale);
      const dates = BOURSE_TERM_DAYS.map((days) => bourseTermEnd(now, days, scale));
      const current = spot();
      const dated = dates.map((at) => ({ ore: empty('ore', at), water: empty('water', at) }));
      const covered = new Map<string, BourseLock>();
      const keepUntilExpiry: BourseOption[] = [];
      function audit() {
        count.checks++;
        const census = { ...claims };
        for (const account of accounts.values()) for (const u of units) census[u] += account[u];
        for (const lock of covered.values()) census[lock.resource as Unit] += lock.totalMt;
        for (const ledger of [...Object.values(current), ...dated.flatMap((book) => Object.values(book))]) {
          const u = ledger.resource as Unit;
          let total = 0;
          for (const id of people) {
            const balance = boursePosition(ledger, id);
            total += balance;
            check(!ledger.titles.some((t) => t.playerId === id && balance <= 0), 'unnetted title');
            check(!ledger.liens.some((l) => l.playerId === id && balance >= 0), 'unnetted debt');
          }
          check(total === ledger.vaultMt && ledger.vaultMt >= 0, 'unbalanced ' + u);
          census[u] += ledger.vaultMt;
          for (const l of ledger.liens) census[u] += l.amountMt + l.bondMt;
        }
        for (const u of units) check(census[u] === people.length * 10_000_000, u + ' ' + census[u]);
      }
      for (let n = 0; n < 20; n++) {
        const book = pick([current, ...dated]);
        const date = book.ore.maturityMs;
        const seller = pick(people), buyer = pick(people.filter((id) => id !== seller));
        const terms = { baseMt: rng.int(100, 1600), limitMicros: rng.int(125_000, 2_500_000), placedAtMs: now + n };
        const a = order('maker', 'sell', date, { ...terms, playerId: seller, depot: depot(seller) });
        const b = order('taker', 'buy', date, { ...terms, playerId: buyer, depot: depot(buyer) });
        const match = matchBourseOrder(b, [a], owner);
        if (!match.ok) throw new Error(match.code);
        pay(seller, bourseLock(a));
        pay(buyer, bourseLock(b));
        const result = settleBourseFills([{ tradeId: 'trade' + ++count.fills, fill: match.fills[0]! }],
          book.ore, book.water, scale);
        book.ore = post(result.base);
        book.water = post(result.quote);
        audit();
      }
      for (let n = 0; n < 5; n++) {
        const id = 'opt' + round + '/' + n;
        const writerId = pick(people);
        let holder = pick(people.filter((p) => p !== writerId));
        const at = now + 30 + n * 10;
        const resource = pick(units);
        let o = option({ id, writerId, writerDepot: depot(writerId), kind: rng.int(0, 1) ? 'call' : 'put',
          baseMt: rng.int(100, 1500), strikeMicros: rng.int(250_000, 2_000_000),
          premium: { resource, amountMt: rng.int(1, 850) }, writtenAtMs: at, expiresAtMs: bourseTermEnd(at, 7, scale) });
        const writerLock = writeBourseOption(o, owner);
        covered.set(id, writerLock);
        pay(writerId, writerLock);
        audit();
        const first = buyBourseOption(o, holder, depot(holder), owner, at + 1, current[resource], id + '/first', scale);
        pay(holder, first.held);
        current[resource] = post(first.posting);
        o = first.next;
        audit();
        if (rng.int(0, 1)) {
          o = listBourseOption(o, holder, rng.int(1, 850), at + 2);
          audit();
          holder = pick(people.filter((p) => p !== writerId && p !== holder));
          const resale = buyBourseOption(o, holder, depot(holder), owner, at + 3, current[resource], id + '/second', scale);
          pay(holder, resale.held);
          current[resource] = post(resale.posting);
          o = resale.next;
          count.resales++;
          audit();
        }
        if (rng.int(0, 2)) {
          const trade = exerciseBourseOption(o, holder, depot(holder), owner, at + 4, id + '/exercise',
            current.ore, current.water, scale);
          pay(holder, trade.held);
          covered.delete(id);
          current.ore = post(trade.base);
          current.water = post(trade.quote);
          count.exercised++;
          if (o.kind === 'call') count.calls++;
          else count.puts++;
        } else keepUntilExpiry.push(o);
        audit();
      }
      function advance(to: number) {
        for (const u of units) {
          for (const lien of current[u].liens) {
            if (!rng.int(0, 1)) continue;
            current[u] = post(deliverBourse(current[u], lien.id, lien.amountMt));
            count.delivered++;
            audit();
          }
        }
        // A later series must never net a debt that has already defaulted.
        for (;;) {
          const due = Math.min(keepUntilExpiry[0]?.expiresAtMs ?? Infinity,
            ...units.flatMap((u) => current[u].liens.map((l) => l.dueAtMs)));
          if (due > to) return;
          for (const u of units) {
            if (!current[u].liens.some((l) => l.dueAtMs === due)) continue;
            const closed = closeBourseDeadlines(current[u], due);
            for (const part of closed.claims) claims[u] += part.totalMt;
            count.defaults += closed.claims.length;
            current[u] = closed.ledger;
            audit();
          }
          while (keepUntilExpiry[0]?.expiresAtMs === due) {
            const o = keepUntilExpiry.shift()!;
            const held = expireBourseOption(o, due)!;
            check(covered.delete(o.id), 'collateral already spent');
            pay(o.writerId, held, 1);
            count.expires++;
            audit();
          }
        }
      }
      for (const [i, book] of dated.entries()) {
        advance(dates[i]!);
        for (const u of ['ore', 'water'] as const) {
          const promoted = matureBourse(current[u], book[u], dates[i]!, scale);
          current[u] = post(promoted);
          book[u] = empty(u, dates[i]!);
          count.promoted++;
          audit();
        }
      }
      advance(exchangeDeadline(now, periodDays * 24, scale));
      check(covered.size === 0, 'unreleased writer');
      for (const u of units) {
        check(current[u].liens.length === 0, 'unsettled ' + u);
        for (const player of people) {
          const take = withdrawBourse(current[u], player, current[u].vaultMt);
          claims[u] += take.withdrawnMt;
          current[u] = take.ledger;
          audit();
        }
        check(!current[u].vaultMt && !current[u].titles.length, 'unclaimed ' + u);
      }
    }
    expect(count.checks).toBeGreaterThan(5000);
    expect(count.fills).toBe(2000);
    expect(count.promoted).toBe(600);
    expect(count.expires + count.exercised).toBe(500);
    for (const [operation, total] of Object.entries(count)) expect(total, operation).toBeGreaterThan(0);
  }, 30_000);
});
