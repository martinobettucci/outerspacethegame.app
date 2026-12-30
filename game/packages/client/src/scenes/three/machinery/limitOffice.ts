/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
import { paint as p, TAU, type XYZ } from '../atelier';
import { beat, slide } from '../architecture/factoryCycles';
import { face } from '../architecture/motionPlan';
import { limits } from '../architecture/stationCycles';
import { ProductionLine } from '../architecture/stroke';
import { factory } from './factoryStation';
import { desk, towards } from './sectionDetails';

const x = -.116, z = .167;
const shaft: XYZ = [1, 0, 0];

/** The strips and graduation marks belong to the instrument. No trade or
 * remaining quota is inferred from this recurring check. */
function book(line: ProductionLine) {
  const a = line.kit;
  line.fixed('dailyBook', () => {
    a.box(p.slate, [x, .097, z], [.619, .026, .283]);
    a.box(p.pearl, [x, .141, z], [.576, .062, .252]);
    a.box(p.brass, [x, .18, z], [.613, .016, .279]);
    a.box(p.carbon, [x, .196, z], [.591, .016, .26]);
    for (let i = -2; i <= 2; i++) {
      const v = z + .04 * i;
      a.box(i % 2 ? p.frost : p.pearl, [x, .207, v], [.473, .006, .036]);
      a.box(i % 2 ? p.mint : p.cobalt, [x - .213, .213, v], [.03, .006, .031]);
      for (let k = 0; k < 10; k++) a.box(k % 5 ? p.steel : p.ochre, [x - .17 + k * .041, .212, v], [.004, .004, .019]);
    }
    for (let i = -9; i <= 9; i++) {
      a.box(i % 3 ? p.steel : p.cobalt, [x + i * .027, .141, z + .128], [.016, .031, .005]);
    }
  });
  line.fixed('limitReader', () => {
    for (const s of [-1, 1]) {
      const v = z + s * .123;
      a.box(p.frost, [x, .2095, v], [.584, .011, .024]);
      for (const d of [-1, 1]) a.box(p.brass, [x + d * .274, .221, v], [.026, .028, .04]);
    }
  });
  slide(line, 'limitReader/head', [0, 0, 0], [.442, 0, 0], q => [.442 * limits.read(beat(q)), 0, 0], () => {
    const u = x - .221;
    for (const s of [-1, 1]) a.box(p.steel, [u, .236, z + s * .123], [.062, .042, .036]);
    a.box(p.mint, [u, .254, z], [.048, .033, .273]);
    a.box(p.pearl, [u, .277, z], [.036, .013, .233]);
    a.lamp(p.blue, [u, .231, z], [.011, .009, .205]);
    a.lamp(p.ice, [u, .24, z + .142], [.037, .008, .003]);
  });
}

function wheels(line: ProductionLine) {
  const a = line.kit, u = .311, v = -.075;
  line.fixed('limitWheels', () => {
    a.box(p.slate, [u, .109, v], [.225, .05, .201]);
    for (const s of [-1, 1]) {
      a.box(p.cobalt, [u + s * .095, .275, v], [.02, .29, .162]);
      a.box(p.brass, [u + s * .095, .275, v + .083], [.013, .268, .006]);
    }
    a.box(p.pearl, [u, .425, v], [.224, .024, .176]);
    a.box(p.glass, [u, .441, v], [.161, .008, .123]);
    for (const y of [.184, .276, .368])
      for (const s of [-1, 1]) a.drum(p.brass, [u + s * .109, y, v], .021, .015, .021, 8, [0, 0, Math.PI / 2]);
  });
  for (let i = 0; i < 3; i++) {
    const y = .184 + i * .092;
    line.turn('limitWheels/drum' + i, [u, y, v], shaft, 0, TAU, q => TAU * q.time * (3 - i) / 16, () => {
      a.drum(i === 1 ? p.mint : p.pearl, [u, y, v], .038, .17, .038, 16, [0, 0, Math.PI / 2]);
      for (let k = 0; k < 8; k++) {
        const t = TAU * k / 8;
        a.box(k === 0 ? p.ochre : p.carbon, [u, y - .039 * Math.sin(t), v + .039 * Math.cos(t)],
          [k % 2 ? .067 : .112, .009, .003], [t, 0, 0]);
      }
    });
  }
}

function crossCheck(line: ProductionLine) {
  const a = line.kit, v = -.291;
  line.fixed('crossLedger', () => {
    a.box(p.slate, [x, .113, v], [.619, .058, .174]);
    a.box(p.cobalt, [x, .316, v], [.557, .348, .078]);
    for (const s of [-1, 1]) a.box(p.pearl, [x + s * .284, .323, v], [.036, .371, .125]);
    for (const y of [.164, .469]) a.box(p.brass, [x, y, v + .05825], [.535, .021, .0305]);
    for (let i = -4; i <= 4; i++) {
      const u = x + .054 * i;
      a.box(i % 2 ? p.pearl : p.frost, [u, .316, v + .042], [.048, .238, .007]);
      for (let k = -2; k <= 2; k++)
        a.box(k === 2 ? p.ochre : p.carbon, [u, .316 + k * .043, v + .048], [.032, .008, .005]);
    }
  });
  slide(line, 'crossLedger/head', [-.442, 0, 0], [0, 0, 0], q => [-.442 * limits.check(beat(q)), 0, 0], () => {
    const u = x + .221;
    a.box(p.steel, [u, .316, v + .088], [.043, .33, .029]);
    a.lamp(p.blue, [u, .316, v + .104], [.009, .26, .004]);
    for (const y of [.164, .469]) a.box(p.ochre, [u, y, v + .092], [.067, .038, .032]);
  });
}

function totaliser(line: ProductionLine) {
  const a = line.kit, y = .59, v = -.043;
  line.fixed('totalWheel', () => {
    for (const s of [-1, 1]) {
      a.box(p.slate, [x + s * .26, .112, v], [.081, .056, .096]);
      a.box(p.pearl, [x + s * .26, .368, v], [.042, .456, .072]);
      a.box(p.brass, [x + s * .26, .386, v + .039], [.023, .376, .007]);
    }
    a.box(p.steel, [x, y, v], [.573, .058, .079]);
    a.drum(p.cobalt, [x, y, v + .039], .181, .042, .181, 32, towards);
    a.drum(p.brass, [x, y, v + .069], .056, .018, .056, 16, towards);
  });
  line.turn('totalWheel/rotor', [x, y, v], face, 0, TAU, q => Math.PI * limits.total(beat(q)), () => {
    const centre: XYZ = [x, y, v + .101];
    a.drum(p.brass, centre, .049, .046, .049, 16, towards);
    a.hoop(p.ochre, centre, .146, .017, [0, 0, 0]);
    for (let k = 0; k < 16; k++) {
      const t = TAU * k / 16;
      const at = (r: number): XYZ => [x + r * Math.cos(t), y + r * Math.sin(t), centre[2]];
      if (k % 2 === 0) a.beam(p.pearl, at(.043), at(.14), .008);
      a.box(k === 0 ? p.ice : p.frost, at(.163), [.033, .023, .026], [0, 0, t], k === 0);
    }
  });
}

export const createLimitOffice = factory('commerce_district', (level, a) => {
  const line = new ProductionLine(a, level);
  book(line);
  wheels(line);
  if (level >= 2) crossCheck(line);
  if (level >= 3) totaliser(line);
  desk(line, 'stationDesk', [.319, .084, .303]);
  return line;
}, 'tradeDeck');
