/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { paint, type Atelier as Kit, type XYZ as V } from '../atelier';

export function build(level: number, a: Kit): void {
  const {
    pearl,
    frost,
    steel,
    slate,
    carbon,
    joint,
    black,
    glass,
    cobalt,
    mint,
    amber,
    blue,
    lime,
    ice,
    brass,
  } = paint;
  const PI = Math.PI,
    T = PI * 2,
    q = PI / 4,
    S = PI / 3; // q faces the camera
  const at = (t: number, r: number, y: number, cx = 0, cz = 0): V => [
    cx + Math.cos(t) * r,
    y,
    cz + Math.sin(t) * r,
  ];
  // Tangential plate whose vertical edges sit on radius R; positive lean tips it inward.
  const plate = (
    c: number,
    t: number,
    half: number,
    R: number,
    y: number,
    h: number,
    d: number,
    cx = 0,
    cz = 0,
    lean = 0,
  ) => a.box(c, at(t, R * Math.cos(half), y, cx, cz), [d, h, 2 * R * Math.sin(half)], [0, -t, lean]);

  // Elevated utility core: recessed shaft, split armor, lit slots
  a.drum(carbon, [0, 0.1, 0], 0.135, 0.04, 0.115, 12);
  a.drum(slate, [0, 0.28, 0], 0.075, 0.32, 0.075, 18);
  for (let k = 0; k < 6; k++) plate(pearl, q + (k + 0.5) * S, 0.38, 0.09, 0.28, 0.28, 0.014);
  for (let k = -1; k <= 1; k++) {
    const t = q + k * S;
    a.lamp(amber, at(t, 0.077, 0.36), [0.008, 0.1, 0.018], [0, -t, 0]);
  }
  for (
    let k = 0;
    k < 8;
    k++ // spiral life support main
  )
    a.beam(
      brass,
      at(q + PI + k * 0.9, 0.115, 0.14 + k * 0.036),
      at(q + PI + (k + 1) * 0.9, 0.115, 0.176 + k * 0.036),
      0.007,
    );
  a.drum(carbon, [0, 0.455, 0], 0.09, 0.03, 0.13, 18);
  a.drum(brass, [0, 0.471, 0], 0.139, 0.006, 0.139, 18);
  a.drum(pearl, [0, 0.485, 0], 0.135, 0.03, 0.125, 18);
  a.drum(joint, [0, 0.51, 0], 0.09, 0.02, 0.075, 18);

  // Three vivaria climbing around the core, each open toward the camera
  for (let i = 0; i < 3; i++) {
    const t = q + (i * T) / 3,
      side = i === 0 ? 0 : i === 1 ? 1 : -1;
    const o = q + side * 0.4,
      back = o + PI,
      F = 0.17 + i * 0.1;
    const cx = Math.cos(t) * 0.285,
      cz = Math.sin(t) * 0.285;
    const p = (u: number, r: number, y: number): V => at(u, r, y, cx, cz);

    // Pedestal, raked struts, pressure deck
    a.drum(carbon, p(0, 0, 0.0925), 0.1, 0.025, 0.09, 12);
    a.drum(slate, p(0, 0, (F + 0.075) / 2), 0.05, F - 0.135, 0.05, 12);
    for (let k = 0; k < 3; k++) {
      const u = o + (k * T) / 3;
      a.beam(steel, p(u, 0.085, 0.1), p(u, 0.115, F - 0.025), 0.007, 0.005);
    }
    a.drum(carbon, p(0, 0, F - 0.015), 0.11, 0.03, 0.138, 24);
    a.drum(brass, p(0, 0, F + 0.004), 0.141, 0.008, 0.141, 24);
    a.drum(joint, p(0, 0, F + 0.01), 0.125, 0.006, 0.125, 24);

    // Curved rear cowling, folded hood, glazing and bronze frame
    for (let k = -2; k <= 2; k++)
      plate(k === 0 ? frost : pearl, back + k * 0.5, 0.25, 0.132, F + 0.073, 0.13, 0.012, cx, cz);
    for (let k = -1; k <= 1; k++) {
      const u = o + k * 0.84;
      plate(pearl, back + k * 0.84, 0.42, 0.107, F + 0.1555, 0.06, 0.01, cx, cz, 0.95);
      plate(glass, u, 0.42, 0.132, F + 0.03, 0.042, 0.005, cx, cz);
      a.beam(brass, p(u - 0.42, 0.132, F + 0.138), p(u + 0.42, 0.132, F + 0.138), 0.004);
    }
    for (const s of [-1, 1]) plate(glass, o + s * 1.575, 0.315, 0.132, F + 0.073, 0.13, 0.005, cx, cz);
    for (let k = 0; k < 4; k++) {
      const u = o + (k - 1.5) * 0.84;
      a.beam(brass, p(u, 0.132, F + 0.008), p(u, 0.132, F + 0.138), 0.0035);
      if (k === 1 || k === 2) a.beam(pearl, p(u, 0.132, F + 0.138), p(u, 0.078, F + 0.175), 0.004);
    }
    a.drum(pearl, p(0, 0, F + 0.178), 0.085, 0.014, 0.07, 20);

    // Lit interior with stepped planting terraces
    a.lamp(amber, p(back, 0.118, F + 0.11), [0.006, 0.02, 0.07], [0, -o, 0]);
    a.drum(slate, p(back, 0.025, F + 0.025), 0.085, 0.024, 0.08, 16);
    a.drum(steel, p(back, 0.055, F + 0.047), 0.055, 0.02, 0.05, 16);
    a.ball(mint, p(o - 1, 0.045, F + 0.05), [0.022, 0.026, 0.022]);
    a.ball(lime, p(o + 1, 0.045, F + 0.046), [0.018, 0.02, 0.018]);
    a.ball(mint, p(back, 0.055, F + 0.078), [0.032, 0.034, 0.032]);

    // Service bridge and exposed bronze return line
    a.box(frost, at(t, 0.11, F - 0.01), [0.09, 0.014, 0.05], [0, -t, 0]);
    const w = i === 1 ? -1 : 1,
      elbow = p(t + (w * PI) / 2, 0.145, 0.125);
    a.beam(brass, p(t + (w * PI) / 2, 0.145, F + 0.03), elbow, 0.009);
    a.ball(brass, elbow, [0.013, 0.013, 0.013]);
    a.beam(brass, elbow, at(t + w * 0.35, 0.11, 0.115), 0.009);

    if (level >= 2) {
      // roof extractor and overhead feed
      a.drum(joint, p(0, 0, F + 0.193), 0.035, 0.016, 0.03, 12);
      a.beam(brass, at(t, 0.24, F + 0.187), at(t, 0.125, 0.49), 0.008);
    }
  }

  if (level >= 2) {
    // faceted containment cradle, open lattice, live sample
    a.drum(brass, [0, 0.535, 0], 0.05, 0.03, 0.062, 12);
    a.drum(blue, [0, 0.59, 0], 0.06, 0.08, 0.165, 6);
    a.drum(cobalt, [0, 0.635, 0], 0.17, 0.012, 0.17, 6);
    a.drum(black, [0, 0.643, 0], 0.15, 0.004, 0.15, 6);
    a.drum(steel, [0, 0.658, 0], 0.045, 0.026, 0.03, 12);
    a.lamp(ice, [0, 0.712, 0], [0.048, 0.048, 0.048], [q, 0.615, 0]);
    for (let k = 0; k < 3; k++) {
      const t = q + S + (k * T) / 3;
      a.beam(brass, at(t, 0.115, 0.495), at(t, 0.145, 0.63), 0.008, 0.006);
    }
    for (let k = 0; k < 6; k++) {
      const g = PI / 2 + k * S;
      for (const s of [-1, 1]) a.beam(ice, at(g, 0.168, 0.638), at(g + (s * PI) / 6, 0.112, 0.8), 0.0045);
    }
  }

  if (level >= 3) {
    // sealed diamond crown, rear facets, field emitters
    a.drum(blue, [0, 0.844, 0], 0.106, 0.084, 0.006, 6, [0, PI / 6, 0]);
    for (let k = 0; k < 6; k++) {
      const g = PI / 2 + k * S,
        v = at(g + PI / 6, 0.112, 0.8);
      a.beam(ice, at(g - PI / 6, 0.112, 0.8), v, 0.005);
      a.beam(ice, v, [0, 0.888, 0], 0.004, 0.003);
    }
    for (let k = 0; k < 3; k++) {
      plate(glass, PI + k * S, 0.26, 0.1366, 0.7, 0.1, 0.005, 0, 0, 0.2);
      a.lamp(blue, at(k * S, 0.148, 0.635), [0.008, 0.008, 0.07], [0, -k * S, 0]);
    }
    a.lamp(ice, [0, 0.896, 0], [0.014, 0.022, 0.014]);
  }
}
