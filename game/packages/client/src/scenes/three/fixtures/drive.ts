/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { coat, paint, type Atelier as Kit, type XYZ as V } from '../atelier';

export function build(variant: number, grade: number, enhanced: boolean, a: Kit): void {
  const { pearl, frost, steel, slate, carbon, joint, black } = paint;
  const { glass, cobalt, ochre, terra, mint, amber, blue } = paint;
  const { plasma, red, lime, ice, brass } = paint;
  const kind = Math.max(0, Math.min(6, Math.floor(variant))),
    tier = Math.max(1, Math.min(3, Math.floor(grade)));
  const TAU = Math.PI * 2,
    cy = 0.36,
    sides = [-1, 1];
  // Solid of revolution along X; r1 is the radius at the +X end.
  const axial = (c: number, x: number, y: number, z: number, r0: number, len: number, r1 = r0, seg = 20) =>
    a.drum(c, [x, y, z], r0, len, r1, seg, [0, 0, -Math.PI / 2]);
  // Closed hoop in the YZ plane.
  const hoop = (c: number, x: number, y: number, z: number, r: number, tube: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const p = (i / n) * TAU,
        q = ((i + 1) / n) * TAU;
      a.beam(
        c,
        [x, y + r * Math.sin(p), z + r * Math.cos(p)],
        [x, y + r * Math.sin(q), z + r * Math.cos(q)],
        tube,
      );
    }
  };
  // Plate at polar angle t; its normal is radial and flare tips the +X end outward.
  const plate = (c: number, x: number, r: number, t: number, size: V, flare = 0) =>
    a.box(c, [x, cy + r * Math.sin(t), r * Math.cos(t)], size, [Math.PI / 2 - t, 0, flare]);
  const pipe = (c: number, r: number, pts: V[]) =>
    pts.forEach((p, i) => {
      const q = pts[i + 1];
      if (q) {
        a.beam(c, p, q, r);
        a.ball(c, q, [r * 1.15, r * 1.15, r * 1.15]);
      }
    });
  // Hollow tube-wall nozzle, yawed in XZ, with a dark throat and recessed emitter.
  const bell = (
    x: number,
    y: number,
    z: number,
    len: number,
    r0: number,
    r1: number,
    n: number,
    glow: number,
    lip: number,
    yaw = 0,
  ) => {
    const c = Math.cos(yaw),
      s = Math.sin(yaw),
      rm = r0 + (r1 - r0) * 0.66;
    const at = (t: number, r: number, g: number): V => [
      x + t * c - r * Math.cos(g) * s,
      y + r * Math.sin(g),
      z + t * s + r * Math.cos(g) * c,
    ];
    for (let i = 0; i < n; i++) {
      const g = (i / n) * TAU,
        h = ((i + 1) / n) * TAU,
        k = Math.PI / n,
        wall = coat.refractory(i % 2 ? carbon : slate);
      a.beam(wall, at(0, r0, g), at(len * 0.42, rm, g), r0 * k, rm * k);
      a.beam(wall, at(len * 0.42, rm, g), at(len, r1, g), rm * k, r1 * k);
      a.beam(lip, at(len, r1, g), at(len, r1, h), r1 * 0.065);
    }
    a.beam(black, at(len * 0.3, 0, 0), at(len * 0.42, 0, 0), rm * 0.96);
    a.lamp(glow, at(len * 0.45, 0, 0), [0.03, rm * 1.15, rm * 0.62], [0, -yaw, 0]);
    a.lamp(glow, at(len * 0.45, 0, 0), [0.034, rm * 0.62, rm * 1.15], [0, -yaw, 0]);
    a.lamp(ice, at(len * 0.48, 0, 0), [0.03, rm * 0.42, rm * 0.42], [0, -yaw, 0]);
  };
  // Shared cradle: feet land exactly on the sled at y = -0.35.
  for (const s of sides) {
    for (const x of [-0.52, 0.12]) {
      a.box(joint, [x, -0.32, s * 0.4], [0.2, 0.06, 0.18]);
      a.drum(brass, [x + 0.06, -0.28, s * 0.43], 0.022, 0.03, 0.022, 6);
      a.beam(steel, [x, -0.3, s * 0.4], [x, 0.2, s * 0.17], 0.042, 0.032);
    }
    a.beam(slate, [-0.52, -0.27, s * 0.4], [0.12, 0.08, s * 0.23], 0.022);
    a.beam(brass, [-0.52, -0.27, s * 0.4], [0.12, -0.27, s * 0.4], 0.02);
  }
  // Shared powerhead: pressure hull, stacked cooling ribs, armor and feed lines.
  const hull = [0.21, 0.17, 0.22, 0.2, 0.2, 0.18, 0.21][kind] ?? 0.2;
  axial(carbon, -0.24, cy, 0, hull, 0.84);
  axial(slate, -0.7, cy, 0, hull * 0.62, 0.12, hull);
  for (let i = 0; i < 3 + tier * 2; i++)
    axial(i % 3 ? steel : brass, -0.6 + i * 0.085, cy, 0, hull + 0.025, 0.028);
  for (let i = 0; i < 3; i++)
    plate(pearl, -0.33, hull + 0.055, Math.PI * (0.25 + i * 0.25), [0.4, 0.045, hull * 0.78]);
  for (const s of sides) {
    pipe(brass, 0.024, [
      [-0.66, 0.24, s * 0.12],
      [-0.6, 0.1, s * 0.3],
      [-0.05, 0.1, s * 0.3],
      [0.1, 0.26, s * 0.17],
    ]);
    if (tier > 1)
      for (let i = 0; i < 4; i++)
        a.box(joint, [-0.46 + i * 0.09, 0.34, s * (hull + 0.05)], [0.045, 0.14, 0.05]);
    if (tier > 2)
      pipe(cobalt, 0.018, [
        [-0.6, 0.5, s * 0.16],
        [-0.42, 0.62, s * 0.24],
        [0, 0.6, s * 0.24],
        [0.14, 0.44, s * 0.14],
      ]);
  }
  if (kind === 0) {
    // Oversized regenerative bell, turbopumps and gimbal rams
    bell(0.12, cy, 0, 0.68, 0.17, 0.48, 18, blue, brass);
    hoop(brass, 0.4, cy, 0, 0.44, 0.025, 14);
    for (const s of sides) {
      a.drum(pearl, [-0.28, 0.74, s * 0.16], 0.11, 0.24, 0.085);
      a.ball(brass, [-0.28, 0.87, s * 0.16], [0.085, 0.06, 0.085]);
      a.beam(frost, [-0.1, 0.62, s * 0.2], [0.36, 0.7, s * 0.3], 0.025);
    }
  } else if (kind === 1) {
    // V-split emergency boosters with abort mast
    for (const s of sides) {
      a.beam(pearl, [-0.46, 0.42, s * 0.09], [0.2, 0.42, s * 0.22], 0.15, 0.17);
      a.beam(terra, [-0.12, 0.42, s * 0.157], [-0.02, 0.42, s * 0.177], 0.178);
      bell(0.18, 0.42, s * 0.22, 0.52, 0.12, 0.21, 12, red, terra, s * 0.2);
    }
    a.box(terra, [-0.36, 0.7, 0], [0.26, 0.2, 0.16]);
    a.beam(frost, [-0.36, 0.78, 0], [-0.36, 0.96, 0], 0.03);
    a.lamp(red, [-0.36, 0.98, 0], [0.12, 0.08, 0.12]);
  } else if (kind === 2) {
    // Four flared steering petals with hinge rams
    bell(0.14, cy, 0, 0.42, 0.14, 0.25, 14, lime, frost);
    for (let i = 0; i < 4; i++) {
      const t = Math.PI * (0.25 + i * 0.5),
        c = Math.cos(t),
        s = Math.sin(t);
      plate(pearl, 0.42, 0.47, t, [0.5, 0.04, 0.32], 0.588);
      plate(mint, 0.55, 0.59, t, [0.13, 0.05, 0.25], 0.588);
      a.beam(brass, [-0.02, cy + s * 0.25, c * 0.25], [0.36, cy + s * 0.44, c * 0.44], 0.028);
      a.ball(joint, [0.2, cy + s * 0.31, c * 0.31], [0.055, 0.055, 0.055]);
    }
    a.box(pearl, [-0.4, 0.82, 0], [0.3, 0.4, 0.04], [0, 0, 0.18]);
  } else if (kind === 3) {
    // Freestanding gravity ring around a slim emitter
    hoop(carbon, 0.3, cy, 0, 0.5, 0.07, 18);
    hoop(plasma, 0.385, cy, 0, 0.49, 0.018, 18);
    for (let i = 0; i < 6; i++) {
      const t = (i / 6) * TAU + Math.PI / 6;
      plate(i % 2 ? brass : pearl, 0.3, 0.5, t, [0.24, 0.17, 0.15]);
      a.beam(
        frost,
        [-0.08, cy + 0.19 * Math.sin(t), 0.19 * Math.cos(t)],
        [0.28, cy + 0.44 * Math.sin(t), 0.44 * Math.cos(t)],
        0.024,
      );
    }
    bell(0.14, cy, 0, 0.44, 0.1, 0.22, 12, plasma, brass);
  } else if (kind === 4) {
    // Tall glazed navigation computer with RCS quads
    bell(0.16, 0.26, 0, 0.5, 0.12, 0.25, 14, blue, frost);
    a.box(pearl, [-0.24, 0.76, 0], [0.56, 0.32, 0.54]);
    a.box(carbon, [-0.24, 0.94, 0], [0.46, 0.06, 0.44]);
    a.box(glass, [0.05, 0.78, 0], [0.04, 0.2, 0.44]);
    a.box(glass, [-0.24, 0.78, 0.275], [0.42, 0.18, 0.03]);
    for (let i = 0; i < 4; i++) a.lamp(amber, [-0.39 + i * 0.1, 0.78, 0.294], [0.055, 0.035, 0.014]);
    for (const s of sides) {
      a.box(slate, [0.02, 0.52, s * 0.4], [0.16, 0.16, 0.16]);
      a.beam(steel, [-0.1, 0.5, s * 0.18], [0, 0.52, s * 0.36], 0.04);
      a.beam(brass, [0.09, 0.52, s * 0.4], [0.2, 0.52, s * 0.4], 0.03, 0.07);
      a.lamp(blue, [0.205, 0.52, s * 0.4], [0.012, 0.07, 0.07]);
      a.beam(brass, [0.02, 0.52, s * 0.47], [0.02, 0.52, s * 0.57], 0.03, 0.065);
    }
    a.beam(frost, [-0.42, 0.95, -0.14], [-0.42, 1.05, -0.14], 0.014);
    a.ball(glass, [-0.18, 0.97, 0], [0.12, 0.075, 0.12]);
  } else if (kind === 5) {
    // Stacked reaction coils tucked between spine rails
    for (let i = 0; i < 4; i++)
      hoop(i % 2 ? brass : cobalt, -0.46 + i * 0.17, cy, 0, 0.4 - i * 0.035, 0.05, 14);
    for (const s of sides) {
      a.box(pearl, [-0.2, 0.82, s * 0.16], [0.82, 0.1, 0.1]);
      a.beam(steel, [-0.56, 0.8, s * 0.16], [0.22, 0.5, s * 0.16], 0.03);
      a.drum(glass, [-0.42, 0.93, s * 0.16], 0.055, 0.14);
      a.lamp(plasma, [-0.1, 0.88, s * 0.16], [0.34, 0.025, 0.045]);
    }
    bell(0.14, cy, 0, 0.56, 0.13, 0.29, 14, ice, brass);
  } else {
    // Twin rear-swept plasma scoops feeding a central nozzle
    for (const s of sides) {
      const z = s * 0.36;
      a.box(carbon, [-0.18, 0.62, z], [0.5, 0.24, 0.24]);
      a.box(black, [0.09, 0.66, z], [0.06, 0.27, 0.27]);
      a.box(pearl, [0.13, 0.86, z], [0.34, 0.045, 0.36], [0, 0, 0.35]);
      a.box(pearl, [0.13, 0.5, z], [0.3, 0.04, 0.34], [0, 0, -0.25]);
      a.box(brass, [0.13, 0.68, s * 0.54], [0.28, 0.32, 0.035]);
      a.lamp(plasma, [0.125, 0.67, z], [0.016, 0.17, 0.05]);
      for (let i = 0; i < 3; i++) a.box(steel, [0.15, 0.59 + i * 0.08, z], [0.05, 0.016, 0.28]);
      a.beam(mint, [-0.4, 0.6, z], [-0.58, 0.42, s * 0.14], 0.075, 0.055);
    }
    bell(0.14, 0.24, 0, 0.58, 0.13, 0.27, 14, plasma, brass);
  }
  if (enhanced)
    for (const s of sides) {
      // Gold accumulators and amber status strips
      a.beam(ochre, [-0.46, -0.12, s * 0.46], [-0.06, -0.12, s * 0.46], 0.06);
      a.ball(brass, [-0.04, -0.12, s * 0.46], [0.06, 0.06, 0.06]);
      a.lamp(amber, [-0.26, -0.12, s * 0.522], [0.26, 0.025, 0.014]);
      a.lamp(amber, [-0.76, cy + s * 0.06, 0], [0.02, 0.03, 0.14]);
    }
}
