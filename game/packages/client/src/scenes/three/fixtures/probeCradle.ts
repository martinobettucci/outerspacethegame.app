/** @spec docs/BACKLOG.md#O2-50 | docs/GEAR_CATALOG.md §1 | docs/ASSET_PIPELINE.md §10 | docs/DESIGN_SYSTEM_APP.md §14.136 */
import { coat, paint as P, type Atelier } from '../atelier';

/** Open rails, a pair of guide collars and a recoil block for each berth. */
export function build(enhanced: boolean, a: Atelier): void {
  const width = enhanced ? 1.28 : 0.76;
  const trim = enhanced ? P.brass : P.steel;
  a.box(coat.armour(P.slate), [0, -0.26, 0], [width, 0.18, 1.22]);
  for (const x of enhanced ? [-0.31, 0.31] : [0]) {
    a.box(P.steel, [x, 0.03, -0.55], [0.52, 0.42, 0.14]);
    a.drum(P.frost, [x, 0.08, -0.45], 0.16, 0.1, 0.14, 16, [Math.PI / 2, 0, 0]);
    for (const side of [-1, 1]) {
      a.box(trim, [x + side * 0.18, -0.1, 0.08], [0.08, 0.14, 1.28]);
      a.lamp(P.amber, [x + side * 0.18, -0.1, 0.73], [0.06, 0.07, 0.02]);
    }
    for (const z of [-0.28, 0.44]) {
      a.hoop(P.pearl, [x, 0.1, z], 0.23, 0.045, [0, 0, 0]);
      a.box(trim, [x, 0.33, z], [0.17, 0.07, 0.12]);
    }
  }
}
