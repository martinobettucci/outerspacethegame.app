/** @verifies docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import { describe, expect, it } from 'vitest';
import { BUILD, LENS, YAW, buildStation, project, stationPlan, vanishing, type Vec3 } from './stationPlan';
const view = { yaw: YAW, dx: 0, dy: 0 },
  station = buildStation();
function recorder(): { ctx: CanvasRenderingContext2D; log: string[] } {
  const log: string[] = [],
    base: Record<string, unknown> = { canvas: { width: 0, height: 0, style: {} } };
  const ctx = new Proxy(base, {
    get: (o, k) =>
      k in o
        ? o[String(k)]
        : (...a: unknown[]) => {
            log.push(`${String(k)}(${a.join()})`);
            return { addColorStop: () => undefined };
          },
    set: (o, k, v) => {
      o[String(k)] = v;
      log.push(`${String(k)}=${String(v)}`);
      return true;
    },
  });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, log };
}
describe('projection', () => {
  it('centres the origin and keeps verticals vertical', () => {
    const o = project([0, 0, 0], view);
    expect(o.x).toBeCloseTo(LENS.cx);
    expect(o.y).toBeCloseTo(LENS.cy);
    expect(project([30, 40, -20], view).x).toBeCloseTo(project([30, -9, -20], view).x);
  });
  it('converges +X and +Z on two vanishing points', () => {
    const far: Vec3[] = [
      [1e8, 5, 9],
      [7, 5, 1e8],
    ];
    vanishing(view).forEach((v, i) => {
      const q = project(far[i] ?? [0, 0, 0], view);
      expect(q.x).toBeCloseTo(v.x, 2);
      expect(q.y).toBeCloseTo(v.y, 2);
    });
  });
  it('fits every vertex inside the glass', () => {
    for (const q of station.solids.flatMap((s) => s.verts).map((v) => project(v, view)))
      expect(Math.hypot(q.x - 152, q.y - 87)).toBeLessThan(70);
  });
});
describe('structure', () => {
  it('has the designed part counts', () => {
    expect(station.solids).toHaveLength(5 + 3 * 14);
    expect(station.beacons).toHaveLength(10);
    expect(station.struts.filter((s) => s.kind === 'brass')).toHaveLength(3 * 44);
    expect(station.struts.filter((s) => s.kind === 'amber')).toHaveLength(3 * 20);
  });
  it('uses closed solids and finishes every part by progress 1', () => {
    for (const s of station.solids) expect(s.verts.length - s.edges.length + s.faces.length).toBe(2);
    for (const s of [...station.solids, ...station.struts]) expect(s.at + BUILD).toBeLessThanOrEqual(1);
  });
});
describe('tick', () => {
  const frame = (t: number, p: number, still: boolean): string => {
    const { ctx, log } = recorder();
    stationPlan(ctx).tick(t, p, still);
    return log.join('\n');
  };
  it('freezes when still, drifts when done, and draws finite text-free frames', () => {
    expect(frame(9, 1, true)).toBe(frame(0, 1, true));
    expect(frame(9, 1, false)).not.toBe(frame(0, 1, false));
    for (const p of [0, 0.5, 1, NaN])
      expect(frame(3, p, false)).not.toMatch(/NaN|Infinity|fillText|strokeText/);
  });
});
