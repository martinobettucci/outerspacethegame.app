/** @verifies docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–3 | docs/BALANCE_LOG.md | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.12 */
import { describe, expect, it } from 'vitest';
import {
  ceilRational,
  compareRationals,
  formatRational,
  measureCorridorRates,
  measureHubIncome,
  measureSingleBidderReserveAuctions,
  measureTradeVolumes,
  rational,
  TRADE_CHANNELS,
  type AuctionRecord,
  type CohortDescriptor,
  type CorridorEventRecord,
  type CorridorExposureRecord,
  type CorridorRateQuery,
  type CorridorRole,
  type EventId,
  type HubExposureRecord,
  type HubIncomeQuery,
  type HubIncomeRecord,
  type MeasureIssue,
  type MeasureResult,
  type TradeAsset,
  type TradeRecord,
  type UnknownReason,
} from '../../../src/observatory/tradeMeasures.js';

const WINDOW = { startTick: 0, endTick: 100 };

function valueOf<T>(result: MeasureResult<T>): T {
  if (!result.ok) {
    throw new Error(`Unexpected issues ${JSON.stringify(result.issues)}`);
  }
  return result.value;
}

function issuesOf<T>(result: MeasureResult<T>): readonly MeasureIssue[] {
  if (result.ok) throw new Error('Expected a failed result');
  return result.issues;
}

function firstOf<T>(items: readonly T[]): T {
  const first = items[0];
  if (first === undefined) throw new Error('Expected at least one item');
  return first;
}

function known<T>(value: T): { status: 'known'; value: T } {
  return { status: 'known', value };
}

function unknown(...reasons: UnknownReason[]): { status: 'unknown'; reasons: UnknownReason[] } {
  return { status: 'unknown', reasons };
}

function textOf(value: unknown): string {
  return JSON.stringify(value, (_key, item: unknown) =>
    typeof item === 'bigint' ? item.toString() : item,
  );
}

function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}

function integerBetween(random: () => number, minimum: number, maximum: number): number {
  return minimum + Math.floor(random() * (maximum - minimum + 1));
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  return items
    .map((item) => ({ item, rank: random() }))
    .sort((left, right) => left.rank - right.rank)
    .map(({ item }) => item);
}

function auction(eventId: EventId, overrides: Partial<AuctionRecord> = {}): AuctionRecord {
  return {
    eventId,
    state: 'settled',
    closedAtTick: 5,
    currency: 'credit',
    reserveMinor: 100n,
    closingMinor: 100n,
    bidderIds: ['bidder-1'],
    ...overrides,
  };
}

const CREDIT: TradeAsset = { kind: 'currency', code: 'credit' };
const ORE: TradeAsset = { kind: 'resource', code: 'ore' };
const FUSION: TradeAsset = { kind: 'fuel', fuelKind: 'fusion' };
const CHEMICAL: TradeAsset = { kind: 'fuel', fuelKind: 'chemical' };

function trade(eventId: EventId, overrides: Partial<TradeRecord> = {}): TradeRecord {
  return {
    eventId,
    occurredAtTick: 5,
    channel: 'posted',
    given: { asset: CREDIT, quantity: 10n },
    received: { asset: ORE, quantity: 4n },
    ...overrides,
  };
}

function income(eventId: EventId, overrides: Partial<HubIncomeRecord> = {}): HubIncomeRecord {
  return {
    eventId,
    hubId: 'hub-1',
    occurredAtTick: 5,
    currency: 'credit',
    basis: 'commission',
    amountMinor: 30n,
    ...overrides,
  };
}

function hubExposure(eventId: EventId, overrides: Partial<HubExposureRecord> = {}): HubExposureRecord {
  return { eventId, hubId: 'hub-1', startTick: 0, endTick: 100, ...overrides };
}

function hubQuery(overrides: Partial<HubIncomeQuery> = {}): HubIncomeQuery {
  return {
    window: WINDOW,
    ticksPerDay: 10,
    income: [],
    exposures: [],
    fortificationCosts: [],
    ...overrides,
  };
}

const COHORT: CohortDescriptor = {
  rulesetId: 'rules-1',
  progressTier: 'tier-2',
  capitalBand: 'band-3',
};

function corridorEvent(
  eventId: EventId,
  role: CorridorRole,
  subjectId: string,
  netMinor: bigint | null,
  overrides: Partial<CorridorEventRecord> = {},
): CorridorEventRecord {
  return {
    eventId,
    corridorId: 'corridor-1',
    cohort: COHORT,
    role,
    subjectId,
    occurredAtTick: 5,
    currency: 'credit',
    netMinor,
    ...overrides,
  };
}

function corridorExposure(
  eventId: EventId,
  role: CorridorRole,
  subjectId: string,
  overrides: Partial<CorridorExposureRecord> = {},
): CorridorExposureRecord {
  return {
    eventId,
    corridorId: 'corridor-1',
    cohort: COHORT,
    role,
    subjectId,
    startTick: 0,
    endTick: 100,
    ...overrides,
  };
}

const CORRIDOR_EVENTS: readonly CorridorEventRecord[] = [
  corridorEvent(1, 'claimant', 'subject-a', 100n),
  corridorEvent(2, 'claimant', 'subject-b', 100n),
  corridorEvent(3, 'transport', 'subject-c', 50n),
  corridorEvent(4, 'transport', 'subject-d', 30n),
];

const CORRIDOR_EXPOSURES: readonly CorridorExposureRecord[] = [
  corridorExposure(1, 'claimant', 'subject-a'),
  corridorExposure(2, 'claimant', 'subject-b'),
  corridorExposure(3, 'transport', 'subject-c'),
  corridorExposure(4, 'transport', 'subject-d'),
];

function corridorQuery(overrides: Partial<CorridorRateQuery> = {}): CorridorRateQuery {
  return {
    window: WINDOW,
    ticksPerDay: 10,
    policy: { minimumSubjectsPerRole: 2, minimumObservedTicksPerRole: 100 },
    events: CORRIDOR_EVENTS,
    exposures: CORRIDOR_EXPOSURES,
    ...overrides,
  };
}

describe('rational arithmetic', () => {
  it('reduces fractions and keeps the denominator positive', () => {
    expect(rational(6n, -8n)).toEqual({ numerator: -3n, denominator: 4n });
    expect(rational(0n, -8n)).toEqual({ numerator: 0n, denominator: 1n });
    expect(() => rational(1n, 0n)).toThrow(RangeError);
  });

  it('rounds up toward positive infinity', () => {
    expect(ceilRational(rational(21n, 2n))).toBe(11n);
    expect(ceilRational(rational(-21n, 2n))).toBe(-10n);
    expect(ceilRational(rational(20n, 2n))).toBe(10n);
  });

  it('formats fixed point text with ties away from zero', () => {
    expect(formatRational(rational(1n, 3n), 4)).toBe('0.3333');
    expect(formatRational(rational(-1n, 200n), 2)).toBe('-0.01');
    expect(formatRational(rational(-1n, 1000n), 2)).toBe('0.00');
    expect(formatRational(rational(5n, 2n), 0)).toBe('3');
    expect(() => formatRational(rational(1n, 2n), -1)).toThrow(RangeError);
    expect(() => formatRational(rational(1n, 2n), 1.5)).toThrow(RangeError);
  });

  it('matches cross multiplication on random fractions', () => {
    const random = createRandom(17);
    for (let round = 0; round < 500; round += 1) {
      const a = integerBetween(random, -1000, 1000);
      const b = integerBetween(random, 1, 1000);
      const c = integerBetween(random, -1000, 1000);
      const d = integerBetween(random, 1, 1000);
      const left = rational(BigInt(a), BigInt(b));
      const right = rational(BigInt(c), BigInt(d));
      const difference = a * d - c * b;
      expect(compareRationals(left, right)).toBe(difference < 0 ? -1 : difference > 0 ? 1 : 0);
      expect(left.numerator * BigInt(b)).toBe(left.denominator * BigInt(a));
      const ceiling = ceilRational(left);
      expect(ceiling * BigInt(b) >= BigInt(a)).toBe(true);
      expect((ceiling - 1n) * BigInt(b) < BigInt(a)).toBe(true);
    }
  });
});

describe('measureSingleBidderReserveAuctions', () => {
  it('counts distinct bidders and requires an exact reserve close', () => {
    const report = valueOf(
      measureSingleBidderReserveAuctions({
        window: WINDOW,
        auctions: [
          auction(1, { bidderIds: ['bidder-1', 'bidder-1'] }),
          auction(2, { bidderIds: ['bidder-1', 'bidder-2'] }),
          auction(3, { closingMinor: 101n }),
          auction(4, { reserveMinor: 'none' }),
          auction(5, { state: 'unsold', closingMinor: null, bidderIds: [] }),
          auction(6, { state: 'cancelled' }),
        ],
      }),
    );
    expect(report.audit).toEqual({
      inputCount: 6,
      uniqueCount: 6,
      duplicateCount: 0,
      inWindowCount: 6,
      outsideWindowCount: 0,
    });
    expect(report.groups).toEqual([
      {
        currency: 'credit',
        settledCount: 4,
        classifiedCount: 4,
        unknownCount: 0,
        matchedCount: 1,
        matchedClosingMinor: known(100n),
        matchedShare: known({ numerator: 1n, denominator: 4n }),
        matchedEventIds: [1],
      },
    ]);
  });

  it('classifies partial data only when one condition is already false', () => {
    const report = valueOf(
      measureSingleBidderReserveAuctions({
        window: WINDOW,
        auctions: [
          auction(1, { bidderIds: null, closingMinor: 120n }),
          auction(2, { bidderIds: null }),
          auction(3, { closingMinor: null, bidderIds: ['bidder-1', 'bidder-2'] }),
          auction(4, { closingMinor: null }),
          auction(5, { reserveMinor: null }),
        ],
      }),
    );
    expect(firstOf(report.groups)).toMatchObject({
      settledCount: 5,
      classifiedCount: 2,
      unknownCount: 3,
      matchedCount: 0,
      matchedShare: known({ numerator: 0n, denominator: 1n }),
    });
  });

  it('keeps the share unknown when no auction can be classified', () => {
    const report = valueOf(
      measureSingleBidderReserveAuctions({
        window: WINDOW,
        auctions: [auction(1, { bidderIds: null })],
      }),
    );
    expect(firstOf(report.groups)).toMatchObject({
      matchedClosingMinor: unknown('no_classified_auctions'),
      matchedShare: unknown('no_classified_auctions'),
    });
  });

  it('includes the start tick and excludes the end tick', () => {
    const report = valueOf(
      measureSingleBidderReserveAuctions({
        window: { startTick: 10, endTick: 20 },
        auctions: [
          auction(1, { closedAtTick: 9 }),
          auction(2, { closedAtTick: 10 }),
          auction(3, { closedAtTick: 19 }),
          auction(4, { closedAtTick: 20 }),
        ],
      }),
    );
    expect(firstOf(report.groups).matchedEventIds).toEqual([2, 3]);
    expect(report.audit.outsideWindowCount).toBe(2);
  });

  it('orders currencies and mixed event identifiers', () => {
    const report = valueOf(
      measureSingleBidderReserveAuctions({
        window: WINDOW,
        auctions: [
          auction('b'),
          auction(10),
          auction('1'),
          auction(2),
          auction(1),
          auction(3, { currency: 'alloy' }),
        ],
      }),
    );
    expect(report.groups.map((group) => group.currency)).toEqual(['alloy', 'credit']);
    expect(report.groups[1]?.matchedEventIds).toEqual([1, 2, 10, '1', 'b']);
  });

  it('collapses equal duplicates even when repeated bids change order', () => {
    const report = valueOf(
      measureSingleBidderReserveAuctions({
        window: WINDOW,
        auctions: [
          auction(1, { bidderIds: ['bidder-1', 'bidder-2'] }),
          auction(1, { bidderIds: ['bidder-2', 'bidder-1', 'bidder-2'] }),
        ],
      }),
    );
    expect(report.audit).toMatchObject({ inputCount: 2, uniqueCount: 1, duplicateCount: 1 });
    expect(firstOf(report.groups).settledCount).toBe(1);
  });

  it('rejects conflicting duplicates in either order', () => {
    const auctions = [auction(1), auction(1, { closingMinor: 150n })];
    const forward = measureSingleBidderReserveAuctions({ window: WINDOW, auctions });
    const backward = measureSingleBidderReserveAuctions({
      window: WINDOW,
      auctions: [...auctions].reverse(),
    });
    expect(issuesOf(forward)).toEqual([
      { stream: 'auctions', eventId: 1, field: 'eventId', code: 'conflicting_duplicate' },
    ]);
    expect(backward).toEqual(forward);
  });

  it('reports contradictory settlements', () => {
    const result = measureSingleBidderReserveAuctions({
      window: WINDOW,
      auctions: [auction(2, { closingMinor: 99n }), auction(1, { bidderIds: [] })],
    });
    expect(issuesOf(result).map((issue) => [issue.eventId, issue.code])).toEqual([
      [1, 'settled_without_bidder'],
      [2, 'closing_below_reserve'],
    ]);
  });

  it('rejects malformed runtime values without echoing them', () => {
    const malformed = {
      ...auction(1),
      closingMinor: 1.5,
      bidderIds: ['Private Person'],
    } as unknown as AuctionRecord;
    const result = measureSingleBidderReserveAuctions({
      window: WINDOW,
      auctions: [malformed, auction('Private Person'), auction(Number.NaN)],
    });
    expect(issuesOf(result).map((issue) => [issue.eventId, issue.code])).toEqual([
      [null, 'invalid_event_id'],
      [1, 'invalid_identifier'],
      [1, 'invalid_amount'],
    ]);
    expect(textOf(result)).not.toContain('Private');
  });

  it('rejects an empty window', () => {
    const result = measureSingleBidderReserveAuctions({
      window: { startTick: 5, endTick: 5 },
      auctions: [],
    });
    expect(issuesOf(result)).toEqual([
      { stream: 'query', eventId: null, field: 'window', code: 'invalid_interval' },
    ]);
  });

  it('returns frozen output, preserves input and hides bidder references', () => {
    const auctions = [auction(1, { bidderIds: ['bidder-secret'] })];
    const result = measureSingleBidderReserveAuctions({ window: WINDOW, auctions });
    const report = valueOf(result);
    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(report.groups)).toBe(true);
    expect(Object.isFrozen(firstOf(report.groups).matchedShare)).toBe(true);
    expect(Object.isFrozen(auctions)).toBe(false);
    expect(Object.isFrozen(firstOf(auctions))).toBe(false);
    expect(textOf(result)).not.toContain('bidder-secret');
  });
});

describe('measureTradeVolumes', () => {
  it('separates directions, channels and fuel kinds', () => {
    const report = valueOf(
      measureTradeVolumes({
        window: WINDOW,
        trades: [
          trade(1),
          trade(2, {
            given: { asset: ORE, quantity: 3n },
            received: { asset: CREDIT, quantity: 9n },
          }),
          ...TRADE_CHANNELS.map((channel, index) =>
            trade(10 + index, { channel, received: { asset: FUSION, quantity: 1n } }),
          ),
          trade(20, { received: { asset: CHEMICAL, quantity: 1n } }),
        ],
      }),
    );
    expect(report.groups.map((group) => [group.givenAsset, group.receivedAsset, group.channel])).toEqual([
      [CREDIT, CHEMICAL, 'posted'],
      [CREDIT, FUSION, 'innate_hospitality'],
      [CREDIT, FUSION, 'posted'],
      [CREDIT, FUSION, 'manual'],
      [CREDIT, FUSION, 'liquidity_pool'],
      [CREDIT, ORE, 'posted'],
      [ORE, CREDIT, 'posted'],
    ]);
  });

  it('marks a total unknown and keeps the known subtotal', () => {
    const report = valueOf(
      measureTradeVolumes({
        window: WINDOW,
        trades: [
          trade(1, { received: { asset: ORE, quantity: null } }),
          trade(2, { received: { asset: ORE, quantity: 7n } }),
        ],
      }),
    );
    const group = firstOf(report.groups);
    expect(group.tradeCount).toBe(2);
    expect(group.givenVolume).toEqual({
      sampleSize: 2,
      knownCount: 2,
      unknownCount: 0,
      total: known(20n),
      knownSubtotal: known(20n),
    });
    expect(group.receivedVolume).toEqual({
      sampleSize: 2,
      knownCount: 1,
      unknownCount: 1,
      total: unknown('missing_quantity'),
      knownSubtotal: known(7n),
    });
  });

  it('distinguishes an observed zero from an unknown quantity', () => {
    const report = valueOf(
      measureTradeVolumes({
        window: WINDOW,
        trades: [
          trade(1, {
            given: { asset: CREDIT, quantity: 0n },
            received: { asset: ORE, quantity: null },
          }),
        ],
      }),
    );
    const group = firstOf(report.groups);
    expect(group.givenVolume.total).toEqual(known(0n));
    expect(group.receivedVolume.knownSubtotal).toEqual(unknown('missing_quantity'));
  });

  it('rejects unspecified fuel, equal assets and invalid categories', () => {
    const unspecified = trade(1, {
      received: { asset: { kind: 'fuel' } as unknown as TradeAsset, quantity: 1n },
    });
    const result = measureTradeVolumes({
      window: WINDOW,
      trades: [
        unspecified,
        trade(2, { received: { asset: { kind: 'resource', code: 'Fuel' }, quantity: 1n } }),
        trade(3, { received: { asset: CREDIT, quantity: 1n } }),
        trade(4, { channel: 'other' as unknown as TradeRecord['channel'] }),
        trade(5, { given: { asset: CREDIT, quantity: -1n } }),
        trade(6, {
          given: { asset: { kind: 'other' } as unknown as TradeAsset, quantity: 1n },
        }),
      ],
    });
    expect(issuesOf(result).map((issue) => [issue.eventId, issue.field, issue.code])).toEqual([
      [1, 'received.asset.fuelKind', 'missing_fuel_kind'],
      [2, 'received.asset.code', 'missing_fuel_kind'],
      [3, 'received.asset', 'identical_assets'],
      [4, 'channel', 'invalid_category'],
      [5, 'given.quantity', 'negative_amount'],
      [6, 'given.asset.kind', 'invalid_category'],
    ]);
  });

  it('returns no group for an empty sample', () => {
    const report = valueOf(measureTradeVolumes({ window: WINDOW, trades: [] }));
    expect(report.groups).toEqual([]);
    expect(report.audit.inputCount).toBe(0);
  });

  it('keeps exact random totals under reordering and duplicates', () => {
    const random = createRandom(2024);
    for (let round = 0; round < 40; round += 1) {
      let expectedGiven = 0n;
      let expectedReceived = 0n;
      const count = integerBetween(random, 1, 40);
      const trades = Array.from({ length: count }, (_unused, index) => {
        const given =
          BigInt(integerBetween(random, 0, 1_000_000)) * 10n ** 20n +
          BigInt(integerBetween(random, 0, 1_000_000));
        const received = BigInt(integerBetween(random, 0, 1_000_000));
        expectedGiven += given;
        expectedReceived += received;
        return trade(index, {
          given: { asset: CREDIT, quantity: given },
          received: { asset: ORE, quantity: received },
        });
      });
      const duplicates = trades.filter(() => random() < 0.3);
      const baseline = valueOf(measureTradeVolumes({ window: WINDOW, trades }));
      const replayed = valueOf(
        measureTradeVolumes({
          window: WINDOW,
          trades: shuffled([...trades, ...duplicates], random),
        }),
      );
      expect(firstOf(baseline.groups).givenVolume.total).toEqual(known(expectedGiven));
      expect(firstOf(baseline.groups).receivedVolume.total).toEqual(known(expectedReceived));
      expect(replayed.groups).toEqual(baseline.groups);
      expect(replayed.audit.duplicateCount).toBe(duplicates.length);
    }
  });
});

describe('measureHubIncome', () => {
  it('separates commission from net margin and merges overlapping exposure', () => {
    const report = valueOf(
      measureHubIncome(
        hubQuery({
          income: [
            income(1),
            income(2, { occurredAtTick: 59 }),
            income(3, { basis: 'net_margin', amountMinor: -12n }),
          ],
          exposures: [
            hubExposure(1, { startTick: -20, endTick: 50 }),
            hubExposure(2, { startTick: 40, endTick: 60 }),
          ],
          fortificationCosts: [{ eventId: 'wall', hubId: 'hub-1', currency: 'credit', costMinor: 105n }],
        }),
      ),
    );
    const group = firstOf(report.groups);
    expect(group.observedTicks).toEqual(known(60n));
    expect(group.commission.amounts.sampleSize).toBe(2);
    expect(group.commission.perDayMinor).toEqual(known({ numerator: 10n, denominator: 1n }));
    expect(group.netMargin.perDayMinor).toEqual(known({ numerator: -2n, denominator: 1n }));
    expect(group.coverage).toEqual([
      {
        costEventId: 'wall',
        costMinor: known(105n),
        byCommission: known({
          kind: 'finite',
          days: { numerator: 21n, denominator: 2n },
          completeDays: 11n,
        }),
        byNetMargin: known({ kind: 'unreachable' }),
      },
    ]);
  });

  it('keeps rates unknown when exposure is missing or incomplete', () => {
    const report = valueOf(
      measureHubIncome(
        hubQuery({
          income: [income(1), income(2, { hubId: 'hub-2' })],
          exposures: [hubExposure(1, { hubId: 'hub-2', endTick: null })],
        }),
      ),
    );
    expect(report.groups.map((group) => group.commission.perDayMinor)).toEqual([
      unknown('missing_exposure'),
      unknown('incomplete_exposure'),
    ]);
    expect(report.groups.map((group) => group.commission.amounts.total)).toEqual([known(30n), known(30n)]);
  });

  it('propagates missing amounts, costs and events', () => {
    const report = valueOf(
      measureHubIncome(
        hubQuery({
          income: [income(1, { amountMinor: null })],
          exposures: [hubExposure(1)],
          fortificationCosts: [
            { eventId: 1, hubId: 'hub-1', currency: 'credit', costMinor: null },
            { eventId: 2, hubId: 'hub-1', currency: 'credit', costMinor: 0n },
          ],
        }),
      ),
    );
    const coverage = firstOf(report.groups).coverage;
    expect(coverage[0]?.byCommission).toEqual(unknown('missing_cost', 'missing_quantity'));
    expect(coverage[0]?.byNetMargin).toEqual(unknown('missing_cost', 'no_events'));
    expect(coverage[1]?.byCommission).toEqual(
      known({ kind: 'finite', days: { numerator: 0n, denominator: 1n }, completeDays: 0n }),
    );
  });

  it('treats an explicit zero as an observed amount', () => {
    const report = valueOf(
      measureHubIncome(
        hubQuery({
          income: [income(1, { amountMinor: 0n })],
          exposures: [hubExposure(1)],
          fortificationCosts: [{ eventId: 1, hubId: 'hub-1', currency: 'credit', costMinor: 5n }],
        }),
      ),
    );
    const group = firstOf(report.groups);
    expect(group.commission.perDayMinor).toEqual(known({ numerator: 0n, denominator: 1n }));
    expect(firstOf(group.coverage).byCommission).toEqual(known({ kind: 'unreachable' }));
  });

  it('keeps cost only hubs and lists observed hubs without events', () => {
    const report = valueOf(
      measureHubIncome(
        hubQuery({
          exposures: [
            hubExposure(1, { hubId: 'hub-3' }),
            hubExposure(2, { hubId: 'hub-2' }),
            hubExposure(3, { hubId: 'hub-4', startTick: 100, endTick: 120 }),
          ],
          fortificationCosts: [{ eventId: 1, hubId: 'hub-2', currency: 'credit', costMinor: 5n }],
        }),
      ),
    );
    expect(report.hubIdsWithoutEvents).toEqual(['hub-2', 'hub-3']);
    expect(report.groups).toHaveLength(1);
    expect(firstOf(firstOf(report.groups).coverage).byCommission).toEqual(unknown('no_events'));
  });

  it('rejects an event at the excluded end of exposure', () => {
    const result = measureHubIncome(
      hubQuery({
        income: [income(1, { occurredAtTick: 60 })],
        exposures: [hubExposure(1, { endTick: 60 })],
      }),
    );
    expect(issuesOf(result)).toEqual([
      {
        stream: 'hub_income',
        eventId: 1,
        field: 'occurredAtTick',
        code: 'event_outside_exposure',
      },
    ]);
  });

  it('rejects invalid day length, commission sign and exposure interval', () => {
    const result = measureHubIncome(
      hubQuery({
        ticksPerDay: 0,
        income: [income(1, { amountMinor: -1n })],
        exposures: [hubExposure(1, { startTick: 10, endTick: 10 })],
      }),
    );
    expect(issuesOf(result).map((issue) => [issue.stream, issue.code])).toEqual([
      ['hub_exposures', 'invalid_interval'],
      ['hub_income', 'negative_amount'],
      ['query', 'invalid_positive_integer'],
    ]);
  });

  it('is invariant under reordering and replay', () => {
    const random = createRandom(91);
    const events = Array.from({ length: 30 }, (_unused, index) =>
      income(index, {
        hubId: `hub-${index % 3}`,
        occurredAtTick: integerBetween(random, 0, 99),
        basis: index % 2 === 0 ? 'commission' : 'net_margin',
        amountMinor: BigInt(integerBetween(random, 0, 10_000)),
      }),
    );
    const exposures = [0, 1, 2].map((index) => hubExposure(index, { hubId: `hub-${index}` }));
    const baseline = valueOf(measureHubIncome(hubQuery({ income: events, exposures })));
    const replayed = valueOf(
      measureHubIncome(
        hubQuery({
          income: shuffled([...events, ...events], random),
          exposures: shuffled([...exposures, ...exposures], random),
        }),
      ),
    );
    expect(replayed.groups).toEqual(baseline.groups);
    expect(replayed.incomeAudit.duplicateCount).toBe(30);
    expect(replayed.exposureAudit.duplicateCount).toBe(3);
  });
});

describe('measureCorridorRates', () => {
  it('computes rates and ratio for a matched corridor cohort', () => {
    const report = valueOf(measureCorridorRates(corridorQuery()));
    const group = firstOf(report.groups);
    expect(report.groups).toHaveLength(1);
    expect(group.claimant.subjectCount).toBe(2);
    expect(group.claimant.net.sampleSize).toBe(2);
    expect(group.claimant.observedSubjectTicks).toEqual(known(200n));
    expect(group.claimant.netPerObservedDayMinor).toEqual(known({ numerator: 10n, denominator: 1n }));
    expect(group.transport.netPerObservedDayMinor).toEqual(known({ numerator: 4n, denominator: 1n }));
    expect(group.claimantToTransportRatio).toEqual(known({ numerator: 5n, denominator: 2n }));
    expect(textOf(report)).not.toContain('subject-');
  });

  it.each<[string, Partial<CorridorEventRecord>]>([
    ['corridor', { corridorId: 'corridor-2' }],
    ['ruleset', { cohort: { ...COHORT, rulesetId: 'rules-2' } }],
    ['progress tier', { cohort: { ...COHORT, progressTier: 'tier-9' } }],
    ['capital band', { cohort: { ...COHORT, capitalBand: 'band-9' } }],
  ])('refuses a ratio across a different %s', (_label, difference) => {
    const { corridorId = 'corridor-1', cohort = COHORT } = difference;
    const report = valueOf(
      measureCorridorRates(
        corridorQuery({
          events: CORRIDOR_EVENTS.map((event) =>
            event.role === 'transport' ? { ...event, corridorId, cohort } : event,
          ),
          exposures: CORRIDOR_EXPOSURES.map((exposure) =>
            exposure.role === 'transport' ? { ...exposure, corridorId, cohort } : exposure,
          ),
        }),
      ),
    );
    expect(report.groups).toHaveLength(2);
    for (const group of report.groups) {
      expect(group.claimantToTransportRatio).toEqual(
        unknown('insufficient_subjects', 'missing_exposure', 'no_events'),
      );
    }
  });

  it('refuses a ratio across currencies', () => {
    const report = valueOf(
      measureCorridorRates(
        corridorQuery({
          events: CORRIDOR_EVENTS.map((event) =>
            event.role === 'transport' ? { ...event, currency: 'alloy' } : event,
          ),
        }),
      ),
    );
    expect(report.groups.map((group) => group.currency)).toEqual(['alloy', 'credit']);
    for (const group of report.groups) {
      expect(group.claimantToTransportRatio.status).toBe('unknown');
    }
  });

  it('enforces the comparability policy while keeping role rates', () => {
    const report = valueOf(
      measureCorridorRates(
        corridorQuery({
          policy: { minimumSubjectsPerRole: 3, minimumObservedTicksPerRole: 201 },
        }),
      ),
    );
    const group = firstOf(report.groups);
    expect(group.claimant.netPerObservedDayMinor.status).toBe('known');
    expect(group.claimantToTransportRatio).toEqual(
      unknown('insufficient_exposure', 'insufficient_subjects'),
    );
  });

  it('keeps the rate unknown when an observed subject has no event', () => {
    const report = valueOf(
      measureCorridorRates(
        corridorQuery({
          exposures: [...CORRIDOR_EXPOSURES, corridorExposure(5, 'claimant', 'subject-e')],
        }),
      ),
    );
    const group = firstOf(report.groups);
    expect(group.claimant.subjectCount).toBe(3);
    expect(group.claimant.subjectsWithoutEventsCount).toBe(1);
    expect(group.claimant.netPerObservedDayMinor).toEqual(unknown('subject_without_events'));
    expect(group.claimantToTransportRatio).toEqual(unknown('subject_without_events'));
  });

  it('propagates missing quantities and exposures', () => {
    const report = valueOf(
      measureCorridorRates(
        corridorQuery({
          events: CORRIDOR_EVENTS.map((event) =>
            event.eventId === 1 ? { ...event, netMinor: null } : event,
          ),
          exposures: CORRIDOR_EXPOSURES.filter((exposure) => exposure.eventId !== 4),
        }),
      ),
    );
    const group = firstOf(report.groups);
    expect(group.claimant.netPerObservedDayMinor).toEqual(unknown('missing_quantity'));
    expect(group.transport.netPerObservedDayMinor).toEqual(unknown('missing_exposure'));
    expect(group.claimantToTransportRatio).toEqual(unknown('missing_exposure', 'missing_quantity'));
  });

  it.each([-80n, 0n])('refuses a ratio when transport net equals %s', (net) => {
    const report = valueOf(
      measureCorridorRates(
        corridorQuery({
          events: CORRIDOR_EVENTS.map((event) =>
            event.role === 'transport' ? { ...event, netMinor: net } : event,
          ),
        }),
      ),
    );
    expect(firstOf(report.groups).claimantToTransportRatio).toEqual(unknown('non_positive_denominator'));
  });

  it('rejects uncovered events and invalid policy values', () => {
    const uncovered = measureCorridorRates(
      corridorQuery({
        exposures: CORRIDOR_EXPOSURES.map((exposure) =>
          exposure.eventId === 1 ? { ...exposure, startTick: 6 } : exposure,
        ),
      }),
    );
    expect(issuesOf(uncovered).map((issue) => [issue.eventId, issue.code])).toEqual([
      [1, 'event_outside_exposure'],
    ]);
    const invalidPolicy = measureCorridorRates(
      corridorQuery({
        policy: { minimumSubjectsPerRole: 0, minimumObservedTicksPerRole: 0.5 },
      }),
    );
    expect(issuesOf(invalidPolicy).map((issue) => issue.field)).toEqual([
      'policy.minimumObservedTicksPerRole',
      'policy.minimumSubjectsPerRole',
    ]);
  });

  it('lists observed cohorts without events', () => {
    const report = valueOf(measureCorridorRates(corridorQuery({ events: [] })));
    expect(report.groups).toEqual([]);
    expect(report.cohortsWithoutEvents).toEqual([{ corridorId: 'corridor-1', cohort: COHORT }]);
  });

  it('matches a cross multiplied oracle on random cohorts', () => {
    const random = createRandom(777);
    for (let round = 0; round < 60; round += 1) {
      const events: CorridorEventRecord[] = [];
      const exposures: CorridorExposureRecord[] = [];
      const net = { claimant: 0n, transport: 0n };
      const ticks = { claimant: 0n, transport: 0n };
      let nextId = 0;
      for (const role of ['claimant', 'transport'] as const) {
        const subjectCount = integerBetween(random, 1, 6);
        for (let subject = 0; subject < subjectCount; subject += 1) {
          const amount = BigInt(
            role === 'claimant' ? integerBetween(random, -500, 500) : integerBetween(random, 1, 1000),
          );
          const endTick = integerBetween(random, 1, 100);
          const subjectId = `subject-${subject}`;
          events.push(corridorEvent(nextId, role, subjectId, amount, { occurredAtTick: 0 }));
          exposures.push(corridorExposure(nextId, role, subjectId, { endTick }));
          net[role] += amount;
          ticks[role] += BigInt(endTick);
          nextId += 1;
        }
      }
      const policy = { minimumSubjectsPerRole: 1, minimumObservedTicksPerRole: 1 };
      const baseline = valueOf(measureCorridorRates(corridorQuery({ policy, events, exposures })));
      const replayed = valueOf(
        measureCorridorRates(
          corridorQuery({
            policy,
            events: shuffled([...events, ...events], random),
            exposures: shuffled([...exposures, ...exposures], random),
          }),
        ),
      );
      const ratio = firstOf(baseline.groups).claimantToTransportRatio;
      if (ratio.status === 'unknown') throw new Error('Expected a known ratio');
      expect(ratio.value.numerator * net.transport * ticks.claimant).toBe(
        ratio.value.denominator * net.claimant * ticks.transport,
      );
      expect(replayed.groups).toEqual(baseline.groups);
    }
  });
});
