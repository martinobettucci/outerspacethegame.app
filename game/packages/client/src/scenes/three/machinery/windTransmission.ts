/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
import { paint as p, rad, TAU, type XYZ } from '../atelier';
import { face, up } from '../architecture/motionPlan';
import type { ProductionLine } from '../architecture/stroke';
import { cell, towards } from './sectionDetails';
import { sleepers } from './serviceStation';

const inlet = -.22, outlet = -.028, axis = .454, gearY = .598;
const slope = Math.atan2(axis - gearY, outlet - inlet);
const turn = Math.PI, sides = [-1, 1];
type Wind = { yaw: { y: number }; shaft: { z: number }; pitch: { x: number } };

/** A lantern pinion. The two rows of pins share a plane, but their
 * carrying flanges are on opposite sides. Twenty pins take ten past
 * the pitch point twice per input turn, in the opposite direction. */
function gears(line: ProductionLine, wind: Wind) {
  const a = line.kit;
  line.fixed('gears', () => {
    a.box(p.slate, [-.12, .21, -.076], [.641, .031, .475]);
    for (const [x, axis] of [[inlet, gearY], [outlet, .454]] as const) {
      a.box(p.steel, [x, (axis + .225) / 2, -.294], [.113, axis - .225, .077]);
      a.drum(p.brass, [x, axis, -.294], .067, .084, .067, 20, towards);
      a.drum(p.carbon, [x, axis, -.256], .049, .016, .049, 16, towards);
    }
    for (const s of sides) {
      a.box(p.ochre, [-.12, .257, -.167 + s * .095], [.59, .061, .018]);
      a.box(p.steel, [-.12, .238, -.167 + s * .095], [.62, .023, .03]);
    }
    // A cut casting wraps the back of the large gear.
    for (let k = 0; k <= 10; k++) {
      const t = (k - 5) * TAU / 24;
      a.box(k % 2 ? p.steel : p.slate, [inlet - .197 * Math.cos(t), gearY + .197 * Math.sin(t), -.224],
        [.018, .052, .211], [0, 0, -t]);
    }
  });
  for (const high of [false, true]) {
    const x = high ? outlet : inlet, count = high ? 10 : 20, r = high ? .08 : .16;
    const plate = high ? -.095 : -.202, id = high ? 'gears/fast' : 'gears/slow';
    const axis = high ? .454 : gearY;
    const pivot: XYZ = [x, axis, -.148];
    line.turn(id, pivot, face, -turn, turn, () => (high ? -2 : 1) * wind.shaft.z, () => {
      a.drum(p.steel, [x, axis, -.248 + (high ? .25 : .178) / 2], .03, high ? .25 : .178, .03, 16, towards);
      a.drum(p.slate, [x, axis, plate], r + .014, .019, r + .014, 32, towards);
      a.drum(p.brass, [x, axis, plate + .014], r - .023, .009, r - .023, 24, towards);
      a.drum(p.joint, [x, axis, plate + .02], r - .033, .003, r - .033, 24, towards);
      for (let i = 0; i < count; i++) {
        const t = TAU * (i + (high ? .5 : 0)) / count + (high ? 3 * slope : 0), c = Math.cos(t), s = Math.sin(t);
        const u = x + r * c, v = axis + r * s;
        a.drum(i ? high ? p.pearl : p.ochre : p.terra, [u, v, -.1485], .0123, .088, .0123, 12, towards);
        if (i % 2 === 0) a.box(p.frost, [x + r * .48 * c, axis + r * .48 * s, plate + .025],
          [r * .63, .014, .009], [0, 0, t]);
      }
    });
  }
}

function brake(line: ProductionLine, wind: Wind) {
  const a = line.kit, x = inlet, y = gearY, z = -.041;
  line.turn('brake/disc', [x, y, z], face, -turn, turn, () => wind.shaft.z, () => {
    a.drum(p.steel, [x, y, .0265], .03, .193, .03, 16, towards);
    a.drum(p.carbon, [x, y, z], .123, .022, .123, 28, towards);
    a.drum(p.frost, [x, y, z + .012], .117, .002, .117, 28, towards);
    a.drum(p.brass, [x, y, z + .019], .08, .012, .08, 24, towards);
    a.drum(p.slate, [x, y, z + .029], .065, .01, .065, 16, towards);
    for (let k = 0; k < 16; k++) {
      const t = TAU * k / 16;
      a.drum(k ? p.joint : p.terra, [x + .099 * Math.cos(t), y + .099 * Math.sin(t), z + .015],
        .007, .005, .007, 8, towards);
    }
    a.box(p.pearl, [x, y + .048, z + .037], [.012, .03, .008]);
  });
  line.fixed('brake', () => {
    // The pair of pads clears the faces of the running disc. At zero
    // output the whole transmission is latched at its last angle.
    a.box(p.slate, [x, .343, z], [.131, .235, .066]);
    for (const s of sides) {
      a.box(p.terra, [x, .489, z + .0005 + s * .037], [.117, .061, .022]);
      a.box(p.steel, [x, .506, z + .0005 + s * .055], [.097, .015, .013]);
    }
    a.box(p.steel, [x, .403, .148], [.038, .356, .045]);
    a.drum(p.ochre, [x, y, .148], .056, .05, .056, 16, towards);
    a.drum(p.carbon, [x, y, .182], .043, .02, .043, 12, towards);
    for (const s of sides) a.beam(p.steel, [x, .556, .148], [x + .082 * s, .226, .148], .012);
  });
}

function steering(line: ProductionLine, wind: Wind) {
  const a = line.kit, x = inlet, z = -.053;
  line.fixed('yaw', () => {
    a.drum(p.slate, [x, .103, z], .219, .038, .203, 32);
    a.drum(p.brass, [x, .126, z], .204, .008, .204, 32);
    a.drum(p.frost, [x, .186, z], .204, .017, .204, 32);
    for (const u of [.142, .393]) for (const v of [-.3, .114])
      a.box(p.slate, [u, .141, v], [.06, .114, .071]);
    a.box(p.steel, [.294, .213, -.096], [.269, .03, .49]);
    for (let k = 0; k < 8; k++) {
      const v = -.302 + k * .051;
      a.box(p.ochre, [.428, .217, v], [.006, .013, .029]);
      a.box(p.steel, [.176, .175, v], [.069, .01, .021]);
    }
    for (const u of [.276, .367]) {
      a.beam(p.brass, [u, .145, -.299], [u, .145, .116], .016);
      for (let i = 0; i < 7; i++) a.drum(p.slate, [u, .145, -.24 + .043 * i], .021, .012, .021, 10, towards);
      a.beam(p.steel, [u, .145, -.299], [u, .194, -.299], .017);
      a.beam(p.steel, [u, .145, .116], [u, .193, .116], .017);
    }
  });
  line.turn('yaw/ring', [x, .154, z], up, -turn, turn, () => wind.yaw.y, () => {
    a.drum(p.carbon, [x, .15375, z], .196, .0475, .196, 32);
    for (let i = 0; i < 32; i++) {
      const t = TAU * i / 32;
      a.box(i ? p.steel : p.terra, [x + .2 * Math.sin(t), .155, z + .2 * Math.cos(t)],
        [.025, .039, .014], [0, t, 0]);
    }
    a.lamp(p.amber, [x, .153, z + .209], [.021, .025, .004]);
  });
  const rig: XYZ = [x, .251, .264];
  line.fixed('pitch', () => {
    a.box(p.steel, [x, .153, .221], [.093, .138, .027]);
    a.drum(p.carbon, [x, .251, .242], .107, .023, .107, 24, towards);
    for (let k = 0; k <= 10; k++) {
      const t = k * turn / 20;
      a.box(k === 8 ? p.terra : p.pearl, [x + .094 * Math.sin(t), .251 + .094 * Math.cos(t), .255],
        [.006, .015, .003], [0, 0, -t]);
    }
  });
  line.turn('pitch/lever', rig, face, -rad(72), -rad(9), () => -wind.pitch.x, () => {
    a.drum(p.brass, rig, .021, .021, .021, 12, towards);
    a.box(p.ochre, [x, .294, .265], [.017, .087, .013]);
    a.drum(p.terra, [x, .331, .277], .014, .016, .014, 10, towards);
  });
}

function alternator(line: ProductionLine, wind: Wind) {
  const a = line.kit, x = outlet, y = axis, z = .094;
  line.turn('alternator/magnets', [x, y, z], face, -turn, turn, () => -2 * wind.shaft.z, () => {
    a.drum(p.steel, [x, y, .105], .03, .206, .03, 16, towards);
    a.drum(p.joint, [x, y, z], .081, .161, .081, 24, towards);
    a.drum(p.frost, [x, y, .178], .072, .009, .072, 20, towards);
    for (let i = 0; i < 8; i++) {
      const t = TAU * i / 8;
      a.box(i % 2 ? p.cobalt : p.terra, [x + .084 * Math.cos(t), y + .084 * Math.sin(t), z],
        [.016, .049, .153], [0, 0, t]);
      a.drum(p.slate, [x + .052 * Math.cos(t), y + .052 * Math.sin(t), .186], .01, .01, .01, 8, towards);
    }
    a.box(p.ochre, [x, y, .215], [.055, .019, .014]);
  });
  line.fixed('alternator', () => {
    // Copper windings sit outside the swept radius of the pole pieces.
    for (let j = 0; j < 12; j++) {
      const t = TAU * j / 12, c = Math.cos(t), s = Math.sin(t);
      if (j >= 1 && j <= 4) {
        for (const end of sides) a.box(p.steel, [x + .143 * c, y + .143 * s, z + .091 * end],
          [.021, .075, .016], [0, 0, t]);
      } else a.box(p.slate, [x + .143 * c, y + .143 * s, z], [.021, .075, .199], [0, 0, t]);
      a.box(p.steel, [x + .119 * c, y + .119 * s, z], [.029, .026, .188], [0, 0, t]);
      for (let i = 0; i < 7; i++)
        a.box(i % 2 ? p.ochre : p.brass, [x + .119 * c, y + .119 * s, z + .026 * (i - 3)],
          [.035, .047, .021], [0, 0, t]);
      a.box(p.brass, [x + .119 * c, y + .119 * s, .188], [.034, .046, .006], [0, 0, t]);
      if (j % 3 === 0) a.lamp(p.ice, [x + .142 * c, y + .142 * s, .195], [.012, .025, .004], [0, 0, t]);
    }
    for (const s of sides) {
      a.box(p.steel, [x + s * .067, .277, z], [.031, .109, .147]);
      a.box(p.terra, [x + s * .067, .227, z], [.066, .013, .149]);
    }
    a.beam(p.brass, [.104, .409, z], [.228, .409, z], .017);
    a.beam(p.steel, [.228, .409, z], [.228, .241, z], .017);
  });
}

function cooling(line: ProductionLine, wind: Wind) {
  const a = line.kit, x = .313, z = -.203;
  line.fixed('radiator', () => {
    for (const s of sides) a.box(p.steel, [x + s * .099, .443, z], [.023, .43, .146]);
    for (let k = 0; k < 23; k++) a.box(k % 3 ? p.frost : p.cobalt, [x, .258 + .017 * k, z], [.188, .009, .133]);
    for (const y of [.247, .657]) {
      a.box(p.slate, [x, y, z], [.209, .033, .164]);
      a.beam(p.brass, [x - .1, y, z], [.145, y, z], .014);
    }
    a.beam(p.steel, [.145, .657, z], [.145, .478, z], .017);
    a.beam(p.brass, [.145, .478, z], [.145, .478, .083], .018);
    a.drum(p.carbon, [x, .428, -.114], .089, .046, .089, 24, towards);
    for (const s of sides) {
      a.box(p.ochre, [x + .091 * s, .428, -.081], [.008, .19, .021]);
      a.box(p.steel, [x, .428 + .091 * s, -.081], [.178, .008, .021]);
    }
    a.beam(p.cobalt, [.145, .247, z], [.145, .247, .067], .014);
    a.beam(p.steel, [.145, .247, .067], [.145, .395, .067], .014);
  });
  const hub: XYZ = [x, .428, -.082];
  line.turn('radiator/fan', hub, face, -turn, turn, () => 2 * wind.shaft.z, () => {
    a.drum(p.brass, hub, .019, .018, .019, 12, towards);
    for (let k = 0; k < 7; k++) {
      const t = TAU * k / 7;
      a.box(k ? p.mint : p.terra, [x + .048 * Math.cos(t), .428 + .048 * Math.sin(t), hub[2]],
        [.063, .021, .011], [0, 0, t + .21]);
    }
  });
  line.flow('radiator', [.145, .27, .088], [.145, .345, .088], .008);
}

function output(line: ProductionLine) {
  const a = line.kit;
  line.fixed('cartridges', () => {
    a.box(p.steel, [.257, .122, .303], [.357, .076, .208]);
    a.box(p.carbon, [.257, .164, .303], [.363, .009, .213]);
    for (const side of sides) for (const j of sides) {
      a.box(p.frost, [.257 + .167 * j, .235, .303 + .097 * side], [.017, .142, .017]);
      a.box(p.terra, [.257 + .167 * j, .307, .303 + .097 * side], [.021, .018, .021]);
    }
    for (const j of sides) a.box(p.ochre, [.257 + .167 * j, .307, .303], [.016, .009, .189]);
    for (let i = -2; i <= 2; i++) for (const j of sides) cell(a, [.257 + .062 * i, .1685, .303 + .041 * j]);
    a.box(p.glass, [.257, .136, .411], [.306, .031, .009]);
    a.beam(p.brass, [.228, .213, .145], [.228, .213, .201], .018);
  });
  line.flow('cartridges', [.111, .136, .426], [.404, .136, .426], .017);
  if (line.level < 3) return;
  line.fixed('rectifier', () => {
    for (const x of [.196, .391]) {
      a.box(p.steel, [x, .495, .046], [.024, .534, .048]);
      a.box(p.ochre, [x, .737, .038], [.029, .015, .145]);
      a.beam(p.brass, [x, .669, .099], [x, .303, .099], .011);
    }
    a.box(p.slate, [.293, .674, .073], [.221, .047, .167]);
    a.box(p.frost, [.293, .809, .073], [.237, .014, .15]);
    for (let j = 0; j < 3; j++) {
      const x = .219 + .073 * j;
      a.drum(p.carbon, [x, .75, .07], .029, .105, .029, 12);
      for (let i = 0; i < 6; i++) a.drum(i % 2 ? p.terra : p.ochre, [x, .709 + .016 * i, .07], .036, .01, .036, 10);
      a.lamp(p.amber, [x, .674, .159], [.036, .014, .006]);
    }
    a.beam(p.brass, [.196, .303, .099], [.228, .303, .099], .014);
    a.beam(p.brass, [.391, .303, .099], [.391, .25, .099], .017);
  });
  line.flow('rectifier', [.391, .639, .116], [.391, .35, .116], .009);
}

export function transmission(line: ProductionLine, wind: Wind) {
  sleepers(line.kit, -.386, .42);
  steering(line, wind);
  gears(line, wind);
  brake(line, wind);
  alternator(line, wind);
  if (line.level >= 2) cooling(line, wind);
  output(line);
}
