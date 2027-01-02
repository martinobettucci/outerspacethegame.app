/** @verifies docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { describe, expect, it } from 'vitest';
import {
  MAX_ABS_COORDINATE,
  MAX_SURVEYS,
  NORMAL_CDF_ERROR_BOUND,
  auditLocationSurveys,
  compensatedCentroid,
  normalCdf,
  renderLocationAudit,
  targetPairSeparationCdf,
  type LocationAudit,
  type LocationSurvey,
  type Point,
} from './locationSurvey.js';

const FULL_TURN = 2 * Math.PI;

/** Mulberry32: small seeded generator, so every sample is reproducible. */
function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

interface Draw {
  readonly distance: number;
  readonly bearing: number;
}

interface DrawContext {
  readonly pack: number;
  readonly world: number;
  readonly held: number;
  /** One uniform bearing shared by the whole pack. */
  readonly packBearing: number;
}

interface Scenario {
  readonly seed: number;
  readonly packs: number;
  readonly origin: number;
  readonly distort: (draw: Draw, context: DrawContext) => Draw;
  readonly accept: (draw: Draw) => boolean;
}

const UNBIASED: Scenario = {
  seed: 20_261,
  packs: 3_000,
  origin: 0,
  distort: (draw) => draw,
  accept: () => true,
};

/** One pack in three holds a single world, the others hold five. */
function simulate(overrides: Partial<Scenario> = {}): LocationSurvey[] {
  const scenario: Scenario = { ...UNBIASED, ...overrides };
  const random = createRandom(scenario.seed);
  const drawTarget = (): Draw => {
    const normal = Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(FULL_TURN * random());
    return { distance: 50 * Math.exp(0.6 * normal), bearing: FULL_TURN * random() };
  };

  return Array.from({ length: scenario.packs }, (_, pack): LocationSurvey => {
    const count = pack % 3 === 0 ? 1 : 5;
    const held = 1 + (pack % 6);
    const bidderWorlds: Point[] = Array.from({ length: held }, () => ({
      x: scenario.origin + 600 * (random() - 0.5),
      y: scenario.origin + 600 * (random() - 0.5),
    }));
    const centre = {
      x: bidderWorlds.reduce((sum, world) => sum + world.x, 0) / held,
      y: bidderWorlds.reduce((sum, world) => sum + world.y, 0) / held,
    };
    const packBearing = FULL_TURN * random();
    const newWorlds: Point[] = [];
    let offered = 0;
    while (newWorlds.length < count) {
      offered += 1;
      const draw = drawTarget();
      if (!scenario.accept(draw)) continue;
      const context = { pack, world: newWorlds.length, held, packBearing };
      const { distance, bearing } = scenario.distort(draw, context);
      newWorlds.push({
        x: centre.x + distance * Math.cos(bearing),
        y: centre.y + distance * Math.sin(bearing),
      });
    }
    return { count, bidderWorlds, newWorlds, offered, rejected: offered - count };
  });
}

function codes(audit: LocationAudit): string[] {
  return audit.findings.map((finding) => finding.code);
}

function originOf(audit: LocationAudit, code: string): string | undefined {
  for (const finding of audit.findings) {
    if (finding.kind === 'distribution' && finding.code === code) return finding.origin;
  }
  return undefined;
}

/** Narrows a nullable report section, failing the test when it is missing. */
function present<Section>(section: Section | null): Section {
  if (section === null) throw new Error('Expected this section to be assessed.');
  return section;
}

function collectNumbers(value: unknown): number[] {
  if (typeof value === 'number') return [value];
  if (typeof value !== 'object' || value === null) return [];
  return Object.values(value).flatMap(collectNumbers);
}

const valid: LocationSurvey = {
  count: 1,
  bidderWorlds: [
    { x: -10, y: -10 },
    { x: 10, y: 10 },
  ],
  newWorlds: [{ x: 30, y: 40 }],
  offered: 1,
  rejected: 0,
};

describe('numerical helpers', () => {
  it.each([
    [0, 0.5],
    [1, 0.8413447460685429],
    [-1.96, 0.024997895148220435],
    [3, 0.9986501019683699],
  ])('keeps the normal CDF at %s within its stated error bound', (z, exact) => {
    expect(Math.abs(normalCdf(z) - exact)).toBeLessThanOrEqual(NORMAL_CDF_ERROR_BOUND);
  });

  it('keeps small terms when large opposite coordinates cancel out', () => {
    const points = [
      { x: 1e9, y: -1e9 },
      { x: 1e-8, y: -1e-8 },
      { x: -1e9, y: 1e9 },
    ];
    const naive = points.reduce((sum, point) => sum + point.x, 0) / points.length;
    expect(naive).toBe(0);
    expect(compensatedCentroid(points)).toEqual({ x: 1e-8 / 3, y: -1e-8 / 3 });
  });

  it('refuses the centroid of nothing', () => {
    expect(() => compensatedCentroid([])).toThrow(RangeError);
  });

  it('gives pair separations a proper cumulative law', () => {
    const values = [0, 5, 25, 75, 200, 1e6].map(targetPairSeparationCdf);
    expect(values).toEqual([...values].sort((a, b) => a - b));
    expect(values[0]).toBe(0);
    expect(values.at(-1)).toBeCloseTo(1, 9);
  });
});

describe('unbiased placement', () => {
  it.each([20_261, 77_003])('raises no finding with seed %i', (seed) => {
    const audit = auditLocationSurveys(simulate({ seed }));
    expect(audit.findings).toEqual([]);
    expect(audit.verdict).toBe('consistent');

    const distance = present(audit.distance);
    expect(Math.abs(distance.median.observedPc - 50)).toBeLessThan(3);
    expect(Math.abs(distance.far.percentage - 12.4)).toBeLessThan(2);
    expect(distance.far.expectedPercentage).toBeCloseTo(12.4, 1);
    expect(distance.law.approximationError).toBeLessThan(1e-7);

    const bearing = present(audit.bearing);
    for (const share of Object.values(bearing.quadrantShares)) {
      expect(Math.abs(share - 0.25)).toBeLessThan(0.03);
    }
    expect(bearing.firstHarmonic.directionDegrees).toBeNull();

    const packs = present(audit.packs);
    expect(packs.fullPacks).toBe(2_000);
    expect(Math.abs(packs.lawShareBelowP10 - 0.1)).toBeLessThan(0.02);
    expect(Math.abs(packs.meanPairCosine)).toBeLessThan(0.05);
  });

  it('handles the largest batch', () => {
    const audit = auditLocationSurveys(simulate({ packs: MAX_SURVEYS }));
    expect(audit.usablePacks).toBe(MAX_SURVEYS);
    // 3,334 single packs and 6,666 packs of five.
    expect(audit.usableWorlds).toBe(36_664);
  });
});

describe('faulty distance arithmetic', () => {
  it('detects a constant offset and rules rejection out', () => {
    const audit = auditLocationSurveys(
      simulate({ distort: (draw) => ({ ...draw, distance: draw.distance + 15 }) }),
    );
    expect(audit.verdict).toBe('distorted');
    expect(codes(audit)).toEqual(
      expect.arrayContaining(['distance-too-long', 'distance-law', 'far-share']),
    );
    expect(codes(audit)).not.toContain('distance-too-short');
    expect(originOf(audit, 'distance-law')).toBe('beyond-rejection');
    expect(present(audit.distance).median.status).toBe('distorted');
  });

  it('detects the shrinkage of a centroid that includes the new world', () => {
    const audit = auditLocationSurveys(
      simulate({
        distort: (draw, { held }) => ({ ...draw, distance: (draw.distance * held) / (held + 1) }),
      }),
    );
    expect(codes(audit)).toContain('distance-too-short');
    expect(codes(audit)).not.toContain('distance-too-long');
    expect(originOf(audit, 'distance-too-short')).toBe('beyond-rejection');
  });
});

describe('faulty bearing arithmetic', () => {
  it('detects bearings limited to one quadrant', () => {
    const audit = auditLocationSurveys(
      simulate({ distort: (draw) => ({ ...draw, bearing: draw.bearing / 4 }) }),
    );
    expect(codes(audit)).toEqual(expect.arrayContaining(['quadrant-imbalance', 'bearing-one-sided']));
    const bearing = present(audit.bearing);
    expect(bearing.quadrantShares.xPlusYPlus).toBeGreaterThan(0.99);
    expect(Math.abs((bearing.firstHarmonic.directionDegrees ?? 0) - 45)).toBeLessThan(3);
    expect(present(audit.distance).law.status).toBe('consistent');
  });

  it('detects opposite quadrants that cancel out in the first harmonic', () => {
    const audit = auditLocationSurveys(
      simulate({
        distort: (draw, { pack, world }) => ({
          ...draw,
          bearing: draw.bearing / 4 + ((Math.floor(pack / 3) + world) % 2) * Math.PI,
        }),
      }),
    );
    expect(codes(audit)).toContain('bearing-axial');
    expect(present(audit.bearing).secondHarmonic.resultant).toBeGreaterThan(0.5);
    expect(present(audit.bearing).firstHarmonic.resultant).toBeLessThan(0.1);
  });

  it('detects one bearing repeated inside each pack', () => {
    const audit = auditLocationSurveys(
      simulate({ distort: (draw, { packBearing }) => ({ ...draw, bearing: packBearing }) }),
    );
    expect(codes(audit)).toEqual(expect.arrayContaining(['pack-bearings-aligned', 'pack-too-tight']));
    expect(present(audit.packs).meanPairCosine).toBeCloseTo(1, 6);
    expect(present(audit.distance).law.status).toBe('consistent');
  });

  it('detects bearings spaced evenly inside each pack', () => {
    const audit = auditLocationSurveys(
      simulate({
        distort: (draw, { packBearing, world }) => ({
          ...draw,
          bearing: packBearing + (world * FULL_TURN) / 5,
        }),
      }),
    );
    expect(codes(audit)).toContain('pack-bearings-spread');
    expect(present(audit.packs).meanPairCosine).toBeCloseTo(-0.25, 6);
  });
});

describe('rejection', () => {
  it('attributes a distortion to rejections when they are numerous enough', () => {
    const audit = auditLocationSurveys(simulate({ accept: (draw) => draw.distance >= 40 }));
    expect(codes(audit)).toEqual(
      expect.arrayContaining(['distance-too-long', 'distance-law', 'high-rejection']),
    );
    expect(originOf(audit, 'distance-law')).toBe('rejection-possible');
    expect(Math.abs((audit.ledger.rejectedShare ?? 0) - 0.355)).toBeLessThan(0.03);
  });

  it('does not treat rejection alone as a distortion', () => {
    const thinned = simulate().map((survey) => ({
      ...survey,
      offered: survey.count * 2,
      rejected: survey.count,
    }));
    const audit = auditLocationSurveys(thinned);
    expect(audit.ledger.rejectedShare).toBe(0.5);
    expect(codes(audit)).toEqual(['high-rejection']);
    expect(audit.verdict).toBe('consistent');
  });
});

describe('whole-pack validation', () => {
  it('excludes a pack whole for each kind of fault', () => {
    const five = [1, 2, 3, 4, 5].map((step) => ({ x: 20 * step, y: 5 }));
    const fullPack: LocationSurvey = { ...valid, count: 5, newWorlds: five, offered: 5 };
    const faulty: LocationSurvey[] = [
      { ...fullPack, newWorlds: five.slice(1), offered: 4 },
      { ...valid, bidderWorlds: [] },
      { ...fullPack, newWorlds: [...five.slice(1), { x: Number.NaN, y: 0 }] },
      { ...valid, newWorlds: [{ x: 2 * MAX_ABS_COORDINATE, y: 0 }] },
      { ...valid, newWorlds: [{ x: 10, y: 10 }] },
      { ...fullPack, newWorlds: [...five.slice(1), { x: 100, y: 5 }] },
      { ...valid, newWorlds: [{ x: 0, y: 0 }] },
    ];
    const sound = simulate();
    const reference = auditLocationSurveys(sound);
    const audit = auditLocationSurveys([...sound, ...faulty]);

    expect(audit.exclusions).toEqual({
      'unsupported-count': 0,
      'count-drift': 1,
      'no-bidder-worlds': 1,
      'too-many-bidder-worlds': 0,
      'invalid-coordinate': 2,
      'overlaps-existing-world': 1,
      'coincident-new-worlds': 1,
      'zero-offset': 1,
    });
    expect(audit.usableWorlds).toBe(reference.usableWorlds);
    expect(audit.distance).toEqual(reference.distance);
    expect(audit.ledger.netCountDrift).toBe(-1);
    expect(codes(audit)).toEqual(['count-drift', 'bad-geometry']);
    expect(audit.verdict).toBe('unreliable-data');
  });

  it('counts drifts that cancel out', () => {
    const short: LocationSurvey = { ...valid, newWorlds: [], offered: 0 };
    const long: LocationSurvey = {
      ...valid,
      newWorlds: [
        { x: 30, y: 40 },
        { x: 40, y: 30 },
      ],
      offered: 2,
    };
    const { ledger } = auditLocationSurveys([short, long]);
    expect(ledger.netCountDrift).toBe(0);
    expect(ledger.driftingPacks).toBe(2);
    expect(ledger.inconsistentTallies).toBe(0);
  });

  it('reports tallies that are invalid or do not add up', () => {
    const audit = auditLocationSurveys([
      valid,
      { ...valid, offered: 3, rejected: 1 },
      { ...valid, offered: 1, rejected: 2 },
      { ...valid, offered: 1.5, rejected: 0.5 },
    ]);
    expect(audit.ledger.inconsistentTallies).toBe(3);
    expect(audit.ledger.rejectedShare).toBe(0.25);
    expect(codes(audit)).toContain('tally-drift');
  });

  it('refuses an oversized batch', () => {
    const oversized = Array.from({ length: MAX_SURVEYS + 1 }, () => valid);
    expect(() => auditLocationSurveys(oversized)).toThrow(RangeError);
  });
});

describe('report', () => {
  it('withholds statistics on a sample that is too small', () => {
    const audit = auditLocationSurveys([valid]);
    expect(audit.verdict).toBe('insufficient');
    expect(audit.distance).toBeNull();
    expect(audit.bearing).toBeNull();
    expect(audit.packs).toBeNull();
    expect(audit.territory).toEqual({ medianSquaredRadius: null, baseline: 'unknown' });
    expect(renderLocationAudit(audit)).toContain('Not assessed');
  });

  it('accepts an empty batch', () => {
    const audit = auditLocationSurveys([]);
    expect(audit.verdict).toBe('insufficient');
    expect(audit.ledger.rejectedShare).toBeNull();
  });

  it('does not reveal where the bidders are', () => {
    const audit = auditLocationSurveys(simulate({ origin: -7e8 }));
    expect(audit.verdict).toBe('consistent');
    for (const value of collectNumbers(audit)) expect(Math.abs(value)).toBeLessThan(1e6);
    expect(renderLocationAudit(audit)).not.toMatch(/\d{7,}/);
  });

  it('explains each distortion in words', () => {
    const audit = auditLocationSurveys(
      simulate({ distort: (draw) => ({ ...draw, distance: draw.distance + 15 }) }),
    );
    const text = renderLocationAudit(audit);
    expect(text).toContain('Verdict: distorted');
    expect(text).toContain('distance-too-long: Worlds land farther');
    expect(text).toContain('Check the placement arithmetic');
  });
});
