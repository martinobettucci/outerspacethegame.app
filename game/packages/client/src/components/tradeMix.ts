/** @spec docs/BACKLOG.md#O1-97 | docs/DESIGN_SYSTEM_APP.md §14.146 | docs/DESIGN_GUIDE.md §4.4 */
/**
 * The five shares of the radial map, without any picture: what one handle does
 * to the four others, where a gesture leaves it, and what the map announces.
 * The rule of the game stays in `@atg/shared`; nothing here writes it again.
 */
import { advanceTrades, SCHOOL, SPECIALISTS, TRADES, tradeFactor, type Trade, type TradeTargets, type Trades } from '@atg/shared';

export const RUNG = 5;
const clamp = (share: number) => Math.min(100, Math.max(0, share));
const nearest = (share: number) => clamp(Math.round(share / RUNG) * RUNG);

/** `units` handed out in proportion to whole weights, by largest remainder.
 * Integers only, and the first of the table wins a tie. */
function largestRemainder(weights: number[], units: number): number[] {
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  if (!total) return weights.map(() => 0);
  const rows = weights.map((weight, i) => ({ i, floor: Math.floor(weight * units / total), rest: weight * units % total }));
  const out = rows.map((row) => row.floor);
  let spare = units - out.reduce((sum, n) => sum + n, 0);
  for (const row of [...rows].sort((a, b) => b.rest - a.rest || a.i - b.i)) if (spare-- > 0) out[row.i]!++;
  return out;
}

/**
 * The mix after one handle has gone from its share at `start` to `share`, a rung.
 * Always computed from the start of the gesture, so that going back restores it.
 * A trade is paid by the civilians first, then by the other trades in proportion,
 * and gives back to the civilians. The civilians move against the trades in
 * proportion, and cannot go down while no trade is chosen.
 */
export function moveTrade(start: TradeTargets, trade: Trade, share: number): TradeTargets {
  if (share === start[trade]) return start;
  if (trade === 'civilian' && !SPECIALISTS.some((k) => start[k])) return start;
  const others = TRADES.filter((k) => k !== trade);
  const civilians = start.civilian - (share - start[trade]);
  const weights = others.map((k) => (trade !== 'civilian' && k === 'civilian' ? Math.max(0, civilians)
    // While the civilians can pay, or receive, the other trades do not move.
    : start[k]));
  const split = largestRemainder(weights, (100 - share) / RUNG);
  const out = { ...start, [trade]: share };
  others.forEach((k, i) => { out[k] = split[i]! * RUNG; });
  return out;
}

/** Where a handle stands for a place on its ladder, in percent. The share it
 * started from holds half a rung around it, so that an older order can be found
 * again. The two ends of the ladder always answer. */
export function handleShare(startShare: number, position: number): number {
  if (position <= 0) return 0;
  if (position >= 100) return 100;
  return Math.abs(position - startShare) < RUNG / 2 ? startShare : nearest(position);
}

/** The next rung above or below, for the arrows of the keyboard. */
export const stepShare = (share: number, direction: 1 | -1) =>
  clamp((direction > 0 ? Math.floor(share / RUNG) + 1 : Math.ceil(share / RUNG) - 1) * RUNG);

/** Civilians at the top, then the trades clockwise, in the order of the table. */
export function ladderVector(trade: Trade): { x: number; y: number } {
  const angle = (TRADES.indexOf(trade) * 2 * Math.PI) / TRADES.length - Math.PI / 2;
  return { x: Math.cos(angle), y: Math.sin(angle) };
}

/** Among handles under the same finger, the one whose ladder the finger follows:
 * outward along it, or inward when its handle has somewhere to go. */
export function pickLadder(candidates: readonly Trade[], mix: TradeTargets, move: { x: number; y: number }): Trade | null {
  let best: Trade | null = null, score = 0;
  for (const trade of candidates) {
    const ladder = ladderVector(trade), along = ladder.x * move.x + ladder.y * move.y;
    const follows = along > 0 ? along : mix[trade] > 0 ? -along : 0;
    if (follows > score + 1e-9) { best = trade; score = follows; }
  }
  return best;
}

/** Heads per trade as whole percentages of the working adults. Without any adult
 * everybody counts as a civilian. */
export function presentShares(counts: TradeTargets): TradeTargets {
  const heads = TRADES.map((k) => Math.max(0, Math.round(counts[k])));
  if (!heads.some(Boolean)) return { civilian: 100, engineer: 0, medic: 0, official: 0, soldier: 0 };
  const split = largestRemainder(heads, 100);
  return Object.fromEntries(TRADES.map((k, i) => [k, split[i]!])) as TradeTargets;
}

/** A recipe of each batch family, so that the gain comes from `tradeFactor`. */
const FAMILY = { engineer: 'extract:ore', medic: 'food_1', official: 'steel_l', soldier: 'cells_1' } as const;
export const tradeGain = (trade: Trade, share: number): number =>
  trade === 'civilian' ? 0 : tradeFactor(FAMILY[trade], { [trade]: share }, 100) - 1;

/** What the order will cost, read from the daily count itself: who enters a
 * class, the light steel paid for them, and the game days until the last class
 * is over. Steel and a school are assumed: without them the order waits. */
export function schoolPlan(roll: Trades, target: TradeTargets, adults: number) {
  const state = { ...roll, target };
  const after = (days: number) => advanceTrades(state, adults, Number.MAX_SAFE_INTEGER, true, days).kg;
  const kg = after(Number.MAX_SAFE_INTEGER);
  let classes = 0;
  while (kg && after(++classes) < kg);
  return { people: kg / SCHOOL.kg, kg, days: classes * SCHOOL.days };
}
