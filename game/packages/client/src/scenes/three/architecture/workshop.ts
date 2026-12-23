/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { paint, type Atelier as Kit, type XYZ as V } from '../atelier';

export function build(level: number, a: Kit): void {
  const C = paint;
  const fy = 0.27,
    fz = 0.04; // fuselage axis, parallel to X
  const mix = (p: V, q: V, t: number): V => [
    p[0] + (q[0] - p[0]) * t,
    p[1] + (q[1] - p[1]) * t,
    p[2] + (q[2] - p[2]) * t,
  ];
  const tube = (c: number, x: number, y: number, z: number, r: number, len: number, farR = r) =>
    a.drum(c, [x, y, z], r, len, farR, 28, [0, 0, Math.PI / 2]);

  // Articulated welder: shoulder, elbow, wrist, tip; hinge pins lie across the arm's plane
  const arm = (b: V, e: V, w: V, t: V) => {
    const dx = w[0] - b[0],
      dz = w[2] - b[2],
      n = Math.hypot(dx, dz) || 1;
    const side = (p: V, k: number): V => [p[0] - (dz / n) * k, p[1], p[2] + (dx / n) * k];
    const pin = (p: V, r: number) => a.beam(C.joint, side(p, -0.026), side(p, 0.026), r);
    a.drum(C.joint, [b[0], 0.09, b[2]], 0.042, 0.02, 0.038, 20);
    a.drum(C.ochre, [b[0], (0.1 + b[1]) / 2, b[2]], 0.032, b[1] - 0.1, 0.022, 20);
    for (const s of [-0.015, 0.015]) a.beam(C.ochre, side(b, s), side(e, s), 0.011, 0.009);
    pin(b, 0.021);
    pin(e, 0.018);
    pin(w, 0.012);
    a.beam(C.ochre, e, w, 0.013, 0.009);
    const r0 = mix(b, e, 0.35),
      r1 = mix(e, w, 0.4),
      rm = mix(r0, r1, 0.55);
    a.beam(C.brass, r0, rm, 0.007);
    a.beam(C.frost, rm, r1, 0.004);
    a.beam(C.black, [e[0], e[1] + 0.022, e[2]], [w[0], w[1] + 0.014, w[2]], 0.004);
    a.beam(C.carbon, w, mix(w, t, 0.6), 0.009, 0.007);
    a.beam(C.brass, mix(w, t, 0.6), t, 0.006, 0.002);
    a.lamp(C.ice, t, [0.012, 0.012, 0.012], [0.6, 0.6, 0]);
  };
  const shed = (x: number) => {
    a.box(C.carbon, [x, 0.335, -0.35], [0.19, 0.51, 0.18]);
    a.box(C.pearl, [x, 0.56, -0.255], [0.17, 0.05, 0.012]);
    a.box(C.pearl, [x + 0.096, 0.35, -0.35], [0.012, 0.4, 0.15]);
    for (const s of [-1, 1]) {
      a.lamp(C.amber, [x + s * 0.04, 0.512, -0.257], [0.055, 0.03, 0.008]);
      a.box(C.joint, [x + 0.104, 0.46 + s * 0.025, -0.35], [0.008, 0.016, 0.1]);
    }
    a.beam(C.brass, [x + 0.093, 0.09, -0.258], [x + 0.093, 0.585, -0.258], 0.008);
    a.box(C.slate, [x, 0.597, -0.35], [0.2, 0.014, 0.19]);
  };
  const crown = (x: number) => {
    a.box(C.pearl, [x, 0.664, -0.35], [0.17, 0.12, 0.16]);
    a.box(C.carbon, [x, 0.72, -0.29], [0.18, 0.014, 0.1], [0.3, 0, 0]);
    for (const s of [-1, 1]) a.lamp(C.amber, [x + s * 0.04, 0.662, -0.267], [0.055, 0.035, 0.008]);
    a.box(C.glass, [x + 0.087, 0.67, -0.35], [0.008, 0.05, 0.09]);
    a.beam(C.brass, [x - 0.085, 0.612, -0.266], [x + 0.085, 0.612, -0.266], 0.006);
    a.drum(C.joint, [x, 0.732, -0.375], 0.045, 0.016, 0.04, 24);
    a.box(C.frost, [x, 0.742, -0.375], [0.074, 0.005, 0.014], [0, 0.6, 0]);
  };
  const tank = (x: number, r: number, h: number, shell: number, glow: number) => {
    const z = -0.35,
      top = 0.11 + h,
      px = x + r + 0.02;
    a.drum(C.joint, [x, 0.095, z], r + 0.008, 0.03, r, 24);
    a.drum(shell, [x, 0.11 + h / 2, z], r, h, r, 28);
    a.ball(shell, [x, top, z], [r, 0.035, r]);
    for (const t of [0.2, 0.88]) a.drum(C.brass, [x, 0.11 + h * t, z], r + 0.004, 0.012, r + 0.004, 28);
    a.lamp(
      glow,
      [x + r * 0.71, 0.11 + h * 0.6, z + r * 0.71],
      [0.014, h * 0.4, 0.008],
      [0, Math.PI / 4, 0],
    );
    a.beam(C.steel, [x, top + 0.02, z], [px, top + 0.02, z], 0.007);
    a.beam(C.steel, [px, top + 0.02, z], [px, 0.09, z], 0.007);
  };

  // LEVEL 1: open bay, stripped roof ribs, peeled armor
  a.box(C.carbon, [-0.08, 0.27, -0.235], [0.56, 0.38, 0.016]);
  a.box(C.carbon, [-0.36, 0.27, -0.06], [0.016, 0.38, 0.35]);
  for (let i = 0; i < 4; i++) {
    const x = -0.285 + i * 0.135,
      rx = x + 0.0675,
      lift = 0.6 + i * 0.12;
    a.box(C.pearl, [x, 0.32, -0.222], [0.122, 0.22, 0.01]);
    a.beam(C.steel, [rx, 0.09, -0.216], [rx, 0.455, -0.216], 0.007);
    a.beam(C.slate, [rx, 0.465, -0.09], [rx, 0.455, -0.04], 0.007, 0.005);
    a.box(
      C.pearl,
      [x, 0.476 + 0.04 * Math.sin(lift), -0.09 + 0.04 * Math.cos(lift)],
      [0.122, 0.01, 0.08],
      [-lift, 0, 0],
    );
  }
  for (let i = 0; i < 3; i++) a.box(C.pearl, [-0.347, 0.33, -0.175 + i * 0.11], [0.01, 0.22, 0.1]);
  let px = -0.36,
    pz = 0.115;
  for (const [yaw, h] of [
    [-0.2, 0.36],
    [-0.45, 0.31],
    [-0.7, 0.24],
  ] as const) {
    const sx = Math.sin(yaw) * 0.035,
      cz = Math.cos(yaw) * 0.035;
    a.box(C.pearl, [px + sx, 0.08 + h / 2, pz + cz], [0.012, h, 0.066], [0, yaw, 0]);
    for (const t of [0.35, 0.78])
      a.box(
        C.brass,
        [px + sx + Math.cos(yaw) * 0.009, 0.08 + h * t, pz + cz - Math.sin(yaw) * 0.009],
        [0.01, 0.016, 0.064],
        [0, yaw, 0],
      );
    px += sx * 2;
    pz += cz * 2;
  }
  a.box(C.pearl, [-0.08, 0.472, -0.165], [0.56, 0.022, 0.15]);
  a.beam(C.brass, [-0.36, 0.468, -0.088], [0.2, 0.468, -0.088], 0.008);
  a.lamp(C.ice, [-0.08, 0.456, -0.115], [0.5, 0.008, 0.014]);
  a.box(C.steel, [-0.1, 0.12, -0.185], [0.2, 0.08, 0.05]);
  a.lamp(C.blue, [-0.1, 0.27, -0.213], [0.07, 0.045, 0.008]);
  for (const z of [-0.12, -0.01]) a.lamp(C.amber, [-0.34, 0.36, z], [0.006, 0.04, 0.07]);

  // Fuselage: finished skin at left, exposed frames and stringers at right
  tube(C.pearl, -0.035, fy, fz, 0.1, 0.19);
  tube(C.frost, -0.145, fy, fz, 0.1, 0.03, 0.085);
  tube(C.carbon, 0.13, fy, fz, 0.07, 0.16);
  for (const x of [0.065, 0.135, 0.205]) tube(C.brass, x, fy, fz, 0.1, 0.012);
  tube(C.black, 0.213, fy, fz, 0.082, 0.006);
  tube(C.steel, 0.221, fy, fz, 0.035, 0.02);
  a.lamp(C.blue, [0.232, fy, fz], [0.004, 0.03, 0.03], [Math.PI / 4, 0, 0]);
  for (const x of [-0.12, 0.045]) tube(C.cobalt, x, fy, fz, 0.102, 0.014);
  for (const x of [-0.045, 0.005])
    a.box(C.glass, [x, fy + 0.0645, fz + 0.0764], [0.034, 0.008, 0.028], [0.87, 0, 0]);
  for (let i = 0; i < 6; i++) {
    const t = (i * Math.PI) / 3 + 0.4,
      y = fy + Math.cos(t) * 0.096,
      z = fz + Math.sin(t) * 0.096;
    a.beam(C.steel, [0.06, y, z], [0.205, y, z], 0.005);
  }
  for (const x of [-0.09, 0.1]) {
    a.box(C.carbon, [x, 0.1, fz], [0.04, 0.04, 0.28]);
    for (const s of [-1, 1]) {
      a.beam(C.slate, [x, 0.12, fz + s * 0.1], [x, 0.26, fz + s * 0.13], 0.013);
      a.beam(C.slate, [x, 0.26, fz + s * 0.13], [x, 0.335, fz + s * 0.1], 0.01);
      a.box(C.joint, [x, fy + 0.06, fz + s * 0.089], [0.034, 0.03, 0.014], [-s * 0.59, 0, 0]);
      a.beam(C.brass, [x, 0.12, fz + s * 0.05], [x, 0.2, fz + s * 0.115], 0.006);
    }
  }
  for (const s of [-1, 1]) a.box(C.steel, [0, 0.085, fz + s * 0.08], [0.5, 0.01, 0.014]);
  for (let i = 0; i < 4; i++)
    a.box(C.ochre, [-0.06 + i * 0.06, 0.083, 0.31], [0.036, 0.006, 0.012], [0, 0.6, 0]);
  a.box(C.joint, [0.02, 0.09, 0.38], [0.09, 0.02, 0.04]);
  a.box(C.terra, [0.02, 0.127, 0.38], [0.1, 0.054, 0.05]);
  for (const y of [0.118, 0.137]) a.box(C.frost, [0.02, y, 0.406], [0.08, 0.004, 0.004]);
  arm([0.3, 0.2, -0.08], [0.29, 0.45, -0.07], [0.2, 0.47, 0.01], [0.16, 0.385, 0.035]);
  arm([-0.2, 0.19, 0.24], [-0.22, 0.45, 0.22], [-0.1, 0.46, 0.12], [-0.05, 0.372, 0.075]);
  shed(-0.32);

  if (level >= 2) {
    // twin tower, A-frame gantry crane, first tank
    shed(-0.09);
    crown(-0.32);
    crown(-0.09);
    tank(0.35, 0.065, 0.36, C.pearl, C.blue);
    for (const x of [-0.3, 0.38]) {
      for (const s of [-1, 1]) {
        a.beam(C.slate, [x, 0.1, fz + s * 0.2], [x, 0.64, fz], 0.015, 0.011);
        a.box(C.joint, [x, 0.095, fz + s * 0.2], [0.045, 0.03, 0.05]);
      }
      a.beam(C.brass, [x, 0.36, fz - 0.104], [x, 0.36, fz + 0.104], 0.008);
    }
    for (const s of [-1, 1]) {
      a.box(C.carbon, [0.04, 0.655, fz + s * 0.02], [0.74, 0.035, 0.022]);
      a.beam(C.black, [0.04 + s * 0.018, 0.63, fz], [0.04 + s * 0.018, 0.44, fz], 0.003);
      a.beam(C.steel, [0.04, 0.42, fz], [0.04 + s * 0.06, 0.372, fz], 0.004);
      a.lamp(C.ice, [0.04 + s * 0.2, 0.633, fz], [0.05, 0.008, 0.03]);
    }
    a.box(C.ochre, [0.04, 0.69, fz], [0.07, 0.04, 0.075]);
    tube(C.brass, 0.04, 0.64, fz, 0.018, 0.05);
    a.box(C.ochre, [0.04, 0.43, fz], [0.055, 0.028, 0.028]);
  }

  if (level >= 3) {
    // angular catwalk, reserve tanks, third welder, comms mast
    const walk = (p: V, q: V, posts: number) => {
      const dx = q[0] - p[0],
        dz = q[2] - p[2],
        len = Math.hypot(dx, dz),
        yaw = Math.atan2(-dz, dx),
        m = mix(p, q, 0.5);
      a.box(C.carbon, m, [len, 0.014, 0.065], [0, yaw, 0]);
      for (const s of [-0.033, 0.033]) {
        const ox = (-dz / len) * s,
          oz = (dx / len) * s;
        const at = (v: V, up: number): V => [v[0] + ox, v[1] + up, v[2] + oz];
        a.box(C.cobalt, at(m, 0.004), [len, 0.022, 0.006], [0, yaw, 0]);
        a.beam(C.cobalt, at(p, 0.055), at(q, 0.055), 0.004);
        for (let i = 0; i < posts; i++) {
          const v = mix(p, q, (i + 0.5) / posts);
          a.beam(C.steel, at(v, 0), at(v, 0.055), 0.003);
        }
      }
    };
    walk([-0.36, 0.56, -0.205], [0.1, 0.56, -0.205], 3);
    walk([0.1, 0.56, -0.205], [0.33, 0.56, -0.06], 2);
    a.beam(C.slate, [0.19, 0.46, -0.235], [0.31, 0.55, -0.075], 0.008);
    a.beam(C.slate, [0.19, 0.46, -0.235], [0.1, 0.55, -0.205], 0.008);
    for (const x of [-0.3, -0.08]) {
      a.beam(C.slate, [x, 0.48, -0.205], [x, 0.555, -0.205], 0.008);
      a.lamp(C.amber, [x + 0.08, 0.56, -0.167], [0.05, 0.008, 0.006]);
    }
    tank(0.17, 0.06, 0.52, C.frost, C.lime);
    tube(C.mint, -0.27, 0.155, 0.39, 0.05, 0.2);
    for (const s of [-1, 1]) {
      a.ball(C.mint, [-0.27 + s * 0.1, 0.155, 0.39], [0.03, 0.05, 0.05]);
      tube(C.brass, -0.27 + s * 0.06, 0.155, 0.39, 0.053, 0.012);
      a.box(C.joint, [-0.27 + s * 0.06, 0.1, 0.39], [0.025, 0.04, 0.09]);
    }
    a.beam(C.steel, [-0.15, 0.155, 0.39], [-0.09, 0.09, 0.36], 0.007);
    arm([0.24, 0.17, 0.3], [0.2, 0.36, 0.34], [0.11, 0.36, 0.24], [0.1, 0.315, 0.137]);
    a.beam(C.steel, [-0.38, 0.72, -0.41], [-0.38, 0.895, -0.41], 0.006, 0.003);
    a.drum(C.pearl, [-0.38, 0.82, -0.39], 0.01, 0.025, 0.04, 24, [0.9, 0, 0]);
    a.lamp(C.red, [-0.38, 0.899, -0.41], [0.012, 0.012, 0.012]);
  }
}
