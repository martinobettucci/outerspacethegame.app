/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { coat, paint, type Atelier as Kit, type XYZ as V } from '../atelier';

export function build(variant: number, grade: number, enhanced: boolean, a: Kit): void {
  const P = paint;
  const sides: number[] = [-1, 1];
  const drumX = (c: number, p: V, r: number, len: number) =>
    a.drum(c, p, r, len, r, 24, [0, 0, Math.PI / 2]);
  const drumZ = (c: number, p: V, r: number, len: number) =>
    a.drum(c, p, r, len, r, 24, [Math.PI / 2, 0, 0]);
  const hose = (c: number, r: number, pts: V[]) => {
    let prev: V | null = null;
    for (const p of pts) {
      if (prev) a.beam(c, prev, p, r);
      a.ball(P.brass, p, [r * 1.18, r * 1.18, r * 1.18]);
      prev = p;
    }
  };

  // Variant 0: A-frame winch, net roll and lashed crate stack.
  const cargoWinch = () => {
    const crates: [V, V, number][] = [
      [[-0.43, -0.05, 0.2], [0.38, 0.3, 0.38], P.slate],
      [[0, -0.05, 0.2], [0.42, 0.3, 0.38], P.pearl],
      [[0.43, -0.05, 0.2], [0.38, 0.3, 0.38], P.cobalt],
      [[0.43, -0.05, -0.21], [0.38, 0.3, 0.38], P.pearl],
      [[-0.36, 0.24, 0], [0.46, 0.28, 0.72], P.pearl],
      [[0.06, 0.24, 0.16], [0.32, 0.28, 0.4], P.terra],
      [[0.42, 0.24, 0], [0.34, 0.28, 0.7], P.slate],
      [[-0.2, 0.49, 0], [0.5, 0.22, 0.5], P.slate],
    ];
    for (const [[x, y, z], [w, h, d], color] of crates) {
      a.box(coat.freight(color, x, w / 5), [x, y, z], [w, h, d]);
      a.box(P.carbon, [x, y + h * 0.27, z], [w + 0.016, 0.028, d + 0.016]);
      for (const s of sides) a.box(P.steel, [x + s * w * 0.32, y, z], [0.034, h + 0.012, d + 0.022]);
      a.box(P.brass, [x, y + h * 0.2, z + d / 2 + 0.008], [0.07, 0.065, 0.016]);
    }
    a.box(P.carbon, [-0.22, -0.05, -0.21], [0.84, 0.3, 0.38]);
    a.box(P.pearl, [0.26, 0.49, 0.02], [0.34, 0.22, 0.46]);
    for (let i = 0; i < 4; i++) a.box(P.steel, [-0.6 + i * 0.4, -0.225, 0], [0.3, 0.05, 0.98]);
    for (const s of sides) {
      a.box(P.carbon, [0, -0.3, s * 0.46], [1.64, 0.1, 0.12]);
      for (const t of sides)
        a.beam(P.ochre, [s * 0.76, -0.27, t * 0.46], [s * 0.76, 0.86, t * 0.12], 0.04);
      a.beam(P.ochre, [s * 0.76, 0.15, -0.334], [s * 0.76, 0.15, 0.334], 0.026);
      a.beam(P.ochre, [s * 0.76, 0.5, -0.228], [s * 0.76, 0.5, 0.228], 0.026);
      drumX(P.ochre, [s * 0.76, 0.86, 0], 0.15, 0.07);
      drumX(P.brass, [s * 0.76, 0.86, 0], 0.06, 0.11);
      drumX(P.ochre, [s * 0.58, 0.86, 0], 0.19, 0.035);
      a.lamp(P.amber, [s * 0.76, 1.03, 0], [0.06, 0.04, 0.06]);
      for (const t of sides) a.beam(P.frost, [s * 0.35, 0.8, t * 0.12], [s * 0.45, 0.63, t * 0.27], 0.012);
      a.beam(P.frost, [-0.45, 0.63, s * -0.27], [0.45, 0.63, s * 0.27], 0.011);
    }
    drumX(P.joint, [0, 0.86, 0], 0.08, 1.46);
    drumX(P.cobalt, [0, 0.86, 0], 0.145, 1.12);
    drumX(P.brass, [0.82, 0.86, 0], 0.13, 0.05);
    drumX(P.joint, [0.82, 0.86, 0], 0.05, 0.1);
    const onRoll = (x: number, t: number): V => [x, 0.86 + 0.162 * Math.cos(t), 0.162 * Math.sin(t)];
    for (let i = 0; i < 4; i++)
      for (const s of sides) {
        const x = -0.39 + i * 0.26;
        a.beam(P.brass, onRoll(x - s * 0.13, -0.2), onRoll(x, 0.65), 0.011);
        a.beam(P.brass, onRoll(x, 0.65), onRoll(x + s * 0.13, 1.5), 0.011);
      }
    // Net rows are [height, half width x, half depth z], always outside the crate faces.
    const rows: [V, V][] = [
      [
        [0.63, 0.45, 0.27],
        [0.4, 0.64, 0.4],
      ],
      [
        [0.4, 0.64, 0.4],
        [0.08, 0.65, 0.42],
      ],
      [
        [0.08, 0.65, 0.42],
        [-0.2, 0.66, 0.43],
      ],
    ];
    for (const [[y0, x0, z0], [y1, x1, z1]] of rows)
      for (const s of sides) {
        const cord = s > 0 ? P.frost : P.brass;
        for (let c = 0; c < 4; c++) {
          const m = -0.75 + c * 0.5;
          a.beam(cord, [(m - s * 0.25) * x0, y0, z0], [(m + s * 0.25) * x1, y1, z1], 0.011);
        }
        for (const m of [-0.5, 0.5])
          a.beam(cord, [x0, y0, (m - s * 0.5) * z0], [x1, y1, (m + s * 0.5) * z1], 0.011);
      }
    if (grade >= 2)
      for (const s of sides) {
        a.beam(P.carbon, [s * 0.76, -0.22, 0], [s * 0.76, 0.3, 0], 0.036);
        a.beam(P.frost, [s * 0.76, 0.3, 0], [s * 0.76, 0.73, 0], 0.02);
      }
    if (grade >= 3) {
      a.box(P.pearl, [0.8, 0.15, 0], [0.1, 0.2, 0.2]);
      a.lamp(P.blue, [0.853, 0.18, 0], [0.01, 0.07, 0.13]);
      for (const s of sides) {
        drumX(P.brass, [0.82, -0.19, s * 0.36], 0.06, 0.05);
        a.beam(P.frost, [0.82, -0.19, s * 0.4], [0.82, 0.82, s * 0.11], 0.009);
      }
    }
    if (enhanced)
      for (const s of sides) {
        a.lamp(P.amber, [0, -0.3, s * 0.523], [1.2, 0.02, 0.01]);
        a.ball(P.brass, [0.76, -0.23, s * 0.45], [0.065, 0.05, 0.065]);
      }
  };

  // Variant 1: clustered CRT trading terminal, dish and stepped aerial.
  const marketComputer = () => {
    const crt = (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      yaw: number,
      seed: number,
      glow: number,
    ) => {
      const cs = Math.cos(yaw),
        sn = Math.sin(yaw),
        face = d * 0.375,
        turn: V = [0, yaw, 0];
      const q = (lx: number, ly: number, lz: number): V => [
        x + lx * cs + lz * sn,
        y + ly,
        z - lx * sn + lz * cs,
      ];
      a.box(P.carbon, q(0, 0, -d * 0.325), [w * 0.72, h * 0.72, d * 0.35], turn);
      a.box(P.pearl, q(0, 0, d * 0.1), [w, h, d * 0.55], turn);
      a.box(P.joint, q(0, 0, face), [w * 0.92, h * 0.9, 0.04], turn);
      a.box(P.glass, q(0, 0, face + 0.02), [w * 0.8, h * 0.76, 0.03], turn);
      a.box(P.black, q(0, 0, face + 0.035), [w * 0.68, h * 0.64, 0.02], turn);
      a.box(P.slate, q(0, h / 2 + 0.01, d * 0.4), [w * 1.04, 0.025, d * 0.3], turn);
      a.box(P.brass, q(w / 2 + 0.006, 0, d * 0.05), [0.02, h * 0.6, d * 0.3], turn);
      for (let i = 0; i < 4; i++) {
        const k = 0.14 + 0.3 * Math.abs(Math.sin(i * 1.7 + seed));
        if (seed % 2 === 0)
          a.lamp(
            glow,
            q((-0.225 + i * 0.15) * w, (-0.24 + k / 2) * h, face + 0.048),
            [w * 0.085, h * k, 0.008],
            turn,
          );
        else
          a.lamp(
            glow,
            q((-0.28 + k * 0.6) * w, (0.21 - i * 0.14) * h, face + 0.048),
            [w * k * 1.2, h * 0.055, 0.008],
            turn,
          );
      }
    };
    for (const s of sides) {
      for (const t of sides) a.drum(P.joint, [s * 0.54, -0.32, -0.05 + t * 0.3], 0.07, 0.06);
      a.box(P.brass, [0, s > 0 ? 0.035 : -0.275, -0.05], [1.32, 0.022, 0.82]);
      a.box(P.slate, [s * 0.52, -0.01, 0.42], [0.04, 0.1, 0.3], [0.25, 0, 0]);
    }
    a.box(P.pearl, [0, -0.12, -0.05], [1.3, 0.34, 0.8]);
    for (let i = 0; i < 3; i++) {
      const x = -0.4 + i * 0.4;
      a.box(P.slate, [x, -0.15, 0.355], [0.34, 0.2, 0.03]);
      a.beam(P.brass, [x - 0.09, -0.15, 0.385], [x + 0.09, -0.15, 0.385], 0.012);
    }
    for (let i = 0; i < 5; i++) a.box(P.joint, [0.655, -0.22 + i * 0.05, -0.08], [0.02, 0.022, 0.5]);
    a.box(P.carbon, [0, 0, 0.42], [1, 0.05, 0.28], [0.25, 0, 0]);
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 7; i++) {
        const d = -0.01 + j * 0.085;
        a.box(
          (i + j) % 5 === 0 ? P.ochre : P.frost,
          [-0.42 + i * 0.1, 0.033 - d * 0.247, 0.428 + d * 0.969],
          [0.075, 0.025, 0.06],
          [0.25, 0, 0],
        );
      }
    a.ball(P.mint, [0.36, 0.028, 0.45], [0.055, 0.05, 0.055]);
    a.box(P.joint, [0, 0.3, -0.2], [0.3, 0.56, 0.18]);
    a.beam(P.steel, [0, 0.25, -0.2], [0.32, 0.25, -0.05], 0.04);
    a.beam(P.steel, [0, 0.5, -0.24], [0.44, 0.55, -0.25], 0.035);
    a.beam(P.steel, [0, 0.52, -0.2], [-0.36, 0.62, -0.12], 0.035);
    crt(-0.2, 0.3, 0.1, 0.56, 0.42, 0.4, 0.15, 2, P.amber);
    crt(0.42, 0.25, 0.02, 0.42, 0.34, 0.36, 0.95, 3, P.blue);
    crt(0.1, 0.68, -0.08, 0.4, 0.3, 0.34, 0.5, 4, P.lime);
    crt(-0.36, 0.66, -0.02, 0.28, 0.24, 0.3, 0.1, 5, P.amber);
    crt(0.54, 0.55, -0.2, 0.28, 0.22, 0.28, 1.1, 6, P.amber);
    // Dish-local coordinates follow Rx * Rz, with local +Y as the boresight.
    const rx = 0.8,
      rz = -0.5;
    const dish = (lx: number, ly: number, lz: number): V => {
      const px = lx * Math.cos(rz) - ly * Math.sin(rz),
        py = lx * Math.sin(rz) + ly * Math.cos(rz);
      return [
        -0.55 + px,
        0.82 + py * Math.cos(rx) - lz * Math.sin(rx),
        -0.38 + py * Math.sin(rx) + lz * Math.cos(rx),
      ];
    };
    a.drum(P.brass, [-0.55, 0.07, -0.38], 0.065, 0.06);
    a.beam(P.steel, [-0.55, 0.05, -0.38], [-0.55, 0.8, -0.38], 0.028, 0.02);
    a.ball(P.joint, dish(0, -0.045, 0), [0.05, 0.05, 0.05]);
    a.drum(P.pearl, dish(0, 0, 0), 0.05, 0.08, 0.21, 28, [rx, 0, rz]);
    a.drum(P.glass, dish(0, 0.036, 0), 0.175, 0.02, 0.175, 28, [rx, 0, rz]);
    for (let i = 0; i < 3; i++) {
      const t = (i * Math.PI * 2) / 3;
      a.beam(P.brass, dish(0.185 * Math.cos(t), 0.04, 0.185 * Math.sin(t)), dish(0, 0.2, 0), 0.008);
    }
    a.ball(P.ochre, dish(0, 0.2, 0), [0.028, 0.028, 0.028]);
    a.drum(P.brass, [0.56, 0.07, -0.42], 0.055, 0.06);
    a.beam(P.steel, [0.56, 0.05, -0.42], [0.56, 1.02, -0.42], 0.024, 0.01);
    for (let i = 0; i < 3; i++)
      a.beam(
        P.brass,
        [0.34 + i * 0.05, 0.78 + i * 0.09, -0.42],
        [0.78 - i * 0.05, 0.78 + i * 0.09, -0.42],
        0.013,
      );
    a.ball(P.red, [0.56, 1.025, -0.42], [0.024, 0.024, 0.024]);
    hose(P.carbon, 0.022, [
      [0.3, 0.05, -0.4],
      [0.32, 0.3, -0.42],
      [0.44, 0.5, -0.3],
    ]);
    hose(P.carbon, 0.022, [
      [-0.58, 0.05, -0.12],
      [-0.6, 0.35, -0.1],
      [-0.44, 0.6, -0.1],
    ]);
    if (grade >= 2)
      for (let i = 0; i < 4; i++)
        a.lamp(i === 3 ? P.red : P.mint, [0.658, 0.01, 0.2 + i * 0.035], [0.012, 0.02, 0.02]);
    if (grade >= 3)
      for (let i = 0; i < 3; i++) {
        a.drum(P.glass, [-0.58, 0.12, 0.02 + i * 0.13], 0.043, 0.16);
        a.drum(P.brass, [-0.58, 0.21, 0.02 + i * 0.13], 0.05, 0.025);
      }
    if (enhanced)
      for (const s of sides) {
        a.lamp(P.amber, [s * 0.3, -0.262, 0.363], [0.5, 0.016, 0.012]);
        a.ball(P.amber, [0.56 + s * 0.22, 0.78, -0.42], [0.022, 0.022, 0.022]);
      }
  };

  // Variant 2: twin-port cold cabinet, finned evaporator, dewar and compressor.
  const cryoRefrigerator = () => {
    a.box(P.pearl, [-0.2, 0.22, -0.02], [1, 0.9, 0.84]);
    for (const s of sides)
      for (const t of sides) {
        a.box(P.joint, [-0.2 + s * 0.4, -0.29, -0.02 + t * 0.32], [0.14, 0.12, 0.14]);
        a.beam(
          P.brass,
          [-0.2 + s * 0.49, -0.22, -0.02 + t * 0.41],
          [-0.2 + s * 0.49, 0.66, -0.02 + t * 0.41],
          0.03,
        );
      }
    for (const s of sides) {
      const x = -0.2 + s * 0.24;
      a.box(P.frost, [x, 0.22, 0.41], [0.44, 0.78, 0.04]);
      drumZ(P.brass, [x, 0.28, 0.44], 0.19, 0.05);
      drumZ(P.joint, [x, 0.28, 0.443], 0.155, 0.052);
      drumZ(P.glass, [x, 0.28, 0.446], 0.14, 0.056);
      a.ball(P.ice, [x, 0.2, 0.472], [0.095, 0.035, 0.012]);
      for (let i = 0; i < 2; i++)
        a.lamp(P.blue, [x, 0.29 + i * 0.05, 0.477], [0.18 - i * 0.05, 0.014, 0.008]);
      for (let i = 0; i < 6; i++) {
        const t = (i * Math.PI) / 3;
        a.ball(
          P.carbon,
          [x + 0.173 * Math.cos(t), 0.28 + 0.173 * Math.sin(t), 0.466],
          [0.012, 0.012, 0.01],
        );
      }
      for (const t of sides) a.box(P.carbon, [x + s * 0.2, 0.22 + t * 0.32, 0.435], [0.045, 0.09, 0.035]);
      a.beam(P.carbon, [x - 0.1, -0.04, 0.455], [x + 0.1, -0.04, 0.455], 0.02);
      a.lamp(P.amber, [x, 0.55, 0.434], [0.12, 0.025, 0.012]);
    }
    a.box(P.slate, [-0.2, 0.69, -0.02], [1, 0.04, 0.9]);
    for (let i = 0; i < 13; i++)
      a.box(i % 3 === 0 ? P.ice : P.frost, [-0.62 + i * 0.07, 0.85, -0.02], [0.018, 0.29, 0.62]);
    for (const s of sides) {
      a.box(P.cobalt, [-0.2 + s * 0.46, 0.865, -0.02], [0.03, 0.32, 0.68]);
      a.beam(P.brass, [-0.67, 1.01, -0.02 + s * 0.3], [0.27, 1.01, -0.02 + s * 0.3], 0.018);
      for (const t of sides)
        a.beam(
          P.brass,
          [-0.69, 0.85 + t * 0.07, -0.02 + s * 0.18],
          [0.3, 0.85 + t * 0.07, -0.02 + s * 0.18],
          0.02,
        );
      a.beam(P.brass, [0.3, 0.78, -0.02 + s * 0.18], [0.3, 0.92, -0.02 + s * 0.18], 0.022);
    }
    for (let i = 0; i < 5; i++)
      a.beam(
        P.ice,
        [-0.61 + i * 0.2, 0.675, 0.418],
        [-0.61 + i * 0.2, 0.615 - (i % 2) * 0.025, 0.418],
        0.014,
        0.002,
      );
    a.drum(P.joint, [0.58, -0.305, -0.16], 0.18, 0.09);
    a.drum(P.pearl, [0.58, 0.1, -0.16], 0.21, 0.72, 0.21, 28);
    a.ball(P.pearl, [0.58, 0.46, -0.16], [0.21, 0.12, 0.21]);
    for (const s of sides) {
      a.drum(P.brass, [0.58, 0.1 + s * 0.22, -0.16], 0.22, 0.04, 0.22, 28);
      a.ball(P.brass, [0.733, 0.1 + s * 0.15, -0.007], [0.026, 0.026, 0.026]);
    }
    a.beam(P.glass, [0.733, -0.05, -0.007], [0.733, 0.25, -0.007], 0.018);
    a.drum(P.steel, [0.58, 0.61, -0.16], 0.05, 0.12);
    a.drum(P.terra, [0.58, 0.68, -0.16], 0.085, 0.022);
    drumX(P.cobalt, [0.58, -0.14, 0.3], 0.13, 0.34);
    for (let i = 0; i < 4; i++) drumX(P.steel, [0.46 + i * 0.08, -0.14, 0.3], 0.145, 0.018);
    for (const s of sides) a.box(P.joint, [0.58 + s * 0.12, -0.305, 0.3], [0.06, 0.09, 0.24]);
    a.box(P.brass, [0.58, 0.01, 0.3], [0.26, 0.07, 0.12]);
    hose(P.pearl, 0.034, [
      [0.63, 0.6, -0.12],
      [0.7, 0.74, 0.02],
      [0.56, 0.86, 0.08],
      [0.28, 0.85, 0.08],
    ]);
    hose(P.carbon, 0.032, [
      [0.5, 0.02, 0.3],
      [0.5, 0.2, 0.34],
      [0.42, 0.36, 0.3],
      [0.3, 0.38, 0.24],
    ]);
    hose(P.frost, 0.034, [
      [0.66, 0.02, 0.3],
      [0.74, 0.25, 0.3],
      [0.7, 0.55, 0.24],
      [0.5, 0.74, 0.26],
      [0.26, 0.77, 0.24],
    ]);
    if (grade >= 2) {
      drumZ(P.brass, [0.58, 0.07, 0.36], 0.055, 0.035);
      drumZ(P.black, [0.58, 0.07, 0.364], 0.044, 0.035);
      a.lamp(P.amber, [0.588, 0.078, 0.385], [0.045, 0.01, 0.006], [0, 0, 0.7]);
    }
    if (grade >= 3)
      for (const z of [0.1, 0.46]) {
        a.drum(P.mint, [0.8, -0.06, z], 0.05, 0.58);
        a.ball(P.mint, [0.8, 0.23, z], [0.05, 0.045, 0.05]);
        a.drum(P.brass, [0.8, 0.29, z], 0.02, 0.05);
      }
    if (enhanced)
      for (const s of sides) {
        a.lamp(P.amber, [-0.2 + s * 0.24, 0.69, 0.434], [0.36, 0.016, 0.01]);
        a.box(P.brass, [-0.2 + s * 0.24, -0.13, 0.434], [0.3, 0.03, 0.014]);
      }
  };

  if (variant === 0) cargoWinch();
  else if (variant === 1) marketComputer();
  else cryoRefrigerator();
}
