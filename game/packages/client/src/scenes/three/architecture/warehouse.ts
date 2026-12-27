/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { coat, paint, type Atelier as Kit, type XYZ as V } from '../atelier';

type Seg = [number, number, number, number];

export function build(level: number, a: Kit): void {
  const {
    pearl,
    frost,
    steel,
    slate,
    carbon,
    joint,
    black,
    glass,
    cobalt,
    ochre,
    terra,
    mint,
    amber,
    blue,
    plasma,
    red,
    brass,
  } = paint;
  const cx = -0.07,
    sides = [-1, 1];
  // Roof profile across X (relative to cx), extruded along Z
  const vault: Seg[] = [
    [-0.35, 0.33, -0.23, 0.46],
    [-0.23, 0.46, -0.09, 0.51],
    [-0.09, 0.51, 0.09, 0.51],
    [0.09, 0.51, 0.23, 0.46],
    [0.23, 0.46, 0.35, 0.33],
  ];
  const slab = (c: number, s: Seg, off: number, t: number, z: number, d: number, trim = 0): void => {
    const [x1, y1, x2, y2] = s,
      r = Math.atan2(y2 - y1, x2 - x1);
    a.box(
      c,
      [cx + (x1 + x2) / 2 - Math.sin(r) * off, (y1 + y2) / 2 + Math.cos(r) * off, z],
      [Math.hypot(x2 - x1, y2 - y1) - trim, t, d],
      [0, 0, r],
    );
  };
  // @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138
  const crate = (c: number, x: number, y: number, z: number, w: number, h: number, d: number): void => void a.as('detail', () => {
    const sheet = coat.freight(c, x - w / 6, w / 3);
    a.box(sheet, [x, y + h / 2, z], [w, h, d]);
    for (const s of sides) {
      a.box(carbon, [x + s * (w / 2 - 0.006), y + h / 2 + 0.002, z], [0.012, h + 0.004, d + 0.006]);
      a.box(sheet, [x + (s * w) / 6, y + h / 2 + 0.001, z], [0.008, h + 0.002, d + 0.004]);
    }
    a.lamp(amber, [x + w / 3, y + h * 0.7, z + d / 2 + 0.003], [0.018, 0.008, 0.004]);
  });

  // Hollow hall: walls, armor, buttresses, piers and sliding blast doors
  for (const s of sides) {
    a.box(slate, [cx + s * 0.335, 0.205, -0.1], [0.03, 0.25, 0.58]);
    a.box(carbon, [cx + s * 0.345, 0.1, -0.1], [0.05, 0.04, 0.6]);
    a.beam(brass, [cx + s * 0.365, 0.335, -0.4], [cx + s * 0.365, 0.335, 0.2], 0.009);
    for (let i = 0; i < 4; i++) {
      const z = -0.325 + i * 0.15;
      a.box(pearl, [cx + s * 0.356, 0.225, z], [0.014, 0.17, 0.125]);
      if (s > 0) a.lamp(amber, [cx + 0.365, 0.285, z], [0.006, 0.022, 0.07]);
    }
    for (let i = 0; i < 5; i++)
      a.box(carbon, [cx + s * 0.365, 0.205, -0.4 + i * 0.15], [0.03, 0.25, 0.02]);
    a.box(carbon, [cx + s * 0.28, 0.205, 0.185], [0.14, 0.25, 0.03]);
    a.box(pearl, [cx + s * 0.315, 0.2, 0.206], [0.05, 0.2, 0.014]);
    a.box(pearl, [cx + s * 0.2, 0.2, 0.223], [0.15, 0.23, 0.022]);
    a.box(cobalt, [cx + s * 0.2, 0.2, 0.236], [0.1, 0.13, 0.006]);
    for (const y of [0.13, 0.2, 0.27]) a.box(steel, [cx + s * 0.205, y, 0.238], [0.12, 0.012, 0.01]);
    a.box(ochre, [cx + s * 0.132, 0.2, 0.237], [0.012, 0.22, 0.008]);
    a.lamp(blue, [cx + s * 0.235, 0.295, 0.236], [0.04, 0.008, 0.006]);
    for (let i = 0; i < 5; i++)
      a.lamp(blue, [cx + s * 0.07, 0.084, -0.2 + i * 0.15], [0.008, 0.006, 0.09]);
  }
  a.box(carbon, [cx, 0.205, -0.385], [0.64, 0.25, 0.03]);
  const gable: V[] = [
    [0.46, 0.395, 0.13],
    [0.58, 0.3625, 0.065],
    [0.32, 0.4725, 0.025],
    [0.18, 0.483, 0.046],
  ];
  for (const z of [-0.385, 0.185])
    gable.forEach(([w, y, h], i) => a.box(carbon, [cx, y, z], [w, h, 0.03 + i * 0.001]));
  a.beam(steel, [cx - 0.3, 0.33, 0.235], [cx + 0.3, 0.33, 0.235], 0.01);
  a.box(joint, [cx, 0.084, 0.225], [0.6, 0.008, 0.03]);
  a.box(slate, [cx, 0.375, 0.235], [0.5, 0.016, 0.08], [0.3, 0, 0]);
  a.lamp(amber, [cx, 0.425, 0.204], [0.3, 0.022, 0.008]);
  for (const x of [-0.075, 0, 0.075]) a.box(carbon, [cx + x, 0.425, 0.208], [0.008, 0.028, 0.008]);

  // Warm interior and docked shuttle
  a.lamp(amber, [cx, 0.22, -0.366], [0.4, 0.03, 0.006]);
  for (const z of [-0.2, -0.05, 0.1]) a.lamp(amber, [cx - 0.317, 0.23, z], [0.006, 0.03, 0.09]);
  a.ball(frost, [cx - 0.02, 0.2, -0.06], [0.09, 0.055, 0.19]);
  a.ball(glass, [cx - 0.02, 0.225, 0.05], [0.04, 0.035, 0.06]);
  a.box(cobalt, [cx - 0.02, 0.195, -0.12], [0.32, 0.012, 0.11]);
  for (const s of sides)
    a.beam(steel, [cx - 0.02 + s * 0.07, 0.08, -0.03], [cx - 0.02 + s * 0.035, 0.17, -0.03], 0.008);

  // Angular vaulted roof: deck, armor bays, ribs, bronze seams, skylights
  vault.forEach((s, i) => {
    slab(slate, s, 0, 0.022, -0.1, 0.6);
    for (const z of [-0.3, -0.1, 0.1]) {
      slab(pearl, s, 0.017, 0.014, z, 0.175, 0.02);
      if (i === 3) slab(glass, s, 0.026, 0.008, z, 0.11, 0.07);
    }
    for (const z of [-0.4, -0.2, 0]) slab(joint, s, 0.015, 0.03, z, 0.016);
    slab(brass, s, 0.005, 0.05, 0.195, 0.035);
    if (i > 0) a.beam(brass, [cx + s[0], s[1], -0.4], [cx + s[0], s[1], 0.2], 0.018);
  });
  a.drum(steel, [cx, 0.545, 0.1], 0.045, 0.022);
  a.drum(black, [cx, 0.5525, 0.1], 0.036, 0.01);
  for (const s of sides) a.box(frost, [cx, 0.559, 0.1], [0.066, 0.004, 0.01], [0, (s * Math.PI) / 4, 0]);

  // Energy cells: two, then three, then four
  const cells = Math.max(1, Math.min(3, Math.floor(level))) + 1;
  for (let i = 0; i < cells; i++) {
    const x = 0.385,
      z = 0.08 - i * 0.13;
    a.drum(carbon, [x, 0.09, z], 0.06, 0.02);
    a.drum(pearl, [x, 0.175, z], 0.045, 0.15);
    a.ball(frost, [x, 0.25, z], [0.045, 0.022, 0.045]);
    a.drum(brass, [x, 0.225, z], 0.048, 0.012);
    a.lamp(i < 2 ? blue : plasma, [x + 0.046, 0.165, z], [0.006, 0.07, 0.012]);
    a.beam(brass, [x, 0.265, z], [cx + 0.355, 0.3, z], 0.007);
  }

  // Freight
  crate(terra, 0.36, 0.08, 0.38, 0.15, 0.07, 0.1);
  crate(mint, 0.19, 0.08, 0.39, 0.13, 0.065, 0.09);
  crate(cobalt, -0.36, 0.08, 0.36, 0.12, 0.07, 0.14);

  if (level >= 2) {
    // Mezzanine with pitched roofs and balcony
    crate(ochre, 0.36, 0.15, 0.38, 0.13, 0.06, 0.09);
    crate(frost, -0.25, 0.08, 0.38, 0.08, 0.06, 0.1);
    a.box(slate, [cx, 0.555, -0.19], [0.3, 0.13, 0.32]);
    a.box(pearl, [cx, 0.525, -0.19], [0.315, 0.035, 0.335]);
    a.box(carbon, [cx, 0.63, -0.19], [0.16, 0.03, 0.31]);
    for (const s of sides)
      a.box(pearl, [cx + s * 0.085, 0.645, -0.19], [0.19, 0.018, 0.35], [0, 0, -s * 0.3]);
    a.box(glass, [cx + 0.089, 0.6575, -0.19], [0.11, 0.008, 0.22], [0, 0, -0.3]);
    a.beam(brass, [cx, 0.675, -0.365], [cx, 0.675, -0.015], 0.01);
    for (const z of [-0.29, -0.19, -0.09]) a.lamp(amber, [cx + 0.152, 0.575, z], [0.006, 0.036, 0.07]);
    a.lamp(amber, [cx, 0.575, -0.028], [0.24, 0.036, 0.006]);
    for (const s of sides) a.box(carbon, [cx + s * 0.04, 0.575, -0.025], [0.008, 0.042, 0.008]);
    a.box(carbon, [cx, 0.545, 0.005], [0.26, 0.01, 0.05]);
    a.beam(brass, [cx - 0.125, 0.585, 0.026], [cx + 0.125, 0.585, 0.026], 0.004);
    for (const x of [-0.12, 0, 0.12]) a.beam(steel, [cx + x, 0.55, 0.026], [cx + x, 0.585, 0.026], 0.003);
  }
  if (level >= 3) {
    // Control tower, sensors and exhaust stacks
    crate(terra, -0.36, 0.15, 0.36, 0.1, 0.055, 0.12);
    a.box(carbon, [cx, 0.7, -0.2], [0.15, 0.12, 0.18]);
    a.box(pearl, [cx, 0.685, -0.2], [0.165, 0.03, 0.195]);
    a.box(glass, [cx, 0.738, -0.2], [0.158, 0.04, 0.188]);
    a.lamp(amber, [cx + 0.077, 0.709, -0.2], [0.006, 0.01, 0.14]);
    a.lamp(amber, [cx, 0.709, -0.108], [0.11, 0.01, 0.006]);
    for (const s of sides) {
      a.box(pearl, [cx + s * 0.045, 0.775, -0.2], [0.105, 0.014, 0.21], [0, 0, -s * 0.25]);
      a.drum(steel, [cx + 0.2, 0.55, -0.2 + s * 0.08], 0.018, 0.16);
      a.drum(brass, [cx + 0.2, 0.625, -0.2 + s * 0.08], 0.021, 0.014);
    }
    a.beam(steel, [cx, 0.78, -0.24], [cx, 0.895, -0.24], 0.006, 0.002);
    a.beam(steel, [cx - 0.03, 0.85, -0.24], [cx + 0.03, 0.85, -0.24], 0.002);
    a.lamp(red, [cx, 0.9, -0.24], [0.008, 0.012, 0.008]);
    a.beam(steel, [cx + 0.04, 0.775, -0.16], [cx + 0.04, 0.815, -0.16], 0.005);
    a.drum(frost, [cx + 0.04, 0.82, -0.16], 0.008, 0.015, 0.035, 20, [0.5, 0, -0.5]);
  }
}
