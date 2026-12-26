/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { coat, paint, type Atelier as Kit, type XYZ as V } from '../atelier';

export function build(level: number, a: Kit): void {
  const C = paint;
  const Q = Math.PI / 4;
  // Local yawed frame: +z is forward
  const frame = (o: V, yaw: number) => {
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    const p = (x: number, y: number, z: number): V => [
      o[0] + x * c + z * s,
      o[1] + y,
      o[2] - x * s + z * c,
    ];
    return {
      p,
      box: (k: number, at: V, size: V) => a.box(k, p(...at), size, [0, yaw, 0]),
      lamp: (k: number, at: V, size: V) => a.lamp(k, p(...at), size, [0, yaw, 0]),
      rod: (k: number, f: V, t: V, r: number, e = r) => a.beam(k, p(...f), p(...t), r, e),
      drum: (k: number, at: V, r: number, h: number) => a.drum(k, p(...at), r, h, r, 20),
    };
  };
  const gun = (o: V, yaw: number) => {
    // 17 pieces
    const f = frame(o, yaw);
    for (const z of [-0.04, 0, 0.04]) f.rod(C.steel, [-0.056, 0.014, z], [0.056, 0.014, z], 0.011);
    f.box(C.carbon, [0, 0.03, 0], [0.068, 0.02, 0.1]);
    f.drum(C.brass, [0, 0.045, 0], 0.034, 0.012);
    f.box(C.pearl, [0, 0.07, -0.005], [0.06, 0.04, 0.07]);
    f.box(C.carbon, [0, 0.07, 0.036], [0.05, 0.028, 0.018]);
    for (const s of [-1, 1]) {
      f.box(C.joint, [s * 0.043, 0.014, 0], [0.022, 0.028, 0.12]);
      f.box(C.frost, [s * 0.036, 0.069, -0.004], [0.014, 0.034, 0.056]);
      f.rod(C.steel, [s * 0.014, 0.07, 0.04], [s * 0.014, 0.076, 0.125], 0.006, 0.005);
      f.rod(C.brass, [s * 0.014, 0.07, 0.044], [s * 0.014, 0.072, 0.072], 0.009);
    }
    f.lamp(C.amber, [0, 0.087, 0.031], [0.03, 0.005, 0.004]);
    f.drum(C.slate, [0.012, 0.093, -0.015], 0.012, 0.008);
  };
  const truck = (o: V, yaw: number, cargo: number) => {
    // 12 pieces
    const f = frame(o, yaw);
    f.box(C.carbon, [0, 0.03, 0], [0.055, 0.014, 0.165]);
    for (const z of [-0.055, -0.018, 0.055]) f.rod(C.joint, [-0.04, 0.017, z], [0.04, 0.017, z], 0.017);
    f.box(C.pearl, [0, 0.06, 0.055], [0.066, 0.05, 0.05]);
    f.box(C.glass, [0, 0.068, 0.081], [0.054, 0.02, 0.004]);
    f.box(C.glass, [0, 0.068, 0.058], [0.069, 0.018, 0.026]);
    f.box(cargo, [0, 0.063, -0.028], [0.068, 0.052, 0.1]);
    f.box(C.joint, [0, 0.091, -0.028], [0.05, 0.006, 0.08]);
    f.box(C.ochre, [0, 0.05, -0.028], [0.071, 0.008, 0.084]);
    f.lamp(C.ice, [0, 0.044, 0.0815], [0.052, 0.007, 0.004]);
    f.box(C.steel, [0, 0.03, 0.084], [0.066, 0.01, 0.008]);
  };

  // Level 1: bunker, battered armour, viewing slit, layered roof
  a.box(C.carbon, [-0.14, 0.1, -0.16], [0.58, 0.04, 0.52]);
  a.box(coat.armour(C.slate), [-0.14, 0.215, -0.17], [0.5, 0.23, 0.44]);
  a.box(C.black, [-0.139, 0.3, -0.169], [0.504, 0.05, 0.444]);
  for (const i of [0, 2, 3]) {
    const x = -0.325 + i * 0.123,
      z = 0.062 + (i % 2) * 0.008;
    a.box(coat.armour(C.pearl), [x, 0.19, z], [0.116, 0.16, 0.03], [-0.2, 0, 0]);
    a.box(C.frost, [x, 0.193, z + 0.016], [0.07, 0.05, 0.006], [-0.2, 0, 0]);
  }
  for (let i = 0; i < 4; i++)
    a.box(C.carbon, [-0.387 + i * 0.123, 0.19, 0.066], [0.01, 0.165, 0.036], [-0.2, 0, 0]);
  a.box(coat.armour(C.pearl), [0.122, 0.19, -0.005], [0.03, 0.16, 0.085], [0, 0, 0.2]);
  a.box(coat.armour(C.pearl), [0.108, 0.19, 0.052], [0.055, 0.16, 0.03], [0, Q, 0]);
  a.lamp(C.amber, [-0.14, 0.302, 0.054], [0.47, 0.014, 0.006]);
  a.lamp(C.amber, [0.114, 0.302, -0.17], [0.006, 0.014, 0.41]);
  for (const x of [-0.33, -0.24, -0.14, -0.04, 0.05]) a.box(C.steel, [x, 0.3, 0.056], [0.008, 0.05, 0.01]);
  for (const z of [-0.3, -0.17, -0.04]) a.box(C.steel, [0.116, 0.3, z], [0.01, 0.05, 0.008]);
  a.box(coat.armour(C.slate), [-0.1425, 0.347, -0.1675], [0.555, 0.026, 0.505]);
  a.box(coat.armour(C.pearl), [-0.15, 0.371, -0.175], [0.5, 0.024, 0.45]);
  a.box(C.brass, [-0.1425, 0.347, 0.086], [0.555, 0.006, 0.004]);
  a.box(C.brass, [0.136, 0.347, -0.1675], [0.004, 0.006, 0.505]);
  a.box(coat.armour(C.slate), [-0.205, 0.16, 0.09], [0.12, 0.16, 0.1]); // blast-door vestibule
  a.box(C.pearl, [-0.205, 0.247, 0.095], [0.14, 0.016, 0.12]);
  a.box(C.joint, [-0.205, 0.145, 0.141], [0.07, 0.12, 0.006]);
  a.box(C.brass, [-0.205, 0.145, 0.145], [0.004, 0.11, 0.003]);
  a.lamp(C.amber, [-0.205, 0.222, 0.142], [0.07, 0.008, 0.005]);

  // Open tank garage
  a.box(C.carbon, [0.3, 0.086, -0.235], [0.29, 0.012, 0.36]);
  a.box(coat.armour(C.slate), [0.295, 0.165, -0.41], [0.29, 0.17, 0.016]);
  a.box(C.pearl, [0.437, 0.12, -0.235], [0.02, 0.08, 0.34]);
  for (const [x, z] of [
    [0.435, -0.4],
    [0.435, -0.235],
    [0.435, -0.065],
    [0.16, -0.065],
  ] as [number, number][])
    a.box(C.steel, [x, 0.167, z], [0.022, 0.17, 0.022]);
  a.box(coat.armour(C.slate), [0.295, 0.262, -0.235], [0.31, 0.022, 0.37]);
  a.box(C.pearl, [0.295, 0.255, -0.048], [0.31, 0.034, 0.014]);
  a.lamp(C.amber, [0.295, 0.255, -0.039], [0.2, 0.006, 0.004]);
  for (const x of [0.24, 0.35]) a.lamp(C.ice, [x, 0.215, -0.4], [0.06, 0.008, 0.005]);
  a.beam(C.joint, [0.17, 0.235, -0.068], [0.425, 0.235, -0.068], 0.012);
  a.box(C.carbon, [0.295, 0.084, 0.02], [0.27, 0.008, 0.13]);
  for (const x of [0.17, 0.42]) a.box(C.ochre, [x, 0.089, 0.02], [0.01, 0.004, 0.12]);
  for (const z of [-0.39, -0.235, -0.08]) a.box(C.carbon, [0.295, 0.274, z], [0.3, 0.006, 0.012]);

  // Parked battle tank
  const t = frame([0.29, 0.092, -0.15], 0);
  for (const s of [-1, 1]) t.box(C.joint, [s * 0.062, 0.018, 0], [0.026, 0.036, 0.19]);
  for (const z of [-0.07, -0.024, 0.024, 0.07])
    t.rod(C.steel, [-0.077, 0.016, z], [0.077, 0.016, z], 0.013);
  t.box(C.slate, [0, 0.045, -0.005], [0.11, 0.035, 0.17]);
  a.box(C.pearl, [0.29, 0.14, -0.07], [0.1, 0.008, 0.045], [0.5, 0, 0]);
  t.box(C.cobalt, [0, 0.077, -0.02], [0.078, 0.028, 0.08]);
  t.rod(C.steel, [0, 0.078, 0.018], [0, 0.08, 0.13], 0.007, 0.006);
  t.rod(C.brass, [0, 0.08, 0.125], [0, 0.0805, 0.145], 0.01);
  t.drum(C.frost, [-0.018, 0.094, -0.03], 0.014, 0.008);
  t.lamp(C.ice, [0, 0.04, 0.082], [0.07, 0.006, 0.005]);

  gun([0.1, 0.08, 0.2], 0.4);
  gun([0.33, 0.277, -0.26], 0.6);
  truck([-0.28, 0.08, 0.26], Math.PI / 2, C.slate);

  if (level >= 2) {
    // War room
    a.box(C.carbon, [-0.2, 0.44, -0.2], [0.34, 0.12, 0.3]);
    a.box(C.pearl, [-0.2, 0.415, -0.045], [0.33, 0.06, 0.024], [-0.2, 0, 0]);
    a.box(C.pearl, [-0.025, 0.415, -0.2], [0.024, 0.06, 0.29], [0, 0, 0.2]);
    a.box(C.glass, [-0.2, 0.468, -0.2], [0.348, 0.036, 0.308]);
    for (const x of [-0.32, -0.24, -0.16, -0.08])
      a.lamp(C.amber, [x, 0.468, -0.045], [0.05, 0.022, 0.004]);
    for (const z of [-0.3, -0.2, -0.1]) a.lamp(C.amber, [-0.025, 0.468, z], [0.004, 0.022, 0.06]);
    a.box(coat.armour(C.slate), [-0.2, 0.507, -0.2], [0.39, 0.022, 0.35]);
    a.box(coat.armour(C.pearl), [-0.21, 0.527, -0.21], [0.34, 0.02, 0.3]);
    a.box(C.brass, [-0.2, 0.507, -0.024], [0.39, 0.005, 0.004]);
    a.box(C.brass, [-0.004, 0.507, -0.2], [0.004, 0.005, 0.35]);
    // Rigid red standards
    for (const [x, z] of [
      [-0.385, 0],
      [0.07, 0.02],
    ] as [number, number][]) {
      const f = frame([x, 0.383, z], Q);
      f.drum(C.carbon, [0, 0.006, 0], 0.012, 0.012);
      f.rod(C.brass, [0, 0, 0], [0, 0.235, 0], 0.003);
      a.ball(C.brass, f.p(0, 0.237, 0), [0.006, 0.006, 0.006]);
      f.box(C.terra, [0.025, 0.2, 0], [0.046, 0.055, 0.004]);
      f.box(C.terra, [0.069, 0.198, 0.004], [0.044, 0.051, 0.004]);
    }
    // Antenna farm and dish
    for (const [x, z, h] of [
      [0.02, -0.24, 0.2],
      [0.07, -0.21, 0.15],
      [0.03, -0.32, 0.26],
      [0.08, -0.29, 0.18],
      [0.06, -0.37, 0.22],
    ] as V[]) {
      a.drum(C.brass, [x, 0.392, z], 0.01, 0.018, 0.006, 12);
      a.beam(C.frost, [x, 0.39, z], [x, 0.383 + h, z], 0.003, 0.0012);
    }
    a.drum(C.carbon, [0.04, 0.395, -0.12], 0.02, 0.024, 0.014, 16);
    a.box(C.steel, [0.04, 0.415, -0.125], [0.022, 0.03, 0.016]);
    a.drum(C.pearl, [0.04, 0.43, -0.115], 0.012, 0.02, 0.045, 28, [Math.PI / 3, 0, 0]);
    a.drum(C.slate, [0.04, 0.4352, -0.106], 0.037, 0.002, 0.037, 28, [Math.PI / 3, 0, 0]);
    a.beam(C.brass, [0.04, 0.435, -0.106], [0.04, 0.455, -0.071], 0.0025);
    a.ball(C.frost, [0.04, 0.456, -0.069], [0.006, 0.006, 0.006]);
    truck([0.33, 0.08, 0.3], 0, C.cobalt);
    for (const x of [-0.34, -0.16, 0.02, 0.2]) {
      // perimeter barriers
      a.box(C.pearl, [x, 0.11, 0.42], [0.13, 0.055, 0.022], [-0.3, 0, 0]);
      a.box(C.ochre, [x, 0.1133, 0.431], [0.1, 0.008, 0.004], [-0.3, 0, 0]);
    }
  }

  if (level >= 3) {
    // Command crown
    a.box(C.carbon, [-0.22, 0.575, -0.22], [0.2, 0.08, 0.18]);
    a.box(C.glass, [-0.22, 0.583, -0.22], [0.208, 0.03, 0.188]);
    for (const d of [-0.045, 0.045]) {
      a.lamp(C.amber, [-0.22 + d, 0.583, -0.125], [0.06, 0.018, 0.004]);
      a.lamp(C.amber, [-0.115, 0.583, -0.22 + d], [0.004, 0.018, 0.06]);
    }
    a.box(coat.armour(C.slate), [-0.22, 0.622, -0.22], [0.24, 0.018, 0.22]);
    a.box(coat.armour(C.pearl), [-0.225, 0.639, -0.225], [0.2, 0.018, 0.18]);
    a.box(C.brass, [-0.22, 0.622, -0.109], [0.24, 0.005, 0.004]);
    a.box(C.brass, [-0.099, 0.622, -0.22], [0.004, 0.005, 0.22]);
    // Lattice mast with phased-array radar
    const node = (i: number, u: number): V => {
      const k = i % 4,
        r = 0.035 - 0.025 * u;
      return [-0.24 + (k === 0 || k === 3 ? r : -r), 0.646 + 0.184 * u, -0.24 + (k < 2 ? r : -r)];
    };
    for (let i = 0; i < 4; i++) {
      a.beam(C.steel, node(i, 0), node(i, 1), 0.004, 0.003);
      for (let j = 0; j < 3; j++) a.beam(C.frost, node(i, j / 3), node(i + 1, (j + 1) / 3), 0.002);
    }
    a.beam(C.brass, [-0.24, 0.82, -0.24], [-0.24, 0.895, -0.24], 0.005, 0.003);
    const m = frame([-0.24, 0.855, -0.24], Q);
    m.box(C.pearl, [0, 0, 0.004], [0.1, 0.028, 0.012]);
    m.lamp(C.blue, [0, 0, 0.011], [0.08, 0.004, 0.004]);
    a.lamp(C.red, [-0.24, 0.9, -0.24], [0.012, 0.01, 0.012]);
    // Six-cell missile battery, elevated 30 degrees
    a.drum(C.carbon, [0.2, 0.281, -0.13], 0.032, 0.016, 0.028, 20);
    a.box(C.steel, [0.2, 0.3, -0.13], [0.05, 0.035, 0.035]);
    a.box(C.pearl, [0.2, 0.325, -0.13], [0.085, 0.05, 0.09], [-Math.PI / 6, 0, 0]);
    for (const x of [-0.026, 0, 0.026])
      for (const v of [-0.012, 0.012]) {
        const y = 0.325 + 0.866 * v,
          z = -0.13 - 0.5 * v;
        a.beam(C.black, [0.2 + x, y + 0.02, z + 0.0346], [0.2 + x, y + 0.0245, z + 0.0424], 0.0095);
      }
    for (const x of [-0.34, -0.245, -0.15, -0.055])
      a.box(C.cobalt, [x, 0.394, 0.035], [0.08, 0.03, 0.018], [-0.35, 0, 0]);
    for (const z of [-0.3, -0.365]) {
      // garage heat exchangers
      a.drum(C.slate, [0.205, 0.288, z], 0.029, 0.03, 0.026, 24);
      a.drum(C.black, [0.205, 0.304, z], 0.022, 0.003, 0.022, 24);
      a.drum(C.brass, [0.205, 0.307, z], 0.007, 0.006, 0.005, 12);
    }
  }
}
