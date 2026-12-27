/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { paint, type Atelier as Kit, type XYZ as V } from '../atelier';

export function build(level: number, a: Kit): void {
  const P = paint;
  const sides = [-1, 1];
  const mix = (p: V, q: V, t: number): V => [
    p[0] + (q[0] - p[0]) * t,
    p[1] + (q[1] - p[1]) * t,
    p[2] + (q[2] - p[2]) * t,
  ];
  // Flat plank between two points of equal height.
  const slab = (c: number, p: V, q: V, w: number, t: number) => {
    const dx = q[0] - p[0],
      dz = q[2] - p[2];
    a.box(c, mix(p, q, 0.5), [Math.hypot(dx, dz), t, w], [0, Math.atan2(-dz, dx), 0]);
  };
  // Triangular lattice: three chords plus zigzag lacing on every face.
  const truss = (p: V, q: V, w: number, n: number, r: number) => {
    const dx = q[0] - p[0],
      dy = q[1] - p[1],
      dz = q[2] - p[2],
      h = Math.hypot(dx, dz),
      len = Math.hypot(h, dy);
    const ux = h < 1e-6 ? 1 : dz / h,
      uz = h < 1e-6 ? 0 : -dx / h;
    const vx = (dy * uz) / len,
      vy = (dz * ux - dx * uz) / len,
      vz = (-dy * ux) / len;
    const node = (k: number, t: number): V => {
      const g = Math.PI / 2 + (k * Math.PI * 2) / 3,
        c = Math.cos(g) * w,
        s = Math.sin(g) * w,
        m = mix(p, q, t);
      return [m[0] + c * ux + s * vx, m[1] + s * vy, m[2] + c * uz + s * vz];
    };
    for (let k = 0; k < 3; k++) {
      a.beam(P.steel, node(k, 0), node(k, 1), r);
      for (let i = 0; i < n; i++)
        a.beam(P.slate, node(k + (i % 2), i / n), node(k + ((i + 1) % 2), (i + 1) / n), r * 0.6);
    }
  };

  // Tower cranes, jibs slewed 45 degrees in over the dock.
  const crane = (x: number, h: number, reach: number, grab: number, drop: number, n: number) => {
    const s = x < 0 ? 1 : -1,
      z = -0.37,
      k = Math.SQRT1_2,
      yaw: V = [0, (-s * Math.PI) / 4, 0];
    const at = (d: number, y: number): V => [x + s * k * d, y, z + k * d];
    a.box(P.carbon, [x, 0.095, z], [0.085, 0.03, 0.085]);
    truss([x, 0.105, z], [x, h - 0.02, z], 0.032, n, 0.0045);
    // @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138
    a.as('member', () => {
      a.drum(P.brass, [x, h - 0.015, z], 0.036, 0.022);
      a.box(P.slate, at(0, h + 0.01), [0.05, 0.035, 0.045], yaw);
    });
    a.box(P.pearl, at(0.045, h - 0.035), [0.045, 0.05, 0.04], yaw);
    a.lamp(P.amber, at(0.0685, h - 0.035), [0.004, 0.022, 0.03], yaw);
    truss(at(0, h + 0.018), at(reach, h + 0.018), 0.02, n, 0.0035);
    a.beam(P.ochre, at(0, h + 0.02), at(0, h + 0.085), 0.007, 0.005);
    a.beam(P.joint, at(0, h + 0.082), at(reach * 0.72, h + 0.038), 0.002);
    a.beam(P.joint, at(0, h + 0.082), at(-0.07, h + 0.016), 0.002);
    a.box(P.slate, at(-0.045, h + 0.012), [0.09, 0.012, 0.03], yaw);
    a.box(P.carbon, at(-0.075, h - 0.002), [0.034, 0.045, 0.04], yaw);
    a.box(P.ochre, at(grab, h + 0.002), [0.04, 0.012, 0.044], yaw);
    a.box(P.brass, at(grab, drop), [0.036, 0.016, 0.014], yaw);
    for (const e of sides) {
      a.beam(P.joint, at(grab + e * 0.012, h), at(grab + e * 0.012, drop), 0.0016);
      a.beam(P.joint, at(grab, drop), at(grab + e * 0.036, drop - 0.04), 0.0016);
    }
    if (s > 0) a.box(P.pearl, at(grab, drop - 0.043), [0.11, 0.008, 0.07], yaw);
    else a.beam(P.frost, at(grab - 0.042, drop - 0.055), at(grab + 0.042, drop - 0.055), 0.018, 0.025);
  };
  crane(-0.37, 0.8, 0.58, 0.38, 0.41, 6);
  crane(0.37, 0.68, 0.44, 0.36, 0.43, 5);

  // Rails, spurs and the orange travelling gantry.
  a.box(P.steel, [0, 0.086, -0.41], [0.5, 0.012, 0.012]);
  for (const s of sides) {
    const x = s * 0.25;
    a.box(P.steel, [x, 0.089, 0], [0.014, 0.018, 0.86]);
    slab(P.steel, [x, 0.087, 0.28], [s * 0.43, 0.087, 0.42], 0.012, 0.014);
    a.box(P.terra, [s * 0.43, 0.1, 0.42], [0.024, 0.04, 0.03], [0, -s * 0.66, 0]);
    a.box(P.carbon, [x, 0.128, 0.08], [0.036, 0.026, 0.17]);
    for (const e of sides) {
      a.beam(P.brass, [x - 0.022, 0.11, 0.08 + e * 0.06], [x + 0.022, 0.11, 0.08 + e * 0.06], 0.012);
      a.beam(P.ochre, [x, 0.135, 0.08 + e * 0.065], [x, 0.55, 0.08 + e * 0.022], 0.011, 0.009);
    }
    a.beam(P.ochre, [x, 0.32, 0.034], [x, 0.32, 0.126], 0.007);
    a.beam(P.slate, [x, 0.14, 0.144], [x, 0.32, 0.034], 0.005);
    a.box(P.ochre, [0, 0.565, 0.08 + s * 0.026], [0.56, 0.04, 0.016]);
    a.box(P.carbon, [s * 0.272, 0.565, 0.08], [0.02, 0.046, 0.075]);
    a.lamp(P.amber, [s * 0.12, 0.543, 0.106], [0.05, 0.004, 0.008]);
  }
  for (const x of [-0.2, 0, 0.2]) a.box(P.joint, [x, 0.565, 0.1145], [0.02, 0.036, 0.002]);
  a.box(P.pearl, [0.03, 0.598, 0.08], [0.075, 0.03, 0.08]);
  a.beam(P.brass, [0.002, 0.622, 0.08], [0.058, 0.622, 0.08], 0.014);
  a.beam(P.frost, [0.03, 0.59, 0.08], [0.03, 0.375, 0.08], 0.011);
  a.box(P.carbon, [0.03, 0.365, 0.08], [0.04, 0.03, 0.04]);
  a.beam(P.brass, [0.03, 0.355, 0.08], [0.015, 0.272, 0.08], 0.007, 0.002);
  a.lamp(P.ice, [0.015, 0.271, 0.08], [0.008, 0.006, 0.008]);

  // Build jig.
  for (const s of sides) {
    a.box(P.carbon, [s * 0.05, 0.092, -0.02], [0.022, 0.024, 0.56]);
    for (const z of [-0.24, -0.08, 0.1])
      a.beam(P.steel, [s * 0.05, 0.1, z], [s * 0.035, 0.195, z], 0.008, 0.006);
  }
  for (const z of [-0.24, -0.08, 0.1]) a.box(P.cobalt, [0, 0.197, z], [0.1, 0.014, 0.022]);

  // Starship: finished nose and tail, open midsection, bare starboard wing.
  const flat: V = [Math.PI / 2, 0, 0];
  // @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 — no ship lies in a dock that is not finished.
  a.as('detail', () => {
    a.box(P.joint, [0, 0.235, -0.06], [0.05, 0.045, 0.3]);
    for (let i = 0; i < 5; i++) a.drum(P.brass, [0, 0.235, 0.005 - i * 0.04], 0.042, 0.006, 0.042, 20, flat);
    a.drum(P.frost, [0, 0.235, 0.045], 0.042, 0.05, 0.042, 20, flat);
    a.ball(P.pearl, [0, 0.235, 0.16], [0.05, 0.038, 0.18]);
    a.ball(P.glass, [0, 0.259, 0.2], [0.02, 0.02, 0.055]);
    a.box(P.pearl, [0, 0.236, -0.225], [0.11, 0.068, 0.11]);
    a.box(P.slate, [0, 0.274, -0.225], [0.06, 0.012, 0.09]);
  });
  const plank = (s: number, i: number) =>
    a.as('detail', () => slab(
      i === 3 ? P.frost : P.pearl,
      [s * 0.025, 0.236 + i * 0.0015, 0.02 - 0.0475 * (i + 0.5)],
      [s * 0.2, 0.236 + i * 0.0015, -0.19 - 0.01125 * (i + 0.5)],
      0.05,
      0.012,
    ));
  const pod = (s: number) =>
    a.as('detail', () => a.beam(P.slate, [s * 0.205, 0.236, -0.16], [s * 0.205, 0.236, -0.27], 0.008, 0.004));
  a.as('detail', () => {
    for (const s of sides) {
      const lead: V = [s * 0.02, 0.232, 0.02],
        leadTip: V = [s * 0.205, 0.232, -0.19];
      const trail: V = [s * 0.02, 0.232, -0.17],
        trailTip: V = [s * 0.205, 0.232, -0.235];
      for (const e of sides)
        a.beam(P.frost, [s * 0.03, 0.235 + e * 0.027, 0.03], [s * 0.03, 0.235 + e * 0.027, -0.175], 0.003);
      a.beam(P.brass, lead, leadTip, 0.007, 0.005);
      a.beam(P.brass, trail, trailTip, 0.006, 0.004);
      if (s > 0)
        for (let i = 1; i <= 5; i++)
          a.beam(P.steel, mix(lead, leadTip, i / 5), mix(trail, trailTip, i / 5), 0.004);
      slab(P.frost, [s * 0.03, 0.232, 0.2], [s * 0.085, 0.232, 0.13], 0.03, 0.008);
      a.beam(P.carbon, [s * 0.052, 0.236, -0.26], [s * 0.052, 0.236, -0.33], 0.026, 0.03);
      a.beam(P.brass, [s * 0.052, 0.236, -0.325], [s * 0.052, 0.236, -0.355], 0.03, 0.022);
    }
  });
  for (let i = 0; i < 4; i++) plank(-1, i);
  pod(-1);

  // Floor-mounted robotic welders.
  const welder = (s: number, z: number) => {
    const elbow: V = [s * 0.165, 0.27, z],
      wrist: V = [s * 0.085, 0.305, z],
      tip: V = [s * 0.041, 0.252, z];
    a.drum(P.carbon, [s * 0.15, 0.1, z], 0.024, 0.04, 0.018);
    a.beam(P.ochre, [s * 0.15, 0.115, z], elbow, 0.011, 0.008);
    a.beam(P.pearl, elbow, wrist, 0.008, 0.006);
    a.beam(P.brass, wrist, tip, 0.005, 0.0018);
    a.lamp(P.ice, tip, [0.007, 0.007, 0.007]);
  };
  welder(1, 0.24);

  // Control booth.
  a.box(P.carbon, [-0.365, 0.13, 0.08], [0.11, 0.1, 0.17]);
  a.box(P.glass, [-0.365, 0.215, 0.08], [0.1, 0.07, 0.155]);
  a.box(P.pearl, [-0.365, 0.258, 0.08], [0.12, 0.018, 0.18]);
  a.box(P.pearl, [-0.316, 0.215, 0.156], [0.01, 0.07, 0.01]);
  a.box(P.brass, [-0.309, 0.165, 0.08], [0.004, 0.01, 0.17]);
  for (const z of [0.045, 0.11]) a.lamp(P.amber, [-0.314, 0.215, z], [0.004, 0.04, 0.045]);
  a.lamp(P.amber, [-0.365, 0.215, 0.1585], [0.06, 0.04, 0.004]);

  // Dry dock pipes and pressure tanks.
  a.beam(P.mint, [0.34, 0.093, -0.28], [0.34, 0.093, 0.24], 0.013);
  a.beam(P.brass, [0.374, 0.09, -0.28], [0.374, 0.09, 0.24], 0.01);
  for (const z of [-0.24, -0.16]) a.beam(P.frost, [0.34, 0.105, z], [0.055, 0.1, z], 0.006);
  const tank = (z: number) => {
    a.drum(P.pearl, [0.415, 0.145, z], 0.034, 0.13);
    a.ball(P.brass, [0.415, 0.21, z], [0.034, 0.018, 0.034]);
    a.beam(P.steel, [0.415, 0.095, z], [0.34, 0.095, z], 0.007);
  };
  tank(0.02);

  if (level >= 2) {
    plank(1, 2);
    plank(1, 3);
    a.as('detail', () => {
      a.box(P.pearl, [0, 0.281, -0.08], [0.045, 0.012, 0.16]);
      for (const s of sides)
        a.box(P.pearl, [s * 0.045, 0.303, -0.245], [0.007, 0.075, 0.06], [-0.35, 0, -s * 0.3]);
    });
    welder(-1, 0.04);
    tank(0.13);
    a.box(P.pearl, [-0.375, 0.292, 0.07], [0.08, 0.05, 0.1]);
    a.lamp(P.amber, [-0.334, 0.295, 0.07], [0.004, 0.018, 0.07]);
  }
  if (level >= 3) {
    plank(1, 1);
    pod(1);
    a.box(P.slate, [0, 0.548, 0.131], [0.5, 0.006, 0.036]);
    a.beam(P.brass, [-0.24, 0.59, 0.146], [0.24, 0.59, 0.146], 0.0025);
    for (const s of sides) a.beam(P.brass, [s * 0.24, 0.548, 0.146], [s * 0.24, 0.59, 0.146], 0.0025);
    a.beam(P.frost, [-0.375, 0.315, 0.05], [-0.375, 0.43, 0.05], 0.004, 0.002);
    a.drum(P.pearl, [-0.375, 0.4, 0.05], 0.008, 0.014, 0.03, 16, [0.7, 0, -0.7]);
    a.lamp(P.red, [-0.37, 0.89, -0.37], [0.012, 0.012, 0.012]);
  }
}
