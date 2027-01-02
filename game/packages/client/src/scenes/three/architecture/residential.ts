/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { coat, paint, type Atelier as Kit, type XYZ as V } from '../atelier';
import { Home, fittings } from './homeParts';

type Slope = [number, number, number, number]; // x1, y1, x2, y2 with x2 > x1

export function build(level: number, a: Kit, close = false) {
  const plan = new Home(a, level);
  const { pearl, frost, steel, slate, carbon, joint } = paint;
  const { glass, mint, amber, blue, red, lime, ice, brass } = paint;
  const cx = -0.14,
    px = -0.335,
    pz = 0.235,
    gx = 0.22,
    gz = 0.205;

  // Panel lying on a roof line: t0..t1 along the slope, lift along its outward normal.
  const pitch = (
    c: number,
    [x1, y1, x2, y2]: Slope,
    t0: number,
    t1: number,
    z: number,
    depth: number,
    thick: number,
    lift: number,
    lit = false,
  ): void => {
    const dx = x2 - x1,
      dy = y2 - y1,
      len = Math.hypot(dx, dy),
      m = (t0 + t1) / 2;
    const p: V = [x1 + dx * m - (dy / len) * lift, y1 + dy * m + (dx / len) * lift, z];
    const s: V = [len * (t1 - t0), thick, depth],
      r: V = [0, 0, Math.atan2(dy, dx)];
    if (lit) a.lamp(c, p, s, r);
    else a.box(c === pearl || c === frost ? coat.cladding(c) : c, p, s, r);
  };
  const walk = (x1: number, z1: number, x2: number, z2: number): void => {
    const dx = x2 - x1,
      dz = z2 - z1,
      len = Math.hypot(dx, dz),
      mx = (x1 + x2) / 2,
      mz = (z1 + z2) / 2;
    const r: V = [0, Math.atan2(-dz, dx), 0];
    a.box(slate, [mx, 0.086, mz], [len, 0.004, 0.044], r);
    for (const s of [-1, 1])
      a.lamp(
        amber,
        [mx - ((s * dz) / len) * 0.021, 0.0885, mz + ((s * dx) / len) * 0.021],
        [len - 0.04, 0.003, 0.004],
        r,
      );
  };
  const rail = (x1: number, z1: number, x2: number, z2: number): void => {
    a.beam(brass, [x1, 0.178, z1], [x2, 0.178, z2], 0.0035);
    a.box(
      glass,
      [(x1 + x2) / 2, 0.16, (z1 + z2) / 2],
      [Math.abs(x2 - x1) + 0.003, 0.022, Math.abs(z2 - z1) + 0.003],
    );
    a.beam(steel, [x1, 0.146, z1], [x1, 0.18, z1], 0.004);
    a.beam(steel, [x2, 0.146, z2], [x2, 0.18, z2], 0.004);
  };
  const tree = (x: number, z: number, h: number): void => {
    a.beam(brass, [x, 0.1, z], [x, 0.1 + h, z], 0.006, 0.003);
    for (let i = 0; i < 7; i++) {
      const t = i * 2.39 + x * 11,
        y = 0.087 + h + i * 0.007;
      const dx = Math.cos(t) * 0.018 * (1 - i / 9),
        dz = Math.sin(t) * 0.018 * (1 - i / 9);
      const r = 0.024 - 0.0013 * i;
      a.beam(0x563e26, [x, y - 0.024, z], [x + dx, y, z + dz], 0.003, 0.0015);
      a.rock(
        [0x456331, 0x405e3f, 0x748049, mint][i % 4]!,
        [x + dx, y, z + dz],
        [r, r * 1.14, r],
        [0.5, t, 0.26 * i],
      );
    }
  };

  plan.fixed('atrium', () => {
    // LEVEL 1: atrium shell, steep roof and illuminated gable
    const left: Slope = [cx - 0.2, 0.3, cx, 0.86],
      right: Slope = [cx, 0.86, cx + 0.2, 0.3];
    a.box(coat.cladding(pearl), [cx, 0.192, -0.155], [0.37, 0.216, 0.41]);
    for (let i = 0; i < 9; i++)
      a.box(glass, [cx, 0.33 + i * 0.06, -0.1525], [(0.4 * (0.53 - i * 0.06)) / 0.56, 0.06, 0.415]);
    if (!close) {
      pitch(carbon, left, -0.08, 1, -0.135, 0.49, 0.03, 0);
      pitch(carbon, right, 0, 1.08, -0.135, 0.49, 0.03, 0);
      pitch(pearl, left, -0.05, 0.95, -0.145, 0.45, 0.012, 0.021);
      pitch(glass, right, 0.39, 0.63, -0.145, 0.45, 0.014, 0.017);
      for (let i = 0; i < 4; i++) {
        const z = -0.318 + i * 0.115;
        pitch(pearl, right, 0.05, 0.36, z, 0.105, 0.012, 0.021);
        pitch(i % 2 ? pearl : frost, right, 0.66, 1.05, z, 0.105, 0.012, 0.021);
        for (const s of [-1, 1]) pitch(amber, right, 0.44, 0.57, z + s * 0.025, 0.036, 0.004, 0.0255, true);
        if (i < 3) pitch(brass, right, 0.03, 1.06, z + 0.0575, 0.008, 0.012, 0.027);
      }
      for (const t of [0.375, 0.645]) pitch(brass, right, t - 0.007, t + 0.007, -0.145, 0.45, 0.014, 0.024);
    } else {
      for (const edge of [left, right]) pitch(pearl, edge, 0, 1, -.342, .03, .038, 0);
    }
    pitch(pearl, left, -0.08, 1, 0.1, 0.03, 0.056, 0);
    pitch(pearl, right, 0, 1.08, 0.1, 0.03, 0.056, 0);
    pitch(amber, left, -0.06, 0.98, 0.117, 0.005, 0.01, 0, true);
    pitch(amber, right, 0.02, 1.06, 0.117, 0.005, 0.01, 0, true);
    a.beam(brass, [cx, 0.88, -0.385], [cx, 0.88, 0.118], 0.012);
    a.lamp(ice, [cx, 0.893, -0.135], [0.008, 0.006, 0.44]);
    a.beam(steel, [-0.04, 0.56, -0.33], [-0.04, 0.73, -0.33], 0.014);
    a.drum(brass, [-0.04, 0.735, -0.33], 0.02, 0.014, 0.016, 12);
    [7, 4, 2].forEach((rows, c) => {
      for (const s of [0, 1])
        for (let r = 0; r < rows; r++) {
          if ((r * 2 + c * (s + 1) + s) % 5 < 3)
            a.lamp(
              amber,
              [cx + (s ? 1 : -1) * (0.025 + c * 0.05), 0.33 + r * 0.06, 0.057],
              [0.042, 0.048, 0.006],
            );
        }
    });
    for (const d of [-0.1, -0.05, 0, 0.05, 0.1])
      a.beam(steel, [cx + d, 0.3, 0.06], [cx + d, 0.845 - 2.8 * Math.abs(d), 0.06], 0.004);
    for (let i = 0; i < 4; i++) a.box(brass, [cx, 0.3 + i * 0.12, 0.061], [0.4 - i * 0.0857, 0.01, 0.014]);
  });
  plan.fixed('entry', () => {
    // Entrance, side glazing and eave struts
    a.box(carbon, [cx, 0.185, 0.052], [0.3, 0.17, 0.012]);
    a.box(slate, [cx, 0.094, 0.08], [0.3, 0.02, 0.1]);
    a.box(frost, [cx, 0.09, 0.14], [0.1, 0.012, 0.02]);
    a.box(brass, [cx, 0.149, 0.06], [0.066, 0.094, 0.01]);

    a.lamp(ice, [cx, 0.203, 0.064], [0.066, 0.006, 0.008]);
    for (const d of [-0.11, -0.062, 0.062, 0.11])
      a.lamp(amber, [cx + d, 0.185, 0.06], [0.036, 0.085, 0.005]);
    for (let i = 0; i < 3; i++) {
      a.lamp(amber, [cx + 0.187, 0.18, -0.27 + i * 0.12], [0.005, 0.07, 0.05]);
      a.beam(brass, [cx + 0.212, 0.265, -0.21 + i * 0.12], [cx + 0.2, 0.085, -0.21 + i * 0.12], 0.006);
    }
  });
  plan.fixed('airing', () => {
    // Circular annex pod
    a.box(coat.cladding(pearl), [-0.29, 0.137, 0.1], [0.06, 0.106, 0.12]);
    a.drum(carbon, [px, 0.092, pz], 0.105, 0.016, 0.105, 32);
    a.drum(glass, [px, 0.14, pz], 0.092, 0.08, 0.092, 32);
    a.drum(brass, [px, 0.185, pz], 0.105, 0.01, 0.105, 32);
    a.drum(coat.cladding(pearl), [px, 0.205, pz], 0.103, 0.03, 0.05, 32);
    a.ball(glass, [px, 0.22, pz], [0.045, 0.02, 0.045]);
    for (let i = 0; i < 6; i++) {
      const f = -0.6 + i * 0.45;
      a.lamp(
        amber,
        [px + Math.sin(f) * 0.092, 0.142, pz + Math.cos(f) * 0.092],
        [0.03, 0.05, 0.006],
        [0, f, 0],
      );
    }
  });
  plan.fixed('shuttle', () => {
    // Zigzag path and gathering circle
    walk(0.26, 0.42, -0.1, 0.385);
    walk(-0.1, 0.385, 0.06, 0.285);
    walk(0.06, 0.285, cx, 0.175);
    walk(0.06, 0.285, 0.15, 0.24);
    const pads: V[] = [
      [0.26, 0.08925, 0.42],
      [-0.1, 0.08925, 0.385],
      [0.06, 0.08925, 0.285],
      [cx, 0.08925, 0.175],
    ];
    for (const p of pads) a.drum(frost, p, 0.03, 0.0105, 0.03, 8);
    a.drum(carbon, [gx, 0.087, gz], 0.085, 0.006, 0.085, 32);
    a.drum(slate, [gx, 0.0895, gz], 0.056, 0.007, 0.056, 32);
    for (let i = 0; i < 5; i++) {
      const f = -0.3 + i * 0.85;
      a.box(
        pearl,
        [gx + Math.sin(f) * 0.068, 0.097, gz + Math.cos(f) * 0.068],
        [0.045, 0.014, 0.016],
        [0, f, 0],
      );
    }
    a.drum(brass, [gx, 0.1, gz], 0.018, 0.02, 0.024, 12);
    a.lamp(amber, [gx, 0.112, gz], [0.024, 0.006, 0.024]);
  });
  if (level >= 2) plan.fixed('wing', () => {
    // Glazed wing beneath an asymmetric catslide roof
    const near: Slope = [0.04, 0.36, 0.17, 0.47],
      far: Slope = [0.17, 0.47, 0.43, 0.235];
    const topY = (x: number): number => (x < 0.17 ? 0.36 + (x - 0.04) * 0.846 : 0.47 - (x - 0.17) * 0.904);
    a.box(carbon, [0.235, 0.1145, -0.2175], [0.345, 0.061, 0.3]);
    a.box(coat.cladding(pearl), [0.412, 0.162, -0.2175], [0.02, 0.156, 0.29]);
    for (let i = 0; i < 8; i++) {
      const x = 0.091 + i * 0.042,
        h = topY(x);
      a.box(glass, [x, (h + 0.145) / 2, -0.2175], [0.042, h - 0.145, 0.285]);
      [0.18, 0.255, 0.34].forEach((y, r) => {
        if (h > y + 0.05 && (i + r) % 4 !== 3) a.lamp(amber, [x, y, -0.073], [0.034, 0.05, 0.006]);
      });
      if (i % 2 && i < 7)
        a.beam(brass, [x + 0.021, 0.145, -0.07], [x + 0.021, topY(x + 0.021), -0.07], 0.004);
    }
    a.box(steel, [0.238, 0.217, -0.07], [0.335, 0.01, 0.014]);
    for (let i = 0; i < 4; i++) a.lamp(amber, [0.423, 0.18, -0.32 + i * 0.07], [0.005, 0.05, 0.04]);
    for (const w of [near, far]) {
      pitch(carbon, w, 0, 1, -0.2025, 0.335, 0.026, 0);
      pitch(pearl, w, 0, 1, -0.045, 0.03, 0.05, 0);
      pitch(amber, w, 0.03, 0.97, -0.028, 0.005, 0.008, 0, true);
    }
    pitch(glass, far, 0.37, 0.6, -0.21, 0.306, 0.008, 0.016);
    for (let i = 0; i < 3; i++) {
      const z = -0.315 + i * 0.105;
      pitch(pearl, far, 0.04, 0.34, z, 0.096, 0.01, 0.018);
      pitch(i === 1 ? frost : pearl, far, 0.63, 0.98, z, 0.096, 0.01, 0.018);
      pitch(amber, far, 0.42, 0.55, z, 0.05, 0.004, 0.021, true);
    }
    a.beam(brass, [0.44, 0.225, -0.37], [0.44, 0.225, -0.03], 0.007);
    a.beam(brass, [0.045, 0.375, -0.37], [0.045, 0.375, -0.03], 0.01);
    a.drum(steel, [0.25, 0.42, -0.3], 0.018, 0.07, 0.015, 12);
    a.drum(brass, [0.25, 0.458, -0.3], 0.022, 0.01, 0.018, 12);
  });

  if (level >= 3) plan.fixed('pergola', () => {
    // Terrace, cut-out porch, planting and navigation lights
    a.box(carbon, [0.27, 0.112, -0.004], [0.32, 0.056, 0.128]);
    a.box(frost, [0.27, 0.1425, -0.004], [0.326, 0.007, 0.134]);
    a.lamp(amber, [0.27, 0.131, 0.0615], [0.3, 0.004, 0.004]);
    for (let i = 0; i < 7; i++)
      a.box(slate, [gx, 0.111 - i * 0.004, 0.066 + i * 0.006], [0.065, 0.054 - i * 0.008, 0.006]);
    rail(0.112, 0.058, 0.184, 0.058);
    rail(0.256, 0.058, 0.428, 0.058);
    rail(0.428, -0.062, 0.428, 0.052);
    a.beam(steel, [0.36, 0.146, 0], [0.36, 0.205, 0], 0.003);
    a.drum(pearl, [0.36, 0.205, 0], 0.034, 0.012, 0.004, 8);
    const wideFold: Slope = [cx - 0.1, 0.205, cx + 0.02, 0.265],
      shortFold: Slope = [cx + 0.02, 0.265, cx + 0.1, 0.2];
    for (const f of [wideFold, shortFold]) {
      for (const z of [0.08, 0.175]) pitch(pearl, f, 0, 1, z, 0.03, 0.014, 0);
      pitch(ice, f, 0.05, 0.95, 0.192, 0.004, 0.005, 0, true);
    }
    for (const z of [0.11, 0.145]) pitch(brass, wideFold, 0, 1, z, 0.008, 0.01, 0);
    for (const z of [0.08, 0.175]) {
      a.beam(joint, [cx - 0.1, 0.205, z], [cx - 0.115, 0.086, z], 0.007, 0.005);
      a.beam(joint, [cx + 0.1, 0.2, z], [cx + 0.115, 0.086, z], 0.007, 0.005);
    }
    a.box(slate, [0.385, 0.095, 0.25], [0.11, 0.022, 0.26]);
    a.box(slate, [-0.36, 0.095, 0.405], [0.15, 0.022, 0.07]);
    tree(0.4, 0.165, 0.1);
    tree(0.395, 0.325, 0.085);
    tree(-0.375, 0.405, 0.07);
    for (let i = 0; i < 5; i++)
      a.ball(mint, [0.35, 0.112, 0.15 + i * 0.05], [0.014, 0.016 + (i % 2) * 0.006, 0.018]);
    a.lamp(red, [cx, 0.9, 0.1], [0.012, 0.012, 0.012]);
    a.lamp(red, [cx - 0.222, 0.25, 0.118], [0.012, 0.012, 0.012]);
    a.lamp(lime, [cx + 0.222, 0.25, 0.118], [0.012, 0.012, 0.012]);
    for (const z of [-0.42, 0.445]) a.lamp(blue, [0.445, 0.094, z], [0.012, 0.02, 0.012]);
  });

  fittings(plan, close);
  return plan;
}
