/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
import { paint as p, type Atelier, type XYZ } from '../atelier';
import { stationFan } from '../architecture/stationFan';
import { beat, slide } from '../architecture/factoryCycles';
import { care } from '../architecture/stationCycles';
import { ProductionLine } from '../architecture/stroke';
import { factory } from './factoryStation';
import { desk } from './sectionDetails';

/** A 2.10 m couch with a split cushion and a raised headrest. The recovery
 * bed uses a deeper mattress and guard rails, clear of the moving mast. */
function cushions(a: Atelier, [x, y, z]: XYZ, bed: boolean) {
  const width = bed ? .065 : .056;
  a.box(p.steel, [x, y + .003, z], [.144, .006, width + .008]);
  a.box(p.pearl, [x, y + .012, z], [.14, .012, width]);
  for (const s of [-1, 1]) a.box(bed ? p.cobalt : p.mint, [x + s * .035, y + .02, z], [.068, .004, width]);
  a.box(p.ice, [x - .048, y + .026, z], [.034, .008, width - .006]);
  if (bed) for (const s of [-1, 1]) {
    const v = z + s * .036;
    for (const u of [-.059, .019]) a.drum(p.steel, [x + u, y + .019, v], .002, .032);
    a.beam(p.pearl, [x - .059, y + .035, v], [x + .019, y + .035, v], .003);
  }
}

function examination(line: ProductionLine) {
  const a = line.kit, x = -.072, z = .167;
  line.fixed('examBed', () => {
    a.box(p.slate, [x, .092, z], [.189, .016, .093]);
    a.box(p.mint, [x, .104, z], [.119, .008, .076]);
    a.box(p.steel, [x, .116, z], [.066, .016, .045]);
    cushions(a, [x, .124, z], false);
  });
  line.fixed('examArch', () => {
    for (const s of [-1, 1]) {
      const v = z + .099 * s;
      a.box(p.slate, [x, .094, v], [.351, .02, .05]);
      a.box(p.brass, [x, .106, v], [.348, .004, .028]);
      for (const d of [-1, 1]) {
        a.box(p.pearl, [x + d * .166, .118, v], [.02, .028, .05]);
        a.lamp(p.ice, [x + d * .166, .133, v], [.012, .003, .032]);
      }
    }
  });
  slide(line, 'examArch/bridge', [0, 0, 0], [.188, 0, 0], q => [.188 * care.scan(beat(q)), 0, 0], () => {
    const u = x - .094;
    for (const s of [-1, 1]) {
      const v = z + .099 * s;
      a.box(p.steel, [u, .12, v], [.093, .024, .044]);
      a.box(p.pearl, [u, .171, v], [.06, .078, .036]);
      a.box(p.mint, [u, .159, v + s * .02], [.044, .044, .005]);
      a.lamp(p.blue, [u, .16, v + s * .023], [.032, .007, .002]);
    }
    const half: XYZ = [0, Math.PI / 2, 0];
    for (const side of [-1, 1]) a.hoop(p.pearl, [u + side * .016, .21, z], .099, .017, half, false, Math.PI);
    a.hoop(p.mint, [u, .21, z], .101, .014, half, false, Math.PI);
    a.hoop(p.blue, [u, .21, z], .084, .004, half, true, Math.PI);
    a.box(p.glass, [u, .305, z], [.074, .043, .088]);
    a.box(p.pearl, [u, .331, z], [.069, .009, .083]);
  });
}

function inlet(line: ProductionLine) {
  const a = line.kit, x = -.297, z = -.192;
  line.fixed('wardAir', () => {
    a.box(p.slate, [x, .104, z], [.266, .04, .264]);
    a.box(p.pearl, [x, .211, z], [.249, .174, .246]);
    a.box(p.glass, [x, .2, z + .124], [.204, .128, .008]);
    for (let i = 0; i < 7; i++) a.box(p.frost, [x, .148 + i * .017, z + .135], [.201, .006, .021], [-.36, 0, 0]);
    a.box(p.mint, [x, .309, z], [.258, .022, .251]);
    a.drum(p.joint, [x, .325, z], .104, .01, .104, 24);
    a.hoop(p.brass, [x, .348, z], .109, .008);
    for (const s of [-1, 1]) a.box(p.steel, [x + s * .109, .333, z], [.011, .026, .035]);
    // Air manifold and a row of pressure bottles.
    a.beam(p.steel, [-.173, .268, z], [-.103, .268, z], .019);
    a.beam(p.steel, [-.103, .268, z], [-.103, .084, z], .019);
    for (let i = 0; i < 3; i++) {
      const u = -.389 + .056 * i;
      a.drum(p.steel, [u, .093, .056], .026, .018);
      a.drum(p.pearl, [u, .156, .056], .022, .108);
      a.drum(p.mint, [u, .213, .056], .022, .006, .009);
      a.drum(p.brass, [u, .224, .056], .008, .016);
      a.beam(p.brass, [u, .229, .056], [u, .229, -.055], .004);
    }
    a.beam(p.brass, [-.389, .229, -.055], [-.277, .229, -.055], .007);
  });
  stationFan(line, 'wardAir/rotor', [x, .346, z], .095, 2, .33, 6);
}

function recovery(line: ProductionLine) {
  const a = line.kit, x = .259, z = -.119;
  line.fixed('recoveryBed', () => {
    a.box(p.slate, [x, .094, z], [.315, .02, .231]);
    // Folded privacy screen. Leave the front and foot open.
    for (let i = -4; i <= 4; i++) {
      const u = x + .032 * i;
      a.box(i % 2 ? p.frost : p.pearl, [u, .257, z - .098], [.037, .306, .006], [0, i % 2 ? .5 : -.5, 0]);
      a.box(p.mint, [u, .334, z - .092], [.037, .033, .006], [0, i % 2 ? .5 : -.5, 0]);
    }
    a.box(p.steel, [x, .414, z - .098], [.312, .012, .023]);
    a.box(p.mint, [x, .42, z - .027], [.311, .022, .162]);
    a.lamp(p.ice, [x, .406, z - .023], [.267, .006, .082]);
    for (const s of [-1, 1]) {
      const u = x + s * .09;
      a.box(p.steel, [u, .184, z], [.029, .16, .025]);
      a.box(p.brass, [u, .268, z], [.031, .008, .027]);
    }
    a.box(p.glass, [x + .123, .315, z - .074], [.041, .063, .011]);
    a.lamp(p.lime, [x + .123, .316, z - .068], [.02, .006, .002]);
  });
  slide(line, 'recoveryBed/lift', [0, 0, 0], [0, .048, 0], q => [0, .048 * care.lift(beat(q)), 0], () => {
    cushions(a, [x, .121, z], true);
    for (const s of [-1, 1]) a.box(p.mint, [x + s * .071, .129, z], [.009, .036, .081]);
  });
}

function filter(line: ProductionLine) {
  const a = line.kit, x = .029, z = -.226;
  line.fixed('wardFilter', () => {
    a.box(p.slate, [x, .113, z], [.126, .058, .266]);
    a.box(p.pearl, [x, .299, z], [.11, .314, .197]);
    a.box(p.glass, [x, .306, z + .1], [.081, .257, .009]);
    for (let i = 0; i < 5; i++) a.lamp(i === 4 ? p.blue : p.ice, [x, .21 + i * .042, z + .106], [.046, .016, .004]);
    a.box(p.mint, [x, .475, z], [.215, .038, .269]);
    for (let i = 0; i < 8; i++) {
      a.box(i % 2 ? p.pearl : p.steel, [x, .503 + .018 * i, z], [.203, .018, i % 2 ? .253 : .195]);
    }
    a.box(p.cobalt, [x, .652, z], [.217, .028, .268]);
    a.drum(p.carbon, [x, .671, z], .103, .01, .103, 20);
    a.hoop(p.brass, [x, .693, z], .099, .005);
    for (const s of [-1, 1]) a.box(p.steel, [x, .678, z + s * .099], [.03, .024, .011]);
  });
  stationFan(line, 'wardFilter/exhaust', [x, .692, z], .087, 1, .676);
}

export const createCareBay = factory('clinic', (level, a) => {
  const line = new ProductionLine(a, level);
  examination(line);
  inlet(line);
  if (level >= 2) recovery(line);
  if (level >= 3) filter(line);
  desk(line, 'stationDesk', [.233, .084, .345]);
  return line;
}, 'tradeDeck');
