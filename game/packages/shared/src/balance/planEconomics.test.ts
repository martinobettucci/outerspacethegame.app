/** @verifies docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
import { describe, expect, it } from 'vitest';

import {
  compareShipping,
  DEFAULT_DISCOUNT_SCENARIOS,
  PlanEconomicsError,
  runSensitivityExperiment,
  STOCK_QUARTILES,
  type AlternativeBreakdown,
  type ComparisonInput,
  type MaterialAmounts,
  type SensitivityRow,
} from './planEconomics';

/** 15 ore of research, 8 ore of placement; one round trip burns 2 fuel + 0.48 food. */
const EXAMPLE: ComparisonInput = {
  technology: { researchTons: { ore: 15 }, placementTons: { ore: 8 } },
  origin: { stockTons: 'unlimited', localDiscount: 1 },
  destination: { stockTons: {}, localDiscount: 1 },
  cargoSlotTons: 10,
  ship: {
    cargoSlots: 2,
    crew: 2,
    fuelTonsPerRoundTrip: { fuel: 2 },
    suppliesTonsPerCrewGameHour: { food: 0.01 },
    outboundGameHours: 12,
    returnGameHours: 12,
  },
  timeScale: 1,
};

const CUSTOM_CLOCK = {
  timeScale: 60,
  outboundGameHours: 48,
  returnGameHours: 48,
};

function withDestinationStock(stockTons: MaterialAmounts): ComparisonInput {
  return { ...EXAMPLE, destination: { stockTons, localDiscount: 1 } };
}

function withOriginStock(
  stockTons: MaterialAmounts,
  destinationStock: MaterialAmounts = {},
): ComparisonInput {
  return {
    ...withDestinationStock(destinationStock),
    origin: { stockTons, localDiscount: 1 },
  };
}

function withTechnology(researchTons: MaterialAmounts, placementTons: MaterialAmounts): ComparisonInput {
  return { ...EXAMPLE, technology: { researchTons, placementTons } };
}

function withShip(changes: Partial<ComparisonInput['ship']>): ComparisonInput {
  return { ...EXAMPLE, ship: { ...EXAMPLE.ship, ...changes } };
}

function withDiscounts(origin: number, destination: number): ComparisonInput {
  return {
    ...EXAMPLE,
    origin: { stockTons: 'unlimited', localDiscount: origin },
    destination: { stockTons: {}, localDiscount: destination },
  };
}

function microTons(tons: number): number {
  return Math.round(tons * 1_000_000);
}

/** Per-material sum in integer micro-tons, independent from the implementation. */
function sumMicroTons(...parts: readonly MaterialAmounts[]): Record<string, number> {
  const result: Record<string, number> = {};
  for (const part of parts) {
    for (const [material, tons] of Object.entries(part)) {
      result[material] = (result[material] ?? 0) + microTons(tons);
    }
  }
  return result;
}

function expectBalancedBooks(alternative: AlternativeBreakdown): void {
  const spent = sumMicroTons(alternative.spentByMaterialTons);

  // What was spent equals what the two worlds supplied...
  expect(sumMicroTons(alternative.originDemandTons, alternative.drawnFromDestinationTons)).toEqual(spent);
  // ...and also equals the sum of its uses.
  expect(
    sumMicroTons(alternative.researchTons, alternative.placementTons, alternative.voyageTons),
  ).toEqual(spent);
  expect(Object.values(spent).reduce((total, units) => total + units, 0)).toBe(
    microTons(alternative.spentTons),
  );

  expect(alternative.cargoSlots).toBe(alternative.materialSlots + alternative.planSlots);
  expect(alternative.feasible).toBe(Object.keys(alternative.missingAtOriginTons).length === 0);
}

describe('worked example: 15 ore of research and 8 of placement', () => {
  it('details both alternatives on an empty destination', () => {
    const { onSite, plan, savings, equivalentTonsPerRoundTrip, verdict } = compareShipping(EXAMPLE);

    expect(onSite).toEqual({
      kind: 'on-site-research',
      researchTons: { ore: 15 },
      placementTons: { ore: 8 },
      drawnFromDestinationTons: {},
      importedTons: { ore: 23 },
      materialSlots: 3,
      planSlots: 0,
      cargoSlots: 3,
      groundSlots: 3,
      voyages: 2,
      voyageTons: { food: 0.96, fuel: 4 },
      originDemandTons: { food: 0.96, fuel: 4, ore: 23 },
      missingAtOriginTons: {},
      feasible: true,
      spentByMaterialTons: { food: 0.96, fuel: 4, ore: 23 },
      spentTons: 27.96,
      equivalentTons: 27.96,
      deliveryGameHours: 36,
      deliveryRealHours: 36,
      roundTripGameHours: 48,
      roundTripRealHours: 48,
    });
    expect(plan).toEqual({
      kind: 'imported-plan',
      researchTons: { ore: 15 },
      placementTons: { ore: 8 },
      drawnFromDestinationTons: {},
      importedTons: { ore: 8 },
      materialSlots: 1,
      planSlots: 1,
      cargoSlots: 2,
      groundSlots: 2,
      voyages: 1,
      voyageTons: { food: 0.48, fuel: 2 },
      originDemandTons: { food: 0.48, fuel: 2, ore: 23 },
      missingAtOriginTons: {},
      feasible: true,
      spentByMaterialTons: { food: 0.48, fuel: 2, ore: 23 },
      spentTons: 25.48,
      equivalentTons: 25.48,
      deliveryGameHours: 12,
      deliveryRealHours: 12,
      roundTripGameHours: 24,
      roundTripRealHours: 24,
    });
    expect(savings).toEqual({
      cargoSlots: 1,
      groundSlots: 1,
      voyages: 1,
      spentTons: 2.48,
      equivalentTons: 2.48,
    });
    expect(equivalentTonsPerRoundTrip).toBe(2.48);
    expect(verdict).toEqual({
      preferred: 'imported-plan',
      reason: 'equivalent-material',
    });
  });

  it('merges freight with a partial destination stock', () => {
    const { onSite, plan, savings } = compareShipping(withDestinationStock({ ore: 5 }));

    expect(onSite.importedTons).toEqual({ ore: 18 });
    expect(onSite.drawnFromDestinationTons).toEqual({ ore: 5 });
    expect(plan.importedTons).toEqual({ ore: 3 });
    expect([onSite.cargoSlots, plan.cargoSlots]).toEqual([2, 2]);
    // 5 + 18 fills three ground slots; 5 + 3 fits in one, next to the plan.
    expect([onSite.groundSlots, plan.groundSlots]).toEqual([3, 2]);
    expect(savings.equivalentTons).toBe(0);
  });

  it('makes the plan a loss when the destination already has everything', () => {
    const { onSite, plan, savings, verdict } = compareShipping(withDestinationStock({ ore: 23 }));

    expect(onSite.voyages).toBe(0);
    expect(onSite.deliveryGameHours).toBe(0);
    expect(plan.importedTons).toEqual({});
    expect(plan.voyages).toBe(1);
    expect(savings).toEqual({
      cargoSlots: -1,
      groundSlots: -1,
      voyages: -1,
      spentTons: -2.48,
      equivalentTons: -2.48,
    });
    expect(verdict.preferred).toBe('on-site-research');
  });
});

describe('cargo slots', () => {
  it('merges research and placement of one material before rounding up', () => {
    const { onSite } = compareShipping(withTechnology({ ore: 12 }, { ore: 8 }));

    // Rounded separately, 12 and 8 tons would have taken three slots.
    expect(onSite.cargoSlots).toBe(2);
  });

  it('never puts two materials in the same slot', () => {
    const { onSite } = compareShipping(withTechnology({ ore: 0.5, silicon: 0.5 }, { ore: 0.5 }));

    expect(onSite.cargoSlots).toBe(2);
  });

  it('keeps multi-material needs and unrelated stocks apart', () => {
    const { onSite, plan } = compareShipping({
      ...withTechnology({ ore: 12.5, silicon: 3.2 }, { ore: 4, alloy: 6.1 }),
      destination: {
        stockTons: { ore: 9, silicon: 5, water: 3 },
        localDiscount: 1,
      },
    });

    expect(onSite.importedTons).toEqual({ alloy: 6.1, ore: 7.5 });
    expect(onSite.drawnFromDestinationTons).toEqual({ ore: 9, silicon: 3.2 });
    expect(plan.importedTons).toEqual({ alloy: 6.1 });
    expect(plan.drawnFromDestinationTons).toEqual({ ore: 4 });
    expect([onSite.cargoSlots, plan.cargoSlots]).toEqual([2, 2]);
    expect([onSite.groundSlots, plan.groundSlots]).toEqual([5, 5]);
    expectBalancedBooks(onSite);
    expectBalancedBooks(plan);
  });

  it.each([
    { tons: 9.999999, slots: 1 },
    { tons: 10, slots: 1 },
    { tons: 10.0000001, slots: 1 },
    { tons: 10.000001, slots: 2 },
    { tons: 20.000000000000004, slots: 2 },
  ])('counts $slots slot(s) for $tons tons', ({ tons, slots }) => {
    const { plan } = compareShipping(withTechnology({ ore: 1 }, { ore: tons }));

    expect(plan.materialSlots).toBe(slots);
  });

  it('absorbs binary noise in sums and in the slot size', () => {
    const { plan } = compareShipping({
      ...withTechnology({ ore: 1 }, { ore: 0.1 + 0.2 }),
      cargoSlotTons: 0.1,
    });

    expect(plan.importedTons).toEqual({ ore: 0.3 });
    expect(plan.materialSlots).toBe(3);
  });

  it('fills a slot exactly after a discount', () => {
    const { onSite } = compareShipping({
      ...withTechnology({ ore: 10 }, { ore: 1 }),
      destination: { stockTons: {}, localDiscount: 0.9 },
    });

    expect(onSite.importedTons).toEqual({ ore: 10 });
    expect(onSite.cargoSlots).toBe(1);
  });
});

describe('costs', () => {
  it('discounts research where it is paid and never discounts placement', () => {
    const atDestination = compareShipping(withDiscounts(1, 0.9));
    const atOrigin = compareShipping(withDiscounts(0.9, 1));

    expect(atDestination.onSite.researchTons).toEqual({ ore: 13.5 });
    expect(atDestination.plan.researchTons).toEqual({ ore: 15 });
    expect(atOrigin.onSite.researchTons).toEqual({ ore: 15 });
    expect(atOrigin.plan.researchTons).toEqual({ ore: 13.5 });
    for (const { onSite, plan } of [atDestination, atOrigin]) {
      expect(onSite.placementTons).toEqual({ ore: 8 });
      expect(plan.placementTons).toEqual({ ore: 8 });
    }
  });

  it('weighs materials without changing the real tons spent', () => {
    const { onSite, plan, savings, equivalentTonsPerRoundTrip } = compareShipping({
      ...EXAMPLE,
      equivalenceWeights: { fuel: 3, food: 2 },
    });

    expect([onSite.spentTons, plan.spentTons]).toEqual([27.96, 25.48]);
    expect([onSite.equivalentTons, plan.equivalentTons]).toEqual([36.92, 29.96]);
    expect(savings.equivalentTons).toBe(6.96);
    expect(equivalentTonsPerRoundTrip).toBe(6.96);
  });

  it('keeps hourly rates smaller than the ton resolution', () => {
    const { plan } = compareShipping(withShip({ suppliesTonsPerCrewGameHour: { food: 0.0000005 } }));

    expect(plan.voyageTons).toEqual({ food: 0.000024, fuel: 2 });
  });

  it('merges voyage supplies with a building material of the same name', () => {
    const { plan } = compareShipping(withShip({ fuelTonsPerRoundTrip: { ore: 2 } }));

    expect(plan.originDemandTons).toEqual({ food: 0.48, ore: 25 });
    // Fuel travels in tanks, so it adds nothing to the freight.
    expect(plan.importedTons).toEqual({ ore: 8 });
  });
});

describe('missing resources', () => {
  it('reports the same ore shortage when neither alternative is possible', () => {
    const { onSite, plan, verdict } = compareShipping(withOriginStock({ ore: 20, fuel: 10, food: 1 }));

    expect(onSite.missingAtOriginTons).toEqual({ ore: 3 });
    expect(plan.missingAtOriginTons).toEqual({ ore: 3 });
    expect(verdict).toEqual({ preferred: 'none', reason: 'both-infeasible' });
  });

  it('prefers the plan when fuel only allows one voyage', () => {
    const { onSite, plan, verdict } = compareShipping(withOriginStock({ ore: 23, fuel: 2, food: 1 }));

    expect(onSite.missingAtOriginTons).toEqual({ fuel: 2 });
    expect(plan.feasible).toBe(true);
    expect(verdict).toEqual({
      preferred: 'imported-plan',
      reason: 'feasibility',
    });
  });

  it('treats a material absent from the origin as a zero stock', () => {
    const { onSite, plan } = compareShipping(withOriginStock({ ore: 100, fuel: 100 }));

    expect(onSite.missingAtOriginTons).toEqual({ food: 0.96 });
    expect(plan.missingAtOriginTons).toEqual({ food: 0.48 });
  });

  it('allows self-sufficient research with an empty origin', () => {
    const { onSite, plan, verdict } = compareShipping(withOriginStock({}, { ore: 23 }));

    expect(onSite.feasible).toBe(true);
    expect(plan.missingAtOriginTons).toEqual({ food: 0.48, fuel: 2, ore: 15 });
    expect(verdict).toEqual({
      preferred: 'on-site-research',
      reason: 'feasibility',
    });
  });
});

describe('input domain', () => {
  it('treats a zero stock like an absent one', () => {
    expect(compareShipping(withDestinationStock({ ore: 0, water: 0 }))).toEqual(compareShipping(EXAMPLE));
  });

  it.each<{ name: string; path: string; input: ComparisonInput }>([
    {
      name: 'zero research',
      path: 'technology.researchTons.ore',
      input: withTechnology({ ore: 0 }, { ore: 8 }),
    },
    {
      name: 'free research',
      path: 'technology.researchTons',
      input: withTechnology({}, { ore: 8 }),
    },
    {
      name: 'zero placement',
      path: 'technology.placementTons.ore',
      input: withTechnology({ ore: 15 }, { ore: 0 }),
    },
    {
      name: 'free placement',
      path: 'technology.placementTons',
      input: withTechnology({ ore: 15 }, {}),
    },
    {
      name: 'negative placement',
      path: 'technology.placementTons.ore',
      input: withTechnology({ ore: 15 }, { ore: -8 }),
    },
    {
      name: 'a cost below the resolution',
      path: 'technology.placementTons.ore',
      input: withTechnology({ ore: 15 }, { ore: 0.0000001 }),
    },
    {
      name: 'a blank material',
      path: 'technology.researchTons',
      input: withTechnology({ ' ': 15 }, { ore: 8 }),
    },
    {
      name: 'a negative stock',
      path: 'destination.stockTons.ore',
      input: withDestinationStock({ ore: -1 }),
    },
    {
      name: 'a non-finite stock',
      path: 'origin.stockTons.ore',
      input: withOriginStock({ ore: Number.POSITIVE_INFINITY }),
    },
    {
      name: 'a coefficient below 0.9',
      path: 'destination.localDiscount',
      input: withDiscounts(1, 0.89),
    },
    {
      name: 'a coefficient above 1',
      path: 'origin.localDiscount',
      input: withDiscounts(1.01, 1),
    },
    {
      name: 'a NaN coefficient',
      path: 'origin.localDiscount',
      input: withDiscounts(Number.NaN, 1),
    },
    {
      name: 'a zero slot size',
      path: 'cargoSlotTons',
      input: { ...EXAMPLE, cargoSlotTons: 0 },
    },
    {
      name: 'a zero time scale',
      path: 'timeScale',
      input: { ...EXAMPLE, timeScale: 0 },
    },
    {
      name: 'a zero equivalence weight',
      path: 'equivalenceWeights.ore',
      input: { ...EXAMPLE, equivalenceWeights: { ore: 0 } },
    },
    {
      name: 'a ship without cargo slots',
      path: 'ship.cargoSlots',
      input: withShip({ cargoSlots: 0 }),
    },
    {
      name: 'a fractional crew',
      path: 'ship.crew',
      input: withShip({ crew: 1.5 }),
    },
    {
      name: 'an instant outbound leg',
      path: 'ship.outboundGameHours',
      input: withShip({ outboundGameHours: 0 }),
    },
    {
      name: 'free fuel',
      path: 'ship.fuelTonsPerRoundTrip',
      input: withShip({ fuelTonsPerRoundTrip: {} }),
    },
    {
      name: 'free life support',
      path: 'ship.suppliesTonsPerCrewGameHour',
      input: withShip({ suppliesTonsPerCrewGameHour: {} }),
    },
  ])('rejects $name', ({ path, input }) => {
    let caught: unknown;
    try {
      compareShipping(input);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(PlanEconomicsError);
    expect(caught).toMatchObject({ path });
  });

  it('accepts both coefficient bounds', () => {
    expect(() => compareShipping(withDiscounts(0.9, 1))).not.toThrow();
    expect(() => compareShipping(withDiscounts(1, 0.9))).not.toThrow();
  });

  it('leaves its input untouched', () => {
    const before = JSON.stringify(EXAMPLE);
    compareShipping(EXAMPLE);
    runSensitivityExperiment(EXAMPLE, { customClock: CUSTOM_CLOCK });

    expect(JSON.stringify(EXAMPLE)).toBe(before);
  });
});

describe('sensitivity experiment', () => {
  const rows = runSensitivityExperiment(EXAMPLE, { customClock: CUSTOM_CLOCK });

  function select(
    discountId: string,
    clockId: SensitivityRow['clockId'],
    source: readonly SensitivityRow[] = rows,
  ): readonly SensitivityRow[] {
    return source.filter((row) => row.discountId === discountId && row.clockId === clockId);
  }

  it('covers each combination once and is reproducible', () => {
    const keys = rows.map((row) => `${row.stockQuartile}|${row.discountId}|${row.clockId}`);

    expect(rows).toHaveLength(STOCK_QUARTILES.length * DEFAULT_DISCOUNT_SCENARIOS.length * 3);
    expect(new Set(keys).size).toBe(rows.length);
    expect(runSensitivityExperiment(EXAMPLE, { customClock: CUSTOM_CLOCK })).toEqual(rows);
    for (const row of rows) {
      expect(compareShipping(row.input)).toEqual(row.comparison);
    }
  });

  it('uses quarters of the nominal need as destination stock', () => {
    expect(select('both-0.9', '1x').map((row) => row.input.destination.stockTons)).toEqual([
      { ore: 5.75 },
      { ore: 11.5 },
      { ore: 17.25 },
      { ore: 23 },
    ]);
  });

  it.each([
    {
      id: 'none',
      slots: [0, 1, 0, -1],
      tons: [0, 0, 0, -2.48],
    },
    {
      id: 'destination-0.9',
      slots: [0, 0, 0, -1],
      tons: [-1.5, -1.5, -1.5, -3.98],
    },
    {
      id: 'origin-0.9',
      slots: [0, 1, 0, -1],
      tons: [1.5, 1.5, 1.5, -0.98],
    },
    {
      id: 'both-0.95',
      slots: [0, 1, 0, -1],
      tons: [0, 0, 0, -2.48],
    },
    {
      id: 'both-0.9',
      slots: [0, 0, 0, -1],
      tons: [0, 0, 0, -2.48],
    },
  ])('matches the hand-computed quartiles for $id', ({ id, slots, tons }) => {
    const savings = select(id, '1x').map((row) => row.comparison.savings);

    expect(savings.map((saving) => saving.cargoSlots)).toEqual(slots);
    expect(savings.map((saving) => saving.equivalentTons)).toEqual(tons);
  });

  it('balances the books of every row', () => {
    for (const { comparison } of rows) {
      const { onSite, plan, savings } = comparison;
      expectBalancedBooks(onSite);
      expectBalancedBooks(plan);
      expect(plan.planSlots).toBe(1);
      expect(plan.voyages).toBeGreaterThanOrEqual(1);
      expect(savings.cargoSlots).toBe(onSite.cargoSlots - plan.cargoSlots);
      expect(microTons(savings.spentTons)).toBe(microTons(onSite.spentTons) - microTons(plan.spentTons));
    }
  });

  it('saves only voyage supplies when both coefficients are equal', () => {
    const equalRows = rows.filter(
      ({ input }) => input.origin.localDiscount === input.destination.localDiscount,
    );

    expect(equalRows).toHaveLength(36);
    for (const { comparison } of equalRows) {
      expect(microTons(comparison.savings.equivalentTons)).toBe(
        comparison.savings.voyages * microTons(comparison.equivalentTonsPerRoundTrip),
      );
    }
  });

  it('never ships more when the destination stock grows', () => {
    for (const { id } of DEFAULT_DISCOUNT_SCENARIOS) {
      const slots = select(id, '1x').map((row) => row.comparison);
      for (const kind of ['onSite', 'plan'] as const) {
        const counts = slots.map((comparison) => comparison[kind].cargoSlots);
        expect(counts).toEqual([...counts].sort((a, b) => b - a));
      }
    }
  });

  it('changes only the real wait between 1x and 3600x', () => {
    for (const { id } of DEFAULT_DISCOUNT_SCENARIOS) {
      const accelerated = select(id, '3600x');
      select(id, '1x').forEach((row, index) => {
        const slow = row.comparison;
        const fast = accelerated[index]?.comparison;

        expect(fast?.savings).toEqual(slow.savings);
        expect(fast?.verdict).toEqual(slow.verdict);
        expect(fast?.plan.spentByMaterialTons).toEqual(slow.plan.spentByMaterialTons);
        expect(fast?.plan.roundTripGameHours).toBe(slow.plan.roundTripGameHours);
        expect(fast?.plan.roundTripRealHours).toBeCloseTo(slow.plan.roundTripRealHours / 3600, 12);
      });
    }
  });

  it('charges life support for custom game hours', () => {
    const last = select('none', 'custom').at(-1)?.comparison;

    // 2 fuel + 2 crew x 96 h x 0.01 food.
    expect(last?.equivalentTonsPerRoundTrip).toBe(3.92);
    expect(last?.savings.equivalentTons).toBe(-3.92);
    expect(last?.plan.roundTripGameHours).toBe(96);
    expect(last?.plan.roundTripRealHours).toBe(1.6);
  });

  it('shows where a limited origin makes each alternative infeasible', () => {
    const limited = runSensitivityExperiment(withOriginStock({ ore: 12, fuel: 10, food: 10 }), {
      customClock: CUSTOM_CLOCK,
    });
    const comparisons = select('none', '1x', limited).map((row) => row.comparison);

    // On site imports 17.25, 11.5, 5.75 then 0 ore; the plan always prints 15.
    expect(comparisons.map(({ onSite }) => onSite.missingAtOriginTons)).toEqual([
      { ore: 5.25 },
      {},
      {},
      {},
    ]);
    expect(comparisons.map(({ plan }) => plan.missingAtOriginTons)).toEqual([
      { ore: 5.25 },
      { ore: 3 },
      { ore: 3 },
      { ore: 3 },
    ]);
    expect(comparisons.map(({ verdict }) => verdict.preferred)).toEqual([
      'none',
      'on-site-research',
      'on-site-research',
      'on-site-research',
    ]);
  });

  it('keeps unrelated stock and accepts custom discount scenarios', () => {
    const custom = runSensitivityExperiment(withDestinationStock({ water: 3 }), {
      customClock: CUSTOM_CLOCK,
      discounts: [{ id: 'mixed', originDiscount: 0.92, destinationDiscount: 0.97 }],
    });

    expect(custom).toHaveLength(12);
    expect(custom[0]?.input.destination.stockTons).toEqual({
      ore: 5.75,
      water: 3,
    });
    expect(custom[0]?.comparison.plan.researchTons).toEqual({ ore: 13.8 });
  });

  it('rejects an empty list of discount scenarios', () => {
    expect(() =>
      runSensitivityExperiment(EXAMPLE, {
        customClock: CUSTOM_CLOCK,
        discounts: [],
      }),
    ).toThrow(PlanEconomicsError);
  });
});
