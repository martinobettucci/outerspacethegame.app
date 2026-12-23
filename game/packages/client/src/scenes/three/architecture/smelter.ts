/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { paint, type Atelier as Kit, type XYZ as V } from '../atelier';

export function build(level: number, a: Kit): void {
  const { pearl, frost, steel, slate, carbon, joint } = paint;
  const { black, glass, ochre, amber, red, brass } = paint;
  const PI = Math.PI,
    fx = -0.1,
    fz = -0.12,
    sz = -0.37,
    frontZ = level >= 2 ? 0.12 : -0.04;
  const each = (n: number, f: (i: number) => void) => {
    for (let i = 0; i < n; i++) f(i);
  };
  const polar = (t: number, r: number, y: number): V => [fx + Math.sin(t) * r, y, fz + Math.cos(t) * r];
  const tower = (c: number, y: number, r: number, h: number, top = r) =>
    a.drum(c, [fx, y, fz], r, h, top, 32);
  const channel = (alongX: boolean, cx: number, cz: number, len: number, y: number) => {
    // molten runner + end spill
    const p = (d: number, h: number, o: number): V => (alongX ? [cx + d, h, cz + o] : [cx + o, h, cz + d]);
    const s = (l: number, h: number, w: number): V => (alongX ? [l, h, w] : [w, h, l]);
    a.box(carbon, p(0, (0.08 + y) / 2, 0), s(len, y - 0.08, 0.075));
    for (const o of [-0.031, 0.031]) a.box(brass, p(0, y + 0.006, o), s(len, 0.016, 0.012));
    a.lamp(ochre, p(0, y + 0.003, 0), s(len, 0.006, 0.05));
    a.lamp(amber, p(0, y + 0.0045, 0), s(len, 0.006, 0.02));
    a.lamp(ochre, p(len / 2 + 0.004, y - 0.012, 0), s(0.008, 0.034, 0.04));
  };
  const taphole = (t: number) => {
    a.box(brass, polar(t, 0.165, 0.17), [0.07, 0.07, 0.03], [0, t, 0]);
    a.lamp(amber, polar(t, 0.182, 0.172), [0.036, 0.036, 0.004], [0, t, 0]);
  };
  const stack = (x: number, top: number) => {
    a.box(carbon, [x, 0.11, sz], [0.09, 0.06, 0.09]);
    a.drum(slate, [x, 0.155, sz], 0.048, 0.03, 0.042, 20);
    a.drum(black, [x, (0.16 + top) / 2, sz], 0.04, top - 0.16, 0.03, 24);
    a.drum(slate, [x, (0.16 + top) / 2, sz], 0.038, 0.012);
    for (const d of [0.025, 0.06]) a.drum(brass, [x, top - d, sz], 0.035, 0.014, 0.035, 24);
    a.drum(joint, [x, top + 0.001, sz], 0.025, 0.006);
    if (level >= 3) a.lamp(red, [x + 0.024, top - 0.09, sz + 0.024], [0.01, 0.012, 0.01]);
  };
  const stove = (z: number) => {
    a.drum(carbon, [-0.37, 0.1, z], 0.068, 0.04, 0.064, 24);
    a.drum(pearl, [-0.37, 0.3, z], 0.061, 0.4, 0.061, 28);
    a.ball(frost, [-0.37, 0.5, z], [0.061, 0.052, 0.061]);
    a.drum(carbon, [-0.37, 0.558, z], 0.02, 0.014);
    for (const y of [0.2, 0.485]) a.drum(brass, [-0.37, y, z], 0.065, 0.014, 0.065, 28);
    a.beam(steel, [-0.37, 0.3, z], [-0.285, 0.3, z], 0.014);
    a.beam(steel, [-0.37, 0.54, z], [-0.37, 0.585, z], 0.013);
  };
  // Blast furnace: hearth, bosh, shell, throat, hopper, galleries, bustle pipe, tuyeres, gas uptakes
  tower(slate, 0.14, 0.165, 0.12);
  tower(brass, 0.205, 0.168, 0.014);
  tower(carbon, 0.256, 0.125, 0.09, 0.15);
  tower(pearl, 0.46, 0.15, 0.32, 0.095);
  tower(carbon, 0.655, 0.095, 0.07);
  tower(brass, 0.692, 0.1, 0.01);
  tower(pearl, 0.713, 0.09, 0.036, 0.045);
  tower(steel, 0.76, 0.038, 0.06, 0.06);
  tower(carbon, 0.47, 0.155, 0.009);
  tower(carbon, 0.615, 0.115, 0.008);
  for (const y of [0.36, 0.42, 0.54]) tower(brass, y, 0.156 - 0.172 * (y - 0.3), 0.012);
  each(12, (i) =>
    a.beam(brass, polar((i * PI) / 6, 0.185, 0.3), polar(((i + 1) * PI) / 6, 0.185, 0.3), 0.014),
  );
  each(8, (i) => {
    a.beam(slate, polar((i * PI) / 4, 0.152, 0.3), polar((i * PI) / 4, 0.097, 0.62), 0.006);
    a.beam(steel, polar((i * PI) / 4, 0.185, 0.3), polar((i * PI) / 4, 0.132, 0.245), 0.009, 0.006);
  });
  for (const t of [PI / 4, (3 * PI) / 4, (5 * PI) / 4, (7 * PI) / 4]) {
    a.beam(frost, polar(t, 0.092, 0.665), polar(t, 0.092, 0.8), 0.012);
    a.beam(frost, polar(t, 0.092, 0.8), [fx, 0.86, fz], 0.012);
  }
  a.ball(brass, [fx, 0.86, fz], [0.023, 0.023, 0.023]);
  for (const t of [-0.4, 0, 0.4, 1.17, 1.57])
    a.lamp(amber, polar(t, 0.096, 0.655), [0.028, 0.022, 0.006], [0, t, 0]);
  for (const t of [-PI / 2, -PI / 4, PI / 4, (3 * PI) / 4])
    a.box(pearl, polar(t, 0.163, 0.14), [0.09, 0.085, 0.014], [0, t, 0]);
  // Casting floor: stepped runners, ingot moulds, glowing grille
  taphole(0);
  channel(false, -0.1, 0.1525, 0.245, 0.15);
  channel(true, 0.056, 0.29, 0.3875, 0.125);
  a.box(slate, [0.34, 0.0925, 0.34], [0.2, 0.025, 0.18]);
  a.box(carbon, [0.17, 0.09, 0.115], [0.2, 0.02, 0.2]);
  a.lamp(ochre, [0.17, 0.1025, 0.115], [0.17, 0.005, 0.17]);
  each(4, (i) => a.lamp(ochre, [0.28 + i * 0.04, 0.108, 0.345], [0.026, 0.008, 0.14]));
  each(3, (i) => a.box(brass, [0.3 + i * 0.04, 0.112, 0.345], [0.008, 0.016, 0.16]));
  each(11, (i) => a.box(steel, [0.09 + i * 0.016, 0.112, 0.115], [0.007, 0.018, 0.18]));
  // Ladle gantry
  for (const x of [0.045, 0.405]) {
    for (const z of [0.03, 0.23]) a.box(slate, [x, 0.24, z], [0.024, 0.32, 0.024]);
    a.box(brass, [x, 0.41, 0.13], [0.02, 0.02, 0.2]);
  }
  for (const z of [0.03, 0.23]) a.box(pearl, [0.225, 0.41, z], [0.4, 0.028, 0.028]);
  for (const z of [0.075, 0.185]) a.beam(frost, [0.17, 0.42, z], [0.17, 0.262, z], 0.004);
  a.box(carbon, [0.17, 0.435, 0.13], [0.075, 0.035, 0.23]);
  a.drum(black, [0.17, 0.235, 0.13], 0.038, 0.08, 0.05, 24);
  a.drum(brass, [0.17, 0.262, 0.13], 0.056, 0.012, 0.056, 24);
  a.lamp(amber, [0.17, 0.277, 0.13], [0.058, 0.004, 0.058]);
  // Inclined skip hoist to the furnace top
  const skip = (t: number, o: number): V => [0.42 - 0.46 * t, 0.12 + 0.65 * t, -0.25 + 0.11 * t + o];
  for (const o of [-0.022, 0.022]) {
    a.beam(slate, skip(0, o), skip(1, o), 0.007);
    a.beam(slate, skip(0.42, o), [0.227, 0.085, o > 0 ? -0.17 : -0.3], 0.008);
  }
  each(8, (i) => a.beam(brass, skip(0.1 + i * 0.11, -0.022), skip(0.1 + i * 0.11, 0.022), 0.004));
  a.box(pearl, [0.162, 0.523, -0.184], [0.06, 0.035, 0.038], [0, 0, 2.187]);
  a.box(carbon, [0.42, 0.11, -0.25], [0.07, 0.06, 0.08]);
  // Stack, stove, flue, hot-blast main, overhead exhaust
  stack(0.26, 0.74);
  stove(-0.04);
  a.beam(brass, [-0.285, 0.3, level >= 3 ? -0.2 : -0.12], [-0.285, 0.3, frontZ], 0.016);
  a.beam(steel, [0.26, 0.17, sz], [-0.02, 0.17, sz], 0.022);
  a.beam(steel, [-0.02, 0.17, sz], [-0.07, 0.17, -0.26], 0.022);
  a.beam(frost, [-0.37, 0.585, frontZ], [-0.37, 0.585, sz], 0.014);
  a.beam(frost, [-0.37, 0.585, sz], [0.26, 0.585, sz], 0.014);
  a.ball(brass, [-0.37, 0.585, sz], [0.019, 0.019, 0.019]);
  a.beam(slate, [-0.37, 0.08, sz], [-0.37, 0.58, sz], 0.012, 0.009);
  // Control house
  a.box(pearl, [-0.335, 0.125, 0.315], [0.2, 0.09, 0.17]);
  a.box(carbon, [-0.335, 0.176, 0.315], [0.212, 0.012, 0.182]);
  a.box(glass, [-0.345, 0.21, 0.305], [0.13, 0.056, 0.11]);
  a.box(pearl, [-0.345, 0.243, 0.305], [0.15, 0.012, 0.13]);
  a.lamp(amber, [-0.2345, 0.135, 0.315], [0.003, 0.02, 0.12]);
  a.lamp(amber, [-0.335, 0.135, 0.4005], [0.15, 0.02, 0.003]);
  each(3, (i) => a.box(carbon, [-0.233, 0.135, 0.285 + i * 0.03], [0.005, 0.03, 0.006]));
  each(3, (i) => a.box(carbon, [-0.375 + i * 0.04, 0.135, 0.402], [0.006, 0.03, 0.005]));
  a.beam(steel, [-0.24, 0.1, 0.3], [-0.13, 0.1, 0.3], 0.01);
  if (level >= 2) {
    // second casting line, stack, stove, dust catcher with downcomer
    taphole(PI / 2);
    channel(true, 0.18, -0.12, 0.28, 0.15);
    channel(false, 0.335, 0.054, 0.4225, 0.125);
    stack(0.12, 0.82);
    stove(0.12);
    a.drum(carbon, [-0.205, 0.195, 0.13], 0.02, 0.07, 0.05, 24);
    a.drum(pearl, [-0.205, 0.29, 0.13], 0.05, 0.12, 0.05, 24);
    a.drum(slate, [-0.205, 0.38, 0.13], 0.05, 0.06, 0.02, 24);
    a.drum(brass, [-0.205, 0.3, 0.13], 0.053, 0.014, 0.053, 24);
    a.beam(frost, [fx, 0.86, fz], [-0.205, 0.4, 0.13], 0.018);
    a.beam(slate, [-0.205, 0.25, 0.175], [-0.205, 0.08, 0.175], 0.007);
    for (const x of [-0.244, -0.166]) a.beam(slate, [x, 0.25, 0.1075], [x, 0.08, 0.1075], 0.007);
  }
  if (level >= 3) {
    // tallest stack, third stove, glazed gallery, mast
    stack(-0.02, 0.9);
    stove(-0.2);
    a.beam(brass, [fx, 0.875, fz], [fx, 0.907, fz], 0.006, 0.003);
    for (const t of [-0.115, 0.335, 0.785, 1.235, 1.685])
      a.box(glass, polar(t, 0.15, 0.497), [0.064, 0.045, 0.006], [0, t, 0]);
  }
}
