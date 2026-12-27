/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { paint, type Atelier as Kit, type XYZ as V } from '../atelier';

export function build(level: number, a: Kit): void {
  const { pearl, frost, steel, slate, carbon, joint, black, glass, terra, mint, amber, ice, brass } =
    paint;
  const PI = Math.PI,
    lv = Math.max(1, Math.min(3, Math.floor(level))),
    axis = -0.06,
    main = 0.115;

  // Pipe U-bend or arched brace: two legs plus a semicircle in the vertical plane (dx, dz)
  const hoop = (
    c: number,
    x: number,
    z: number,
    dx: number,
    dz: number,
    R: number,
    y0: number,
    ys: number,
    rad: number,
    n: number,
  ): void => {
    const p = (t: number): V => [x + dx * R * Math.cos(t), ys + R * Math.sin(t), z + dz * R * Math.cos(t)];
    for (const s of [-1, 1])
      a.beam(c, [x + dx * R * s, y0, z + dz * R * s], [x + dx * R * s, ys, z + dz * R * s], rad);
    for (let i = 0; i < n; i++) a.beam(c, p((PI * i) / n), p((PI * (i + 1)) / n), rad);
  };
  const tank = (x: number, z: number, r: number, h: number): void => {
    a.drum(carbon, [x, 0.095, z], r + 0.012, 0.03, r + 0.012, 20);
    a.drum(glass, [x, 0.11 + h / 2, z], r, h, r, 20);
    a.drum(mint, [x, 0.11 + h * 0.3, z], r + 0.0015, h * 0.6, r + 0.0015, 20); // visible water line
    for (const f of [0.05, 0.97]) a.drum(brass, [x, 0.11 + h * f, z], r + 0.005, 0.01, r + 0.005, 20);
    a.ball(glass, [x, 0.11 + h, z], [r * 0.96, 0.032, r * 0.96]);
    const g = (r + 0.003) * Math.SQRT1_2;
    a.lamp(ice, [x + g, 0.11 + h * 0.5, z + g], [0.008, h * 0.7, 0.006], [0, PI / 4, 0]);
  };
  const bayTank = (x: number): void => {
    tank(x, axis, 0.092, 0.19);
    a.beam(steel, [x, 0.135, 0], [x, 0.125, main], 0.01);
    a.drum(terra, [x, 0.146, main], 0.014, 0.02);
  };
  const frontTank = (x: number, z: number, built: boolean): void => {
    if (!built) {
      // capped wellhead awaiting upgrade
      a.drum(carbon, [x, 0.09, z], 0.087, 0.02, 0.087, 20);
      a.drum(brass, [x, 0.103, z], 0.06, 0.008, 0.055, 20);
      return;
    }
    tank(x, z, 0.075, 0.11);
    hoop(pearl, x, z, Math.SQRT1_2, -Math.SQRT1_2, 0.1, 0.08, 0.19, 0.009, 6);
    a.drum(steel, [x, 0.265, z], 0.012, 0.05);
    a.beam(brass, [x, 0.125, main], [x, 0.125, z - 0.06], 0.01);
  };
  const fan = (x: number, y: number, z: number): void => {
    a.drum(brass, [x, y + 0.012, z], 0.058, 0.024, 0.054, 20);
    a.drum(black, [x, y + 0.0245, z], 0.048, 0.003, 0.048, 20);
    for (let k = 0; k < 3; k++)
      a.box(frost, [x, y + 0.028 + k * 0.001, z], [0.09, 0.003, 0.014], [0, (k * PI) / 3, 0]);
    a.drum(brass, [x, y + 0.031, z], 0.015, 0.012);
  };
  const sail = (x: number): void => {
    const y0 = 0.34,
      y1 = 0.62,
      zAt = (y: number): number => -0.34 - (0.06 * (y - 0.08)) / 0.56;
    for (const s of [-0.1, 0.1]) {
      a.beam(carbon, [x + s, 0.08, -0.34], [x + s, 0.64, -0.4], 0.008, 0.005);
      a.beam(frost, [x + s, 0.63, -0.399], [x + s, 0.08, -0.45], 0.0025);
    }
    for (const y of [y0, y1]) a.beam(brass, [x - 0.1, y, zAt(y)], [x + 0.1, y, zAt(y)], 0.006);
    const belly = (u: number): number => zAt(y0 + (y1 - y0) * u) + 0.045 * Math.sin(PI * u);
    for (let i = 0; i < 4; i++) {
      const dy = (y1 - y0) / 4,
        z0 = belly(i / 4),
        z1 = belly((i + 1) / 4);
      a.box(
        pearl,
        [x, y0 + dy * (i + 0.5), (z0 + z1) / 2],
        [0.178, Math.hypot(dy, z1 - z0) + 0.003, 0.004],
        [Math.atan2(z1 - z0, dy), 0, 0],
      );
    }
    a.box(steel, [x, 0.33, zAt(y0) + 0.004], [0.2, 0.018, 0.03]);
    a.beam(brass, [x, 0.33, -0.365], [x - 0.06, 0.24, -0.13], 0.008);
  };

  // Aqueduct: paired piers, segmented ivory vaults, open water channel
  for (let i = 0; i < 4; i++) {
    const x = -0.42 + 0.28 * i;
    a.box(carbon, [x, 0.095, axis], [0.06, 0.03, 0.21]);
    for (const s of [-0.08, 0.08]) a.box(pearl, [x, 0.265, axis + s], [0.045, 0.34, 0.036]);
    a.box(brass, [x, 0.3, axis], [0.051, 0.012, 0.204]);
    a.box(frost, [x, 0.475, 0.04], [0.034, 0.09, 0.012]);
    a.box(steel, [-0.35 + 0.23 * i, 0.1, main], [0.02, 0.04, 0.036]);
  }
  for (let b = 0; b < 3; b++) {
    const x = -0.28 + 0.28 * b;
    for (let i = 0; i < 6; i++) {
      const t = ((i + 0.5) * PI) / 6;
      a.box(
        pearl,
        [x + 0.124 * Math.cos(t), 0.3 + 0.124 * Math.sin(t), axis],
        [0.074, 0.026, 0.188],
        [0, 0, t - PI / 2],
      );
    }
    a.box(brass, [x, 0.425, 0.035], [0.022, 0.036, 0.012]);
    a.lamp(amber, [x, 0.492, 0.041], [0.1, 0.014, 0.006]);
  }
  a.box(carbon, [0, 0.447, axis], [0.9, 0.03, 0.194]);
  // @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 — the water comes last.
  a.as('detail', () => a.box(glass, [0, 0.478, axis], [0.87, 0.034, 0.168]));
  for (const s of [-1, 1]) {
    const z = axis + 0.091 * s;
    a.box(pearl, [0, 0.49, z], [0.9, 0.06, 0.018]);
    a.box(brass, [0, 0.524, z], [0.9, 0.01, 0.024]);
    a.box(pearl, [0.44 * s, 0.49, axis], [0.018, 0.06, 0.17]);
    // Travelling inspection gantry riding on the channel copings
    a.box(carbon, [0.14, 0.537, z], [0.09, 0.018, 0.022]);
    for (const q of [-0.03, 0.03]) a.beam(steel, [0.14 + q, 0.54, z], [0.14, 0.635, z], 0.005);
    a.beam(steel, [0.42 + 0.012 * s, 0.08, 0.05], [0.42 + 0.012 * s, 0.55, 0.05], 0.004); // ladder rail
  }
  a.box(frost, [0.14, 0.635, axis], [0.03, 0.022, 0.25]);
  a.box(pearl, [0.14, 0.655, -0.04], [0.045, 0.03, 0.05]);
  a.lamp(amber, [0.14, 0.657, -0.014], [0.034, 0.014, 0.004]);
  a.beam(steel, [0.14, 0.64, axis], [0.14, 0.47, axis], 0.005);
  for (let k = 0; k < 6; k++)
    a.beam(steel, [0.408, 0.14 + 0.07 * k, 0.05], [0.432, 0.14 + 0.07 * k, 0.05], 0.003);

  // Bronze manifold, riser to channel, expansion U-bends
  a.beam(brass, [-0.42, 0.125, main], [0.42, 0.125, main], 0.013);
  a.beam(brass, [-0.42, 0.125, main], [-0.42, 0.5, main], 0.013);
  a.beam(brass, [-0.42, 0.5, main], [-0.42, 0.5, 0.03], 0.013);
  for (const y of [0.125, 0.5]) a.ball(brass, [-0.42, y, main], [0.017, 0.017, 0.017]);
  for (const x of [-0.14, 0.14]) hoop(brass, x, main, 1, 0, 0.035, 0.125, 0.2, 0.009, 4);

  // Cisterns
  bayTank(0);
  bayTank(0.28);
  if (lv >= 2) bayTank(-0.28);
  frontTank(-0.33, 0.29, lv >= 2);
  frontTank(-0.1, 0.29, lv >= 3);

  // Twin-fan condenser
  a.box(joint, [0.29, 0.095, 0.26], [0.28, 0.03, 0.17]);
  a.box(carbon, [0.29, 0.145, 0.26], [0.25, 0.08, 0.14]);
  a.box(pearl, [0.29, 0.191, 0.26], [0.27, 0.016, 0.16]);
  for (const x of [0.225, 0.355]) fan(x, 0.198, 0.26);
  for (let k = 0; k < 3; k++)
    a.box(steel, [0.24, 0.128 + 0.02 * k, 0.331], [0.11, 0.006, 0.01], [0.5, 0, 0]);
  a.lamp(amber, [0.365, 0.15, 0.331], [0.07, 0.03, 0.006]);
  a.lamp(amber, [0.416, 0.15, 0.26], [0.006, 0.02, 0.09]);
  a.beam(brass, [0.22, 0.125, main], [0.22, 0.125, 0.2], 0.012);

  // Control kiosk
  a.box(carbon, [0.07, 0.09, 0.27], [0.1, 0.02, 0.105]);
  a.box(pearl, [0.07, 0.15, 0.27], [0.085, 0.11, 0.09]);
  a.box(carbon, [0.07, 0.21, 0.27], [0.097, 0.014, 0.102]);
  a.lamp(amber, [0.07, 0.17, 0.316], [0.06, 0.024, 0.006]);
  a.lamp(amber, [0.1135, 0.17, 0.27], [0.006, 0.024, 0.06]);
  a.beam(steel, [0.045, 0.21, 0.24], [0.045, 0.29, 0.24], 0.003, 0.0015);
  a.beam(steel, [0.07, 0.115, main], [0.07, 0.115, 0.23], 0.007);

  sail(0.1);
  sail(0.34);

  // Extraction spire: one extra stage and sail tier per level
  const sx = -0.22,
    sz = -0.32,
    crown = 0.5 + 0.13 * lv;
  a.drum(carbon, [sx, 0.105, sz], 0.085, 0.05, 0.07, 16);
  a.drum(slate, [sx, (0.12 + crown) / 2, sz], 0.032, crown - 0.12, 0.018, 16);
  for (const qx of [-1, 1])
    for (const qz of [-1, 1])
      a.beam(
        carbon,
        [sx + 0.07 * qx, 0.08, sz + 0.07 * qz],
        [sx + 0.012 * qx, crown, sz + 0.012 * qz],
        0.006,
        0.004,
      );
  for (let i = 0; i < lv + 2; i++) {
    const y = 0.24 + 0.13 * i,
      r = (0.07 - (0.058 * (y - 0.08)) / (crown - 0.08)) * Math.SQRT2 + 0.006;
    a.drum(i % 2 ? pearl : brass, [sx, y, sz], r, 0.012, r, 16);
  }
  for (let k = 0; k < lv; k++)
    for (let j = 0; j < 3; j++) {
      const y = 0.52 + 0.13 * k,
        w = 0.15 - 0.02 * k,
        yaw = PI / 4 + (j * 2 * PI) / 3;
      const dx = Math.cos(yaw),
        dz = -Math.sin(yaw);
      a.box(pearl, [sx + (dx * w) / 2, y + 0.045, sz + (dz * w) / 2], [w, 0.085, 0.004], [0, yaw, 0]);
      a.beam(brass, [sx, y + 0.09, sz], [sx + dx * w, y + 0.09, sz + dz * w], 0.005, 0.004);
    }
  a.drum(brass, [sx, crown + 0.002, sz], 0.022, 0.012);
  a.lamp(amber, [sx, crown + 0.012, sz], [0.012, 0.012, 0.012]);
  a.beam(brass, [sx, 0.505, sz], [sx, 0.505, -0.12], 0.013);
  a.box(frost, [sx, 0.495, -0.165], [0.045, 0.05, 0.012]);
}
