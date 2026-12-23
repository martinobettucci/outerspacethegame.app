/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { paint, type Atelier as Kit, type XYZ as V } from '../atelier';

export function build(variant: number, grade: number, enhanced: boolean, a: Kit): void {
  void enhanced;
  const { pearl, frost, steel, slate, carbon } = paint;
  const { joint, glass, cobalt, ochre, terra } = paint;
  const { mint, red, lime, ice, brass } = paint;
  const n = Math.max(1, Math.min(3, Math.floor(grade)));
  const alongX: V = [0, 0, Math.PI / 2],
    alongZ: V = [Math.PI / 2, 0, 0];

  // Bolted runners and cross-members rest directly on the sled at y = -.35
  for (const s of [-1, 1]) {
    a.box(slate, [0, -0.31, s * 0.36], [1.6, 0.08, 0.1]);
    a.box(carbon, [s * 0.55, -0.31, 0], [0.1, 0.08, 1.12]);
    for (const e of [-1, 1]) a.drum(brass, [s * 0.78, -0.262, e * 0.36], 0.018, 0.02, 0.018, 6);
  }

  if (variant === 0) {
    const web = n === 1 ? lime : n === 2 ? ochre : red;
    const cx = -0.2,
      cz = -0.08;
    // Barrel-lidded steel lunchbox, end frames, cargo webbing
    const hoop = (color: number, x: number, w: number, grow: number) => {
      a.box(color, [x, 0.07, cz], [w, 0.68, 0.7 + grow * 2]);
      a.drum(color, [x, 0.41, cz], 0.345 + grow, w, 0.345 + grow, 28, alongX);
    };
    hoop(carbon, cx, 1.12, 0);
    for (const s of [-1, 1]) {
      hoop(slate, cx + s * 0.54, 0.06, 0.012);
      hoop(web, cx + s * 0.4, 0.075, 0.022);
      a.box(brass, [cx + s * 0.4, 0.36, 0.3], [0.12, 0.11, 0.035]);
      a.box(joint, [cx + s * 0.4, 0.36, 0.32], [0.07, 0.035, 0.012]);
      a.beam(steel, [cx + s * 0.2, 0.73, cz], [cx + s * 0.2, 0.92, cz], 0.025);
      a.ball(brass, [cx + s * 0.2, 0.92, cz], [0.045, 0.045, 0.045]);
    }
    a.beam(joint, [cx - 0.2, 0.92, cz], [cx + 0.2, 0.92, cz], 0.035);
    for (let i = 0; i < n; i++)
      a.drum(steel, [cx + (i - (n - 1) / 2) * 0.19, 0.41, cz], 0.354, 0.03, 0.354, 28, alongX);

    // Leaf badge: angled blades growing from a tapered midrib
    const cy = 0.14,
      tilt = -0.45,
      lean = 0.7;
    a.drum(brass, [cx, cy, 0.275], 0.255, 0.04, 0.255, 32, alongZ);
    a.drum(joint, [cx, cy, 0.275], 0.23, 0.05, 0.23, 32, alongZ);
    const leafAt = (u: number, v: number, z: number): V => [
      cx + u * Math.cos(tilt) - v * Math.sin(tilt),
      cy + u * Math.sin(tilt) + v * Math.cos(tilt),
      z,
    ];
    for (let i = 0; i < 6; i++) {
      const len = 0.15 * Math.sin(0.5 + i * 0.42),
        v = -0.14 + i * 0.045;
      for (const s of [-1, 1])
        a.box(
          lime,
          leafAt((s * Math.cos(lean) * len) / 2, v + (Math.sin(lean) * len) / 2, 0.305),
          [len, 0.031, 0.03],
          [0, 0, tilt + s * lean],
        );
    }
    a.beam(pearl, leafAt(0, -0.21, 0.318), leafAt(0, 0.17, 0.318), 0.014, 0.003);

    // Open drink rack: one can per grade
    a.box(slate, [0.6, -0.24, 0], [0.44, 0.06, 0.96]);
    for (const s of [-1, 1]) {
      a.beam(steel, [0.8, -0.22, s * 0.46], [0.8, 0.16, s * 0.46], 0.018);
      a.beam(steel, [0.42, -0.22, s * 0.46], [0.42, 0.16, s * 0.46], 0.018);
      a.beam(steel, [0.42, 0.14, s * 0.46], [0.8, 0.14, s * 0.46], 0.014);
      a.beam(brass, [0.8, 0.02 + s * 0.12, -0.46], [0.8, 0.02 + s * 0.12, 0.46], 0.014);
    }
    for (let i = 0; i < n; i++) {
      const z = (i - (n - 1) / 2) * 0.3;
      a.drum(pearl, [0.61, 0.04, z], 0.135, 0.5, 0.135, 24);
      a.drum(cobalt, [0.61, 0.06, z], 0.138, 0.22, 0.138, 24);
      a.drum(web, [0.61, 0.225, z], 0.142, 0.05, 0.142, 24);
      a.drum(frost, [0.61, 0.31, z], 0.135, 0.04, 0.112, 24);
      a.drum(steel, [0.61, 0.335, z], 0.1, 0.012, 0.1, 20);
      a.box(brass, [0.63, 0.347, z], [0.09, 0.012, 0.04]);
    }
    if (n > 1) {
      a.beam(brass, [0.41, -0.2, -0.36], [0.41, 0.5, -0.36], 0.022);
      a.beam(brass, [0.41, 0.5, -0.36], [0.28, 0.5, -0.3], 0.022);
    }

    // Tilted tray of foil meal bars, each with its own band
    a.box(slate, [cx, -0.275, 0.44], [1.14, 0.04, 0.3]);
    a.box(steel, [cx, -0.255, 0.585], [1.14, 0.07, 0.02]);
    a.box(carbon, [cx, -0.225, 0.36], [1.1, 0.06, 0.06]);
    const bars = 3 + n,
      pitch: V = [0.25, 0, 0];
    for (let i = 0; i < bars; i++) {
      const x = cx + (i - (bars - 1) / 2) * 0.18;
      a.box(i % 2 ? brass : pearl, [x, -0.18, 0.44], [0.14, 0.07, 0.22], pitch);
      a.box(frost, [x, -0.18, 0.44], [0.12, 0.018, 0.265], pitch);
      a.box(web, [x, -0.18, 0.44], [0.148, 0.078, 0.065], pitch);
    }
  } else {
    // Pearl first aid case with bumpers, handle and latches
    const cx = -0.18,
      cy = 0.09,
      cz = 0.12;
    a.box(pearl, [cx, cy, cz], [1.16, 0.72, 0.42]);
    for (const s of [-1, 1]) {
      for (const e of [-1, 1])
        a.drum(slate, [cx + s * 0.56, cy + e * 0.33, cz], 0.06, 0.46, 0.06, 16, alongZ);
      a.beam(steel, [cx + s * 0.2, 0.44, cz], [cx + s * 0.2, 0.58, cz], 0.025);
      a.box(brass, [-0.62, cy + s * 0.17, 0.34], [0.13, 0.1, 0.035]);
      a.box(joint, [-0.62, cy + s * 0.17, 0.362], [0.08, 0.03, 0.012]);
    }
    a.beam(joint, [cx - 0.22, 0.58, cz], [cx + 0.22, 0.58, cz], 0.035);
    a.drum(frost, [cx, cy, 0.33], 0.295, 0.04, 0.295, 36, alongZ);
    a.drum(pearl, [cx, cy, 0.335], 0.272, 0.05, 0.272, 36, alongZ);
    a.box(mint, [cx, cy, 0.365], [0.46, 0.16, 0.05]);
    a.box(mint, [cx, cy, 0.365], [0.16, 0.46, 0.05]);

    // Rear vial rack: three sockets, populated by grade
    const tz = -0.36;
    a.box(slate, [0.16, -0.2, tz], [1.16, 0.14, 0.34]);
    a.box(steel, [-0.02, 0.5, tz], [0.8, 0.05, 0.3]);
    for (const x of [-0.39, 0.35]) a.beam(steel, [x, -0.14, -0.47], [x, 0.5, -0.47], 0.022);
    for (const x of [-0.24, 0.16]) a.drum(joint, [x, 0.53, tz], 0.135, 0.06, 0.135, 24);
    a.drum(brass, [0.56, -0.1, tz], 0.135, 0.06, 0.135, 24);
    a.beam(slate, [0.465, -0.13, -0.455], [0.465, 0.92, -0.455], 0.022);

    for (let i = 0; i < n; i++) {
      const x = 0.56 - i * 0.4;
      a.box(brass, [0.15 + i * 0.07, cy, cz], [0.04, 0.75, 0.45]); // reinforcing stripe
      a.beam(frost, [-0.3 + i * 0.2, 0.5, -0.22], [-0.3 + i * 0.2, 0.43, -0.04], 0.016);
      a.drum(brass, [x, 0.93, tz], 0.125, 0.1, 0.115, 24);
      a.drum(joint, [x, 1, tz], 0.05, 0.05, 0.04, 16);
      if (i === 0) {
        // Cutaway vial: rear glass staves only, opening faces the camera
        for (let k = 0; k < 7; k++) {
          const t = Math.PI * (0.75 + k / 6);
          a.box(
            glass,
            [x + 0.11 * Math.cos(t), 0.4, tz + 0.11 * Math.sin(t)],
            [0.06, 0.98, 0.014],
            [0, Math.PI / 2 - t, 0],
          );
        }
        a.drum(mint, [x, 0.13, tz], 0.075, 0.42, 0.075, 20);
        a.drum(joint, [x, 0.365, tz], 0.085, 0.05, 0.085, 20);
        a.drum(brass, [x, 0.41, tz], 0.075, 0.04, 0.06, 20);
        a.beam(frost, [x, 0.42, tz], [x, 0.9, tz], 0.022);
      } else {
        a.drum(glass, [x, 0.38, tz], 0.11, 1, 0.11, 24);
        a.drum(pearl, [x, 0.67, tz], 0.114, 0.1, 0.114, 24);
        a.beam(ice, [x + 0.078, 0.74, tz + 0.078], [x + 0.078, 0.86, tz + 0.078], 0.009);
      }
    }

    // Side equipment grows with grade: bandage, oxygen, scanner arm
    a.box(slate, [0.62, -0.25, 0.2], [0.36, 0.04, 0.56]);
    a.drum(pearl, [0.61, -0.13, 0.36], 0.1, 0.18, 0.1, 24, alongX);
    a.drum(terra, [0.61, -0.13, 0.36], 0.04, 0.2, 0.04, 16, alongX);
    if (n > 1) {
      a.drum(cobalt, [0.62, -0.04, 0.1], 0.09, 0.38, 0.09, 24);
      a.ball(cobalt, [0.62, 0.15, 0.1], [0.09, 0.07, 0.09]);
      a.drum(frost, [0.62, 0.02, 0.1], 0.094, 0.05, 0.094, 24);
      a.drum(brass, [0.62, 0.24, 0.1], 0.03, 0.08, 0.03, 12);
      a.beam(joint, [0.62, 0.25, 0.1], [0.39, 0.3, 0.1], 0.018);
    }
    if (n > 2) {
      a.drum(slate, [-0.6, 0.47, cz], 0.07, 0.06, 0.06, 20);
      a.beam(steel, [-0.6, 0.48, cz], [-0.68, 0.74, cz], 0.03, 0.024);
      a.ball(brass, [-0.68, 0.74, cz], [0.045, 0.045, 0.045]);
      a.beam(steel, [-0.68, 0.74, cz], [-0.48, 0.88, 0.24], 0.024, 0.02);
      a.drum(pearl, [-0.48, 0.86, 0.24], 0.1, 0.07, 0.07, 24);
      a.drum(glass, [-0.48, 0.815, 0.24], 0.075, 0.03, 0.085, 24);
    }
  }
}
