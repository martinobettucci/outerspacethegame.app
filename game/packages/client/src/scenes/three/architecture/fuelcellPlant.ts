/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM_APP.md §14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { paint, type Atelier as Kit, type XYZ as V } from '../atelier';
import { cellsOf, beat, crystalOf, cuts, grow, hold, passage, pile, slide, vane } from './factoryCycles';
import { face } from './motionPlan';
import { ProductionLine } from './stroke';

export function build(level: number, a: Kit, recipe?: string | null) {
  const line = new ProductionLine(a, level), kind = crystalOf(recipe), { body, tip } = cuts[kind];
  const C = paint;
  const cells = [-0.32, -0.11, 0.1];
  const lean = -0.3,
    cosL = Math.cos(lean),
    sinL = Math.sin(lean);
  const tilt: V = [lean, 0, 0];
  // Point in a column's tilted frame: s runs along its axis, lx/lz across it.
  const at = (x: number, s: number, lx = 0, lz = 0): V => [
    x + lx,
    0.2 + s * cosL - lz * sinL,
    0.1 + s * sinL + lz * cosL,
  ];
  const ring = (color: number, x: number, s: number, r: number, h: number, top = r) =>
    a.drum(color, at(x, s), r, h, top, 24, tilt);

  // LEVEL 1: cradle and three tilted fuel cells, shells open toward the camera
  a.box(C.carbon, [-0.11, 0.13, 0.09], [0.64, 0.1, 0.26]);
  for (const x of [-0.433, 0.213]) a.box(C.pearl, [x, 0.145, 0.08], [0.016, 0.13, 0.25]);
  a.beam(C.slate, at(-0.32, 0.34, -0.06, -0.1), at(0.1, 0.34, 0.06, -0.1), 0.012);
  cells.forEach((x, core) => {
    a.box(C.joint, at(x, -0.03), [0.17, 0.07, 0.17], tilt);
    ring(C.brass, x, 0.02, 0.088, 0.05, 0.084);
    ring(C.steel, x, 0.055, 0.076, 0.02);
    // A slim glow stands in each core. It swells from the foot to the head as the core fires.
    [0.114, 0.225, 0.3365].forEach((s, i) => grow(line, 'core-' + core + i, at(x, s),
      (q) => q.engaged * (0.55 + 0.45 * pile.climb(beat(q), core, i / 3)), () => {
        a.drum(body, at(x, s), 0.029, 0.09, 0.029, 10, tilt, true);
        a.drum(tip, at(x, s), 0.012, 0.0915, 0.012, 8, tilt, true);
      }));
    [0.95, 2.1, 3.14, 4.18, 5.33].forEach((q, i) => {
      const lx = 0.056 * Math.cos(Math.PI / 4 + q),
        lz = 0.056 * Math.sin(Math.PI / 4 + q);
      // @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138
      a.as('plant', () => a.beam(i % 2 ? C.glass : C.cobalt, at(x, 0.06, lx, lz), at(x, 0.39, lx, lz), 0.026));
    });
    for (const q of [-0.62, 0.62]) {
      const lx = 0.074 * Math.cos(Math.PI / 4 + q),
        lz = 0.074 * Math.sin(Math.PI / 4 + q);
      a.beam(C.brass, at(x, 0.05, lx, lz), at(x, 0.4, lx, lz), 0.006);
    }
    for (const s of [0.17, 0.28]) ring(C.brass, x, s, 0.085, 0.016);
    ring(C.steel, x, 0.395, 0.076, 0.02);
    ring(C.brass, x, 0.43, 0.088, 0.05, 0.08);
    ring(C.joint, x, 0.43, 0.0895, 0.008);
    ring(C.pearl, x, 0.465, 0.06, 0.02, 0.054);
    ring(C.brass, x, 0.49, 0.022, 0.03, 0.018);
    a.box(C.slate, at(x, 0.34, 0, -0.085), [0.1, 0.05, 0.04], tilt);
    // The contact comes down on the head before the core fires.
    a.beam(C.brass, [x, 0.5, -0.2], at(x, 0.572), 0.008);
    a.box(C.slate, at(x, 0.565), [0.03, 0.02, 0.03], tilt);
    const press = 0.0135;
    slide(line, 'contact-' + core, [0, -press * cosL, 0], [0, 0, -press * sinL],
      (q) => [0, -press * cosL * pile.press(beat(q), core), -press * sinL * pile.press(beat(q), core)], () => {
        a.drum(C.ochre, at(x, 0.525), 0.03, 0.01, 0.022, 14, tilt);
        a.drum(C.frost, at(x, 0.5355), 0.009, 0.012, 0.009, 10, tilt);
      });
    a.beam(C.joint, [x, 0.5, -0.2], [x, 0.335, -0.225], 0.008);
    a.box(C.pearl, [x, 0.132, 0.226], [0.175, 0.075, 0.022]);
    a.lamp(C.amber, [x, 0.145, 0.239], [0.1, 0.014, 0.006]);
    for (const d of [-0.045, 0.045]) {
      a.beam(C.steel, at(x, 0.34, d, -0.095), [x + d, 0.33, -0.2], 0.01);
      a.beam(C.joint, at(x, 0.02, d, 0.07), [x + d, 0.165, 0.222], 0.009);
    }
    a.beam(C.brass, [x, 0.105, 0.275], [x, 0.12, 0.235], 0.012);
    // Its cells come out below, then ride to the store at the end of the belt.
    const x0 = Math.max(x, -0.265), out: V = [x0, 0.1415, 0.256], far = 0.208 - x0, start = 4 * core + 4;
    a.box(C.black, [x0, 0.157, 0.2385], [0.05, 0.036, 0.004]);
    grow(line, 'cells-' + core, out, (q) => passage(beat(q), start, start + 0.4) - passage(beat(q), start + 1.1 + far / 0.18, start + 1.4 + far / 0.18), () => a.as('detail', () => {
      const n = cellsOf(kind) / 2;
      for (let i = 0; i < n; i++) {
        const u = x0 + (n > 1 ? (i ? 0.011 : -0.011) : 0);
        a.drum(body, [u, 0.1555, 0.256], 0.0085, 0.026, 0.0085, 10, undefined, true);
        a.drum(C.frost, [u, 0.172, 0.256], 0.0098, 0.007, 0.0098, 10);
      }
    }), { low: [0, 0, 0], high: [far, 0, 0.047], at: (q) => {
      const t = beat(q);
      return [far * passage(t, start + 0.95, start + 1.1 + far / 0.18), 0, 0.047 * passage(t, start + 0.35, start + 0.95)];
    } });
  });
  a.box(C.carbon, [-0.03, 0.131, 0.303], [0.53, 0.014, 0.042]);
  a.box(C.joint, [-0.03, 0.1395, 0.303], [0.52, 0.003, 0.034]);
  for (const x of [-0.27, -0.03, 0.2]) a.box(C.slate, [x, 0.102, 0.325], [0.016, 0.046, 0.008]);
  for (const s of [-1, 1]) a.box(C.pearl, [0.208, 0.163, 0.303 + s * 0.0215], [0.04, 0.056, 0.005]);
  a.box(C.terra, [0.208, 0.194, 0.303], [0.046, 0.006, 0.054]);
  // Rear machine hall, hydrogen tank, exhaust stacks
  a.box(C.slate, [-0.13, 0.2, -0.305], [0.58, 0.24, 0.25]);
  a.box(C.pearl, [-0.13, 0.33, -0.305], [0.6, 0.02, 0.27]);
  a.drum(C.pearl, [-0.13, 0.395, -0.32], 0.055, 0.42, 0.055, 20, [0, 0, Math.PI / 2]);
  for (const x of [-0.34, 0.08]) a.ball(C.frost, [x, 0.395, -0.32], [0.04, 0.055, 0.055]);
  for (const x of [-0.28, -0.13, 0.02])
    a.drum(C.brass, [x, 0.395, -0.32], 0.058, 0.014, 0.058, 20, [0, 0, Math.PI / 2]);
  for (const x of [-0.23, -0.03]) a.box(C.joint, [x, 0.352, -0.32], [0.03, 0.03, 0.1]);
  for (const x of [-0.215, -0.005]) a.lamp(C.amber, [x, 0.27, -0.178], [0.05, 0.03, 0.006]);
  a.lamp(C.amber, [0.162, 0.25, -0.3], [0.006, 0.03, 0.14]);
  for (const z of [-0.22, -0.4]) {
    a.drum(C.steel, [-0.405, 0.42, z], 0.022, 0.16, 0.018, 14);
    a.drum(C.joint, [-0.405, 0.5, z], 0.026, 0.018, 0.026, 14);
  }
  for (const [i, x] of [-0.215, -0.005].entries()) {
    a.drum(C.joint, [x, 0.344, -0.218], 0.036, 0.008, 0.034, 16);
    vane(line, 'hall-' + i, [x, 0.357, -0.218], 0.034, 1.3 + 0.2 * i);
  }
  // Control house
  a.box(C.carbon, [0.33, 0.18, 0.02], [0.19, 0.2, 0.23]);
  a.box(C.pearl, [0.43, 0.135, 0.02], [0.018, 0.09, 0.2]);
  a.box(C.pearl, [0.33, 0.135, 0.14], [0.16, 0.09, 0.018]);
  a.box(C.pearl, [0.33, 0.29, 0.02], [0.21, 0.02, 0.25]);
  a.box(C.glass, [0.426, 0.225, 0.02], [0.008, 0.05, 0.19]);
  a.box(C.glass, [0.33, 0.225, 0.136], [0.15, 0.05, 0.008]);
  for (const z of [-0.04, 0.02, 0.08]) a.lamp(C.amber, [0.431, 0.225, z], [0.004, 0.034, 0.035]);
  for (const x of [0.295, 0.365]) a.lamp(C.amber, [x, 0.225, 0.141], [0.04, 0.034, 0.004]);
  a.box(C.joint, [0.33, 0.125, 0.15], [0.05, 0.08, 0.006]);
  a.lamp(C.ice, [0.33, 0.172, 0.151], [0.04, 0.006, 0.006]);
  a.drum(C.steel, [0.33, 0.31, 0.02], 0.05, 0.02, 0.044, 18);
  // Coil foundation, coolant manifold, fuel accumulator
  a.drum(C.slate, [0.32, 0.105, -0.29], 0.135, 0.05, 0.125, 28);
  a.drum(C.brass, [0.32, 0.135, -0.29], 0.1, 0.01, 0.1, 28);
  const quad: V[] = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 0, 1],
    [0, 0, -1],
  ];
  for (const [qx, , qz] of quad)
    a.box(C.pearl, [0.32 + qx * 0.11, 0.135, -0.29 + qz * 0.11], [0.032, 0.03, 0.032]);
  a.beam(C.brass, [-0.42, 0.105, 0.275], [0.2, 0.105, 0.275], 0.016);
  a.beam(C.frost, [-0.42, 0.1, 0.31], [0.2, 0.1, 0.31], 0.011);
  a.beam(C.brass, [0.2, 0.105, 0.275], [0.32, 0.105, 0.3], 0.016);
  a.drum(C.carbon, [0.34, 0.11, 0.31], 0.055, 0.06, 0.045, 20);
  a.ball(C.pearl, [0.34, 0.19, 0.31], [0.07, 0.07, 0.07]);
  a.drum(C.brass, [0.34, 0.19, 0.31], 0.072, 0.012, 0.072, 24);
  if (level < 2) return line;

  // LEVEL 2: circuit storey, transformer bank, bus bars
  a.box(C.carbon, [0.33, 0.355, 0.02], [0.17, 0.11, 0.21]);
  a.box(C.pearl, [0.33, 0.42, 0.02], [0.195, 0.02, 0.235]);
  a.box(C.glass, [0.417, 0.355, 0.02], [0.008, 0.08, 0.19]);
  a.box(C.glass, [0.33, 0.355, 0.127], [0.15, 0.08, 0.008]);
  [0.17, 0.11, 0.15].forEach((w, i) => {
    a.lamp(C.amber, [0.422, 0.33 + i * 0.025, 0.02], [0.004, 0.007, w]);
    a.lamp(C.amber, [0.33, 0.33 + i * 0.025, 0.132], [w * 0.8, 0.007, 0.004]);
    a.box(C.brass, [0.29 + i * 0.04, 0.437, 0.02], [0.006, 0.004, 0.15]);
  });
  a.box(C.mint, [0.33, 0.433, 0.02], [0.14, 0.006, 0.17]);
  for (const x of [0.3, 0.36])
    for (const z of [-0.025, 0.065]) a.box(C.joint, [x, 0.443, z], [0.035, 0.014, 0.04]);
  for (const x of cells) {
    a.box(C.joint, [x, 0.088, 0.385], [0.14, 0.016, 0.12]);
    a.box(C.slate, [x, 0.153, 0.385], [0.12, 0.114, 0.1]);
    for (const d of [-0.045, -0.015, 0.015, 0.045])
      a.box(C.steel, [x + d, 0.153, 0.44], [0.01, 0.09, 0.02]);
    a.box(C.pearl, [x, 0.217, 0.385], [0.13, 0.014, 0.11]);
    for (const z of [0.36, 0.41]) a.drum(C.terra, [x, 0.245, z], 0.014, 0.045, 0.009, 12);
    a.beam(C.joint, [x, 0.273, 0.36], [x, 0.18, 0.232], 0.008);
  }
  for (const z of [0.36, 0.41]) {
    a.box(C.brass, [-0.09, 0.273, z], [0.6, 0.012, 0.014]);
    a.beam(C.brass, [0.222, 0.287, z], [z < 0.4 ? 0.28 : 0.36, 0.36, 0.128], 0.007);
    a.drum(C.terra, [0.222, 0.279, z], 0.012, 0.014, 0.01, 10);
  }
  // Two blades close the circuit while the cores give, and stand open for the change of cells.
  line.turn('isolator', [0.222, 0.301, 0.385], face, -1.1, 0, (q) => -1.1 * (1 - q.engaged * pile.blade(beat(q))), () => {
    for (const z of [0.36, 0.41]) {
      a.box(C.frost, [0.193, 0.301, z], [0.066, 0.006, 0.01]);
      a.box(C.red, [0.172, 0.305, z], [0.014, 0.002, 0.01]);
    }
    a.beam(C.ochre, [0.222, 0.301, 0.357], [0.222, 0.301, 0.418], 0.005);
  });
  for (const z of [0.36, 0.41]) a.box(C.brass, [0.17, 0.288, z], [0.018, 0.0185, 0.012]);
  if (level < 3) return line;

  // LEVEL 3: discharge coil with four antenna tips (highest point y = .903)
  for (const [qx, , qz] of quad) a.beam(C.slate, [0.32 + qx * 0.048, 0.14, -0.29 + qz * 0.048], [0.32 + qx * 0.048, 0.62, -0.29 + qz * 0.048], 0.0045);
  for (let i = 0; i < 9; i++)
    a.drum(C.brass, [0.32, 0.2 + i * 0.045, -0.29], 0.075 - i * 0.003, 0.018, 0.074 - i * 0.003, 24);
  for (const [qx, , qz] of quad)
    a.beam(
      C.pearl,
      [0.32 + qx * 0.11, 0.148, -0.29 + qz * 0.11],
      [0.32 + qx * 0.055, 0.62, -0.29 + qz * 0.055],
      0.012,
      0.009,
    );
  // The coil fills with light over the three firings, then its tips let it go.
  // The two lowest turns stay dark beside the weather kit of the corner.
  for (let i = 2; i < 9; i++) {
    const y = 0.221 + i * 0.045;
    grow(line, 'coil-' + i, [0.32, y, -0.29], (q) => {
      const t = beat(q);
      return q.engaged * passage(t, 1 + 1.2 * i, 2 + 1.2 * i) * (1 - passage(t, 12.4 + 0.1 * (8 - i), 12.8 + 0.1 * (8 - i)));
    }, () => a.drum(body, [0.32, y, -0.29], 0.042, 0.022, 0.042, 14, undefined, true));
  }
  a.drum(C.pearl, [0.32, 0.625, -0.29], 0.085, 0.03, 0.078, 28);
  a.drum(C.joint, [0.32, 0.65, -0.29], 0.07, 0.02, 0.07, 24);
  a.ball(C.brass, [0.32, 0.69, -0.29], [0.1, 0.038, 0.1]);
  a.drum(C.frost, [0.32, 0.69, -0.29], 0.102, 0.008, 0.102, 28);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      a.drum(C.terra, [0.32 + sx * 0.045, 0.725, -0.29 + sz * 0.045], 0.015, 0.03, 0.011, 12);
      a.beam(
        C.frost,
        [0.32 + sx * 0.045, 0.71, -0.29 + sz * 0.045],
        [0.32 + sx * 0.07, 0.875, -0.29 + sz * 0.07],
        0.009,
        0.004,
      );
      const spark: V = [0.32 + sx * 0.07, 0.876, -0.29 + sz * 0.07];
      grow(line, 'tip' + sx + sz, spark, (q) => q.engaged * (0.35 + 0.65 * hold(beat(q), 12, 12.4, 13.4, 14.4)), () =>
        a.drum(C.ice, [spark[0], 0.889, spark[2]], 0.011, 0.026, 0.003, 6, undefined, true));
    }
  a.drum(C.carbon, [0.32, 0.735, -0.29], 0.03, 0.03, 0.022, 16);
  a.lamp(C.red, [0.32, 0.755, -0.29], [0.014, 0.012, 0.014]);
  for (const x of [0.3, 0.36]) a.beam(C.brass, [x, 0.39, -0.08], [x, 0.135, -0.2], 0.009);
  return line;
}
