/** @verifies docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
import { describe, expect, it } from 'vitest';
import { detectionSpan, firstBlackout } from '../../src/services/radarInterval.js';

describe('Relative-motion sensor coverage', () => {
  it('counts a grazing point, an inclusive departure and a stationary tag only once', () => {
    expect(detectionSpan({ x: -2, y: 1 }, { x: 2, y: 1 }, 1)).toEqual([0.5, 0.5]);
    expect(detectionSpan({ x: 1, y: 0 }, { x: 2, y: 0 }, 1)).toEqual([0, 0]);
    expect(detectionSpan({ x: 1, y: 0 }, { x: 1, y: 0 }, 1)).toEqual([0, 1]);
    expect(detectionSpan({ x: 1, y: 1 }, { x: 1, y: 1 }, 1)).toBeNull();
    expect(detectionSpan({ x: -2, y: 1.00001 }, { x: 2, y: 1.00001 }, 1)).toBeNull();
  });
  it('distinguishes a perfect handoff from a single missing millisecond even on an epoch clock', () => {
    const now = Date.UTC(2026, 11, 24);
    const windows: [number, number][] = [
      [now + 65, now + 100],
      [now + 30.001, now + 64.9],
      [now, now + 30],
    ];
    expect(firstBlackout(now, now + 100, windows)).toBeNull();
    windows[0] = [now + 65.1, now + 100];
    expect(firstBlackout(now, now + 100, windows)).toBe(now + 65);
    expect(firstBlackout(now, now + 100, [])).toBe(now);
    expect(firstBlackout(now, now, [[now, now]])).toBeNull();
  });
  it('matches an independent millisecond walk for crossing, receding and moving scopes', () => {
    const base = Date.UTC(2027, 1, 1);
    let seed = 24390;
    const draw = (n: number) => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed % n;
    };
    let errors = 0,
      broken = 0,
      relayed = 0,
      full = 0;
    for (let i = 0; i < 6000; i++) {
      const length = 20 + draw(135);
      const eyes = Array.from({ length: 1 + draw(6) }, () => ({
        a: { x: draw(81) - 40, y: draw(81) - 40 },
        b: { x: draw(81) - 40, y: draw(81) - 40 },
        r: 1 + draw(40),
      }));
      let first: number | null = null;
      for (let m = 0; m <= length; m++) {
        if (
          !eyes.some(({ a, b, r }) => {
            // Compare integer distances before dividing out the common time base.
            const x = a.x * (length - m) + b.x * m,
              y = a.y * (length - m) + b.y * m;
            return x * x + y * y <= r * r * length * length;
          })
        ) {
          first = base + m;
          break;
        }
      }
      const spans: [number, number][] = [];
      for (const { a, b, r } of eyes) {
        const span = detectionSpan(a, b, r);
        if (span) spans.push([base + span[0] * length, base + span[1] * length]);
      }
      if (firstBlackout(base, base + length, spans) !== first) errors++;
      if (first !== null && first > base) broken++;
      if (first === null) {
        full++;
        if (!spans.some(([a, b]) => a === base && b === base + length)) relayed++;
      }
    }
    expect({ errors, breaks: broken > 100, full: full > 100, relays: relayed > 100 }).toEqual({
      errors: 0,
      breaks: true,
      full: true,
      relays: true,
    });
  });
});
