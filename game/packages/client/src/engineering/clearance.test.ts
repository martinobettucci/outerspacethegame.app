/** @verifies docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import { describe, expect, it } from 'vitest';
import { CX, CY, H, R, W, assess, clearance, project, scaleFor } from './clearance';

const zone = [{ x: 50, z: 0, radius: 20 }];
function render(x: number, z: number, range: number, zones = zone, seconds = 1, still = true): string[] {
  const log: string[] = [];
  const ctx = new Proxy(
    {},
    {
      get:
        (_t, key) =>
        (...args: unknown[]) => {
          if (key === 'arc' && Number(args[2]) < 0) throw new RangeError('negative radius');
          log.push(`${String(key)}:${args.join()}`);
          return String(key).startsWith('create') ? { addColorStop: () => undefined } : undefined;
        },
      set: (_t, key, value) => {
        log.push(`${String(key)}=${String(value)}`);
        return true;
      },
    },
  ) as unknown as CanvasRenderingContext2D;
  clearance(ctx, x, z, range, zones, seconds, still);
  return log;
}
const isRed = (log: string[]): boolean => log.some((entry) => entry.includes('rgba(255,72,56'));

describe('layout', () => {
  it('centres the world, sends +z down and maps range equally on both axes', () => {
    expect(project(0, 0, 100)).toEqual({ x: W / 2, y: H / 2 });
    expect(project(100, 0, 100).x).toBeCloseTo(CX + R);
    expect(project(0, 100, 100).y).toBeCloseTo(CY + R);
    expect(project(-250, 0, 100).x).toBeCloseTo(CX - 2.5 * R); // never clamped
    expect(CY + R).toBeLessThan(H);
  });
  it('rejects ranges that cannot define a scale', () => {
    for (const bad of [0, -1, NaN, Infinity]) expect(scaleFor(bad)).toBe(0);
  });
});
describe('assessment', () => {
  it('reports the binding margin and its contact point', () => {
    expect(assess(0, 0, 100, zone)).toEqual({ hazard: false, margin: 30, toX: 30, toZ: 0 });
    expect(assess(50, 0, 100, zone)).toMatchObject({ hazard: true, margin: -20 });
  });
  it('closes exclusion edges, includes the range edge and measures range radially', () => {
    expect(assess(30, 0, 100, zone).hazard).toBe(true);
    expect(assess(29, 0, 100, zone).hazard).toBe(false);
    expect(assess(0, 100, 100, []).hazard).toBe(false);
    expect(assess(80, 80, 100, []).hazard).toBe(true);
  });
  it('fails to hazard on unreadable input', () => {
    expect(assess(NaN, 0, 100, []).hazard).toBe(true);
    expect(assess(0, 0, 100, [{ x: 9, z: 0, radius: NaN }]).hazard).toBe(true);
  });
});
describe('render', () => {
  it('places the reticle pip at the projected offset and balances canvas state', () => {
    const log = render(50, -25, 100, []),
      p = project(50, -25, 100);
    expect(log).toContain(`arc:${p.x},${p.y},1.3,0,${Math.PI * 2}`);
    expect(log.filter((e) => e === 'save:').length).toBe(log.filter((e) => e === 'restore:').length);
  });
  it('uses red only for a hazardous selection', () => {
    expect([isRed(render(0, 0, 100)), isRed(render(50, 0, 100)), isRed(render(0, 101, 100))]).toEqual([
      false,
      true,
      true,
    ]);
  });
  it('freezes when still, moves otherwise and survives bad data', () => {
    expect(render(9, 9, 100, zone, 1)).toEqual(render(9, 9, 100, zone, 3));
    expect(render(9, 9, 100, zone, 1, false)).not.toEqual(render(9, 9, 100, zone, 3, false));
    expect(() => render(NaN, 0, 0, [{ x: 0, z: 0, radius: -5 }], NaN, false)).not.toThrow();
  });
});
