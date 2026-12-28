/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
import { paint as p, type Atelier, type XYZ } from '../atelier';
import { stroke, type Knot, type ProcessPose, type ProductionLine, type Track } from './stroke';
import { ease } from './motionPlan';

const start = -.245, lane = .37, floor = .144;
export const outlets = [.145, .325] as const;
const distance = [.39, .57] as const;
const front: XYZ = [Math.PI / 2, 0, 0];

/** One or two successive calls. Add holds to the load at exactly the
 * same knots as the chassis, so easing can never slip it off the bed. */
function runs(twin: boolean, points: (x: number) => Knot[]): Track {
  const keys: Knot[] = points(distance[0]);
  if (twin) for (const [t, ...pose] of points(distance[1]).slice(1))
    keys.push([16 + t, ...pose]);
  return { keys };
}
export const truckPath = (twin: boolean) => runs(twin, x => [
  [0, 0, 0, 0], [3, 0, 0, 0], [8, x, 0, 0], [12, x, 0, 0], [15.5, 0, 0, 0], [16, 0, 0, 0],
]);
export const loadPath = (twin: boolean): Track => ({
  ...runs(twin, x => [
    [0, 0, 0, 0, 0], [3, 0, 0, 0, 0], [8, x, 0, 0, 0], [9.6, x, 0, 0, 0],
    [10.8, x, 0, 0, 1], [12, x, 0, 0, 1], [15.5, 0, 0, 0, 1], [16, 0, 0, 0, 0],
  ]), anchor: [start, floor, lane],
});
export function gate(i: number, twin: boolean): Track {
  const d = 16 * i;
  return { keys: [[0, 0, 0, 0], [8.4+d, 0, 0, 0], [9.3+d, .039, 0, 0],
    [11+d, .039, 0, 0], [11.8+d, 0, 0, 0], [twin ? 32 : 16, 0, 0, 0]] };
}

export const coupling: Track = { keys: [
  [0, 0, 0, 0], [8.2, 0, 0, 0], [9.3, 0, -.032, 0], [11, 0, -.032, 0], [11.8, 0, 0, 0], [16, 0, 0, 0],
] };

function cradle(a: Atelier, close: boolean) {
  // The truck reverses under the outlet. Rail faces are tangent to the tyres.
  for (const side of [-1, 1]) {
    const z = lane + side * .04;
    a.box(p.steel, [-.012, .088, z], [.856, .008, .016]);
    for (const x of [-.426, .401]) a.box(p.ochre, [x, .1, z], [.017, .016, .018]);
    for (const x of [-.426, -.157]) {
      a.box(p.steel, [x, .155, lane + side * .074], [.013, .142, .013]);
      a.box(p.ochre, [x, .125, lane + side * .074], [.014, .02, .014]);
    }
  }
  a.box(p.carbon, [-.292, .225, lane], [.294, .015, .169]);
  for (let k = 0; k < 8; k++)
    a.box(k % 2 ? p.frost : p.ochre, [-.415 + .035 * k, .225, .456], [.031, .014, .005]);
  for (const x of [-.409, -.18]) a.lamp(p.ice, [x, .215, lane], [.026, .004, .12]);
  // The near roof is open on the bench, with lifting eyes and exposed ribs.
  for (let k = 0; k < 5; k++) {
    const x = -.418 + .062 * k;
    a.box(p.steel, [x, .236, lane], [.012, .008, .164]);
    if (close) for (const z of [.302, .438]) a.drum(p.brass, [x, .243, z], .004, .006, .004, 6);
  }
  if (!close) a.box(p.terra, [-.295, .244, lane], [.278, .008, .162]);
}

function truck(line: ProductionLine, twin: boolean, gas: boolean) {
  const a = line.kit, track = truckPath(twin);
  line.travel('truck/chassis', track, () => {
    a.box(p.carbon, [start - .045, .12, lane], [.225, .032, .061]);
    a.box(p.ochre, [start - .115, .16, lane], [.069, .048, .086]);
    a.box(p.glass, [start - .12, .176, lane], [.062, .021, .089]);
    a.box(p.terra, [start - .115, .19, lane], [.071, .007, .09]);
    a.box(p.steel, [start - .15, .143, lane], [.014, .021, .096]);
    for (const s of [-1, 1]) {
      a.lamp(p.ice, [start - .158, .147, lane + .032 * s], [.003, .008, .015]);
      a.lamp(p.red, [start + .072, .141, lane + .04 * s], [.004, .007, .015]);
    }
    a.box(p.slate, [start, .14, lane], [.144, .008, .107]);
    if (gas) {
      a.beam(p.frost, [start - .065, .17, lane], [start + .065, .17, lane], .026, .026, false, 16);
      for (const x of [-.049, .049])
        a.beam(p.brass, [start + x - .004, .17, lane], [start + x + .004, .17, lane], .026, .026, false, 12);
      a.drum(p.carbon, [start, .199, lane], .015, .016, .015, 12);
    } else {
      for (const s of [-1, 1]) {
        a.box(p.terra, [start + .067 * s, .16, lane], [.01, .032, .1]);
        a.box(p.ochre, [start, .155, lane + .049 * s], [.125, .022, .007]);
        for (let j = -2; j <= 2; j++)
          a.box(p.steel, [start + j * .025, .155, lane + .053 * s], [.004, .022, .003]);
      }
    }
  });
  for (const dx of [-.12, -.038, .04]) {
    const x = start + dx;
    line.tyre('truck/axle' + dx, [x, .112, lane], .02, track, () => {
      for (const side of [-1, 1]) {
        // The axle ends seat against the two faces of the chassis.
        a.drum(p.steel, [x, .112, lane + side * .03175], .005, .0025, .005, 8, front);
        a.drum(p.black, [x, .112, lane + side * .04], .02, .014, .02, 12, front);
        a.drum(p.brass, [x, .112, lane + side * .048], .011, .004, .011, 8, front);
        a.box(p.pearl, [x, .118, lane + side * .051], [.004, .01, .003]);
      }
    });
  }
}

export function oreStream(i: number, twin: boolean): Track {
  const d = i * 16, x = outlets[i]!;
  return { flow: true, anchor: [x, .208, lane], keys: [[0, 0, 0, 0, 0],
      [9.4+d, 0, 0, 0, 0], [9.6+d, 0, 0, 0, 1], [10.6+d, 0, 0, 0, 1],
      [10.9+d, 0, 0, 0, 0], [twin ? 32 : 16, 0, 0, 0, 0]] };
}

/** Crushed granules fall inside the loading mouth. The visible charge
 * builds upwards on the bed and disappears under the terminal cover. */
export function oreBay(line: ProductionLine, colour: number, close: boolean) {
  const a = line.kit, twin = line.level > 1;
  line.fixed('truck', () => cradle(a, close));
  truck(line, twin, false);
  line.travel('truck/charge', loadPath(twin), () => a.as('detail', () => {
    a.drum(colour, [start, floor + .0105, lane], .037, .021, .014, 7);
    for (const s of [-1, 1]) a.drum(colour, [start + .033 * s, floor + .008, lane], .019, .016, .009, 5);
  }));
  outlets.slice(0, twin ? 2 : 1).forEach((x, i) => {
    const id = i === 0 ? 'hopper' : 'split';
    line.fixed(id, () => {
      a.beam(p.steel, [x, .25, .284], [x, .25, lane], .02, .02, false, 12);
      a.drum(p.brass, [x, .234, lane], .02, .022, .02, 10);
      for (const s of [-1, 1]) a.box(p.frost, [x + .019, .216, lane + .024 * s], [.09, .016, .006]);
    });
    line.travel(id + '/slide', gate(i, twin), () => {
      a.box(p.terra, [x, .216, lane], [.036, .01, .04]);
      a.lamp(p.amber, [x, .216, lane + .02], [.03, .006, .002]);
    });
    line.travel(id + '/stream', oreStream(i, twin),
    () => a.as('detail', () => a.drum(colour, [x, .189, lane], .009, .038, .013, 6)));
  });
}

// Only the sealed interval may show flow in the last pipe or in
// the small window on the coupling itself.
export const gasDraw = (q: ProcessPose) => ease((q.time % 16 - 9.3) * 5) * ease((11 - q.time % 16) * 5);

export function gasBay(line: ProductionLine, close: boolean) {
  const a = line.kit, x = outlets[0];
  line.fixed('truck', () => cradle(a, close));
  truck(line, false, true);
  line.fixed('coupler', () => {
    for (const side of [-1, 1]) {
      a.box(p.steel, [x + .078 * side, .205, .282], [.022, .242, .028]);
      a.box(p.ochre, [x + .078 * side, .301, .325], [.022, .018, .112]);
      a.box(p.frost, [x + .019 * side, .286, lane], [.006, .054, .038]);
    }
    a.box(p.carbon, [x, .323, lane], [.192, .032, .048]);
    a.beam(p.brass, [x, .33, .244], [x, .33, lane], .012);
    a.box(p.glass, [x, .322, lane + .025], [.12, .022, .004]);
  });
  const root = .307, tip = .305;
  line.move('coupler/hose', { kind: 'column', floor: .273, track: coupling },
    (joint,q) => joint.stretch(1, root, 1 - stroke(coupling,q.time).y / (root-tip)),
    () => a.drum(p.mint, [x,(root+tip)/2,lane], .008,root-tip,.008,12));
  line.travel('coupler/nozzle', coupling, () => {
    a.drum(p.steel, [x, .275, lane], .01, .06, .01, 12);
    a.drum(p.terra, [x, .243, lane], .014, .008, .014, 12);
  });
  line.flow('coupler', [x - .056, .322, .403], [x + .056, .322, .403], .009, 0, gasDraw);
}
