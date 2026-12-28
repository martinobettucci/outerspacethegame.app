/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
import { RECIPES } from '@atg/shared';
import { type Atelier, paint as p, TAU, type XYZ } from '../atelier';
import { hatch, tray } from '../architecture/farm';
import { face } from '../architecture/motionPlan';
import { ProductionLine } from '../architecture/stroke';
import { type Crop, PLAIN_FIELD } from '../crops';
import { desk, towards } from './sectionDetails';
import { harvestX } from './sectionBearings';

const sides = [-1, 1];
const grain = 0xffc547, green = 0x7db43e, fruit = 0xe94229, broth = 0x75d89e;

/** The flared ears and low fruit bushes of the orchard, above an open
 * bed. Each plant has one fixed root. Each branch bends about that root. */
function plant(line: ProductionLine, x: number, index: number, row: number) {
  const a = line.kit, z = row ? -.018 : .108, h = .418, at: XYZ = [x, h, z];
  const stem = 0x659440, id = row + '/' + index;
  if (line.food === 'food_3') {
    line.fixed('crop', () => {
      a.drum(p.slate, [x, .333, z], .033, .019, .033, 10);
      a.drum(broth, [x, .413, z], .031, .141, .031, 10);
      for (const y of [.356, .403, .469]) a.drum(p.brass, [x, y, z], .034, .008, .034, 10);
      a.drum(p.pearl, [x, .494, z], .035, .021, .024, 12);
      a.drum(p.mint, [x, .512, z], .018, .015, .018, 8);
      a.lamp(p.lime, [x, .452, z + .032], [.019, .008, .003]);
      a.beam(p.steel, [x, .52, z], [x, .52, z - .042], .006);
      a.beam(p.steel, [x, .52, z - .042], [x, .397, z - .042], .006);
      a.beam(p.brass, [x, .397, z - .042], [x, .397, z], .006);
    });
    line.flow('crop/' + id, [x, .351, z + .039], [x, .475, z + .039], .007, index / 3);
    return;
  }
  line.fixed('crop', () => {
    a.drum(p.joint, [x, h - .006, z], .025, .012, .025, 8);
    for (const s of [-1, 0, 1]) {
      const knee: XYZ = [x + s * .018, .374, z + .01 * s];
      a.beam(0xf1dfb1, [x, .41, z], knee, .005, .003, false, 5);
      for (const d of sides)
        a.beam(0xf1dfb1, knee, [x + s * .017 + d * .01, .318 + .003 * ((index + s) % 2), z + .009 * d], .003, .0007, false, 4);
    }
  });
  line.turn('crop/' + id, at, face, -.083, .083, q => .083 * Math.sin(TAU * q.time / 4 - index * .46 - row), () => {
    if (line.food === 'food_1') {
      for (const s of [-1, 0, 1]) {
        const y = h + .086 - .014 * Math.abs(s) + .006 * (index % 2);
        const u = x + .017 * s, v = z + .013 * s;
        a.beam(stem, at, [u, y, v], 0, .003, false, 4);
        a.beam(green, [x + s * .009, h + .036, z + s * .007], [u + s * .01, y - .004, v - .012], .006, 0, false, 4);
        a.beam(s ? grain : p.ochre, [u, y, v], [u + .002 * s, y + .018, v], .005, .009, false, 6);
        a.beam(0xffdb79, [u + .002 * s, y + .018, v], [u + .004 * s, y + .04, v], .009, 0, false, 6);
      }
    } else {
      a.beam(p.brass, at, [x, .495, z], 0, .006, false, 5);
      for (const s of sides) {
        const leaf: XYZ = [x + s * .018, .485, z - .008];
        a.beam(0x248849, [x, .451, z], leaf, .008, .015, false, 5);
        a.beam(green, leaf, [x + s * .025, .506, z - .021], .015, 0, false, 5);
        const u = x + s * .015, v = z + .016, y = .466 + .009 * s;
        a.beam(stem, [x, .491, z], [u, y + .012, v], .003);
        a.drum(fruit, [u, y - .005, v], .006, .015, .013, 8);
        a.drum(0xff6239, [u, y + .007, v], .013, .009, .006, 8);
      }
      a.beam(0x519b43, [x, .484, z], [x, .526, z + .012], .016, 0, false, 6);
    }
  });
}

function roots(line: ProductionLine, x: number) {
  const a = line.kit;
  line.fixed('gutter', () => {
    a.box(p.carbon, [x, .305, .046], [.257, .018, .234]);
    a.box(0x298f9e, [x, .318, .046], [.234, .01, .217]);
    for (const s of sides) {
      const u = x + s * .121;
      a.box(p.pearl, [u, .35, .046], [.013, .108, .237]);
      a.box(p.ochre, [u, .354, .167], [.006, .095, .006]);
      a.box(p.steel, [u, .19, .006], [.019, .212, .141]);
      a.box(p.frost, [u, .213, .079], [.012, .11, .006]);
      a.beam(p.brass, [u, .333, -.068], [u, .333, -.22], .008);
      if (line.food !== 'food_3')
        a.box(p.mint, [x, .4, .046 + s * .103], [.238, .012, .014]);
    }
    if (line.food !== 'food_3') a.box(p.slate, [x, .399, .046], [.238, .014, .206]);
    a.box(0x45b9c9, [x, .318, .155], [.249, .01, .009]);
    for (const s of sides) {
      const u = x + s * .121;
      a.drum(p.brass, [u, .21, -.22], .011, .252, .011, 8);
      a.beam(p.mint, [u, .112, -.22], [u, .112, -.026], .014);
      for (const h of [.111, .225, .312]) a.drum(p.steel, [u, h, -.22], .016, .014, .016, 8);
    }
    a.lamp(p.ice, [x, .3, .166], [.191, .005, .006]);
    a.box(p.steel, [x, .363, -.069], [.23, .081, .008]);
  });
  // Leave the roots in the light. The travelling reflection stays in
  // front of the wet band, clear of the root tips at every phase.
  const bay = Math.round(x / .27) + 1;
  line.flow('gutter/' + bay, [x - .113, .314, .174], [x + .113, .314, .174], .006, bay / 3);
  for (let row = 0; row < 2; row++) for (let j = -1; j <= 1; j++)
    plant(line, x + j * .077, 3 * bay + j + 1, row);
}

/** Carbon briquettes, the water feed and the mineral of this recipe.
 * The same trays carry grain sacks, preserves or sealed culture pots. */
function harvest(line: ProductionLine, x: number) {
  const a = line.kit, inputs = RECIPES[line.food!].inputs;
  line.fixed('gutter', () => {
    for (const [k, u] of [x - .067, x, x + .067].entries()) {
      a.box(k === 1 ? p.glass : p.carbon, [u, .208, -.139], [.06, .233, .061]);
      a.box(p.joint, [u, .088, -.139], [.064, .008, .062]);
      a.box(p.pearl, [u, .293, -.139], [.064, .014, .065]);
      a.beam(p.brass, [u, .325, -.139], [u, .325, -.063], .01);
    }
    for (const s of sides) {
      const u = x + s * .093;
      a.box(p.slate, [u, .133, .125], [.05, .098, .156]);
      a.box(p.mint, [u, .185, .126], [.053, .008, .159]);
    }
    for (let i = 0; i < 4; i++) {
      a.box(i % 2 ? p.black : p.carbon, [x - .093, .197 + i * .017, .17], [.04, .016, .045], [0, i * .16, 0]);
      const u = x + .093, y = .199 + i * .017;
      if (inputs.silicon) a.drum(p.frost, [u, y, .17], .02, .016, .009, 5);
      else if (inputs.sulfur) a.rock(0xf7cf2d, [u, y, .17], [.022, .013, .024], [0, i, .21]);
      else a.box(0xd97349, [u, y, .17], [.041, .014, .044]);
    }
    for (const s of sides) {
      a.beam(p.brass, [x + s * .093, .264, .17], [x + s * .093, .282, .17], .008);
      a.beam(p.brass, [x + s * .093, .282, .17], [x + s * .093, .282, -.135], .008);
      a.beam(p.steel, [x + s * .093, .282, -.135], [x + s * .067, .282, -.135], .01);
    }
  });
  line.fixed('shutter', () => {
    for (const s of sides) {
      const u = x + s * .044;
      a.box(p.steel, [u, .097, .248], [.016, .026, .376]);
      a.box(p.brass, [u, .111, .248], [.01, .002, .369]);
      a.box(p.joint, [u, .123, .427], [.018, .024, .016]);
      a.box(p.slate, [x + s * .077, .191, .23], [.017, .214, .027]);
      a.box(p.ochre, [x + s * .077, .19, .245], [.008, .169, .004]);
    }
    a.box(p.carbon, [x, .294, .233], [.171, .012, .033]);
    a.lamp(p.lime, [x, .294, .252], [.092, .007, .005]);
  });
  line.travel('shutter/door', hatch, () => {
    a.box(p.mint, [x, .155, .23], [.134, .08, .011]);
    a.box(p.ochre, [x, .122, .238], [.126, .008, .006]);
    for (let i = 0; i < 4; i++) a.box(p.frost, [x, .135 + i * .011, .238], [.1, .005, .006]);
    a.lamp(p.ice, [x, .184, .237], [.056, .006, .003]);
  });
  line.travel('shutter/tray', tray, () => {
    const z = .158;
    a.box(p.steel, [x, .118, z], [.12, .012, .113]);
    a.box(p.carbon, [x, .129, z], [.12, .01, .103]);
    for (const s of sides) {
      a.box(p.brass, [x + s * .056, .139, z], [.007, .019, .11]);
      for (const d of sides) {
        const u = x + s * .024, v = z + d * .024;
        if (line.food === 'food_1') {
          a.drum(grain, [u, .15, v], .018, .032, .016, 7);
          a.drum(p.pearl, [u, .171, v], .016, .01, .006, 7);
        } else if (line.food === 'food_2') {
          a.drum(p.terra, [u, .153, v], .018, .038, .018, 8);
          a.drum(p.frost, [u, .174, v], .019, .004, .019, 8);
          a.drum(p.ochre, [u, .152, v], .0185, .016, .0185, 8);
        } else {
          a.drum(p.mint, [u, .15, v], .018, .032, .015, 8);
          a.drum(p.pearl, [u, .17, v], .019, .008, .017, 8);
        }
      }
    }
  });
}

function vent(line: ProductionLine, id: 'vent' | 'nursery', [x, y, z]: XYZ) {
  const a = line.kit, pivot: XYZ = [x, y, z];
  line.fixed(id + '/bearing', () => {
    for (const s of sides) {
      a.box(p.steel, [x, y - .024, z + s * .08], [.017, .05, .011]);
      a.drum(p.brass, [x, y, z + s * .08], .008, .016, .008, 10, towards);
    }
  });
  line.turn(id + '/flap', pivot, face, 0, .48, q => .24 * (1 - Math.cos(TAU * q.time / 8)), () => {
    a.drum(p.steel, pivot, .004, .144, .004, 10, towards);
    a.box(p.mint, [x + .056, y, z], [.112, .008, .142]);
    for (let i = 0; i < 5; i++) a.box(p.frost, [x + .018 + i * .02, y + .006, z], [.008, .004, .139]);
  });
}

function nursery(line: ProductionLine) {
  const a = line.kit;
  line.fixed('nursery', () => {
    for (const s of sides) {
      a.box(p.pearl, [s * .243, .339, -.218], [.026, .51, .155]);
      a.box(p.ochre, [s * .243, .427, -.137], [.01, .281, .007]);
    }
    a.box(p.steel, [0, .583, -.22], [.492, .022, .205]);
    a.beam(p.brass, [.216, .1, -.28], [.216, .575, -.28], .011);
    a.beam(p.brass, [.216, .106, -.28], [.216, .106, -.139], .012);
    a.box(p.glass, [0, .604, -.22], [.451, .021, .172]);
    for (let k = 0; k < 8; k++) {
      const u = -.187 + .053 * k;
      if (line.food === 'food_3') {
        for (const z of [-.19, -.245]) {
          a.drum(broth, [u, .635, z], .017, .041, .017, 8);
          a.drum(p.pearl, [u, .659, z], .018, .007, .015, 8);
        }
        continue;
      }
      a.drum(p.terra, [u, .623, -.19], .015, .017, .02, 6);
      a.beam(green, [u, .632, -.19], [u, .658, -.186], .006, .01, false, 5);
      a.beam(0x229453, [u, .645, -.19], [u + .012, .662, -.195], .006, .001, false, 5);
      a.drum(p.terra, [u, .623, -.245], .015, .017, .02, 6);
      a.beam(0x439459, [u, .632, -.245], [u - .008, .654, -.234], .006, .009, false, 5);
    }
    a.box(p.brass, [0, .603, -.126], [.462, .018, .01]);
    a.box(p.steel, [-.144, .641, -.294], [.167, .078, .016]);
    a.box(p.frost, [-.144, .641, -.139], [.167, .078, .016]);
    a.lamp(p.ice, [-.144, .638, -.129], [.11, .009, .004]);
  });
  vent(line, 'nursery', [-.2, .721, -.218]);
  line.flow('nursery/supply', [-.214, .602, -.116], [.214, .602, -.116], .006);
}

function dose(line: ProductionLine) {
  const a = line.kit;
  for (const [i, x] of [-.333, .333].entries()) {
    const z = -.227;
    line.fixed('tanks', () => {
      for (const s of sides) a.box(p.steel, [x + s * .052, .328, z], [.013, .488, .037]);
      a.drum(p.carbon, [x, .566, z], .066, .022, .066, 12);
      a.drum(p.steel, [x, .602, z], .019, .054, .072, 12);
      a.drum(p.pearl, [x, .701, z], .072, .144, .072, 16);
      a.drum(p.mint, [x, .79, z], .071, .035, .02, 16);
      for (const h of [.64, .756]) a.drum(p.brass, [x, h, z], .075, .012, .075, 16);
      a.drum(p.brass, [x, .814, z], .021, .014, .021);
      a.drum(p.glass, [x, .443, z], .018, .231, .018, 10);
      a.beam(p.brass, [x, .33, z], [x, .33, -.066], .012);
      a.lamp(p.lime, [x, .704, z + .075], [.061, .012, .008]);
    });
    const offset = i ? -.099 : -.277;
    line.flow('tanks/' + offset, [x, .533, z + .024], [x, .36, z + .024], .008, offset);
  }
}

/** A spare bay feeds the same line by a narrow supply duct. The
 * inspection side cuts through a cartridge rack and its water header. */
function supply(line: ProductionLine, x: number) {
  const a = line.kit;
  line.fixed('gutter', () => {
    a.box(p.joint, [x, .098, .197], [.206, .028, .164]);
    for (const side of sides) {
      const u = x + side * .082;
      a.box(p.pearl, [u, .178, .183], [.023, .132, .125]);
      a.drum(p.steel, [u, .263, .173], .012, .076, .012, 8);
      a.beam(p.brass, [u, .128, .145], [u, .128, -.121], .013);
    }
    for (let k = 0; k < 4; k++) {
      const u = x - .048 + .032 * k;
      a.drum(k % 2 ? p.carbon : p.glass, [u, .173, .216], .014, .122, .014, 8);
      for (const h of [.128, .219]) a.drum(p.brass, [u, h, .216], .015, .008, .015, 8);
    }
    a.box(p.mint, [x, .241, .205], [.166, .018, .069]);
    a.lamp(p.ice, [x, .241, .241], [.113, .006, .003]);
    a.beam(p.brass, [x, .252, .21], [x, .297, .151], .01);
  });
}

/** Three stations with a separate moving gate per fitted food. Spare
 * growing space supplies the first line without adding a second recipe. */
export function buildRootBeds(level: number, a: Atelier, crops: readonly Crop[] = PLAIN_FIELD) {
  const plan = new ProductionLine(a, level);
  const lines = (crops.length ? crops : PLAIN_FIELD).map(({ food }) => plan.branch(food));
  const first = lines[0]!, last = lines[2] ?? first;
  roots(first, -.27);
  roots(lines.length === 3 ? lines[1]! : first, 0);
  roots(lines.at(-1)!, .27);
  lines.forEach((line, i) => harvest(line, harvestX(i, lines.length)));
  if (lines.length === 1) for (const s of sides) supply(first, s * .27);
  if (lines.length === 2) supply(first, 0);
  last.fixed('vent', () => {
    for (const s of sides) {
      a.box(p.steel, [s * .395, .327, -.068], [.016, .486, .03]);
      a.box(p.steel, [s * .395, .564, .03], [.022, .022, .208]);
      a.box(p.pearl, [0, .566, .041 + s * .08], [.803, .018, .018]);
      a.lamp(p.ice, [0, .556, .041 + s * .08], [.743, .003, .01]);
    }
    for (const s of sides) {
      a.box(p.carbon, [-.291, .58, .041 + s * .08], [.168, .017, .019]);
      a.box(p.carbon, [-.291 + s * .076, .58, .041], [.016, .017, .141]);
    }
    for (let k = 0; k < 8; k++) a.box(p.steel, [-.35 + .017 * k, .579, .041], [.005, .014, .141]);
    a.lamp(p.lime, [-.29, .58, .132], [.092, .008, .004]);
  });
  vent(last, 'vent', [-.35, .618, .041]);
  if (level >= 2) nursery(lines[1] ?? first);
  if (level >= 3) dose(last);
  desk(plan, 'gutter', [.139, .084, .364]);
  return plan;
}
