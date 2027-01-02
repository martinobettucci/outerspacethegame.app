/** @spec docs/BACKLOG.md#O1-78 | docs/DAT.md §14.96 */
/** @verifies docs/BACKLOG.md#O1-78 | docs/ANIMATION.md §18 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import { describe, expect, it } from 'vitest';
import { bend, Way } from './drive';

const loop = () => new Way({ x: 0, z: 0, yaw: Math.PI / 2 }, [{ rest: 2, tag: 'load' }, { go: 8 }, { turn: Math.PI, radius: 1.9 }, { go: 8 }, { turn: Math.PI, radius: 1.9 }], 2);
describe('the way of a machine', () => {
  it('closes: a loop ends where it began', () => {
    const { end } = loop();
    expect([end.x, end.z, end.yaw]).toEqual([expect.closeTo(0, 5), expect.closeTo(0, 5), expect.closeTo(Math.PI * 2.5, 5)]);
  });
  it('never slips sideways and gathers its speed', () => {
    const w = loop(), dt = 1 / 60;
    let v = 0;
    for (let t = dt; t < w.lap; t += dt) {
      const a = w.at(t - dt), b = w.at(t), dx = b.x - a.x, dz = b.z - a.z, yaw = (a.yaw + b.yaw) / 2, now = Math.hypot(dx, dz) / dt;
      expect(Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw))).toBeLessThan(2e-4);
      expect(Math.abs(now - v)).toBeLessThan(0.02);
      v = now;
    }
    expect(w.at(1).tag).toBe('load');
  });
  it('stops before it goes backwards, and comes back on the same line', () => {
    const out = [{ go: -5 }, { turn: Math.PI / 2, radius: 2, back: true }] as const, w = new Way({ x: 1, z: 2, yaw: 0 }, [...out, { rest: 1 }, { turn: -Math.PI / 2, radius: 2 }, { go: 5 }, { rest: 1 }], 1.5);
    expect(w.end.x).toBeCloseTo(1, 5);
    expect(w.end.z).toBeCloseTo(2, 5);
    expect(w.end.yaw).toBeCloseTo(0, 6);
    expect(w.rolled).toBeCloseTo(0, 6);
    let still = false;
    for (let t = 0; t < w.lap; t += 0.05) if (!w.at(t).moving) still = true;
    expect(still).toBe(true);
  });
  it('tells where an arc ends, before the way is drawn', () => {
    const q = bend(Math.PI / 2, 2);
    expect(q.x).toBeGreaterThan(2);
    expect(q.z).toBeCloseTo(q.x, 2);
  });
});
