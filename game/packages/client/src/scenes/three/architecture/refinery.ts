/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM_APP.md §14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { paint, TAU, type Atelier as Kit, type XYZ as V } from '../atelier';
import { crystal } from '../machinery/crystalShape';
import { batch, beat, cellsOf, crystalOf, cuts, dose, grow, hold, passage, slide, vane } from './factoryCycles';
import { up } from './motionPlan';
import { ProductionLine } from './stroke';

export function build(level: number, a: Kit, recipe?: string | null) {
  const line = new ProductionLine(a, level), kind = crystalOf(recipe), { body, tip } = cuts[kind];
  const C = paint;
  const AX = -0.26,
    AZ = -0.1,
    BX = -0.04,
    BZ = -0.28,
    HALF = Math.PI / 2;
  const polar = (x: number, z: number, r: number, t: number, y: number): V => [
    x + r * Math.cos(t),
    y,
    z + r * Math.sin(t),
  ];

  const pipe = (color: number, r: number, ...pts: V[]): void =>
    pts.forEach((p, i) => {
      const q = pts[i + 1];
      if (!q) return;
      a.beam(color, p, q, r);
      if (i + 2 < pts.length) a.ball(color, q, [r * 1.25, r * 1.25, r * 1.25]);
    });

  const column = (x: number, z: number, r: number, top: number): void => {
    const h = (top - 0.17) / 4;
    a.drum(C.carbon, [x, 0.095, z], r * 1.55, 0.03, r * 1.45, 8);
    a.drum(C.slate, [x, 0.14, z], r * 1.14, 0.06, r, 20);
    [C.frost, C.terra, C.frost, C.terra].forEach((c, i) =>
      a.drum(c, [x, 0.17 + h * (i + 0.5), z], r, h, r, 24),
    );
    for (let i = 0; i < 5; i++) a.drum(C.brass, [x, 0.17 + h * i, z], r * 1.08, 0.012, r * 1.08, 24);
    a.ball(C.pearl, [x, top, z], [r, r * 0.6, r]);
  };

  // Railed service deck; the opening is centred on angle "gap" when only 7 rails are drawn.
  const deck = (x: number, z: number, r: number, y: number, gap: number, rails: number): void => {
    const v = (i: number, h: number): V =>
      polar(x, z, r - 0.005, gap + Math.PI / 8 + (i * Math.PI) / 4, y + h);
    a.drum(C.carbon, [x, y, z], r, 0.01, r, 16);
    for (let i = 0; i < rails; i++) a.beam(C.brass, v(i, 0.045), v(i + 1, 0.045), 0.003);
    for (const i of [0, 2, 5, 7]) a.beam(C.slate, v(i, 0), v(i, 0.045), 0.003);
  };

  let bulbs = 0;
  const bulb = (x: number, z: number): void => {
    const r = 0.085,
      y = 0.22;
    a.ball(C.pearl, [x, y, z], [r, r, r]);
    a.drum(C.brass, [x, y, z], r * 1.03, 0.01, r * 1.03, 28);
    a.drum(C.steel, [x, y + r + 0.003, z], 0.018, 0.018, 0.014, 12);
    a.beam(C.brass, [0.2, y, z], [x - r + 0.005, y, z], 0.01);
    // Its valve opens to receive a batch. The sight glass follows what it holds.
    const n = bulbs++, late = 5 * n;
    a.beam(C.steel, [0.2265, y, z], [0.2265, y + 0.026, z], 0.005);
    line.turn('valve-' + n, [0.2265, y + 0.03, z], up, 0, TAU, (q) => TAU * hold((q.time + 16 - late) % 16, 9.5, 11, 14.5, 16), () => {
      a.drum(C.ochre, [0.2265, y + 0.03, z], 0.02, 0.006, 0.02, 12);
      a.box(C.pearl, [0.2265 + 0.011, y + 0.0345, z], [0.014, 0.003, 0.006]);
    });
    a.box(C.black, [x, y, z + r + 0.004], [0.022, 0.1, 0.01]);
    line.move('level-' + n, { kind: 'column', floor: y - 0.044 }, (joint, q) =>
      joint.stretch(1, y - 0.044, q.engaged * batch.stock((q.time + 16 - late) % 16)), () =>
      a.lamp(body, [x, y, z + r + 0.0105], [0.014, 0.088, 0.002]));
    for (let i = 0; i < 5; i++) {
      const t = i * Math.PI * 0.4 + 0.3,
        n = t + Math.PI * 0.4;
      a.beam(C.slate, polar(x, z, r, t, 0.08), polar(x, z, r, t, y), 0.006);
      a.beam(C.joint, polar(x, z, r, t, 0.09), polar(x, z, r, n, 0.19), 0.003);
    }
  };

  // LEVEL 1: twin columns, spiral stair, control block, first bulb, pipe rack
  const span = Math.atan2(BZ - AZ, BX - AX);
  column(AX, AZ, 0.06, 0.74);
  column(BX, BZ, 0.048, 0.66);
  deck(AX, AZ, 0.105, 0.58, span, level > 1 ? 7 : 8);
  const stair = (i: number, r: number, h: number): V =>
    polar(AX, AZ, r, 0.5 + i * 0.37, 0.12 + i * 0.023 + h);
  for (let i = 0; i < 20; i++) {
    a.box(C.steel, stair(i, 0.084, 0), [0.046, 0.007, 0.036], [0, -(0.5 + i * 0.37), 0]);
    if (i % 2 === 0) a.beam(C.brass, stair(i, 0.108, 0.045), stair(i + 2, 0.108, 0.045), 0.003);
    if (i % 4 === 0) a.beam(C.slate, stair(i, 0.106, 0), stair(i, 0.108, 0.045), 0.0025);
  }
  a.box(C.carbon, [-0.2, 0.1, 0.27], [0.38, 0.04, 0.24]);
  a.box(C.glass, [-0.2, 0.175, 0.27], [0.34, 0.11, 0.2]);
  a.box(C.pearl, [-0.2, 0.24, 0.27], [0.37, 0.02, 0.23]);
  a.box(C.pearl, [-0.25, 0.285, 0.25], [0.2, 0.07, 0.14]);
  a.box(C.cobalt, [-0.25, 0.326, 0.25], [0.22, 0.012, 0.16]);
  a.lamp(C.amber, [-0.25, 0.29, 0.321], [0.16, 0.026, 0.004]);
  a.lamp(C.amber, [-0.149, 0.29, 0.25], [0.004, 0.026, 0.1]);
  for (let i = 0; i < 5; i++) a.box(C.joint, [-0.36 + i * 0.08, 0.175, 0.372], [0.01, 0.11, 0.008]);
  for (const z of [0.18, 0.27, 0.36]) a.box(C.joint, [-0.028, 0.175, z], [0.008, 0.11, 0.01]);
  a.box(C.pearl, [-0.2, 0.13, 0.372], [0.34, 0.02, 0.012]);
  a.box(C.pearl, [-0.028, 0.13, 0.27], [0.012, 0.02, 0.2]);
  for (const x of [-0.32, -0.16]) a.lamp(C.amber, [x, 0.18, 0.371], [0.06, 0.05, 0.004]);
  a.box(C.black, [-0.026, 0.16, 0.315], [0.014, 0.08, 0.045]);
  a.lamp(C.ice, [-0.022, 0.207, 0.315], [0.008, 0.008, 0.045]);
  a.box(C.steel, [-0.07, 0.27, 0.3], [0.09, 0.04, 0.09]);
  a.drum(C.joint, [-0.07, 0.293, 0.3], 0.032, 0.008, 0.032, 16);
  vane(line, 'hall', [-0.07, 0.3055, 0.3], 0.036, 1.6);
  a.beam(C.frost, [-0.32, 0.33, 0.2], [-0.32, 0.42, 0.2], 0.004, 0.002);
  bulb(0.33, -0.1);
  pipe(
    C.frost,
    0.009,
    [AX, 0.75, AZ],
    [AX, 0.81, AZ],
    [-0.135, 0.81, AZ],
    [-0.135, 0.22, AZ],
    [0.165, 0.22, AZ],
  );
  pipe(
    C.brass,
    0.009,
    [BX, 0.64, BZ],
    [BX, 0.72, BZ],
    [0.07, 0.72, BZ],
    [0.07, 0.22, BZ],
    [0.2, 0.22, BZ],
  );
  for (const z of [-0.34, -0.07, 0.2]) {
    for (const x of [0.145, 0.22]) a.beam(C.carbon, [x, 0.08, z], [x, 0.2, z], 0.007);
    a.beam(C.carbon, [0.14, 0.2, z], [0.225, 0.2, z], 0.008);
  }
  pipe(C.brass, 0.012, [0.2, 0.22, -0.36], [0.2, 0.22, 0.2]);
  pipe(C.mint, 0.01, [0.165, 0.22, -0.34], [0.165, 0.22, 0.235], [0.165, 0.14, 0.235]);
  a.box(C.slate, [0.135, 0.09, 0.235], [0.13, 0.02, 0.05]);
  a.drum(C.cobalt, [0.104, 0.13, 0.235], 0.018, 0.058, 0.018, 14, [0, 0, HALF]);
  a.box(C.slate, [0.104, 0.106, 0.235], [0.04, 0.016, 0.03]);
  const wheel: V = [0.1385, 0.131, 0.235];
  line.turn('pump', wheel, [1, 0, 0], 0, TAU, (q) => (TAU * q.time) / 1.2, () => {
    a.drum(C.ochre, wheel, 0.028, 0.006, 0.028, 16, [0, 0, HALF]);
    for (const s of [-1, 1]) a.box(C.pearl, [0.1385, 0.131 + s * 0.017, 0.235], [0.008, 0.012, 0.008]);
  });
  // A crystal hangs in the open bath. It comes out smaller, and the bath takes its colour.
  const px = -0.02, pz = 0.045, rim = 0.052;
  a.drum(C.carbon, [px, 0.093, pz], 0.062, 0.026, 0.058, 16);
  for (let i = 0; i < 12; i++) {
    const t = (i * TAU) / 12;
    a.box(i % 3 ? C.pearl : C.brass, [px + rim * Math.sin(t), 0.158, pz + rim * Math.cos(t)], [0.029, 0.11, 0.007], [0, t, 0]);
  }
  a.drum(body, [px, 0.126, pz], 0.046, 0.04, 0.046, 16, undefined, true);
  a.beam(C.slate, [px - 0.076, 0.08, pz], [px - 0.076, 0.43, pz], 0.011);
  a.beam(C.ochre, [px - 0.076, 0.42, pz], [px + 0.012, 0.42, pz], 0.01);
  a.drum(C.brass, [px, 0.42, pz], 0.017, 0.028, 0.017, 12, [HALF, 0, 0]);
  const dip = 0.118, eye = 0.345, held: V = [px, eye - 0.007, pz];
  const down = (q: { time: number }): V => [0, -dip * batch.dip(beat(q)), 0];
  slide(line, 'cup', [0, -dip, 0], [0, 0, 0], down, () => {
    a.box(C.brass, [px, eye, pz], [0.034, 0.012, 0.034]);
  });
  line.move('rope', { kind: 'column', floor: eye + 0.0066 }, (joint, q) =>
    joint.stretch(1, 0.4025, 1 + (dip * batch.dip(beat(q))) / (0.4025 - eye - 0.0066)), () =>
    a.beam(C.joint, [px, eye + 0.0066, pz], [px, 0.4025, pz], 0.003));
  grow(line, 'crystal', held, (q) => 1 - 0.86 * batch.dissolved(beat(q)), () => a.as('detail', () => crystal(a, kind, [px, held[1] - 0.069, pz], 0.03, 0.068)),
    { low: [0, -dip, 0], high: [0, 0, 0], at: down });
  // Overheads leave the columns by the two tall pipes.
  dose(line, 'over-a', [-0.135, 0.79, AZ + 0.0125], [-0.135, 0.245, AZ + 0.0125], 0.003, tip, 0, 4);
  dose(line, 'over-b', [0.07, 0.7, BZ + 0.0125], [0.07, 0.245, BZ + 0.0125], 0.003, tip, 2, 4);
  dose(line, 'rack', [0.2, 0.236, -0.27], [0.2, 0.236, 0.175], 0.0035, body, 1, 3.2);
  // Full cells leave the hall on their tray and pass under the outer hood.
  const cells = cellsOf(kind), from = -0.255, way = 0.27, belt = 0.1135, lane = 0.4135;
  a.box(C.carbon, [-0.105, 0.0965, lane], [0.36, 0.033, 0.05]);
  a.box(C.joint, [-0.105, 0.1115, lane], [0.35, 0.003, 0.038]);
  for (const x of [-0.27, 0.06]) {
    for (const z of [-0.0225, 0.0225]) a.box(C.pearl, [x, 0.137, lane + z], [0.034, 0.05, 0.005]);
    a.box(C.terra, [x, 0.164, lane], [0.04, 0.006, 0.054]);
  }
  const place = (q: { time: number }) => passage(beat(q), 11.6, 15.6), tray: V = [from, belt, lane];
  grow(line, 'tray', tray, (q) => passage(beat(q), 10.6, 11.4) - passage(beat(q), 15.6, 15.98), () => a.as('detail', () => {
    a.box(C.steel, [from, belt + 0.002, lane], [0.05, 0.004, 0.036]);
    for (let i = 0; i < cells; i++) {
      const x = from + (cells > 2 ? (i % 2 ? 0.012 : -0.012) : i ? 0.012 : -0.012), z = lane + (cells > 2 ? (i < 2 ? -0.009 : 0.009) : 0);
      a.drum(body, [x, belt + 0.016, z], 0.0068, 0.024, 0.0068, 8, undefined, true);
      a.drum(C.frost, [x, belt + 0.03, z], 0.0078, 0.006, 0.0078, 8);
    }
  }), { low: [0, 0, 0], high: [way, 0, 0], at: (q) => [way * place(q), 0, 0] });
  a.ball(C.brass, [0.165, 0.135, 0.235], [0.022, 0.022, 0.022]);
  a.box(C.slate, [0.06, 0.2, 0.2], [0.17, 0.012, 0.03]);

  // LEVEL 2: linked catwalks, braced trestle, second bulb, heat exchangers
  if (level >= 2) {
    const link = (along: number, side: number, y: number): V => [
      AX + along * Math.cos(span) - side * Math.sin(span),
      y,
      AZ + along * Math.sin(span) + side * Math.cos(span),
    ];
    deck(BX, BZ, 0.093, 0.58, span + Math.PI, 7);
    a.box(C.carbon, link(0.148, 0, 0.58), [0.11, 0.01, 0.06], [0, -span, 0]);
    for (const s of [-1, 1]) {
      a.beam(C.brass, link(0.1, s * 0.028, 0.625), link(0.196, s * 0.028, 0.625), 0.003);
      a.beam(C.carbon, link(0.148, s * 0.05, 0.08), link(0.148, s * 0.028, 0.575), 0.006);
    }
    for (let i = 0; i < 4; i++) {
      const s = i % 2 === 0 ? 1 : -1,
        w = (k: number): number => 0.05 - k * 0.0055;
      a.beam(
        C.slate,
        link(0.148, s * w(i), 0.08 + i * 0.123),
        link(0.148, -s * w(i + 1), 0.203 + i * 0.123),
        0.0035,
      );
    }
    bulb(0.33, -0.32);
    a.box(C.slate, [0.24, 0.087, 0.3625], [0.32, 0.014, 0.15]);
    for (const x of [0.17, 0.31]) a.box(C.carbon, [x, 0.115, 0.3625], [0.02, 0.05, 0.13]);
    for (const z of [0.325, 0.4]) {
      a.drum(z < 0.35 ? C.steel : C.pearl, [0.24, 0.14, z], 0.033, 0.28, 0.033, 20, [0, 0, HALF]);
      for (const x of [0.115, 0.365]) a.drum(C.brass, [x, 0.14, z], 0.037, 0.014, 0.037, 20, [0, 0, HALF]);
    }
    a.beam(C.mint, [0.34, 0.17, 0.325], [0.34, 0.17, 0.4], 0.009);
    a.drum(C.slate, [0.24, 0.176, 0.3625], 0.045, 0.02, 0.045, 20);
    vane(line, 'exchanger', [0.24, 0.1955, 0.3625], 0.044, 1.1);
    a.beam(C.mint, [0.165, 0.135, 0.235], [0.165, 0.14, 0.31], 0.01);
  }

  // LEVEL 3: third bulb, lattice flare stack, upper deck, ladder, beacons
  if (level >= 3) {
    bulb(0.33, 0.12);
    const FX = 0.1,
      FZ = -0.4,
      bay = 0.64 / 3;
    const truss = (sx: number, sz: number, y: number): V => {
      const w = 0.04 - (0.027 * (y - 0.08)) / 0.64;
      return [FX + sx * w, y, FZ + sz * w];
    };
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) a.beam(C.carbon, truss(sx, sz, 0.08), truss(sx, sz, 0.72), 0.005, 0.004);
    for (let j = 0; j < 3; j++) {
      const lo = 0.08 + j * bay,
        hi = lo + bay;
      a.beam(C.slate, truss(-1, 1, lo), truss(1, 1, hi), 0.003);
      a.beam(C.slate, truss(1, -1, lo), truss(1, 1, hi), 0.003);
    }
    a.beam(C.frost, [FX, 0.08, FZ], [FX, 0.83, FZ], 0.011);
    a.drum(C.joint, [FX, 0.845, FZ], 0.013, 0.04, 0.02, 14);
    // The flame rises with each surplus. It never goes out while the plant runs.
    grow(line, 'flame', [FX, 0.8665, FZ], (q) => q.engaged * (0.5 + 0.5 * hold(q.time % 8, 4.6, 5.4, 6.6, 7.8)), () => {
      a.drum(C.ochre, [FX, 0.8795, FZ], 0.013, 0.026, 0.017, 8, undefined, true);
      a.drum(C.amber, [FX, 0.903, FZ], 0.017, 0.021, 0.002, 8, undefined, true);
    });
    a.beam(C.brass, [0.2, 0.22, -0.36], [FX, 0.22, FZ], 0.009);
    const climb = 1.1;
    deck(AX, AZ, 0.105, 0.7, climb, 7);
    const rung = (s: number, y: number): V => polar(AX, AZ, 0.076, climb + s * 0.16, y);
    for (const s of [-1, 1]) a.beam(C.brass, rung(s, 0.585), rung(s, 0.745), 0.003);
    for (let i = 0; i < 4; i++)
      a.beam(C.steel, rung(-1, 0.61 + i * 0.027), rung(1, 0.61 + i * 0.027), 0.0025);
    a.beam(C.brass, [AX, 0.81, AZ], [AX, 0.89, AZ], 0.004);
    a.lamp(C.red, [AX, 0.897, AZ], [0.014, 0.014, 0.014]);
    a.beam(C.brass, [BX, 0.72, BZ], [BX, 0.8, BZ], 0.004);
    a.lamp(C.red, [BX, 0.807, BZ], [0.014, 0.014, 0.014]);
    a.lamp(C.blue, [0.24, 0.088, 0.439], [0.24, 0.006, 0.004]);
  }
  return line;
}
