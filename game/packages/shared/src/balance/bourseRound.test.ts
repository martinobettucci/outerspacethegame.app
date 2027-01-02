/** @verifies docs/BACKLOG.md#O3-11 | docs/BOURSE.md §§3/11 | docs/BALANCE_LOG.md Round 34 | docs/MANUAL_PLAN.md §10.83 */
/** @verifies docs/BACKLOG.md#O3-7 | docs/BOURSE.md §§3/11 | docs/BALANCE_LOG.md Round 34 */
/** @verifies docs/BACKLOG.md#O3-4 | docs/BOURSE.md §§2–5/10/11 | docs/DAT.md §14.31 | docs/SCHEMA.md §087 | docs/BALANCE_LOG.md Round 26 | docs/MANUAL_PLAN.md §10.30 */
/** @verifies docs/BACKLOG.md#O3-2 | docs/BACKLOG.md#O6 | docs/BOURSE.md §§2–6/10 | docs/COMBAT.md §5 | docs/DESIGN_GUIDE.md §§3.2-v2/8/11/19 */
import { describe, expect, it } from 'vitest';
import { asymmetricWash, bourseRound, canCover, closeFreight, crossing, lockBond, lateParcel, overdueRecovery, ornev, quoteFill, receiptFee,
  roundingExposure, shareStudy, shelterStudy, spotVoyage, vitalFloor, vitalStress, washCycle } from './bourseRound.js';

describe('Integrated spot values, in milli-tonnes', () => {
  it('uses the resting price, integer half-up, per-fill fees rounded up and self-match refusal', () => {
    const offer = { base: 10000, price: 2000000, side: 'sell' as const, author: 'A' };
    const bid = { ...offer, side: 'buy' as const, author: 'B', price: 2500000 };
    expect(crossing(offer, bid, 'C')).toMatchObject({
      status: 'filled', last: 2000000, base: 10000, quote: 20000, feeBase: 25, feeQuote: 50,
      seller: { base: -10000, quote: 19950 }, buyer: { base: 9975, quote: -20000 },
    });
    expect(crossing(bid, offer, 'A')).toMatchObject({ status: 'filled', last: 2500000, feeQuote: 0 });
    expect(crossing(offer, { ...bid, author: 'A' }, 'A')).toEqual({ status: 'self' });
    expect(crossing(offer, { ...bid, price: 1000000 }, 'A')).toEqual({ status: 'unmatched' });
    expect(crossing({ ...offer, price: 1 }, bid, 'A')).toEqual({ status: 'dust' });
    expect(quoteFill(100, 4999)).toBeNull();
    expect(quoteFill(100, 5000)).toBe(1);
    expect(quoteFill(1_000_000_000, 1_000_000)).toBe(1_000_000_000);
    expect(() => quoteFill(0.1, 2000000)).toThrow();
    expect(() => quoteFill(1_000_000_001, 1)).toThrow();
    expect(() => quoteFill(100, Number.MAX_SAFE_INTEGER)).toThrow();
    expect(roundingExposure()).toMatchObject({ whole: 50, split: 100, blockCover: 55, requiredCover: 110, executed: 50, spent: 50, cancelled: 5000 });
  });

  it('nets only within one place and releases the corresponding bond, including the Ornev example', () => {
    expect(ornev(0)).toMatchObject({ oreTitle: 3000, waterDebt: 2500, releasedWater: 17500, releasedBond: 1750 });
    expect(ornev()).toMatchObject({ oreTitle: 2975, waterDebt: 2544, releasedBond: 1745, fees: { ore: 43, water: 94 } });
    expect(ornev(0, false)).toMatchObject({ oreTitle: 10000, waterDebt: 20000, releasedBond: 0,
      secondPlace: { oreDebt: 7000, waterTitle: 17500 } });
  });

  it('includes existing holds, exact vital margins and the remote bond in the cover check', () => {
    expect(lockBond(101)).toBe(11);
    expect(receiptFee(399)).toBe(1);
    expect(receiptFee(400)).toBe(1);
    expect(canCover(100, 970, 0)).toBe(true);
    expect(canCover(100, 969, 0)).toBe(false);
    expect(canCover(100, 960, 0, 0, true)).toBe(true);
    expect(canCover(100, 970, 30, 13)).toBe(false);
    expect(canCover(100, 970, 30, 14)).toBe(true);
    expect(canCover(1_000_000_000, 1_100_000_860, 0)).toBe(false);
    expect(canCover(1_000_000_000, 2_199_999_999, 0)).toBe(false);
    expect(canCover(1_000_000_000, 2_200_000_000, 0)).toBe(true);
    expect(vitalFloor({ children: 0, actives: 1000, seniors: 0 }, 'food', false)).toBe(3000);
    expect(vitalStress(false).waterMargin).toBeCloseTo(-2.322, 6);
    expect(vitalStress(false, 4).waterMargin).toBeGreaterThan(0);
    expect(vitalStress(true).oxygen).toBe(516);
    expect(vitalStress(false).oxygen).toBe(0);
  });

  it('charges undelivered principal exactly once and transfers the unspent bond', () => {
    const honest = closeFreight([10000], 10000, 0, 0);
    expect(honest).toMatchObject({ returned: 1000, debit: 10000, rewardPaid: true, originClaims: 0 });
    const defaulted = closeFreight([10000], 0, 0, 0);
    expect(defaulted).toMatchObject({ debit: 11000, bonus: 1000, rewardPaid: false, originClaims: 11000 });
    const partial = closeFreight([3000, 7000], 3500, 0, 0);
    expect(partial.returned).toBe(350);
    expect(partial.allocations).toEqual([
      { onSite: 3000, origin: 0, extra: 0, lost: 0 },
      { onSite: 500, origin: 6500, extra: 650, lost: 0 },
    ]);
    expect(() => closeFreight([100], 1, 100, 0)).toThrow(RangeError);
  });

  it('burns the parcel, then consumes bond, then free stock, then the newest claim first', () => {
    const lost = closeFreight([4000, 6000], 0, 10000, 500);
    expect(lost).toMatchObject({ debit: 11500, fromBond: 1000, fromFree: 500,
      originClaims: 1500, haircut: 8500, bonus: 0, rewardPaid: false });
    expect(lost.allocations.map(r => r.lost)).toEqual([2500, 6000]);
    expect(closeFreight([10000], 0, 10000, 10000)).toMatchObject({ haircut: 0, fromFree: 9000, debit: 20000 });
    expect(closeFreight([10000], 0, 10000, 0, 10000).haircut).toBe(0);
    // The undamaged sibling keeps its own collateral until expiry.
    expect(closeFreight([10000], 0, 1000, 0)).toMatchObject({
      fromBond: 100, haircut: 900, bonus: 900, debit: 11000, originClaims: 10000,
    });
  });

  it('distinguishes printed prices from a direct trading gain or a fee transfer', () => {
    expect(washCycle(10000, 10000)).toMatchObject({ fills: 2, coalition: { base: -50, quote: -50 } });
    expect(washCycle(10000, 1000).coalition).toEqual({ base: -60, quote: -60 });
    expect(washCycle(10000, 100)).toMatchObject({
      fills: 200, coalition: { base: -200, quote: -200 }, carried: { base: 50, quote: 50 },
    });
    expect(washCycle(10000, 100, false, 3900000)).toMatchObject({ last: 3900000, house: { base: 200, quote: 200 } });
    expect(washCycle(10000, 10000, true)).toMatchObject({
      coalition: { base: 0, quote: 0 }, house: { base: 25, quote: 25 },
    });
    expect(() => washCycle(1000, 1)).toThrow();
  });

  it('refuses the underfunded full return and accounts for both resources on a smaller reversal', () => {
    expect(asymmetricWash()).toMatchObject({ firstQuote: 100, secondQuote: 49, paidToA: 52,
      missingBase: 100, missingQuote: 0, reversible: 9800,
      a: { ore: -100, water: 52 }, b: { ore: 100, water: -52 }, external: { ore: 0, water: 0 } });
    expect(asymmetricWash(false)).toMatchObject({ missingBase: 100, missingQuote: 50, reversible: 0,
      a: { ore: -10000, water: 0 }, external: { ore: 100, water: 100 } });
    for (const result of [asymmetricWash(true, 10000), asymmetricWash(true, 5000, 200),
      asymmetricWash(true, 2500, 200)]) {
      expect(result.missingBase).toBeGreaterThan(0);
      expect(result.reversible).toBeLessThan(10000);
      expect(result.a.ore + result.b.ore + result.external.ore).toBe(0);
      expect(result.a.water + result.b.water + result.external.water).toBe(0);
    }
  });

  it('preserves seizure exposure for resting orders and gives the matched lien a time window', () => {
    const example = shelterStudy();
    expect(example).toMatchObject({ stock: 220000, restingPlunder: 55000, fullyNettedPlunder: 55000,
      executedPlunder: 27500, houseBase: 275, protectedBase: 27225, quoteFee: 250, priorLienOverlapHours: 216 });
    expect(example.resoldPlunder).toBeCloseTo(54862.5);
    expect(example.protectedBase + example.houseBase + example.executedPlunder).toBe(example.normalPlunder);
    expect(shelterStudy(50000, 110000, 50).executedPlunder).toBe(13750);
    expect(() => shelterStudy(50001, 110000, 50)).toThrow('share_cap');
  });

  it('measures what a conquest still takes as the owner opens more of a stock', () => {
    const rows = [0, 25, 50, 75, 100].map(pct => shareStudy(pct));
    expect(rows.map(r => r.lockedMt)).toEqual([0, 25_000, 50_000, 75_000, 100_000]);
    expect(rows.map(r => r.restingPlunder)).toEqual([25_000, 25_000, 25_000, 25_000, 25_000]);
    expect(rows.map(r => r.tradedPlunder)).toEqual([25_000, 18_750, 12_500, 6_250, 0]);
    expect(rows.map(r => r.acceptedPlunder)).toEqual([25_000, 18_750, 12_500, 6_250, 0]);
    expect(rows.map(r => r.soldMt)).toEqual([0, 22_727, 45_454, 68_181, 90_909]);
    expect(() => shareStudy(101)).toThrow('invalid_share');
  });

  it('quantifies the backing required if an overdue parcel returns to its shipper', () => {
    expect(lateParcel()).toEqual({ funded: 110000, deadlineDays: 10, lateDays: 17, claims: 110000,
      lateShipperClaim: 100000, uncoveredIfBoth: 100000, uncoveredAfterReplacement: 0 });
  });

  it('measures a funded gain when the intact return bypasses creditors already written off', () => {
    const depleted = overdueRecovery(0);
    expect(depleted).toMatchObject({ opening: 2200, consumed: 1100, locked: 1100, paidOnTime: 1000, waterReceived: 997, netDebit: 100,
      intact: 1000, advantage: 900, writtenOff: 900, restoredAdvantage: 0, returnAfterRestoration: 100 });
    expect(depleted.buyerClaim + depleted.houseClaim).toBe(100);
    expect(overdueRecovery(899).advantage).toBe(1);
    expect(overdueRecovery(900).advantage).toBe(0);
    expect(overdueRecovery(999).advantage).toBe(0);
    expect(overdueRecovery(1000).advantage).toBe(-100);
    expect(() => overdueRecovery(-1)).toThrow();
  });

  it('treats a flight rounded onto the deadline as late at either scale', () => {
    for (const scale of [1, 3600]) {
      // The unrounded ETA precedes the deadline by less than a millisecond.
      const tie = spotVoyage(1, 159.6 - 1e-10, 7, scale);
      expect(tie.flightMs).toBe(tie.dueMs);
      expect(tie.feasible).toBe(false);
      expect(spotVoyage(1, 159.59, 7, scale).feasible).toBe(true);
      expect(spotVoyage(1, 136.8 - 1e-10, 7, scale).lateLoad).toBe(false);
      expect(spotVoyage(1, 136.79, 7, scale).lateLoad).toBe(true);
    }
  });

  it('replays all deterministic loss draws and the full 91-distance lane sweep', () => {
    const row = bourseRound();
    expect(row).toMatchObject({ samples: 4096, impaired: 922, writtenOff: 90251294,
      honestBetter: 4096, principal: 2062247446, burnedTotal: 508145954 });
    expect(row.overdue).toMatchObject({ samples: 1001, benefits: 900, protectedBenefits: 0 });
    expect(row.sensitivity.map(s => s.impaired)).toEqual([922, 830, 500, 0]);
    expect(row.bands.map(b => b.feasible)).toEqual([10, 33, 56, 0, 11, 11]);
    expect(row.bands[0]!.afterReservation).toBe(0);
    expect(row.lane.defaultSavingU).toBeCloseTo(43.65);
    for (const load of [1, 3]) for (const days of [7, 8, 10]) for (let pc = 150; pc <= 240; pc++)
      expect(spotVoyage(load, pc, days, 3600).feasible).toBe(spotVoyage(load, pc, days, 1).feasible);
    expect(() => spotVoyage(4, 150)).toThrow();
    expect(bourseRound(21)).toEqual(bourseRound(21));
  });
});
