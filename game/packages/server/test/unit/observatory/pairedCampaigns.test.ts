/** @verifies docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–3 | docs/BALANCE_LOG.md | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.12 */
import { describe, expect, it } from 'vitest';
import {
  AnalysisConfigError,
  MILESTONES,
  analyzePairedCampaigns,
  exactSignTest,
  renderPairedReport,
} from '../../../src/observatory/pairedCampaigns.js';
import type {
  AnalysisOptions,
  CampaignRecord,
  CellSummary,
  Milestone,
  MilestoneComparison,
  MilestoneTimes,
  PairedReport,
  RejectionReason,
  SpeedComparison,
} from '../../../src/observatory/pairedCampaigns.js';

const HORIZON = 100;
const ARM = 'secret-arm-a';
const OTHER_ARM = 'secret-arm-b';

const options: AnalysisOptions = {
  arms: [ARM, OTHER_ARM],
  clockMultipliers: [1, 2, 4],
  baselineClockMultiplier: 1,
  startRules: 'secret-rules',
  horizon: HORIZON,
  resamples: 400,
};

function launchAt(launch: number | null): MilestoneTimes {
  return {
    firstPaidIndustry: 10,
    firstForeignExchange: 20,
    secondColony: 30,
    launch,
  };
}

function campaign(
  seed: number,
  clockMultiplier: number,
  launch: number | null,
  overrides: Partial<CampaignRecord> = {},
): CampaignRecord {
  const arm = overrides.arm ?? ARM;
  return {
    campaignId: `raw-id-${arm}-${seed}-${clockMultiplier}`,
    seed,
    arm,
    clockMultiplier,
    startRules: 'secret-rules',
    horizon: HORIZON,
    withdrawnAt: null,
    times: launchAt(launch),
    ...overrides,
  };
}

function pair(seed: number, baseline: number | null, comparison: number | null): CampaignRecord[] {
  return [campaign(seed, 1, baseline), campaign(seed, 2, comparison)];
}

function pairs(
  count: number,
  launches: (seed: number) => readonly [number | null, number | null],
): CampaignRecord[] {
  return Array.from({ length: count }, (_, seed) => {
    const [baseline, comparison] = launches(seed);
    return pair(seed, baseline, comparison);
  }).flat();
}

function comparisonOf(report: PairedReport, clock = 2, armNumber = 1): SpeedComparison {
  const found = report.comparisons.find(
    (item) => item.armNumber === armNumber && item.comparisonClockMultiplier === clock,
  );
  if (found === undefined) throw new Error('Missing comparison');
  return found;
}

function milestoneOf(comparison: SpeedComparison, milestone: Milestone = 'launch'): MilestoneComparison {
  const found = comparison.milestones.find((item) => item.milestone === milestone);
  if (found === undefined) throw new Error('Missing milestone');
  return found;
}

function cellOf(report: PairedReport, clock: number): CellSummary {
  const found = report.cells.find((item) => item.armNumber === 1 && item.clockMultiplier === clock);
  if (found === undefined) throw new Error('Missing cell');
  return found;
}

function launchResult(records: readonly unknown[]): MilestoneComparison {
  return milestoneOf(comparisonOf(analyzePairedCampaigns(records, options)));
}

function identifiedValue(estimate: MilestoneComparison['difference']['median']): number {
  if (estimate.status !== 'identified') throw new Error('Not identified');
  return estimate.value;
}

function finiteInterval(result: MilestoneComparison): readonly [number, number] {
  const { interval } = result;
  if (interval.status !== 'estimated' || interval.lower === null || interval.upper === null) {
    throw new Error('Missing finite interval');
  }
  return [interval.lower, interval.upper];
}

function collectNumbers(value: unknown): number[] {
  if (typeof value === 'number') return [value];
  if (typeof value !== 'object' || value === null) return [];
  return Object.values(value).flatMap(collectNumbers);
}

describe('sample size regimes', () => {
  it('reports an empty input as unknown', () => {
    const report = analyzePairedCampaigns([], options);
    const comparison = comparisonOf(report);
    const launch = milestoneOf(comparison);
    expect(comparison.counts.worlds).toBe(0);
    expect(comparison.caveats).toEqual(['noPairs']);
    expect(launch.difference.median).toEqual({ status: 'unknown' });
    expect(launch.interval).toEqual({
      status: 'unavailable',
      reason: 'noPairs',
    });
    expect(launch.success.signTestPValue).toBeNull();
  });

  it('describes one pair and withholds the interval', () => {
    const report = analyzePairedCampaigns(pair(1, 40, 30), options);
    const comparison = comparisonOf(report);
    const launch = milestoneOf(comparison);
    expect(comparison.counts.paired).toBe(1);
    expect(comparison.caveats).toEqual(['singlePair', 'tooFewPairsForInterval', 'smallSample']);
    expect(launch.difference.median).toEqual({
      status: 'identified',
      value: -10,
    });
    expect(launch.interval).toEqual({
      status: 'unavailable',
      reason: 'tooFewPairs',
    });
    expect(launch.direction.faster).toBe(1);
  });

  it('computes quartiles for three pairs', () => {
    const launch = launchResult([...pair(1, 40, 39), ...pair(2, 40, 38), ...pair(3, 40, 34)]);
    expect(launch.difference).toEqual({
      lowerQuartile: { status: 'identified', value: -4 },
      median: { status: 'identified', value: -2 },
      upperQuartile: { status: 'identified', value: -1.5 },
    });
    expect(launch.interval.status).toBe('unavailable');
  });

  it('estimates an interval for twelve pairs with a caveat', () => {
    const records = pairs(12, (seed) => [50, 51 + seed]);
    const comparison = comparisonOf(analyzePairedCampaigns(records, options));
    const launch = milestoneOf(comparison);
    const [lower, upper] = finiteInterval(launch);
    expect(identifiedValue(launch.difference.median)).toBe(6.5);
    expect(lower).toBeGreaterThanOrEqual(1);
    expect(lower).toBeLessThan(6.5);
    expect(upper).toBeGreaterThan(6.5);
    expect(upper).toBeLessThanOrEqual(12);
    expect(comparison.caveats).toEqual(['smallSample']);
  });

  it('handles one thousand pairs', () => {
    const records = pairs(1_000, (seed) => [50, 45 + ((seed * 37) % 1_000) / 100]);
    const comparison = comparisonOf(analyzePairedCampaigns(records, options));
    const launch = milestoneOf(comparison);
    const [lower, upper] = finiteInterval(launch);
    expect(comparison.counts.paired).toBe(1_000);
    expect(comparison.caveats).toEqual([]);
    expect(identifiedValue(launch.difference.lowerQuartile)).toBeCloseTo(-2.5025, 8);
    expect(identifiedValue(launch.difference.median)).toBeCloseTo(-0.005, 8);
    expect(identifiedValue(launch.difference.upperQuartile)).toBeCloseTo(2.4925, 8);
    expect(lower).toBeLessThan(-0.005);
    expect(upper).toBeGreaterThan(-0.005);
    expect(upper - lower).toBeLessThan(2);
  });
});

describe('equal and nearly equal times', () => {
  it('flags a zero-width interval for equal outcomes', () => {
    const launch = launchResult(pairs(12, () => [40, 40]));
    expect(finiteInterval(launch)).toEqual([0, 0]);
    expect(launch.direction).toEqual({
      faster: 0,
      slower: 0,
      tied: 12,
      unresolved: 0,
    });
    expect(launch.caveats).toEqual(['zeroWidthInterval', 'noDiscordantPairs']);
  });

  it('separates rounding noise from small differences', () => {
    const launch = launchResult([
      ...pair(1, 0.3, 0.1 + 0.2),
      ...pair(2, 40, 40.000001),
      ...pair(3, 40, 39.999999),
    ]);
    expect(launch.direction).toEqual({
      faster: 1,
      slower: 1,
      tied: 1,
      unresolved: 0,
    });
  });

  it('honours the configured tolerance', () => {
    const records = pair(1, 0.3, 0.1 + 0.2);
    const strict = analyzePairedCampaigns(records, {
      ...options,
      tieTolerance: 0,
    });
    const loose = analyzePairedCampaigns(pair(1, 40, 41), {
      ...options,
      tieTolerance: 1,
    });
    expect(milestoneOf(comparisonOf(strict)).direction.slower).toBe(1);
    expect(milestoneOf(comparisonOf(loose)).direction.tied).toBe(1);
  });

  it('marks a small nonzero median as rounded', () => {
    const report = analyzePairedCampaigns(pair(1, 40, 40.0001), options);
    expect(renderPairedReport(report)).toContain('0 (rounded)');
  });
});

describe('right censoring', () => {
  it('bounds the median when comparison campaigns do not finish', () => {
    const launch = launchResult([...pair(1, 40, null), ...pair(2, 40, null), ...pair(3, 40, 45)]);
    expect(launch.difference.median).toEqual({
      status: 'bounded',
      lower: 60,
      upper: null,
    });
    expect(launch.direction.slower).toBe(3);
    expect(launch.success).toMatchObject({
      both: 1,
      gained: 0,
      lost: 2,
      neither: 0,
    });
    expect(launch.success.signTestPValue).toBeCloseTo(0.5, 12);
    expect(launch.caveats).toEqual(['censoredPairs', 'medianNotIdentified', 'fewDiscordantPairs']);
  });

  it('bounds the median when baseline campaigns do not finish', () => {
    const launch = launchResult(pair(1, null, 30));
    expect(launch.difference.median).toEqual({
      status: 'bounded',
      lower: null,
      upper: -70,
    });
    expect(launch.direction.faster).toBe(1);
    expect(launch.success.gained).toBe(1);
  });

  it('keeps jointly censored differences unknown', () => {
    const launch = launchResult(pairs(12, () => [null, null]));
    expect(launch.difference.median).toEqual({ status: 'unknown' });
    expect(launch.interval).toEqual({
      status: 'unavailable',
      reason: 'censoring',
    });
    expect(launch.direction.unresolved).toBe(12);
    expect(launch.success.neither).toBe(12);
  });

  it('identifies a median when censoring lies outside the middle', () => {
    const records = pairs(12, (seed) => [40, seed === 11 ? null : 41 + seed]);
    const report = analyzePairedCampaigns(records, options);
    const launch = milestoneOf(comparisonOf(report));
    const cell = cellOf(report, 2).milestones.find((item) => item.milestone === 'launch');
    expect(identifiedValue(launch.difference.median)).toBe(6.5);
    expect(cell).toMatchObject({
      reached: 11,
      censored: 1,
      quartiles: { median: { status: 'identified', value: 46.5 } },
    });
  });

  it('returns a one-sided interval when only one side is limited', () => {
    const { interval } = launchResult(pairs(12, () => [40, null]));
    expect(interval).toMatchObject({
      status: 'estimated',
      lower: 60,
      upper: null,
    });
  });

  it('counts a milestone at the horizon as reached', () => {
    const launch = launchResult(pair(1, HORIZON, null));
    expect(launch.success.lost).toBe(1);
    expect(launch.direction.unresolved).toBe(1);
    expect(launch.difference.median).toEqual({
      status: 'bounded',
      lower: 0,
      upper: null,
    });
  });
});

describe('matching', () => {
  it('compares each speed with the same baseline', () => {
    const records = [1, 2, 3].flatMap((seed) => [
      campaign(seed, 1, 40),
      campaign(seed, 2, 35),
      campaign(seed, 4, 60),
    ]);
    const report = analyzePairedCampaigns(records, options);
    expect(identifiedValue(milestoneOf(comparisonOf(report, 2)).difference.median)).toBe(-5);
    expect(identifiedValue(milestoneOf(comparisonOf(report, 4)).difference.median)).toBe(20);
  });

  it('supports a baseline that is not the lowest speed', () => {
    const report = analyzePairedCampaigns(pair(1, 40, 30), {
      ...options,
      clockMultipliers: [4, 2, 1],
      baselineClockMultiplier: 2,
    });
    expect(
      report.comparisons
        .filter((item) => item.armNumber === 1)
        .map((item) => item.comparisonClockMultiplier),
    ).toEqual([1, 4]);
    expect(identifiedValue(milestoneOf(comparisonOf(report, 1)).difference.median)).toBe(10);
  });

  it('partitions worlds into paired, unpaired and withdrawn', () => {
    const early: Partial<CampaignRecord> = {
      withdrawnAt: 15,
      times: {
        firstPaidIndustry: 10,
        firstForeignExchange: null,
        secondColony: null,
        launch: null,
      },
    };
    const report = analyzePairedCampaigns(
      [
        ...pair(1, 40, 41),
        campaign(2, 1, 40),
        campaign(3, 2, 40),
        campaign(4, 1, 40),
        campaign(4, 2, null, early),
        campaign(5, 1, null, early),
      ],
      options,
    );
    const comparison = comparisonOf(report);
    expect(comparison.counts).toEqual({
      worlds: 5,
      paired: 1,
      unpairedBaseline: 1,
      unpairedComparison: 1,
      withdrawn: 2,
    });
    expect(comparison.caveats).toContain('withdrawals');
    expect(comparison.caveats).toContain('unpairedWorlds');
    expect(cellOf(report, 2)).toMatchObject({
      accepted: 3,
      observed: 2,
      withdrawn: 1,
    });
  });

  it('never pairs campaigns from different arms', () => {
    const report = analyzePairedCampaigns(
      [campaign(1, 1, 40), campaign(1, 2, 30, { arm: OTHER_ARM })],
      options,
    );
    expect(comparisonOf(report, 2, 1).counts.paired).toBe(0);
    expect(comparisonOf(report, 2, 2).counts.paired).toBe(0);
  });

  it('gives the same report for any input order', () => {
    const records = pairs(20, (seed) => [40, seed % 7 === 0 ? null : 30 + seed]);
    expect(analyzePairedCampaigns([...records].reverse(), options)).toEqual(
      analyzePairedCampaigns(records, options),
    );
  });
});

describe('record validation', () => {
  const valid = campaign(1, 1, 40);
  const cases: readonly (readonly [string, unknown, RejectionReason])[] = [
    ['null', null, 'malformed'],
    ['an array', [], 'malformed'],
    ['a fractional seed', { ...valid, seed: 1.5 }, 'malformed'],
    ['an empty identity', { ...valid, campaignId: '' }, 'malformed'],
    ['a missing withdrawal field', { ...valid, withdrawnAt: undefined }, 'malformed'],
    ['a missing milestone', { ...valid, times: { launch: 1 } }, 'malformed'],
    ['a text time', { ...valid, times: { ...valid.times, launch: '40' } }, 'malformed'],
    ['different start rules', { ...valid, startRules: 'other' }, 'incompatibleStartRules'],
    ['another horizon', { ...valid, horizon: 99 }, 'horizonMismatch'],
    ['a NaN horizon', { ...valid, horizon: Number.NaN }, 'horizonMismatch'],
    ['an unknown arm', { ...valid, arm: 'other' }, 'unknownArm'],
    ['an unknown clock', { ...valid, clockMultiplier: 3 }, 'unknownClock'],
    ['a negative time', campaign(1, 1, -1), 'impossibleTime'],
    ['a NaN time', campaign(1, 1, Number.NaN), 'impossibleTime'],
    ['an infinite time', campaign(1, 1, Number.POSITIVE_INFINITY), 'impossibleTime'],
    ['a time after the horizon', campaign(1, 1, 100.1), 'impossibleTime'],
    ['a time after withdrawal', campaign(1, 1, 40, { withdrawnAt: 35 }), 'impossibleTime'],
    ['withdrawal at the horizon', campaign(1, 1, 40, { withdrawnAt: HORIZON }), 'impossibleTime'],
  ];

  for (const [name, input, reason] of cases) {
    it(`rejects ${name}`, () => {
      const { accounting } = analyzePairedCampaigns([input], options);
      expect(accounting.accepted).toBe(0);
      expect(accounting.rejected[reason]).toBe(1);
    });
  }

  it('removes identical copies', () => {
    const { accounting } = analyzePairedCampaigns(
      [valid, { ...valid, times: { ...valid.times } }, valid],
      options,
    );
    expect(accounting).toMatchObject({
      received: 3,
      accepted: 1,
      duplicates: 2,
    });
  });

  it('rejects every record that shares a conflicting identity', () => {
    const { accounting } = analyzePairedCampaigns(
      [valid, valid, { ...valid, times: launchAt(41) }],
      options,
    );
    expect(accounting.accepted).toBe(0);
    expect(accounting.duplicates).toBe(0);
    expect(accounting.rejected.conflictingIdentity).toBe(3);
  });

  it('rejects distinct campaigns that occupy one cell', () => {
    const report = analyzePairedCampaigns(
      [...pair(1, 40, 41), campaign(1, 1, 39, { campaignId: 'raw-id-extra' })],
      options,
    );
    expect(report.accounting.rejected.ambiguousCell).toBe(2);
    expect(comparisonOf(report).counts).toMatchObject({
      paired: 0,
      unpairedComparison: 1,
    });
  });

  it('accounts for every input exactly once', () => {
    const { accounting } = analyzePairedCampaigns(
      [
        ...cases.map(([, input], index) =>
          typeof input === 'object' && input !== null && !Array.isArray(input)
            ? { campaignId: `raw-id-case-${index}`, ...input }
            : input,
        ),
        ...pair(50, 40, 41),
        ...pair(50, 40, 41),
      ],
      options,
    );
    const rejected = Object.values(accounting.rejected).reduce((sum, count) => sum + count, 0);
    expect(accounting.accepted + accounting.duplicates + rejected).toBe(accounting.received);
  });
});

describe('exact sign test', () => {
  it('matches known binomial results', () => {
    expect(exactSignTest(0, 0)).toBeNull();
    expect(exactSignTest(1, 0)).toBeCloseTo(1, 12);
    expect(exactSignTest(0, 6)).toBeCloseTo(0.03125, 12);
    expect(exactSignTest(8, 2)).toBeCloseTo(0.109375, 12);
    expect(exactSignTest(5, 5)).toBe(1);
  });

  it('is symmetric and remains positive for large counts', () => {
    expect(exactSignTest(12, 30)).toBe(exactSignTest(30, 12));
    const extreme = exactSignTest(5_000, 0);
    expect(extreme).not.toBeNull();
    expect(extreme).toBeGreaterThan(0);
    expect(extreme).toBeLessThan(1e-300);
  });

  it('rejects invalid counts', () => {
    expect(() => exactSignTest(-1, 2)).toThrow(RangeError);
    expect(() => exactSignTest(1.5, 2)).toThrow(RangeError);
    expect(() => exactSignTest(Number.NaN, 2)).toThrow(RangeError);
  });
});

describe('configuration', () => {
  const invalid: readonly (readonly [string, AnalysisOptions])[] = [
    ['no arms', { ...options, arms: [] }],
    ['repeated arms', { ...options, arms: [ARM, ARM] }],
    ['one clock', { ...options, clockMultipliers: [1] }],
    ['repeated clocks', { ...options, clockMultipliers: [1, 1] }],
    ['a zero clock', { ...options, clockMultipliers: [0, 1] }],
    ['an absent baseline', { ...options, baselineClockMultiplier: 3 }],
    ['empty start rules', { ...options, startRules: '' }],
    ['a zero horizon', { ...options, horizon: 0 }],
    ['an infinite horizon', { ...options, horizon: Number.POSITIVE_INFINITY }],
    ['a negative tolerance', { ...options, tieTolerance: -1 }],
    ['too few resamples', { ...options, resamples: 199 }],
    ['too many resamples', { ...options, resamples: 10_001 }],
    ['fractional resamples', { ...options, resamples: 200.5 }],
    ['a negative bootstrap seed', { ...options, bootstrapSeed: -1 }],
  ];

  for (const [name, value] of invalid) {
    it(`rejects ${name}`, () => {
      expect(() => analyzePairedCampaigns([], value)).toThrow(AnalysisConfigError);
    });
  }

  it('allows the bootstrap to be disabled', () => {
    const report = analyzePairedCampaigns(
      pairs(12, () => [40, 41]),
      { ...options, resamples: 0 },
    );
    expect(milestoneOf(comparisonOf(report)).interval).toEqual({
      status: 'unavailable',
      reason: 'disabled',
    });
    expect(renderPairedReport(report)).toContain('Bootstrap resampling was disabled.');
  });

  it('records the bootstrap settings', () => {
    const report = analyzePairedCampaigns(
      pairs(12, (seed) => [40, 41 + seed]),
      { ...options, resamples: 250, bootstrapSeed: 0 },
    );
    expect(report).toMatchObject({ resamples: 250, bootstrapSeed: 0 });
    expect(milestoneOf(comparisonOf(report)).interval).toMatchObject({
      status: 'estimated',
      level: 0.95,
      resamples: 250,
    });
  });
});

describe('aggregate output', () => {
  const hostileArm = '<img src=x> | [arm](javascript:alert)';
  const hostileOptions: AnalysisOptions = { ...options, arms: [hostileArm] };
  const seed = 987_654_321;
  const hostileRecords = [
    campaign(seed, 1, 40, { arm: hostileArm }),
    campaign(seed, 2, null, { arm: hostileArm }),
    { ...campaign(seed, 4, 40), startRules: 'secret-other-rules' },
  ];

  it('omits identities, seeds and untrusted text', () => {
    const report = analyzePairedCampaigns(hostileRecords, hostileOptions);
    for (const output of [JSON.stringify(report), renderPairedReport(report)]) {
      expect(output).not.toContain('raw-id');
      expect(output).not.toContain('secret');
      expect(output).not.toContain(String(seed));
      expect(output).not.toContain('img');
      expect(output).not.toContain('javascript');
    }
  });

  it('contains finite numbers only', () => {
    const report = analyzePairedCampaigns(
      pairs(15, (world) => [world % 3 === 0 ? null : 40, world % 4 === 0 ? null : 30 + world]),
      options,
    );
    expect(collectNumbers(report).every(Number.isFinite)).toBe(true);
    expect(renderPairedReport(report)).not.toMatch(/NaN|Infinity|undefined|null/);
  });

  it('renders readable and deterministic Markdown', () => {
    const report = analyzePairedCampaigns(hostileRecords, hostileOptions);
    const markdown = renderPairedReport(report);
    expect(markdown).toBe(renderPairedReport(report));
    expect(markdown).toContain('# Paired campaign report');
    expect(markdown).toContain('### Arm 1, clock multiplier 2 compared with 1');
    expect(markdown).toContain('at least 60');
    expect(markdown).toContain('unavailable, too few pairs');
    expect(markdown).toContain('| Excluded for incompatible start rules | 1 |');
    expect(markdown).not.toMatch(/[:;]/);
    expect(markdown.endsWith('\n')).toBe(true);
  });

  it('includes every milestone in every comparison', () => {
    const report = analyzePairedCampaigns([], options);
    expect(report.comparisons).toHaveLength(4);
    for (const comparison of report.comparisons) {
      expect(comparison.milestones.map((item) => item.milestone)).toEqual([...MILESTONES]);
    }
  });
});
