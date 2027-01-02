/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM_APP.md §14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { paint, TAU, type Atelier as Kit, type XYZ as V } from '../atelier';
import { beat, grow, heat, hold, length, passage, slide, steelOf, wound } from './factoryCycles';
import { face, up } from './motionPlan';
import { ProductionLine } from './stroke';

export function build(level: number, a: Kit, recipe?: string | null) {
  const line = new ProductionLine(a, level), { fuel, heavy } = steelOf(recipe);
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
  // The metal enters at one end when the gate rises and leaves by the other.
  const channel = (name: string, alongX: boolean, cx: number, cz: number, len: number, y: number, late = 0, from = 0, back = false) => {
    const p = (d: number, h: number, o: number): V => (alongX ? [cx + d, h, cz + o] : [cx + o, h, cz + d]);
    const s = (l: number, h: number, w: number): V => (alongX ? [l, h, w] : [w, h, l]);
    a.box(carbon, p(0, (0.08 + y) / 2, 0), s(len, y - 0.08, 0.075));
    for (const o of [-0.031, 0.031]) a.box(brass, p(0, y + 0.006, o), s(len, 0.016, 0.012));
    const start = (alongX ? cx : cz) - len / 2 + from, wet = len - from;
    length(line, 'metal-' + name, alongX ? 0 : 2, start, wet, (q) => {
      const t = beat(q);
      const tail = passage(t, 6.2 + late, 7.4 + late), head = Math.max(tail, q.engaged * passage(t, 1.9 + late, 3.1 + late));
      return back ? [start + wet * (1 - head), start + wet * (1 - tail)] : [start + wet * tail, start + wet * head];
    }, { low: [0, 0, 0], high: alongX ? [wet, 0, 0] : [0, 0, wet] }, () => {
      a.lamp(ochre, p(from / 2, y + 0.003, 0), s(wet, 0.006, 0.048));
      a.lamp(amber, p(from / 2, y + 0.0045, 0), s(wet, 0.006, 0.02));
    });
  };
  const taphole = (t: number) => {
    const at = polar(t, 0.19, 0.18);
    slide(line, 'gate-' + Math.round(t), [0, 0, 0], [0, 0.036, 0], (q) => [0, 0.036 * heat.gate(beat(q)), 0], () => {
      a.box(steel, at, [0.05, 0.036, 0.007], [0, t, 0]);
      a.box(ochre, polar(t, 0.195, 0.18), [0.03, 0.01, 0.003], [0, t, 0]);
    });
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
  let stoves = 0;
  const stove = (z: number) => {
    a.drum(carbon, [-0.37, 0.1, z], 0.068, 0.04, 0.064, 24);
    a.drum(pearl, [-0.37, 0.3, z], 0.061, 0.4, 0.061, 28);
    a.ball(frost, [-0.37, 0.5, z], [0.061, 0.052, 0.061]);
    a.drum(carbon, [-0.37, 0.558, z], 0.02, 0.014);
    for (const y of [0.2, 0.485]) a.drum(brass, [-0.37, y, z], 0.065, 0.014, 0.065, 28);
    a.beam(steel, [-0.37, 0.3, z], [-0.285, 0.3, z], 0.014);
    a.beam(steel, [-0.285, 0.3, z], [-0.285, 0.323, z], 0.006);
    // The stoves blow in turn. The lever of the working one lies across the main.
    const turn = stoves++;
    line.turn('valve-' + turn, [-0.285, 0.327, z], up, 0, PI / 2,
      (q) => (PI / 2) * hold((q.time + 16 - (16 * turn) / level) % 16, 0, 0.8, 16 / level - 1, 16 / level), () => {
        a.box(ochre, [-0.285, 0.327, z], [0.012, 0.008, 0.044]);
        a.box(red, [-0.285, 0.332, z + 0.018], [0.012, 0.002, 0.008]);
      });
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
  channel('main', false, -0.1, 0.14625, 0.2325, 0.15, 0, 0.044);
  channel('mould', true, 0.056, 0.29, 0.3875, 0.125, 0.8);
  a.box(slate, [0.165, 0.0925, 0.388], [0.24, 0.025, 0.1]);
  a.box(carbon, [0.25, 0.108, 0.333], [0.05, 0.03, 0.014]);
  a.box(carbon, [0.17, 0.09, 0.115], [0.2, 0.02, 0.2]);
  each(11, (i) => a.box(steel, [0.09 + i * 0.016, 0.1145, 0.115], [0.007, 0.018, 0.18]));
  // The bed under the ladle glows where the metal has just run out.
  grow(line, 'bed', [0.2, 0.105, 0.13], (q) => q.engaged * hold(beat(q), 9.4, 11.4, 12.2, 15.6), () =>
    a.lamp(ochre, [0.2, 0.1025, 0.13], [0.1, 0.004, 0.13]));
  // Moulds walk under the lip. A light grade fills five slim bars, a heavy one three deep slabs.
  for (const z of [0.344, 0.433]) a.box(brass, [0.165, 0.111, z], [0.24, 0.016, 0.008]);
  const bars = heavy ? 3 : 5, pitch = 0.19 / bars, wide = heavy ? 0.046 : 0.024, tall = heavy ? 0.026 : 0.014;
  each(bars, (i) => {
    const place = (q: { time: number }) => (i + bars * wound(q, (t) => passage(t, 3.4, 15.4))) % bars;
    const x = 0.258, at: V = [x, 0.106, 0.3885];
    const walk = { low: [-0.19, 0, 0] as V, high: [0, 0, 0] as V, at: (q: { time: number }): V => [-pitch * place(q), 0, 0] };
    const shown = (q: { time: number }) => hold(place(q), 0.05, 0.35, bars - 0.35, bars - 0.05);
    grow(line, 'ingot-' + i, at, shown, () => a.as('detail', () => a.box(heavy ? 0x59646e : 0x9aa6af, [x, 0.106 + tall / 2, 0.3885], [wide, tall, 0.078])), walk);
    // Its glow goes with its heat before the far end of the pit.
    const top: V = [x, 0.107 + tall, 0.3885];
    grow(line, 'heat-' + i, top, (q) => q.engaged * hold(place(q), 0.05, 0.35, bars * 0.45, bars * 0.8), () =>
      a.lamp(heavy ? amber : ochre, [x, 0.1075 + tall, 0.3885], [wide * 0.8, 0.0015, 0.07]), walk);
  });
  // Ladle gantry
  for (const x of [0.045, 0.405]) {
    for (const z of [0.03, 0.23]) a.box(slate, [x, 0.24, z], [0.024, 0.32, 0.024]);
    a.box(brass, [x, 0.41, 0.13], [0.02, 0.02, 0.2]);
  }
  for (const z of [0.03, 0.23]) a.box(pearl, [0.225, 0.41, z], [0.4, 0.028, 0.028]);
  // A short launder from the slag notch fills the ladle. The ladle empties over the bed.
  const lx = 0.106, ly = -0.036, shift = 0.094;
  a.beam(carbon, polar(0.686, 0.14, 0.263), polar(0.686, 0.268, 0.254), 0.013);
  const carry = (q: { time: number }): V => [shift * (passage(beat(q), 7, 9) - passage(beat(q), 12.6, 15)), 0, 0];
  slide(line, 'ladle', [0, 0, 0], [shift, 0, 0], carry, () => {
    for (const z of [0.075, 0.185]) a.beam(frost, [lx, 0.428, z], [lx, 0.262 + ly, z], 0.004);
    a.box(carbon, [lx, 0.4425, 0.13], [0.075, 0.035, 0.23]);
    a.drum(black, [lx, 0.235 + ly, 0.13], 0.038, 0.08, 0.05, 24);
    a.drum(brass, [lx, 0.262 + ly, 0.13], 0.056, 0.012, 0.056, 24);
  });
  grow(line, 'melt', [lx, 0.2405, 0.13], (q) => q.engaged * (passage(beat(q), 2.4, 6.4) - passage(beat(q), 9.4, 12.2)), () =>
    a.drum(amber, [lx, 0.2405, 0.13], 0.046, 0.003, 0.046, 16, undefined, true), { low: [0, 0, 0], high: [shift, 0, 0], at: carry });
  const lip = polar(0.686, 0.275, 0.254);
  grow(line, 'stream', lip, (q) => q.engaged * hold(beat(q), 2, 2.5, 6, 6.5), () =>
    a.beam(amber, lip, [lip[0], 0.243, lip[2]], 0.005, 0.004, true));
  grow(line, 'outlet', [lx + shift, 0.158, 0.13], (q) => q.engaged * hold(beat(q), 9.2, 9.7, 11.8, 12.3), () =>
    a.beam(amber, [lx + shift, 0.158, 0.13], [lx + shift, 0.1245, 0.13], 0.006, 0.006, true));
  // Inclined skip hoist to the furnace top
  const skip = (t: number, o: number): V => [0.42 - 0.46 * t, 0.12 + 0.65 * t, -0.25 + 0.11 * t + o];
  for (const o of [-0.022, 0.022]) {
    a.beam(slate, skip(0, o), skip(1, o), 0.007);
    a.beam(slate, skip(0.42, o), [0.227, 0.085, o > 0 ? -0.17 : -0.3], 0.008);
  }
  each(8, (i) => a.beam(brass, skip(0.1 + i * 0.11, -0.022), skip(0.1 + i * 0.11, 0.022), 0.004));
  // The car climbs on the furnace side of the rails, tips at the throat and comes back empty.
  const reach = 0.76, incline: V = [0, 0, 2.187];
  const run = (t: number): V => [-0.46 * reach * t, 0.65 * reach * t, 0.11 * reach * t];
  const top = run(1), foot = skip(0.09, 0);
  const lifted = (x: number): V => [foot[0] + 0.816 * x, foot[1] + 0.578 * x, foot[2]];
  slide(line, 'skip', [top[0], 0, 0], [0, top[1], top[2]], (q) => run(heat.skip(beat(q))), () => {
    a.box(pearl, lifted(0.027), [0.052, 0.034, 0.034], incline);
    a.box(ochre, lifted(0.027), [0.014, 0.036, 0.036], incline);
  });
  // Ore and the second input lie in the car, then in the throat, in the shares of the recipe.
  const heap = (at: V, r: number) => each(6, (i) =>
    a.drum(i % 3 ? 0x874732 : fuel, [at[0] + r * Math.cos(i * 1.05), at[1], at[2] + r * 0.7 * Math.sin(i * 1.05)], r * 0.34, r * 0.72, r * 0.52, 5, [i, 0.4 * i, 0.2]));
  const load = lifted(0.062);
  grow(line, 'load', load, (q) => heat.aboard(beat(q)) * (1 - heat.tip(beat(q))), () => a.as('detail', () => heap(load, 0.0125)),
    { low: [top[0], 0, 0], high: [0, top[1], top[2]], at: (q) => run(heat.skip(beat(q))) });
  grow(line, 'charge', [fx, 0.791, fz], (q) => passage(beat(q), 6.8, 7.8) - heat.fall(beat(q)), () => a.as('detail', () => heap([fx, 0.8035, fz], 0.021)));
  slide(line, 'bell', [0, 0, 0], [0, 0.008, 0], (q) => [0, 0.008 * heat.bell(beat(q)), 0], () => {
    a.drum(brass, [fx, 0.8215, fz], 0.026, 0.009, 0.011, 16);
  });
  // Blast fan. Its air follows the floor to the stoves.
  a.drum(slate, [-0.02, 0.142, 0.372], 0.05, 0.036, 0.05, 20, [PI / 2, 0, 0]);
  a.box(carbon, [-0.02, 0.095, 0.364], [0.09, 0.03, 0.044]);
  a.beam(steel, [-0.065, 0.1, 0.38], [-0.215, 0.1, 0.38], 0.012);
  a.beam(steel, [-0.215, 0.1, 0.38], [-0.215, 0.1, 0.215], 0.012);
  a.beam(steel, [-0.215, 0.1, 0.215], [-0.285, 0.3, frontZ], 0.012);
  const hub: V = [-0.02, 0.142, 0.398];
  line.turn('fan', hub, face, -PI, PI, (q) => (-TAU * q.time) / 1.25, () => {
    a.drum(brass, hub, 0.012, 0.012, 0.01, 10, [PI / 2, 0, 0]);
    each(6, (i) => a.box(i ? frost : ochre, [hub[0] + 0.026 * Math.cos((i * PI) / 3), hub[1] + 0.026 * Math.sin((i * PI) / 3), hub[2]],
      [0.03, 0.013, 0.004], [0.4, 0, (i * PI) / 3]));
  });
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
  if (level >= 2) {
    // second casting line, stack, stove, dust catcher with downcomer
    taphole(PI / 2);
    channel('second', true, 0.17375, -0.12, 0.2675, 0.15, 0, 0.064);
    channel('side', false, 0.335, 0.0665, 0.4475, 0.125, 0.9);
    channel('cross', true, 0.27375, 0.29, 0.0475, 0.125, 1.4, 0, true);
    stack(0.12, 0.82);
    stove(0.12);
    a.drum(carbon, [-0.205, 0.195, 0.13], 0.02, 0.07, 0.05, 24);
    a.drum(pearl, [-0.205, 0.29, 0.13], 0.05, 0.12, 0.05, 24);
    a.drum(slate, [-0.205, 0.38, 0.13], 0.05, 0.06, 0.02, 24);
    a.drum(brass, [-0.205, 0.3, 0.13], 0.053, 0.014, 0.053, 24);
    a.beam(frost, polar((7 * PI) / 4, 0.092, 0.8), [-0.205, 0.4, 0.13], 0.018);
    a.beam(slate, [-0.205, 0.25, 0.175], [-0.205, 0.08, 0.175], 0.007);
    for (const x of [-0.244, -0.166]) a.beam(slate, [x, 0.25, 0.1075], [x, 0.08, 0.1075], 0.007);
  }
  if (level >= 3) {
    // tallest stack, third stove, glazed gallery, mast
    stack(-0.02, 0.9);
    stove(-0.2);
    a.beam(brass, [fx, 0.875, fz], [fx, 0.893, fz], 0.008);
    // The relief cap lifts while the throat is open.
    slide(line, 'relief', [0, 0, 0], [0, 0.012, 0], (q) => [0, 0.012 * heat.bell(beat(q)), 0], () =>
      a.drum(red, [fx, 0.899, fz], 0.016, 0.01, 0.007, 12));
    for (const t of [-0.115, 0.335, 0.785, 1.235, 1.685])
      a.box(glass, polar(t, 0.15, 0.497), [0.064, 0.045, 0.006], [0, t, 0]);
  }
  return line;
}
