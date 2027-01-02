/** @spec docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
import * as T from 'three';
import { Atelier, disposeTree, TAU, type XYZ } from '../atelier';

/** A support under the product, not part of the stored equipment or of its
 * catalogue still. The plate's upper face is exactly y=0. The viewer can
 * still look underneath the sample by bringing the lens below the plate. */
export function inspectionBase() {
  const b = new Atelier(16, 1.12);
  const mark = (a: number, r: number, y: number): XYZ => [Math.sin(a) * r, y, Math.cos(a) * r];
  const alloy = 0x516374,
    edge = 0x8795a0,
    rubber = 0x161e28,
    dark = 0x263645;
  b.drum(rubber, [0, -0.183, 0], 0.865, 0.115, 0.96, 80);
  b.drum(alloy, [0, -0.129, 0], 0.964, 0.025, 0.99, 80);
  b.drum(rubber, [0, -0.09, 0], 0.987, 0.055, 0.987, 80);
  b.drum(dark, [0, -0.039, 0], 1, 0.056, 0.983, 80);
  b.drum(0x2d3940, [0, -0.008, 0], 0.884, 0.016, 0.884, 80);
  b.hoop(edge, [0, -0.018, 0], 0.969, 0.006);
  b.hoop(alloy, [0, -0.011, 0], 0.903, 0.004);
  for (let n = 0; n < 80; n++) {
    const a = (TAU * n) / 80;
    const turn: XYZ = [0, a, 0];
    b.box(
      n % 5 === 0 ? 0xc2b591 : edge,
      mark(a, 0.94, -0.01),
      [n % 5 === 0 ? 0.013 : 0.006, 0.005, n % 5 === 0 ? 0.043 : 0.023],
      turn,
    );
    if (n % 5 !== 0) continue;
    b.box(dark, mark(a, 0.989, -0.082), [0.108, 0.066, 0.028], turn);
    b.box(rubber, mark(a, 0.999, -0.078), [0.098, 0.041, 0.016], turn);
    b.lamp(n % 20 === 0 ? 0xffae38 : 0x659b9b, mark(a, 1.01, -0.079), [0.061, 0.013, 0.008], turn);
    if (n % 20 === 0) {
      // Etched registration mark and a pair of alignment contacts.
      b.lamp(0xe4aa51, mark(a, 0.94, -0.005), [0.076, 0.006, 0.009], turn);
      for (const d of [-0.035, 0.035]) b.drum(edge, mark(a + d, 0.935, -0.007), 0.009, 0.008, 0.009, 6);
    }
  }
  for (let n = 0; n < 12; n++) {
    const a = (TAU * n) / 12;
    b.box(alloy, mark(a, 0.91, -0.165), [0.097, 0.049, 0.097], [0, a, 0]);
    b.box(rubber, mark(a, 0.955, -0.167), [0.064, 0.026, 0.015], [0, a, 0]);
  }
  const group = b.finish('sample-bearing');
  const returnLight = new T.PointLight(0xffbf89, 0.17, 2, 2);
  returnLight.position.set(0.56, 0.05, 0.79);
  group.add(returnLight);
  let live = true;
  return {
    group,
    pose(pitch: number, seconds: number, quiet: boolean) {
      if (!live) return;
      group.visible = pitch >= -0.048;
      returnLight.intensity = quiet ? 0.165 : 0.155 + 0.026 * Math.sin(seconds * 2.7);
    },
    dispose() {
      if (!live) return;
      live = false;
      disposeTree(group);
    },
  };
}
