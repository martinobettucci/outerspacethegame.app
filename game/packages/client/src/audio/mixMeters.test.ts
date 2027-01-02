/** @verifies docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
// mixMeters.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mixMeters } from './mixMeters';

interface Call {
  readonly name: string;
  readonly args: readonly unknown[];
}

const FULL_ANGLE = (42 * Math.PI) / 180;

function mockContext(scale?: number) {
  const calls: Call[] = [];
  const stops: string[] = [];
  const props = new Map<PropertyKey, unknown>();
  const gradient = {
    addColorStop: (_offset: number, color: string): void => {
      stops.push(color);
    },
  };

  const ctx = new Proxy(
    {},
    {
      get(_target, key) {
        if (props.has(key)) return props.get(key);
        if (key === 'canvas') return undefined;
        if (key === 'getTransform') {
          return scale === undefined ? undefined : () => ({ a: scale, b: 0, c: 0, d: scale, e: 0, f: 0 });
        }
        const name = String(key);
        return (...args: unknown[]) => {
          calls.push({ name, args });
          return name.startsWith('create') ? gradient : undefined;
        };
      },
      set(_target, key, value: unknown) {
        props.set(key, value);
        return true;
      },
    },
  ) as unknown as CanvasRenderingContext2D;

  return {
    ctx,
    calls,
    reset(): void {
      calls.length = 0;
      stops.length = 0;
    },
    count: (name: string): number => calls.filter((call) => call.name === name).length,
    texts: (): string[] =>
      calls.filter((call) => call.name === 'fillText').map((call) => String(call.args[0])),
    /** Only needles use rotate(): the left meter is drawn first, the right last. */
    angles(): { left: number; right: number } {
      const all = calls.filter((call) => call.name === 'rotate').map((call) => Number(call.args[0]));
      const left = all.at(0);
      const right = all.at(-1);
      if (left === undefined || right === undefined) {
        throw new Error('No needles were drawn');
      }
      return { left, right };
    },
    /** Peak opacity of the overload halo, or 0 when the lamp is dark. */
    halo: (): number =>
      stops.reduce((peak, color) => {
        const match = /^rgba\(255,64,32,([\d.]+)\)$/.exec(color);
        return Math.max(peak, Number(match?.[1] ?? 0));
      }, 0),
  };
}

function setup() {
  const mock = mockContext();
  const meters = mixMeters(mock.ctx);
  const frame = (t: number, left: number, right = left, powered = true, still = false) => {
    mock.reset();
    meters.tick(t, left, right, powered, still);
    return { ...mock.angles(), halo: mock.halo() };
  };
  const run = (from: number, to: number, db: number, powered = true, fps = 60) => {
    const frames = Math.round((to - from) * fps);
    let result = frame(from, db, db, powered);
    for (let i = 1; i <= frames; i++) {
      result = frame(from + i / fps, db, db, powered);
    }
    return result;
  };
  return { mock, frame, run };
}

const stillAngle = (db: number): number => setup().frame(0, db, db, true, true).left;

beforeEach(() => {
  vi.stubGlobal('OffscreenCanvas', undefined);
  vi.stubGlobal('document', undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('artwork', () => {
  it('draws every dB label on both meters, plus L and R, without a document', () => {
    const { mock, frame } = setup();
    frame(0, -20);
    const texts = mock.texts();
    const labels = ['-70', '-60', '-50', '-40', '-30', '-20', '-10', '-5', '0'];
    for (const label of labels) {
      expect(texts.filter((value) => value === label)).toHaveLength(2);
    }
    expect(texts.filter((value) => value === 'L')).toHaveLength(1);
    expect(texts.filter((value) => value === 'R')).toHaveLength(1);
  });

  it('balances save and restore', () => {
    const { mock, frame } = setup();
    frame(0, 0, -30);
    expect(mock.count('save')).toBe(mock.count('restore'));
  });
});

describe('still mode', () => {
  it('reads both ends of the scale exactly on the first frame', () => {
    const result = setup().frame(0, -70, 0, true, true);
    expect(result.left).toBeCloseTo(-FULL_ANGLE, 10);
    expect(result.right).toBeCloseTo(FULL_ANGLE, 10);
  });

  it('rises monotonically with level', () => {
    const angles = [-70, -65, -50, -33, -20, -12, -5, -1, 0].map(stillAngle);
    expect(angles).toEqual([...angles].sort((a, b) => a - b));
    expect(new Set(angles).size).toBe(angles.length);
  });

  it('draws identical frames as time passes', () => {
    const { mock, frame } = setup();
    frame(1, -18, -7, true, true);
    const first = [...mock.calls];
    frame(9, -18, -7, true, true);
    expect(mock.calls).toEqual(first);
  });

  it('carries over neither motion nor lamp hold', () => {
    const { frame, run } = setup();
    run(0, 0.3, 0);
    const result = frame(0.31, -20, -20, true, true);
    expect(result.left).toBeCloseTo(stillAngle(-20), 10);
    expect(result.halo).toBe(0);
  });
});

describe('ballistics', () => {
  it('starts at rest, swings through, and settles on the true reading', () => {
    const { frame, run } = setup();
    expect(frame(0, -20).left).toBeCloseTo(-FULL_ANGLE, 10);
    const moving = frame(0.05, -20).left;
    expect(moving).toBeGreaterThan(-FULL_ANGLE);
    expect(moving).toBeLessThan(stillAngle(-20));
    expect(run(0.05, 2, -20).left).toBeCloseTo(stillAngle(-20), 5);
  });

  it('deflects each channel independently', () => {
    const { frame } = setup();
    frame(0, -70, -10);
    const result = frame(0.1, -70, -10);
    expect(result.left).toBeCloseTo(-FULL_ANGLE, 10);
    expect(result.right).toBeGreaterThan(-FULL_ANGLE + 0.1);
  });

  it('releases a peak slowly', () => {
    const { run } = setup();
    run(0, 1, 0);
    expect(run(1, 1.5, -70).left).toBeGreaterThan(stillAngle(-10));
  });

  it('is independent of frame rate for a step input', () => {
    const slow = setup().run(0, 0.2, -20, true, 30);
    const fast = setup().run(0, 0.2, -20, true, 120);
    expect(slow.left).toBeCloseTo(fast.left, 6);
    expect(slow.right).toBeCloseTo(fast.right, 6);
  });

  it('stays finite with bad samples, reversed time, and long gaps', () => {
    const { frame } = setup();
    const results = [
      frame(0, Number.NaN, Number.POSITIVE_INFINITY),
      frame(5, Number.NEGATIVE_INFINITY, 12),
      frame(2, -10),
      frame(Number.NaN, -10),
      frame(1e6, -10),
    ];
    for (const { left, right } of results) {
      expect(Number.isFinite(left)).toBe(true);
      expect(Number.isFinite(right)).toBe(true);
      expect(Math.abs(left)).toBeLessThan(FULL_ANGLE * 1.05);
      expect(Math.abs(right)).toBeLessThan(FULL_ANGLE * 1.05);
    }
  });
});

describe('overload lamp and power', () => {
  it('stays dark below the overload threshold', () => {
    expect(setup().run(0, 1, -1).halo).toBe(0);
  });

  it('holds, then decays, then goes out', () => {
    const { run } = setup();
    const lit = run(0, 0.2, 0).halo;
    expect(lit).toBeGreaterThan(0.5);
    expect(run(0.2, 1.3, -70).halo).toBeCloseTo(lit, 2);
    const fading = run(1.3, 1.75, -70).halo;
    expect(fading).toBeGreaterThan(0);
    expect(fading).toBeLessThan(lit * 0.6);
    expect(run(1.75, 5, -70).halo).toBe(0);
  });

  it('returns the needle to rest and extinguishes the lamp when unpowered', () => {
    const { run } = setup();
    run(0, 1, 0);
    const result = run(1, 4, 0, false);
    expect(result.left).toBeCloseTo(-FULL_ANGLE, 5);
    expect(result.halo).toBe(0);
  });

  it('shows rest immediately when still and unpowered', () => {
    const result = setup().frame(0, 0, 0, false, true);
    expect(result.left).toBeCloseTo(-FULL_ANGLE, 10);
    expect(result.halo).toBe(0);
  });
});

describe('static cache', () => {
  it('renders the plate once, at device resolution, on an OffscreenCanvas', () => {
    const cache = mockContext();
    const sizes: number[][] = [];
    vi.stubGlobal(
      'OffscreenCanvas',
      class {
        constructor(width: number, height: number) {
          sizes.push([width, height]);
        }
        getContext(): CanvasRenderingContext2D {
          return cache.ctx;
        }
      },
    );

    const main = mockContext(2);
    const meters = mixMeters(main.ctx);
    meters.tick(0, -20, -20, true, false);
    meters.tick(0.016, -18, -22, true, false);

    expect(sizes).toEqual([[536, 168]]);
    expect(cache.texts().filter((value) => value === 'L')).toHaveLength(1);
    expect(main.texts()).toEqual([]);
    expect(main.count('drawImage')).toBe(2);
  });

  it('falls back to a document canvas', () => {
    const cache = mockContext();
    const createElement = vi.fn(() => ({
      width: 0,
      height: 0,
      getContext: () => cache.ctx,
    }));
    vi.stubGlobal('document', { createElement });

    const main = mockContext();
    const meters = mixMeters(main.ctx);
    meters.tick(0, -20, -20, true, false);
    meters.tick(0.016, -20, -20, true, false);

    expect(createElement).toHaveBeenCalledTimes(1);
    expect(cache.texts()).toContain('R');
    expect(main.count('drawImage')).toBe(2);
  });
});
