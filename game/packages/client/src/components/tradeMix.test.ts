/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.146, 14.163 | docs/MANUAL_PLAN.md §10.140 */
/** @verifies docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.146, 14.163 | docs/MANUAL_PLAN.md §10.140 */
/** @verifies docs/BACKLOG.md#O1-97 | docs/DESIGN_SYSTEM_APP.md §14.146 | docs/DESIGN_GUIDE.md §4.4 */
import { describe, expect, it } from 'vitest';
import { advanceTrades, emptyResidents, schoolPlan, SPECIALISTS, TRADES, tradeTargets, type Trade, type TradeTargets, type Trades } from '@atg/shared';
import { handleShare, ladderVector, moveTrade, pickLadder, presentShares, stepShare, tradeGain } from './tradeMix';

const mix = (civilian: number, engineer = 0, medic = 0, official = 0, soldier = 0): TradeTargets =>
  ({ civilian, engineer, medic, official, soldier });
const RUNGS = Array.from({ length: 21 }, (_, i) => i * 5);
const specialists = (m: TradeTargets) => SPECIALISTS.reduce((n, k) => n + m[k], 0);

/** Every mix whose five shares stand on a step. */
function stepMixes(): TradeTargets[] {
  const found: TradeTargets[] = [];
  for (let a = 0; a <= 20; a++) for (let b = 0; a + b <= 20; b++) for (let c = 0; a + b + c <= 20; c++)
    for (let d = 0; a + b + c + d <= 20; d++)
      found.push(mix(a * 5, b * 5, c * 5, d * 5, (20 - a - b - c - d) * 5));
  return found;
}
/** Older orders: any whole shares, drawn the same way at every run. */
function oldMixes(count: number): TradeTargets[] {
  let seed = 7;
  const next = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  const found = [mix(33, 67), mix(0, 33, 33, 33, 1), mix(17, 23, 19, 41), mix(1, 1, 1, 1, 96), mix(99, 1)];
  while (found.length < count) {
    const cuts = [next(101), next(101), next(101), next(101)].sort((a, b) => a - b);
    found.push(mix(cuts[0]!, cuts[1]! - cuts[0]!, cuts[2]! - cuts[1]!, cuts[3]! - cuts[2]!, 100 - cuts[3]!));
  }
  return found;
}

/** One failure is enough to name, a million passing assertions are not. */
function faults(starts: TradeTargets[], exact: boolean): string[] {
  const found: string[] = [];
  for (const start of starts) for (const trade of TRADES) for (const rung of RUNGS) {
    const out = moveTrade(start, trade, rung);
    const say = (why: string) => found.push(`${why}: ${JSON.stringify(start)} ${trade} ${rung} -> ${JSON.stringify(out)}`);
    if (found.length > 5) return found;
    const stuck = trade === 'civilian' && rung < start.civilian && specialists(start) === 0;
    if (rung === start[trade] || stuck) {
      if (TRADES.some((k) => out[k] !== start[k])) say('the start is not given back');
      continue;
    }
    if (!tradeTargets(out)) say('not a target');
    if (TRADES.some((k) => out[k] % 5 !== 0)) say('off a step');
    if (out[trade] !== rung) say('the handle is not where it was sent');
    if (trade === 'civilian') {
      if (rung < start.civilian && SPECIALISTS.some((k) => start[k] === 0 && out[k] !== 0)) say('an unchosen trade received');
      if (exact && SPECIALISTS.some((k) => (rung > start.civilian ? out[k] > start[k] : out[k] < start[k]))) say('a trade moved the wrong way');
    } else if (exact) {
      const others = SPECIALISTS.filter((k) => k !== trade);
      const need = rung - start[trade];
      if (need <= start.civilian) {
        if (others.some((k) => out[k] !== start[k])) say('another trade moved while civilians could pay');
        if (out.civilian !== start.civilian - need) say('civilians did not pay or receive');
      } else {
        if (out.civilian !== 0) say('civilians were not taken first');
        const rest = others.reduce((n, k) => n + start[k], 0);
        if (others.some((k) => Math.abs(out[k] - start[k] * (100 - rung) / rest) >= 5)) say('not in proportion');
      }
    }
  }
  return found;
}

describe('one handle moves, the five shares stay a whole', () => {
  it('holds for every handle and every rung from every mix on the steps', () => {
    const starts = stepMixes();
    expect(starts).toHaveLength(10626);
    expect(faults(starts, true)).toEqual([]);
  });
  it('holds from older orders that are not on the steps', () => {
    expect(faults(oldMixes(1500), false)).toEqual([]);
  });
  it('takes from the civilians first, then from the other trades in proportion', () => {
    expect(moveTrade(mix(100), 'engineer', 30)).toEqual(mix(70, 30));
    expect(moveTrade(mix(10, 60, 30), 'soldier', 40)).toEqual(mix(0, 40, 20, 0, 40));
  });
  it('gives back to the civilians what a trade lets go', () => {
    expect(moveTrade(mix(0, 40, 20, 0, 40), 'soldier', 0)).toEqual(mix(40, 40, 20));
  });
  it('moves the civilians against the chosen trades in proportion', () => {
    expect(moveTrade(mix(40, 40, 20), 'civilian', 70)).toEqual(mix(70, 20, 10));
    expect(moveTrade(mix(90, 5, 5), 'civilian', 0)).toEqual(mix(0, 50, 50));
    expect(moveTrade(mix(60, 30, 0, 10), 'civilian', 20)).toEqual(mix(20, 60, 0, 20));
  });
  it('keeps the civilians when no trade is chosen', () => {
    expect(moveTrade(mix(100), 'civilian', 0)).toEqual(mix(100));
  });
  it('rounds by largest remainder, the first of the table winning a tie', () => {
    // 35, 35 and 30 over 19 steps: 6.65, 6.65 and 5.7.
    expect(moveTrade(mix(0, 35, 35, 30), 'soldier', 5)).toEqual(mix(0, 35, 30, 30, 5));
  });
  it('puts an older order on the steps only when a handle moves', () => {
    expect(moveTrade(mix(33, 67), 'medic', 10)).toEqual(mix(25, 65, 10));
    expect(moveTrade(mix(33, 67), 'engineer', 67)).toEqual(mix(33, 67));
  });
  it('is computed from the start: a drag that comes back restores the mix', () => {
    for (const start of [mix(10, 60, 30), mix(33, 67), mix(0, 20, 20, 20, 40), mix(100)])
      for (const trade of TRADES) {
        for (const rung of RUNGS) moveTrade(start, trade, rung);
        expect(moveTrade(start, trade, handleShare(start[trade], start[trade]))).toEqual(start);
      }
  });
});

describe('where a handle stands', () => {
  it('takes the nearest step, and the start within half a step of it', () => {
    expect(handleShare(40, 41)).toBe(40);
    expect(handleShare(40, 43)).toBe(45);
    expect(handleShare(67, 66)).toBe(67);
    expect(handleShare(67, 63)).toBe(65);
    expect(handleShare(67, 71)).toBe(70);
    expect(handleShare(40, -12)).toBe(0);
    expect(handleShare(40, 130)).toBe(100);
  });
  it('reaches every step from an older share', () => {
    for (const from of [1, 33, 67, 98]) {
      const reached = new Set(Array.from({ length: 1001 }, (_, i) => handleShare(from, i / 10)));
      expect(RUNGS.filter((rung) => !reached.has(rung))).toEqual([]);
      expect(reached.has(from)).toBe(true);
    }
  });
  it('steps to the next rung with the arrows', () => {
    expect([stepShare(40, 1), stepShare(40, -1), stepShare(67, 1), stepShare(67, -1), stepShare(100, 1), stepShare(0, -1)])
      .toEqual([45, 35, 70, 65, 100, 0]);
  });
});

describe('handles that meet', () => {
  const toward = (trade: Trade, sign = 1) => ({ x: ladderVector(trade).x * sign * 12, y: ladderVector(trade).y * sign * 12 });
  it('draws the civilians at the top and the others clockwise', () => {
    expect(ladderVector('civilian').y).toBeCloseTo(-1);
    expect(ladderVector('engineer').x).toBeGreaterThan(0.9);
    expect(ladderVector('soldier').x).toBeLessThan(-0.9);
    expect(ladderVector('medic').y).toBeGreaterThan(0.7);
    expect(ladderVector('official').x).toBeLessThan(0);
  });
  it('chooses the ladder by the direction of the gesture', () => {
    for (const trade of SPECIALISTS) expect(pickLadder([...SPECIALISTS], mix(100), toward(trade))).toBe(trade);
    for (const trade of TRADES) expect(pickLadder([...TRADES], mix(20, 20, 20, 20, 20), toward(trade))).toBe(trade);
  });
  it('lets a handle come back inward only when it has somewhere to go', () => {
    expect(pickLadder(['engineer', 'medic'], mix(90, 5, 5), toward('engineer', -1))).toBe('engineer');
    expect(pickLadder(['engineer', 'soldier'], mix(100), toward('medic', -1))).toBe('soldier');
    expect(pickLadder(['engineer'], mix(100), toward('engineer', -1))).toBeNull();
  });
});

describe('what the map says', () => {
  it('reads the shares of today, whole and summing to 100', () => {
    expect(presentShares(mix(189))).toEqual(mix(100));
    expect(presentShares(mix(1, 1, 1))).toEqual(mix(34, 33, 33));
    expect(presentShares(mix(0))).toEqual(mix(100));
  });
  it('reads the gain from the rule of the server', () => {
    expect(tradeGain('engineer', 30)).toBeCloseTo(0.05);
    for (const trade of SPECIALISTS) {
      expect(tradeGain(trade, 60)).toBeCloseTo(0.1);
      expect(tradeGain(trade, 80)).toBeCloseTo(0.1);
      expect(tradeGain(trade, 0)).toBe(0);
    }
    expect(tradeGain('civilian', 60)).toBe(0);
  });
  it('announces the classes that the daily count will really hold', () => {
    const cases: [Trades, TradeTargets, number][] = [
      [{}, mix(70, 30), 1000], [{}, mix(60, 30, 10), 190], [{ training: { engineer: 9 } }, mix(60, 30, 10), 190],
      [{ active: { engineer: 50 } }, mix(100), 100], [{ active: { medic: 7 } }, mix(20, 20, 20, 20, 20), 39],
      [{}, mix(0, 100), 7], [{}, mix(50, 50), 0],
    ];
    for (const [roll, target, adults] of cases) {
      let state: Trades = { ...roll, target }, classes = 0, people = 0;
      for (let day = 0; day < 200; day++) {
        state = advanceTrades(state, adults, true, true).trades;
        const pupils = Object.values(state.training ?? {}).reduce((a, b) => a + b, 0);
        if (!pupils) break;
        classes++;
        people += pupils;
      }
      const residents = emptyResidents();
      residents.human.actives = adults;
      const store = { stock: { food_2: 100 }, kept: {}, base: {}, queue: [], dayMs: 86400000 };
      const plan = schoolPlan(roll, target, residents, store, 0);
      expect(plan.total.food_2 ?? 0).toBeCloseTo(people / 1000, 6);
      expect(plan.days).toBe(classes);
    }
    expect(tradeGain('engineer', 1, 3)).toBeCloseTo(1 / 18);
  });
});
