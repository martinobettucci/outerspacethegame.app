/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { paint, type Atelier as Kit, type XYZ as V } from '../atelier';

export function build(variant: number, grade: number, enhanced: boolean, a: Kit): void {
  const m = paint;
  const PI = Math.PI,
    kind = Math.max(0, Math.min(4, Math.floor(variant))),
    g = Math.max(1, Math.min(3, Math.round(grade)));
  const alongX: V = [0, 0, -PI / 2],
    alongZ: V = [PI / 2, 0, 0],
    sides = [-1, 1] as const;
  const mix = (p: V, q: V, t: number): V => [
    p[0] + (q[0] - p[0]) * t,
    p[1] + (q[1] - p[1]) * t,
    p[2] + (q[2] - p[2]) * t,
  ];
  const around = (o: V, r: number, t: number, axis: 0 | 1): V =>
    axis === 0
      ? [o[0], o[1] + r * Math.cos(t), o[2] + r * Math.sin(t)]
      : [o[0] + r * Math.cos(t), o[1], o[2] + r * Math.sin(t)];
  const studs = (o: V, r: number, n: number, axis: 0 | 1) => {
    for (let i = 0; i < n; i++)
      a.ball(m.brass, around(o, r, (i * 2 * PI) / n, axis), [0.014, 0.014, 0.014]);
  };
  const pipe = (color: number, r: number, path: V[], elbows = true) => {
    for (let i = 0; i < path.length - 1; i++) {
      const p = path[i],
        q = path[i + 1];
      if (!p || !q) continue;
      a.beam(color, p, q, r);
      if (elbows && i > 0) a.ball(color, p, [r * 1.3, r * 1.3, r * 1.3]);
    }
  };
  const slab = (
    color: number,
    p: V,
    q: V,
    thick: number,
    depth: number, // plate spanning two points in an XY plane
  ) =>
    a.box(
      color,
      mix(p, q, 0.5),
      [Math.hypot(q[0] - p[0], q[1] - p[1]), thick, depth],
      [0, 0, Math.atan2(q[1] - p[1], q[0] - p[0])],
    );
  const ram = (p: V, q: V, r: number) => {
    // hydraulic cylinder, gland, polished rod, clevis
    a.beam(m.carbon, p, mix(p, q, 0.58), r);
    a.beam(m.brass, mix(p, q, 0.54), mix(p, q, 0.61), r * 1.15);
    a.beam(m.frost, mix(p, q, 0.6), q, r * 0.5);
    a.ball(m.steel, q, [r, r, r]);
  };

  // Shared mounting frame: bolted pads touch the sled at y = -.35.
  for (const sx of sides) {
    a.beam(m.slate, [sx * 0.62, -0.32, -0.42], [sx * 0.62, -0.32, 0.42], 0.024);
    a.beam(m.slate, [-0.62, -0.32, sx * 0.42], [0.62, -0.32, sx * 0.42], 0.024);
    for (const sz of sides) {
      a.box(m.steel, [sx * 0.62, -0.325, sz * 0.42], [0.24, 0.05, 0.2]);
      for (const e of sides)
        a.drum(m.brass, [sx * 0.62 + e * 0.08, -0.288, sz * 0.48], 0.018, 0.026, 0.018, 6);
      if (enhanced) {
        a.lamp(m.amber, [sx * 0.62, -0.325, sz * 0.524], [0.14, 0.018, 0.012]);
        a.box(m.brass, [sx * 0.752, -0.325, sz * 0.42], [0.025, 0.04, 0.16]);
      }
    }
  }
  a.box(m.carbon, [-0.02, -0.275, 0.52], [0.26, 0.15, 0.1]);
  a.box(m.pearl, [-0.02, -0.193, 0.52], [0.28, 0.02, 0.11]);
  a.lamp(m.amber, [-0.05, -0.255, 0.573], [0.13, 0.055, 0.01]);
  for (let i = 0; i < g; i++) a.lamp(m.ice, [0.06, -0.235 - i * 0.03, 0.573], [0.022, 0.014, 0.01]);

  if (kind === 0) {
    // Lobed fuel bladders, strapped into cups and plumbed to a central mast
    const cells: [number, number, number, number, number, number][] = [
      [-0.46, 0.32, -0.22, 0.27, 0.52, m.pearl],
      [0.1, 0.22, -0.26, 0.26, 0.44, m.frost],
      [-0.12, 0.1, 0.28, 0.24, 0.36, m.glass],
      [0.52, 0.06, 0.2, 0.26, 0.34, m.pearl],
    ];
    const strap: [number, number][] = [
      [0.8, -0.95],
      [0.97, -0.56],
      [1.03, 0],
      [0.93, 0.56],
      [0.8, 0.76],
      [0.42, 0.95],
    ];
    for (const [x, y, z, r, h, skin] of cells) {
      const top = y + h + 0.07,
        f = r * 0.7;
      a.drum(m.carbon, [x, -0.26, z], r * 0.82, 0.18, r * 0.9, 20);
      a.drum(m.brass, [x, -0.165, z], r * 0.94, 0.03, r * 0.94, 20);
      for (const j of [-1, 0, 1])
        a.ball(
          skin,
          [x, y + j * 0.56 * h, z],
          [r * (1 - 0.1 * Math.abs(j)), h * 0.42, r * (1 - 0.1 * Math.abs(j))],
        );
      for (const s of sides) a.drum(m.slate, [x, y + s * 0.28 * h, z], r * 0.82, 0.045, r * 0.82, 20);
      for (let k = 0; k < 4; k++) {
        const c = Math.cos((k * PI) / 2) * r,
          d = Math.sin((k * PI) / 2) * r;
        pipe(
          m.brass,
          0.011,
          strap.map(([u, v]): V => [x + c * u, y + h * v, z + d * u]),
          false,
        );
      }
      a.box(m.carbon, [x + f, y, z + f], [0.11, 0.17, 0.035], [0, PI / 4, 0]);
      a.lamp(m.amber, [x + f + 0.013, y, z + f + 0.013], [0.055, 0.115, 0.012], [0, PI / 4, 0]);
      a.drum(m.steel, [x, y + h, z], r * 0.42, 0.09, r * 0.3, 16);
      a.drum(m.brass, [x, top, z], 0.05, 0.07, 0.05, 12);
      a.drum(m.terra, [x, top + 0.05, z], 0.07, 0.014, 0.07, 12);
      pipe(m.brass, 0.026, [
        [x, top, z],
        [0.08, top, 0.04],
      ]);
      a.ball(m.carbon, mix([x, top, z], [0.08, top, 0.04], 0.5), [0.048, 0.048, 0.048]);
    }
    a.drum(m.carbon, [0.08, 0.3, 0.04], 0.045, 1.3, 0.045, 14);
    a.drum(m.pearl, [0.08, 0.98, 0.04], 0.08, 0.08, 0.06, 14);
    a.lamp(m.amber, [0.08, 1.035, 0.04], [0.05, 0.025, 0.05]);
    a.drum(m.pearl, [0.6, -0.2, -0.34], 0.095, 0.34, 0.095, 18, alongX);
    for (let i = 0; i < 2 + g; i++)
      a.drum(m.brass, [0.47 + i * 0.065, -0.2, -0.34], 0.11, 0.016, 0.11, 18, alongX);
    pipe(m.brass, 0.024, [
      [0.6, -0.12, -0.34],
      [0.6, 0.1, -0.34],
      [0.08, 0.1, 0.04],
    ]);
    if (enhanced)
      for (let i = 0; i < 3; i++) a.lamp(m.amber, [0.08, 0.6 + i * 0.12, 0.04], [0.1, 0.018, 0.1]);
  } else if (kind === 1) {
    // Slewing turret, articulated telescopic boom, paired hose reels
    const S: V = [-0.48, 0.12, 0],
      E: V = [0.06, 0.62, 0],
      W: V = [0.6, 0.88, 0],
      T: V = [0.79, 0.97, 0];
    a.drum(m.carbon, [-0.48, -0.25, 0], 0.28, 0.2, 0.25, 28);
    a.drum(m.brass, [-0.48, -0.14, 0], 0.27, 0.03, 0.27, 28);
    studs([-0.48, -0.12, 0], 0.245, 12, 1);
    a.drum(m.pearl, [-0.48, -0.06, 0], 0.22, 0.14, 0.17, 24);
    a.ball(m.glass, [-0.36, 0, 0.17], [0.07, 0.07, 0.07]);
    a.drum(m.brass, S, 0.06, 0.38, 0.06, 18, alongZ);
    slab(m.pearl, [-0.412, 0.264, 0], [-0.061, 0.589, 0], 0.05, 0.17);
    for (let i = 0; i < 6; i++) {
      const p = mix(S, E, i / 6),
        q = mix(S, E, (i + 1) / 6),
        e = i % 2 ? 0.065 : -0.065;
      a.beam(m.steel, [p[0], p[1], e], [q[0], q[1], -e], 0.014);
    }
    a.drum(m.pearl, E, 0.085, 0.17, 0.085, 20, alongZ);
    a.drum(m.brass, E, 0.06, 0.25, 0.06, 16, alongZ);
    a.beam(m.pearl, mix(E, W, 0.1), mix(E, W, 0.6), 0.075, 0.065);
    a.beam(m.brass, mix(E, W, 0.56), mix(E, W, 0.63), 0.078);
    a.beam(m.steel, mix(E, W, 0.6), W, 0.045);
    a.ball(m.carbon, W, [0.06, 0.06, 0.06]);
    a.beam(m.frost, W, mix(W, T, 0.45), 0.032);
    a.beam(m.brass, mix(W, T, 0.4), T, 0.035, 0.075);
    a.beam(m.black, T, mix(W, T, 1.04), 0.06);
    a.lamp(m.amber, mix(W, T, 1.06), [0.03, 0.03, 0.03]);
    for (let i = 0; i < g; i++)
      a.beam(m.ochre, mix(E, W, 0.2 + i * 0.11), mix(E, W, 0.23 + i * 0.11), 0.08);
    if (g > 1) ram(mix(S, E, 0.5), [0.36, 0.69, 0], 0.028);
    for (const s of sides) {
      const z = s * 0.33;
      a.box(m.pearl, [-0.48, 0.07, s * 0.13], [0.2, 0.28, 0.05]);
      a.lamp(m.amber, [-0.48, 0.01, s * 0.16], [0.12, 0.035, 0.012]);
      a.beam(m.carbon, [S[0], S[1], s * 0.065], [E[0], E[1], s * 0.065], 0.036);
      a.box(m.steel, [0, -0.32, s * 0.13], [0.12, 0.06, 0.07]);
      ram([0, -0.3, s * 0.13], [-0.183, 0.395, s * 0.11], 0.036);
      a.drum(m.carbon, [0.4, -0.04, z], 0.12, 0.18, 0.12, 18, alongZ);
      a.drum(m.brass, [0.4, -0.04, z], 0.055, 0.27, 0.055, 16, alongZ);
      for (let i = 0; i < 5; i++)
        a.drum(
          i % 2 ? m.joint : m.terra,
          [0.4, -0.04, z + (i - 2) * 0.034],
          i % 2 ? 0.2 : 0.21,
          0.032,
          undefined,
          24,
          alongZ,
        );
      for (let i = 0; i < 6; i++)
        a.beam(
          m.pearl,
          [0.4, -0.04, s * 0.438],
          [0.4 + 0.225 * Math.cos((i * PI) / 3), -0.04 + 0.225 * Math.sin((i * PI) / 3), s * 0.438],
          0.014,
        );
      for (const e of sides) {
        const legZ = e > 0 ? s * 0.47 : s * 0.2;
        a.drum(m.slate, [0.4, -0.04, z + e * 0.09], 0.25, 0.022, 0.25, 30, alongZ);
        a.box(m.steel, [0.4, -0.335, legZ], [0.48, 0.03, 0.07]);
        for (const k of sides) a.beam(m.slate, [0.4, -0.04, legZ], [0.4 + k * 0.2, -0.325, legZ], 0.02);
      }
      pipe(m.joint, 0.022, [
        [0.4, 0.16, z],
        [0.2, 0.42, s * 0.2],
        [0.06, 0.62, s * 0.11],
        [0.35, 0.77, s * 0.085],
      ]);
      if (enhanced) a.lamp(m.amber, [0.4, -0.04, s * 0.496], [0.06, 0.06, 0.015]);
    }
  } else if (kind === 2) {
    // Hydraulic claw jaws around a fractured hexagonal fuel cartridge
    a.drum(m.carbon, [0, -0.2, 0], 0.26, 0.3, 0.18, 24);
    a.drum(m.brass, [0, -0.03, 0], 0.2, 0.04, 0.2, 24);
    a.drum(m.pearl, [0, 0.03, 0], 0.18, 0.1, 0.15, 24);
    a.drum(m.glass, [0, 0.24, 0], 0.14, 0.32, 0.14, 6);
    a.drum(m.brass, [0, 0.4, 0], 0.155, 0.035, 0.155, 6);
    a.lamp(m.amber, [0, 0.47, 0], [0.11, 0.14, 0.11]);
    a.drum(m.brass, [0.005, 0.55, 0], 0.155, 0.035, 0.155, 6, [0, 0, -0.12]);
    a.drum(m.glass, [0.02, 0.68, 0], 0.14, 0.24, 0.14, 6, [0, 0, -0.12]);
    a.drum(m.pearl, [0.036, 0.815, 0], 0.155, 0.045, 0.13, 6, [0, 0, -0.12]);
    a.drum(m.brass, [0.042, 0.86, 0], 0.05, 0.06, 0.05, 12, [0, 0, -0.12]);
    for (let i = 0; i < 6; i++)
      a.beam(
        m.slate,
        around([0, 0.08, 0], 0.145, (i * PI) / 3, 1),
        around([0, 0.41, 0], 0.145, (i * PI) / 3, 1),
        0.012,
      );
    for (const s of sides) {
      const jaw: V[] = [
        [s * 0.16, -0.1, 0],
        [s * 0.55, 0.1, 0],
        [s * 0.72, 0.45, 0],
        [s * 0.5, 0.86, 0],
      ];
      for (let k = 0; k < 3; k++) {
        const p = jaw[k],
          q = jaw[k + 1];
        if (!p || !q) continue;
        slab(m.pearl, mix(p, q, 0.08), mix(p, q, 0.92), 0.1, 0.42);
        a.drum(m.brass, p, 0.055, k === 2 ? 0.84 : 0.56, 0.055, 16, alongZ);
        for (const e of sides) {
          slab(m.carbon, [p[0], p[1], e * 0.24], [q[0], q[1], e * 0.24], 0.15, 0.05);
          if (k > 0)
            a.lamp(
              m.amber,
              mix([p[0], p[1], e * 0.268], [q[0], q[1], e * 0.268], 0.5),
              [0.17, 0.022, 0.01],
              [0, 0, Math.atan2(q[1] - p[1], q[0] - p[0])],
            );
        }
      }
      for (const u of [0.3, 0.85])
        for (const z of [-0.14, 0, 0.14]) {
          const x = s * (0.72 - 0.22 * u),
            y = 0.45 + 0.41 * u;
          a.beam(m.frost, [x - s * 0.035, y - 0.019, z], [x - s * 0.15, y - 0.08, z], 0.036, 0.006);
        }
      for (const e of sides) {
        a.beam(m.frost, [s * 0.5, 0.86, e * 0.14], [s * 0.36, 0.99, e * 0.14], 0.055, 0.012);
        ram([s * 0.7, -0.3, e * 0.38], [s * 0.72, 0.45, e * 0.38], 0.042);
      }
      for (let i = 0; i < g; i++)
        pipe(m.brass, 0.012, [
          [s * 0.2, -0.27 + i * 0.035, 0.12],
          [s * 0.42, -0.27 + i * 0.035, 0.33],
          [s * 0.7, -0.22 + i * 0.05, 0.38],
        ]);
      if (enhanced)
        for (const z of [-0.12, 0, 0.12]) a.lamp(m.amber, [s * 0.785, 0.45, z], [0.012, 0.09, 0.03]);
    }
  } else if (kind === 3) {
    // Horizontal pressure vessel, stepped cooling fins, hazard-striped barrel
    const cy = 0.3,
      fins = 6 + g;
    a.drum(m.pearl, [0, cy, 0], 0.29, 1, 0.29, 32, alongX);
    for (let i = 0; i < fins; i++)
      a.drum(
        i % 2 ? m.carbon : m.brass,
        [-0.46 + (0.48 * i) / (fins - 1), cy, 0],
        0.4 + 0.08 * Math.sin((PI * i) / (fins - 1)),
        0.022,
        undefined,
        36,
        alongX,
      );
    a.drum(m.black, [0.24, cy, 0], 0.325, 0.28, 0.325, 32, alongX);
    for (let i = 0; i < 14; i++)
      a.box(
        m.ochre,
        around([0.24, cy, 0], 0.327, (i * PI) / 7, 0),
        [0.25, 0.014, 0.07],
        [(i * PI) / 7, 0.5, 0],
      );
    a.drum(m.slate, [0.46, cy, 0], 0.35, 0.05, 0.35, 32, alongX);
    studs([0.49, cy, 0], 0.32, 14, 0);
    const caps: [number, number, number][] = [
      [0.6, 0.265, m.brass],
      [0.645, 0.205, m.carbon],
      [0.685, 0.14, m.brass],
    ];
    for (const [x, r, c] of caps) a.drum(c, [x, cy, 0], r, 0.024, r, 28, alongX);
    a.drum(m.steel, [0.74, cy, 0], 0.07, 0.16, 0.085, 18, alongX);
    a.lamp(m.amber, [0.825, cy, 0], [0.015, 0.075, 0.075]);
    for (const s of sides) {
      a.ball(m.pearl, [s * 0.5, cy, 0], [0.2, 0.29, 0.29]);
      a.box(m.carbon, [s * 0.55, -0.15, 0], [0.08, 0.4, 0.42]);
      for (const e of sides)
        a.beam(m.slate, [s * 0.55, -0.31, e * 0.42], [s * 0.55, 0.13, e * 0.25], 0.032);
    }
    for (let i = 0; i < 3; i++)
      a.box(m.ochre, [0.594, -0.19, (i - 1) * 0.12], [0.012, 0.2, 0.05], [0.5, 0, 0]);
    pipe(m.brass, 0.045, [
      [-0.66, cy, 0],
      [-0.79, cy, 0],
      [-0.79, -0.33, 0],
    ]);
    a.drum(m.steel, [-0.79, -0.335, 0], 0.08, 0.03, 0.08, 16);
    pipe(m.brass, 0.032, [
      [-0.59, 0.5, 0],
      [-0.59, 0.88, 0],
      [0.46, 0.88, 0],
      [0.46, 0.62, 0],
    ]);
    for (let i = 0; i < 1 + g; i++) {
      const x = -0.42 + (0.7 * i) / g;
      a.drum(m.carbon, [x, 0.92, 0], 0.05, 0.07, 0.04, 14);
      a.drum(m.pearl, [x, 0.995, 0], 0.035, 0.09, 0.075, 16);
    }
    a.beam(m.steel, [0.46, 0.72, 0], [0.46, 0.72, 0.13], 0.022);
    a.drum(m.brass, [0.46, 0.72, 0.14], 0.085, 0.04, 0.085, 20, alongZ);
    a.drum(m.glass, [0.46, 0.72, 0.163], 0.068, 0.012, 0.068, 20, alongZ);
    a.lamp(m.amber, [0.46, 0.735, 0.174], [0.012, 0.06, 0.008], [0, 0, -0.6]);
    if (enhanced)
      for (let i = 0; i < 8; i++)
        a.lamp(
          m.amber,
          around([0.065, cy, 0], 0.296, (i * PI) / 4, 0),
          [0.03, 0.02, 0.12],
          [(i * PI) / 4, 0, 0],
        );
  } else {
    // Crown of flared injector nozzles fed by a circular fuel manifold
    const nozzle = (root: V, tip: V, r: number) => {
      a.beam(m.steel, root, mix(root, tip, 0.52), r * 0.42);
      a.beam(m.carbon, mix(root, tip, 0.26), mix(root, tip, 0.45), r * 0.68);
      a.beam(m.brass, mix(root, tip, 0.44), mix(root, tip, 0.51), r * 0.6);
      a.beam(m.pearl, mix(root, tip, 0.5), mix(root, tip, 0.82), r * 0.42, r * 0.82);
      a.beam(m.brass, mix(root, tip, 0.82), tip, r * 0.84, r);
      a.beam(m.black, tip, mix(root, tip, 1.012), r * 0.84);
      a.lamp(m.amber, mix(root, tip, 1.015), [r * 0.4, r * 0.4, r * 0.4]);
    };
    a.drum(m.carbon, [0, -0.2, 0], 0.3, 0.3, 0.22, 28);
    a.drum(m.pearl, [0, 0.08, 0], 0.25, 0.26, 0.23, 28);
    a.drum(m.brass, [0, 0.215, 0], 0.245, 0.03, 0.245, 28);
    a.ball(m.glass, [0, 0.22, 0], [0.21, 0.17, 0.21]);
    studs([0, 0.235, 0], 0.225, 12, 1);
    for (let i = 0; i < 24; i++)
      a.beam(
        m.brass,
        around([0, 0.02, 0], 0.36, (i * PI) / 12, 1),
        around([0, 0.02, 0], 0.36, ((i + 1) * PI) / 12, 1),
        0.028,
      );
    for (const sx of sides)
      for (const sz of sides)
        a.beam(m.slate, [sx * 0.6, -0.31, sz * 0.42], [sx * 0.2, 0.05, sz * 0.13], 0.032);
    for (let i = 0; i < 5 + g; i++) {
      const t = (i * 2 * PI) / (5 + g),
        c = Math.cos(t),
        d = Math.sin(t);
      const root: V = [0.12 * c, 0.28, 0.1 * d],
        tip: V = [0.7 * c, 0.8, 0.43 * d];
      nozzle(root, tip, 0.11);
      pipe(m.frost, 0.017, [[0.36 * c, 0.02, 0.36 * d], [0.46 * c, 0.28, 0.38 * d], mix(root, tip, 0.4)]);
    }
    nozzle([0, 0.3, 0], [0, 1, 0], 0.15);
    const windows = enhanced ? 12 : 6;
    for (let i = 0; i < windows; i++) {
      const t = ((i + 0.5) * 2 * PI) / windows;
      a.lamp(m.amber, around([0, 0.12, 0], 0.24, t, 1), [0.065, 0.045, 0.02], [0, PI / 2 - t, 0]);
    }
  }
}
