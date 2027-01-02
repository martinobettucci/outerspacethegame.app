/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { coat, paint, type Atelier as Kit, type XYZ as V } from '../atelier';

import { bench } from './yardBench';
import { axial, YardLine } from './yardLine';
import { unit } from './yardStock';
import type { YardFit } from './yardOrders';

export function build(level: number, a: Kit, _recipe?: string | null, fit: YardFit = {}) {
  const line = new YardLine(a, level);
  const C = paint;
  const Q = Math.PI / 4;
  // Local yawed frame: +z is forward
  const frame = (o: V, yaw: number) => {
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    const p = (x: number, y: number, z: number): V => [
      o[0] + x * c + z * s,
      o[1] + y,
      o[2] - x * s + z * c,
    ];
    return {
      p,
      box: (k: number, at: V, size: V) => a.box(k, p(...at), size, [0, yaw, 0]),
      lamp: (k: number, at: V, size: V) => a.lamp(k, p(...at), size, [0, yaw, 0]),
      rod: (k: number, f: V, t: V, r: number, e = r) => a.beam(k, p(...f), p(...t), r, e),
      drum: (k: number, at: V, r: number, h: number) => a.drum(k, p(...at), r, h, r, 20),
    };
  };
  // Level 1: bunker, battered armour, viewing slit, layered roof
  a.box(C.carbon, [-0.14, 0.1, -0.16], [0.58, 0.04, 0.52]);
  a.box(coat.armour(C.slate), [-0.14, 0.215, -0.17], [0.5, 0.23, 0.44]);
  a.box(C.black, [-0.139, 0.3, -0.169], [0.504, 0.05, 0.444]);
  for (const i of [0, 2, 3]) {
    const x = -0.325 + i * 0.123,
      z = 0.062 + (i % 2) * 0.008;
    a.box(coat.armour(C.pearl), [x, 0.19, z], [0.116, 0.16, 0.03], [-0.2, 0, 0]);
    a.box(C.frost, [x, 0.193, z + 0.016], [0.07, 0.05, 0.006], [-0.2, 0, 0]);
  }
  for (let i = 0; i < 4; i++)
    a.box(C.carbon, [-0.387 + i * 0.123, 0.19, 0.066], [0.01, 0.165, 0.036], [-0.2, 0, 0]);
  a.box(coat.armour(C.pearl), [0.122, 0.19, -0.005], [0.03, 0.16, 0.085], [0, 0, 0.2]);
  a.box(coat.armour(C.pearl), [0.108, 0.19, 0.052], [0.055, 0.16, 0.03], [0, Q, 0]);
  a.lamp(C.amber, [-0.14, 0.302, 0.054], [0.47, 0.014, 0.006]);
  a.lamp(C.amber, [0.114, 0.302, -0.17], [0.006, 0.014, 0.41]);
  for (const x of [-0.33, -0.24, -0.14, -0.04, 0.05]) a.box(C.steel, [x, 0.3, 0.056], [0.008, 0.05, 0.01]);
  for (const z of [-0.3, -0.17, -0.04]) a.box(C.steel, [0.116, 0.3, z], [0.01, 0.05, 0.008]);
  a.box(coat.armour(C.slate), [-0.1425, 0.347, -0.1675], [0.555, 0.026, 0.505]);
  a.box(coat.armour(C.pearl), [-0.15, 0.371, -0.175], [0.5, 0.024, 0.45]);
  a.box(C.brass, [-0.1425, 0.347, 0.086], [0.555, 0.006, 0.004]);
  a.box(C.brass, [0.136, 0.347, -0.1675], [0.004, 0.006, 0.505]);
  a.box(coat.armour(C.slate), [-0.205, 0.16, 0.09], [0.12, 0.16, 0.1]); // blast-door vestibule
  a.box(C.pearl, [-0.205, 0.247, 0.095], [0.14, 0.016, 0.12]);
  a.box(C.joint, [-0.205, 0.145, 0.141], [0.07, 0.12, 0.006]);
  a.box(C.brass, [-0.205, 0.145, 0.145], [0.004, 0.11, 0.003]);
  a.lamp(C.amber, [-0.205, 0.222, 0.142], [0.07, 0.008, 0.005]);

  // Open tank garage
  a.box(C.carbon, [0.3, 0.086, -0.235], [0.29, 0.012, 0.36]);
  a.box(coat.armour(C.slate), [0.295, 0.165, -0.41], [0.29, 0.17, 0.016]);
  a.box(C.pearl, [0.437, 0.12, -0.235], [0.02, 0.08, 0.34]);
  for (const [x, z] of [
    [0.435, -0.4],
    [0.435, -0.235],
    [0.435, -0.065],
    [0.16, -0.065],
  ] as [number, number][])
    a.box(C.steel, [x, 0.167, z], [0.022, 0.17, 0.022]);
  a.box(coat.armour(C.slate), [0.295, 0.262, -0.235], [0.31, 0.022, 0.37]);
  a.box(C.pearl, [0.295, 0.255, -0.048], [0.31, 0.034, 0.014]);
  a.lamp(C.amber, [0.295, 0.255, -0.039], [0.2, 0.006, 0.004]);
  for (const x of [0.24, 0.35]) a.lamp(C.ice, [x, 0.215, -0.4], [0.06, 0.008, 0.005]);
  a.beam(C.joint, [0.17, 0.235, -0.068], [0.425, 0.235, -0.068], 0.012);
  a.box(C.carbon, [0.295, 0.084, 0.02], [0.27, 0.008, 0.13]);
  for (const x of [0.17, 0.42]) a.box(C.ochre, [x, 0.089, 0.02], [0.01, 0.004, 0.12]);
  for (const z of [-0.39, -0.235, -0.08]) a.box(C.carbon, [0.295, 0.274, z], [0.3, 0.006, 0.012]);

  // The forward apron takes the ordered unit, clear of the service
  // garage, the shelter door and the independent equipment tester.
  bench(line,'armourTest',[-.292,.084,.331],fit.article,1,false);
  a.box(C.slate,[.142,.109,.289],[.538,.05,.338]);
  a.box(C.steel,[.142,.143,.289],[.53,.018,.334]);
  for (const s of [-1,1]) {
    a.box(C.ochre,[.139,.153,.289+s*.158],[.527,.002,.009]);
    for (let i = 0; i < 9; i++)
      a.box(C.joint,[-.09+i*.055,.154,.289+s*.158],[.014,.002,.01],[0,.25,0]);
  }
  a.drum(C.cobalt,[.085,.155,.289],.15,.006,.15,20);
  const piece = fit.part;
  if (piece?.kind === 'unit') line.seat('inspection/part', () => unit(a,[.085,.158,.289],piece,false));
  a.box(C.carbon,[.133,.118,.112],[.53,.064,.021]);
  a.box(C.brass,[.133,.153,.112],[.53,.006,.02]);
  line.slide('inspection/slide', () => {
    const x = -.062;
    a.box(C.slate,[x,.168,.112],[.091,.024,.021]);
    a.box(C.mint,[x,.224,.112],[.052,.088,.019]);
    a.drum(C.frost,[x,.269,.112],.03,.018,.03,10,axial);
    a.drum(C.glass,[x,.269,.124],.018,.006,.018,10,axial);
  });
  line.indicator('inspection',[.142,.118,.4615],[.29,.013,.007]);
  // Use the garage for the service cart. The roof remains clear for
  // instruments, with no second unit displayed as permanent stock.
  for (const x of [.222,.344]) {
    a.box(C.slate,[x,.144,-.221],[.083,.095,.173]);
    for (let i = 0; i < 3; i++)
      a.box(C.ochre,[x,.125+i*.019,-.132],[.061,.012,.005]);
  }

  if (level >= 2) {
    // War room
    a.box(C.carbon, [-0.2, 0.44, -0.2], [0.34, 0.12, 0.3]);
    a.box(C.pearl, [-0.2, 0.415, -0.045], [0.33, 0.06, 0.024], [-0.2, 0, 0]);
    a.box(C.pearl, [-0.025, 0.415, -0.2], [0.024, 0.06, 0.29], [0, 0, 0.2]);
    a.box(C.glass, [-0.2, 0.468, -0.2], [0.348, 0.036, 0.308]);
    for (const x of [-0.32, -0.24, -0.16, -0.08])
      a.lamp(C.amber, [x, 0.468, -0.045], [0.05, 0.022, 0.004]);
    for (const z of [-0.3, -0.2, -0.1]) a.lamp(C.amber, [-0.025, 0.468, z], [0.004, 0.022, 0.06]);
    a.box(coat.armour(C.slate), [-0.2, 0.507, -0.2], [0.39, 0.022, 0.35]);
    a.box(coat.armour(C.pearl), [-0.21, 0.527, -0.21], [0.34, 0.02, 0.3]);
    a.box(C.brass, [-0.2, 0.507, -0.024], [0.39, 0.005, 0.004]);
    a.box(C.brass, [-0.004, 0.507, -0.2], [0.004, 0.005, 0.35]);
    // Rigid red standards
    for (const [x, z] of [
      [-0.385, 0],
      [0.07, 0.02],
    ] as [number, number][]) {
      const f = frame([x, 0.383, z], Q);
      f.drum(C.carbon, [0, 0.006, 0], 0.012, 0.012);
      f.rod(C.brass, [0, 0, 0], [0, 0.235, 0], 0.003);
      a.ball(C.brass, f.p(0, 0.237, 0), [0.006, 0.006, 0.006]);
      f.box(C.terra, [0.025, 0.2, 0], [0.046, 0.055, 0.004]);
      f.box(C.terra, [0.069, 0.198, 0.004], [0.044, 0.051, 0.004]);
    }
    // Antenna farm and dish
    for (const [x, z, h] of [
      [0.02, -0.24, 0.2],
      [0.07, -0.21, 0.15],
      [0.03, -0.32, 0.26],
      [0.08, -0.29, 0.18],
      [0.06, -0.37, 0.22],
    ] as V[]) {
      a.drum(C.brass, [x, 0.392, z], 0.01, 0.018, 0.006, 12);
      a.beam(C.frost, [x, 0.39, z], [x, 0.383 + h, z], 0.003, 0.0012);
    }
    a.drum(C.carbon, [0.063, 0.395, -0.12], 0.02, 0.024, 0.014, 16);
    line.spin('sighting',[.063,.447,-.12],[0,1,0],8,() => {
      a.box(C.steel,[.063,.429,-.12],[.024,.044,.024]);
      a.drum(C.pearl,[.063,.462,-.115],.012,.02,.045,18,[Math.PI/3,0,0]);
      a.drum(C.slate,[.063,.4672,-.106],.037,.002,.037,18,[Math.PI/3,0,0]);
      a.beam(C.brass,[.063,.467,-.106],[.063,.487,-.071],.0025);
      a.ball(C.frost,[.063,.488,-.069],[.006,.006,.006]);
    });
  }

  if (level >= 3) {
    // Command crown
    a.box(C.carbon, [-0.22, 0.575, -0.22], [0.2, 0.08, 0.18]);
    a.box(C.glass, [-0.22, 0.583, -0.22], [0.208, 0.03, 0.188]);
    for (const d of [-0.045, 0.045]) {
      a.lamp(C.amber, [-0.22 + d, 0.583, -0.125], [0.06, 0.018, 0.004]);
      a.lamp(C.amber, [-0.115, 0.583, -0.22 + d], [0.004, 0.018, 0.06]);
    }
    a.box(coat.armour(C.slate), [-0.22, 0.622, -0.22], [0.24, 0.018, 0.22]);
    a.box(coat.armour(C.pearl), [-0.225, 0.639, -0.225], [0.2, 0.018, 0.18]);
    a.box(C.brass, [-0.22, 0.622, -0.109], [0.24, 0.005, 0.004]);
    a.box(C.brass, [-0.099, 0.622, -0.22], [0.004, 0.005, 0.22]);
    // Lattice mast with phased-array radar
    const node = (i: number, u: number): V => {
      const k = i % 4,
        r = 0.035 - 0.025 * u;
      return [-0.24 + (k === 0 || k === 3 ? r : -r), 0.646 + 0.184 * u, -0.24 + (k < 2 ? r : -r)];
    };
    for (let i = 0; i < 4; i++) {
      a.beam(C.steel, node(i, 0), node(i, 1), 0.004, 0.003);
      for (let j = 0; j < 3; j++) a.beam(C.frost, node(i, j / 3), node(i + 1, (j + 1) / 3), 0.002);
    }
    a.beam(C.brass,[-.24,.82,-.24],[-.24,.846,-.24],.005,.003);
    line.spin('radar',[-.24,.867,-.24],[0,1,0],8,() => {
      const m = frame([-.24,.867,-.24],Q);
      m.drum(C.slate,[0,-.013,0],.012,.016);
      m.box(C.pearl,[0,0,.004],[.135,.035,.012]);
      m.box(C.cobalt,[0,0,.012],[.107,.018,.004]);
    });
    a.lamp(C.red,[-.24,.9,-.24],[.012,.01,.012]);
    // The test yoke rises in front of the garage.
    a.box(C.steel,[.43,.34,.282],[.036,.512,.041]);
    a.box(C.slate,[.294,.603,.282],[.309,.034,.054]);
    a.beam(C.brass,[.422,.494,.282],[.356,.586,.282],.011);
    line.slide('heightTest', () => {
      a.box(C.frost,[.173,.574,.282],[.098,.024,.081]);
      for (const x of [.147,.199]) a.drum(C.glass,[x,.553,.282],.016,.018,.016,8);
    });
    for (const x of [-0.34, -0.245, -0.15, -0.055])
      a.box(C.cobalt, [x, 0.394, 0.035], [0.08, 0.03, 0.018], [-0.35, 0, 0]);
    for (const z of [-0.3, -0.365]) {
      // garage heat exchangers
      a.drum(C.slate, [0.205, 0.288, z], 0.029, 0.03, 0.026, 24);
      a.drum(C.black, [0.205, 0.304, z], 0.022, 0.003, 0.022, 24);
      line.spin('cooling/'+z,[.205,.31,z],[0,1,0],1.6,() => {
        a.drum(C.brass,[.205,.3095,z],.007,.008,.005,8);
        for (const yaw of [0,Math.PI/2]) a.box(C.frost,[.205,.313,z],[.039,.003,.006],[0,yaw,0]);
      });
    }
  }
  return line;
}
