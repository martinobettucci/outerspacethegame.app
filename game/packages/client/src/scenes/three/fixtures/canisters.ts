/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { paint, type Atelier as Kit, type XYZ as V } from '../atelier';

export function build(variant: number, grade: number, enhanced: boolean, a: Kit): void {
  void grade;
  void enhanced;
  const P = paint;
  const oxygen = 0x26c8fd,
    water = 0x37a1ff,
    purple = 0x7b48d8,
    navy = 0x1d4b8f;
  const H = Math.PI / 2,
    E = Math.PI / 8,
    S = [-1, 1];

  const pipe = (c: number, r: number, ...pts: V[]) => {
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i - 1],
        q = pts[i];
      if (p && q) {
        a.beam(c, p, q, r);
        a.ball(c, q, [r * 1.25, r * 1.25, r * 1.25]);
      }
    }
  };
  // Dial faces +z, or +x when side is true
  const gauge = (x: number, y: number, z: number, side = false) => {
    const at = (d: number): V => (side ? [x + d, y, z] : [x, y, z + d]);
    const rot: V = side ? [0, 0, -H] : [H, 0, 0];
    a.drum(P.brass, at(0), 0.075, 0.05, 0.075, 20, rot);
    a.drum(P.pearl, at(0.027), 0.06, 0.01, 0.06, 20, rot);
    a.box(
      P.red,
      at(0.035),
      side ? [0.006, 0.013, 0.08] : [0.08, 0.013, 0.006],
      side ? [H / 2, 0, 0] : [0, 0, H / 2],
    );
    a.ball(P.joint, at(0.035), [0.013, 0.013, 0.013]);
  };
  const wheel = (c: number, x: number, y: number, z: number, r: number) => {
    for (let i = 0; i < 8; i++) {
      const t = (i * H) / 2,
        u = t + H / 2;
      a.beam(
        c,
        [x + Math.cos(t) * r, y, z + Math.sin(t) * r],
        [x + Math.cos(u) * r, y, z + Math.sin(u) * r],
        0.014,
      );
    }
    a.beam(c, [x - r, y, z], [x + r, y, z], 0.01);
    a.beam(c, [x, y, z - r], [x, y, z + r], 0.01);
    a.drum(P.steel, [x, y - 0.025, z], 0.025, 0.07);
  };
  const frame = (c: number, X: number, Z: number, y0: number, y1: number, r: number) => {
    for (const s of S) {
      for (const t of S) {
        a.beam(c, [s * X, -0.35, t * Z], [s * X, y1, t * Z], r);
        a.ball(P.steel, [s * X, y1, t * Z], [r * 1.5, r * 1.5, r * 1.5]);
      }
      for (const y of [y0, y1]) {
        a.beam(c, [-X, y, s * Z], [X, y, s * Z], r);
        a.beam(c, [s * X, y, -Z], [s * X, y, Z], r);
      }
    }
  };

  // Common skids, bolted to the sled at y = -.35
  for (const s of S) {
    a.box(P.carbon, [0, -0.31, s * 0.42], [1.6, 0.08, 0.12]);
    a.box(P.slate, [s * 0.6, -0.29, 0], [0.12, 0.08, 0.96]);
    for (const t of S) {
      a.box(P.steel, [s * 0.74, -0.325, t * 0.5], [0.2, 0.05, 0.16]);
      a.drum(P.brass, [s * 0.7, -0.29, t * 0.52], 0.03, 0.03, 0.03, 6);
    }
  }

  if (variant === 0) {
    // Twin oxygen bottles
    for (const [x, top] of [
      [-0.38, 0.66],
      [0.38, 0.28],
    ] as const) {
      a.drum(P.carbon, [x, -0.21, 0], 0.335, 0.12, 0.335, 32);
      a.drum(oxygen, [x, (top - 0.2) / 2, 0], 0.31, top + 0.2, 0.31, 32);
      a.ball(oxygen, [x, top, 0], [0.31, 0.2, 0.31]);
      a.drum(P.pearl, [x, top - 0.05, 0], 0.317, 0.05, 0.317, 32);
      a.drum(P.steel, [x, top + 0.215, 0], 0.1, 0.09, 0.085, 16);
      a.drum(P.brass, [x, top + 0.3, 0], 0.065, 0.1, 0.055, 8);
      wheel(P.terra, x, top + 0.37, 0, 0.11);
      a.box(P.glass, [x, top - 0.27, 0.305], [0.07, 0.2, 0.035]);
      for (const y of [-0.1, 0.2]) {
        a.drum(P.joint, [x, y, 0], 0.316, 0.035, 0.316, 32);
        a.box(P.carbon, [x, y, -0.35], [0.2, 0.08, 0.14]);
      }
    }
    for (const s of S) a.beam(P.slate, [s * 0.74, -0.32, -0.42], [s * 0.74, 0.46, -0.42], 0.03);
    for (const y of [-0.1, 0.2, 0.44]) a.beam(P.slate, [-0.74, y, -0.42], [0.74, y, -0.42], 0.025);
    a.beam(P.slate, [-0.74, -0.1, -0.42], [0.74, 0.44, -0.42], 0.018);
    pipe(P.brass, 0.02, [-0.38, 0.96, 0], [-0.04, 0.96, 0], [-0.04, 0.29, 0.4]);
    pipe(P.brass, 0.02, [0.38, 0.58, 0], [0.04, 0.58, 0], [0.04, 0.29, 0.4]);
    a.beam(P.steel, [0, -0.3, 0.42], [0, 0.14, 0.42], 0.035);
    a.box(P.slate, [0, 0.22, 0.42], [0.2, 0.18, 0.1]);
    gauge(0, 0.22, 0.49);
  } else if (variant === 1) {
    // Horizontal hydrogen tank
    a.drum(P.pearl, [0, 0.3, 0], 0.46, 0.84, 0.46, 40, [0, 0, H]);
    frame(P.slate, 0.8, 0.54, -0.25, 0.92, 0.028);
    for (const s of S) {
      a.ball(P.pearl, [s * 0.42, 0.3, 0], [0.33, 0.46, 0.46]);
      a.drum(P.steel, [s * 0.74, 0.3, 0], 0.13, 0.06, 0.13, 20, [0, 0, H]);
      a.drum(P.brass, [s * 0.775, 0.3, 0], 0.055, 0.03, 0.055, 6, [0, 0, H]);
      a.drum(P.carbon, [s * 0.28, 0.3, 0], 0.469, 0.07, 0.469, 40, [0, 0, H]);
      a.box(P.carbon, [s * 0.28, -0.19, 0], [0.14, 0.18, 0.72]);
      a.box(P.brass, [s * 0.28, 0.3, 0.475], [0.11, 0.12, 0.04]);
      a.beam(P.slate, [s * 0.8, -0.25, -0.54], [s * 0.8, 0.92, 0.54], 0.018);
      a.beam(P.slate, [s * 0.8, -0.25, 0], [0, 0.92, -0.54], 0.018);
      for (const t of S) a.beam(P.steel, [s * 0.28, -0.3, t * 0.46], [s * 0.28, 0.08, t * 0.45], 0.04);
    }
    a.drum(P.steel, [0, 0.78, 0], 0.12, 0.08, 0.1, 20);
    a.drum(P.brass, [0, 0.85, 0], 0.06, 0.1, 0.05, 8);
    wheel(P.terra, 0, 0.95, 0, 0.12);
    pipe(P.brass, 0.022, [0, 0.85, 0], [0, 0.85, 0.5], [0, 0.32, 0.5]);
    gauge(0, 0.3, 0.52);
  } else if (variant === 2) {
    // Deuterium tube pyramid
    for (const [y, z] of [
      [0.06, -0.265],
      [0.06, 0.265],
      [0.519, 0],
    ] as const) {
      a.drum(purple, [-0.09, y, z], 0.25, 1.02, 0.25, 32, [0, 0, H]);
      for (const x of [-0.6, 0.42]) a.ball(purple, [x, y, z], [0.15, 0.25, 0.25]);
      for (const x of [-0.54, 0.38]) a.drum(P.plasma, [x, y, z], 0.255, 0.045, 0.255, 32, [0, 0, H]);
      a.drum(P.steel, [0.585, y, z], 0.085, 0.07, 0.085, 12, [0, 0, H]);
      a.drum(P.brass, [0.66, y, z], 0.062, 0.12, 0.062, 8, [0, 0, H]);
      a.beam(P.brass, [0.66, y, z], [0.66, y + 0.13, z], 0.025);
      a.box(P.terra, [0.66, y + 0.14, z], [0.04, 0.025, 0.14]);
      gauge(0.74, y, z, true);
    }
    pipe(
      P.frost,
      0.022,
      [0.66, 0.06, -0.265],
      [0.66, 0.519, 0],
      [0.66, 0.06, 0.265],
      [0.66, -0.2, 0.265],
      [0.66, -0.2, 0.5],
    );
    a.drum(P.brass, [0.66, -0.2, 0.52], 0.045, 0.07, 0.045, 6, [H, 0, 0]);
    for (const x of [-0.38, 0.2]) {
      a.box(P.carbon, [x, -0.21, 0], [0.12, 0.13, 0.94]);
      pipe(
        P.slate,
        0.028,
        [x, -0.3, 0.555],
        [x, 0.2, 0.555],
        [x, 0.66, 0.247],
        [x, 0.8, 0.14],
        [x, 0.8, -0.14],
        [x, 0.66, -0.247],
        [x, 0.2, -0.555],
        [x, -0.3, -0.555],
      );
    }
    a.beam(P.steel, [-0.38, 0.8, 0], [0.2, 0.8, 0], 0.025);
  } else if (variant === 3) {
    // Caged water cube
    a.box(water, [0, 0.24, 0], [0.86, 0.86, 0.86]);
    frame(P.brass, 0.52, 0.52, -0.22, 0.74, 0.03);
    for (const s of S) {
      a.box(P.carbon, [s * 0.28, -0.225, 0], [0.14, 0.09, 1]);
      for (const t of S) {
        a.beam(P.frost, [-0.52, 0.26 - t * 0.48, s * 0.52], [0.52, 0.26 + t * 0.48, s * 0.52], 0.016);
        a.beam(P.frost, [s * 0.52, 0.26 - t * 0.48, -0.52], [s * 0.52, 0.26 + t * 0.48, 0.52], 0.016);
        a.beam(P.brass, [t * 0.27, -0.22, s * 0.52], [t * 0.27, 0.74, s * 0.52], 0.014);
        a.beam(P.brass, [s * 0.52, -0.22, t * 0.27], [s * 0.52, 0.74, t * 0.27], 0.014);
      }
    }
    a.drum(P.slate, [0, 0.7, 0], 0.27, 0.07, 0.27, 24);
    a.drum(P.pearl, [0, 0.75, 0], 0.21, 0.05, 0.19, 24);
    for (let i = 0; i < 8; i++)
      a.drum(
        P.brass,
        [Math.cos((i * H) / 2) * 0.24, 0.745, Math.sin((i * H) / 2) * 0.24],
        0.018,
        0.025,
        0.018,
        6,
      );
    wheel(P.terra, 0, 0.84, 0, 0.13);
    a.drum(P.steel, [0.45, -0.06, 0], 0.08, 0.05, 0.08, 12, [0, 0, H]);
    pipe(P.brass, 0.035, [0.43, -0.06, 0], [0.7, -0.06, 0], [0.7, -0.18, 0]);
    a.beam(P.steel, [0.61, -0.06, 0], [0.61, 0.05, 0], 0.018);
    a.box(P.terra, [0.61, 0.06, 0], [0.04, 0.025, 0.18]);
    a.drum(P.cobalt, [-0.7, -0.12, 0], 0.12, 0.28, 0.12, 20);
    pipe(P.brass, 0.028, [-0.7, 0, 0], [-0.7, 0.14, 0], [-0.42, 0.14, 0]);
    a.box(P.glass, [-0.35, 0.24, 0.435], [0.05, 0.6, 0.025]);
    gauge(0, 0.26, 0.535);
  } else {
    // Octagonal heavy water extractor
    const turn: V = [0, E, 0];
    a.drum(P.carbon, [0, -0.24, 0], 0.5, 0.09, 0.5, 8, turn);
    a.drum(navy, [0, 0.27, 0], 0.5, 0.94, 0.5, 8, turn);
    a.drum(navy, [0, 0.82, 0], 0.5, 0.16, 0.3, 8, turn);
    a.drum(P.steel, [0, 0.92, 0], 0.24, 0.06, 0.2, 8, turn);
    wheel(P.brass, 0, 1.01, 0, 0.13);
    for (const y of [-0.16, 0.72]) a.drum(P.steel, [0, y, 0], 0.535, 0.07, 0.535, 8, turn);
    for (const y of [0.04, 0.55]) a.drum(P.cobalt, [0, y, 0], 0.525, 0.04, 0.525, 8, turn);
    for (let i = 0; i < 8; i++) {
      const t = E + (i * H) / 2,
        x = Math.sin(t),
        z = Math.cos(t);
      a.box(P.slate, [x * 0.495, 0.28, z * 0.495], [0.08, 0.9, 0.07], [0, t, 0]);
      a.drum(P.brass, [x * 0.5, 0.765, z * 0.5], 0.022, 0.03, 0.022, 6);
    }
    for (const y of [0.22, 0.37]) // Rz tilts each stripe, then Ry aims it at the camera
      a.box(P.frost, [0.332, y, 0.332], [0.32, 0.07, 0.03], [0, H / 2, 0.6]);
    for (const s of S) {
      pipe(
        P.brass,
        0.035,
        [s * 0.18, 0.91, 0],
        [s * 0.66, 0.91, 0],
        [s * 0.66, 0.3, -s * 0.28],
        [s * 0.66, -0.08, -s * 0.28],
        [s * 0.35, -0.08, -s * 0.28],
      );
      a.drum(P.steel, [s * 0.66, 0.12, -s * 0.28], 0.055, 0.1, 0.055, 8);
      for (const t of S) a.beam(P.carbon, [s * 0.68, -0.3, t * 0.48], [s * 0.34, 0, t * 0.34], 0.045);
    }
    a.box(P.brass, [0.465, 0.3, 0], [0.03, 0.28, 0.18]);
    a.box(P.glass, [0.48, 0.3, 0], [0.02, 0.22, 0.12]);
    gauge(0, 0.3, 0.485);
  }
}
