/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
import { paint as p, TAU, type Atelier } from '../atelier';
import { flightCycles as drive, FlightLine, rail } from '../architecture/flightCycles';
import { up } from '../architecture/motionPlan';
import { factory, flightDesk } from './factoryStation';
import { across, towards } from './sectionDetails';

/** A bearing table and transmitter, with no markers for contacts.
 * The two extensions increase the range of the same aiming service. */
function guidance(level: number, a: Atelier) {
  const line = new FlightLine(a, level);
  flightDesk(line, 'aimDesk', [.217, .084, .367]);
  const x = -.12, z = .086;
  line.fixed('aimRule', () => {
    a.drum(p.slate, [x, .115, z], .232, .062, .191, 8);
    a.drum(p.cobalt, [x, .173, z], .163, .054, .187, 8);
    for (let i = 0; i < 8; i++) {
      const t = TAU * i / 8;
      a.box(p.frost, [x + .181 * Math.sin(t), .165, z + .181 * Math.cos(t)], [.105, .062, .022], [0, t, 0]);
      a.lamp(p.blue, [x + .195 * Math.sin(t), .164, z + .195 * Math.cos(t)], [.081, .012, .006], [0, t, 0]);
    }
    a.drum(p.joint, [x, .209, z], .266, .026, .266, 24);
    a.drum(p.glass, [x, .224, z], .251, .004, .251, 32);
    for (const r of [.084, .135, .19, .254]) a.hoop(p.brass, [x, .227, z], r, .003);
    for (let i = 0; i < 48; i++) {
      const t = TAU * i / 48;
      a.box(i % 6 ? p.frost : p.amber, [x + .222 * Math.sin(t), .228, z + .222 * Math.cos(t)],
        [i % 6 ? .005 : .012, .003, i % 6 ? .021 : .041], [0, t, 0]);
    }
    a.drum(p.steel, [x, .235, z], .05, .018, .05, 16);
  });
  line.turn('aimRule/needle', [x, .244, z], up, -.55, .55, drive.sight, () => {
    a.drum(p.brass, [x, .257, z], .042, .026, .042, 16);
    a.box(p.ochre, [x, .273, z + .037], [.031, .016, .376]);
    a.box(p.pearl, [x, .285, z + .124], [.009, .008, .193]);
    a.box(p.terra, [x, .274, z - .143], [.064, .034, .057]);
    for (const s of [-1, 1]) {
      a.box(p.ochre, [x + s * .016, .273, z + .205], [.018, .015, .068], [0, -s * .58, 0]);
      a.lamp(p.ice, [x + s * .024, .297, z - .143], [.008, .013, .039]);
    }
    a.drum(p.carbon, [x, .295, z], .031, .028, .031, 12);
    a.drum(p.amber, [x, .312, z], .018, .006);
  });

  const u = .297;
  line.fixed('aimFeed', () => {
    a.box(p.carbon, [u, .103, -.005], [.207, .038, .269]);
    a.box(p.slate, [u, .232, -.004], [.162, .229, .18]);
    for (let i = 0; i < 5; i++) {
      const h = .149 + .042 * i;
      a.box(p.frost, [u, h, .09], [.171, .038, .029]);
      a.box(p.joint, [u, h, .106], [.111, .018, .009]);
      a.lamp(i % 2 ? p.amber : p.ice, [u + .056, h, .107], [.021, .016, .009]);
      a.box(p.carbon, [u + .084, h, 0], [.014, .02, .129]);
    }
    a.box(p.terra, [u, .358, 0], [.183, .022, .207]);
    a.drum(p.steel, [u, .39, 0], .071, .044, .05);
    for (const s of [-1, 1]) {
      a.beam(p.brass, [u, .402, s * .018], [u, .513, s * .061], .009);
      a.ball(p.ochre, [u, .513, s * .061], [.019, .019, .019]);
    }
  });
  if (level >= 2) {
    line.fixed('baseline', () => {
      for (const s of [-1, 1]) {
        const u = s * .343;
        a.box(p.ochre, [u, .099, -.318], [.142, .03, .17]);
        for (const k of [-1, 1]) {
          a.beam(p.carbon, [u + k * .049, .114, -.339], [u + k * .032, .457, -.31], .016, .012);
          a.beam(p.steel, [u + k * .049, .114, -.266], [u + k * .032, .457, -.31], .012);
        }
        a.box(p.cobalt, [u, .473, -.314], [.103, .089, .129]);
        a.lamp(p.amber, [u, .473, -.248], [.068, .024, .005]);
      }
      a.box(p.slate, [0, .431, -.314], [.628, .038, .134]);
      for (const sign of [-1, 1]) a.drum(p.frost, [0, .476, -.314 + sign * .044], .013, .597, .013, 8, across);
      for (let j = -12; j <= 12; j++) a.box(j % 4 ? p.frost : p.ochre, [j * .022, .433, -.245], [.006, .021, .006]);
    });
    rail(line, 'baseline/gauge', [.421, 0, 0], drive.baseline, () => {
      a.box(p.brass, [-.21, .5, -.314], [.13, .022, .135]);
      a.box(p.pearl, [-.21, .535, -.314], [.092, .048, .11]);
      a.drum(p.slate, [-.21, .554, -.314], .038, .139, .038, 12, towards);
      a.drum(p.glass, [-.21, .554, -.237], .031, .016, .031, 12, towards);
      a.lamp(p.ice, [-.21, .554, -.227], [.027, .014, .005]);
    });
  }
  if (level >= 3) {
    const x = .273, z = -.047;
    line.fixed('longFeed', () => {
      for (const s of [-1, 1]) {
        a.beam(p.frost, [x + s * .127, .084, z - .108], [x + s * .044, .652, z], .021, .014);
        a.beam(p.steel, [x + s * .127, .084, z + .165], [x + s * .044, .652, z], .013);
      }
      a.drum(p.steel, [x, .645, z], .123, .042, .094, 12);
      a.drum(p.ochre, [x, .677, z], .073, .022, .073, 12);
    });
    line.turn('longFeed/feed', [x, .688, z], up, 0, TAU, drive.relay, () => {
      a.drum(p.carbon, [x, .705, z], .058, .034, .058, 12);
      a.box(p.terra, [x, .737, z], [.261, .03, .04]);
      for (const sign of [-1, 1]) {
        a.box(p.frost, [x + sign * .112, .765, z], [.035, .063, .103]);
        for (const d of [-1, 0, 1]) a.drum(p.brass, [x + sign * .112, .775, z + d * .033], .008, .077, .008, 8);
        a.lamp(p.blue, [x + sign * .132, .77, z], [.006, .024, .081]);
      }
    });
  }
  return line;
}
export const createGuidance = factory('obs_station', guidance);
