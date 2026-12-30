/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { paint, type Atelier as Kit } from '../atelier';

import { FlagLine, cycle } from './civicMotion';
import { up } from './motionPlan';

export function build(level: number, a: Kit) {
  const line = new FlagLine(a, level);
  const { pearl, frost, steel, slate, carbon, black } = paint;
  const { glass, cobalt, mint, amber, blue, brass } = paint;
  const Q = Math.PI / 4,
    R2 = Math.SQRT2,
    TZ = -0.17,
    Y0 = 0.334,
    W0 = 0.085,
    W1 = 0.052;
  const top = level >= 3 ? 0.815 : level >= 2 ? 0.73 : 0.64;
  const tilt = Math.atan((W0 - W1) / (top - Y0)),
    mid = (Y0 + top) / 2;
  const hw = (y: number): number => W0 + ((W1 - W0) * (y - Y0)) / (top - Y0); // obelisk half-width at height y

  // Stepped megastructure: three terraces with bronze reveals
  a.box(slate, [0, 0.127, -0.175], [0.84, 0.094, 0.5]);
  a.box(frost, [0, 0.127, 0.1255], [0.34, 0.094, 0.101]);
  a.box(brass, [0, 0.167, -0.1755], [0.846, 0.006, 0.505]);
  a.box(pearl, [0, 0.182, -0.125], [0.86, 0.016, 0.61]);
  a.box(carbon, [0, 0.23, -0.155], [0.66, 0.08, 0.46]);
  a.box(brass, [0, 0.262, -0.155], [0.668, 0.005, 0.468]);
  a.box(pearl, [0, 0.277, -0.15], [0.7, 0.014, 0.49]);
  a.box(pearl, [0, 0.309, TZ], [0.56, 0.05, 0.32]);
  a.box(carbon, [0, 0.305, TZ], [0.566, 0.01, 0.326]);

  // Ceremonial stairway with lit nosings, and the state portal above it
  for (let i = 0; i < 10; i++) {
    const h = 0.011 * (i + 1),
      z = 0.43 - 0.025 * i;
    a.box(i % 2 ? frost : pearl, [0, 0.08 + h / 2, z - 0.0125], [0.2, h, 0.025]);
    if (i % 2) a.lamp(amber, [0, 0.075 + h, z + 0.0005], [0.15, 0.004, 0.003]);
  }
  a.box(black, [0, 0.225, 0.077], [0.12, 0.07, 0.008]);
  a.box(glass, [0, 0.218, 0.082], [0.07, 0.055, 0.005]);
  a.lamp(amber, [0, 0.255, 0.086], [0.07, 0.005, 0.005]);

  // Glazed skybridge
  a.box(slate, [0, 0.525, TZ], [0.28, 0.02, 0.07]);
  a.box(glass, [0, 0.551, TZ], [0.28, 0.032, 0.05]);
  a.box(pearl, [0, 0.573, TZ], [0.28, 0.012, 0.066]);
  a.lamp(amber, [0, 0.564, -0.1435], [0.25, 0.004, 0.004]);

  // Golden diamond sigil: faceted jewel in a bronze frame
  a.box(carbon, [0, 0.55, -0.128], [0.095, 0.095, 0.014], [0, 0, Q]);
  a.drum(brass, [0, 0.575, -0.115], 0.032, 0.05, 0.001, 4);
  a.drum(brass, [0, 0.525, -0.115], 0.001, 0.05, 0.032, 4);

  for (const m of [-1, 1]) {
    const tx = m * 0.19,
      hx = m * 0.26;
    for (const v of [-1, 1])
      a.beam(brass, [m * 0.075, 0.55, -0.118], [0, 0.55 + v * 0.075, -0.118], 0.005);
    a.beam(brass, [m * 0.135, 0.44, TZ], [m * 0.06, 0.513, TZ], 0.006);
    for (const x of [0.055, 0.1]) a.box(carbon, [m * x, 0.551, TZ], [0.005, 0.034, 0.056]);

    // Recessed front hangar: raised shutter, guide lights, docked shuttle
    a.box(pearl, [m * 0.385, 0.127, 0.126], [0.07, 0.094, 0.1]);
    a.box(frost, [hx, 0.163, 0.126], [0.18, 0.022, 0.096]);
    a.box(black, [hx, 0.116, 0.077], [0.176, 0.072, 0.006]);
    for (let i = 0; i < 3; i++) a.box(steel, [hx, 0.148 - i * 0.01, 0.15], [0.17, 0.007, 0.01]);
    for (const u of [-0.06, 0.06]) a.lamp(amber, [hx + u, 0.083, 0.17], [0.006, 0.004, 0.12]);
    a.ball(frost, [hx, 0.105, 0.135], [0.024, 0.014, 0.045]);
    a.box(cobalt, [hx, 0.101, 0.122], [0.09, 0.005, 0.03]);
    a.ball(glass, [hx, 0.113, 0.153], [0.011, 0.009, 0.018]);

    // Stair cheeks, ground lights, reflecting pool
    a.box(pearl, [m * 0.109, 0.155, 0.305], [0.022, 0.04, 0.27], [Math.atan(0.44), 0, 0]);
    for (let i = 0; i < 4; i++) a.lamp(amber, [m * 0.142, 0.087, 0.41 - i * 0.055], [0.012, 0.014, 0.012]);
    a.box(pearl, [m * 0.3, 0.089, 0.355], [0.25, 0.018, 0.13]);
    a.box(glass, [m * 0.3, 0.0975, 0.355], [0.22, 0.004, 0.1]);

    // Second terrace: armor buttresses and amber windows
    for (const x of [0.09, 0.16, 0.23, 0.3]) a.box(pearl, [m * x, 0.23, 0.08], [0.022, 0.08, 0.022]);
    for (const x of [0.125, 0.195, 0.265]) a.lamp(amber, [m * x, 0.235, 0.076], [0.03, 0.014, 0.005]);
    for (const z of [-0.33, -0.22, -0.11, 0]) a.box(pearl, [m * 0.335, 0.23, z], [0.022, 0.08, 0.022]);
    for (const z of [-0.275, -0.165, -0.055]) a.lamp(amber, [m * 0.331, 0.235, z], [0.005, 0.014, 0.06]);
    a.beam(brass, [m * 0.04, 0.19, 0.085], [m * 0.03, 0.255, 0.085], 0.004);
    a.lamp(amber, [m * 0.11, 0.305, -0.005], [0.1, 0.004, 0.006]);

    // Obelisk: indigo core recessed between four leaning ivory corner blades
    a.box(carbon, [tx, 0.346, TZ], [0.176, 0.024, 0.176]);
    a.drum(cobalt, [tx, mid, TZ], (W0 - 0.012) * R2, top - Y0, (W1 - 0.012) * R2, 4, [0, Q, 0]);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const r = hw(mid) - 0.018;
        a.box(
          pearl,
          [tx + sx * r, mid, TZ + sz * r],
          [0.036, top - Y0, 0.036],
          [-sz * tilt, 0, sx * tilt],
        );
      }
      a.beam(
        brass,
        [tx + sx * 0.012, 0.36, TZ - hw(0.36) + 0.01],
        [tx + sx * 0.009, top, TZ - W1 + 0.01],
        0.003,
      );
    }
    [0.505, 0.595, 0.692, 0.738].forEach((y, i) => {
      const w = 2 * hw(y) + 0.006;
      if (i <= level) a.box(i % 2 ? brass : carbon, [tx, y, TZ], [w, 0.008, w]);
    });
    for (let i = 0, y = 0.4; y < top - 0.035; i++, y += 0.045) {
      const r = hw(y) - 0.011,
        w = (hw(y) - 0.036) * 1.4;
      if (i % 3 === 1) a.box(glass, [tx + r, y, TZ], [0.006, 0.014, w], [0, 0, tilt]);
      else a.lamp(amber, [tx + r, y, TZ], [0.006, 0.009, w], [0, 0, tilt]);
      if (y > 0.52) a.lamp(amber, [tx, y, TZ + r], [w, 0.009, 0.006], [-tilt, 0, 0]);
    }
    a.box(brass, [tx, top + 0.002, TZ], [0.112, 0.012, 0.112]);
    a.drum(pearl, [tx, top + 0.0355, TZ], 0.074, 0.055, 0.008, 4, [0, Q, 0]);

    // Ceremonial pennon on a bronze boom
    a.beam(brass, [tx - 0.042, 0.505, -0.06], [tx + 0.042, 0.505, -0.06], 0.0035);
    line.turn('standard/' + m, [tx,.505,-.06], [1,0,0], -.07, .07,
      q => .07 * line.breeze * Math.sin(cycle(q.time, 5, m * .1)), () => {
        a.box(cobalt, [tx, .445, -.06], [.064, .112, .005]);
        a.box(cobalt, [tx, .39, -.06], [.045, .045, .0045], [0, 0, Q]);
        a.box(brass, [tx, .455, -.06], [.021, .021, .009], [0, 0, Q]);
        for (const u of [-1, 1]) a.box(brass, [tx + u * .029, .445, -.06], [.003, .11, .0065]);
      });
    for (const u of [-1, 1]) {
      a.beam(
        brass,
        [tx + u * 0.036, 0.503, TZ + hw(0.503) - 0.005],
        [tx + u * 0.036, 0.505, -0.06],
        0.003,
      );
    }

    if (level >= 2) {
      // Gardens, flank hangars, heat exchangers
      a.box(carbon, [m * 0.395, 0.087, 0.232], [0.04, 0.014, 0.085]);
      for (const i of [0, 1]) {
        a.ball(mint, [m * 0.395, 0.109, 0.21 + i * 0.045], [0.016, 0.022, 0.016]);
        a.ball(mint, [m * (0.21 + i * 0.18), 0.106, 0.395], [0.018, 0.012, 0.012]);
        a.box(pearl, [m * 0.435, 0.124, TZ + (i * 2 - 1) * 0.098], [0.03, 0.088, 0.024]);
        const x = m * .385, z = -.323 + i * .073;
        a.drum(steel, [x, .203, z], .026, .026, .02, 16);
        line.turn('exchanger/' + m + '/' + i, [x,.22,z], up, -Math.PI, Math.PI,
          q => m * cycle(q.time, 1), () => {
            a.drum(brass, [x,.22,z], .006,.008,.006,8);
            for (const t of [0,Q * 2]) a.box(frost, [x,.22,z], [.042,.004,.006], [0,t,0]);
          });
      }
      a.box(black, [m * 0.421, 0.12, TZ], [0.006, 0.07, 0.17]);
      a.box(frost, [m * 0.435, 0.16, TZ], [0.036, 0.018, 0.22]);
      a.lamp(amber, [m * 0.435, 0.0835, TZ], [0.012, 0.005, 0.15]);
    }
    if (level >= 3) {
      // Point defence, honor pylons, tower finials
      const gx = m * 0.385;
      a.drum(slate, [gx, 0.2, 0.12], 0.026, 0.02, 0.022, 12);
      line.turn('watch/' + m, [gx,.226,.12], up, -.44, .44,
        q => .44 * Math.sin(cycle(q.time, 10, m * .12)), () => {
          a.ball(frost, [gx,.226,.12], [.02,.016,.02]);
          for (const u of [-.007, .007])
            a.beam(steel, [gx + u,.229,.13], [gx + u,.236,.172], .004, .003);
        });
      a.drum(pearl, [m * 0.155, 0.2275, 0.145], 0.022, 0.075, 0.012, 4, [0, Q, 0]);
      a.lamp(blue, [m * 0.155, 0.27, 0.145], [0.01, 0.01, 0.01]);
      a.beam(brass, [tx, top + 0.055, TZ], [tx, 0.9, TZ], 0.005, 0.002);
      a.lamp(blue, [tx, 0.9, TZ], [0.008, 0.012, 0.008]);
    }
  }
  if (level >= 3) {
    // Upper command bridge
    a.box(frost, [0, 0.68, TZ], [0.27, 0.014, 0.036]);
    a.lamp(amber, [0, 0.68, TZ + 0.0185], [0.22, 0.004, 0.003]);
  }
  return line;
}
