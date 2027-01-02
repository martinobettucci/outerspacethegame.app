/** @verifies docs/BACKLOG.md#O2-20 | docs/FLIGHT.md §18 | docs/GAME_BOOK.md §21/§22 | docs/ANIMATION.md §5 | docs/DESIGN_SYSTEM_APP.md §14.35 | docs/DAT.md §14.17 | docs/MANUAL_PLAN.md §10.14 | docs/AUDIO_PLAN.md §10 */
import { describe, expect, it } from 'vitest';
import { drawFlux, fluxState, phosphorGlow, sampleFlux } from './harvestTrace';
import type { Flux } from './harvestTrace';

const BASE: Flux = {
  collecting: true,
  still: false,
  flare: false,
  tint: 'cold',
  rate: 12,
  capacity: 200,
  level: 50,
  heat: 0.3,
};
const flux = (patch: Partial<Flux> = {}): Flux => ({ ...BASE, ...patch });

const TINTS: readonly Flux['tint'][] = ['cold', 'hot', 'gas'];
const ODD = [0, -0, -5, 1e-20, 1e308, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
const TIMES = [0, 0.37, -12.5, 98_765.4, 1.8e9, ...ODD];

type Call = { readonly name: string; readonly args: readonly unknown[] };

/** Records every canvas call and property write; unknown members behave as no-op methods. */
function record(width: number, height: number, t: number, input: Flux): Call[] {
  const calls: Call[] = [];
  const written = new Map<PropertyKey, unknown>();
  const gradient = {
    addColorStop: (...args: unknown[]) => void calls.push({ name: 'addColorStop', args }),
  };
  const ctx = new Proxy(
    {},
    {
      get: (_target, key) => {
        if (written.has(key)) return written.get(key);
        const name = String(key);
        return (...args: unknown[]) => {
          calls.push({ name, args });
          return name.startsWith('create') ? gradient : undefined;
        };
      },
      set: (_target, key, value: unknown) => {
        written.set(key, value);
        // Gradients are compared through their recorded stops, not their identity.
        calls.push({ name: `set ${String(key)}`, args: [value === gradient ? 'gradient' : value] });
        return true;
      },
    },
  ) as unknown as CanvasRenderingContext2D;
  drawFlux(ctx, width, height, t, input);
  return calls;
}

const count = (calls: readonly Call[], name: string): number =>
  calls.filter((c) => c.name === name).length;

function expectUnit(value: number): void {
  expect(value).toBeGreaterThanOrEqual(0);
  expect(value).toBeLessThanOrEqual(1);
}

describe('fluxState', () => {
  it('keeps every reading bounded for zero, extreme and nonfinite inputs', () => {
    for (const t of TIMES) {
      for (const value of ODD) {
        for (const patch of [{ rate: value }, { capacity: value }, { level: value }, { heat: value }]) {
          const state = fluxState(t, flux({ flare: true, ...patch }));
          for (const reading of [state.intake, state.gain, state.fill, state.heat]) expectUnit(reading);
          expect(state.phase).toBeGreaterThanOrEqual(0);
          expect(state.phase).toBeLessThan(1);
          expect(state.speed).toBeGreaterThanOrEqual(0);
          expect(state.speed).toBeLessThanOrEqual(0.6);
        }
      }
    }
  });

  it('is live only while collecting a real intake', () => {
    expect(fluxState(1, flux()).live).toBe(true);
    expect(fluxState(1, flux({ collecting: false })).live).toBe(false);
    for (const rate of [0, -3, Number.NaN, Number.POSITIVE_INFINITY]) {
      const state = fluxState(1, flux({ rate, flare: true }));
      expect(state).toMatchObject({ live: false, sweeping: false, speed: 0, gain: 0, intake: 0 });
    }
  });

  it('ties sweep speed to the intake and advances the phase at that speed', () => {
    const speeds = [0.1, 1, 10, 100, 1e4, 1e9].map((rate) => fluxState(0, flux({ rate })).speed);
    expect(speeds).toEqual([...speeds].sort((a, b) => a - b));
    expect(new Set(speeds).size).toBe(speeds.length);
    const { speed } = fluxState(0, flux());
    expect(fluxState(0, flux()).phase).toBe(0);
    expect(fluxState(1, flux()).phase).toBeCloseTo(speed, 10);
    expect(fluxState(-1, flux()).phase).toBeCloseTo(1 - speed, 10);
  });

  it('does not shift the sweep for an insignificant change of rate', () => {
    expect(fluxState(50_000, flux({ rate: 12.0001 })).phase).toBe(fluxState(50_000, flux()).phase);
  });

  it('flickers in production, shallowly and without abrupt steps', () => {
    const rest = fluxState(0, flux({ still: true })).gain;
    let low = Number.POSITIVE_INFINITY;
    let high = Number.NEGATIVE_INFINITY;
    let previous = fluxState(0, flux()).gain;
    for (let i = 1; i <= 2_200; i++) {
      const { gain } = fluxState(i / 100, flux());
      expect(Math.abs(gain - previous)).toBeLessThan(0.003);
      previous = gain;
      low = Math.min(low, gain);
      high = Math.max(high, gain);
    }
    expect(low).toBeGreaterThanOrEqual(rest * 0.96 - 1e-9);
    expect(high).toBeLessThanOrEqual(rest + 1e-9);
    expect(high - low).toBeGreaterThan(rest * 0.02);
  });

  it('freezes with reduced motion or when stopped, whatever the time', () => {
    for (const patch of [{ still: true }, { collecting: false }, { rate: 0 }]) {
      const reference = fluxState(0, flux(patch));
      for (const t of TIMES) expect(fluxState(t, flux(patch))).toEqual(reference);
    }
    expect(fluxState(9, flux({ still: true })).live).toBe(true);
  });

  it('reads the gauge exactly and withholds it when it cannot be known', () => {
    expect(fluxState(0, flux())).toMatchObject({ gauged: true, fill: 0.25 });
    expect(fluxState(0, flux({ level: 999 })).fill).toBe(1);
    expect(fluxState(0, flux({ level: -4 })).fill).toBe(0);
    for (const capacity of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(fluxState(0, flux({ capacity }))).toMatchObject({ gauged: false, fill: 0 });
    }
    expect(fluxState(0, flux({ level: Number.NaN })).gauged).toBe(false);
    expect(fluxState(0, flux({ collecting: false }))).toMatchObject({ fill: 0.25, heat: 0.3 });
  });
});

describe('sampleFlux and phosphorGlow', () => {
  it('stay within bounds for every tint, including nonfinite positions', () => {
    for (const tint of TINTS) {
      const state = fluxState(3.3, flux({ tint, flare: true, rate: 1e308 }));
      for (let i = -20; i <= 220; i++) {
        expectUnit(sampleFlux(i / 200, state));
        expectUnit(phosphorGlow(i / 200, state));
      }
      for (const x of ODD) {
        expectUnit(sampleFlux(x, state));
        expectUnit(phosphorGlow(x, state));
      }
    }
  });

  it('build with the intake, then with a flare, and lie flat when stopped', () => {
    const peak = (patch: Partial<Flux>): number => {
      const state = fluxState(0, flux({ still: true, ...patch }));
      return Math.max(...Array.from({ length: 201 }, (_, i) => sampleFlux(i / 200, state)));
    };
    for (const tint of TINTS) {
      expect(peak({ tint, rate: 100 })).toBeGreaterThan(peak({ tint, rate: 1 }));
      expect(peak({ tint, flare: true })).toBeGreaterThan(peak({ tint }));
      expect(peak({ tint, flare: true, collecting: false })).toBe(0);
    }
  });

  it('fade behind the beam and are uniform without a sweep', () => {
    const moving = { ...fluxState(0, flux()), phase: 0.5 };
    expect(phosphorGlow(0.5, moving)).toBeCloseTo(1, 10);
    expect(phosphorGlow(0.4, moving)).toBeGreaterThan(phosphorGlow(0.2, moving));
    expect(phosphorGlow(0.2, moving)).toBeGreaterThan(phosphorGlow(0.51, moving));
    for (const patch of [{ still: true }, { collecting: false }]) {
      const state = fluxState(7, flux(patch));
      expect(phosphorGlow(0.1, state)).toBe(phosphorGlow(0.9, state));
    }
  });
});

describe('drawFlux', () => {
  const sizes = [
    [190, 72],
    [420, 116],
  ] as const;

  it('issues only finite geometry, valid stops and balanced state at both size limits', () => {
    for (const [width, height] of sizes) {
      for (const t of TIMES) {
        for (const value of ODD) {
          const input = flux({ flare: true, rate: value, level: value, capacity: value, heat: value });
          for (const sample of [input, { ...input, rate: 40, capacity: 10 }]) {
            const calls = record(width, height, t, sample);
            const numbers = calls.flatMap((c) => c.args).filter((a) => typeof a === 'number');
            expect(numbers.every((n) => Number.isFinite(n))).toBe(true);
            const units = calls.filter((c) => c.name === 'addColorStop' || c.name === 'set globalAlpha');
            expect(units.every((c) => Number(c.args[0]) >= 0 && Number(c.args[0]) <= 1)).toBe(true);
            expect(count(calls, 'save')).toBe(count(calls, 'restore'));
            expect(calls.at(-1)?.name).toBe('restore');
          }
        }
      }
    }
  });

  it('leaves scaling, clearing and wording to the caller', () => {
    const names = new Set(record(300, 96, 4, flux({ flare: true })).map((c) => c.name));
    for (const name of [
      'scale',
      'setTransform',
      'resetTransform',
      'clearRect',
      'fillText',
      'strokeText',
    ]) {
      expect(names.has(name)).toBe(false);
    }
    expect(names.has('clip')).toBe(true);
  });

  it('moves in production and repeats the same picture when still or stopped', () => {
    expect(record(300, 96, 1, flux())).not.toEqual(record(300, 96, 1.5, flux()));
    for (const patch of [{ still: true }, { collecting: false }, { rate: 0 }]) {
      const input = flux(patch);
      expect(record(300, 96, 1, input)).toEqual(record(300, 96, 4321.5, input));
    }
    expect(record(300, 96, 1, flux({ still: true }))).not.toEqual(
      record(300, 96, 1, flux({ still: true, collecting: false })),
    );
  });

  it('draws nothing on an unusable surface', () => {
    for (const size of [0, -10, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(record(size, 96, 1, flux())).toEqual([]);
      expect(record(300, size, 1, flux())).toEqual([]);
    }
  });
});
