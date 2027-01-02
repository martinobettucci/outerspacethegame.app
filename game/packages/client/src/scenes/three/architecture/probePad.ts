/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { coat, paint, type Atelier as Kit, type XYZ as V } from '../atelier';

import { orderPanel } from './flightPanel';
import { flightCycles as drive, FlightLine, rail } from './flightCycles';

export function build(level: number, a: Kit) {
  const line = new FlightLine(a, level);
  const C = paint;
  const px = 0.08,
    pz = -0.04,
    tx = -0.28,
    tz = -0.04,
    PI = Math.PI;
  // Local frame: r = outward along heading t, s = lateral; matching box yaw is -t.
  const frame =
    (x: number, z: number, t: number) =>
    (r: number, y: number, s = 0): V => [
      x + r * Math.cos(t) - s * Math.sin(t),
      y,
      z + r * Math.sin(t) + s * Math.cos(t),
    ];

  const booster = (x: number, z: number, r: number): void => {
    a.drum(C.joint, [x, 0.18, z], r * 0.72, 0.06, r * 0.34, 20);
    a.drum(C.pearl, [x, 0.305, z], r, 0.19, r, 28);
    for (const y of [0.222, 0.298, 0.389])
      a.drum(y === 0.298 ? C.carbon : C.brass, [x, y, z], r + 0.003, 0.012, r + 0.003, 28);
    for (let i = 0; i < 4; i++) {
      const q = frame(x, z, PI / 4 + (i * PI) / 2);
      a.beam(C.frost, q(r + 0.001, 0.23), q(r + 0.001, 0.38), 0.0035);
    }
  };

  // Launch table, hold-down clamps, core booster
  a.drum(C.carbon, [px, 0.108, pz], 0.145, 0.056, 0.135, 32);
  a.drum(coat.concrete(C.frost), [px, 0.143, pz], 0.13, 0.014, 0.13, 32);
  a.drum(C.brass, [px, 0.1505, pz], 0.078, 0.003, 0.078, 32);
  a.drum(C.black, [px, 0.151, pz], 0.07, 0.004, 0.07, 32);
  for (let i = 0; i < 4; i++) {
    const t = (i * PI) / 2,
      q = frame(px, pz, t),
      e = frame(px, pz, t + PI / 4);
    a.box(C.carbon, q(0.088, 0.17), [0.03, 0.04, 0.024], [0, -t, 0]);
    a.beam(C.brass, q(0.1, 0.19), q(0.056, 0.228), 0.006);
    a.lamp(C.amber, e(0.138, 0.118), [0.008, 0.012, 0.04], [0, -t - PI / 4, 0]);
  }
  booster(px, pz, 0.05);

  // Service ramps and approach lights
  for (const t of [0, PI / 2]) {
    const q = frame(px, pz, t),
      rot: V = [0, -t, -0.255],
      top = (r: number): number => 0.121 - (r - 0.244) * 0.261;
    a.box(C.slate, q(0.244, 0.116), [0.232, 0.01, 0.1], rot);
    for (let i = 0; i < 4; i++)
      a.box(C.frost, q(0.165 + i * 0.053, top(0.165 + i * 0.053) + 0.001), [0.006, 0.004, 0.082], rot);
    for (const s of [-0.05, 0.05]) {
      a.beam(C.brass, q(0.135, top(0.135) + 0.005, s), q(0.35, top(0.35) + 0.005, s), 0.005);
      for (const r of [0.16, 0.245, 0.33])
        a.lamp(C.ice, q(r, top(r) + 0.012, s), [0.016, 0.006, 0.009], rot);
    }
  }
  for (const z of [0.35, 0.39, 0.43])
    for (const s of [-0.05, 0.05]) a.lamp(C.amber, [px + s, 0.084, z], [0.012, 0.008, 0.02]);

  // Ribbed assembly tower
  a.box(C.pearl, [tx, 0.1, tz], [0.2, 0.04, 0.2]);
  a.box(C.carbon, [tx, 0.43, tz], [0.1, 0.66, 0.1]);
  for (const x of [-0.062, 0.062])
    for (const z of [-0.062, 0.062])
      a.beam(C.steel, [tx + x, 0.12, tz + z], [tx + x, 0.78, tz + z], 0.009);
  for (let k = 0; k < 7; k++)
    a.box(k % 3 === 0 ? C.brass : C.slate, [tx, 0.13 + k * 0.105, tz], [0.15, 0.014, 0.15]);
  for (let k = 0; k < 6; k++)
    for (const f of [0, 1]) {
      const t = (f * PI) / 2,
        q = frame(tx, tz, t),
        y = 0.1825 + k * 0.105;
      if ((k + f) % 2 === 0) {
        a.box(C.pearl, q(0.06, y), [0.014, 0.076, 0.098], [0, -t, 0]);
        a.lamp(C.amber, q(0.068, y + 0.014), [0.004, 0.016, 0.06], [0, -t, 0]);
      } else a.beam(C.steel, q(0.064, y - 0.044, -0.052), q(0.064, y + 0.044, 0.052), 0.005);
    }
  for (const y of [0.33, 0.46]) {
    // umbilical service arms
    a.box(C.slate, [-0.095, y, tz], [0.22, 0.018, 0.03]);
    a.beam(C.joint, [-0.205, y - 0.015, tz + 0.008], [0.025, y - 0.015, tz + 0.008], 0.005);
    rail(line, 'umbilical-' + y, [.029, 0, 0], drive.crane, () => {
      a.box(C.brass, [-.023, y+.024, tz], [.035,.03,.036]);
      a.lamp(C.ice, [-.023, y+.04, tz], [.018,.003,.022]);
    });
  }

  // Cantilevered box-beam crane, hoist and spreader
  const c = frame(tx, tz, 0);
  a.drum(C.brass, c(0, 0.785), 0.058, 0.036, 0.058, 32);
  a.box(C.carbon, c(0, 0.825), [0.12, 0.06, 0.085]);
  a.box(C.pearl, c(0.155, 0.83), [0.61, 0.044, 0.05]);
  for (let i = 0; i < 7; i++) a.box(C.carbon, c(0.09 + i * 0.056, 0.83), [0.008, 0.05, 0.056]);
  for (const s of [-0.018, 0.018]) {
    a.beam(C.joint, c(0.07, 0.805, s), c(0.455, 0.805, s), 0.004);
    a.beam(C.steel, c(0.07, 0.71, s * 1.3), c(0.24, 0.808, s * 1.3), 0.007);
  }
  a.box(C.slate, c(-0.135, 0.825), [0.07, 0.07, 0.09]);
  a.beam(C.steel, c(0, 0.85), c(0, 0.9), 0.006);
  a.beam(C.brass, c(0, 0.896), c(0.43, 0.853), 0.0035);
  a.beam(C.brass, c(0, 0.896), c(-0.13, 0.86), 0.0035);
  a.lamp(C.red, c(0, 0.903), [0.012, 0.008, 0.012]);
  a.lamp(C.red, c(0.462, 0.83), [0.005, 0.012, 0.03]);
  a.box(C.glass, c(0.15, 0.79, 0.055), [0.07, 0.045, 0.045]);
  a.box(C.pearl, c(0.15, 0.816, 0.055), [0.078, 0.008, 0.052]);
  a.lamp(C.amber, c(0.186, 0.782, 0.055), [0.004, 0.014, 0.034]);
  rail(line, 'spreader', [.054, 0, 0], drive.crane, () => {
    a.box(C.carbon, [px,.789,pz], [.075,.024,.07]);
    a.beam(C.brass, [px,.786,pz-.045], [px,.786,pz+.045], .013);
    for (const x of [-1, 1]) for (const z of [-1, 1])
      a.beam(C.joint, [px+x*.028,.78,pz+z*.024], [px+x*.02,.736,pz+z*.018], .0025);
    a.box(C.brass, [px,.732,pz], [.056,.012,.052]);
    a.beam(C.joint, [px,.727,pz], [px,.706,pz], .006);
  });

  // Observatory probe
  a.drum(C.carbon, [px, 0.415, pz], 0.05, 0.03, 0.043, 28);
  a.drum(C.brass, [px, 0.44, pz], 0.047, 0.02, 0.047, 28);
  a.drum(C.pearl, [px, 0.48, pz], 0.045, 0.06, 0.045, 28);
  a.drum(C.joint, [px, 0.532, pz], 0.037, 0.044, 0.037, 24);
  a.drum(C.frost, [px, 0.58, pz], 0.033, 0.052, 0.033, 24);
  a.ball(C.glass, [px, 0.634, pz], [0.036, 0.036, 0.036]);
  a.drum(C.brass, [px, 0.634, pz], 0.0375, 0.008, 0.0375, 28);
  a.drum(C.pearl, [px, 0.679, pz], 0.026, 0.026, 0.012, 20);
  for (let i = 0; i < 3; i++) {
    const t = (i * PI * 2) / 3,
      w = frame(px, pz, t),
      q = frame(px, pz, t + PI / 3),
      l = (i * PI) / 4;
    a.beam(C.black, q(0.028, 0.575), q(0.056, 0.588), 0.01); // star trackers
    a.ball(C.glass, q(0.057, 0.589), [0.008, 0.008, 0.008]);
    a.lamp(C.amber, frame(px, pz, l)(0.045, 0.482), [0.006, 0.016, 0.022], [0, -l, 0]);
    // Solar wing, drooping 0.18 rad outward
    const rot: V = [0, -t, -0.18],
      wy = (r: number): number => 0.54 - (r - 0.035) * 0.182;
    const hinge = w(.054,wy(.054));
    a.beam(C.steel, w(.033, .541), hinge, .007);
    // The spars and panels are one wing. Fit them together on the
    // hinge when the instruments arrive, after the tower frame.
    line.turn('wing-' + i, hinge, [-Math.sin(t),0,Math.cos(t)], 0, PI/30,
      q => PI/30 * drive.wing(q), () => a.as('plant', () => {
        a.beam(C.steel, w(.055,wy(.055)), w(.08,wy(.08)), .007);
        a.beam(C.brass, w(0.07, wy(0.07) - 0.008), w(0.285, wy(0.285) - 0.008), 0.004);
        a.beam(C.brass, w(0.185, wy(0.185), -0.05), w(0.185, wy(0.185), 0.05), 0.004);
        a.lamp(C.blue, w(0.296, wy(0.296)), [0.006, 0.006, 0.03], rot);
        for (const r of [0.13, 0.24]) {
          a.box(C.carbon, w(r, wy(r)), [0.104, 0.006, 0.112], rot);
          a.box(C.cobalt, w(r, wy(r) + 0.004), [0.096, 0.004, 0.104], rot);
          a.box(C.frost, w(r, wy(r) + 0.0065), [0.096, 0.002, 0.003], rot);
          a.box(C.frost, w(r, wy(r) + 0.0065), [0.003, 0.002, 0.104], rot);
        }
      }));
  }

  // Control bunker
  a.box(C.pearl, [-0.3, 0.115, 0.28], [0.22, 0.07, 0.15]);
  a.box(C.carbon, [-0.3, 0.157, 0.28], [0.19, 0.014, 0.12]);
  a.box(C.glass, [-0.3, 0.18, 0.28], [0.1, 0.035, 0.07]);
  a.box(C.pearl, [-0.3, 0.201, 0.28], [0.112, 0.008, 0.082]);
  for (let i = 0; i < 4; i++) a.lamp(C.amber, [-0.375 + i * 0.05, 0.125, 0.356], [0.034, 0.016, 0.004]);
  a.box(C.carbon, [-0.189, 0.105, 0.28], [0.006, 0.046, 0.042]);
  a.lamp(C.amber, [-0.188, 0.137, 0.28], [0.006, 0.006, 0.042]);
  a.beam(C.steel, [-0.38, 0.16, 0.24], [-0.38, 0.3, 0.24], 0.005, 0.002);
  a.lamp(C.red, [-0.38, 0.303, 0.24], [0.008, 0.008, 0.008]);

  orderPanel(a, [-.3,.214,.28]);
  // Power and cooling unit
  a.box(C.carbon, [0.33, 0.105, 0.28], [0.15, 0.05, 0.11]);
  for (let i = 0; i < 5; i++) a.box(C.frost, [0.275 + i * 0.0275, 0.14, 0.28], [0.008, 0.035, 0.1]);
  a.beam(C.brass, [0.265, 0.1, 0.25], [0.165, 0.1, 0.06], 0.007);
  a.lamp(C.ice, [0.33, 0.108, 0.336], [0.08, 0.008, 0.004]);

  if (level >= 2) {
    // The optical checker sits behind the fixture and below the panels.
    for (const x of [-.088,.094]) {
      a.drum(C.slate, [x,.19,-.359], .024,.212,.018,12);
      a.box(C.ochre, [x,.311,-.359], [.037,.041,.088]);
    }
    for (const z of [-.39,-.328]) a.beam(C.steel, [-.08,.306,z], [.09,.306,z], .007);
    rail(line, 'probeOptics', [.084,0,0], drive.lens, () => {
      a.box(C.mint, [-.04,.321,-.359], [.05,.016,.088]);
      a.drum(C.pearl, [-.04,.353,-.359], .029,.086,.029,12,[Math.PI/2,0,0]);
      a.lamp(C.ice, [-.04,.353,-.311], [.017,.017,.002]);
      a.drum(C.glass, [-.04,.353,-.314], .023,.005,.023,12,[Math.PI/2,0,0]);
    });
    // Second booster and cryogenic propellant farm
    const b = frame(px, pz, PI * 0.75),
      [bx, , bz] = b(0.1, 0);
    a.drum(C.black, [bx, 0.152, bz], 0.046, 0.004, 0.046, 28);
    booster(bx, bz, 0.04);
    a.drum(C.pearl, [bx, 0.425, bz], 0.04, 0.05, 0.01, 28);
    for (const y of [0.25, 0.365]) a.beam(C.brass, b(0.045, y), b(0.065, y), 0.009);
    for (const x of [-0.38, -0.28]) {
      a.drum(C.carbon, [x, 0.095, 0.11], 0.032, 0.03, 0.026, 20);
      a.ball(C.frost, [x, 0.14, 0.11], [0.042, 0.042, 0.042]);
      a.drum(C.brass, [x, 0.14, 0.11], 0.043, 0.008, 0.043, 28);
    }
    a.beam(C.brass, [-0.25, 0.095, 0.12], [-0.05, 0.1, 0.02], 0.007);
  }

  if (level >= 3) {
    // second coupling crane, gripping the probe collar
    const qx = 0.33,
      qz = -0.33,
      t = Math.atan2(pz - qz, px - qx),
      g = frame(qx, qz, t),
      rot: V = [0, -t, 0];
    a.drum(C.pearl, [qx, 0.1, qz], 0.065, 0.04, 0.055, 24);
    a.box(C.carbon, g(0, 0.38), [0.055, 0.52, 0.055], rot);
    for (const y of [0.2, 0.32, 0.56]) a.box(C.brass, g(0, y), [0.07, 0.012, 0.07], rot);
    line.fixed('anchorPost', () => a.lamp(C.amber, g(0, 0.26, -0.029), [0.02, 0.07, 0.004], rot));
    a.box(C.pearl, g(0.12, 0.46), [0.38, 0.034, 0.04], rot);
    for (let i = 0; i < 4; i++) a.box(C.carbon, g(0.07 + i * 0.065, 0.46), [0.008, 0.04, 0.046], rot);
    a.box(C.brass, g(.318,.46), [.024,.044,.166], rot);
    for (const sign of [-1,1]) {
      const travel = g(0,0,-.021*sign);
      rail(line, 'anchor-' + sign, [travel[0]-qx,0,travel[2]-qz], drive.jaws, () => {
        a.box(C.steel, g(.359,.46,sign*.074), [.058,.027,.012], rot);
        a.box(C.ochre, g(.336,.46,sign*.074), [.012,.034,.018], rot);
      });
    }
    a.beam(C.brass, g(0, .636), g(.28, .477), .004);
    a.beam(C.brass, g(0, 0.636), g(-0.07, 0.477), 0.004);
    a.box(C.slate, g(-0.075, 0.46), [0.05, 0.05, 0.06], rot);
    a.lamp(C.red, g(0, 0.645), [0.014, 0.01, 0.014], rot);
  }
  return line;
}
