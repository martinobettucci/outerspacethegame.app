/** @spec docs/BACKLOG.md#O2-15 | docs/FLEET_INSTRUCTIONS.md §1–3 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/DAT.md §14.12 | docs/MANUAL_PLAN.md §10.8 */
/** @verifies docs/BACKLOG.md#O2-15 | docs/FLEET_INSTRUCTIONS.md §1–3 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/DAT.md §14.12 | docs/MANUAL_PLAN.md §10.8 */
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PREVIEW_LIMIT,
  ForecastInputError,
  MAX_DELIVERY_T,
  MAX_READING_T,
  MAX_RESOURCES_PER_SITE,
  MAX_RESOURCE_NAME_LENGTH,
  MAX_TRIPS,
  forecast,
} from './haulForecast.js';
import type {
  Delivery,
  ForecastInput,
  ForecastInputErrorCode,
  ImpedimentReason,
  Phase,
  ReceiverState,
  SiteState,
} from './haulForecast.js';

const IRON: Delivery = { resource: 'iron', amountT: 10, floorT: 0 };
const WATER: Delivery = { resource: 'water', amountT: 5, floorT: 0 };

function makeHome(overrides: Partial<SiteState> = {}): SiteState {
  return {
    stocks: { iron: 1000, water: 0 },
    freeT: 1000,
    acceptsCargo: true,
    ...overrides,
  };
}

function makeReceiver(overrides: Partial<ReceiverState> = {}): ReceiverState {
  return {
    stocks: { iron: 0, water: 1000 },
    freeT: 1000,
    acceptsCargo: true,
    owned: true,
    ...overrides,
  };
}

function makeInput(overrides: Partial<ForecastInput> = {}): ForecastInput {
  return {
    manifest: { out: IRON, back: WATER },
    trips: 3,
    home: makeHome(),
    receiver: makeReceiver(),
    shipFreeHoldT: 50,
    ...overrides,
  };
}

function oneWay(out: Partial<Delivery>, overrides: Partial<ForecastInput> = {}): ForecastInput {
  return makeInput({
    manifest: { out: { ...IRON, ...out }, back: null },
    ...overrides,
  });
}

function captureError(input: unknown): ForecastInputError {
  try {
    forecast(input as ForecastInput);
  } catch (error) {
    if (error instanceof ForecastInputError) {
      return error;
    }
    throw error;
  }
  throw new Error('Expected the input to be rejected');
}

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach((child: unknown) => deepFreeze(child));
    Object.freeze(value);
  }
  return value;
}

function units(value: number | null): number {
  if (value === null) {
    throw new Error('Expected a known quantity');
  }
  return Math.round(value * 1_000_000);
}

describe('complete forecasts', () => {
  it('reports final stocks, storage and transactions for both legs', () => {
    const result = forecast(makeInput());

    expect(result.status).toBe('complete');
    expect(result.requestedTrips).toBe(3);
    expect(result.completedTrips).toBe(3);
    expect(result.impediment).toBeNull();
    expect(result.out).toEqual({
      resource: 'iron',
      requestedPerTripT: 10,
      completedLoads: 3,
      completedUnloads: 3,
      deliveredT: 30,
      aboardT: 0,
      originStockT: 970,
      destinationStockT: 30,
      destinationFreeT: 985,
      lastTransaction: {
        trip: 3,
        leg: 'out',
        phase: 'out-unload',
        site: 'receiver',
        resource: 'iron',
        amountT: 10,
        siteStockAfterT: 30,
        siteFreeAfterT: 980,
        holdFreeAfterT: 50,
      },
    });
    expect(result.back).toEqual({
      resource: 'water',
      requestedPerTripT: 5,
      completedLoads: 3,
      completedUnloads: 3,
      deliveredT: 15,
      aboardT: 0,
      originStockT: 985,
      destinationStockT: 15,
      destinationFreeT: 1015,
      lastTransaction: {
        trip: 3,
        leg: 'back',
        phase: 'back-unload',
        site: 'home',
        resource: 'water',
        amountT: 5,
        siteStockAfterT: 15,
        siteFreeAfterT: 1015,
        holdFreeAfterT: 50,
      },
    });
    expect(result.lastTransaction).toEqual(result.back?.lastTransaction);
  });

  it('ignores return conditions when there is no backhaul', () => {
    const result = forecast(oneWay({}, { home: makeHome({ freeT: null, acceptsCargo: null }) }));

    expect(result.status).toBe('complete');
    expect(result.back).toBeNull();
    expect(result.lastTransaction?.phase).toBe('out-unload');
    expect(result.previews.every((preview) => preview.back === null)).toBe(true);
  });

  it('keeps unknown destination stock unknown without blocking', () => {
    const result = forecast(oneWay({}, { receiver: makeReceiver({ stocks: {} }) }));

    expect(result.status).toBe('complete');
    expect(result.out.destinationStockT).toBeNull();
    expect(result.out.destinationFreeT).toBe(970);
  });
});

describe('cycles from 1 to 100', () => {
  const cycles = Array.from({ length: MAX_TRIPS }, (_, index) => index + 1);

  it.each(cycles)('completes %i requested trips', (trips) => {
    const result = forecast(makeInput({ trips }));

    expect(result.status).toBe('complete');
    expect(result.completedTrips).toBe(trips);
    expect(result.out.originStockT).toBe(1000 - 10 * trips);
    expect(result.out.destinationStockT).toBe(10 * trips);
    expect(result.out.destinationFreeT).toBe(1000 - 5 * trips);
    expect(result.back?.originStockT).toBe(1000 - 5 * trips);
    expect(result.back?.destinationFreeT).toBe(1000 + 5 * trips);
    expect(result.lastTransaction?.trip).toBe(trips);
  });

  it.each(cycles)('stops at trip %i when its stock is missing', (trip) => {
    const completed = trip - 1;
    const result = forecast(
      oneWay(
        { floorT: 3 },
        {
          trips: MAX_TRIPS,
          home: makeHome({ stocks: { iron: completed * 10 + 3 } }),
        },
      ),
    );

    expect(result.completedTrips).toBe(completed);
    expect(result.impediment).toMatchObject({
      reason: 'stock-short',
      phase: 'out-load',
      trip,
      stockT: 3,
      availableT: 0,
      shortageT: 10,
    });
    expect(result.lastTransaction?.trip ?? 0).toBe(completed);
  });
});

describe('quantity limits', () => {
  it('preserves the home floor after every load', () => {
    const result = forecast(
      oneWay({ amountT: 4, floorT: 5 }, { home: makeHome({ stocks: { iron: 12 } }) }),
    );

    expect(result.completedTrips).toBe(1);
    expect(result.out.originStockT).toBe(8);
    expect(result.impediment).toEqual({
      reason: 'stock-short',
      trip: 2,
      leg: 'out',
      phase: 'out-load',
      site: 'home',
      resource: 'iron',
      requestedT: 4,
      floorT: 5,
      stockT: 8,
      availableT: 3,
      shortageT: 1,
      destinationFreeT: 996,
      holdFreeT: 50,
      aboardT: 0,
    });
  });

  it('includes the missing floor in the shortage', () => {
    const result = forecast(
      oneWay({ amountT: 4, floorT: 5 }, { home: makeHome({ stocks: { iron: 2 } }) }),
    );

    expect(result.impediment).toMatchObject({ availableT: 0, shortageT: 7 });
    expect(result.lastTransaction).toBeNull();
  });

  it('reports remaining storage and cargo aboard when the receiver is full', () => {
    const result = forecast(oneWay({}, { receiver: makeReceiver({ freeT: 25 }) }));

    expect(result.completedTrips).toBe(2);
    expect(result.impediment).toMatchObject({
      reason: 'storage-short',
      phase: 'out-unload',
      site: 'receiver',
      trip: 3,
      stockT: 20,
      availableT: 5,
      shortageT: 5,
      destinationFreeT: 5,
      holdFreeT: 40,
      aboardT: 10,
    });
    expect(result.out).toMatchObject({
      completedLoads: 3,
      completedUnloads: 2,
      deliveredT: 20,
      aboardT: 10,
    });
    expect(result.lastTransaction).toMatchObject({
      phase: 'out-load',
      trip: 3,
    });
  });

  it('keeps leg results separate when the return cargo exceeds the hold', () => {
    const result = forecast(
      makeInput({
        manifest: { out: { ...IRON, amountT: 3 }, back: WATER },
        shipFreeHoldT: 4,
      }),
    );

    expect(result.completedTrips).toBe(0);
    expect(result.impediment).toMatchObject({
      reason: 'hold-short',
      phase: 'back-load',
      site: 'receiver',
      availableT: 4,
      shortageT: 1,
      aboardT: 0,
    });
    expect(result.out.completedUnloads).toBe(1);
    expect(result.out.lastTransaction?.phase).toBe('out-unload');
    expect(result.back?.completedLoads).toBe(0);
    expect(result.back?.lastTransaction).toBeNull();
  });

  it('unloads before using the hold for the return cargo', () => {
    const result = forecast(
      makeInput({
        manifest: { out: IRON, back: { ...WATER, amountT: 10 } },
        receiver: makeReceiver({ freeT: 10 }),
        shipFreeHoldT: 10,
      }),
    );

    expect(result.status).toBe('complete');
    expect(result.out.destinationFreeT).toBe(10);
  });

  it('does not count space that only a later pickup would free', () => {
    const result = forecast(makeInput({ receiver: makeReceiver({ freeT: 9 }) }));

    expect(result.impediment).toMatchObject({
      reason: 'storage-short',
      phase: 'out-unload',
      shortageT: 1,
    });
  });

  it('counts home space freed by the outbound load', () => {
    const result = forecast(makeInput({ home: makeHome({ freeT: 0 }) }));

    expect(result.status).toBe('complete');
    expect(result.back?.destinationFreeT).toBe(15);
  });
});

describe('unknown, refused and zero conditions', () => {
  type Case = {
    name: string;
    input: ForecastInput;
    reason: ImpedimentReason;
    phase: Phase;
    shortageT: number | null;
  };

  const cases: Case[] = [
    {
      name: 'null home stock',
      input: makeInput({ home: makeHome({ stocks: { iron: null } }) }),
      reason: 'stock-unknown',
      phase: 'out-load',
      shortageT: null,
    },
    {
      name: 'absent home stock',
      input: makeInput({ home: makeHome({ stocks: {} }) }),
      reason: 'stock-unknown',
      phase: 'out-load',
      shortageT: null,
    },
    {
      name: 'zero home stock',
      input: makeInput({ home: makeHome({ stocks: { iron: 0 } }) }),
      reason: 'stock-short',
      phase: 'out-load',
      shortageT: 10,
    },
    {
      name: 'null hold',
      input: makeInput({ shipFreeHoldT: null }),
      reason: 'hold-unknown',
      phase: 'out-load',
      shortageT: null,
    },
    {
      name: 'zero hold',
      input: makeInput({ shipFreeHoldT: 0 }),
      reason: 'hold-short',
      phase: 'out-load',
      shortageT: 10,
    },
    {
      name: 'missing contact',
      input: makeInput({ receiver: null }),
      reason: 'contact-missing',
      phase: 'out-unload',
      shortageT: null,
    },
    {
      name: 'unknown ownership',
      input: makeInput({ receiver: makeReceiver({ owned: null }) }),
      reason: 'ownership-unknown',
      phase: 'out-unload',
      shortageT: null,
    },
    {
      name: 'foreign receiver',
      input: makeInput({ receiver: makeReceiver({ owned: false }) }),
      reason: 'not-owned',
      phase: 'out-unload',
      shortageT: null,
    },
    {
      name: 'unknown receiver acceptance',
      input: makeInput({ receiver: makeReceiver({ acceptsCargo: null }) }),
      reason: 'acceptance-unknown',
      phase: 'out-unload',
      shortageT: null,
    },
    {
      name: 'receiver refusal',
      input: makeInput({ receiver: makeReceiver({ acceptsCargo: false }) }),
      reason: 'acceptance-refused',
      phase: 'out-unload',
      shortageT: null,
    },
    {
      name: 'null receiver storage',
      input: makeInput({ receiver: makeReceiver({ freeT: null }) }),
      reason: 'storage-unknown',
      phase: 'out-unload',
      shortageT: null,
    },
    {
      name: 'zero receiver storage',
      input: makeInput({ receiver: makeReceiver({ freeT: 0 }) }),
      reason: 'storage-short',
      phase: 'out-unload',
      shortageT: 10,
    },
    {
      name: 'null return stock',
      input: makeInput({ receiver: makeReceiver({ stocks: { water: null } }) }),
      reason: 'stock-unknown',
      phase: 'back-load',
      shortageT: null,
    },
    {
      name: 'zero return stock',
      input: makeInput({ receiver: makeReceiver({ stocks: { water: 0 } }) }),
      reason: 'stock-short',
      phase: 'back-load',
      shortageT: 5,
    },
    {
      name: 'unknown home acceptance',
      input: makeInput({ home: makeHome({ acceptsCargo: null }) }),
      reason: 'acceptance-unknown',
      phase: 'back-unload',
      shortageT: null,
    },
    {
      name: 'home refusal',
      input: makeInput({ home: makeHome({ acceptsCargo: false }) }),
      reason: 'acceptance-refused',
      phase: 'back-unload',
      shortageT: null,
    },
    {
      name: 'null home storage',
      input: makeInput({ home: makeHome({ freeT: null }) }),
      reason: 'storage-unknown',
      phase: 'back-unload',
      shortageT: null,
    },
    {
      name: 'full home storage',
      input: makeInput({
        manifest: { out: { ...IRON, amountT: 1 }, back: WATER },
        home: makeHome({ freeT: 0 }),
      }),
      reason: 'storage-short',
      phase: 'back-unload',
      shortageT: 4,
    },
  ];

  it.each(cases)('reports $name', ({ input, reason, phase, shortageT }) => {
    const result = forecast(input);

    expect(result.status).toBe('blocked');
    expect(result.completedTrips).toBe(0);
    expect(result.impediment).toMatchObject({
      reason,
      phase,
      shortageT,
      trip: 1,
    });
  });

  it('keeps the successful load visible when contact is missing', () => {
    const result = forecast(makeInput({ receiver: null }));

    expect(result.lastTransaction?.phase).toBe('out-load');
    expect(result.out.aboardT).toBe(10);
    expect(result.impediment).toMatchObject({
      stockT: null,
      destinationFreeT: null,
      aboardT: 10,
    });
  });

  it('checks stock before the hold', () => {
    const result = forecast(
      makeInput({
        home: makeHome({ stocks: { iron: null } }),
        shipFreeHoldT: 0,
      }),
    );

    expect(result.impediment?.reason).toBe('stock-unknown');
  });
});

describe('precision and shared resources', () => {
  it('uses the last millionth of a tonne exactly', () => {
    const result = forecast(
      oneWay(
        { amountT: 0.000001 },
        {
          trips: 100,
          home: makeHome({ stocks: { iron: 0.0001 } }),
          receiver: makeReceiver({ stocks: { iron: 0 }, freeT: 0.0001 }),
          shipFreeHoldT: 0.000001,
        },
      ),
    );

    expect(result.completedTrips).toBe(100);
    expect(result.out).toMatchObject({
      originStockT: 0,
      destinationStockT: 0.0001,
      destinationFreeT: 0,
      deliveredT: 0.0001,
    });
  });

  it('reports a shortage of one millionth of a tonne', () => {
    const result = forecast(oneWay({}, { home: makeHome({ stocks: { iron: 9.999999 } }) }));

    expect(result.impediment).toMatchObject({
      availableT: 9.999999,
      shortageT: 0.000001,
    });
  });

  it('absorbs floating point noise in readings and requests', () => {
    const reading = forecast(
      oneWay({ amountT: 0.1 }, { home: makeHome({ stocks: { iron: 0.1 + 0.2 } }) }),
    );
    const request = forecast(oneWay({ amountT: 0.1 + 0.2 }, { trips: 1 }));

    expect(reading.status).toBe('complete');
    expect(reading.out.originStockT).toBe(0);
    expect(request.out.deliveredT).toBe(0.3);
  });

  it('rounds finer readings down', () => {
    const result = forecast(
      oneWay({ amountT: 0.000001 }, { trips: 2, home: makeHome({ stocks: { iron: 0.0000019 } }) }),
    );

    expect(result.completedTrips).toBe(1);
    expect(result.impediment).toMatchObject({
      stockT: 0,
      shortageT: 0.000001,
    });
  });

  it('normalizes negative zero', () => {
    const result = forecast(oneWay({}, { home: makeHome({ stocks: { iron: -0 } }) }));

    expect(result.impediment?.stockT).toBe(0);
  });

  it('remains exact at the largest accepted quantities', () => {
    const result = forecast(
      oneWay(
        { amountT: MAX_DELIVERY_T },
        {
          trips: MAX_TRIPS,
          home: makeHome({ stocks: { iron: MAX_READING_T } }),
          receiver: makeReceiver({
            stocks: { iron: 0 },
            freeT: MAX_READING_T,
          }),
          shipFreeHoldT: MAX_DELIVERY_T,
        },
      ),
    );

    expect(result.status).toBe('complete');
    expect(result.out).toMatchObject({
      originStockT: 0,
      destinationFreeT: 0,
      deliveredT: MAX_READING_T,
    });
  });

  it('cycles one resource in both directions without drift', () => {
    const shared: Delivery = { resource: 'iron', amountT: 5, floorT: 0 };
    const result = forecast(
      makeInput({
        manifest: { out: shared, back: shared },
        trips: 100,
        home: makeHome({ stocks: { iron: 5 }, freeT: 0 }),
        receiver: makeReceiver({ stocks: { iron: 0 }, freeT: 5 }),
        shipFreeHoldT: 5,
      }),
    );

    expect(result.completedTrips).toBe(100);
    expect(result.out).toMatchObject({
      originStockT: 5,
      destinationStockT: 0,
      destinationFreeT: 5,
      deliveredT: 500,
    });
    expect(result.back).toMatchObject({
      destinationFreeT: 0,
      deliveredT: 500,
    });
  });

  it('applies the receiver floor to a shared resource', () => {
    const result = forecast(
      makeInput({
        manifest: {
          out: { resource: 'iron', amountT: 5, floorT: 0 },
          back: { resource: 'iron', amountT: 5, floorT: 1 },
        },
      }),
    );

    expect(result.impediment).toMatchObject({
      reason: 'stock-short',
      phase: 'back-load',
      site: 'receiver',
      stockT: 5,
      availableT: 4,
      shortageT: 1,
    });
  });
});

describe('previews', () => {
  it('uses the default bound', () => {
    const result = forecast(makeInput({ trips: 15 }));

    expect(result.previews.map((preview) => preview.trip)).toEqual(
      Array.from({ length: DEFAULT_PREVIEW_LIMIT }, (_, index) => index + 1),
    );
    expect(result.previewsTruncated).toBe(true);
    expect(result.completedTrips).toBe(15);
  });

  it.each([
    [0, 0, true],
    [2, 2, true],
    [3, 3, false],
    [100, 3, false],
  ])('with limit %i returns %i previews', (previewLimit, expectedCount, truncated) => {
    const result = forecast(makeInput({ previewLimit }));

    expect(result.previews).toHaveLength(expectedCount);
    expect(result.previewsTruncated).toBe(truncated);
  });

  it('records each leg immediately after it runs', () => {
    const result = forecast(makeInput({ trips: 1 }));

    expect(result.previews).toEqual([
      {
        trip: 1,
        complete: true,
        out: {
          resource: 'iron',
          requestedT: 10,
          status: 'delivered',
          originStockT: 990,
          destinationStockT: 10,
          destinationFreeT: 990,
        },
        back: {
          resource: 'water',
          requestedT: 5,
          status: 'delivered',
          originStockT: 995,
          destinationStockT: 5,
          destinationFreeT: 1005,
        },
      },
    ]);
  });

  it('distinguishes blocked, aboard and unreached legs', () => {
    const noStock = forecast(makeInput({ home: makeHome({ stocks: { iron: 0 } }) }));
    const noContact = forecast(makeInput({ receiver: null }));
    const noReturn = forecast(makeInput({ home: makeHome({ acceptsCargo: false }) }));

    expect(noStock.previews[0]).toMatchObject({
      complete: false,
      out: { status: 'blocked' },
      back: { status: 'not-reached' },
    });
    expect(noContact.previews[0]).toMatchObject({
      out: { status: 'aboard' },
      back: { status: 'not-reached' },
    });
    expect(noReturn.previews[0]).toMatchObject({
      out: { status: 'delivered' },
      back: { status: 'aboard' },
    });
  });
});

describe('determinism and conservation', () => {
  it('accepts frozen input, leaves it unchanged and repeats its result', () => {
    const input = deepFreeze(makeInput({ trips: 20 }));
    const before = JSON.stringify(input);

    const first = forecast(input);
    const second = forecast(input);

    expect(second).toEqual(first);
    expect(JSON.stringify(input)).toBe(before);
  });

  it('conserves cargo and storage over generated scenarios', () => {
    let seed = 20_241;
    const next = (limit: number): number => {
      seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0;
      return Math.floor((seed / 2 ** 32) * limit);
    };
    const tonnes = (value: number): number => value / 1_000_000;

    for (let index = 0; index < 300; index += 1) {
      const same = next(2) === 0;
      const backResource = same ? 'iron' : 'water';
      const homeIron = next(200);
      const homeWater = next(200);
      const receiverIron = next(200);
      const receiverWater = next(200);
      const homeFree = next(100);
      const receiverFree = next(100);
      const outFloor = next(20);
      const backFloor = next(20);
      const input = makeInput({
        manifest: {
          out: {
            resource: 'iron',
            amountT: tonnes(1 + next(20)),
            floorT: tonnes(outFloor),
          },
          back: {
            resource: backResource,
            amountT: tonnes(1 + next(20)),
            floorT: tonnes(backFloor),
          },
        },
        trips: MAX_TRIPS,
        home: makeHome({
          stocks: { iron: tonnes(homeIron), water: tonnes(homeWater) },
          freeT: tonnes(homeFree),
        }),
        receiver: makeReceiver({
          stocks: { iron: tonnes(receiverIron), water: tonnes(receiverWater) },
          freeT: tonnes(receiverFree),
        }),
        shipFreeHoldT: tonnes(next(30)),
      });

      const result = forecast(input);
      const back = result.back;
      if (back === null) {
        throw new Error('Expected a return leg');
      }
      const finalHomeIron = units(result.out.originStockT);
      const finalReceiverIron = units(result.out.destinationStockT);
      const finalHomeBack = units(back.destinationStockT);
      const finalReceiverBack = units(back.originStockT);
      const finalHomeFree = units(back.destinationFreeT);
      const finalReceiverFree = units(result.out.destinationFreeT);
      const backAboard = units(back.aboardT);

      expect(finalHomeIron + finalReceiverIron + units(result.out.aboardT) + (same ? backAboard : 0)).toBe(
        homeIron + receiverIron,
      );
      if (!same) {
        expect(finalHomeBack + finalReceiverBack + backAboard).toBe(homeWater + receiverWater);
      }
      expect(finalHomeFree + finalHomeIron + (same ? 0 : finalHomeBack)).toBe(
        homeFree + homeIron + (same ? 0 : homeWater),
      );
      expect(finalReceiverFree + finalReceiverIron + (same ? 0 : finalReceiverBack)).toBe(
        receiverFree + receiverIron + (same ? 0 : receiverWater),
      );

      expect(finalHomeFree).toBeGreaterThanOrEqual(0);
      expect(finalReceiverFree).toBeGreaterThanOrEqual(0);
      expect(finalHomeIron).toBeGreaterThanOrEqual(Math.min(homeIron, outFloor));
      expect(finalReceiverBack).toBeGreaterThanOrEqual(
        Math.min(same ? receiverIron : receiverWater, backFloor),
      );

      const shorterTrips = 1 + next(MAX_TRIPS);
      expect(forecast({ ...input, trips: shorterTrips }).completedTrips).toBe(
        Math.min(shorterTrips, result.completedTrips),
      );
    }
  });
});

describe('input rejection', () => {
  type Rejection = {
    name: string;
    input: unknown;
    code: ForecastInputErrorCode;
    field: string;
  };

  const rejections: Rejection[] = [
    {
      name: 'null input',
      input: null,
      code: 'invalid-shape',
      field: 'input',
    },
    {
      name: 'array input',
      input: [],
      code: 'invalid-shape',
      field: 'input',
    },
    {
      name: 'undefined back leg',
      input: { ...makeInput(), manifest: { out: IRON } },
      code: 'invalid-shape',
      field: 'manifest.back',
    },
    {
      name: 'undefined receiver',
      input: { ...makeInput(), receiver: undefined },
      code: 'invalid-shape',
      field: 'receiver',
    },
    {
      name: 'undefined hold',
      input: { ...makeInput(), shipFreeHoldT: undefined },
      code: 'invalid-shape',
      field: 'shipFreeHoldT',
    },
    {
      name: 'text quantity',
      input: { ...makeInput(), shipFreeHoldT: '50' },
      code: 'invalid-shape',
      field: 'shipFreeHoldT',
    },
    {
      name: 'undefined stock entry',
      input: {
        ...makeInput(),
        home: { ...makeHome(), stocks: { iron: undefined } },
      },
      code: 'invalid-shape',
      field: 'home.stocks.iron',
    },
    {
      name: 'numeric acceptance flag',
      input: { ...makeInput(), home: { ...makeHome(), acceptsCargo: 1 } },
      code: 'invalid-shape',
      field: 'home.acceptsCargo',
    },
    {
      name: 'numeric resource name',
      input: {
        ...makeInput(),
        manifest: { out: { ...IRON, resource: 7 }, back: null },
      },
      code: 'invalid-shape',
      field: 'manifest.out.resource',
    },
    {
      name: 'zero amount',
      input: oneWay({ amountT: 0 }),
      code: 'out-of-range',
      field: 'manifest.out.amountT',
    },
    {
      name: 'negative amount',
      input: oneWay({ amountT: -1 }),
      code: 'negative',
      field: 'manifest.out.amountT',
    },
    {
      name: 'NaN amount',
      input: oneWay({ amountT: Number.NaN }),
      code: 'not-finite',
      field: 'manifest.out.amountT',
    },
    {
      name: 'amount finer than one unit',
      input: oneWay({ amountT: 0.0000015 }),
      code: 'excess-precision',
      field: 'manifest.out.amountT',
    },
    {
      name: 'amount above the limit',
      input: oneWay({ amountT: MAX_DELIVERY_T + 1 }),
      code: 'out-of-range',
      field: 'manifest.out.amountT',
    },
    {
      name: 'negative floor',
      input: oneWay({ floorT: -0.000001 }),
      code: 'negative',
      field: 'manifest.out.floorT',
    },
    {
      name: 'negative stock',
      input: makeInput({ home: makeHome({ stocks: { iron: -1 } }) }),
      code: 'negative',
      field: 'home.stocks.iron',
    },
    {
      name: 'infinite storage',
      input: makeInput({
        receiver: makeReceiver({ freeT: Number.POSITIVE_INFINITY }),
      }),
      code: 'not-finite',
      field: 'receiver.freeT',
    },
    {
      name: 'reading above the limit',
      input: makeInput({ home: makeHome({ freeT: MAX_READING_T + 1 }) }),
      code: 'out-of-range',
      field: 'home.freeT',
    },
    {
      name: 'negative hold',
      input: makeInput({ shipFreeHoldT: -1 }),
      code: 'negative',
      field: 'shipFreeHoldT',
    },
    {
      name: 'zero trips',
      input: makeInput({ trips: 0 }),
      code: 'out-of-range',
      field: 'trips',
    },
    {
      name: 'fractional trips',
      input: makeInput({ trips: 1.5 }),
      code: 'out-of-range',
      field: 'trips',
    },
    {
      name: 'too many trips',
      input: makeInput({ trips: MAX_TRIPS + 1 }),
      code: 'limit-exceeded',
      field: 'trips',
    },
    {
      name: 'too many previews',
      input: makeInput({ previewLimit: 101 }),
      code: 'limit-exceeded',
      field: 'previewLimit',
    },
    {
      name: 'too many resources',
      input: makeInput({
        home: makeHome({
          stocks: Object.fromEntries(
            Array.from({ length: MAX_RESOURCES_PER_SITE + 1 }, (_, index): [string, number] => [
              `r${index}`,
              1,
            ]),
          ),
        }),
      }),
      code: 'limit-exceeded',
      field: 'home.stocks',
    },
    {
      name: 'names that differ by case in one site',
      input: makeInput({ home: makeHome({ stocks: { iron: 1, Iron: 2 } }) }),
      code: 'ambiguous-resource',
      field: 'home.stocks',
    },
    {
      name: 'names that differ by case across sites',
      input: makeInput({ receiver: makeReceiver({ stocks: { WATER: 1 } }) }),
      code: 'ambiguous-resource',
      field: 'receiver.stocks',
    },
  ];

  it.each(rejections)('rejects $name', ({ input, code, field }) => {
    const error = captureError(input);

    expect(error.name).toBe('ForecastInputError');
    expect(error.code).toBe(code);
    expect(error.field).toBe(field);
  });

  const hostileNames = [
    '',
    ' iron',
    'iron ',
    'iron\n',
    'iron  ore',
    '__proto__',
    'constructor',
    'Prototype',
    'toString',
    '../iron',
    '<b>iron</b>',
    'iron\u200b',
    '\u0456ron',
    'i'.repeat(MAX_RESOURCE_NAME_LENGTH + 1),
  ];

  it.each(hostileNames.map((resource) => ({ resource })))(
    'rejects hostile name $resource',
    ({ resource }) => {
      expect(captureError(oneWay({ resource })).code).toBe('invalid-resource');
    },
  );

  it('rejects an own prototype key from parsed data', () => {
    const stocks = JSON.parse('{"iron":100,"__proto__":5}') as Record<string, number>;
    const error = captureError(makeInput({ home: makeHome({ stocks }) }));

    expect(error.code).toBe('invalid-resource');
    expect(error.field).toBe('home.stocks');
  });

  it('omits a rejected name from the error text', () => {
    const error = captureError(oneWay({ resource: '<script>' }));

    expect(error.message).not.toContain('script');
  });

  it('ignores inherited stock entries', () => {
    const stocks = Object.create({ iron: 100 }) as Record<string, number>;
    const result = forecast(makeInput({ home: makeHome({ stocks }) }));

    expect(result.impediment?.reason).toBe('stock-unknown');
  });

  it('accepts names at the length limit and names with separators', () => {
    const names = ['i'.repeat(MAX_RESOURCE_NAME_LENGTH), 'heavy water_2-b'];
    for (const resource of names) {
      const result = forecast(oneWay({ resource }, { home: makeHome({ stocks: { [resource]: 30 } }) }));
      expect(result.status).toBe('complete');
    }
  });
});
