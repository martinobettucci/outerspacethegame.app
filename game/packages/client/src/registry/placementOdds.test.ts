/** @verifies docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { describe, expect, it } from 'vitest';
import {
  CHART_UPPER_PROBABILITY,
  axisTicks,
  chartZRange,
  densityProfile,
  distanceToZ,
  isChartable,
  isValidLogNormal,
  logNormalCdf,
  logNormalMode,
  logNormalPdf,
  logNormalQuantile,
  logNormalSurvival,
  normalCdf,
  normalPdf,
  normalQuantile,
  relativeDensityAtZ,
  softAttenuation,
  zToDistance,
  type LogNormalParams,
} from './placementOdds.js';

function expectRelative(actual: number, expected: number, tolerance: number, context = ''): void {
  const error = Math.abs(actual - expected) / Math.abs(expected);
  expect(error, `${context} actual=${actual} expected=${expected}`).toBeLessThanOrEqual(tolerance);
}

const PARAMETER_SETS: readonly LogNormalParams[] = [
  { medianPc: 12, logSigma: 0.35 },
  { medianPc: 1, logSigma: 1 },
  { medianPc: 0.004, logSigma: 0.05 },
  { medianPc: 48_000, logSigma: 0.8 },
  { medianPc: 7.5, logSigma: 2 },
];

const INVALID_PARAMETERS: readonly LogNormalParams[] = [
  { medianPc: 0, logSigma: 0.5 },
  { medianPc: -3, logSigma: 0.5 },
  { medianPc: Number.NaN, logSigma: 0.5 },
  { medianPc: Number.POSITIVE_INFINITY, logSigma: 0.5 },
  { medianPc: 10, logSigma: 0 },
  { medianPc: 10, logSigma: -0.5 },
  { medianPc: 10, logSigma: Number.NaN },
  { medianPc: 10, logSigma: Number.POSITIVE_INFINITY },
];

describe('normalCdf', () => {
  it.each([
    [-10, 7.619853024160527e-24],
    [-6, 9.865876450376981e-10],
    [-5, 2.866515718791939e-7],
    [-4, 3.167124183311992e-5],
    [-3, 1.3498980316300946e-3],
    [-2, 2.2750131948179207e-2],
    [-1, 0.15865525393145705],
    [0, 0.5],
    [0.5, 0.6914624612740131],
    [1, 0.8413447460685429],
    [1.96, 0.9750021048517795],
    [2, 0.9772498680518208],
    [3, 0.9986501019683699],
  ])('matches the reference value at z = %d', (z, expected) => {
    expectRelative(normalCdf(z), expected, 1e-12);
  });

  it('handles infinities and NaN', () => {
    expect(normalCdf(Number.NEGATIVE_INFINITY)).toBe(0);
    expect(normalCdf(Number.POSITIVE_INFINITY)).toBe(1);
    expect(normalCdf(Number.NaN)).toBeNaN();
  });

  it('is symmetric and strictly increasing over 1201 points', () => {
    let previous = -1;
    for (let i = -600; i <= 600; i += 1) {
      const z = i / 100;
      const value = normalCdf(z);
      expect(value, `z=${z}`).toBeGreaterThan(previous);
      expect(Math.abs(value + normalCdf(-z) - 1), `z=${z}`).toBeLessThan(1e-14);
      previous = value;
    }
  });

  it('joins the series and the continued fraction without a step', () => {
    const h = 1e-9;
    for (const seam of [-2.5, 2.5]) {
      const rise = normalCdf(seam + h) - normalCdf(seam - h);
      expect(Math.abs(rise - 2 * h * normalPdf(seam))).toBeLessThan(2e-15);
    }
  });
});

describe('normalQuantile', () => {
  it.each([
    [1e-10, -6.361340902404056],
    [1e-9, -5.997807015007687],
    [1e-6, -4.753424308822899],
    [1e-4, -3.71901648545568],
    [0.6, 0.2533471031357997],
    [0.75, 0.6744897501960817],
    [0.8, 0.8416212335729143],
    [0.9, 1.2815515655446004],
    [0.95, 1.6448536269514722],
    [0.975, 1.959963984540054],
    [0.99, 2.3263478740408408],
    [0.995, 2.5758293035489004],
    [0.999, 3.090232306167813],
  ])('matches the reference value at p = %d', (p, expected) => {
    expectRelative(normalQuantile(p), expected, 1e-12);
  });

  it('handles the ends of the domain and rejects the outside', () => {
    expect(normalQuantile(0)).toBe(Number.NEGATIVE_INFINITY);
    expect(normalQuantile(1)).toBe(Number.POSITIVE_INFINITY);
    expect(normalQuantile(0.5)).toBe(0);
    for (const p of [-Number.EPSILON, 1 + Number.EPSILON, -1, 2, Number.NaN, Infinity]) {
      expect(normalQuantile(p), `p=${p}`).toBeNaN();
    }
  });

  it('stays finite for the smallest positive number', () => {
    const z = normalQuantile(Number.MIN_VALUE);
    expect(z).toBeLessThan(-38);
    expect(z).toBeGreaterThan(-39);
  });

  it('round-trips 999 probabilities through the CDF', () => {
    for (let i = 1; i < 1000; i += 1) {
      const p = i / 1000;
      expectRelative(normalCdf(normalQuantile(p)), p, 1e-12, `p=${p}`);
    }
  });

  it('round-trips probabilities down to 1e-250', () => {
    for (let exponent = 1; exponent <= 250; exponent += 1) {
      const p = 10 ** -exponent;
      // Rounding of z is amplified by about z^2 in the relative error of p.
      expectRelative(normalCdf(normalQuantile(p)), p, 1e-11, `p=1e-${exponent}`);
    }
  });

  it('round-trips standard scores from -30 to 3', () => {
    for (let i = -300; i <= 30; i += 1) {
      const z = i / 10;
      expect(Math.abs(normalQuantile(normalCdf(z)) - z), `z=${z}`).toBeLessThan(1e-11);
    }
  });

  it('is antisymmetric on probabilities whose complement is exact', () => {
    for (let i = 1; i < 256; i += 1) {
      const p = i / 256;
      expect(normalQuantile(p) + normalQuantile(1 - p), `p=${p}`).toBe(0);
    }
  });
});

describe('log-normal transforms', () => {
  it('accepts only finite, strictly positive parameters', () => {
    for (const params of PARAMETER_SETS) expect(isValidLogNormal(params)).toBe(true);
    for (const params of INVALID_PARAMETERS) {
      expect(isValidLogNormal(params)).toBe(false);
      expect(isChartable(params)).toBe(false);
      expect(logNormalCdf(5, params)).toBeNaN();
      expect(logNormalSurvival(5, params)).toBeNaN();
      expect(logNormalPdf(5, params)).toBeNaN();
      expect(logNormalQuantile(0.5, params)).toBeNaN();
    }
  });

  it('puts exactly half of the draws below the median', () => {
    for (const params of PARAMETER_SETS) {
      expect(logNormalQuantile(0.5, params)).toBe(params.medianPc);
      expect(logNormalCdf(params.medianPc, params)).toBe(0.5);
      expect(logNormalSurvival(params.medianPc, params)).toBe(0.5);
    }
  });

  it('reduces to the normal law for median 1 and sigma 1', () => {
    const unit: LogNormalParams = { medianPc: 1, logSigma: 1 };
    expectRelative(logNormalCdf(Math.E, unit), 0.8413447460685429, 1e-12);
    expectRelative(logNormalSurvival(Math.E, unit), 0.15865525393145705, 1e-12);
    expectRelative(logNormalPdf(1, unit), 0.3989422804014327, 1e-12);
    expectRelative(logNormalQuantile(0.75, unit), Math.exp(0.6744897501960817), 1e-12);
  });

  it('round-trips every slider percentile and keeps them ordered', () => {
    for (const params of PARAMETER_SETS) {
      let previous = 0;
      for (let percentile = 1; percentile <= 99; percentile += 1) {
        const p = percentile / 100;
        const distance = logNormalQuantile(p, params);
        const context = `m=${params.medianPc} s=${params.logSigma} p=${p}`;
        expect(distance, context).toBeGreaterThan(previous);
        expectRelative(logNormalCdf(distance, params), p, 1e-11, context);
        expectRelative(logNormalSurvival(distance, params), 1 - p, 1e-11, context);
        previous = distance;
      }
    }
  });

  it('round-trips distances through standard scores', () => {
    for (const params of PARAMETER_SETS) {
      for (let i = -40; i <= 40; i += 1) {
        const z = i / 10;
        expect(Math.abs(distanceToZ(zToDistance(z, params), params) - z)).toBeLessThan(1e-11);
      }
    }
  });

  it('handles distances at and beyond the ends of the support', () => {
    const params: LogNormalParams = { medianPc: 12, logSigma: 0.35 };
    for (const distance of [0, -1, Number.NEGATIVE_INFINITY]) {
      expect(logNormalCdf(distance, params)).toBe(0);
      expect(logNormalSurvival(distance, params)).toBe(1);
      expect(logNormalPdf(distance, params)).toBe(0);
    }
    expect(logNormalCdf(Number.POSITIVE_INFINITY, params)).toBe(1);
    expect(logNormalSurvival(Number.POSITIVE_INFINITY, params)).toBe(0);
    expect(logNormalPdf(Number.POSITIVE_INFINITY, params)).toBe(0);
    expect(logNormalCdf(Number.NaN, params)).toBeNaN();
    expect(logNormalPdf(Number.NaN, params)).toBeNaN();
    expect(logNormalQuantile(0, params)).toBe(0);
    expect(logNormalQuantile(1, params)).toBe(Number.POSITIVE_INFINITY);
    expect(logNormalQuantile(1.01, params)).toBeNaN();
  });

  it('has a density whose integral agrees with the CDF', () => {
    const intervals = 2000;
    for (const params of PARAMETER_SETS) {
      const from = logNormalQuantile(0.25, params);
      const to = logNormalQuantile(0.75, params);
      const h = (to - from) / intervals;
      let sum = logNormalPdf(from, params) + logNormalPdf(to, params);
      for (let i = 1; i < intervals; i += 1) {
        sum += (i % 2 === 1 ? 4 : 2) * logNormalPdf(from + i * h, params);
      }
      expect(Math.abs((sum * h) / 3 - 0.5)).toBeLessThan(1e-8);
    }
  });

  it('peaks at the mode', () => {
    for (const params of PARAMETER_SETS) {
      const mode = logNormalMode(params);
      const peak = logNormalPdf(mode, params);
      expect(peak).toBeGreaterThan(logNormalPdf(mode * 0.99, params));
      expect(peak).toBeGreaterThan(logNormalPdf(mode * 1.01, params));
    }
  });
});

describe('chart helpers', () => {
  it('computes relative density as density over peak density', () => {
    for (const params of PARAMETER_SETS) {
      const peak = logNormalPdf(logNormalMode(params), params);
      for (let i = -30; i <= 30; i += 1) {
        const z = i / 10;
        const direct = logNormalPdf(zToDistance(z, params), params) / peak;
        expectRelative(relativeDensityAtZ(z, params.logSigma), direct, 1e-10);
      }
    }
  });

  it('covers every slider percentile', () => {
    for (const params of PARAMETER_SETS) {
      const range = chartZRange(params);
      expect(isChartable(params)).toBe(true);
      expect(range.min).toBeLessThan(normalQuantile(0.01));
      expect(range.max).toBeGreaterThan(normalQuantile(0.99));
      expectRelative(normalCdf(range.max), CHART_UPPER_PROBABILITY, 1e-12);
    }
  });

  it('refuses a spread too large to represent', () => {
    expect(isChartable({ medianPc: 10, logSigma: 1000 })).toBe(false);
  });

  it('makes the two shaded areas meet at the selected quantile', () => {
    for (const params of PARAMETER_SETS) {
      const range = chartZRange(params);
      const z = normalQuantile(0.37);
      const near = densityProfile(params, range.min, z, 40);
      const remote = densityProfile(params, z, range.max, 40);
      expect(near).toHaveLength(41);
      expect(near.at(-1)).toEqual(remote.at(0));
      expect(near.at(-1)?.distancePc).toBe(logNormalQuantile(0.37, params));
      for (const point of [...near, ...remote]) {
        expect(point.relativeDensity).toBeGreaterThanOrEqual(0);
        expect(point.relativeDensity).toBeLessThanOrEqual(1);
      }
    }
  });

  it('attenuates smoothly to zero', () => {
    expect(softAttenuation(0)).toBe(1);
    expect(softAttenuation(0.5)).toBe(0.5625);
    expect(softAttenuation(1)).toBe(0);
    expect(softAttenuation(-1)).toBe(0);
    expect(softAttenuation(3)).toBe(0);
    // Zero slope at the edge: the value there is of second order.
    expect(softAttenuation(1 - 1e-4)).toBeLessThan(5e-8);
    for (let i = 1; i <= 100; i += 1) {
      expect(softAttenuation(i / 100)).toBeLessThan(softAttenuation((i - 1) / 100));
      expect(softAttenuation(-i / 100)).toBe(softAttenuation(i / 100));
    }
  });

  it('chooses round ticks', () => {
    expect(axisTicks(10, 5)).toEqual({ step: 2, values: [0, 2, 4, 6, 8, 10] });
    expect(axisTicks(0.7, 4)).toEqual({ step: 0.2, values: [0, 0.2, 0.4, 0.6] });
    for (const invalid of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(axisTicks(invalid, 5).values).toEqual([]);
    }
    expect(axisTicks(10, 0).values).toEqual([]);
  });

  it('never exceeds the axis or the requested number of intervals', () => {
    for (let i = 1; i <= 400; i += 1) {
      const max = 1.07 ** (i - 200);
      const { values } = axisTicks(max, 6);
      expect(values.length, `max=${max}`).toBeGreaterThanOrEqual(3);
      expect(values.length, `max=${max}`).toBeLessThanOrEqual(7);
      expect(values.at(-1), `max=${max}`).toBeLessThanOrEqual(max * (1 + 1e-8));
    }
  });
});
