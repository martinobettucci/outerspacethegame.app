/** @spec docs/BACKLOG.md#O2-45 | docs/GEAR_CATALOG.md §1 | docs/ASSET_PIPELINE.md §10 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 */
import { coat, paint as P, type Atelier, type XYZ as V } from '../atelier';

/** A heavy flywheel in two crossed gimbals. The enhanced model carries a
 * second counter-rotating wheel and gold bearings. */
export function build(enhanced: boolean, a: Atelier): void {
  const y = 0.33,
    tilt = 0.42,
    sides = [-1, 1];
  const bearing = enhanced ? P.brass : P.steel;
  // Yoke: two posts bolted to the sled, holding the outer ring on the x axis.
  a.drum(P.slate, [0, -0.29, 0], 0.5, 0.12, 0.44);
  a.hoop(P.brass, [0, -0.225, 0], 0.43, 0.02);
  for (const s of sides) {
    a.box(P.slate, [s * 0.74, -0.27, 0], [0.24, 0.12, 0.44]);
    for (const t of sides) a.beam(P.steel, [s * 0.76, -0.24, t * 0.17], [s * 0.77, y, 0], 0.05, 0.034);
    a.box(coat.armour(P.pearl), [s * 0.79, -0.04, 0], [0.07, 0.36, 0.2]);
    a.beam(P.carbon, [s * 0.7, y, 0], [s * 0.88, y, 0], 0.1, 0.1, false, 20);
    a.beam(bearing, [s * 0.88, y, 0], [s * 0.905, y, 0], 0.07, 0.07, false, 20);
    a.lamp(enhanced ? P.amber : P.blue, [s * 0.829, -0.02, 0], [0.012, 0.2, 0.05]);
  }
  // Outer ring turns on x, inner ring on the axis carried by the outer one.
  const rot: V = [tilt, 0, 0];
  a.hoop(P.pearl, [0, y, 0], 0.66, 0.05, rot);
  a.hoop(P.cobalt, [0, y, 0], 0.61, 0.022, rot);
  const up: V = [0, Math.cos(tilt), Math.sin(tilt)];
  const at = (d: number, x = 0): V => [x, y + up[1] * d, up[2] * d];
  for (const s of sides) a.beam(bearing, at(s * 0.68), at(s * 0.47), 0.06, 0.045, false, 16);
  a.hoop(P.brass, [0, y, 0], 0.5, 0.038, [tilt, 0.95, 0]);
  // The wheel: a thick rim, spokes and a hub, on the same tilted shaft.
  const spin: V = rot;
  a.beam(P.frost, at(-0.47), at(0.47), 0.035, 0.035, false, 16);
  for (const d of enhanced ? [-0.12, 0.12] : [0]) {
    const h = enhanced ? 0.13 : 0.18;
    a.drum(P.frost, at(d), 0.4, h, 0.4, 40, spin);
    a.drum(enhanced && d > 0 ? P.brass : P.pearl, at(d), 0.415, h * 0.5, 0.415, 40, spin);
    for (const s of sides) {
      const face = d + s * (h / 2 + 0.006);
      a.drum(P.cobalt, at(face), 0.31, 0.014, 0.31, 36, spin);
      a.drum(bearing, at(face + s * 0.018), 0.12, 0.05, 0.1, 24, spin);
      for (let i = 0; i < 6; i++) {
        const f = (i * Math.PI) / 3 + (d > 0 ? 0.5 : 0);
        const c = at(face + s * 0.012);
        const x = Math.cos(f),
          z = Math.sin(f);
        const point = (r: number): V => [x * r, c[1] - Math.sin(tilt) * z * r, c[2] + Math.cos(tilt) * z * r];
        a.beam(P.frost, point(0.1), point(0.3), 0.022, 0.016);
        a.ball(i % 3 ? P.brass : P.terra, point(0.355), [0.022, 0.022, 0.022]);
      }
    }
  }
  // Drive motor and its feed, so the wheel reads as powered.
  a.drum(P.pearl, at(0.56), 0.1, 0.14, 0.08, 20, spin);
  a.box(P.slate, [0.36, -0.2, 0.43], [0.32, 0.14, 0.2]);
  a.lamp(P.ice, [0.36, -0.17, 0.535], [0.2, 0.025, 0.012]);
  a.beam(P.joint, [0.5, -0.16, 0.4], [0.72, 0.05, 0.12], 0.018);
}
