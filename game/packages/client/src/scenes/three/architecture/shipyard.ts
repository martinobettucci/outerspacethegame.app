/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { paint, type Atelier as Kit, type XYZ as V } from '../atelier';

import { recipeEngine } from '@atg/shared';
import { bench } from './yardBench';
import { axial, pulley, YardLine } from './yardLine';
import { hull } from './yardStock';
import { slipMetres } from './yardTravel';
import type { YardFit } from './yardOrders';

export function build(level: number, a: Kit, recipe?: string | null, fit: YardFit = {}) {
  const line = new YardLine(a, level), engine = recipeEngine(recipe) ?? fit.engine;
  const piece = fit.part?.kind === 'hull' ? fit.part : undefined;
  const P = paint;
  const sides = [-1, 1];
  const mix = (p: V, q: V, t: number): V => [
    p[0] + (q[0] - p[0]) * t,
    p[1] + (q[1] - p[1]) * t,
    p[2] + (q[2] - p[2]) * t,
  ];
  // Triangular lattice: three chords plus zigzag lacing on every face.
  const truss = (p: V, q: V, w: number, n: number, r: number) => {
    const dx = q[0] - p[0],
      dy = q[1] - p[1],
      dz = q[2] - p[2],
      h = Math.hypot(dx, dz),
      len = Math.hypot(h, dy);
    const ux = h < 1e-6 ? 1 : dz / h,
      uz = h < 1e-6 ? 0 : -dx / h;
    const vx = (dy * uz) / len,
      vy = (dz * ux - dx * uz) / len,
      vz = (-dy * ux) / len;
    const node = (k: number, t: number): V => {
      const g = Math.PI / 2 + (k * Math.PI * 2) / 3,
        c = Math.cos(g) * w,
        s = Math.sin(g) * w,
        m = mix(p, q, t);
      return [m[0] + c * ux + s * vx, m[1] + s * vy, m[2] + c * uz + s * vz];
    };
    for (let k = 0; k < 3; k++) {
      a.beam(P.steel, node(k, 0), node(k, 1), r);
      for (let i = 0; i < n; i++)
        a.beam(P.slate, node(k + (i % 2), i / n), node(k + ((i + 1) % 2), (i + 1) / n), r * 0.6);
    }
  };

  // Tower cranes, jibs slewed 45 degrees in over the dock.
  const crane = (x: number, h: number, reach: number, grab: number, drop: number, n: number) => {
    const s = x < 0 ? 1 : -1,
      z = -0.37,
      k = Math.SQRT1_2,
      yaw: V = [0, (-s * Math.PI) / 4, 0];
    const at = (d: number, y: number): V => [x + s * k * d, y, z + k * d];
    a.box(P.carbon, [x, 0.095, z], [0.085, 0.03, 0.085]);
    truss([x, 0.105, z], [x, h - 0.02, z], 0.032, n, 0.0045);
    // @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138
    a.as('member', () => {
      a.drum(P.brass, [x, h - 0.015, z], 0.036, 0.022);
      a.box(P.slate, at(0, h + 0.01), [0.05, 0.035, 0.045], yaw);
    });
    a.box(P.pearl, at(0.045, h - 0.035), [0.045, 0.05, 0.04], yaw);
    a.lamp(P.amber, at(0.0685, h - 0.035), [0.004, 0.022, 0.03], yaw);
    truss(at(0, h + 0.018), at(reach, h + 0.018), 0.02, n, 0.0035);
    a.beam(P.ochre, at(0, h + 0.02), at(0, h + 0.085), 0.007, 0.005);
    a.beam(P.joint, at(0, h + 0.082), at(reach * 0.72, h + 0.038), 0.002);
    a.beam(P.joint, at(0, h + 0.082), at(-0.07, h + 0.016), 0.002);
    a.box(P.slate, at(-0.045, h + 0.012), [0.09, 0.012, 0.03], yaw);
    a.box(P.carbon, at(-0.075, h - 0.002), [0.034, 0.045, 0.04], yaw);
    // The trolleys run below the chords. Their empty slings cannot
    // collect a fictitious plate while an equipment order runs alone.
    line.slide(s > 0 ? 'portHoist' : 'starboardHoist', () => {
      a.box(P.ochre, at(grab, h-.025), [.051,.021,.05], yaw);
      a.box(P.brass, at(grab, drop), [.044,.014,.024], yaw);
      for (const e of sides)
        a.beam(P.joint, at(grab + e*.014,h-.035), at(grab + e*.014,drop),.002);
      a.beam(P.steel,at(grab,drop-.005),at(grab,drop-.035),.006);
      a.box(P.frost,at(grab,drop-.035),[.043,.009,.009],yaw);
    });
  };
  crane(-.356,.799,.511,.241,.614,6);
  crane(.356,.699,.457,.252,.6,5);

  // The slip lies between two flush rails. The bridge and both columns
  // form one rigid machine. Its gauge reads the same stroke as the floor.
  for (const s of sides) {
    const z = .248*s;
    a.box(P.steel,[0,.091,z],[.855,.014,.032]);
    for (const d of sides) {
      a.box(P.terra,[d*.403,.121,z],[.04,.046,.062]);
      a.lamp(P.amber,[d*.403,.146,z],[.029,.004,.046]);
    }
    a.box(P.carbon,[0,.104,s*.045],[.738,.04,.027]);
  }
  for (let j = -3; j <= 3; j++) {
    const x = j*.099;
    for (const s of sides) a.beam(P.steel,[x,.124,s*.047],[x,.18,s*.02],.011,.008);
    a.box(P.cobalt,[x,.186,0],[.039,.012,.097]);
  }
  if (piece) line.seat('slip/part', () => hull(a,[0,.192,0],piece,false));
  line.slide('bridge', () => {
    const x = -.283;
    for (const s of sides) {
      const z = s*.248;
      a.box(P.carbon,[x,.115,z],[.162,.034,.042]);
      for (const d of sides) {
        a.beam(P.ochre,[x+d*.069,.128,z],[x+d*.02,.49,z],.013,.009);
        a.box(P.steel,[x+d*.06,.115,z+s*.023],[.029,.025,.004]);
      }
      a.box(P.ochre,[x,.275,z],[.098,.013,.028]);
      a.beam(P.steel,[x-.062,.134,z],[x+.048,.275,z],.006);
      a.box(P.ochre,[x+s*.021,.498,0],[.019,.043,.561]);
      a.box(P.slate,[x,.498,z],[.073,.048,.048]);
    }
    a.box(P.pearl,[x,.534,0],[.082,.031,.102]);
    a.drum(P.brass,[x,.464,0],.023,.053,.023,12);
    a.box(P.steel,[x,.426,0],[.063,.023,.114]);
    a.box(P.glass,[x,.41,0],[.045,.009,.088]);
  });
  line.indicator('slip',[-.403,.124,.214],[.035,.021,.006]);
  // Control booth.
  a.box(P.carbon, [-0.365, 0.134, 0.352], [0.11, 0.1, 0.142]);
  a.box(P.glass, [-0.365, 0.215, 0.352], [0.1, 0.07, 0.142]);
  a.box(P.pearl, [-0.365, 0.258, 0.352], [0.12, 0.018, 0.15]);
  a.box(P.pearl, [-0.316, 0.215, 0.428], [0.01, 0.07, 0.01]);
  a.box(P.brass, [-0.309, 0.165, 0.352], [0.004, 0.01, 0.146]);
  for (const z of [.317,.382]) a.lamp(P.amber, [-0.314, 0.215, z], [0.004, 0.04, 0.045]);
  a.lamp(P.amber, [-0.365, 0.215, 0.4305], [0.06, 0.04, 0.004]);

  bench(line,'fittingBench',[.338,.084,.368],fit.article,15/slipMetres,false);
  // A fin bank, refractory bell or paired gas receivers. Each service
  // train mates with the existing pipe below the dock.
  a.box(P.slate,[-.186,.104,-.349],[.211,.04,.143]);
  a.beam(P.mint,[-.175,.101,-.29],[-.175,.101,-.279],.011);
  if (engine === 'cold') {
    for (let i = 0; i < 6; i++) {
      const x = -.272+i*.031;
      a.box(P.cobalt,[x,.279,-.347],[.022,.31,.095]);
      a.box(P.frost,[x,.281,-.297],[.014,.263,.005]);
      a.box(P.ice,[x,.432,-.347],[.025,.012,.102]);
    }
    for (const y of [.152,.387]) a.beam(P.steel,[-.284,y,-.398],[-.09,y,-.398],.01);
  } else if (engine === 'hot') {
    a.drum(P.carbon,[-.186,.294,-.352],.061,.34,.058,12);
    for (let i = 0; i < 7; i++)
      a.drum(P.brass,[-.186,.158+i*.043,-.352],.069,.016,.069,14);
    a.drum(P.terra,[-.186,.511,-.372],.058,.096,.077,14);
    a.drum(P.pearl,[-.186,.564,-.372],.079,.01,.079,14);
    a.drum(P.joint,[-.186,.571,-.372],.066,.004,.066,14);
  } else if (engine === 'gas') {
    for (const s of sides) {
      const x = -.186+s*.052;
      a.drum(P.mint,[x,.224,-.354],.044,.2,.044);
      a.ball(P.frost,[x,.324,-.354],[.044,.036,.044]);
      for (let i = 0; i < 4; i++) a.drum(P.brass,[x,.155+i*.043,-.354],.048,.013,.048,12);
      a.beam(P.pearl,[x,.354,-.354],[-.186,.38,-.354],.012);
    }
  }
  if (level >= 2) {
    // Bulk medium plates run through the external feed wheels.
    a.box(P.cobalt,[.161,.221,-.376],[.223,.274,.097]);
    for (const s of sides) {
      const x = .161+s*.053;
      a.drum(P.steel,[x,.271,-.318],.028,.019,.028,10,axial);
      pulley(line,s < 0 ? 'feedA' : 'feedB',[x,.271,-.299],.049,.019,s*4,'medium');
      a.drum(P.frost,[x,.445,-.371],.042,.174,.042,12);
      a.drum(P.ochre,[x,.539,-.371],.044,.014,.044,12);
    }
    for (let i = 0; i < 5; i++)
      a.box(P.joint,[.161,.124+i*.018,-.324],[.189,.011,.007]);
  }
  if (level >= 3) {
    // A tall optical rail reaches across the front of the large slip.
    for (const s of sides) {
      const x = s*.231;
      a.box(P.carbon,[x,.329,.365],[.047,.49,.068]);
      a.box(P.frost,[x,.351,.365],[.052,.124,.076]);
      a.box(P.brass,[x,.537,.365],[.065,.047,.09]);
      a.beam(P.slate,[x,.296,.345],[x*.86,.559,.342],.01);
    }
    a.box(P.steel,[0,.594,.365],[.532,.04,.063]);
    a.box(P.ochre,[0,.618,.365],[.521,.008,.072]);
    for (let i = -4; i <= 4; i++) a.box(P.joint,[i*.055,.594,.399],[.017,.025,.005]);
    line.slide('upperGauge', () => {
      a.box(P.pearl,[-.1285,.549,.364],[.096,.05,.058]);
      a.drum(P.glass,[-.1285,.548,.326],.021,.018,.021,12,axial);
    }, 'large');
    a.lamp(P.red,[-.356,.889,-.37],[.012,.012,.012]);
  }
  return line;
}
