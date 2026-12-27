/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { coat, paint, type Atelier as Kit, type XYZ as V } from '../atelier';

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
    ochre,
    terra,
    amber,
    blue,
    red,
    brass,
  } = paint;
  const sides = [-1, 1],
    quarter = Math.PI / 2;

  // Point on a gun's pitched bore: t = along bore, up = normal to bore, side = world X.
  const bore =
    (x: number, p: number) =>
    (t: number, up = 0, side = 0): V => [
      x + side,
      0.2 + t * Math.sin(p) + up * Math.cos(p),
      0.02 + t * Math.cos(p) - up * Math.sin(p),
    ];

  // @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138
  const cannon = (x: number, p: number, stage: number) => void a.as('plant', () => {
    const at = bore(x, p),
      tilt: V = [-p, 0, 0],
      roll: V = [quarter - p, 0, 0];
    const ring = (c: number, t: number, r: number, h: number, top = r) =>
      a.drum(c, at(t), r, h, top, 20, roll);
    // Assembly skid with caution edge
    a.box(slate, [x, 0.09, 0.235], [0.15, 0.02, 0.41]);
    a.box(ochre, [x, 0.093, 0.443], [0.15, 0.026, 0.012]);
    for (const k of [-0.045, 0, 0.045])
      a.box(black, [x + k, 0.093, 0.448], [0.014, 0.02, 0.008], [0, 0, 0.5]);
    // Trestles and saddles
    for (const t of [0.07, stage === 1 ? 0.385 : 0.3]) {
      a.box(brass, at(t, -0.052), [0.075, 0.014, 0.03], tilt);
      for (const s of sides)
        a.beam(steel, [x + s * 0.06, 0.1, at(t)[2]], at(t, -0.052, s * 0.025), 0.009, 0.007);
    }
    // Breech, bore tube, muzzle segment
    a.box(carbon, at(0.03), [0.12, 0.11, 0.1], tilt);
    a.box(brass, at(0.03, 0.058), [0.06, 0.012, 0.06], tilt);
    a.box(stage === 1 ? steel : pearl, at(0.03, 0, 0.062), [0.008, 0.07, 0.06], tilt);
    ring(slate, 0.115, 0.056, 0.08, 0.048);
    ring(carbon, stage === 1 ? 0.21 : 0.28, 0.034, stage === 1 ? 0.15 : 0.28);
    ring(brass, 0.375, 0.051, 0.012);
    ring(steel, 0.395, 0.046, 0.05, 0.05);
    ring(black, 0.4205, 0.03, 0.006);
    if (stage === 1) {
      ring(terra, 0.17, 0.043, 0.03);
      return;
    }
    // Copper coils, recoil cylinders, armor jacket
    for (let i = 0; i < 5; i++) ring(brass, 0.17 + i * 0.045, 0.044, 0.016);
    for (const s of sides) a.beam(frost, at(0.08, -0.03, s * 0.046), at(0.28, -0.03, s * 0.046), 0.008);
    for (let i = 0; i < (stage === 3 ? 4 : 1); i++) {
      const t = 0.17 + i * 0.056;
      a.box(pearl, at(t, 0.05), [0.046, 0.012, 0.05], tilt);
      for (const s of sides) a.box(pearl, at(t, 0.012, s * 0.05), [0.01, 0.05, 0.05], tilt);
    }
  });

  // Monorail hoist carrying an articulated caliper that grips the muzzle segment
  const hoist = (x: number, p: number) => {
    const at = bore(x, p),
      t = 0.375,
      hub = at(t, 0.1),
      hz = hub[2];
    a.box(carbon, [x, 0.49, 0.18], [0.018, 0.024, 0.48]);
    a.box(brass, [x, 0.476, 0.18], [0.032, 0.006, 0.48]);
    a.beam(steel, [x, 0.565, -0.03], [x, 0.63, -0.03], 0.008);
    a.beam(frost, [x, 0.63, -0.03], [x, 0.502, 0.39], 0.004);
    a.box(ochre, [x, 0.458, hz], [0.04, 0.03, 0.055]);
    a.box(steel, hub, [0.05, 0.03, 0.035], [-p, 0, 0]);
    for (const s of sides) {
      const elbow = at(t, 0.05, s * 0.078);
      a.beam(joint, [x + s * 0.01, 0.445, hz], [x + s * 0.01, hub[1], hz], 0.003);
      a.beam(frost, hub, elbow, 0.009, 0.007);
      a.beam(frost, elbow, at(t, 0, s * 0.06), 0.008, 0.006);
      a.ball(brass, elbow, [0.012, 0.012, 0.012]);
      a.box(ochre, at(t, 0, s * 0.056), [0.012, 0.034, 0.03], [-p, 0, 0]);
    }
  };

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
    for (const y of [0.2, 0.265]) a.box(steel, [x, y, -0.128], [0.12, 0.045, 0.01], [-0.25, 0, 0]);
  }
  for (let i = 0; i < 4; i++) {
    const x = -0.44 + i * 0.18;
    a.box(coat.armour(pearl), [x, 0.265, -0.13], [0.035, 0.23, 0.04]);
    a.box(brass, [x < -0.4 ? -0.438 : x, 0.125, -0.13], [0.042, 0.05, 0.048]);
  }

  // Amber casting furnace, stack, and pour channel feeding the unfinished gun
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

  cannon(-0.29, 0.42, 3);
  cannon(0, 0.3, 2);
  cannon(0.29, 0.16, 1);
  hoist(0.29, 0.16);

  if (level >= 2) {
    // Second hoist, control tower, six-cell launch rack
    hoist(0, 0.3);
    a.box(carbon, [-0.36, 0.54, -0.35], [0.16, 0.24, 0.15]);
    a.box(pearl, [-0.277, 0.53, -0.35], [0.01, 0.2, 0.12]);
    a.box(glass, [-0.36, 0.6, -0.268], [0.13, 0.05, 0.03]);
    a.lamp(amber, [-0.36, 0.562, -0.272], [0.12, 0.01, 0.012]);
    const q = 0.6,
      cq = Math.cos(q),
      sq = Math.sin(q);
    a.drum(slate, [-0.36, 0.68, -0.33], 0.05, 0.05, 0.04, 20);
    a.box(brass, [-0.36, 0.75, -0.33], [0.155, 0.1, 0.05], [-q, 0, 0]);
    for (const u of [-0.025, 0.025])
      for (const k of [-0.045, 0, 0.045]) {
        const y = 0.75 + u * cq,
          z = -0.33 - u * sq;
        a.drum(cobalt, [-0.36 + k, y, z], 0.02, 0.2, 0.02, 14, [quarter - q, 0, 0]);
        a.ball(terra, [-0.36 + k, y + 0.1 * sq, z + 0.1 * cq], [0.015, 0.015, 0.015]);
      }
  }

  if (level >= 3) {
    // Recuperator stack, heat shields, coolant main, mast, charged gun
    a.drum(slate, [0.42, 0.47, -0.42], 0.027, 0.78, 0.022, 16);
    a.drum(brass, [0.42, 0.5, -0.42], 0.03, 0.03, 0.03, 16);
    a.drum(steel, [0.42, 0.87, -0.42], 0.025, 0.03, 0.031, 16);
    a.beam(frost, [0.31, 0.44, -0.3], [0.42, 0.5, -0.42], 0.016);
    for (const th of [0.285, 0.785, 1.285])
      a.box(coat.refractory(frost), radial(0.138, 0.165, th), [0.055, 0.05, 0.014], [0, th, 0]);
    a.beam(terra, [-0.41, 0.59, -0.03], [0.41, 0.59, -0.03], 0.01);
    a.beam(steel, [-0.2, 0.4, -0.42], [-0.2, 0.88, -0.42], 0.007, 0.003);
    a.lamp(red, [-0.2, 0.888, -0.42], [0.012, 0.014, 0.012]);
    const at = bore(-0.29, 0.42);
    for (let i = 0; i < 4; i++)
      a.lamp(blue, at(0.17 + i * 0.056, 0.012, 0.057), [0.004, 0.008, 0.03], [-0.42, 0, 0]);
  }
}
