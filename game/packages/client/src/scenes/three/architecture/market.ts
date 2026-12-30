/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { MARKET_SLOTS_BY_LEVEL } from '@atg/shared';
import { grow, slide } from './factoryCycles';
import { up } from './motionPlan';
import { priceMark } from './stationCycles';
import { ProductionLine } from './stroke';
import { paint, type Atelier as Kit, type XYZ as V } from '../atelier';

export function build(level: number, a: Kit) {
  const line = new ProductionLine(a, level);
  const P = paint;
  const H = Math.PI / 2,
    D = Math.SQRT1_2,
    T = -0.315,
    C = 0.08;
  // Wing space (along, y, depth): wing 1 runs along X, wing 0 along Z, mirrored about the camera diagonal.
  const q = (w: number, s: number, y: number, d: number): V => (w ? [s, y, d] : [d, y, s]);
  // Diagonal space (lateral, y, toward camera).
  const g = (s: number, y: number, d: number): V => [(d + s) * D, y, (d - s) * D];
  const arc = (c: number, o: V, u: V, v: V, r: number, n: number, t0 = 0, t1 = Math.PI): void => {
    const p = (i: number): V => {
      const t = t0 + ((t1 - t0) * i) / n,
        k = Math.cos(t),
        m = Math.sin(t);
      return [o[0] + u[0] * k + v[0] * m, o[1] + u[1] * k + v[1] * m, o[2] + u[2] * k + v[2] * m];
    };
    for (let i = 0; i < n; i++) a.beam(c, p(i), p(i + 1), r);
  };
  const stage = (y: number, h: number, w: number): void => {
    a.box(P.glass, [T, y + h / 2, T], [w, h, w]);
    a.box(P.pearl, [T, y + h, T], [w + 0.02, 0.016, w + 0.02]);
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        const x = T + (i * w) / 2,
          z = T + (j * w) / 2;
        a.beam(P.brass, [x, y, z], [x, y + h, z], 0.007);
      }
    for (const f of [0, 1]) {
      for (const k of [0.35, 0.72])
        a.lamp(P.amber, q(f, T, y + h * k, T + w / 2 + 0.002), q(f, w * 0.78, 0.014, 0.006));
      a.box(P.carbon, q(f, T, y + h / 2, T + w / 2 + 0.003), q(f, 0.01, h, 0.01));
    }
  };
  const canopy = (w: number, s: number, ware: number, glow: number): void => {
    for (let i = 0; i < 5; i++) {
      const t = ((i + 0.5) * Math.PI) / 5;
      a.box(
        i === 2 ? P.glass : P.frost,
        q(w, s + 0.055 * Math.cos(t), 0.195 + 0.055 * Math.sin(t), -0.142),
        q(w, 0.036, 0.006, 0.116),
        w ? [0, 0, t - H] : [H - t, 0, 0],
      );
    }
    for (const e of [-0.05, 0.05])
      a.beam(P.brass, q(w, s + e, 0.08, -0.09), q(w, s + e, 0.2, -0.09), 0.005);
    a.box(ware, q(w, s, 0.11, -0.14), q(w, 0.08, 0.05, 0.04));
    a.lamp(glow, q(w, s, 0.139, -0.14), q(w, 0.06, 0.008, 0.025));
  };

  // Tier 1: horseshoe arcades, low exchange hall, portal and globe lectern.
  for (const w of [0, 1]) {
    a.box(P.carbon, q(w, 0.12, 0.17, -0.38), q(w, 0.64, 0.18, 0.12));
    a.box(P.joint, q(w, 0.16, 0.088, -0.265), q(w, 0.56, 0.016, 0.11));
    a.box(P.brass, q(w, 0.16, 0.243, -0.235), q(w, 0.56, 0.02, 0.03));
    a.box(P.slate, q(w, 0.12, 0.262, -0.325), q(w, 0.64, 0.018, 0.22));
    a.box(P.pearl, q(w, 0.16, 0.262, -0.212), q(w, 0.56, 0.026, 0.014));
    for (let i = 0; i < 5; i++)
      a.drum(P.brass, q(w, -0.06 + i * 0.12, 0.165, -0.235), 0.012, 0.15, 0.008, 8);
    [P.terra, P.mint, P.ochre, P.steel].forEach((ware, i) => {
      const s = i * 0.12;
      arc(P.brass, q(w, s, 0.18, -0.235), q(w, 0.052, 0, 0), [0, 0.052, 0], 0.006, 3);
      a.lamp(P.amber, q(w, s, 0.198, -0.317), q(w, 0.075, 0.024, 0.008));
      a.box(ware, q(w, s, 0.115, -0.275), q(w, 0.082, 0.04, 0.035));
    });
    a.box(P.cobalt, q(w, 0.41, 0.12, -0.125), q(w, 0.088, 0.08, 0.17));
    a.box(P.pearl, q(w, 0.41, 0.166, -0.125), q(w, 0.096, 0.012, 0.18));
    a.lamp(P.amber, q(w, 0.41, 0.13, -0.038), q(w, 0.06, 0.018, 0.006));
    canopy(w, 0.3, w ? P.terra : P.mint, w ? P.ochre : P.ice);
  }
  a.box(P.carbon, [T, 0.2, T], [0.25, 0.24, 0.25]);
  a.box(P.pearl, [T, 0.321, T], [0.262, 0.022, 0.262]);
  stage(0.33, 0.11, 0.22);
  const yaw: V = [0, Math.PI / 4, 0];
  a.box(P.black, g(0, 0.205, -0.235), [0.15, 0.25, 0.05], yaw);
  a.box(P.glass, g(0, 0.16, -0.207), [0.09, 0.15, 0.012], yaw);
  a.lamp(P.ice, g(0, 0.307, -0.208), [0.075, 0.012, 0.008], yaw);
  for (const e of [-1, 1]) {
    a.lamp(P.amber, g(e * 0.052, 0.16, -0.206), [0.008, 0.15, 0.01], yaw);
    a.box(P.pearl, g(e * 0.067, 0.16, -0.205), [0.014, 0.16, 0.02], yaw);
  }
  arc(P.brass, g(0, 0.237, -0.203), [0.067 * D, 0, -0.067 * D], [0, 0.052, 0], 0.007, 4);
  a.drum(P.slate, [C, 0.086, C], 0.17, 0.012, 0.166, 32);
  a.drum(P.brass, [C, 0.089, C], 0.142, 0.018, 0.14, 32);
  a.drum(P.joint, [C, 0.091, C], 0.132, 0.022, 0.132, 32);
  a.drum(P.carbon, [C, 0.117, C], 0.045, 0.03, 0.033, 12);
  a.drum(P.brass, [C, 0.162, C], 0.016, 0.06, 0.028, 12);
  a.drum(P.pearl, [C, 0.198, C], 0.036, 0.012, 0.038, 16);
  a.box(P.pearl, [C + 0.043, 0.136, C + 0.043], [0.052, 0.07, 0.018], yaw);
  a.lamp(P.blue, [C, 0.206, C], [0.034, 0.005, 0.034]);
  line.turn('marketGlobe', [C, .265, C], up, 0, 2 * Math.PI, pose => pose.time * Math.PI / 8, () => {
    a.ball(P.mint, [C, .265, C], [.048, .048, .048]);
    a.ball(P.brass, [C + .029, .283, C + .027], [.016, .012, .016]);
    a.ball(P.brass, [C - .004, .25, C + .041], [.017, .011, .009]);
    a.ball(P.brass, [C + .041, .251, C + .003], [.009, .015, .014]);
  });
  arc(P.brass, [C, 0.265, C], [0.07, 0.022, 0], [0, -0.022, 0.07], 0.003, 8, 0, Math.PI * 2);
  // The trading desks face the square. A mode light reads only its
  // counter's local terms. It never signals a sale or a private bid.
  for (let i = 0; i < MARKET_SLOTS_BY_LEVEL[level as 1 | 2 | 3]; i++) {
    const x = -.051 + .143 * i;
    a.box(P.cobalt, [x, .113, .303], [.111, .058, .056]);
    a.box(P.pearl, [x, .147, .303], [.118, .01, .061]);
    slide(line, 'terms-' + i, [-.029, 0, 0], [.029, 0, 0], pose => [.029 * priceMark(pose.quotes, i), 0, 0],
      () => a.lamp(P.ice, [x, .118, .334], [.021, .014, .005]));
  }
  // One attendant for scale, clear of the counter at arms' length.
  const x = -.051, z = .233;
  grow(line, 'clerk', [x, .084, z], pose => Number(!!pose.engaged), () => a.as('detail', () => {
    for (const s of [-1, 1]) {
      a.box(P.slate, [x + s * .008, .112, z], [.012, .056, .016]);
      a.beam(P.ochre, [x + s * .012, .165, z], [x + s * .019, .145, z + .03], .006, .004);
    }
    a.drum(P.ochre, [x, .154, z], .014, .042, .016, 8);
    a.drum(P.brass, [x, .185, z], .01, .02, .011, 8);
    a.drum(P.carbon, [x, .1975, z], .012, .005, .01, 8);
  }));

  // Tier 2: upper arcades, second canopies, neon cornices, taller exchange.
  if (level >= 2) {
    stage(0.445, 0.145, 0.17);
    for (const w of [0, 1]) {
      canopy(w, 0.12, w ? P.cobalt : P.ochre, w ? P.lime : P.plasma);
      a.box(P.cobalt, q(w, 0.09, 0.33, -0.38), q(w, 0.54, 0.12, 0.11));
      a.box(P.pearl, q(w, 0.09, 0.396, -0.36), q(w, 0.55, 0.016, 0.15));
      a.lamp(P.amber, q(w, 0.09, 0.345, -0.323), q(w, 0.46, 0.022, 0.008));
      for (let i = 0; i < 4; i++)
        a.drum(P.brass, q(w, -0.12 + i * 0.14, 0.33, -0.3), 0.009, 0.118, 0.007, 8);
      for (const s of [-0.05, 0.09, 0.23])
        arc(P.brass, q(w, s, 0.34, -0.3), q(w, 0.063, 0, 0), [0, 0.046, 0], 0.006, 3);
      a.lamp(w ? P.blue : P.plasma, q(w, 0.16, 0.262, -0.203), q(w, 0.5, 0.007, 0.006));
    }
  }

  // Tier 3: glazed penthouses, swept horns, crescent crown and spire.
  if (level >= 3) {
    stage(0.595, 0.135, 0.12);
    a.drum(P.brass, [T, 0.746, T], 0.045, 0.022, 0.025, 16);
    a.beam(P.pearl, [T, 0.75, T], [T, 0.9, T], 0.009, 0.002);
    a.lamp(P.red, [T, 0.835, T], [0.018, 0.01, 0.018]);
    arc(
      P.brass,
      [T, 0.815, T],
      [0.085 * D, 0, -0.085 * D],
      [0, 0.08, 0],
      0.007,
      6,
      -1.2 * Math.PI,
      0.2 * Math.PI,
    );
    for (const w of [0, 1]) {
      a.box(P.glass, q(w, 0.02, 0.438, -0.38), q(w, 0.32, 0.072, 0.09));
      a.box(P.pearl, q(w, 0.02, 0.48, -0.375), q(w, 0.35, 0.014, 0.115));
      a.lamp(w ? P.plasma : P.blue, q(w, 0.02, 0.48, -0.316), q(w, 0.33, 0.008, 0.006));
      a.beam(P.pearl, q(w, 0.38, 0.265, -0.39), q(w, 0.44, 0.56, -0.43), 0.016, 0.003);
    }
    a.lamp(P.ice, [C + 0.06, 0.315, C - 0.05], [0.01, 0.01, 0.01]);
    a.lamp(P.ice, [C - 0.05, 0.315, C + 0.06], [0.01, 0.01, 0.01]);
  }
  return line;
}
