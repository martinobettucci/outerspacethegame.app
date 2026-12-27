/** @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 | docs/DAT.md §14.142 */
import { Atelier, paint, type XYZ } from '../atelier';
import { pallet, pipes, set, steelStack } from './plant';

const TIMBER = 0x8a6a45, SHEET = 0x5f7663;

/** The service yard before its machine arrives: steel, pipes and panels in
 * rows, and the machine itself in two crates. Same scale as the building on its
 * plot, y = 0 is the deck. The front of the yard is left to the crew. */
export function siteStores(climate: string) {
  const a = new Atelier(16, 3.55, climate);
  for (const z of [-0.01, 0.155]) {
    for (const x of [-0.36, -0.27, -0.18, -0.09]) steelStack(a, x, 0, z, Math.PI / 2 + 0.05 * Math.sin(40 * x + 9 * z));
    for (const x of [0.03, 0.12]) pipes(a, x, 0, z, Math.PI / 2);
    for (const x of [0.225, 0.305, 0.385]) for (const d of [-0.035, 0.035]) pallet(a, x, 0, z + d, 0.08 * Math.sin(70 * (x + z + d)), paint.pearl);
  }
  const crate = (x: number, z: number, yaw: number, [w, h, d]: XYZ) => {
    const m = set(a, x, 0, z, yaw);
    for (const e of [-1, 0, 1]) m.box(TIMBER, [e * w * 0.42, 0.008, 0], [0.018, 0.016, d * 1.04]);
    m.box(SHEET, [0, 0.016 + h / 2, 0], [w, h, d]);
    m.box(SHEET, [0, 0.018 + h, 0], [w * 0.8, 0.012, d * 0.74]);
    for (const e of [-0.28, 0.28]) {
      m.box(paint.ochre, [e * w, 0.017 + h / 2, 0], [0.007, h + 0.003, d + 0.004]);
      m.box(TIMBER, [e * w, 0.026, 0], [0.012, 0.02, d + 0.016]);
    }
  };
  crate(-0.2, -0.28, 0.05, [0.26, 0.17, 0.17]);
  crate(0.17, -0.24, -0.08, [0.3, 0.11, 0.2]);
  return a.finish('site-stores');
}
