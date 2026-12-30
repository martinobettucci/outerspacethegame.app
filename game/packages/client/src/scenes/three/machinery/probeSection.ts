/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
import { paint as p, rad, type Atelier, type XYZ } from '../atelier';
import { flightCycles as drive, FlightLine, rail } from '../architecture/flightCycles';
import { face } from '../architecture/motionPlan';
import { factory, flightDesk } from './factoryStation';
import { across, towards } from './sectionDetails';

/** The engineering fixture stays bolted to the floor. The two higher
 * stations test an optic and an anchoring connector independently. */
function probeBench(level: number, a: Atelier) {
  const line = new FlightLine(a, level);
  flightDesk(line, 'padDesk', [-.304, .084, .368]);
  const z = .084, y = .323;
  line.fixed('captive', () => {
    a.box(p.carbon, [0, .107, z], [.372, .046, .362]);
    for (const sign of [-1, 1]) {
      a.box(p.frost, [.151 * sign, .136, z], [.041, .012, .35]);
      for (const k of [-1, 1]) {
        a.beam(p.ochre, [sign * .151, .146, z + k * .142], [sign * .076, .268, z + k * .066], .014);
        a.drum(p.slate, [sign * .151, .147, z + k * .142], .024, .012);
      }
    }
    a.drum(p.steel, [0, .193, z], .116, .126, .088, 12);
    a.drum(p.joint, [0, .26, z], .108, .018, .108, 12);
    a.hoop(p.ochre, [0, .271, z], .093, .01);
    a.drum(p.brass, [0, .285, z], .078, .032, .075);
    a.drum(p.pearl, [0, .351, z], .077, .103, .077, 8);
    a.drum(p.cobalt, [0, .412, z], .081, .02, .081, 8);
    a.drum(p.frost, [0, .448, z], .066, .052, .037, 8);
    a.drum(p.joint, [0, .479, z], .031, .01, .031, 8);
    a.drum(p.steel, [0, .358, z + .08], .033, .027, .031, 16, towards);
    a.drum(p.glass, [0, .358, z + .095], .024, .005, .024, 16, towards);
    a.lamp(p.ice, [.008, .366, z + .098], [.01, .005, .002]);
    for (const s of [-1, 1]) {
      a.drum(p.carbon, [s * .093, y, z], .019, .042, .019, 10, across);
      a.box(p.ochre, [s * .05, .228, z + .097], [.022, .093, .026]);
      a.lamp(p.amber, [s * .05, .21, z + .111], [.015, .034, .003]);
    }
  });
  for (const side of [-1, 1]) {
    const pivot: XYZ = [side * .14, y, z], tilt = rad(29);
    line.turn('hinges/panel-' + side, pivot, face, side < 0 ? -tilt : 0, side > 0 ? tilt : 0, q => side * tilt * drive.wing(q), () => {
      a.drum(p.brass, pivot, .025, .112, .025, 12, towards);
      a.box(p.steel, [side * .278, y, z], [.246, .016, .195]);
      for (const k of [-1, 1]) {
        a.box(p.frost, [side * .28, y, z + k * .101], [.264, .022, .009]);
        a.box(p.ochre, [side * .407, y, z + k * .052], [.012, .022, .102]);
        for (let j = 0; j < 5; j++) {
          const x = side * (.186 + j * .047);
          a.box(j % 2 ? p.glass : p.cobalt, [x, y + .011, z + k * .049], [.043, .006, .088]);
          a.box(p.brass, [x, y + .015, z + k * .049], [.003, .002, .088]);
        }
      }
      a.lamp(p.blue, [side * .407, y + .014, z], [.011, .006, .04]);
    });
  }
  if (level >= 2) {
    // The test barrel and screen stay on opposite ends of the optical axis.
    line.fixed('lensRail', () => {
      for (const side of [-1, 1]) {
        const x = .19 * side;
        a.box(p.slate, [x, .11, -.275], [.113, .052, .2]);
        a.box(p.mint, [x, .286, -.275], [.073, .3, .083]);
        a.beam(p.steel, [x, .138, -.36], [x, .328, -.31], .012);
        a.box(p.frost, [x, .466, -.275], [.104, .06, .146]);
        a.box(p.joint, [x, .551, -.275], [.02, .11, .131]);
        a.drum(p.cobalt, [x, .56, -.275], .073, .048, .073, 16, across);
        a.hoop(p.brass, [x - side * .024, .56, -.275], .063, .007, [0, Math.PI / 2, 0]);
        a.drum(p.glass, [x - side * .027, .56, -.275], .054, .009, .054, 16, across);
      }
      for (const d of [-1, 1]) a.drum(p.steel, [0, .461, -.275 + d * .052], .012, .31, .012, 8, across);
      a.box(p.carbon, [0, .429, -.275], [.325, .029, .15]);
      for (let i = -5; i <= 5; i++) a.box(p.pearl, [.022 * i, .43, -.198], [.006, .016, .005]);
    });
    rail(line, 'lensRail/lens', [.16, 0, 0], drive.lens, () => {
      a.box(p.ochre, [-.08, .483, -.275], [.064, .02, .14]);
      a.box(p.frost, [-.08, .507, -.275], [.026, .028, .063]);
      a.drum(p.joint, [-.08, .56, -.275], .059, .029, .059, 16, across);
      a.drum(p.blue, [-.08, .56, -.275], .047, .032, .047, 16, across);
      a.lamp(p.ice, [-.08, .493, -.204], [.03, .011, .004]);
    });
  }
  if (level >= 3) {
    // The anchorage is tested dry. A jaw stops at the outer cheeks.
    const x = .338, z = -.204;
    line.fixed('tankLock', () => {
      a.box(p.joint, [x, .109, z], [.183, .05, .286]);
      for (const s of [-1, 1]) {
        a.drum(p.carbon, [x + s * .06, .383, z], .029, .498, .029, 10);
        a.drum(p.terra, [x + s * .06, .435, z], .035, .249, .035, 10);
        for (const y of [.304, .566]) a.drum(p.frost, [x + s * .06, y, z], .038, .016);
      }
      a.box(p.steel, [x, .65, z], [.185, .038, .21]);
      a.drum(p.brass, [x, .721, z], .034, .104, .034, 12, towards);
      a.drum(p.joint, [x, .721, z + .062], .038, .021, .038, 12, towards);
      a.drum(p.mint, [x, .721, z + .076], .021, .007, .021, 12, towards);
      a.box(p.brass, [x, .68, z], [.042, .024, .042]);
    });
    for (const s of [-1, 1]) rail(line, 'tankLock/jaw-' + s, [-s * .025, 0, 0], drive.jaws, () => {
      a.box(p.ochre, [x + s * .08, .715, z], [.031, .092, .081]);
      a.box(p.frost, [x + s * .075, .77, z], [.05, .018, .081]);
      a.lamp(p.amber, [x + s * .08, .72, z + .041], [.012, .057, .003]);
    });
  }
  return line;
}
export const createProbeBench = factory('probe_pad', probeBench);
