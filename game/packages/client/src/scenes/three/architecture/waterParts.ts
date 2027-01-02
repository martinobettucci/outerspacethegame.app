/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
import { paint as p, TAU, type XYZ } from '../atelier';
import { face, up, type WaterLine } from './waterDrive';

export const channelZ = -.06, mainZ = .115;
const vertical: XYZ = [Math.PI / 2, 0, 0];

/** The bridge is built on its centre line. The guides straddle the probe.
 * Only the immersed edge of the rake and the sampling tip enter the water. */
export function channel(line: WaterLine) {
  const a = line.kit, z = channelZ;
  a.box(p.carbon, [0, .447, z], [.9, .03, .194]);
  a.mark('water', () => a.as('detail', () =>
    a.box(p.glass, [0, .4785, z], [.86, .033, .162])));
  for (const side of [-1, 1]) {
    const rail = z + side * .091;
    a.box(p.pearl, [0, .49, rail], [.9, .06, .018]);
    a.mark('rail', () => a.box(p.brass, [0, .524, rail], [.9, .01, .024]));
    a.box(p.pearl, [.44 * side, .49, z], [.018, .06, .17]);
  }
  for (let i = 0; i < 5; i++) {
    // Reflections sit flush with the open surface, outside the sampling lane.
    const lane = z + [-.034, .041, -.041, .058, -.051][i]!;
    line.flow('channel-' + i, [-.397, .497, lane], [.397, .497, lane], .004, i / 5);
  }
  line.move('bridge', { kind: 'travel', low: [-.25, 0, 0], high: [.25, 0, 0] },
    (joint, pose) => joint.shift(pose.bridge, 0, 0), () => a.as('plant', () => {
      for (const s of [-1, 1]) {
        const rail = z + s * .091;
        a.box(p.carbon, [0, .538, rail], [.09, .018, .022]);
        a.box(p.ochre, [0, .549, rail], [.074, .005, .019]);
        for (const q of [-.03, .03]) a.beam(p.steel, [q, .543, rail], [0, .635, rail], .005);
        a.box(p.brass, [0, .597, z + .009 * s], [.016, .058, .006]);
      }
      a.box(p.frost, [0, .635, z], [.03, .022, .25]);
      a.box(p.pearl, [0, .66, -.04], [.045, .03, .05]);
      a.box(p.carbon, [0, .66, -.014], [.04, .02, .004]);
      a.lamp(p.amber, [0, .66, -.011], [.034, .014, .003]);
      // A narrow rake suspended on the upstream side.
      a.box(p.steel, [-.017, .564, z], [.006, .142, .005]);
      a.box(p.mint, [-.017, .497, z], [.006, .007, .063]);
    }));
  line.move('probe', { kind: 'travel', low: [-.25, -.03, 0], high: [.25, 0, 0] },
    (joint, pose) => joint.shift(pose.bridge, -.03 * pose.dip, 0), () => a.as('plant', () => {
      a.beam(p.steel, [0, .526, z], [0, .616, z], .004);
      a.drum(p.terra, [0, .525, z], .006, .01, .006, 8);
    }));
}

/** Two cooling heads on separate bosses. A blade begins at the tangent
 * of the hub and turns above the black backing, within the brass lip. */
export function condenser(line: WaterLine, cutaway = false) {
  const a = line.kit;
  a.box(p.joint, [.29, .097, .26], [.28, .026, .17]);
  if (cutaway) {
    for (const x of [.176, .404]) a.box(p.slate, [x, .147, .26], [.022, .074, .14]);
    for (let j = 0; j < 8; j++) {
      const z = .202 + .016 * j;
      a.beam(j % 2 ? p.brass : p.mint, [.187, .144, z], [.393, .144, z], .007);
    }
    for (let j = 0; j < 13; j++) a.box(p.steel, [.194 + j * .016, .147, .26], [.004, .074, .126]);
    line.flow('cooling', [.202, .146, .333], [.37, .146, .333], .008);
  } else {
    a.box(p.carbon, [.29, .146, .26], [.25, .075, .14]);
    for (let k = 0; k < 3; k++)
      a.box(p.steel, [.24, .128 + .02 * k, .331], [.11, .006, .01], [.5, 0, 0]);
    a.lamp(p.amber, [.365, .15, .331], [.07, .03, .006]);
  }
  a.box(p.pearl, [.29, .191, .26], [.27, .016, .16]);
  a.lamp(p.amber, [.416, .15, .26], [.006, .02, .09]);
  a.beam(p.brass, [.22, .125, mainZ], [.22, .125, .2], .012);
  for (const [i, x] of [.225, .355].entries()) {
    a.mark('lip-' + i, () => {
      a.drum(p.brass, [x, .21, .26], .058, .024, .054, 20);
      a.mark('backing-' + i, () => a.drum(p.black, [x, .2225, .26], .048, .003, .048, 20));
      a.mark('boss-' + i, () => a.drum(p.brass, [x, .229, .26], .015, .012));
      a.drum(p.carbon, [x, .236, .26], .007, .003, .007, 8);
    });
    const rpm = i ? -69 : 72;
    line.turn('fan-' + i, [x, .229, .26], up, -Math.PI, Math.PI,
      q => TAU * (q.seconds * rpm / 60 + q.phase + i / 12), () => a.as('plant', () => {
        for (let k = 0; k < 6; k++) {
          const yaw = k * TAU / 6;
          a.box(k ? p.frost : p.ochre, [x + .03 * Math.cos(yaw), .229, .26 - .03 * Math.sin(yaw)],
            [.03, .004, .011], [0, yaw, 0]);
        }
      }));
  }
}

/** A second pass through the inlet, on the heavy line only. */
export function returnBend(line: WaterLine) {
  const a = line.kit;
  a.mark('heavy-return', () => {
    for (const x of [-.078, .006]) {
      a.beam(p.steel, [x, .125, mainZ], [x, .125, .163], .01);
      a.beam(p.brass, [x, .125, .163], [x, .311, .163], .011);
      for (const y of [.158, .298]) a.drum(p.terra, [x, y, .163], .014, .012, .014, 10);
    }
    a.hoop(p.brass, [-.036, .311, .163], .042, .011, [0, 0, 0], false, Math.PI);
  });
  line.flow('return-up', [-.078, .176, .178], [-.078, .284, .178], .007);
  line.flow('return-down', [.006, .284, .178], [.006, .176, .178], .007, .5);
}

/** A protected pressure gauge. Its pointer reads the pressure, never stock. */
export function dial(line: WaterLine, id: string, centre: XYZ, r: number, meter = false) {
  const a = line.kit, [x, y, z] = centre;
  a.drum(p.brass, [x, y, z - .007], r + .004, .01, r + .004, 18, vertical);
  a.drum(p.black, [x, y, z - .002], r, .004, r, 18, vertical);
  for (let k = -3; k <= 3; k++) {
    const t = k * Math.PI / 10;
    a.box(k < 3 ? p.ice : p.terra, [x - r * .84 * Math.sin(t), y + r * .84 * Math.cos(t), z + .001],
      [.002, r * .18, .002], [0, 0, t]);
  }
  const span = Math.PI * 5 / 18;
  line.turn(id, centre, face, -span, span, q => span * (1 - 2 * (meter ? q.draw * q.pressure : q.gauge)),
    () => a.box(p.amber, [x, y + r * .285, z + .003], [.0035, r * .75, .002]));
  a.drum(p.steel, [x, y, z + .0055], .004, .003, .004, 8, vertical);
}
