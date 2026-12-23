/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O4 | docs/ANIMATION.md §1–§4 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/OVERHAUL.md §O6.9 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { surfacing } from './surfacing';

const VERTS = 198;
const data = (root: T.Group, child: number, name = 'position'): Float32Array =>
  (root.children[child] as T.Mesh).geometry.getAttribute(name).array as Float32Array;

describe('surfacing', () => {
  it('stays finite and inside the safe plot', () => {
    let radius = 0,
      height = 0,
      finite = true;
    for (let seed = 0; seed < 12; seed++) {
      const { root, tick } = surfacing(seed * 7919 + 0.25);
      for (let t = -5; t < 45; t += 0.11) {
        tick(t, false);
        for (let m = 0; m < 2; m++) {
          const p = data(root, m);
          for (let i = 0; i < p.length; i += 3) {
            const x = p[i]!,
              y = p[i + 1]!,
              z = p[i + 2]!;
            finite = finite && Number.isFinite(x + y + z);
            radius = Math.max(radius, Math.hypot(x, z));
            height = Math.max(height, Math.abs(y));
          }
        }
      }
    }
    expect(finite).toBe(true);
    expect(radius).toBeLessThanOrEqual(0.47);
    expect(height).toBeLessThanOrEqual(0.2);
  });

  it('is mostly submerged, leaps, and reads as 8-11px at 105px per unit', () => {
    const { root, tick } = surfacing(42),
      p = data(root, 0);
    let visible = 0,
      samples = 0,
      peak = -1,
      short = Infinity,
      long = 0;
    for (let t = 0; t < 50; t += 0.05) {
      tick(t, false);
      for (let start = 0; start < p.length; start += VERTS * 3, samples++) {
        let top = -1;
        for (let i = start + 1; i < start + VERTS * 3; i += 3) top = Math.max(top, p[i]!);
        const nose = start + 4 * 3,
          fluke = start + (9 * 9 + 8) * 3;
        const pixels =
          105 *
          Math.hypot(p[nose]! - p[fluke]!, p[nose + 1]! - p[fluke + 1]!, p[nose + 2]! - p[fluke + 2]!);
        short = Math.min(short, pixels);
        long = Math.max(long, pixels);
        peak = Math.max(peak, top);
        if (top > 0.009) visible++;
      }
    }
    expect(peak).toBeGreaterThan(0.07);
    expect(visible / samples).toBeGreaterThan(0.05);
    expect(visible / samples).toBeLessThan(0.4);
    expect(short).toBeGreaterThanOrEqual(8);
    expect(long).toBeLessThanOrEqual(11);
  });

  it('depends only on seed and time, and holds one still pose', () => {
    const a = surfacing(9),
      b = surfacing(9);
    for (let t = 0; t < 20; t += 0.3) a.tick(t, false);
    a.tick(123.4, false);
    b.tick(123.4, false);
    for (let m = 0; m < 2; m++)
      for (const name of ['position', 'color'])
        expect(data(a.root, m, name)).toEqual(data(b.root, m, name));
    a.tick(1, true);
    b.tick(999, true);
    expect(data(a.root, 0)).toEqual(data(b.root, 0));
  });

  it('moves continuously through cycle seams using two fixed meshes', () => {
    const { root, tick } = surfacing(5),
      p = data(root, 0),
      previous = p.slice();
    let jump = 0;
    for (let f = 1; f < 6500; f++) {
      tick(f / 240, false);
      for (let i = 0; i < p.length; i++) jump = Math.max(jump, Math.abs(p[i]! - previous[i]!));
      previous.set(p);
    }
    expect(jump).toBeLessThan(0.01);
    expect(root.children).toHaveLength(2);
    expect(data(root, 0)).toBe(p);
  });
});
