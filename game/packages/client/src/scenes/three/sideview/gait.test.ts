/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.233 | docs/ANIMATION.md §36 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.235 | docs/ANIMATION.md §38 */
/** @spec docs/BACKLOG.md#O1-78 | docs/DAT.md §14.96 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.232 | docs/ANIMATION.md §35 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.232 | docs/ANIMATION.md §35 */
/** @verifies docs/BACKLOG.md#O1-78 | docs/ANIMATION.md §18 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import { describe, expect, it } from 'vitest';
import { Gait, onSpiral, type Body, type Stairs } from './gait';

const DT = 1 / 30;
/** Moves a body, and reports what each foot did while it was down. */
function follow(way: (t: number) => Body, seconds: number, stairs?: Stairs) {
  const g = new Gait(way(0)), steps: { x: number; y: number; z: number; t: number }[] = [], down: { x: number; z: number }[] = g.feet.map((f) => ({ x: f.x, z: f.z }));
  let slid = 0, air = 0, reach = 0;
  for (let t = DT; t < seconds; t += DT) {
    const before = g.feet.map((f) => !f.from), b = way(t);
    g.step(b, DT, undefined, stairs);
    g.feet.forEach((f, i) => {
      if (before[i] && !f.from) slid = Math.max(slid, Math.hypot(f.x - down[i]!.x, f.z - down[i]!.z));
      down[i] = { x: f.x, z: f.z };
      reach = Math.max(reach, Math.hypot(f.x - b.x, f.z - b.z));
    });
    if (g.feet.every((f) => f.from)) air++;
    steps.push(...g.landed.map((s) => ({ ...s, t })));
  }
  return { slid, air, steps, reach, g };
}
const ease = (t: number, a: number, b: number) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };

describe('feet on the ground', () => {
  it('never slide, through a start, a walk and a stop', () => {
    const { slid, air, steps, reach, g } = follow((t) => ({ x: 8 * ease(t, 1, 8.5), y: 0, z: 0, yaw: Math.PI / 2 }), 11);
    expect(slid).toBe(0);
    expect(air).toBe(0);
    expect(reach).toBeLessThan(0.75);
    expect(steps.length).toBeGreaterThan(10);
    expect(Math.abs(g.feet[0].x - 8)).toBeLessThan(0.2);
    expect(steps.at(-1)!.t).toBeLessThan(10);
  });
  it('makes steps as long as the way done by the body', () => {
    const { steps } = follow((t) => ({ x: 0, y: 0, z: 1.25 * t, yaw: 0 }), 12), gaps = steps.slice(4, -1).map((s, i) => s.z - steps[i + 3]!.z);
    for (const d of gaps) expect(d).toBeGreaterThan(0.55);
    for (const d of gaps) expect(d).toBeLessThan(0.82);
    expect(gaps.reduce((a, b) => a + b, 0)).toBeCloseTo(steps.at(-2)!.z - steps[3]!.z, 6);
  });
  it('stops and turns aside with the body above the feet, wherever the stop falls in the step', () => {
    /** How far a body that has stopped is from the line between its feet, at the worst of forty places. */
    const worst = (known: boolean) => {
      let far = 0;
      for (let end = 4; end < 6; end += 0.05) {
        const g = new Gait({ x: 0, y: 0, z: 0, yaw: 0 }), W = 9, pace = 1.05, stop = end / pace;
        for (let t = DT, z = 0, v = 0; t < stop + 3; t += DT) {
          // The body follows its place with weight, as in a room.
          v += (W * W * (Math.min(end, pace * t) - z) - 2 * W * v) * DT; z += v * DT;
          const yaw = (Math.PI / 2) * ease(t, stop - 0.3, stop + 0.7);
          g.step({ x: 0, y: 0, z, yaw }, DT, undefined, undefined, known ? end - z : undefined);
          if (g.speed > 0.2 || t < 1) continue;
          const [a, b] = g.feet.map((f) => [f.x - Math.sin(f.yaw) * 0.1, f.z - Math.cos(f.yaw) * 0.1 - z]) as [number[], number[]], dx = b[0]! - a[0]!, dz = b[1]! - a[1]!;
          const k = Math.min(1, Math.max(0, -(a[0]! * dx + a[1]! * dz) / (dx * dx + dz * dz)));
          far = Math.max(far, Math.hypot(a[0]! + dx * k, a[1]! + dz * k));
        }
      }
      return far;
    };
    expect(worst(false)).toBeGreaterThan(0.24);
    expect(worst(true)).toBeLessThan(0.18);
  });
  it('turns on the spot with small steps', () => {
    const { slid, steps, g } = follow((t) => ({ x: 0, y: 0, z: 0, yaw: Math.PI * ease(t, 0.5, 2) }), 4.5);
    expect(slid).toBe(0);
    expect(steps.length).toBeGreaterThan(2);
    for (const f of g.feet) expect(Math.abs(f.yaw - Math.PI)).toBeLessThan(0.35);
  });
  it('stays still when the body does', () => {
    expect(follow(() => ({ x: 1, y: 0, z: 2, yaw: 1 }), 5).steps).toEqual([]);
  });
  it.each([1, -1])('puts one foot on each tread, going %i', (way) => {
    const stairs: Stairs = { x: 0, z: 0, yaw: 0, count: 12, run: 0.27, rise: 0.21 }, top = 12 * 0.27, at = (z: number): Body => ({ x: 0, y: Math.min(12, Math.max(0, z / 0.27)) * 0.21, z, yaw: way > 0 ? 0 : Math.PI });
    const { slid, steps } = follow((t) => at(way > 0 ? -1 + 0.6 * t : top + 1 - 0.6 * t), 9, stairs), on = steps.filter((s) => s.z > 0 && s.z < top);
    expect(slid).toBe(0);
    expect(on.length).toBeGreaterThanOrEqual(11);
    for (const s of on) {
      const n = Math.floor(s.z / 0.27);
      expect(s.y).toBeCloseTo((n + 1) * 0.21, 6);
      // Down a stair the foot lies near the edge: its heel clears the tread behind.
      expect(Math.abs(s.z / 0.27 - n - 0.5)).toBeLessThan(0.4);
    }
    on.slice(1).forEach((s, i) => expect(Math.abs(s.y - on[i]!.y)).toBeCloseTo(0.21, 6));
  });
  it.each([1, -1])('puts one foot on each tread of a spiral stair and on its landings, going %i', (way) => {
    const r = 0.82, run = (2 * Math.PI * r) / 16, floors = [0, 2.7, 5.7, 8.7], stairs: Stairs = { x: 3, z: -4, yaw: 0.4, count: 47, run, rise: 0.18, bend: { r, way: -1, lap: 16, floors } };
    const units = 47, at = (u: number): Body => { const p = onSpiral(stairs, u); return { x: p.x, y: p.y, z: p.z, yaw: way > 0 ? p.yaw : p.yaw + Math.PI }; };
    const { slid, air, steps } = follow((t) => at(way > 0 ? Math.min(units, 0.55 * t / run) : Math.max(0, units - 0.55 * t / run)), units * run / 0.55 + 1, stairs);
    expect(slid).toBe(0); expect(air).toBe(0);
    const c = onSpiral.centre(stairs), heights = Array.from({ length: units }, (_, t) => { const s = Math.floor(t / 16); return floors[s]! + Math.min(15, t % 16 + 1) * (floors[s + 1]! - floors[s]!) / 15; });
    // Every tread is met once by one foot, at its own height, and no foot leaves the flight.
    const ys = new Set(steps.map((s) => s.y.toFixed(4)));
    for (const h of heights.slice(1, -1)) expect(ys.has(h.toFixed(4)), `tread at ${h}`).toBe(true);
    for (const s of steps) { const d = Math.hypot(s.x - c.x, s.z - c.z); expect(d).toBeGreaterThan(0.55); expect(d).toBeLessThan(1.1); }
    steps.slice(1).forEach((s, i) => expect(Math.abs(s.y - steps[i]!.y)).toBeLessThan(0.21));
    // From above, each foot lies inside its tread.
    for (const s of steps) {
      const all = heights.flatMap((h, t) => (Math.abs(h - s.y) < 1e-6 ? [t] : []));
      // A landing is wider than one tread.
      if (all.length !== 1 || s.y === floors.at(-1)) continue;
      const mid = onSpiral(stairs, all[0]! + 0.5), a = Math.atan2(s.x - c.x, s.z - c.z), b = Math.atan2(mid.x - c.x, mid.z - c.z);
      expect(Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))).toBeLessThan((0.42 * 2 * Math.PI) / 16);
    }
  });
  it('keeps the feet on the ground of whoever walks below what the stairs lead to', () => {
    const stairs: Stairs = { x: 0, z: 0, yaw: 0, count: 12, run: 0.27, rise: 0.21 };
    // Past the head of the stairs, far to their side.
    const { steps } = follow((t) => ({ x: 6, y: 0, z: 3 + t, yaw: 0 }), 6, stairs);
    expect(steps.length).toBeGreaterThan(6);
    for (const s of steps) expect(s.y).toBe(0);
  });
  it('stays on the upper floor beside its flight, and on the lower one at its foot', () => {
    // The upper floor goes on along the flight and past its head: nobody there is put down to the floor below.
    const stairs: Stairs = { x: 0, z: 0, yaw: 0, count: 12, run: 0.27, rise: 0.21, y: 2 }, high = 2 + 12 * 0.21;
    for (const [floor, z0] of [[high, 4.5], [high, 1.5], [2, -1.5]] as const) for (const way of [1, -1]) {
      const { slid, steps } = follow((t) => ({ x: way * (0.9 + 0.7 * t), y: floor, z: z0, yaw: (way * Math.PI) / 2 }), 5, stairs);
      expect(slid).toBe(0); expect(steps.length).toBeGreaterThan(4);
      for (const s of steps) expect(s.y, `${way} at ${z0}`).toBeCloseTo(floor, 6);
    }
  });
});
