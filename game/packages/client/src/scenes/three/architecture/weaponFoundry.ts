/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §18 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { coat, paint, type Atelier as Kit, type XYZ as V } from '../atelier';

import { axial, YardLine } from './yardLine';
import { angleAt, cycleAt, travelAt } from './yardTravel';
import { weapon } from './yardStock';
import type { YardFit } from './yardOrders';

export function build(level: number, a: Kit, _recipe?: string | null, fit: YardFit = {}) {
  const line = new YardLine(a, level);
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
    ochre,
    terra,
    amber,
    red,
    brass,
  } = paint;
  const sides = [-1,1];
  // The travelling caliper faces the actual order on a single skid.
  a.box(slate,[0,.111,.241],[.692,.054,.31]);
  a.box(carbon,[0,.158,.24],[.655,.04,.281]);
  for (const s of sides) {
    a.box(steel,[.255*s,.223,.238],[.098,.09,.241]);
    a.box(ochre,[.255*s,.255,.241],[.117,.027,.257]);
    for (let j = -4; j <= 4; j++) a.box(joint,[j*.067,.14,.394],[.026,.028,.005],[0,0,.4*s]);
  }
  a.box(frost,[0,.277,.24],[.621,.018,.258]);
  a.box(joint,[0,.29,.24],[.511,.008,.201]);
  const piece = fit.part;
  if (piece?.kind === 'weapon') line.seat('rack/part', () => weapon(a,[0,.294,.24],piece.key,false));
  line.slide('caliper', () => {
    const x = -.255;
    a.box(ochre,[x,.535,.011],[.099,.074,.055]);
    a.box(steel,[x,.535,.153],[.055,.046,.242]);
    a.box(frost,[x,.498,.24],[.091,.028,.1]);
    a.drum(brass,[x,.474,.24],.027,.02,.032,12);
    for (const s of sides) {
      a.box(ochre,[x,.457,.24+s*.131],[.035,.13,.021]);
      a.beam(steel,[x,.533,.24],[x,.522,.24+s*.131],.012);
      a.box(glass,[x,.399,.24+s*.114],[.032,.014,.013]);
    }
  });
  line.indicator('bay',[0,.171,.383],[.181,.011,.005],'main',paint.amber);

  // Casting hall: plinth, shell, parapets, side glazing
  a.box(slate, [-0.17, 0.1, -0.29], [0.56, 0.04, 0.32]);
  a.box(carbon, [-0.17, 0.25, -0.29], [0.54, 0.34, 0.3]);
  a.box(frost, [-0.17, 0.395, -0.135], [0.55, 0.035, 0.02]);
  a.box(frost, [0.105, 0.395, -0.29], [0.02, 0.035, 0.3]);
  a.box(glass, [0.103, 0.27, -0.25], [0.01, 0.12, 0.12]);
  // Sawtooth roof lights above louvred forge bays
  const slope = 0.42,
    cs = Math.cos(slope),
    sn = Math.sin(slope),
    pitch: V = [0, 0, slope];
  for (const x of [-0.35, -0.17, 0.01]) {
    a.box(coat.armour(slate), [x, 0.42, -0.29], [0.17, 0.11, 0.29], pitch);
    a.box(coat.armour(pearl), [x - 0.058 * sn, 0.42 + 0.058 * cs, -0.29], [0.15, 0.01, 0.27], pitch);
    a.lamp(amber, [x + 0.086 * cs, 0.42 + 0.086 * sn, -0.29], [0.008, 0.075, 0.26], pitch);
    for (const k of [-0.045, 0.045])
      a.box(joint, [x + 0.089 * cs, 0.42 + 0.089 * sn, -0.29 + k], [0.01, 0.1, 0.01], pitch);
    a.box(black, [x, 0.225, -0.142], [0.135, 0.25, 0.02]);
    a.lamp(amber, [x, 0.335, -0.131], [0.11, 0.022, 0.008]);
    for (const y of [.2,.265]) {
      const pin: V = [x, y, -.109];
      line.turn('vent/'+x+'/'+y,pin,[1,0,0],-.9,0,q =>
        -.9*travelAt(angleAt(cycleAt(q.yard?.main ?? 0,q.phase),4)), () =>
        a.box(steel,pin,[.12,.045,.009]));
    }
  }
  for (let i = 0; i < 4; i++) {
    const x = -0.44 + i * 0.18;
    a.box(coat.armour(pearl), [x, 0.265, -0.13], [0.035, 0.23, 0.04]);
    a.box(brass, [x < -0.4 ? -0.438 : x, 0.125, -0.13], [0.042, 0.05, 0.048]);
  }

  // Amber casting furnace, stack, and pour channel to the assembly line
  const fx = 0.29,
    fz = -0.28;
  const radial = (r: number, y: number, th: number): V => [
    fx + r * Math.sin(th),
    y,
    fz + r * Math.cos(th),
  ];
  a.drum(slate, [fx, 0.1, fz], 0.15, 0.04, 0.15, 28);
  a.drum(joint, [fx, 0.235, fz], 0.125, 0.23, 0.11, 28);
  for (const y of [0.15, 0.325]) a.drum(brass, [fx, y, fz], 0.127, 0.016, 0.127, 28);
  for (let i = 0; i < 5; i++) {
    const th = Math.PI / 4 + (i - 2) * 0.5;
    a.lamp(amber, radial(0.119, 0.235, th), [0.034, 0.1, 0.012], [0, th, 0]);
    if (i < 4) a.box(steel, radial(0.122, 0.235, th + 0.25), [0.014, 0.17, 0.018], [0, th + 0.25, 0]);
  }
  a.drum(slate, [fx, 0.39, fz], 0.115, 0.08, 0.055, 28);
  a.drum(pearl, [fx, 0.435, fz], 0.06, 0.02, 0.06, 24);
  a.drum(carbon, [fx, 0.6, fz], 0.04, 0.33, 0.034, 20);
  for (const y of [0.52, 0.66]) a.drum(brass, [fx, y, fz], 0.043, 0.012, 0.043, 20);
  a.drum(steel, [fx, 0.775, fz], 0.038, 0.025, 0.044, 20);
  a.lamp(amber, [fx, 0.79, fz], [0.04, 0.004, 0.04]);
  a.box(brass, [fx, 0.155, -0.145], [0.05, 0.03, 0.06]);
  a.box(black, [fx, 0.1, -0.085], [0.05, 0.04, 0.11]);
  a.lamp(amber, [fx, 0.122, -0.09], [0.026, 0.006, 0.12]);
  a.beam(steel, [0.2, 0.36, -0.33], [0.1, 0.36, -0.33], 0.02);

  // Portal gantry with caution sleeves and trussed girder
  for (const s of sides) {
    const x = s * 0.432;
    a.box(carbon, [x, 0.3, -0.03], [0.03, 0.44, 0.044]);
    a.box(steel, [s * 0.43, 0.095, -0.03], [0.05, 0.03, 0.07]);
    a.box(ochre, [x, 0.2, -0.03], [0.034, 0.08, 0.048]);
    for (const y of [0.183, 0.217]) a.box(black, [x, y, -0.03], [0.036, 0.014, 0.05]);
  }
  for (const y of [0.51, 0.565]) a.beam(steel, [-0.43, y, -0.03], [0.43, y, -0.03], 0.009);
  for (let i = 0; i < 8; i++) {
    const x = -0.43 + i * 0.1075,
      rise = i % 2 === 0;
    a.beam(slate, [x, rise ? 0.51 : 0.565, -0.03], [x + 0.1075, rise ? 0.565 : 0.51, -0.03], 0.005);
  }

  if (level >= 2) {
    // Second reader and control tower above the casting floor.
    a.box(carbon, [-0.36, 0.54, -0.35], [0.16, 0.24, 0.15]);
    a.box(pearl, [-0.277, 0.53, -0.35], [0.01, 0.2, 0.12]);
    a.box(glass, [-0.36, 0.6, -0.268], [0.13, 0.05, 0.03]);
    a.lamp(amber, [-0.36, 0.562, -0.272], [0.12, 0.01, 0.012]);
    a.drum(slate,[-.36,.679,-.33],.05,.038,.04,12);
    line.spin('align',[-.36,.738,-.33],[0,1,0],6,() => {
      a.drum(steel,[-.36,.707,-.33],.035,.018,.035,12);
      a.box(pearl,[-.36,.743,-.33],[.137,.054,.057]);
      for (const x of [-.401,-.36,-.319])
        a.drum(cobalt,[x,.746,-.289],.017,.025,.017,12,axial);
    });
  }

  if (level >= 3) {
    // Recuperator stack, heat shields, coolant main, mast and extraction fan
    a.drum(slate, [0.42, 0.47, -0.42], 0.027, 0.78, 0.022, 16);
    a.drum(brass, [0.42, 0.5, -0.42], 0.03, 0.03, 0.03, 16);
    a.drum(steel, [0.42, 0.87, -0.42], 0.025, 0.03, 0.031, 16);
    a.beam(frost, [0.31, 0.44, -0.3], [0.42, 0.5, -0.42], 0.016);
    for (const th of [0.285, 0.785, 1.285])
      a.box(coat.refractory(frost), radial(0.138, 0.165, th), [0.055, 0.05, 0.014], [0, th, 0]);
    a.beam(terra, [-0.41, 0.59, -0.03], [0.41, 0.59, -0.03], 0.01);
    a.beam(steel, [-0.2, 0.4, -0.42], [-0.2, 0.88, -0.42], 0.007, 0.003);
    a.lamp(red, [-0.2, 0.888, -0.42], [0.012, 0.014, 0.012]);
    a.box(steel,[-.037,.6,-.328],[.19,.281,.112]);
    a.drum(black,[-.037,.652,-.25],.104,.044,.104,16,axial);
    line.spin('extractor',[-.037,.652,-.209],[0,0,1],1.6,() => {
      for (let i = 0; i < 6; i++) {
        const t = i*Math.PI/3;
        a.box(i ? frost : ochre,[-.037+.056*Math.cos(t),.652+.056*Math.sin(t),-.209],
          [.076,.026,.008],[0,0,t+.21]);
      }
      a.drum(brass,[-.037,.652,-.207],.023,.041,.023,12,axial);
    });
  }
  return line;
}
