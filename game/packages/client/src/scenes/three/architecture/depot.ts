/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { coat, paint, type Atelier as Kit } from '../atelier';

export function build(level: number, a: Kit): void {
  const P = paint;
  const lv = Math.max(1, Math.min(3, Math.floor(level)));
  const Q = Math.PI / 2;

  // Ribbed freight box, .20 x .105 x .11, y = underside (9 pieces)
  // @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138
  const crate = (c: number, x: number, y: number, z: number, id: number): void => void a.as('detail', () => {
    const cy = y + 0.0525,
      w = 0.01 + (id % 3) * 0.005,
      mark = c === P.pearl ? P.terra : P.pearl;
    const sheet = coat.freight(c, x, 0.045);
    a.box(sheet, [x, cy, z], [0.19, 0.093, 0.098]);
    for (const s of [-1, 1]) a.box(P.slate, [x + s * 0.094, cy, z], [0.012, 0.105, 0.11]);
    for (const r of [-0.045, 0, 0.045]) a.box(sheet, [x + r, cy, z], [0.01, 0.1, 0.107]);
    a.box(mark, [x + 0.0225, cy + 0.022, z + 0.0495], [0.022, 0.014, 0.004]);
    a.box(mark, [x + 0.0115 + w / 2, cy + 0.004, z + 0.0495], [w, 0.006, 0.004]);
    a.box(P.brass, [x + 0.102, cy, z + 0.012], [0.005, 0.088, 0.006]);
  });

  // Transfer rack: one tier per level
  const tints: number[] = [P.terra, P.cobalt, P.ochre, P.pearl, P.cobalt, P.terra];
  for (let t = 0; t < lv; t++) {
    const y = 0.085 + t * 0.15;
    for (const x of [-0.43, -0.185, 0.06])
      for (const z of [-0.385, -0.235]) a.beam(P.carbon, [x, y - 0.005, z], [x, y + 0.15, z], 0.008);
    a.box(P.slate, [-0.185, y + 0.012, -0.31], [0.49, 0.012, 0.15]);
    a.box(P.brass, [-0.185, y + 0.144, -0.235], [0.506, 0.014, 0.014]);
    a.box(P.carbon, [-0.185, y + 0.144, -0.385], [0.506, 0.014, 0.014]);
    a.beam(P.steel, [0.068, y + 0.015, -0.38], [0.068, y + 0.135, -0.24], 0.004);
    a.beam(P.steel, [0.066, y + 0.135, -0.38], [0.066, y + 0.015, -0.24], 0.004);
    a.lamp(P.amber, [-0.185, y + 0.133, -0.231], [0.44, 0.005, 0.006]);
    for (const b of [0, 1])
      crate(tints[t * 2 + b] ?? P.terra, -0.3075 + b * 0.245, y + 0.018, -0.31, t * 2 + b);
  }

  // Dispatch office
  a.box(P.joint, [-0.325, 0.095, -0.06], [0.23, 0.03, 0.2]);
  a.box(P.pearl, [-0.325, 0.165, -0.06], [0.21, 0.11, 0.18]);
  a.box(P.brass, [-0.325, 0.132, -0.06], [0.214, 0.008, 0.184]);
  a.box(P.frost, [-0.325, 0.227, -0.06], [0.226, 0.014, 0.196]);
  a.lamp(P.amber, [-0.35, 0.178, 0.031], [0.1, 0.03, 0.004]);
  a.lamp(P.amber, [-0.218, 0.18, -0.02], [0.004, 0.03, 0.07]);
  a.box(P.glass, [-0.219, 0.155, -0.1], [0.006, 0.07, 0.05]);
  a.drum(P.steel, [-0.39, 0.246, -0.11], 0.026, 0.024, 0.021, 16);

  // Lit loading gantry over the truck lane
  for (const x of [-0.38, -0.08]) {
    for (const z of [0.15, 0.43]) a.beam(P.slate, [x, 0.08, z], [x, 0.36, z], 0.013, 0.01);
    a.box(P.pearl, [x, 0.365, 0.29], [0.03, 0.03, 0.31]);
    a.beam(P.steel, [x, 0.29, 0.43], [x, 0.352, 0.37], 0.006);
    a.lamp(P.ice, [x, 0.347, 0.29], [0.016, 0.005, 0.22]);
  }
  for (const z of [0.15, 0.43]) a.box(P.brass, [-0.23, 0.388, z], [0.34, 0.016, 0.018]);
  a.box(P.carbon, [-0.2, 0.401, 0.29], [0.045, 0.012, 0.3]);
  a.beam(P.joint, [-0.2, 0.398, 0.29], [-0.2, 0.295, 0.29], 0.005);
  a.box(P.ochre, [-0.2, 0.29, 0.29], [0.15, 0.012, 0.08]);

  // Flatbed truck, cab facing +X
  a.box(P.joint, [-0.1, 0.118, 0.29], [0.46, 0.018, 0.06]);
  a.box(P.slate, [-0.2, 0.138, 0.29], [0.27, 0.022, 0.125]);
  for (const x of [-0.29, -0.23, -0.11, 0.07])
    a.drum(P.black, [x, 0.104, 0.29], 0.024, 0.136, 0.024, 18, [Q, 0, 0]);
  a.box(P.pearl, [0.055, 0.178, 0.29], [0.11, 0.1, 0.12]);
  a.box(P.glass, [0.111, 0.2, 0.29], [0.006, 0.038, 0.1]);
  a.box(P.glass, [0.06, 0.2, 0.351], [0.05, 0.034, 0.004]);
  a.box(P.carbon, [0.113, 0.15, 0.29], [0.008, 0.03, 0.1]);
  for (const s of [-1, 1]) a.lamp(P.ice, [0.118, 0.15, 0.29 + s * 0.042], [0.004, 0.01, 0.016]);
  a.beam(P.brass, [-0.012, 0.13, 0.34], [-0.012, 0.25, 0.34], 0.006);
  crate(P.cobalt, -0.2, 0.149, 0.29, 7);

  // Slim forklift with a small load
  a.box(P.ochre, [0.355, 0.125, 0.36], [0.075, 0.045, 0.048]);
  a.box(P.joint, [0.392, 0.122, 0.36], [0.024, 0.04, 0.05]);
  for (const x of [0.33, 0.385]) a.drum(P.black, [x, 0.098, 0.36], 0.018, 0.056, 0.018, 14, [Q, 0, 0]);
  for (const s of [-1, 1]) {
    a.beam(P.steel, [0.308, 0.085, 0.36 + s * 0.018], [0.308, 0.215, 0.36 + s * 0.018], 0.004);
    a.box(P.carbon, [0.277, 0.09, 0.36 + s * 0.016], [0.062, 0.005, 0.009]);
    a.beam(P.carbon, [0.376, 0.145, 0.36 + s * 0.02], [0.37, 0.204, 0.36 + s * 0.02], 0.003);
  }
  a.box(P.terra, [0.275, 0.117, 0.36], [0.05, 0.048, 0.05]);
  a.box(P.carbon, [0.345, 0.205, 0.36], [0.07, 0.006, 0.05]);
  a.lamp(P.amber, [0.36, 0.213, 0.36], [0.012, 0.01, 0.012]);

  // Marked landing bay and yard stack
  for (const s of [-1, 1]) {
    a.lamp(P.amber, [0.26, 0.084, 0.08 + s * 0.07], [0.2, 0.006, 0.006]);
    a.box(P.ochre, [0.26 + s * 0.06, 0.083, 0.08], [0.012, 0.004, 0.09], [0, s * 0.6, 0]);
  }
  crate(P.ochre, 0, 0.08, -0.05, 8);

  if (lv >= 2) {
    // Glazed control room
    a.box(P.glass, [-0.3, 0.27, -0.03], [0.12, 0.072, 0.1]);
    a.box(P.pearl, [-0.3, 0.313, -0.03], [0.14, 0.014, 0.12]);
    a.lamp(P.amber, [-0.3, 0.25, 0.021], [0.1, 0.012, 0.004]);

    // Lattice mast
    const mx = 0.26,
      mz = -0.33,
      h = 0.032;
    a.box(P.carbon, [mx, 0.1, mz], [0.12, 0.04, 0.12]);
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        a.beam(P.pearl, [mx + sx * h, 0.12, mz + sz * h], [mx + sx * h, 0.72, mz + sz * h], 0.007);
        a.beam(
          P.joint,
          [mx + sx * 0.028, 0.74, 0.08 + sz * 0.015],
          [mx + sx * 0.07, 0.552, 0.08 + sz * 0.03],
          0.0025,
        );
      }
    for (let i = 0; i < 5; i++) {
      const y = 0.12 + i * 0.12,
        d = i % 2 ? h : -h;
      a.beam(P.steel, [mx - d, y, mz + h], [mx + d, y + 0.12, mz + h], 0.004);
      a.beam(P.steel, [mx + h, y, mz - d], [mx + h, y + 0.12, mz + d], 0.004);
    }
    a.drum(P.brass, [mx, 0.74, mz], 0.05, 0.04, 0.046, 24);
    a.box(P.pearl, [0.325, 0.695, -0.285], [0.056, 0.07, 0.08]);
    a.lamp(P.amber, [0.325, 0.702, -0.244], [0.044, 0.035, 0.004]);
    a.box(P.glass, [0.354, 0.702, -0.285], [0.004, 0.035, 0.06]);

    // Cantilever jib, counterweight and stays
    for (const s of [-1, 1]) {
      a.beam(P.pearl, [mx + s * 0.03, 0.765, -0.44], [mx + s * 0.03, 0.765, 0.24], 0.007);
      a.beam(P.brass, [mx + s * 0.028, 0.765, mz], [mx, 0.885, mz], 0.007, 0.005);
    }
    a.beam(P.pearl, [mx, 0.82, mz], [mx, 0.82, 0.17], 0.006);
    for (let i = 0; i < 4; i++) {
      const z = -0.28 + i * 0.125;
      a.beam(P.steel, [mx + 0.03, 0.765, z], [mx, 0.82, z + 0.0625], 0.004);
      a.beam(P.steel, [mx, 0.82, z + 0.0625], [mx + 0.03, 0.765, z + 0.125], 0.004);
    }
    a.box(P.joint, [mx, 0.75, -0.41], [0.1, 0.07, 0.05]);
    a.drum(P.brass, [mx, 0.79, -0.385], 0.02, 0.05, 0.02, 16, [0, 0, Q]);
    a.beam(P.frost, [mx, 0.882, mz], [mx, 0.822, 0.12], 0.0035);
    a.beam(P.frost, [mx, 0.882, mz], [mx, 0.785, -0.42], 0.0035);
    a.lamp(P.red, [mx, 0.893, mz], [0.014, 0.014, 0.014]);
    for (const z of [-0.1, 0.21]) a.lamp(P.ice, [mx, 0.757, z], [0.056, 0.006, 0.016]);

    // Trolley, spreader and suspended freight box
    a.box(P.carbon, [mx, 0.748, 0.08], [0.08, 0.02, 0.05]);
    a.box(P.brass, [mx, 0.546, 0.08], [0.17, 0.014, 0.07]);
    crate(P.terra, mx, 0.434, 0.08, 4);
  }

  if (lv >= 3) {
    // Armored rack canopy, second yard box and comms mast
    a.box(P.pearl, [-0.185, 0.544, -0.31], [0.54, 0.014, 0.19]);
    a.box(P.glass, [-0.185, 0.554, -0.31], [0.42, 0.008, 0.09]);
    a.lamp(P.amber, [0.075, 0.558, -0.225], [0.012, 0.014, 0.012]);
    crate(P.pearl, 0, 0.185, -0.05, 5);
    a.beam(P.steel, [-0.41, 0.234, 0], [-0.41, 0.43, 0], 0.005, 0.0025);
    a.ball(P.brass, [-0.41, 0.4, 0], [0.018, 0.007, 0.018]);
  }
}
