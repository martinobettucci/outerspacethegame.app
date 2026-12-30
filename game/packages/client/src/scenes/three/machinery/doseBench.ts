/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
import { doseFittings, medicine, type Medicine } from '../../../tradeSites';
import { paint as p, TAU, type Atelier } from '../atelier';
import { stationFan } from '../architecture/stationFan';
import { beat, slide } from '../architecture/factoryCycles';
import { up } from '../architecture/motionPlan';
import { dosing } from '../architecture/stationCycles';
import { ProductionLine } from '../architecture/stroke';
import { factory } from './factoryStation';
import { desk, jacket } from './sectionDetails';

const x = .098, z = .051, mx = -.255, mz = -.055;
const lanes = { med_1: 5, med_2: 4, med_3: 7 } as const;
function row(recipe: Medicine, draw: (u: number) => void) {
  const count = lanes[recipe];
  for (let k = 0; k < count; k++) draw(x + (k - (count - 1) / 2) * .156 / count);
}

function feed(line: ProductionLine, recipe: Medicine) {
  const a = line.kit;
  line.fixed(doseFittings[recipe][0], () => {
    const stem = (u: number, top: number, r: number, tint: number) => {
      a.drum(p.steel, [u, .438, mz], .018, .046, r, 12);
      a.drum(tint, [u, (.461 + top) / 2, mz], r, top - .461, r, 12);
      a.drum(p.brass, [u, top + .005, mz], r + .005, .01, r + .005, 12);
      a.drum(p.slate, [u, top + .016, mz], r, .012, r * .8, 12);
      a.lamp(p.ice, [u, (.461 + top) / 2, mz + r], [.01, top - .47, .003]);
    };
    if (recipe === 'med_1') {
      a.drum(p.slate, [mx, .442, mz], .044, .054, .081, 8);
      a.box(p.frost, [mx, .493, mz], [.239, .048, .163]);
      a.box(p.mint, [mx, .52, mz], [.247, .012, .171]);
      for (const i of [-1, 0, 1]) a.box(p.pearl, [mx + i * .076, .535, mz], [.072, .018, .161]);
    } else if (recipe === 'med_2') {
      for (const s of [-1, 1]) {
        const u = mx + s * .073;
        stem(u, .621, .05, p.ochre);
        for (const y of [.503, .571]) a.hoop(p.steel, [u, y, mz], .05, .004);
      }
    } else {
      stem(mx, .712, .063, p.terra);
      for (const y of [.498, .538, .578, .618]) a.hoop(p.brass, [mx, y, mz], .063, .004);
    }
  });
}

function mixer(line: ProductionLine) {
  const a = line.kit;
  line.fixed('waterMixer', () => {
    a.drum(p.slate, [mx, .109, mz], .142, .05, .13, 16);
    a.drum(p.cobalt, [mx, .145, mz], .129, .022, .129, 20);
    a.drum(p.blue, [mx, .16, mz], .11, .008, .11, 20, undefined, true);
    jacket(a, [mx, .269, mz], .123, .27, p.mint);
    for (const y of [.141, .388]) a.hoop(p.brass, [mx, y, mz], .126, .007);
    a.drum(p.pearl, [mx, .403, mz], .132, .024, .113, 20);
    a.drum(p.joint, [mx, .383, mz], .038, .016, .043);
    // Water inlet, cut edge, and a delivery main ending above the head.
    a.beam(p.cobalt, [-.413, .084, mz], [-.413, .324, mz], .018);
    a.beam(p.cobalt, [-.413, .324, mz], [mx - .123, .324, mz], .018);
    for (let k = 0; k < 5; k++) a.box(p.ice, [-.397, .194 + k * .023, mz + .013], [.011, .004, .006]);
    a.beam(p.brass, [mx + .11, .405, mz], [x, .405, mz], .015);
    a.beam(p.brass, [x, .405, mz], [x, .405, z], .015);
    a.ball(p.steel, [x, .405, mz], [.02, .02, .02]);
  });
  line.turn('waterMixer/paddles', [mx, .26, mz], up, 0, TAU, q => TAU * q.time / 4, () => {
    a.drum(p.steel, [mx, .2715, mz], .014, .207);
    for (let i = 0; i < 3; i++) {
      const t = i * TAU / 3, y = .2 + .061 * i;
      a.drum(p.brass, [mx, y, mz], .024, .034);
      for (const s of [-1, 1]) a.box(i === 1 ? p.ochre : p.pearl,
        [mx + s * .059 * Math.cos(t), y, mz - s * .059 * Math.sin(t)], [.078, .032, .01], [.35, t, 0]);
    }
  });
}

/** Racks hold portable doses, not a reading of the world's medicine stock. */
function packs(a: Atelier, recipe: Medicine) {
  row(recipe, u => {
    for (const w of [-.037, 0, .037]) {
      const v = z + w;
      if (recipe === 'med_1') {
        a.box(p.mint, [u, .171, v], [.027, .01, .032]);
        a.box(p.pearl, [u, .177, v], [.023, .002, .028]);
      } else if (recipe === 'med_2') {
        a.drum(p.glass, [u, .177, v], .009, .022, .009, 8);
        a.drum(p.frost, [u, .19, v], .009, .004, .005, 8);
        a.drum(p.ochre, [u, .1935, v], .006, .003, .006, 8);
      } else {
        a.drum(p.frost, [u, .183, v], .006, .034, .006, 6);
        a.drum(p.terra, [u, .203, v], .008, .006, .008, 6);
      }
    }
  });
}

function carriage(line: ProductionLine, recipe: Medicine | null) {
  const a = line.kit;
  line.fixed('doseTray', () => {
    a.box(p.slate, [x, .109, .189], [.209, .05, .43]);
    for (const s of [-1, 1]) {
      a.box(p.steel, [x + s * .074, .139, .189], [.021, .01, .43]);
      a.box(p.brass, [x + s * .074, .145, .189], [.011, .002, .43]);
    }
    a.box(p.cobalt, [x, .118, .408], [.199, .034, .008]);
    for (let k = -3; k <= 3; k++) a.lamp(p.ice, [x + k * .024, .118, .413], [.016, .007, .002]);
  });
  const position = (time: number) => .283 * dosing.tray(time);
  slide(line, 'doseTray/runner', [0, 0, 0], [0, 0, .283], q => [0, 0, position(beat(q))], () => {
    a.box(p.steel, [x, .154, z], [.183, .016, .119]);
    a.box(p.carbon, [x, .164, z], [.175, .004, .115]);
    for (const s of [-1, 1]) a.box(p.ochre, [x + s * .089, .17, z], [.008, .016, .12]);
  });
  if (recipe) slide(line, doseFittings[recipe][1] + '/rack', [0, 0, 0], [0, 0, .283],
    q => [0, 0, position(beat(q))], () => packs(a, recipe));
  line.fixed('dosingHead', () => {
    for (const s of [-1, 1]) {
      const u = x + s * .117;
      a.box(p.steel, [u, .234, z], [.023, .3, .075]);
      a.box(p.slate, [x + s * .1035, .265, z], [.004, .176, .061]);
      a.box(p.brass, [u, .263, z + .039], [.013, .225, .005]);
    }
    a.box(p.pearl, [x, .387, z], [.264, .052, .141]);
    a.drum(p.brass, [x, .419, z], .03, .012);
    a.lamp(p.blue, [x, .387, z + .071], [.185, .008, .003]);
  });
  const drop = dosing.drop(recipe);
  slide(line, 'dosingHead/jets', [0, -drop, 0], [0, 0, 0], q => [0, -drop * dosing.head(beat(q)), 0], () => {
    a.box(p.mint, [x, .29, z], [.203, .052, .124]);
    a.box(p.pearl, [x, .325, z], [.199, .018, .119]);
    for (const s of [-1, 1]) a.box(p.steel, [x + s * .094, .312, z], [.015, .07, .117]);
    if (recipe) row(recipe, u => {
      for (const w of [-.037, 0, .037]) a.drum(p.brass, [u, .2575, z + w], .004, .013, .007, 6);
    });
  });
}

function assay(line: ProductionLine) {
  const a = line.kit, u = .341, v = -.175;
  line.fixed('assayLift', () => {
    a.box(p.slate, [u, .109, v], [.192, .05, .213]);
    for (const s of [-1, 1]) {
      a.box(p.steel, [u + s * .083, .349, v], [.017, .43, .137]);
      a.box(p.brass, [u + s * .083, .349, v + .073], [.014, .43, .009]);
      a.box(p.slate, [u + s * .0735, .3, v], [.002, .332, .075]);
    }
    a.box(p.mint, [u, .578, v], [.185, .068, .18]);
    a.box(p.glass, [u, .578, v + .092], [.136, .047, .004]);
    for (const s of [-1, 0, 1]) a.lamp(p.ice, [u + s * .042, .578, v + .095], [.024, .007, .003]);
    a.drum(p.pearl, [u, .629, v], .066, .034, .043);
  });
  slide(line, 'assayLift/cradle', [0, 0, 0], [0, .296, 0], q => [0, .296 * dosing.lift(beat(q)), 0], () => {
    a.box(p.pearl, [u, .15, v], [.145, .025, .129]);
    a.drum(p.cobalt, [u, .173, v], .043, .021);
    a.drum(p.glass, [u, .204, v], .032, .041);
    a.drum(p.amber, [u, .229, v], .035, .009);
  });
}

function outlet(line: ProductionLine) {
  const a = line.kit, v = .204;
  line.fixed('cleanHood', () => {
    for (const s of [-1, 1]) {
      a.box(p.pearl, [x + s * .124, .266, v], [.024, .364, .048]);
      a.box(p.mint, [x + s * .124, .243, v + .025], [.012, .244, .005]);
    }
    a.box(p.slate, [x, .463, .247], [.293, .034, .239]);
    for (let k = 0; k < 5; k++) a.box(p.pearl, [x, .488 + k * .014, .247], [.27, .01, .224]);
    a.drum(p.carbon, [x, .554, .247], .106, .012);
    a.hoop(p.brass, [x, .572, .247], .101, .006);
    for (const s of [-1, 1]) a.box(p.steel, [x + s * .101, .563, .247], [.011, .014, .031]);
  });
  stationFan(line, 'cleanHood/fan', [x, .577, .247], .088, 2, .56);
  line.fixed('cleanGate', () => {
    for (const s of [-1, 1]) a.box(p.steel, [x + s * .109, .267, v], [.013, .245, .028]);
    a.box(p.brass, [x, .393, v], [.225, .018, .03]);
  });
  slide(line, 'cleanGate/leaf', [0, 0, 0], [0, .14, 0], q => [0, .14 * dosing.gate(beat(q)), 0], () => {
    a.box(p.glass, [x, .188, v], [.205, .082, .015]);
    for (const s of [-1, 1]) a.box(p.ochre, [x, .188 + s * .036, v + .009], [.202, .008, .004]);
    a.lamp(p.lime, [x, .188, v + .008], [.083, .006, .003]);
  });
}

export const createDoseBench = factory('lab', (level, a, recipe) => {
  const line = new ProductionLine(a, level), setting = medicine(recipe) ? recipe : null;
  mixer(line);
  if (setting) feed(line, setting);
  carriage(line, setting);
  if (level >= 2) assay(line);
  if (level >= 3) outlet(line);
  desk(line, 'stationDesk', [-.292, .084, .363]);
  return line;
}, 'tradeDeck');
