/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
import { paint as p, TAU, type XYZ } from '../atelier';
import { beat, slide } from '../architecture/factoryCycles';
import { up } from '../architecture/motionPlan';
import { study } from '../architecture/stationCycles';
import { ProductionLine } from '../architecture/stroke';
import { factory } from './factoryStation';
import { desk } from './sectionDetails';

const x = -.088, z = .028, port = z + .161;
const point = (angle: number, radius: number, y: number): XYZ =>
  [x + radius * Math.sin(angle), y, z + radius * Math.cos(angle)];

/** Four reference standards. Their different faces stay legible in the
 * dark and say nothing about the particular studies available here. */
function table(line: ProductionLine) {
  const a = line.kit;
  line.fixed('referenceBed', () => {
    a.drum(p.slate, [x, .103, z], .253, .038, .232, 24);
    a.drum(p.cobalt, [x, .147, z], .231, .05, .264, 24);
    a.drum(p.pearl, [x, .178, z], .267, .012, .267, 24);
    a.hoop(p.brass, [x, .195, z], .25, .009);
    a.drum(p.brass, [x, .186, z], .174, .004, .174, 24);
    // Keep the index plate outside the turning rim, in reach from the
    // low camera even when the reading lens hides the circular track.
    a.box(p.cobalt, [x, .144, z + .284], [.226, .12, .076]);
    a.box(p.pearl, [x, .21, z + .287], [.231, .012, .077]);
    a.box(p.glass, [x, .143, z + .324], [.203, .08, .006]);
    for (let i = -3; i <= 3; i++) {
      a.lamp(i ? p.blue : p.amber, [x + i * .026, .145, z + .328], [.008, i ? .027 : .048, .003]);
    }
    for (let k = 0; k < 32; k++) {
      const t = TAU * k / 32;
      a.box(k % 4 ? p.steel : p.ochre, point(t, .233, .19), [.007, .012, k % 4 ? .009 : .014], [0, t, 0]);
    }
    for (let k = 0; k < 16; k++) {
      const t = TAU * k / 16;
      a.lamp(k % 4 ? p.ice : p.blue, point(t, .251, .151), [.047, .007, .009], [0, t, 0]);
    }
  });
  line.turn('specimenWheel/table', [x, .202, z], up, 0, TAU, q => TAU * study.turn(beat(q)), () => {
    a.drum(p.carbon, [x, .2, z], .222, .024, .222, 28);
    a.drum(p.brass, [x, .224, z], .084, .024, .059, 16);
    a.drum(p.cobalt, [x, .248, z], .054, .024, .039);
    for (let k = 0; k < 4; k++) {
      const t = k * TAU / 4, u = (y: number) => point(t, .161, y);
      a.box(p.steel, point(t, .112, .216), [.092, .008, .112], [0, t, 0]);
      a.drum(p.pearl, u(.227), .05, .014, .047);
      a.drum(p.glass, u(.239), .042, .01, .042);
      if (k === 0) a.drum(p.amber, u(.264), .025, .04, .025, 6);
      if (k === 1) a.box(p.frost, u(.264), [.049, .04, .049], [0, .38, 0]);
      if (k === 2) a.drum(p.mint, u(.264), .032, .04, .009, 8);
      if (k === 3) a.ball(p.ochre, u(.264), [.022, .02, .022]);
    }
  });
}

function microscope(line: ProductionLine) {
  const a = line.kit;
  line.fixed('studyLens', () => {
    for (const s of [-1, 1]) {
      const u = x + s * .266;
      a.box(p.slate, [u, .113, port], [.095, .058, .116]);
      a.box(p.pearl, [u, .312, port], [.054, .34, .082]);
      a.box(p.cobalt, [u, .308, port + .044], [.039, .304, .008]);
      a.box(p.brass, [u - s * .0325, .365, port], [.008, .213, .042]);
      a.lamp(p.ice, [u, .412, port + .049], [.01, .091, .004]);
    }
    a.box(p.steel, [x, .487, port], [.59, .044, .079]);
    a.box(p.brass, [x, .512, port], [.595, .007, .098]);
    a.drum(p.cobalt, [x, .541, port], .065, .051, .053);
    a.drum(p.ice, [x, .568, port], .041, .005, .041, 16, undefined, true);
  });
  slide(line, 'studyLens/reader', [0, -.076, 0], [0, 0, 0], q => [0, -.076 * study.lens(beat(q)), 0], () => {
    a.box(p.slate, [x, .434, port], [.459, .038, .059]);
    a.drum(p.pearl, [x, .423, port], .068, .046);
    a.drum(p.brass, [x, .389, port], .043, .022, .06);
    a.drum(p.blue, [x, .372, port], .041, .012, .041, 16, undefined, true);
    for (const s of [-1, 1]) a.box(p.ochre, [x + s * .21, .433, port], [.035, .053, .073]);
  });
}

function archive(line: ProductionLine) {
  const a = line.kit, u = .315, v = -.183;
  line.fixed('studyFiles', () => {
    a.box(p.slate, [u, .104, v], [.229, .04, .291]);
    a.box(p.cobalt, [u, .356, v - .082], [.205, .464, .114]);
    for (const s of [-1, 1]) a.box(p.pearl, [u + s * .096, .358, v], [.016, .468, .245]);
    for (let k = 0; k < 8; k++) {
      const y = .151 + .057 * k;
      if (k !== 4) {
        a.box(p.steel, [u, y, v + .048], [.174, .049, .142]);
        a.box(p.frost, [u, y, v + .12], [.141, .033, .006]);
        a.box(p.brass, [u, y, v + .126], [.073, .012, .009]);
      }
    }
    for (const s of [-1, 1]) a.box(p.brass, [u + s * .07, .35, v + .048], [.018, .007, .142]);
    a.box(p.brass, [u, .598, v], [.213, .012, .255]);
    a.box(p.cobalt, [u, .621, v], [.196, .034, .228]);
    a.lamp(p.ice, [u, .621, v + .115], [.153, .008, .004]);
  });
  slide(line, 'studyFiles/drawer', [0, 0, 0], [0, 0, .128], q => [0, 0, .128 * study.file(beat(q))], () => {
    a.box(p.steel, [u, .358, v + .048], [.171, .009, .138]);
    a.box(p.ochre, [u, .379, v + .12], [.17, .05, .01]);
    a.box(p.pearl, [u, .379, v + .13], [.082, .012, .011]);
    for (let k = 0; k < 6; k++) a.box(k % 2 ? p.frost : p.glass, [u, .382, v - .01 + .021 * k], [.142, .039, .01]);
  });
}

function scanner(line: ProductionLine) {
  const a = line.kit;
  line.fixed('studyCrown', () => {
    a.box(p.carbon, [x, .117, -.331], [.175, .066, .152]);
    a.box(p.pearl, [x, .454, -.331], [.108, .608, .094]);
    a.box(p.cobalt, [x, .461, -.279], [.06, .562, .01]);
    a.box(p.steel, [x, .768, -.148], [.112, .052, .47]);
    a.box(p.brass, [x, .797, -.148], [.106, .008, .46]);
    a.drum(p.pearl, [x, .806, z], .079, .032, .043);
    a.drum(p.steel, [x, .7255, z], .046, .033);
  });
  line.turn('studyCrown/array', [x, .676, z], up, 0, TAU, q => -TAU * q.time / 16, () => {
    a.drum(p.cobalt, [x, .685, z], .059, .048, .052);
    a.hoop(p.brass, [x, .674, z], .195, .008);
    for (let i = 0; i < 3; i++) {
      const t = TAU * i / 3;
      a.box(p.steel, point(t, .11, .68), [.05, .024, .177], [0, t, 0]);
      a.drum(p.pearl, point(t, .195, .663), .04, .066, .048);
      a.drum(p.glass, point(t, .195, .619), .032, .022, .036);
      a.drum(i ? p.blue : p.amber, point(t, .195, .604), .029, .008, .029, 12, undefined, true);
    }
  });
}

export const createStudyTable = factory('research_center', (level, a) => {
  const line = new ProductionLine(a, level);
  table(line);
  microscope(line);
  if (level >= 2) archive(line);
  if (level >= 3) scanner(line);
  desk(line, 'stationDesk', [.323, .084, .345]);
  return line;
}, 'tradeDeck');
