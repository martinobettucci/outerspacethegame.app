/** @spec docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/DESIGN_SYSTEM_APP.md §14.238 */
/** Tarpaulins roped over the machines that wait. The shape under the cloth tells what is there. */
import * as T from 'three';
import type { Kit, V3 } from './kit';
import type { CoverShape } from './siteLooks';

/** Outline of each shape: height, then how much of the width and of the depth it takes there. The
 * last figure moves it aside, for something that leans. */
const PROFILE: Record<CoverShape, readonly (readonly [y: number, wide: number, deep: number, aside?: number])[]> = {
  block: [[0, 1.08, 1.08], [0.3, 1.02, 1.02], [0.86, 1, 1], [0.97, 0.94, 0.92], [1, 0.6, 0.6]],
  rack: [[0, 1.05, 1.1], [0.4, 1.01, 1.02], [0.92, 1, 1], [1, 0.92, 0.7]],
  tank: [[0, 1.05, 1.05], [0.4, 1, 1], [0.68, 0.94, 0.94], [0.86, 0.72, 0.72], [0.96, 0.4, 0.4], [1, 0.12, 0.12]],
  tall: [[0, 1.1, 1.1], [0.25, 0.94, 0.94], [0.6, 0.7, 0.7], [0.88, 0.52, 0.52], [1, 0.2, 0.2]],
  arm: [[0, 1.05, 1.05], [0.28, 0.9, 0.9], [0.42, 0.5, 0.52], [0.74, 0.42, 0.42, 0.14], [0.9, 0.5, 0.4, 0.3], [1, 0.2, 0.2, 0.34]],
  hull: [[0, 1.02, 1.06], [0.3, 1, 1], [0.62, 0.86, 0.8], [0.84, 0.56, 0.5, -0.06], [0.97, 0.26, 0.24, -0.1], [1, 0.1, 0.1, -0.1]],
  dish: [[0, 1.06, 1.06], [0.3, 1.02, 1.02], [0.6, 0.86, 0.86], [0.84, 0.56, 0.56], [1, 0.14, 0.14]],
};
const ROUND: readonly CoverShape[] = ['tank', 'tall', 'dish', 'hull'];
const CLOTHS = [0x6f7f86, 0x8a7f62, 0x4f6f78, 0x7c6a58] as const, AROUND = 44;

/** `at` is the middle of its foot. */
export function cover(k: Kit, shape: CoverShape, at: V3, wide: number, deep: number, high: number, seed = 0) {
  const rows = PROFILE[shape], soft = ROUND.includes(shape), positions: number[] = [];
  const point = (row: number, i: number, out = 0): [number, number, number] => {
    const [y, w, d, aside = 0] = rows[row]!, a = (i / AROUND) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    // A round thing has a round foot, a crate has blunt corners.
    const p = soft ? 1 : 0.22, sx = Math.sign(c) * Math.abs(c) ** p, sz = Math.sign(s) * Math.abs(s) ** p, fold = 1 + 0.03 * (1 - y) * Math.sin(i * (soft ? 11 : 9) * 0.571 + seed) + 0.018 * Math.sin(i * 1.7 + row * 2.1 + seed);
    return [at[0] + (sx * w * fold * wide) / 2 + aside * wide + out * c, at[1] + y * high + (row && row < rows.length - 1 ? 0.012 * Math.sin(i * 0.9 + seed + row) : 0), at[2] + (sz * d * fold * deep) / 2 + out * s];
  };
  for (let r = 1; r < rows.length; r++) for (let i = 0; i < AROUND; i++) { const [a, b, c, d] = [point(r - 1, i), point(r - 1, i + 1), point(r, i + 1), point(r, i)]; positions.push(...a, ...c, ...b, ...a, ...d, ...c); }
  const last = rows.length - 1, mid = rows[last]!, peak: V3 = [at[0] + (mid[3] ?? 0) * wide, at[1] + high * 1.01, at[2]];
  for (let i = 0; i < AROUND; i++) positions.push(...point(last, i), ...peak, ...point(last, i + 1));
  const g = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  k.add('canvas', CLOTHS[Math.abs(Math.round(seed)) % CLOTHS.length]!, g);
  // Two ropes round it, and four down to the ground.
  for (const r of [1, Math.max(2, last - 2)]) k.hose('cloth', 0xc9b27a, Array.from({ length: AROUND / 2 + 1 }, (_, i) => point(r, i * 2, 0.012)), 0.016, AROUND, 5);
  for (const i of [4, 18, 26, 40]) k.hose('cloth', 0xc9b27a, rows.map((_, r) => point(last - r, i, 0.014)), 0.014, rows.length * 3, 5);
}
