/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 */
/** @verifies docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 */
/** @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §4.2 | docs/DAT.md §14.98 */
/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2 */
/** @verifies docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @verifies This test file verifies: docs/BACKLOG.md §P4 “Hover auto-trade”; docs/GAME_BOOK.md §7; docs/DESIGN_GUIDE.md §3.5. */
/** Auto-trade du survol (GB §7, DG §3.5) — destinations, validation. */
import { describe, expect, it } from 'vitest';
import {
  AUTO_TRADE_MAX_COST_PER_T,
  autoTradeDestination,
  MAX_AUTO_TRADE_RULES,
  validateAutoTradeRules,
} from './autoTrade.js';

describe('autoTradeDestination — tank / provisions / soute', () => {
  it('fuel du type du réservoir → tank ; autre fuel → soute', () => {
    expect(autoTradeDestination('fuel_cold', 'cold')).toBe('tank');
    expect(autoTradeDestination('fuel_hot', 'cold')).toBe('cargo');
  });

  it('familles food → provisions food ; water → provisions water', () => {
    expect(autoTradeDestination('food_1', 'cold')).toBe('survival_food');
    expect(autoTradeDestination('food_3', 'gas')).toBe('survival_food');
    expect(autoTradeDestination('water', 'cold')).toBe('survival_water');
    expect(autoTradeDestination('oxygen','gas')).toBe('survival_oxygen');
    expect(autoTradeDestination('ore', 'cold')).toBe('cargo');
    // Cells bought in orbit pay tolls. They never join the reserve of a Forged unasked.
    expect(autoTradeDestination('fuel_cells', 'cold', { human: 0, forged: 1, vess: 0 })).toBe('cargo');
  });
});

describe('validateAutoTradeRules — bornes et unicité', () => {
  it('accepte 3 règles distinctes ; refuse la 4e, le doublon, les bornes', () => {
    expect(
      validateAutoTradeRules([
        { resource: 'food_1', belowT: 20, buyT: 200 },
        { resource: 'water', belowT: 10, buyT: 50 },
        { resource: 'fuel_cold', belowT: 5, buyT: 30 },
      ]),
    ).toBeNull();
    expect(
      validateAutoTradeRules(
        Array.from({ length: MAX_AUTO_TRADE_RULES + 1 }, (_, i) => ({
          resource: (['ore', 'gold', 'water', 'food_1'] as const)[i]!,
          belowT: 1,
          buyT: 1,
        })),
      )?.en,
    ).toMatch(/Set at most/);
    expect(
      validateAutoTradeRules([
        { resource: 'ore', belowT: 1, buyT: 1 },
        { resource: 'ore', belowT: 2, buyT: 2 },
      ])?.en,
    ).toMatch(/one auto-trade rule per resource/);
    expect(validateAutoTradeRules([{ resource: 'ore', belowT: -1, buyT: 1 }])?.en)
      .toMatch(/trigger level/);
    expect(validateAutoTradeRules([{ resource: 'ore', belowT: 1, buyT: 0 }])?.en)
      .toMatch(/purchase quantity/);
  });

  it('borne de prix par défaut : 3 T de contrepartie par tonne [TUNE-v1]', () => {
    expect(AUTO_TRADE_MAX_COST_PER_T).toBe(3);
  });
});

it('refuses a negative order ceiling even on a well formed purchase', () => {
  const purchase = { resource: 'ore' as const, buyT: 1, belowT: 1 };
  expect(validateAutoTradeRules([purchase])).toBeNull();
  expect(validateAutoTradeRules([{ ...purchase, fuelLimits: { maxFuelT: -1 } }])).toBeTruthy();
});
