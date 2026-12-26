/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { paint, type Atelier as Kit, type XYZ as V } from '../atelier';

export function build(level: number, a: Kit, gas: string): void {
  const { pearl, frost, steel, slate, carbon, joint, black, glass, ochre, amber, blue, red, brass } =
    paint;
  const cobalt = gas === 'hydrogen' ? paint.terra : gas === 'deuterium' ? 0x683da3 : paint.cobalt;
  const Q = Math.PI / 4;
  const polar = (x: number, z: number, r: number, t: number, y: number): V => [
    x + r * Math.cos(t),
    y,
    z + r * Math.sin(t),
  ];

  const pipe = (color: number, r: number, pts: V[]) => {
    let prev: V | undefined;
    pts.forEach((p, i) => {
      if (prev) a.beam(color, prev, p, r);
      if (i > 0 && i < pts.length - 1) a.ball(color, p, [r * 1.25, r * 1.25, r * 1.25]);
      prev = p;
    });
  };
  // Handwheel on a stem, facing outward along ground angle t
  const wheel = (p: V, t: number) => {
    const out = (d: number, side = 0, up = 0): V => [
      p[0] + d * Math.cos(t) - side * Math.sin(t),
      p[1] + up,
      p[2] + d * Math.sin(t) + side * Math.cos(t),
    ];
    a.beam(brass, p, out(0.04), 0.006);
    a.beam(ochre, out(0.036), out(0.042), 0.026);
    a.beam(black, out(0.035), out(0.043), 0.019);
    a.beam(ochre, out(0.044, -0.022), out(0.044, 0.022), 0.003);
    a.beam(ochre, out(0.044, 0, -0.022), out(0.044, 0, 0.022), 0.003);
  };
  // Domed pressure vessel: lo/hi bound the straight shell, bands are strap heights
  const vessel = (x: number, z: number, r: number, lo: number, hi: number, bands: number[]) => {
    const crown = hi + r / 2;
    a.drum(slate, [x, 0.105, z], r * 1.15, 0.05, r * 1.08, 8);
    for (let i = 0; i < 4; i++) {
      const t = Q + i * 2 * Q;
      a.beam(carbon, polar(x, z, r * 1.02, t, 0.125), polar(x, z, r * 0.96, t, lo + 0.03), 0.01);
    }
    a.drum(pearl, [x, (lo + hi) / 2, z], r, hi - lo, r, 32);
    for (const y of [lo, hi]) a.ball(frost, [x, y, z], [r, r / 2, r]);
    for (const y of bands) {
      a.drum(cobalt, [x, y, z], r * 1.03, 0.026, r * 1.03, 32);
      a.box(brass, polar(x, z, r * 1.04, Q, y), [0.02, 0.032, 0.012], [0, Q, 0]);
    }
    a.drum(brass, [x, crown + 0.01, z], 0.022, 0.03, 0.018, 12);
    a.ball(steel, [x, crown + 0.025, z], [0.014, 0.014, 0.014]);
    if (r > 0.08) {
      const s0 = polar(x, z, r + 0.01, Q, lo + 0.07),
        s1 = polar(x, z, r + 0.01, Q, lo + 0.2);
      a.beam(glass, s0, s1, 0.013);
      for (const s of [s0, s1]) a.ball(brass, s, [0.017, 0.01, 0.017]);
    }
  };
  const catwalk = (x: number, z: number, r: number, y: number, n: number) => {
    a.drum(steel, [x, y, z], r + 0.035, 0.008, r + 0.035, 24);
    for (let i = 0; i < n; i++) {
      const t = (i * 2 * Math.PI) / n,
        u = ((i + 1) * 2 * Math.PI) / n,
        top = polar(x, z, r + 0.029, t, y + 0.045);
      a.beam(slate, polar(x, z, r + 0.029, t, y), top, 0.003);
      a.beam(brass, top, polar(x, z, r + 0.029, u, y + 0.045), 0.0035);
    }
  };
  const stack = (x: number, top: number) => {
    a.drum(steel, [x, (0.27 + top) / 2, 0.18], 0.015, top - 0.27, 0.015, 14);
    a.drum(brass, [x, 0.3, 0.18], 0.02, 0.012, 0.02, 14);
    a.drum(carbon, [x, top, 0.18], 0.015, 0.03, 0.021, 14);
  };

  // LEVEL 1: twin vessels (screen right) and pump house (screen left)
  a.box(carbon, [0.21, 0.0925, -0.2], [0.48, 0.025, 0.46]);
  a.box(carbon, [-0.24, 0.0925, 0.24], [0.4, 0.025, 0.36]);
  vessel(0.32, -0.3, 0.095, 0.2, 0.6, [0.235, 0.56]);
  vessel(0.1, -0.12, 0.095, 0.2, 0.6, [0.235, 0.56]);
  catwalk(0.32, -0.3, 0.095, 0.47, 6);
  catwalk(0.1, -0.12, 0.095, 0.47, 6);
  a.box(slate, [-0.25, 0.12, 0.25], [0.26, 0.03, 0.22]);
  a.box(pearl, [-0.25, 0.185, 0.25], [0.24, 0.16, 0.2]);
  a.box(slate, [-0.25, 0.274, 0.25], [0.27, 0.018, 0.23]);
  a.box(carbon, [-0.24, 0.303, 0.27], [0.15, 0.04, 0.11]);
  a.box(glass, [-0.24, 0.335, 0.27], [0.12, 0.026, 0.08]);
  a.box(black, [-0.25, 0.21, 0.351], [0.19, 0.05, 0.006]);
  for (const x of [-0.31, -0.25, -0.19]) a.lamp(amber, [x, 0.21, 0.354], [0.05, 0.034, 0.006]);
  a.box(carbon, [-0.129, 0.185, 0.305], [0.008, 0.1, 0.05]);
  a.lamp(amber, [-0.128, 0.246, 0.305], [0.008, 0.01, 0.05]);
  const corners: [number, number][] = [
    [-0.13, 0.35],
    [-0.37, 0.35],
    [-0.13, 0.15],
  ];
  for (const [x, z] of corners) a.box(frost, [x, 0.19, z], [0.022, 0.17, 0.022]);
  for (const y of [0.2, 0.22, 0.24]) a.box(slate, [-0.128, y, 0.205], [0.014, 0.006, 0.08], [0, 0, -0.45]);
  stack(-0.33, 0.46);
  a.box(joint, [-0.085, 0.113, 0.2], [0.05, 0.018, 0.09]);
  a.drum(cobalt, [-0.085, 0.147, 0.2], 0.028, 0.11, 0.028, 18, [Math.PI / 2, 0, 0]);
  for (const z of [0.15, 0.25])
    a.drum(joint, [-0.085, 0.147, z], 0.033, 0.01, 0.033, 18, [Math.PI / 2, 0, 0]);
  pipe(brass, 0.012, [
    [-0.085, 0.15, 0.15],
    [-0.085, 0.15, 0.06],
    [0.1, 0.15, 0.06],
    [0.1, 0.24, 0.06],
    [0.1, 0.24, -0.03],
  ]);
  pipe(brass, 0.011, [
    [0.1, 0.66, -0.12],
    [0.1, 0.7, -0.12],
    [0.32, 0.7, -0.3],
    [0.32, 0.66, -0.3],
  ]);
  wheel([0.02, 0.15, 0.06], Math.PI / 2);
  wheel(polar(0.32, -0.3, 0.095, 0.35, 0.36), 0.35);

  // LEVEL 2: main processing column and tri-legged cryogenic riser
  if (level >= 2) {
    const cx = -0.17,
      cz = -0.2,
      rx = -0.33;
    a.box(carbon, [-0.21, 0.09, -0.19], [0.34, 0.02, 0.4]);
    vessel(cx, cz, 0.115, 0.21, 0.79, [0.245, 0.5, 0.655]);
    catwalk(cx, cz, 0.115, 0.58, 8);
    for (const t of [1.38, 1.6])
      a.beam(steel, polar(cx, cz, 0.129, t, 0.13), polar(cx, cz, 0.129, t, 0.58), 0.004);
    for (let i = 0; i < 5; i++) {
      const y = 0.18 + i * 0.08;
      a.beam(frost, polar(cx, cz, 0.129, 1.38, y), polar(cx, cz, 0.129, 1.6, y), 0.003);
    }
    a.beam(brass, [0.1, 0.7, -0.12], [cx, 0.7, cz], 0.011);
    a.lamp(red, [cx, 0.889, cz], [0.012, 0.012, 0.012]);
    stack(-0.27, 0.52);
    a.drum(carbon, [rx, 0.13, 0], 0.034, 0.07, 0.028, 16);
    pipe(frost, 0.02, [
      [rx, 0.14, 0],
      [rx, 0.76, 0],
      [cx, 0.76, cz],
    ]);
    for (const y of [0.28, 0.42, 0.64]) a.drum(brass, [rx, y, 0], 0.027, 0.018, 0.027, 16);
    for (let i = 0; i < 3; i++) {
      const t = Math.PI + (i * 2 * Math.PI) / 3;
      a.beam(slate, polar(rx, 0, 0.09, t, 0.11), polar(rx, 0, 0.018, t, 0.42), 0.01, 0.007);
      a.drum(joint, polar(rx, 0, 0.09, t, 0.097), 0.018, 0.034, 0.014, 10);
    }
    wheel([rx, 0.52, 0], Q);
  }

  // LEVEL 3: rear vessel array, compressor bottles and finned heat exchanger
  if (level >= 3) {
    a.box(carbon, [0.21, 0.089, 0.24], [0.46, 0.018, 0.36]);
    for (const x of [-0.02, 0.14]) vessel(x, -0.38, 0.055, 0.17, 0.7, [0.3, 0.58]);
    pipe(brass, 0.01, [
      [0.14, 0.73, -0.38],
      [0.14, 0.77, -0.38],
      [-0.02, 0.77, -0.38],
      [-0.17, 0.77, -0.2],
    ]);
    stack(-0.21, 0.58);
    for (const z of [0.13, 0.22, 0.31]) {
      a.drum(pearl, [0.37, 0.198, z], 0.035, 0.204, 0.035, 20);
      a.ball(frost, [0.37, 0.3, z], [0.035, 0.022, 0.035]);
      a.drum(cobalt, [0.37, 0.24, z], 0.037, 0.02, 0.037, 20);
    }
    a.beam(brass, [0.37, 0.33, 0.11], [0.37, 0.33, 0.34], 0.01);
    wheel([0.37, 0.33, 0.34], Math.PI / 2);
    a.box(joint, [0.14, 0.17, 0.27], [0.22, 0.12, 0.09]);
    for (let i = 0; i < 8; i++) a.box(steel, [0.042 + i * 0.028, 0.18, 0.27], [0.006, 0.16, 0.14]);
    for (const z of [0.23, 0.31]) a.beam(brass, [0.02, 0.245, z], [0.26, 0.245, z], 0.008);
    a.lamp(blue, [0.14, 0.102, 0.385], [0.2, 0.008, 0.012]);
  }
}
