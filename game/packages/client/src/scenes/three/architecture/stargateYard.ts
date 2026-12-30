/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §18 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { paint, type Atelier as Kit, type XYZ as V } from '../atelier';

import { bench } from './yardBench';
import { YardLine } from './yardLine';
import { sector } from './yardStock';
import type { YardFit } from './yardOrders';

const portalMat = paint;
const portalDeg = Math.PI / 180;
/** Polar point on the ring: radius, angle (radians), z. */
const portalAt = (r: number, t: number, z: number): V => [r * Math.cos(t), 0.5 + r * Math.sin(t), z];

/** Fixed yard: cradle, stator shoes, ramp, gantry, power plant. */
export function build(level: number, a: Kit, _recipe?: string | null, fit: YardFit = {}) {
  const line = new YardLine(a, level);
  const m = portalMat,
    sides = [-1, 1],
    axial: V = [Math.PI / 2, 0, 0];
  const cable = (p: V, c: V, q: V, r: number, n: number) => {
    const at = (u: number): V => {
      const i = (1 - u) * (1 - u),
        j = 2 * u * (1 - u),
        k = u * u;
      return [
        i * p[0] + j * c[0] + k * q[0],
        i * p[1] + j * c[1] + k * q[1],
        i * p[2] + j * c[2] + k * q[2],
      ];
    };
    for (let i = 0; i < n; i++) a.beam(m.black, at(i / n), at((i + 1) / n), r);
  };

  // The working segment stays in the forward saddle. The dry round
  // former behind it is part of the building, even without an order.
  // The foot of the cradle reaches back onto the raised centre of
  // the slab before the outer deck and its permanent finish arrive.
  a.as('footing', () => a.box(m.steel,[0,.092,.36],[.64,.016,.08]));
  for (let i = -5; i <= 5; i++) {
    const t = i*.152, x = .439*Math.sin(t), y = .603-.439*Math.cos(t);
    a.box(m.slate,[x,y,.378],[.063,.03,.127],[0,0,t]);
    a.beam(m.steel,[x,.1,.378],[x,y-.009,.378],.016);
    a.box(m.ochre,[x,y,.445],[.029,.017,.007],[0,0,t]);
  }
  const piece = fit.part;
  if (piece?.kind === 'sector') line.seat('saddle/part', () => sector(a,[0,.179,.378],piece,false));
  bench(line,'callerBench',[0,.084,.208],fit.article,1,false);
  line.spin('former',[0,.5,0],[0,0,1],12,() => buildRotor(level,a));

  // Cradle: cheek plates clasp the rotor, which turns on four bearing rollers
  a.box(m.carbon, [0, 0.105, 0], [0.66, 0.05, 0.24]);
  for (const s of sides) {
    for (const f of sides) {
      a.box(m.carbon, [s * 0.35, 0.235, f * 0.095], [0.14, 0.31, 0.05]);
      a.box(m.slate, [s * 0.35, 0.207, f * 0.18], [0.05, 0.04, 0.264], [f * 1.056, 0, 0]);
    }
    a.box(m.pearl, [s * 0.35, 0.25, 0.126], [0.1, 0.2, 0.014]);
    a.box(m.pearl, [s * 0.427, 0.25, 0], [0.014, 0.18, 0.2]);
    a.lamp(m.amber, [s * 0.35, 0.338, 0.134], [0.07, 0.012, 0.006]);
    a.lamp(m.amber, [s * 0.4345, 0.3, 0], [0.006, 0.022, 0.12]);
    a.box(m.slate, [s * 0.158, 0.15, 0.095], [0.05, 0.07, 0.04]);
    for (const d of [25, 50]) {
      const centre = portalAt(.371,(-90+s*d)*portalDeg,0);
      line.spin('bearing-'+s+'-'+d,centre,[0,0,1],-12*.02/.348,() => {
        a.as('member', () => a.drum(m.frost,centre,.02,.129,.02,12,axial));
        a.box(m.brass,[centre[0],centre[1],.0665],[.033,.009,.004]);
      });
    }
  }

  // Fixed stator shoes: linear-motor blocks hugging the rim
  for (const s of sides)
    for (const d of level >= 2 ? [-8, 14, 36, 58] : [-8, 14, 36]) {
      const t = (s > 0 ? d : 180 - d) * portalDeg,
        r: V = [0, 0, t];
      a.box(m.carbon, portalAt(0.3825, t, 0), [0.045, 0.125, 0.17], r);
      a.box(m.pearl, portalAt(0.412, t, 0), [0.014, 0.09, 0.13], r);
      a.box(m.brass, portalAt(0.382, t, 0.09), [0.05, 0.03, 0.012], r);
      if (level >= 3) a.lamp(m.plasma, portalAt(0.37, t, 0.087), [0.008, 0.1, 0.006], r);
    }

  // Service gantry
  a.box(m.slate, [0, 0.875, -0.2], [0.9, 0.03, 0.05]);
  a.beam(m.steel, [-0.42, 0.8, -0.2], [0.42, 0.8, -0.2], 0.01);
  for (let i = 0; i < 4; i++) {
    const x = -0.4 + i * 0.2,
      up = i % 2 === 0;
    a.beam(m.steel, [x, up ? 0.8 : 0.86, -0.2], [x + 0.2, up ? 0.86 : 0.8, -0.2], 0.007);
  }
  for (const s of sides) {
    a.box(m.carbon, [s * 0.43, 0.47, -0.2], [0.04, 0.78, 0.05]);
    a.box(m.slate, [s * 0.43, 0.12, -0.2], [0.055, 0.08, 0.09]);
    a.box(m.pearl, [s * 0.43, 0.62, -0.2], [0.046, 0.16, 0.056]);
    a.lamp(m.red, [s * 0.43, 0.896, -0.2], [0.015, 0.012, 0.015]);
  }

  // Capacitor bank and main bore cables
  a.box(m.slate, [0.32, 0.1, -0.345], [0.24, 0.04, 0.2]);
  for (const x of [0.25, 0.325, 0.4]) {
    a.drum(m.cobalt, [x, 0.2, -0.345], 0.034, 0.16, 0.034, 18);
    a.ball(m.brass, [x, 0.28, -0.345], [0.03, 0.018, 0.03]);
  }
  cable([0.25, 0.285, -0.345], [0.34, 0.68, -0.3], portalAt(0.385, 14 * portalDeg, -0.085), 0.016, 4);
  cable([0.325, 0.285, -0.345], [0.36, 0.52, -0.3], portalAt(0.385, -8 * portalDeg, -0.085), 0.016, 4);

  // Local control room, away from the arc and the independent radio tester.
  a.box(m.slate,[-.213,.148,-.347],[.221,.128,.145]);
  a.box(m.pearl,[-.213,.22,-.347],[.233,.016,.159]);
  a.box(m.glass,[-.213,.18,-.272],[.19,.043,.005]);
  a.lamp(m.amber,[-.213,.18,-.267],[.135,.011,.005]);
  if (level >= 2) {
    // Guide rail at the crown. The head stops between the uprights.
    for (const s of sides) {
      a.box(m.steel,[s*.25,.882,-.073],[.022,.013,.253]);
      a.drum(m.brass,[s*.25,.878,.051],.017,.053,.017,12,axial);
    }
    a.box(m.slate,[0,.866,-.011],[.494,.012,.087]);
    line.slide('crownFeed', () => {
      a.box(m.pearl,[-.068,.887,-.011],[.131,.03,.106]);
      a.box(m.cobalt,[-.068,.909,-.014],[.086,.014,.078]);
      a.box(m.brass,[-.068,.886,.046],[.088,.015,.008]);
    });
    a.drum(m.brass,[-.21,.245,-.346],.079,.034,.069,16);
    a.drum(m.glass,[-.21,.382,-.346],.063,.24,.063,16);
    for (const y of [.29,.43,.492])
      a.drum(m.pearl,[-.21,y,-.346],.071,.024,.071,16);
    cable([-.21,.49,-.346],[-.348,.665,-.32],portalAt(.385,166*portalDeg,-.085),.012,5);
  }
  if (level === 3) {
    // A sight in the forward corner compares the arc to the former.
    a.box(m.slate,[.377,.119,.356],[.11,.07,.155]);
    a.drum(m.pearl,[.377,.359,.356],.041,.41,.035,12);
    for (let i = 0; i < 5; i++)
      a.drum(m.cobalt,[.377,.379+.04*i,.356],.047,.015,.047,12);
    a.drum(m.brass,[.377,.568,.356],.051,.008,.051,12);
    line.spin('rimTracker',[.377,.612,.356],[0,1,0],8,() => {
      a.drum(m.steel,[.377,.584,.356],.034,.024,.034,12);
      a.box(m.frost,[.377,.616,.356],[.11,.04,.063]);
      for (const s of sides) a.drum(m.cobalt,[.377+s*.033,.617,.395],.016,.015,.016,12,axial);
    });
  }
  return line;
}

/** Moving ring: spin about the Z axis through (0, .5, 0). Swept radius < .36, |z| < .066. */
function buildRotor(level: number, a: Kit): void {
  const m = portalMat,
    step = Math.PI / 10,
    axial: V = [Math.PI / 2, 0, 0];
  for (let i = 0; i < 20; i++) {
    const t = i * step,
      r: V = [0, 0, t];
    // @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 — the bare ring rises with the frame.
    // Straight-edged sectors span the chord of the centreline. The
    // outward seam separates the armour plates, the inner ends overlap.
    a.as('member', () => a.box(m.carbon, portalAt(.3,t,0), [.07,.6*Math.sin(step/2),.07],r));
    if (i % 2 === 0) {
      // armoured sector: ceramic face, drive lug, emitter liner, skewed vernier vane
      a.box(m.pearl, portalAt(0.305, t, 0.041), [0.05, 0.082, 0.014], r);
      a.as('member', () => a.box(m.steel, portalAt(0.341, t, 0), [0.014, 0.07, 0.05], r));
      a.lamp(level >= 2 ? m.blue : m.amber, portalAt(0.262, t, 0), [0.008, 0.07, 0.04], r);
      a.box(m.frost, portalAt(0.252, t + step / 2, 0), [0.03, 0.008, 0.05], [0, 0, t + step / 2 + 0.5]);
      continue;
    }
    a.box(m.brass, portalAt(0.3, t, 0), [0.078, 0.04, 0.09], r); // bronze induction collar
    if (i % 4 === 3) a.lamp(m.amber, portalAt(0.315, t, 0.047), [0.026, 0.012, 0.006], r);
    else if (level >= 2) {
      // five phase-locking dogs
      a.box(m.cobalt, portalAt(0.3, t, 0.048), [0.094, 0.052, 0.022], r);
      a.drum(m.brass, portalAt(0.285, t, 0.047), 0.013, 0.03, 0.013, 14, axial);
      a.lamp(m.ice, portalAt(0.33, t, 0.06), [0.016, 0.03, 0.006], r);
    }
  }
}
