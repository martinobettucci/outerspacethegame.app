/** @verifies docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
import { describe, expect, it } from 'vitest';
import { acceptsAutoTrade, autoTradeLimit, AUTO_TRADE_MAX_COST_PER_T } from './autoTrade.js';
import { podPrices } from './pods.js';

const leg = { give: 'ore', get: 'fuel_cold', gotT: 1 } as const;

describe('Unattended purchases', () => {
  it('uses the named conversion in the direction of payment and accepts equality', () => {
    const prices = { ...podPrices({}), ore: 8, fuel_cold: 2 };
    const limit = AUTO_TRADE_MAX_COST_PER_T * 4;
    expect(autoTradeLimit(prices, leg.give, leg.get)).toBe(limit);
    expect(autoTradeLimit(prices, leg.get, leg.give)).toBe(AUTO_TRADE_MAX_COST_PER_T / 4);
    expect(acceptsAutoTrade(prices, { ...leg, gaveT: limit })).toBe(true);
    expect(acceptsAutoTrade(prices, { ...leg, gaveT: limit + 0.000001 })).toBe(false);
    expect(acceptsAutoTrade(prices, { ...leg, gaveT: limit / 2, gotT: 0.49 })).toBe(false);
  });

  it('accepts a fractional fill priced at the exact limit without rounding down the next price', () => {
    const prices = podPrices({});
    const gotT = 0.1;
    const gross = AUTO_TRADE_MAX_COST_PER_T * gotT;
    expect(acceptsAutoTrade(prices, { ...leg, gotT, gaveT: gross })).toBe(true);
    expect(acceptsAutoTrade(prices, { ...leg, gotT, gaveT: gross + Number.EPSILON })).toBe(false);
  });

  it('starts at parity and refuses non-positive or non-finite quantities', () => {
    const prices = podPrices({});
    expect(autoTradeLimit(prices, leg.give, leg.get)).toBe(AUTO_TRADE_MAX_COST_PER_T);
    for (const invalid of [NaN, Infinity, -1, 0]) {
      expect(acceptsAutoTrade(prices, { ...leg, gaveT: invalid })).toBe(false);
      expect(acceptsAutoTrade(prices, { ...leg, gaveT: 1, gotT: invalid })).toBe(false);
      expect(acceptsAutoTrade({ ...prices, fuel_cold: invalid }, { ...leg, gaveT: 1 })).toBe(false);
    }
  });
});
