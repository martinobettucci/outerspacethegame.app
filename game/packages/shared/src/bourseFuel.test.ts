/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/DAT.md §14.133 */
/** @verifies docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 */
import { describe, expect, it } from 'vitest';
import {
  bourseFuelMt, bourseFuelQuote, bourseMaxPrincipalMt, bourseRoomMt, buyBourseOption, exerciseBourseOption,
  matchBourseOrder, settleBourseFills, shareBourseFills, splitBourseLock,
  type BourseDepot, type BourseLedger, type BourseOption, type BourseOrder,
} from './bourse.js';

const world: BourseDepot = { kind: 'world', bodyId: 'depot' };
const title: BourseDepot = { kind: 'title' };
const held = (principalMt: number, bondMt: number) =>
  ({ resource: 'ore' as const, principalMt, bondMt, totalMt: principalMt + bondMt });
const empty = (resource: BourseLedger['resource']): BourseLedger =>
  ({ placeId: 'place', resource, maturityMs: null, vaultMt: 0, titles: [], liens: [] });
/** What the owner still owes plus what is vaulted never leaves the books. */
const owed = (ledger: BourseLedger, player: string) =>
  ledger.liens.filter((l) => l.playerId === player).reduce((sum, l) => sum + l.amountMt, 0);
const titled = (ledger: BourseLedger, player: string) =>
  ledger.titles.filter((t) => t.playerId === player).reduce((sum, t) => sum + t.amountMt, 0);

describe('room of one depot', () => {
  const stock = {
    freeMt: { ore: 1000, water: 4000 }, lockedMt: 200, sharePct: 50,
    population: { children: 0, actives: 0, seniors: 0 }, climate: 'temperate' as const,
  };
  it('applies the share away from the place and only there', () => {
    expect(bourseRoomMt('ore', world, stock)).toBe(400);
    expect(bourseRoomMt('ore', { kind: 'place' }, stock)).toBe(1000);
    expect(bourseRoomMt('ore', title, { availableTitleMt: 7 })).toBe(7);
  });
  it('keeps room for the bond of a remote debt', () => {
    expect(bourseMaxPrincipalMt(11, world)).toBe(10);
    expect(bourseMaxPrincipalMt(12, world)).toBe(10);
    expect(bourseMaxPrincipalMt(13, world)).toBe(11);
    expect(bourseMaxPrincipalMt(12, title)).toBe(12);
  });
});

describe('split of one payment', () => {
  it('rounds the fuel up to the next mT', () => {
    expect(bourseFuelMt(1, 1.3)).toBe(2);
    expect(bourseFuelMt(1000, 1.3)).toBe(1300);
    expect(bourseFuelMt(3, 0.001)).toBe(1);
    expect(bourseFuelMt(0, 1.3)).toBe(0);
    expect(() => bourseFuelMt(1, 0)).toThrow('invalid_rate');
  });
  it('takes the asked good first, each part with its own bond', () => {
    const split = splitBourseLock(held(1000, 100), world, 440, 'fuel_hot', 2);
    expect(split.good).toMatchObject({ resource: 'ore', principalMt: 400, bondMt: 40 });
    expect(split.fuel).toMatchObject({ resource: 'fuel_hot', principalMt: 1200, bondMt: 120 });
    expect(splitBourseLock(held(1000, 0), title, 1000, 'fuel_hot', 2).fuel).toBeNull();
    expect(splitBourseLock(held(1000, 0), title, 0, 'fuel_hot', 2).good.principalMt).toBe(0);
    expect(() => splitBourseLock(held(10, 0), title, 0, 'ore' as never, 1)).toThrow('invalid_fuel');
  });
  it('quotes each type with its bond and leaves out the one that is bought', () => {
    const quote = bourseFuelQuote(held(1000, 100), world, 440, [
      { resource: 'fuel_cold', rate: 1, roomMt: 10 }, { resource: 'fuel_hot', rate: 2, roomMt: 5000 },
    ]);
    expect(quote).toEqual({ missingMt: 600, costs: [
      { resource: 'fuel_cold', rate: 1, mT: 660, roomMt: 10 }, { resource: 'fuel_hot', rate: 2, mT: 1320, roomMt: 5000 },
    ] });
  });
});

const order = (patch: Partial<BourseOrder>): BourseOrder => ({
  id: 'o', playerId: 'maker', placeId: 'place', base: 'ore', quote: 'water', side: 'sell', maturityMs: null,
  placedAtMs: 0, limitMicros: 1_000_000, baseMt: 1000, duration: 24, depot: title, ...patch,
});

describe('an immediate order paid partly in fuel', () => {
  const makers = [order({ id: 'a', baseMt: 333 }), order({ id: 'b', playerId: 'other', baseMt: 667, limitMicros: 2_000_000 })];
  const incoming = order({
    id: 'i', playerId: 'taker', side: 'buy', baseMt: 1000, duration: 'immediate', limitMicros: 2_000_000, depot: world,
  });
  const match = matchBourseOrder(incoming, makers, 'owner');
  if (!match.ok) throw new Error('no match');
  const spent = match.fills.reduce((sum, f) => sum + f.quoteMt, 0);
  const lock = { resource: 'water' as const, principalMt: 2000, bondMt: 200, totalMt: 2200 };
  const split = splitBourseLock(lock, world, 550, 'fuel_cold', 1.3);
  const shares = shareBourseFills(match.fills, 'buy', split);
  const total = (key: keyof (typeof shares)[number]) => shares.reduce((sum, s) => sum + s[key], 0);

  it('shares what is really spent, never more than the quoted split', () => {
    expect(total('goodMt')).toBe(500);
    expect(total('fuelMt')).toBe(bourseFuelMt(spent - 500, 1.3));
    expect(total('fuelMt')).toBeLessThanOrEqual(split.fuel!.principalMt);
    expect(total('goodBondMt')).toBe(50);
    expect(total('fuelBondMt')).toBe(Math.ceil(total('fuelMt') / 10));
  });

  it('posts each part in its own ledger, with its fee, debt and bond', () => {
    const ore = { ...empty('ore'), vaultMt: 1000, titles: [
      { id: 't1', playerId: 'maker', atMs: 0, amountMt: 333 }, { id: 't2', playerId: 'other', atMs: 0, amountMt: 667 },
    ] };
    const trades = match.fills.map((fill, i) => ({ fill, tradeId: 'x' + i }));
    const result = settleBourseFills(trades, ore, empty('water'), 1,
      { side: 'buy', shares, ledger: empty('fuel_cold') });
    expect(owed(result.quote.ledger, 'taker')).toBe(500);
    expect(owed(result.fuel!.ledger, 'taker')).toBe(total('fuelMt'));
    expect(titled(result.fuel!.ledger, 'maker')).toBe(shares[0]!.fuelMt - shares[0]!.fuelFeeMt);
    expect(titled(result.quote.ledger, 'maker') + titled(result.fuel!.ledger, 'maker'))
      .toBe(shares[0]!.goodMt - shares[0]!.goodFeeMt + shares[0]!.fuelMt - shares[0]!.fuelFeeMt);
    expect(titled(result.fuel!.ledger, 'owner')).toBe(total('fuelFeeMt'));
    expect(titled(result.base.ledger, 'taker')).toBeGreaterThan(0);
  });

  it('refuses a fuel ledger of one of the two traded goods', () => {
    const trades = match.fills.map((fill, i) => ({ fill, tradeId: 'x' + i }));
    expect(() => settleBourseFills(trades, { ...empty('ore'), vaultMt: 1000, titles: [
      { id: 't1', playerId: 'maker', atMs: 0, amountMt: 333 }, { id: 't2', playerId: 'other', atMs: 0, amountMt: 667 },
    ] }, empty('water'), 1, { side: 'buy', shares, ledger: empty('water') })).toThrow('wrong_ledger');
  });
});

const option: BourseOption = {
  id: 'opt', placeId: 'place', kind: 'call', base: 'ore', quote: 'water', writerId: 'writer', writerDepot: title,
  holderId: null, listed: true, baseMt: 1000, strikeMicros: 2_000_000,
  premium: { resource: 'water', amountMt: 800 }, writtenAtMs: 0, expiresAtMs: 1_000_000,
};

describe('premium and exercise paid partly in fuel', () => {
  it('posts the premium in the good and in fuel, or in fuel alone', () => {
    const lock = { resource: 'water' as const, principalMt: 800, bondMt: 80, totalMt: 880 };
    for (const room of [330, 0]) {
      const split = splitBourseLock(lock, world, room, 'fuel_gas', 3);
      const sale = buyBourseOption(option, 'holder', world, 'owner', 1, empty('water'), 'p', 1,
        { split, ledger: empty('fuel_gas') });
      expect(sale.grossMt + sale.fuel!.grossMt / 3).toBeCloseTo(800, 0);
      expect(owed(sale.posting.ledger, 'holder')).toBe(sale.grossMt);
      expect(owed(sale.fuel!.posting.ledger, 'holder')).toBe(sale.fuel!.grossMt);
      expect(titled(sale.posting.ledger, 'writer')).toBe(sale.grossMt - sale.feeMt);
      expect(titled(sale.fuel!.posting.ledger, 'writer')).toBe(sale.fuel!.grossMt - sale.fuel!.feeMt);
    }
  });

  it('strikes with the writer paid in both, the trade terms unchanged', () => {
    const lock = { resource: 'water' as const, principalMt: 2000, bondMt: 0, totalMt: 2000 };
    const split = splitBourseLock(lock, title, 1500, 'fuel_cold', 1.5);
    const ore = { ...empty('ore'), vaultMt: 0 };
    const water = { ...empty('water'), vaultMt: 1500, titles: [{ id: 't', playerId: 'holder', atMs: 0, amountMt: 1500 }] };
    const cold = { ...empty('fuel_cold'), vaultMt: 750, titles: [{ id: 'c', playerId: 'holder', atMs: 0, amountMt: 750 }] };
    const strike = exerciseBourseOption({ ...option, holderId: 'holder', listed: false }, 'holder', title, 'owner', 1,
      'ex', { ...ore, vaultMt: 1000, titles: [{ id: 'w', playerId: 'holder', atMs: 0, amountMt: 1000 }] }, water, 1,
      { split, ledger: cold });
    expect(strike.fill.quoteMt).toBe(2000);
    expect(titled(strike.quote.ledger, 'holder')).toBe(0);
    expect(titled(strike.fuel!.ledger, 'holder')).toBe(0);
    expect(titled(strike.quote.ledger, 'writer') + titled(strike.quote.ledger, 'owner')).toBe(1500);
    expect(titled(strike.fuel!.ledger, 'writer') + titled(strike.fuel!.ledger, 'owner')).toBe(750);
  });
});
