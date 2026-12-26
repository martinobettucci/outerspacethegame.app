/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
// tapeDrive.test.ts
import { describe, expect, it } from 'vitest';
import {
  GEOMETRY as G,
  advancePose,
  externalTangent,
  reelRadii,
  restPose,
  tapeDrive,
  tapeTangents,
  type Circle,
  type Tangent,
} from './tapeDrive';

const SAMPLES = Array.from({ length: 101 }, (_, i) => i / 100);

function expectTangent(t: Tangent, a: Circle, b: Circle): void {
  const dx = t.to.x - t.from.x;
  const dy = t.to.y - t.from.y;
  expect(Math.hypot(dx, dy)).toBeGreaterThan(0);
  expect(Math.hypot(t.from.x - a.x, t.from.y - a.y)).toBeCloseTo(a.r, 9);
  expect(Math.hypot(t.to.x - b.x, t.to.y - b.y)).toBeCloseTo(b.r, 9);
  expect(dx * (t.from.x - a.x) + dy * (t.from.y - a.y)).toBeCloseTo(0, 8);
  expect(dx * (t.to.x - b.x) + dy * (t.to.y - b.y)).toBeCloseTo(0, 8);
}

function recorder() {
  const log: string[] = [];
  const numbers: number[] = [];
  const arcRadii: number[] = [];
  const stats = { depth: 0, minDepth: 0, gradients: 0 };
  const note = (v: unknown): string => {
    if (typeof v === 'number') numbers.push(v);
    if (typeof v === 'object' && v !== null && 'id' in v) return `gradient:${String(v.id)}`;
    return String(v);
  };
  const target: Record<string, unknown> = {};
  const ctx = new Proxy(target, {
    get(_target, key) {
      const name = String(key);
      return (...args: unknown[]): unknown => {
        log.push(`${name}(${args.map(note).join(',')})`);
        if (name === 'save') stats.depth++;
        if (name === 'restore') stats.depth--;
        stats.minDepth = Math.min(stats.minDepth, stats.depth);
        if (name === 'arc') arcRadii.push(Number(args[2]));
        if (!name.startsWith('create')) return undefined;
        return {
          id: stats.gradients++,
          addColorStop: (offset: number, color: string): void => {
            numbers.push(offset);
            expect(offset).toBeGreaterThanOrEqual(0);
            expect(offset).toBeLessThanOrEqual(1);
            expect(color).not.toMatch(/NaN|undefined|Infinity/);
          },
        };
      };
    },
    set(_target, key, value: unknown) {
      log.push(`${String(key)}=${note(value)}`);
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;

  const drive = tapeDrive(ctx);
  const frame = (t: number, progress: number, running: boolean, still: boolean): string[] => {
    log.length = 0;
    drive.tick(t, progress, running, still);
    return [...log];
  };
  return { frame, numbers, arcRadii, stats };
}

describe('winding geometry', () => {
  it('keeps radii finite, bounded and area-conserving', () => {
    const total = G.hubRadius ** 2 + G.fullRadius ** 2;
    for (const p of [...SAMPLES, -1, 2, NaN, Infinity, -Infinity]) {
      const r = reelRadii(p);
      for (const v of [r.supply, r.takeup]) {
        expect(Number.isFinite(v)).toBe(true);
        expect(v).toBeGreaterThanOrEqual(G.hubRadius - 1e-9);
        expect(v).toBeLessThanOrEqual(G.fullRadius + 1e-9);
      }
      expect(r.supply ** 2 + r.takeup ** 2).toBeCloseTo(total, 8);
    }
  });

  it('keeps both strands tangent and on the outer side of the packs', () => {
    for (const p of SAMPLES) {
      const r = reelRadii(p);
      const { left, right } = tapeTangents(p);
      expectTangent(left, { ...G.supply, r: r.supply }, G.guideLeft);
      expectTangent(right, { ...G.takeup, r: r.takeup }, G.guideRight);
      expect(left.from.x).toBeLessThan(G.supply.x);
      expect(right.from.x).toBeGreaterThan(G.takeup.x);
    }
  });

  it('keeps both drive belt runs tangent', () => {
    expectTangent(externalTangent(G.pulley, G.flywheel, 1), G.pulley, G.flywheel);
    expectTangent(externalTangent(G.pulley, G.flywheel, -1), G.pulley, G.flywheel);
  });
});

describe('kinematics', () => {
  it('does not depend on frame rate when progress is linear', () => {
    const start = restPose(0.2);
    const once = advancePose(start, 10, 0.2, 0.4);
    let stepped = start;
    for (let i = 0; i < 600; i++) {
      stepped = advancePose(stepped, 1 / 60, 0.2 + (0.2 * i) / 600, 0.2 + (0.2 * (i + 1)) / 600);
    }
    expect(stepped.supply).toBeCloseTo(once.supply, 7);
    expect(stepped.takeup).toBeCloseTo(once.takeup, 7);
    expect(stepped.travel).toBeCloseTo(once.travel, 7);
  });

  it('agrees with the spiral winding angle over a full tape', () => {
    const end = restPose(1);
    const played = advancePose(restPose(0), end.travel / G.tapeSpeed, 0, 1);
    expect(played.supply).toBeCloseTo(end.supply, 8);
    expect(played.takeup).toBeCloseTo(end.takeup, 8);
  });
});

describe('tapeDrive', () => {
  it('draws a still pose that ignores time and history', () => {
    const a = recorder();
    const b = recorder();
    const expected = a.frame(0, 0.37, true, true);
    b.frame(1, 0.1, true, false);
    b.frame(2, 0.2, true, false);
    expect(b.frame(9876.5, 0.37, true, true)).toEqual(expected);
  });

  it('holds the paused pose and does not jump on resume', () => {
    const r = recorder();
    r.frame(0, 0.4, true, false);
    const lastRunning = r.frame(1.3, 0.4, true, false);
    const paused = r.frame(1.4, 0.4, false, false);
    expect(r.frame(500, 0.4, false, false)).toEqual(paused);
    expect(r.frame(900, 0.4, true, false)).toEqual(lastRunning);
  });

  it('moves with time and replays identically', () => {
    const a = recorder();
    const b = recorder();
    const first = a.frame(10, 0.5, true, false);
    const second = a.frame(10.1, 0.5, true, false);
    expect(second).not.toEqual(first);
    expect(b.frame(10, 0.5, true, false)).toEqual(first);
    expect(b.frame(10.1, 0.5, true, false)).toEqual(second);
    expect(b.frame(10.1, 0.5, true, false)).toEqual(second);
  });

  it('emits finite values, balances state and allocates no gradients per frame', () => {
    const r = recorder();
    const gradients = r.stats.gradients;
    expect(gradients).toBeGreaterThan(0);
    for (const p of [...SAMPLES, NaN]) r.frame(p * 60, p, true, false);
    r.frame(NaN, 0.5, true, false);
    r.frame(Infinity, 0.5, true, false);
    r.frame(61, 0.5, true, false);
    expect(r.numbers.every(Number.isFinite)).toBe(true);
    expect(r.arcRadii.every((v) => v >= 0)).toBe(true);
    expect(r.stats.depth).toBe(0);
    expect(r.stats.minDepth).toBe(0);
    expect(r.stats.gradients).toBe(gradients);
  });
});
