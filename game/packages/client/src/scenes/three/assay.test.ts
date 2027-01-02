/** @verifies docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
import { describe, expect, it } from 'vitest';
import {
  ASSAY_DURATION_SECONDS,
  CRANK_PERIOD_SECONDS,
  LAMP_LIT_COLOR,
  MAX_DELIVERY_PIPS,
  assayFraction,
  assayLayout,
  assayMotion,
  crystalAt,
  cyclePhase,
  deliveryPips,
  needleAngle,
  needleTip,
  paintAssay,
} from './assay';
import type { Assay, AssayLayout } from './assay';

type Command = { name: string; args: unknown[] };
type Props = Record<string, unknown>;

const HOST_PROPS: Props = {
  fillStyle: '#123456',
  strokeStyle: '#654321',
  lineWidth: 7,
  lineCap: 'square',
  lineJoin: 'bevel',
  shadowBlur: 3,
  shadowColor: '#ff0000',
  globalAlpha: 0.5,
  globalCompositeOperation: 'multiply',
};

/** Records every call and assignment, and models save/restore of properties. */
function recorder(failAt = Number.POSITIVE_INFINITY) {
  let props: Props = { ...HOST_PROPS };
  let failed = false;
  const stack: Props[] = [];
  const log: Command[] = [];

  const call = (name: string, args: unknown[]): unknown => {
    log.push({ name, args });
    if (name === 'save') {
      stack.push({ ...props });
      return undefined;
    }
    if (name === 'restore') {
      const previous = stack.pop();
      if (previous === undefined) throw new Error('restore without save');
      props = previous;
      return undefined;
    }
    if (!failed && log.length >= failAt) {
      failed = true;
      throw new Error('canvas failure');
    }
    if (name === 'createLinearGradient' || name === 'createRadialGradient') {
      return {
        addColorStop: (offset: number, color: string) => call('addColorStop', [offset, color]),
      };
    }
    return undefined;
  };

  const ctx = new Proxy({}, {
    get(_target, key) {
      if (typeof key !== 'string') return undefined;
      if (key in props) return props[key];
      return (...args: unknown[]) => call(key, args);
    },
    set(_target, key, value: unknown) {
      const name = String(key);
      props[name] = value;
      log.push({ name: `set:${name}`, args: [typeof value === 'object' ? 'gradient' : value] });
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;

  return { ctx, log, depth: () => stack.length, props: () => props };
}

const BASE: Assay = {
  seconds: 100,
  fraction: 0.4,
  reduced: false,
  running: true,
  adapted: true,
  delivered: 3,
  target: 8,
};

function render(overrides: Partial<Assay> = {}, w = 480, h = 100): Command[] {
  const { ctx, log } = recorder();
  paintAssay(ctx, w, h, { ...BASE, ...overrides });
  return log;
}

function layoutFor(w: number, h: number): AssayLayout {
  const layout = assayLayout(w, h);
  if (layout === null) throw new Error('expected a drawable size');
  return layout;
}

const SIZES: readonly (readonly [number, number])[] = [
  [255, 66],
  [380, 100],
  [720, 144],
  [120, 300],
  [4000, 20],
];

describe('timing', () => {
  it('maps six hours linearly onto the fraction', () => {
    expect(ASSAY_DURATION_SECONDS).toBe(21600);
    expect(assayFraction(0)).toBe(0);
    expect(assayFraction(10800)).toBe(0.5);
    expect(assayFraction(21600)).toBe(1);
  });

  it('bounds elapsed time outside the extraction', () => {
    expect(assayFraction(-5)).toBe(0);
    expect(assayFraction(1e9)).toBe(1);
    expect(assayFraction(Number.NaN)).toBe(0);
  });

  it('keeps cycle phases in [0, 1) for any clock', () => {
    expect(cyclePhase(5, 4)).toBeCloseTo(0.25);
    expect(cyclePhase(-1, 4)).toBeCloseTo(0.75);
    for (const seconds of [-1e-20, 1.8e9, 1e300, -1e300, Number.NaN, Number.POSITIVE_INFINITY]) {
      const phase = cyclePhase(seconds, 2.4);
      expect(phase).toBeGreaterThanOrEqual(0);
      expect(phase).toBeLessThan(1);
    }
  });

  it('repeats the machinery cycle and opposes the valves', () => {
    const quarter = CRANK_PERIOD_SECONDS / 4;
    const a = assayMotion({ seconds: quarter, reduced: false, running: true });
    const b = assayMotion({ seconds: quarter + CRANK_PERIOD_SECONDS, reduced: false, running: true });
    expect(a.crank).toBeCloseTo(Math.PI / 2);
    expect(b.crank).toBeCloseTo(a.crank);
    expect(a.upperValve).toBeCloseTo(1);
    expect(a.lowerValve).toBeCloseTo(0.45);
  });

  it('parks the machinery with closed valves when stopped', () => {
    const early = assayMotion({ seconds: 1, reduced: false, running: false });
    const late = assayMotion({ seconds: 2, reduced: false, running: false });
    expect(late.crank).toBe(early.crank);
    expect(early).toMatchObject({ upperValve: 0, lowerValve: 0, flowing: false });
  });

  it('ignores the clock in reduced mode', () => {
    expect(assayMotion({ seconds: 1, reduced: true, running: true }))
      .toEqual(assayMotion({ seconds: 98765.4, reduced: true, running: true }));
  });

  it('places crystals from absolute time alone, inside the apparatus', () => {
    const layout = layoutFor(480, 100);
    for (let i = 0; i < layout.crystals; i += 1) {
      for (const clock of [0, 7.3, 21600, 1.8e9]) {
        const crystal = crystalAt(layout, i, clock);
        expect(crystalAt(layout, i, clock)).toEqual(crystal);
        expect(crystal.x).toBeGreaterThanOrEqual(22);
        expect(crystal.x).toBeLessThan(layout.tankRight);
        expect(crystal.y).toBeGreaterThan(14);
        expect(crystal.y).toBeLessThan(86);
        expect(crystal.size).toBeGreaterThanOrEqual(0);
      }
    }
  });
});

describe('needle', () => {
  it('sweeps 270 degrees in exact proportion to the fraction', () => {
    expect(needleAngle(0)).toBeCloseTo(Math.PI * 0.75, 12);
    expect(needleAngle(0.5)).toBeCloseTo(Math.PI * 1.5, 12);
    expect(needleAngle(1)).toBeCloseTo(Math.PI * 2.25, 12);
    for (const fraction of [0.013, 0.25, 0.731, 0.999]) {
      const share = (needleAngle(fraction) - needleAngle(0)) / (needleAngle(1) - needleAngle(0));
      expect(share).toBeCloseTo(fraction, 12);
    }
  });

  it('stays on the scale for invalid values', () => {
    expect(needleAngle(-2)).toBe(needleAngle(0));
    expect(needleAngle(3)).toBe(needleAngle(1));
    expect(needleAngle(Number.NaN)).toBe(needleAngle(0));
    expect(needleAngle(Number.POSITIVE_INFINITY)).toBe(needleAngle(0));
  });

  it('is drawn at its exact position, whatever the clock says', () => {
    const layout = layoutFor(480, 100);
    for (const fraction of [0, 0.37, 1]) {
      const tip = needleTip(layout, fraction);
      for (const seconds of [0, 0.6, 1234.5]) {
        const drawn = render({ fraction, seconds }).some(
          ({ name, args }) => name === 'moveTo' && args[0] === tip.x && args[1] === tip.y,
        );
        expect(drawn).toBe(true);
      }
    }
  });
});

describe('delivery pips', () => {
  it('uses one pip per unit for small whole targets', () => {
    expect(deliveryPips(3, 7)).toEqual({ count: 7, filled: 3 });
    expect(deliveryPips(9, 7)).toEqual({ count: 7, filled: 7 });
  });

  it('becomes proportional for large targets and never completes early', () => {
    expect(deliveryPips(250, 500)).toEqual({ count: MAX_DELIVERY_PIPS, filled: 6 });
    expect(deliveryPips(499, 500).filled).toBeLessThan(MAX_DELIVERY_PIPS);
    expect(deliveryPips(500, 500).filled).toBe(MAX_DELIVERY_PIPS);
  });

  it('treats unusable amounts as empty', () => {
    expect(deliveryPips(3, 0)).toEqual({ count: 0, filled: 0 });
    expect(deliveryPips(3, Number.NaN)).toEqual({ count: 0, filled: 0 });
    expect(deliveryPips(3, Number.POSITIVE_INFINITY)).toEqual({ count: 0, filled: 0 });
    expect(deliveryPips(Number.NaN, 5)).toEqual({ count: 5, filled: 0 });
    expect(deliveryPips(-3, 5)).toEqual({ count: 5, filled: 0 });
  });
});

describe('layout', () => {
  it.each(SIZES)('keeps the parts in order and inside at %d×%d', (w, h) => {
    const layout = layoutFor(w, h);
    expect(layout.width * layout.scale).toBeCloseTo(w);
    expect(layout.height * layout.scale).toBeCloseTo(h);
    expect(layout.offsetY).toBeGreaterThanOrEqual(-1e-9);
    expect(layout.tankRight - layout.tankLeft).toBeGreaterThan(100);
    expect(layout.pumpX).toBeGreaterThan(layout.tankRight);
    expect(layout.dialX + 36).toBeLessThan(layout.width);
  });
});

describe('paintAssay', () => {
  it('restores the host state and balances save with restore', () => {
    const { ctx, log, depth, props } = recorder();
    paintAssay(ctx, 480, 100, BASE);
    expect(log[0]?.name).toBe('save');
    expect(log[log.length - 1]?.name).toBe('restore');
    expect(depth()).toBe(0);
    expect(props()).toEqual(HOST_PROPS);
  });

  it.each([20, 150, 400])('restores the host state if the canvas throws at command %d', (failAt) => {
    const { ctx, depth, props } = recorder(failAt);
    expect(() => paintAssay(ctx, 480, 100, BASE)).toThrow('canvas failure');
    expect(depth()).toBe(0);
    expect(props()).toEqual(HOST_PROPS);
  });

  it('leaves the host opacity untouched', () => {
    expect(render().some(({ name }) => name === 'set:globalAlpha')).toBe(false);
  });

  it.each(SIZES)('emits valid and bounded commands at %d×%d', (w, h) => {
    const log = render({}, w, h);
    expect(log.length).toBeLessThan(2500);
    for (const { name, args } of log) {
      for (const arg of args) {
        if (typeof arg === 'number') expect(Number.isFinite(arg)).toBe(true);
      }
      if (name === 'arc') expect(args[2]).toBeGreaterThanOrEqual(0);
      if (name === 'addColorStop') {
        expect(args[0]).toBeGreaterThanOrEqual(0);
        expect(args[0]).toBeLessThanOrEqual(1);
      }
    }
  });

  it('draws neither text nor images', () => {
    const names = new Set(render({ adapted: false }).map(({ name }) => name));
    for (const forbidden of ['fillText', 'strokeText', 'measureText', 'drawImage']) {
      expect(names.has(forbidden)).toBe(false);
    }
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    'reads %d in every numerical field as empty',
    (value) => {
      const broken = render({ seconds: value, fraction: value, delivered: value, target: value });
      expect(broken).toEqual(render({ seconds: 0, fraction: 0, delivered: 0, target: 0 }));
    },
  );

  it.each([[0, 100], [100, 0], [-5, 100], [Number.NaN, 100], [100, Number.POSITIVE_INFINITY]])(
    'draws nothing at the unusable size %d×%d',
    (w, h) => {
      expect(render({}, w, h)).toEqual([]);
    },
  );

  it('is deterministic, animated when running and still in reduced mode', () => {
    expect(render()).toEqual(render());
    expect(render({ seconds: 100 })).not.toEqual(render({ seconds: 100.5 }));
    expect(render({ reduced: true, seconds: 100 })).toEqual(render({ reduced: true, seconds: 9999 }));
  });

  it('still shows progress and running state in reduced mode', () => {
    const still = render({ reduced: true });
    expect(render({ reduced: true, fraction: 0.8 })).not.toEqual(still);
    expect(render({ reduced: true, running: false })).not.toEqual(still);
  });

  it('lights the warning lamp steadily, only when unadapted', () => {
    const lamp = (seconds: number, adapted: boolean): Command[] => {
      const log = render({ seconds, adapted });
      const index = log.findIndex(
        ({ name, args }) => name === 'addColorStop' && args[1] === LAMP_LIT_COLOR,
      );
      return index < 0 ? [] : log.slice(index - 2, index + 12);
    };
    const reference = lamp(0, false);
    expect(reference.length).toBeGreaterThan(0);
    for (let step = 1; step <= 20; step += 1) {
      expect(lamp(step * 0.17, false)).toEqual(reference);
      expect(lamp(step * 0.17, true)).toEqual([]);
    }
  });
});
