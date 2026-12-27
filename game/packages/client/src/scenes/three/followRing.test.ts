/** @spec docs/BACKLOG.md#O1-98 | docs/DESIGN_SYSTEM_APP.md §14.147 */
/** @verifies docs/BACKLOG.md#O1-98 | docs/DESIGN_SYSTEM_APP.md §14.147 */
import { describe, expect, it } from 'vitest';
import { FOLLOW_MOTION, glideShare, ringFrame, ringLife } from './followRing';

describe('ring of the followed craft', () => {
  it('closes once on the craft when the following starts', () => {
    const start = ringFrame(true, 0, false)!;
    const closed = ringFrame(true, FOLLOW_MOTION.close, false)!;
    expect(start.scale).toBe(FOLLOW_MOTION.wide);
    expect(closed).toEqual({ scale: 1, alpha: 1 });
    let last = start.scale;
    for (let t = 0; t <= ringLife(true, false); t += 50) {
      const frame = ringFrame(true, t, false);
      if (!frame) break;
      expect(frame.scale).toBeLessThanOrEqual(last);
      last = frame.scale;
    }
    expect(ringFrame(true, ringLife(true, false), false)).toBeNull();
  });
  it('opens once and fades when the following stops', () => {
    expect(ringFrame(false, 0, false)).toEqual({ scale: 1, alpha: 1 });
    const late = ringFrame(false, FOLLOW_MOTION.open * 0.9, false)!;
    expect(late.scale).toBeGreaterThan(2);
    expect(late.alpha).toBeLessThan(0.3);
    expect(ringFrame(false, FOLLOW_MOTION.open, false)).toBeNull();
  });
  it('appears and disappears without moving under reduced motion', () => {
    for (const on of [true, false]) {
      expect(ringFrame(on, 0, true)).toEqual({ scale: 1, alpha: 1 });
      expect(ringFrame(on, FOLLOW_MOTION.still - 1, true)).toEqual({ scale: 1, alpha: 1 });
      expect(ringFrame(on, FOLLOW_MOTION.still, true)).toBeNull();
    }
  });
  it('glides from the place of the chart to the craft', () => {
    expect(glideShare(-20)).toBe(0);
    expect(glideShare(0)).toBe(0);
    expect(glideShare(FOLLOW_MOTION.glide / 2)).toBeGreaterThan(0.5);
    expect(glideShare(FOLLOW_MOTION.glide / 2)).toBeLessThan(1);
    expect(glideShare(FOLLOW_MOTION.glide)).toBe(1);
    expect(glideShare(FOLLOW_MOTION.glide * 3)).toBe(1);
  });
});
