/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { paint, type Atelier as Kit, type XYZ as V } from '../atelier';

export function build(variant: number, grade: number, enhanced: boolean, a: Kit): void {
  const C = paint;
  const TAU = Math.PI * 2,
    AX: V = [0, 0, Math.PI / 2],
    AZ: V = [Math.PI / 2, 0, 0],
    O: V = [0, 0, 0];
  const g = Math.max(1, Math.min(3, Math.round(grade))),
    v = ((Math.trunc(variant) % 7) + 7) % 7;
  const cyl = (c: number, p: V, r: number, h: number, e: V = O) => a.drum(c, p, r, h, r, 20, e);
  const pipe = (c: number, r: number, start: V, ...rest: V[]) => {
    let p = start;
    for (const q of rest) {
      a.beam(c, p, q, r);
      a.ball(c, q, [r * 1.25, r * 1.25, r * 1.25]);
      p = q;
    }
  };
  const ram = (p: V, q: V, r: number) => {
    // hydraulic sleeve, polished rod, clevis pins
    const m: V = [p[0] * 0.45 + q[0] * 0.55, p[1] * 0.45 + q[1] * 0.55, p[2] * 0.45 + q[2] * 0.55];
    a.beam(C.slate, p, m, r);
    a.beam(C.frost, m, q, r * 0.55);
    for (const e of [p, q]) a.ball(C.brass, e, [r * 1.3, r * 1.3, r * 1.3]);
  };
  const hoop = (c: number, p: V, r: number, t: number, n: number, axis: number, from = 0, sweep = TAU) => {
    const at = (i: number): V => {
      const q = from + (sweep * i) / n,
        u = r * Math.cos(q),
        w = r * Math.sin(q);
      return axis === 1 ? [p[0] + u, p[1], p[2] + w] : [p[0] + u, p[1] + w, p[2]];
    };
    for (let i = 0; i < n; i++) a.beam(c, at(i), at(i + 1), t);
  };
  const staves = (lit: boolean, c: number, p: V, r: number, size: V, n: number, phase = 0) => {
    for (let i = 0; i < n; i++) {
      const q = phase + (i * TAU) / n;
      a.box(c, [p[0] + r * Math.cos(q), p[1], p[2] + r * Math.sin(q)], size, [0, -q, 0], lit);
    }
  };
  const melt = (c: number, p: V, r: number, e: V = O) => {
    // three panels approximate a glowing disc
    a.lamp(c, p, [r * 1.8, 0.02, r * 0.68], e);
    a.lamp(c, p, [r * 0.68, 0.02, r * 1.8], e);
    a.lamp(c, p, [r * 1.34, 0.02, r * 1.34], e);
  };

  // Shared open chassis: skids and pads rest on the sled at y = -0.35
  for (const z of [-0.5, 0.5]) {
    a.box(C.carbon, [0, -0.3, z], [1.6, 0.1, 0.1]);
    a.box(C.slate, [0, -0.235, z * 0.44], [1.5, 0.07, 0.07]);
    for (const x of [-0.76, 0.76]) {
      a.box(C.steel, [x, -0.28, z], [0.16, 0.14, 0.16]);
      a.drum(C.brass, [x, -0.195, z], 0.035, 0.05, 0.035, 6);
      if (enhanced) {
        a.lamp(C.amber, [x, -0.28, z * 1.17], [0.09, 0.03, 0.012]);
        a.box(C.brass, [x, -0.215, z], [0.172, 0.02, 0.172]);
      }
    }
  }
  for (const x of [-0.62, 0, 0.62]) a.box(C.steel, [x, -0.3, 0], [0.1, 0.08, 0.92]);
  a.box(C.pearl, [-0.5, -0.17, 0.5], [0.2, 0.16, 0.1]);
  a.lamp(C.amber, [-0.5, -0.15, 0.553], [0.14, 0.05, 0.012]);
  if (g > 1) {
    a.beam(C.brass, [-0.68, -0.285, 0.57], [0.68, -0.285, 0.57], 0.018);
    for (const x of [-0.45, -0.15, 0.15, 0.45]) a.box(C.joint, [x, -0.285, 0.565], [0.04, 0.06, 0.05]);
  }
  if (g > 2) {
    a.beam(C.cobalt, [-0.68, -0.325, 0.57], [0.68, -0.325, 0.57], 0.014);
    a.beam(C.terra, [0.82, -0.3, -0.42], [0.82, -0.3, 0.42], 0.02);
  }

  if (v === 0) {
    // Arc furnace: open crucible, three electrodes, transformer
    const cx = -0.12,
      fins = 3 + 2 * g;
    a.drum(C.carbon, [cx, -0.07, 0], 0.27, 0.22, 0.4, 24);
    cyl(C.pearl, [cx, 0.16, 0], 0.42, 0.24);
    cyl(C.slate, [cx, 0.06, 0], 0.435, 0.04);
    cyl(C.brass, [cx, 0.26, 0], 0.435, 0.04);
    cyl(C.ochre, [cx, 0.285, 0], 0.38, 0.02);
    hoop(C.carbon, [cx, 0.3, 0], 0.4, 0.035, 18, 1);
    melt(C.amber, [cx, 0.297, 0], 0.37);
    staves(false, C.slate, [cx, 0.16, 0], 0.43, [0.04, 0.2, 0.07], 12);
    staves(true, C.ochre, [cx, 0.16, 0], 0.42, [0.02, 0.09, 0.06], 12, TAU / 24);
    for (const s of [-1, 1]) {
      a.box(C.slate, [cx + s * 0.5, 0, 0], [0.1, 0.42, 0.52]);
      cyl(C.brass, [cx + s * 0.49, 0.14, 0], 0.1, 0.18, AX);
      if (g > 1) ram([cx + s * 0.24, -0.22, 0.5], [cx + s * 0.24, 0.1, 0.38], 0.03);
    }
    a.box(C.slate, [cx, 0.24, 0.48], [0.14, 0.05, 0.16], [0.3, 0, 0]);
    a.lamp(C.amber, [cx, 0.27, 0.48], [0.07, 0.02, 0.16], [0.3, 0, 0]);
    a.lamp(C.amber, [cx, 0.06, 0.54], [0.03, 0.3, 0.03]);
    a.box(C.carbon, [cx, -0.17, 0.5], [0.2, 0.16, 0.14]);
    a.lamp(C.ochre, [cx, -0.085, 0.5], [0.14, 0.015, 0.09]);
    a.box(C.steel, [-0.72, -0.2, -0.36], [0.22, 0.1, 0.36]);
    a.drum(C.slate, [-0.72, 0.36, -0.36], 0.075, 1.06, 0.06);
    a.box(C.pearl, [-0.7, 0.84, -0.34], [0.2, 0.16, 0.2]);
    if (g > 1) ram([-0.6, -0.15, -0.42], [-0.62, 0.78, -0.4], 0.03);
    a.box(C.cobalt, [0.67, 0.02, -0.1], [0.3, 0.46, 0.5]);
    a.box(C.pearl, [0.67, 0.255, -0.1], [0.34, 0.04, 0.54]);
    a.lamp(C.amber, [0.67, 0.1, 0.155], [0.16, 0.08, 0.012]);
    for (let i = 0; i < fins; i++)
      a.box(C.carbon, [0.84, 0, -0.32 + (0.44 * i) / (fins - 1)], [0.04, 0.34, 0.02]);
    for (let k = 0; k < 3; k++) {
      const q = (k * TAU) / 3 + 0.5,
        ex = cx + 0.17 * Math.cos(q),
        ez = 0.17 * Math.sin(q),
        iz = -0.26 + k * 0.16;
      cyl(C.joint, [ex, 0.66, ez], 0.045, 0.6);
      a.lamp(C.ice, [ex, 0.335, ez], [0.045, 0.05, 0.045]);
      cyl(C.brass, [ex, 0.82, ez], 0.07, 0.08);
      a.beam(C.steel, [-0.7, 0.82, -0.34], [ex, 0.82, ez], 0.035);
      cyl(C.terra, [ex, 0.975, ez], 0.03, 0.05);
      a.drum(C.pearl, [0.67, 0.32, iz], 0.05, 0.1, 0.03);
      pipe(C.terra, 0.016, [0.67, 0.36, iz], [0.46, 0.8, iz * 0.7], [ex, 0.98, ez]);
    }
    if (g > 2) {
      hoop(C.brass, [cx, 0.5, 0], 0.3, 0.02, 14, 1);
      for (const x of [-0.3, 0.3]) a.beam(C.steel, [cx + x, 0.5, 0], [cx + x * 1.3, 0.3, 0], 0.018);
    }
    if (enhanced)
      for (let i = 0; i < 5; i++) a.lamp(C.amber, [-0.643, 0.1 + i * 0.13, -0.36], [0.02, 0.05, 0.05]);
  } else if (v === 1) {
    // Smelter conveyor: tipped cauldron pours into travelling moulds
    const tip: V = [0, 0, -0.5],
      on = (d: number): V => [-0.34 + 0.479 * d, 0.62 + 0.878 * d, 0];
    a.drum(C.slate, on(-0.21), 0.12, 0.06, 0.2, 20, tip);
    a.drum(C.carbon, on(-0.02), 0.22, 0.34, 0.3, 24, tip);
    a.drum(C.pearl, on(0.02), 0.285, 0.12, 0.305, 24, tip);
    cyl(C.brass, on(0.16), 0.325, 0.05, tip);
    melt(C.amber, on(0.195), 0.29, tip);
    a.box(C.slate, [0.03, 0.6, 0], [0.12, 0.05, 0.14], tip);
    a.lamp(C.amber, [0.045, 0.625, 0], [0.12, 0.02, 0.07], tip);
    a.lamp(C.amber, [0.085, 0.37, 0], [0.04, 0.46, 0.05]);
    for (const s of [-1, 1]) {
      for (const x of [-0.72, 0.04]) a.beam(C.slate, [x, -0.27, s * 0.48], [-0.34, 0.62, s * 0.4], 0.045);
      a.beam(C.steel, [-0.56, 0.1, s * 0.447], [-0.12, 0.1, s * 0.447], 0.025);
      a.box(C.pearl, [-0.34, 0.62, s * 0.4], [0.17, 0.17, 0.1]);
      cyl(C.brass, [-0.34, 0.62, s * 0.33], 0.06, 0.26, AZ);
      if (g > 1) {
        a.box(C.steel, [-0.74, -0.2, s * 0.36], [0.1, 0.1, 0.36]);
        ram([-0.74, -0.14, s * 0.34], [-0.54, 0.6, s * 0.2], 0.035);
      }
      a.box(C.pearl, [0, 0, s * 0.2], [1.62, 0.1, 0.04]);
      cyl(C.steel, [s * 0.78, 0, 0], 0.065, 0.36, AZ);
      for (const x of [-0.6, 0, 0.6]) a.box(C.steel, [x, -0.12, s * 0.2], [0.07, 0.17, 0.05]);
      for (const x of [0.44, 0.76]) a.beam(C.steel, [x, -0.26, s * 0.48], [x, 0.43, s * 0.26], 0.028);
    }
    a.box(C.black, [0, 0.05, 0], [1.6, 0.03, 0.35]);
    for (let i = 0; i < 9; i++) cyl(C.brass, [-0.72 + i * 0.18, 0, 0.225], 0.028, 0.03, AZ);
    for (let i = 0; i < 7; i++) {
      const x = 0.085 + (i - 3) * 0.22;
      a.box(C.carbon, [x, 0.1, 0], [0.17, 0.07, 0.27]);
      if (i > 2)
        a.lamp(
          i === 3 ? C.amber : i === 4 ? C.ochre : i === 5 ? C.red : C.terra,
          [x, 0.14, 0],
          [0.12, 0.015, 0.2],
        );
      else a.box(C.joint, [x, 0.137, 0], [0.12, 0.01, 0.2]);
    }
    a.box(C.pearl, [0.6, 0.45, 0], [0.44, 0.07, 0.6]);
    a.box(C.glass, [0.6, 0.37, 0.28], [0.34, 0.1, 0.02]);
    cyl(C.brass, [0.6, 0.5, 0.12], 0.13, 0.05);
    cyl(C.joint, [0.6, 0.527, 0.12], 0.105, 0.01);
    for (let i = 0; i < g + 1; i++)
      a.box(C.frost, [0.6, 0.538, 0.12], [0.2, 0.012, 0.03], [0, (i * Math.PI) / (g + 1), 0]);
    pipe(C.brass, 0.05, [0.6, 0.48, -0.14], [0.6, 0.72, -0.14], [0.6, 0.72, -0.46], [0.6, -0.24, -0.46]);
    if (g > 2) {
      cyl(C.cobalt, [0.76, 0, 0.32], 0.06, 0.2, AZ);
      pipe(
        C.cobalt,
        0.022,
        [0.42, 0.47, -0.2],
        [0.42, 0.62, -0.2],
        [0.42, 0.62, -0.44],
        [0.42, -0.25, -0.46],
      );
    }
    if (enhanced) {
      a.lamp(C.amber, [0.6, 0.45, 0.303], [0.36, 0.02, 0.012]);
      a.lamp(C.amber, [-0.34, 0.68, 0.452], [0.1, 0.02, 0.012]);
      staves(false, C.brass, [0.6, 0.5, 0.12], 0.13, [0.02, 0.06, 0.03], 8);
    }
  } else if (v === 2) {
    // Heat recovery radiator: half-sunburst of hot fins over a recuperator
    const hy = 0.2,
      hz = -0.12,
      n = 9 + 2 * g,
      arc = Math.PI - 0.28;
    for (let i = 0; i < n; i++) {
      const q = 0.14 + (arc * i) / (n - 1),
        e: V = [0, 0, q],
        at = (r: number, z: number): V => [r * Math.cos(q), hy + r * Math.sin(q), z];
      a.box(i % 2 ? C.cobalt : C.carbon, at(0.51, hz), [0.62, 0.022, 0.3], e);
      a.box(C.pearl, at(0.835, hz), [0.03, 0.07, 0.32], e);
      a.lamp(C.amber, at(0.3, hz + 0.156), [0.16, 0.026, 0.012], e);
      a.lamp(i % 2 ? C.ochre : C.red, at(0.47, hz + 0.156), [0.18, 0.02, 0.012], e);
      if (g > 2 && i % 2 === 0) a.beam(C.frost, at(0.2, hz - 0.165), at(0.8, hz - 0.165), 0.014);
      if (enhanced) a.lamp(C.amber, at(0.835, hz + 0.166), [0.018, 0.05, 0.012], e);
    }
    hoop(C.brass, [0, hy, hz + 0.17], 0.6, 0.018, 14, 2, 0.14, arc);
    hoop(C.steel, [0, hy, hz + 0.17], 0.76, 0.014, 16, 2, 0.14, arc);
    cyl(C.slate, [0, hy, hz], 0.21, 0.36, AZ);
    a.drum(C.pearl, [0, hy, 0.07], 0.17, 0.04, 0.15, 24, AZ);
    melt(C.amber, [0, hy, 0.095], 0.12, AZ);
    hoop(C.brass, [0, hy, 0.1], 0.135, 0.014, 12, 2);
    cyl(C.pearl, [0, -0.02, 0.24], 0.15, 1.1, AX);
    for (const x of [-0.4, -0.13, 0.13, 0.4]) cyl(C.brass, [x, -0.02, 0.24], 0.16, 0.04, AX);
    for (const x of [-0.265, 0, 0.265]) a.lamp(C.amber, [x, -0.02, 0.392], [0.16, 0.05, 0.012]);
    for (const s of [-1, 1]) {
      a.ball(C.steel, [s * 0.55, -0.02, 0.24], [0.1, 0.148, 0.148]);
      a.box(C.slate, [s * 0.3, -0.16, 0.24], [0.12, 0.1, 0.28]);
      a.beam(C.steel, [s * 0.4, -0.26, -0.48], [s * 0.08, hy, -0.28], 0.035);
      a.beam(C.slate, [s * 0.7, -0.26, -0.48], [s * 0.5, 0.53, -0.28], 0.026);
      pipe(C.brass, 0.032, [s * 0.3, 0.1, 0.24], [s * 0.3, 0.2, 0.2], [s * 0.15, 0.2, 0.07]);
      if (g > 1) {
        cyl(C.cobalt, [s * 0.72, -0.1, 0.24], 0.08, 0.2);
        a.ball(C.brass, [s * 0.72, 0, 0.24], [0.07, 0.04, 0.07]);
      }
    }
  } else if (v === 3) {
    // Deuterium electrolyzer: luminous pool, immersed cells, twin gas spheres
    const n = 4 + g;
    a.box(C.carbon, [0, -0.15, 0], [1.44, 0.1, 0.84]);
    a.lamp(C.glass, [0, 0.13, 0], [1.4, 0.02, 0.78]);
    for (const z of [-0.02, 0.22]) {
      a.beam(C.steel, [-0.6, 0.5, z], [0.6, 0.5, z], 0.028);
      for (let i = 0; i < n; i++) {
        const x = -0.56 + (1.12 * i) / (n - 1);
        cyl(C.glass, [x, 0.26, z], 0.055, 0.34);
        a.lamp(C.blue, [x, 0.146, z], [0.135, 0.012, 0.135]);
        a.lamp(C.ice, [x, 0.29, z + 0.056], [0.02, 0.2, 0.012]);
        cyl(C.brass, [x, 0.44, z], 0.068, 0.04);
        a.beam(C.brass, [x, 0.45, z], [x, 0.5, z], 0.02);
      }
    }
    for (const s of [-1, 1]) {
      a.box(C.pearl, [0, 0.03, s * 0.41], [1.48, 0.3, 0.05]);
      a.box(C.pearl, [s * 0.72, 0.03, 0], [0.05, 0.3, 0.78]);
      a.box(C.brass, [0, 0.19, s * 0.41], [1.52, 0.025, 0.08]);
      a.box(C.brass, [s * 0.72, 0.19, 0], [0.08, 0.025, 0.74]);
      a.ball(s < 0 ? C.pearl : C.cobalt, [s * 0.36, 0.8, -0.27], [0.23, 0.23, 0.23]);
      hoop(C.brass, [s * 0.36, 0.8, -0.27], 0.232, 0.014, 12, 1);
      cyl(C.brass, [s * 0.36, 1.032, -0.27], 0.04, 0.04);
      for (const dx of [-1, 1])
        for (const dz of [-1, 1])
          a.beam(
            C.slate,
            [s * 0.36 + dx * 0.2, dz < 0 ? 0.19 : -0.1, -0.27 + dz * 0.14],
            [s * 0.36 + dx * 0.13, 0.7, -0.27 + dz * 0.12],
            0.022,
          );
      pipe(
        C.brass,
        0.025,
        [s * 0.6, 0.5, -0.02],
        [s * 0.68, 0.5, -0.02],
        [s * 0.68, 0.8, -0.27],
        [s * 0.56, 0.8, -0.27],
      );
      a.box(C.carbon, [0.747, 0.04, s * 0.19], [0.02, 0.14, 0.26]);
      a.lamp(C.blue, [0.759, 0.04, s * 0.19], [0.012, 0.08, 0.2]);
      if (enhanced) hoop(C.brass, [s * 0.36, 0.8, -0.27], 0.232, 0.012, 12, 2);
    }
    for (let i = 0; i < 4; i++) {
      a.box(C.carbon, [-0.51 + i * 0.34, 0.04, 0.437], [0.26, 0.14, 0.02]);
      a.lamp(C.blue, [-0.51 + i * 0.34, 0.04, 0.449], [0.2, 0.08, 0.012]);
    }
    if (g > 1) for (const y of [0.74, 0.86]) a.beam(C.steel, [-0.16, y, -0.27], [0.16, y, -0.27], 0.018);
    if (g > 2) {
      cyl(C.cobalt, [0.55, -0.16, 0.5], 0.07, 0.18);
      pipe(C.frost, 0.025, [0.55, -0.08, 0.5], [0.55, 0.25, 0.5], [0.55, 0.25, 0.34], [0.55, 0.12, 0.34]);
    }
    if (enhanced) a.lamp(C.amber, [0, 0.16, 0.44], [1.3, 0.015, 0.012]);
  } else if (v === 4) {
    // Catalytic separator: banded tower, helical feed, cyclone
    const tx = -0.14,
      tz = -0.1,
      turn = (i: number): V => [
        tx + 0.3 * Math.cos(i * 0.35),
        -0.02 + (i * 0.45) / (g * 10),
        tz + 0.3 * Math.sin(i * 0.35),
      ];
    a.drum(C.carbon, [tx, -0.12, tz], 0.31, 0.18, 0.25, 24);
    for (let k = 0; k < 3; k++) {
      const r = 0.24 - k * 0.02,
        y = 0.08 + k * 0.26;
      a.drum(k === 1 ? C.frost : C.pearl, [tx, y, tz], r, 0.24, r - 0.01, 24);
      cyl(C.brass, [tx, y + 0.125, tz], r + 0.022, 0.035);
      staves(true, k === 1 ? C.mint : C.amber, [tx, y, tz], r, [0.02, 0.12, 0.05], 8, 0.39);
    }
    a.ball(C.slate, [tx, 0.74, tz], [0.19, 0.13, 0.19]);
    a.drum(C.steel, [tx, 0.93, tz], 0.05, 0.2, 0.04);
    cyl(C.brass, [tx, 1.032, tz], 0.065, 0.04);
    for (let i = 0; i < g * 10; i++) a.beam(C.cobalt, turn(i), turn(i + 1), 0.022);
    cyl(C.carbon, [tx, 0.46, tz], 0.36, 0.02);
    hoop(C.brass, [tx, 0.57, tz], 0.35, 0.01, 16, 1, 0.6, 5.7);
    for (let i = 0; i < 9; i++) {
      const q = 0.6 + (i * 5.7) / 8,
        x = tx + 0.35 * Math.cos(q),
        z = tz + 0.35 * Math.sin(q);
      a.beam(C.steel, [x, 0.46, z], [x, 0.57, z], 0.009);
    }
    cyl(C.pearl, [0.54, 0.56, 0.06], 0.19, 0.24);
    a.drum(C.steel, [0.54, 0.27, 0.06], 0.05, 0.34, 0.19, 24);
    cyl(C.carbon, [0.54, -0.08, 0.06], 0.1, 0.36);
    cyl(C.brass, [0.54, 0.69, 0.06], 0.2, 0.03);
    a.box(C.steel, [0.26, 0.59, 0.02], [0.36, 0.12, 0.1]);
    pipe(C.steel, 0.055, [0.54, 0.7, 0.06], [0.54, 0.9, 0.06], [tx, 0.9, tz]);
    for (const x of [-1, 1])
      for (const z of [-1, 1])
        a.beam(C.slate, [0.54 + x * 0.2, -0.21, z * 0.22], [0.54 + x * 0.13, 0.5, 0.06 + z * 0.13], 0.024);
    a.box(C.slate, [-0.66, -0.2, 0.24], [0.2, 0.06, 0.2]);
    cyl(C.cobalt, [-0.66, 0.1, 0.24], 0.12, 0.56);
    a.ball(C.cobalt, [-0.66, 0.38, 0.24], [0.12, 0.08, 0.12]);
    for (const y of [-0.06, 0.28]) cyl(C.brass, [-0.66, y, 0.24], 0.13, 0.03);
    a.lamp(C.mint, [-0.66, 0.11, 0.36], [0.05, 0.22, 0.012]);
    pipe(C.brass, 0.03, [-0.66, 0.44, 0.24], [-0.66, 0.64, 0.24], [-0.24, 0.64, -0.02]);
    if (g > 1) {
      hoop(C.terra, [0.54, -0.02, 0.2], 0.06, 0.01, 8, 2);
      a.beam(C.frost, [0.54, -0.02, 0.14], [0.54, -0.02, 0.2], 0.014);
    }
    if (g > 2) {
      for (const x of [-0.06, 0.06]) a.beam(C.frost, [tx + x, -0.21, 0.25], [tx + x, 0.56, 0.268], 0.01);
      for (let i = 0; i < 7; i++)
        a.beam(C.frost, [tx - 0.06, -0.12 + i * 0.09, 0.253], [tx + 0.06, -0.12 + i * 0.09, 0.253], 0.007);
    }
    if (enhanced) {
      staves(true, C.amber, [tx, 0.46, tz], 0.362, [0.012, 0.022, 0.1], 12);
      staves(false, C.brass, [0.54, 0.56, 0.06], 0.19, [0.02, 0.22, 0.03], 8);
    }
  } else if (v === 5) {
    // Purification plant: descending filter columns, dirty red to clear ice
    const z = -0.2,
      r = 0.155;
    let i = 0;
    for (const c of [C.terra, C.ochre, C.mint, C.ice]) {
      const x = -0.6 + i * 0.4,
        top = 0.82 - i * 0.15,
        h = top + 0.04,
        mid = top / 2 - 0.02;
      a.drum(C.carbon, [x, -0.12, z], 0.175, 0.18, 0.16, 20);
      cyl(c, [x, mid, z], r, h);
      cyl(C.pearl, [x, 0, z], 0.17, 0.07);
      cyl(C.pearl, [x, top, z], 0.17, 0.07);
      cyl(C.brass, [x, mid + 0.02, z], 0.165, 0.025);
      a.ball(C.pearl, [x, top + 0.03, z], [0.155, 0.08, 0.155]);
      cyl(C.brass, [x, top + 0.1, z], 0.045, 0.05);
      staves(false, C.slate, [x, mid, z], 0.16, [0.03, h, 0.035], 4, Math.PI / 4);
      a.lamp(c, [x, mid, z + r + 0.008], [0.05, h * 0.75, 0.02]);
      a.lamp(c, [x + r + 0.008, mid, z], [0.02, h * 0.75, 0.05]);
      if (i < 3) {
        pipe(
          C.brass,
          0.032,
          [x, top + 0.1, z],
          [x, top + 0.17, z],
          [x + 0.4, top + 0.17, z],
          [x + 0.4, top - 0.05, z],
        );
        if (g > 2) {
          hoop(C.terra, [x + 0.2, top + 0.17, z + 0.08], 0.05, 0.01, 8, 2);
          a.beam(C.frost, [x + 0.2, top + 0.17, z], [x + 0.2, top + 0.17, z + 0.08], 0.014);
        }
      }
      if (enhanced) staves(true, C.amber, [x, top, z], 0.171, [0.012, 0.022, 0.05], 8);
      i++;
    }
    const tubes: [number, number][] = [
      [-0.09, 0.19],
      [-0.09, 0.36],
      [0.055, 0.275],
    ];
    for (const [y, tz] of tubes) {
      cyl(C.pearl, [0.1, y, tz], 0.08, 1.2, AX);
      cyl(C.cobalt, [0.1, y, tz], 0.084, 0.1, AX);
      cyl(C.glass, [0.73, y, tz], 0.06, 0.03, AX);
      for (const x of [-0.5, 0.7]) cyl(C.brass, [x, y, tz], 0.083, 0.05, AX);
    }
    for (const x of [-0.3, 0.1, 0.5]) a.box(C.slate, [x, -0.15, 0.275], [0.05, 0.12, 0.34]);
    if (g > 1) {
      pipe(C.frost, 0.028, [0.74, 0.1, z], [0.8, 0.1, z], [0.8, 0.1, 0.275], [0.74, 0.055, 0.275]);
      pipe(C.terra, 0.032, [-0.74, 0.1, z], [-0.8, 0.1, z], [-0.8, 0.1, 0.46], [-0.78, -0.22, 0.48]);
      for (let k = 0; k < g; k++) {
        cyl(C.mint, [0.12 + k * 0.15, -0.17, 0.5], 0.05, 0.16);
        cyl(C.brass, [0.12 + k * 0.15, -0.08, 0.5], 0.03, 0.03);
      }
    }
  } else {
    // Fabrication table: portal gantry, tilting toolhead, rotor being printed
    a.box(C.slate, [0, -0.02, 0.06], [1.3, 0.1, 0.84]);
    a.box(C.pearl, [0, -0.02, 0.49], [1.34, 0.12, 0.04]);
    a.box(C.frost, [0, 0.04, 0.06], [1.24, 0.02, 0.8]);
    for (let i = 0; i < 6; i++) a.box(C.joint, [0, 0.052, -0.26 + i * 0.13], [1.2, 0.006, 0.018]);
    for (const s of [-1, 1]) {
      for (const z of [-0.24, 0.24]) a.box(C.steel, [s * 0.55, -0.14, z], [0.1, 0.16, 0.1]);
      a.box(C.pearl, [s * 0.76, 0.32, -0.26], [0.16, 1.1, 0.24]);
      a.box(C.slate, [s * 0.76, -0.12, -0.26], [0.19, 0.24, 0.28]);
      a.lamp(C.amber, [s * 0.76, 0.4, -0.134], [0.05, 0.5, 0.012]);
      if (g > 1) ram([s * 0.7, 0.48, -0.13], [s * 0.48, 0.8, -0.15], 0.026);
    }
    a.box(C.cobalt, [0, 0.84, -0.26], [1.68, 0.17, 0.16]);
    for (const y of [0.8, 0.89]) a.beam(C.frost, [-0.8, y, -0.172], [0.8, y, -0.172], 0.014);
    for (let i = 0; i < 4 + 2 * g; i++)
      a.box(C.joint, [-0.6 + i * 0.075, 0.95, -0.27], [0.06, 0.05, 0.09]);
    a.box(C.pearl, [0.1, 0.845, -0.12], [0.28, 0.26, 0.1]);
    a.box(C.slate, [0.1, 0.74, -0.03], [0.12, 0.56, 0.08]);
    a.box(C.brass, [0.1, 1.03, -0.03], [0.14, 0.03, 0.1]);
    for (const x of [0.065, 0.135]) a.beam(C.frost, [x, 0.52, 0.014], [x, 1, 0.014], 0.01);
    cyl(C.brass, [0.1, 0.45, -0.03], 0.07, 0.18, AX);
    a.beam(C.pearl, [0.1, 0.45, -0.03], [0.05, 0.29, 0.08], 0.058, 0.038);
    a.beam(C.brass, [0.05, 0.29, 0.08], [0.035, 0.24, 0.113], 0.03, 0.012);
    a.lamp(C.plasma, [0.03, 0.21, 0.125], [0.02, 0.06, 0.02]);
    cyl(C.steel, [0, 0.07, 0.16], 0.2, 0.04);
    cyl(C.brass, [0, 0.095, 0.16], 0.17, 0.012);
    a.drum(C.frost, [0, 0.14, 0.16], 0.05, 0.09, 0.035, 18);
    staves(false, C.steel, [0, 0.125, 0.16], 0.1, [0.11, 0.05, 0.016], 9);
    staves(true, C.ochre, [0, 0.153, 0.16], 0.1, [0.1, 0.008, 0.014], 9);
    a.box(C.terra, [-0.42, 0.09, 0.32], [0.16, 0.08, 0.12]);
    cyl(C.brass, [-0.42, 0.15, 0.32], 0.045, 0.05);
    if (g > 1) {
      // rotary tool magazine
      cyl(C.slate, [-0.42, 0.17, -0.06], 0.035, 0.24);
      cyl(C.cobalt, [-0.42, 0.31, -0.06], 0.15, 0.04);
      for (let i = 0; i < 8; i++)
        a.drum(
          C.brass,
          [-0.42 + 0.115 * Math.cos((i * TAU) / 8), 0.24, -0.06 + 0.115 * Math.sin((i * TAU) / 8)],
          0.008,
          0.1,
          0.02,
          10,
        );
    }
    if (g > 2) {
      // articulated handling arm
      cyl(C.carbon, [0.46, 0.09, 0.3], 0.08, 0.08);
      a.beam(C.pearl, [0.46, 0.13, 0.3], [0.52, 0.42, 0.22], 0.045, 0.035);
      a.ball(C.brass, [0.52, 0.42, 0.22], [0.05, 0.05, 0.05]);
      a.beam(C.pearl, [0.52, 0.42, 0.22], [0.28, 0.36, 0.2], 0.036, 0.026);
      a.ball(C.brass, [0.28, 0.36, 0.2], [0.036, 0.036, 0.036]);
      a.beam(C.frost, [0.28, 0.36, 0.2], [0.2, 0.24, 0.18], 0.022, 0.012);
    }
    if (enhanced) {
      a.lamp(C.amber, [0, 0.75, -0.2], [1.2, 0.014, 0.02]);
      for (let i = 0; i < 7; i++) a.lamp(C.amber, [-0.54 + i * 0.18, 0, 0.514], [0.1, 0.02, 0.012]);
    }
  }
}
