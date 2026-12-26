/** @spec docs/BACKLOG.md#O2-50 | docs/GEAR_CATALOG.md §1 | docs/ASSET_PIPELINE.md §10 | docs/DESIGN_SYSTEM_APP.md §14.133 */
import { coat, paint as P, type Atelier, type XYZ as V } from '../atelier';

/** A call beacon: a lantern on a braced mast above its transmitter box. The
 * enhanced model adds a second ring of emitters and two relay whips. */
export function build(enhanced: boolean, a: Atelier): void {
  const sides = [-1, 1];
  const metal = enhanced ? P.brass : P.steel;
  a.drum(P.slate, [0, -0.29, 0], 0.55, 0.12, 0.5);
  a.hoop(P.brass, [0, -0.225, 0], 0.47, 0.02);
  a.box(coat.armour(P.pearl), [0, -0.08, 0], [0.56, 0.3, 0.46]);
  a.lamp(enhanced ? P.amber : P.blue, [0, -0.08, 0.237], [0.3, 0.05, 0.012]);
  for (const s of sides) a.box(P.slate, [s * 0.34, -0.12, 0], [0.12, 0.18, 0.3]);
  a.drum(metal, [0, 0.3, 0], 0.07, 0.48, 0.05, 16);
  for (const s of sides) a.beam(P.steel, [s * 0.26, 0.07, 0], [0, 0.4, 0], 0.024, 0.018);
  const lantern = (y: number, r: number) => {
    a.hoop(P.pearl, [0, y - 0.09, 0], r, 0.026);
    a.drum(P.frost, [0, y, 0], r * 0.72, 0.15, r * 0.72, 24);
    a.hoop(P.pearl, [0, y + 0.09, 0], r, 0.026);
    for (let i = 0; i < 6; i++) {
      const f = (i * Math.PI) / 3;
      const at = (h: number): V => [Math.cos(f) * r, y + h, Math.sin(f) * r];
      a.beam(metal, at(-0.09), at(0.09), 0.016);
      a.lamp(i % 2 ? P.ice : P.amber, [Math.cos(f) * r * 0.76, y, Math.sin(f) * r * 0.76], [0.045, 0.07, 0.045]);
    }
  };
  lantern(0.64, 0.3);
  if (enhanced) lantern(0.89, 0.2);
  const top = enhanced ? 1.02 : 0.76;
  a.beam(metal, [0, top, 0], [0, top + 0.28, 0], 0.02, 0.012);
  a.ball(P.terra, [0, top + 0.3, 0], [0.045, 0.045, 0.045]);
  if (enhanced)
    for (const s of sides) {
      a.beam(P.steel, [s * 0.2, 0.06, 0], [s * 0.56, 0.62, 0], 0.018, 0.01);
      a.ball(P.brass, [s * 0.56, 0.63, 0], [0.036, 0.036, 0.036]);
    }
}
