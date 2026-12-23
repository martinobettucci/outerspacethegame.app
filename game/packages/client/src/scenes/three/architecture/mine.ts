/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { paint, type Atelier as Kit, type XYZ as V } from '../atelier';

export function build(level: number, a: Kit, mineral = 'ore'): void {
  const minerals: Record<string, [number, number]> = {
    carbon: [0x405663, 0x263542],
    silicon: [0x8c81b7, 0x6357a8],
    gold: [0xffcd48, 0xb08a3b],
    uranium: [0x7ea94f, 0x4d8737],
    sulfur: [0xf8ce39, 0xbc8b16],
    lithium: [0xc6808b, 0x994563],
    phosphor: [0xda7435, 0xa54a28],
  };
  const tones = minerals[mineral];
  const C = tones ? { ...paint, ochre: tones[0], terra: tones[1] } : paint;
  const G = 0.08,
    cx = -0.14,
    cz = -0.14,
    sides = [-1, 1] as const;
  const mix = (p: V, q: V, t: number): V => [
    p[0] + (q[0] - p[0]) * t,
    p[1] + (q[1] - p[1]) * t,
    p[2] + (q[2] - p[2]) * t,
  ];
  const wheel = (color: number, x: number, y: number, z: number, r: number, w: number) =>
    a.drum(color, [x, y, z], r, w, r, 24, [0, 0, Math.PI / 2]);

  // Stair flight running along X, with stringers, handrails and head posts
  const flight = (p: V, q: V, n: number) => {
    for (let i = 0; i < n; i++) a.box(C.frost, mix(p, q, i / (n - 1)), [0.022, 0.007, 0.046]);
    for (const s of sides) {
      const at = (v: V, up: number): V => [v[0], v[1] + up, v[2] + s * 0.025];
      a.beam(C.joint, at(p, -0.008), at(q, -0.008), 0.004);
      a.beam(C.ochre, at(p, 0.04), at(q, 0.04), 0.003);
      const head = p[1] > q[1] ? p : q;
      a.beam(C.ochre, at(head, -0.005), at(head, 0.04), 0.003);
    }
  };

  // Inclined belt along X or Z, with idlers, pulleys, ore and a trestle
  const conveyor = (p: V, q: V, w: number, trestle: number, base: number) => {
    const dx = q[0] - p[0],
      dy = q[1] - p[1],
      dz = q[2] - p[2],
      alongX = Math.abs(dx) > Math.abs(dz);
    const len = Math.hypot(dx, dy, dz),
      m = mix(p, q, trestle);
    const edge = (v: V, s: number, up: number): V => [
      v[0] + (alongX ? 0 : (s * w) / 2),
      v[1] + up,
      v[2] + (alongX ? (s * w) / 2 : 0),
    ];
    a.box(
      C.black,
      mix(p, q, 0.5),
      alongX ? [len, 0.01, w] : [w, 0.01, len],
      alongX ? [0, 0, Math.atan(dy / dx)] : [-Math.atan(dy / dz), 0, 0],
    );
    for (const s of sides) {
      a.beam(C.ochre, edge(p, s, 0.002), edge(q, s, 0.002), 0.006);
      const top = edge(m, s, -0.008);
      a.beam(C.slate, top, [top[0], base, top[2]], 0.006);
    }
    for (const v of [p, q]) a.beam(C.brass, edge(v, -1, 0), edge(v, 1, 0), 0.014);
    for (const t of [0.35, 0.68])
      a.beam(C.steel, edge(mix(p, q, t), -1, -0.012), edge(mix(p, q, t), 1, -0.012), 0.006);
    for (const t of [0.16, 0.38, 0.6, 0.84])
      a.rock(
        0x884331,
        edge(mix(p, q, t), t > 0.5 ? 0.2 : -0.2, 0.015),
        [0.021, 0.014, 0.018],
        [t, 5 * t, 0],
      );
  };

  const crusher = (x: number, z: number, h: number) => {
    a.box(C.carbon, [x, 0.095, z], [0.16, 0.03, 0.14]);
    a.box(C.terra, [x, 0.11 + h / 2, z], [0.14, h, 0.12]);
    for (const s of sides) a.box(C.slate, [x + s * 0.055, 0.11 + h / 2, z + 0.063], [0.012, h, 0.01]);
    a.drum(C.carbon, [x, 0.14 + h, z], 0.045, 0.06, 0.075, 8);
    a.drum(C.black, [x, 0.171 + h, z], 0.066, 0.004, 0.066, 8);
    a.ball(C.terra, [x, 0.173 + h, z], [0.046, 0.016, 0.046]);
    wheel(C.steel, x + 0.082, 0.11 + h * 0.55, z, 0.05, 0.018);
    wheel(C.brass, x + 0.085, 0.11 + h * 0.55, z, 0.018, 0.03);
    a.lamp(C.amber, [x, 0.11 + h * 0.7, z + 0.062], [0.045, 0.018, 0.004]);
  };

  const hopper = (x: number, z: number) => {
    a.drum(C.pearl, [x, 0.33, z], 0.07, 0.12, 0.07, 20);
    a.drum(C.steel, [x, 0.215, z], 0.024, 0.11, 0.068, 20);
    for (const y of [0.28, 0.382]) a.drum(C.brass, [x, y, z], 0.073, 0.01, 0.073, 20);
    for (const s of sides)
      for (const t of sides)
        a.beam(C.slate, [x + s * 0.053, G, z + t * 0.053], [x + s * 0.053, 0.28, z + t * 0.053], 0.007);
    a.box(C.carbon, [x, 0.15, z], [0.05, 0.024, 0.05]);
    a.drum(C.black, [x, 0.39, z], 0.064, 0.004, 0.064, 20);
    a.rock(tones?.[1] ?? 0x753120, [x, 0.391, z], [0.055, 0.018, 0.055], [0, 2, 0]);
    for (let j = 0; j < 7; j++) {
      const t = j * 2.4 + x * 29;
      a.rock(
        tones?.[j % 2] ?? [0x713226, 0x925434, C.ochre][j % 3]!,
        [x + 0.026 * Math.cos(t), 0.4 + 0.006 * Math.cos(t * 2), z + 0.026 * Math.sin(t)],
        [0.017, 0.014, 0.021],
        [t, 0.45, j],
      );
    }
    a.lamp(C.amber, [x + 0.071, 0.33, z], [0.004, 0.08, 0.012]);
    a.drum(C.terra, [x, 0.1, z], 0.05, 0.04, 0.008, 9);
    a.beam(C.steel, [0.22, 0.47, -0.24], [x - 0.03, 0.41, z + (z > -0.24 ? -0.02 : 0.02)], 0.018);
  };

  // Open pit: terraces step down from the raised rim to a black shaft floor
  [C.slate, C.steel, C.slate, C.carbon].forEach((tone, i) => {
    const o = 0.3 - i * 0.05,
      h = 0.13 - i * 0.035,
      m = o - 0.025,
      f = o - 0.051,
      y = G + h - 0.011;
    for (const s of sides) {
      a.box(tone, [cx, G + h / 2, cz + s * m], [o * 2, h, 0.05]);
      a.box(tone, [cx + s * m, G + h / 2, cz], [0.05, h, o * 2 - 0.1]);
    }
    if (i === 3) return;
    a.lamp(C.amber, [cx - f, y, cz], [0.004, 0.005, f * 1.6]);
    a.lamp(C.amber, [cx, y, cz - f], [f * 1.6, 0.005, 0.004]);
  });
  a.box(C.black, [cx, 0.082, cz], [0.2, 0.004, 0.2]);
  const seams: V[] = [
    [-0.21, 0.02, -0.2],
    [-0.15, 0.015, -0.07],
    [-0.06, 0.018, -0.08],
    [-0.17, 0.013, -0.22],
    [-0.055, 0.014, -0.13],
  ];
  seams.forEach(([x, r, z], i) =>
    a.rock(i % 2 ? C.ochre : 0x7d4630, [x, 0.087, z], [r, r * 0.75, r * 0.9], [0.16, i, 0.5 * i]),
  );
  flight([-0.39, 0.222, -0.1], [-0.21, 0.096, -0.1], 7);
  flight([0.15, 0.092, 0.2], [0.045, 0.212, 0.2], 5);
  for (const p of [-0.4, -0.16, 0.08]) {
    a.box(C.ochre, [-0.432, 0.234, p], [0.007, 0.048, 0.007]);
    a.box(C.ochre, [p, 0.234, -0.432], [0.007, 0.048, 0.007]);
  }
  a.beam(C.ochre, [-0.432, 0.258, -0.432], [-0.432, 0.258, 0.15], 0.004);
  a.beam(C.ochre, [-0.432, 0.258, -0.432], [0.15, 0.258, -0.432], 0.004);

  // Shear-leg headframe: rear A-frame on the rim, raking backstays to the ground
  const shear = (w: number, fy: number, fz: number, tz: number) => {
    const at = (s: number, t: number): V => mix([cx + s * w, fy, fz], [cx + s * 0.06, 0.7, tz], t);
    for (const s of sides) {
      a.beam(C.ochre, at(s, 0), at(s, 1), 0.015, 0.011);
      a.drum(C.steel, [cx + s * w, fy + 0.01, fz], 0.024, 0.02);
      a.beam(C.brass, at(s, 0.49), at(s, 0.53), 0.018);
      a.beam(C.ochre, at(s, 0.35), at(-s, 0.7), 0.006);
    }
    for (const t of [0.35, 0.7]) a.beam(C.ochre, at(-1, t), at(1, t), 0.008);
  };
  shear(0.275, 0.21, -0.34, -0.1);
  shear(0.15, G, 0.24, -0.06);
  a.box(C.ochre, [cx, 0.7, -0.08], [0.17, 0.018, 0.1]);
  wheel(C.carbon, cx, 0.78, -0.08, 0.062, 0.02);
  wheel(C.brass, cx, 0.78, -0.08, 0.02, 0.09);
  for (const s of sides) {
    a.box(C.steel, [cx + s * 0.032, 0.745, -0.08], [0.012, 0.075, 0.04]);
    wheel(C.ochre, cx + s * 0.011, 0.78, -0.08, 0.07, 0.005);
    a.box(C.carbon, [cx + s * 0.047, 0.7, -0.14], [0.018, 0.012, 0.04]);
    a.beam(C.steel, [cx + s * 0.047, 0.695, -0.144], [cx + s * 0.047, 0.085, -0.144], 0.003);
  }
  a.beam(C.joint, [cx, 0.2, 0.34], [cx, 0.812, -0.025], 0.0035);
  a.beam(C.joint, [cx, 0.78, -0.144], [cx, 0.398, -0.144], 0.0035);

  // Suspended hoist cage
  a.box(C.carbon, [cx, 0.29, -0.144], [0.072, 0.01, 0.072]);
  a.box(C.ochre, [cx, 0.392, -0.144], [0.078, 0.014, 0.078]);
  a.box(C.glass, [cx, 0.335, -0.144], [0.05, 0.078, 0.05]);
  a.lamp(C.amber, [cx, 0.376, -0.107], [0.045, 0.01, 0.004]);
  for (const s of sides)
    for (const t of sides)
      a.box(C.brass, [cx + s * 0.031, 0.34, -0.144 + t * 0.031], [0.008, 0.092, 0.008]);

  // Winch: grooved drum, flanges, bearing, gearbox and motor
  a.box(C.carbon, [cx, 0.095, 0.304], [0.2, 0.03, 0.13]);
  wheel(C.steel, cx, 0.174, 0.304, 0.045, 0.1);
  for (const s of sides) wheel(C.ochre, cx + s * 0.052, 0.174, 0.304, 0.06, 0.008);
  a.box(C.steel, [cx - 0.068, 0.155, 0.304], [0.016, 0.09, 0.05]);
  a.box(C.pearl, [cx + 0.078, 0.155, 0.304], [0.034, 0.09, 0.09]);
  a.beam(C.cobalt, [-0.045, 0.16, 0.32], [0, 0.16, 0.32], 0.025);

  // Pit-to-crusher and crusher-to-hopper material flow
  conveyor([-0.03, 0.13, 0.04], [0.3, 0.4, 0.04], 0.054, 0.5, 0.21);
  crusher(0.335, 0.04, 0.17);
  a.beam(C.steel, [0.28, 0.2, 0.08], [0.22, 0.175, 0.08], 0.018);
  conveyor([0.22, 0.14, 0.1], [0.22, 0.48, -0.24], 0.05, 0.72, G);
  a.box(C.carbon, [0.22, 0.47, -0.257], [0.07, 0.05, 0.05]);
  hopper(0.36, -0.14);

  // Operations cabin
  a.box(C.pearl, [-0.36, 0.14, 0.36], [0.14, 0.12, 0.15]);
  a.box(C.brass, [-0.36, 0.204, 0.36], [0.148, 0.008, 0.158]);
  a.lamp(C.amber, [-0.36, 0.15, 0.436], [0.09, 0.03, 0.004]);
  a.lamp(C.amber, [-0.289, 0.15, 0.36], [0.004, 0.03, 0.09]);

  if (level >= 2) {
    // Second crusher and hopper, rim armor, glazed control deck
    crusher(0.335, 0.255, 0.09);
    a.beam(C.steel, [0.335, 0.274, 0.095], [0.335, 0.262, 0.21], 0.016);
    a.drum(C.terra, [0.335, 0.105, 0.39], 0.05, 0.05, 0.008, 9);
    hopper(0.36, -0.34);
    for (const j of [-1, 0, 1]) {
      a.box(C.pearl, [0.166, 0.145, cz + j * 0.19], [0.012, 0.09, 0.17]);
      a.box(C.brass, [0.167, 0.198, cz + j * 0.19], [0.014, 0.01, 0.17]);
      a.box(C.pearl, [cx + j * 0.19, 0.145, 0.166], [0.17, 0.09, 0.012]);
      a.box(C.brass, [cx + j * 0.19, 0.198, 0.167], [0.17, 0.01, 0.014]);
    }
    a.box(C.glass, [-0.37, 0.24, 0.35], [0.1, 0.066, 0.11]);
    const mullions: [number, number][] = [
      [-0.32, 0.405],
      [-0.42, 0.405],
      [-0.32, 0.295],
    ];
    for (const [x, z] of mullions) a.box(C.carbon, [x, 0.24, z], [0.01, 0.066, 0.01]);
    a.box(C.pearl, [-0.37, 0.28, 0.35], [0.125, 0.014, 0.135]);
    a.lamp(C.amber, [-0.318, 0.222, 0.35], [0.004, 0.01, 0.08]);
  }

  if (level >= 3) {
    // Crown canopy, floodlights, comms, pit drill and dust extraction
    a.box(C.pearl, [cx, 0.868, -0.08], [0.12, 0.012, 0.15]);
    a.lamp(C.red, [cx, 0.885, -0.08], [0.014, 0.022, 0.014]);
    for (const s of sides) {
      for (const t of sides)
        a.beam(
          C.carbon,
          [cx + s * 0.052, 0.705, -0.08 + t * 0.04],
          [cx + s * 0.052, 0.865, -0.08 + t * 0.04],
          0.005,
        );
      a.lamp(C.ice, [cx + s * 0.07, 0.684, -0.026], [0.03, 0.018, 0.012], [0.5, 0, 0]);
      a.box(C.joint, [-0.09, 0.093, -0.2 + s * 0.018], [0.06, 0.018, 0.012]);
      const x = 0.155 + s * 0.037;
      a.drum(C.frost, [x, 0.18, 0.34], 0.03, 0.15, 0.03, 16);
      a.drum(C.brass, [x, 0.263, 0.34], 0.033, 0.016, 0.018, 16);
    }
    a.beam(C.carbon, [-0.4, 0.285, 0.32], [-0.4, 0.42, 0.32], 0.005, 0.003);
    a.drum(C.pearl, [-0.35, 0.306, 0.35], 0.012, 0.022, 0.034, 16, [0.5, 0, -0.5]);
    a.lamp(C.ice, [-0.4, 0.425, 0.32], [0.01, 0.012, 0.01]);
    a.box(C.ochre, [-0.09, 0.115, -0.2], [0.046, 0.028, 0.036]);
    a.beam(C.steel, [-0.08, 0.125, -0.2], [-0.055, 0.15, -0.255], 0.007, 0.004);
    a.lamp(C.plasma, [-0.055, 0.15, -0.257], [0.01, 0.01, 0.01]);
    a.box(C.carbon, [0.155, 0.093, 0.34], [0.15, 0.026, 0.08]);
    a.beam(C.steel, [0.2, 0.225, 0.34], [0.28, 0.17, 0.295], 0.013);
    a.lamp(C.blue, [0.155, 0.096, 0.381], [0.09, 0.008, 0.004]);
  }
}
