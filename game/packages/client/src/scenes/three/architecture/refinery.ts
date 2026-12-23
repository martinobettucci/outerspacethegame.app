/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { paint, type Atelier as Kit, type XYZ as V } from '../atelier';

export function build(level: number, a: Kit): void {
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

  const bulb = (x: number, z: number): void => {
    const r = 0.085,
      y = 0.22;
    a.ball(C.pearl, [x, y, z], [r, r, r]);
    a.drum(C.brass, [x, y, z], r * 1.03, 0.01, r * 1.03, 28);
    a.drum(C.steel, [x, y + r + 0.003, z], 0.018, 0.018, 0.014, 12);
    a.beam(C.brass, [0.2, y, z], [x - r + 0.005, y, z], 0.01);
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
  a.box(C.slate, [0.135, 0.095, 0.235], [0.13, 0.03, 0.05]);
  a.drum(C.cobalt, [0.115, 0.13, 0.235], 0.018, 0.08, 0.018, 14, [0, 0, HALF]);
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
    a.lamp(C.amber, [FX, 0.883, FZ], [0.02, 0.04, 0.02]);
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
}
