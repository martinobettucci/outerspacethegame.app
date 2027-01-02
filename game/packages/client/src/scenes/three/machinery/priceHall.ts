/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
import { ammLpFeeBp, AUCTION_MARKET_LEVEL, MARKET_SLOTS_BY_LEVEL } from '@atg/shared';
import { paint as p, TAU, type XYZ } from '../atelier';
import { beat, slide } from '../architecture/factoryCycles';
import { face } from '../architecture/motionPlan';
import { priceMark, quote } from '../architecture/stationCycles';
import { ProductionLine } from '../architecture/stroke';
import { factory } from './factoryStation';
import { desk, towards } from './sectionDetails';

function counter(line: ProductionLine, index: number) {
  const x = -.291 + index * .228, z = .312, a = line.kit;
  const name = ['counterA', 'counterB', 'counterC'][index]!;
  line.fixed(name, () => {
    a.box(p.slate, [x, .093, z], [.198, .018, .125]);
    a.box(p.pearl, [x, .129, z], [.18, .054, .112]);
    a.box(p.brass, [x, .162, z], [.207, .012, .139]);
    a.box(p.glass, [x, .131, z + .059], [.148, .031, .006]);
    a.box(p.steel, [x, .192, z - .043], [.125, .048, .017]);
    a.box(p.carbon, [x, .193, z - .033], [.111, .032, .004]);
    for (const s of [-1, 0, 1]) {
      a.box(s < 0 ? p.ochre : s > 0 ? p.mint : p.frost, [x + s * .044, .111, z + .061], [.028, .006, .004]);
      a.lamp(p.amber, [x + s * .03, .194, z - .03], [.018, s ? .007 : .016, .002]);
    }
    for (let k = 0; k <= index; k++) a.box(p.cobalt, [x + .014 * (k - index / 2), .17, z + .034], [.008, .004, .031]);
  });
  // This is a light on the panel, not a lever with an audible stroke.
  slide(line, name + '/selector', [-.044, 0, 0], [.044, 0, 0], q => [.044 * priceMark(q.quotes, index), 0, 0],
    () => a.lamp(p.ice, [x, .131, z + .064], [.022, .018, .003]));
}

function balance(line: ProductionLine) {
  const a = line.kit, x = -.097, y = .405, z = .007, span = .209, tilt = .16;
  line.fixed('priceBeam', () => {
    a.drum(p.slate, [x, .108, z], .095, .048, .083, 16);
    a.drum(p.brass, [x, .141, z], .076, .018, .067, 16);
    for (const s of [-1, 1]) {
      const v = z + s * .054;
      a.beam(p.cobalt, [x, .146, v], [x, y, v], .025, .017, false, 12);
      a.drum(p.brass, [x, y, z + s * .042], .036, .047, .036, 16, towards);
      a.drum(p.pearl, [x, y, z + s * .069], .028, .007, .028, 16, towards);
    }
    a.hoop(p.ochre, [x, y, z - .085], .09, .009, [0, 0, Math.PI / 4], false, Math.PI / 2);
    for (const s of [-1, 1]) a.beam(p.brass, [x, y, z - .06], [x + s * .064, y + .064, z - .085], .005);
  });
  line.turn('priceBeam/arm', [x, y, z], face, -tilt, tilt, q => tilt * quote.tilt(beat(q)), () => {
    a.drum(p.steel, [x, y, z], .013, .037, .013, 12, towards);
    a.box(p.brass, [x, y, z], [.452, .018, .029]);
    a.box(p.pearl, [x, y + .011, z], [.401, .007, .016]);
    a.box(p.ochre, [x, y + .05, z], [.009, .09, .009]);
    for (const s of [-1, 1]) a.drum(p.slate, [x + s * span, y, z], .019, .032, .019, 12, towards);
  });
  // Each tray hangs vertically. Follow the end of the beam along its arc
  // without rotating the suspension or claiming any stock on the pans.
  for (const s of [-1, 1]) {
    const u = x + s * span;
    slide(line, 'priceBeam/pan' + s, [-.003, -.034, 0], [.003, .034, 0], q => {
      const t = tilt * quote.tilt(beat(q));
      return [s * span * (Math.cos(t) - 1), s * span * Math.sin(t), 0];
    }, () => {
      // A fork on the two flat faces of the pin keeps the hanging
      // wires away from the rotating beam, including at the stops.
      for (const side of [-1, 1]) {
        const v = z + side * .019;
        a.drum(p.brass, [u, y, v], .008, .006, .008, 10, towards);
        a.box(p.steel, [u, y - .014, v], [.007, .022, .006]);
      }
      a.box(p.steel, [u, y - .024, z], [.01, .006, .044]);
      const c = s < 0 ? p.ochre : p.mint;
      a.drum(p.brass, [u, .231, z], .071, .018, .087, 20);
      a.drum(c, [u, .242, z], .08, .004, .08, 20);
      for (let k = 0; k < 3; k++) {
        const t = k * TAU / 3;
        a.beam(p.frost, [u, y - .025, z], [u + .076 * Math.sin(t), .241, z + .076 * Math.cos(t)], .0035);
      }
    });
  }
}

function pool(line: ProductionLine) {
  const a = line.kit;
  line.fixed('poolPair', () => {
    for (const x of [-.298, -.057]) {
      a.drum(p.slate, [x, .113, -.287], .116, .058, .097, 16);
      a.drum(x < -.2 ? p.ochre : p.mint, [x, .328, -.287], .086, .372, .086, 20);
      for (const y of [.156, .251, .402, .495]) a.drum(p.steel, [x, y, -.287], .093, .015, .093, 16);
      a.drum(p.pearl, [x, .537, -.287], .09, .046, .044, 16);
      a.drum(p.brass, [x, .577, -.287], .031, .034);
      for (const s of [-1, 1]) a.box(p.pearl, [x + .041 * s, .325, -.207], [.014, .315, .016]);
      a.box(p.glass, [x, .325, -.199], [.021, .156, .009]);
      a.beam(p.brass, [x, .594, -.287], [x, .635, -.287], .014);
    }
    a.beam(p.brass, [-.298, .635, -.287], [-.057, .635, -.287], .014);
    a.drum(p.slate, [-.178, .635, -.287], .042, .045, .042, 16, towards);
    a.drum(p.ice, [-.178, .635, -.262], .031, .005, .031, 16, towards, true);
  });
  const x = .315, z = .009;
  line.fixed('bidBox', () => {
    a.box(p.slate, [x, .102, z], [.212, .036, .201]);
    a.box(p.cobalt, [x, .223, z], [.167, .206, .161]);
    a.box(p.pearl, [x, .333, z], [.185, .014, .177]);
    for (const s of [-1, 1]) {
      a.box(p.brass, [x + s * .069, .227, z + .083], [.012, .204, .007]);
      a.box(p.steel, [x, .346, z + s * .046], [.176, .012, .065]);
      a.box(p.slate, [x + s * .065, .353, z], [.012, .002, .151]);
    }
    a.box(p.joint, [x, .341, z], [.116, .002, .025]);
    a.drum(p.brass, [x, .23, z + .089], .043, .018, .043, 16, towards);
    a.box(p.carbon, [x, .23, z + .1], [.008, .034, .004]);
  });
  slide(line, 'bidBox/cover', [0, 0, -.048], [0, 0, 0], q => [0, 0, -.048 * quote.flap(beat(q))], () => {
    a.box(p.ochre, [x, .36, z], [.142, .012, .043]);
    a.box(p.pearl, [x, .374, z], [.07, .017, .013]);
  });
}

function fee(line: ProductionLine) {
  const x = .248, y = .598, z = -.258, a = line.kit;
  const mark = (t: number, r: number, depth: number): XYZ => [x + r * Math.sin(t), y + r * Math.cos(t), z + depth];
  line.fixed('feeDial', () => {
    a.box(p.slate, [x, .11, z], [.264, .052, .179]);
    for (const s of [-1, 1]) a.box(p.pearl, [x + s * .078, .326, z], [.049, .38, .116]);
    a.drum(p.brass, [x, y, z], .168, .083, .168, 32, towards);
    a.drum(p.carbon, [x, y, z + .048], .15, .014, .15, 32, towards);
    for (let i = -6; i <= 6; i++) {
      const t = i * .273;
      a.box(i <= 0 ? p.mint : p.ochre, mark(t, .127, .06), [.011, .026, .009], [0, 0, -t]);
    }
    const ratio = ammLpFeeBp(line.level) / ammLpFeeBp(AUCTION_MARKET_LEVEL);
    a.beam(p.ice, [x, y, z + .069], mark(4 * (ratio - 1), .123, .069), .01, .003, true);
    a.drum(p.brass, [x, y, z + .073], .025, .013, .025, 12, towards);
  });
}

export const createPriceHall = factory('market', (level, a) => {
  const line = new ProductionLine(a, level);
  for (let i = 0; i < MARKET_SLOTS_BY_LEVEL[level as 1 | 2 | 3]; i++) counter(line, i);
  balance(line);
  if (level >= AUCTION_MARKET_LEVEL) pool(line);
  if (level >= 3) fee(line);
  desk(line, 'stationDesk', [.37, .084, .37]);
  return line;
}, 'tradeDeck');
