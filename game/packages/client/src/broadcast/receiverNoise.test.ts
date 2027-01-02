/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§6 | docs/DESIGN_SYSTEM_APP.md §14.15 | docs/MANUAL_PLAN.md §5/§10 | docs/OVERHAUL.md §O6.9 */
// receiverNoise.test.ts
import { describe, expect, it } from 'vitest';
import { receiverNoise } from './receiverNoise';

interface Grad {
  radial: boolean;
  c: number[];
  stops: [number, number][];
  addColorStop(o: number, css: string): void;
}

function setup(seed = 7, w = 384, h = 280) {
  const stats = { gradients: 0, fills: 0, clearCenter: 1 };
  const log: string[] = [],
    stack: number[][] = [],
    original = [1.5, 0, 0, 1.5, 7, 9];
  let m = original;
  const grad = (radial: boolean, c: number[]): Grad => {
    stats.gradients++;
    const stops: [number, number][] = [];
    return {
      radial,
      c,
      stops,
      addColorStop: (o, css) => {
        stops.push([o, Number(css.slice(css.lastIndexOf(',') + 1, -1))]);
      },
    };
  };
  const alphaAt = (g: Grad, u: number, v: number): number => {
    const [x0 = 0, y0 = 0, c2 = 0, c3 = 0, , r1 = 1] = g.c,
      dx = c2 - x0,
      dy = c3 - y0;
    const q = g.radial
      ? (Math.hypot(u, v) - c2) / (r1 - c2)
      : ((u - x0) * dx + (v - y0) * dy) / (dx * dx + dy * dy);
    let [po, pa] = g.stops[0] ?? [0, 0],
      alpha = pa;
    for (const [o, a] of g.stops) {
      if (q >= o) alpha = a;
      else if (q > po) alpha = pa + ((a - pa) * (q - po)) / (o - po);
      [po, pa] = [o, a];
    }
    return alpha;
  };
  const ctx = {
    canvas: { width: w, height: h },
    globalAlpha: 1,
    fillStyle: null as unknown,
    save(): void {
      stack.push(m);
    },
    restore(): void {
      m = stack.pop() ?? m;
    },
    setTransform(...v: number[]): void {
      m = v;
    },
    clearRect(...v: number[]): void {
      log.push(`clear ${m} ${v}`);
      stats.fills = 0;
      stats.clearCenter = 1;
    },
    fillRect(x: number, y: number, rw: number, rh: number): void {
      stats.fills++;
      log.push(`fill ${m} ${ctx.globalAlpha} ${[x, y, rw, rh]}`);
      const [a = 1, , , d = 1, e = 0, f = 0] = m,
        u = (w / 2 - e) / a,
        v = (h / 2 - f) / d;
      if (u < x || u > x + rw || v < y || v > y + rh) return;
      stats.clearCenter *= 1 - ctx.globalAlpha * alphaAt(ctx.fillStyle as Grad, u, v);
    },
    beginPath(): void {},
    moveTo(): void {},
    lineTo(): void {},
    setLineDash(d: number[]): void {
      log.push(`dash ${d}`);
    },
    stroke(): void {
      log.push('stroke');
    },
    createLinearGradient: (...c: number[]) => grad(false, c),
    createRadialGradient: (...c: number[]) => grad(true, c),
  };
  const layer = receiverNoise(ctx as unknown as CanvasRenderingContext2D, seed);
  const frame = (t: number, still = false): string => {
    log.length = 0;
    layer.tick(t, still);
    return log.join('|');
  };
  return { frame, stats, log, original, transform: () => m, depth: () => stack.length };
}

describe('receiverNoise', () => {
  it('clears the full backing store first and restores the caller transform', () => {
    const s = setup();
    s.frame(0.2);
    expect(s.log[0]).toBe('clear 1,0,0,1,0,0 0,0,384,280');
    expect(s.transform()).toBe(s.original);
    expect(s.depth()).toBe(0);
  });
  it('is deterministic per seed and independent of call history', () => {
    const a = setup(3),
      b = setup(3);
    a.frame(4);
    a.frame(0.4);
    expect(a.frame(0.2)).toBe(b.frame(0.2));
    expect(setup(4).frame(0.2)).not.toBe(b.frame(0.2));
  });
  it('is motionless in reduced motion and matches the settled picture', () => {
    const s = setup(),
      clean = s.frame(0, true);
    for (const t of [0.1, 0.25, 5, 80]) expect(s.frame(t, true)).toBe(clean);
    for (const t of [0, 0.5, 1, 2.9, -1, NaN, Infinity]) expect(s.frame(t)).toBe(clean);
  });
  it('keeps the center mostly transparent while the roll crosses it', () => {
    const s = setup();
    let peak = 0;
    for (let t = 0; t < 0.5; t += 0.002) {
      s.frame(t);
      peak = Math.max(peak, 1 - s.stats.clearCenter);
    }
    expect(peak).toBeGreaterThan(0.01);
    expect(peak).toBeLessThan(0.2);
    s.frame(1);
    expect(s.stats.clearCenter).toBe(1);
  });
  it('has rare runs, bounded draws and no new gradients', () => {
    const s = setup(),
      created = s.stats.gradients;
    let noisy = 0;
    for (let i = 0; i < 1800; i++) {
      s.frame(0.5 + i * 0.05);
      if (s.stats.fills > 4) noisy++;
      expect(s.stats.fills).toBeLessThanOrEqual(39);
    }
    expect(noisy).toBeGreaterThan(0);
    expect(noisy / 1800).toBeLessThan(0.1);
    expect(s.stats.gradients).toBe(created);
  });
  it('scales the scan pitch with the canvas', () => {
    expect(setup().frame(1)).toContain('dash 1,2');
    expect(setup(7, 768, 560).frame(1)).toContain('dash 2,4');
  });
});
