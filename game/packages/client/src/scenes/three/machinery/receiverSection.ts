/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
import { paint as p, TAU, type Atelier } from '../atelier';
import { flightCycles as drive, FlightLine, rail } from '../architecture/flightCycles';
import { face } from '../architecture/motionPlan';
import { factory, flightDesk } from './factoryStation';
import { across, towards } from './sectionDetails';

/** Expose the toothed drive and receiver bed under the closed dish.
 * The weather wheel and the scan carriage occupy separate optical paths. */
function receiver(level: number, a: Atelier) {
  const line = new FlightLine(a, level);
  flightDesk(line, 'skyDesk', [.354, .084, .363]);
  const x = -.147, y = .352;
  line.fixed('skyRing', () => {
    a.box(p.joint, [x, .113, -.074], [.501, .058, .266]);
    a.box(p.slate, [x, .316, -.124], [.367, .348, .093]);
    a.drum(p.carbon, [x, y, -.062], .211, .038, .211, 24, towards);
    a.drum(p.frost, [x, y, -.021], .075, .044, .075, 16, towards);
    for (const s of [-1, 1]) {
      a.box(p.cobalt, [x + s * .219, .28, -.106], [.058, .288, .1]);
      a.lamp(p.ice, [x + s * .219, .335, -.053], [.018, .11, .006]);
      a.beam(p.frost, [x + s * .211, .142, -.197], [x + s * .193, .402, -.156], .014);
    }
    for (let i = 0; i < 13; i++) {
      const t = (i - 6) * Math.PI / 14;
      a.box(p.ochre, [x + .213 * Math.sin(t), y + .213 * Math.cos(t), -.032], [.039, .015, .034], [0, 0, -t]);
    }
  });
  line.turn('skyRing/drive', [x, y, 0], face, 0, TAU, drive.sky, () => {
    a.hoop(p.ochre, [x, y, .026], .166, .023, [0, 0, 0]);
    a.hoop(p.steel, [x, y, .036], .145, .009, [0, 0, 0]);
    for (let i = 0; i < 32; i++) {
      const t = i * TAU / 32;
      a.box(p.brass, [x + .192 * Math.sin(t), y + .192 * Math.cos(t), .026], [.018, .029, .043], [0, 0, -t]);
      if (!(i % 4)) {
        a.box(i ? p.pearl : p.terra, [x + .092 * Math.sin(t), y + .092 * Math.cos(t), .025], [.032, .138, .036], [0, 0, -t]);
        a.drum(p.joint, [x + .127 * Math.sin(t), y + .127 * Math.cos(t), .046], .009, .008, .009, 8, towards);
      }
    }
    a.drum(p.steel, [x, y, .031], .065, .06, .063, 16, towards);
    a.drum(p.mint, [x, y, .074], .043, .026, .043, 12, towards);
    a.box(p.pearl, [x, y, .09], [.014, .062, .007]);
  });

  line.fixed('focusBed', () => {
    a.box(p.slate, [-.041, .118, .249], [.685, .068, .201]);
    for (const s of [-1, 1]) {
      const u = -.041 + s * .283;
      a.box(p.pearl, [u, .177, .249], [.088, .05, .176]);
      a.drum(p.cobalt, [u, .26, .249], .089, .112, .089, 16, across);
      a.drum(p.steel, [u - s * .064, .26, .249], .069, .017, .069, 16, across);
      a.drum(p.glass, [u - s * .078, .26, .249], .052, .012, .052, 16, across);
      a.drum(p.frost, [-.041, .169, .249 + s * .068], .013, .5, .013, 8, across);
    }
    for (let i = -7; i <= 7; i++) {
      a.box(i % 5 ? p.frost : p.amber, [-.041 + i * .027, .132, .351], [.007, i % 5 ? .018 : .036, .005]);
    }
  });
  rail(line, 'focusBed/slide', [.216, 0, 0], drive.focus, () => {
    a.box(p.ochre, [-.149, .194, .249], [.12, .024, .17]);
    a.drum(p.joint, [-.149, .26, .249], .066, .137, .066, 16, across);
    for (let j = -2; j <= 2; j++)
      a.drum(j ? p.steel : p.mint, [-.149 + j * .024, .26, .249], .073, .012, .073, 16, across);
    a.lamp(p.ice, [-.149, .199, .335], [.053, .012, .006]);
  });

  if (level >= 2) {
    const x = .253, y = .473;
    line.fixed('weatherDisc', () => {
      a.box(p.steel, [x, .117, -.133], [.235, .066, .227]);
      a.box(p.mint, [x, .307, -.151], [.116, .314, .093]);
      for (const s of [-1, 1]) a.beam(p.frost, [x + s * .09, .149, -.154], [x + s * .054, .391, -.154], .012);
      a.drum(p.slate, [x, y, -.102], .079, .102, .079, 12, towards);
      a.drum(p.brass, [x, y, -.028], .022, .046, .022, 12, towards);
      a.box(p.carbon, [x, .271, .091], [.071, .374, .051]);
      a.drum(p.steel, [x, y - .107, .077], .049, .045, .049, 12, towards);
    });
    line.turn('weatherDisc/wheel', [x, y, 0], face, 0, TAU, drive.weather, () => {
      a.drum(p.slate, [x, y, .011], .152, .032, .152, 32, towards);
      a.hoop(p.frost, [x, y, .027], .152, .009, [0, 0, 0]);
      a.drum(p.pearl, [x, y, .039], .045, .023, .044, 12, towards);
      for (const [j, colour] of [p.blue, p.glass, p.amber, p.terra, p.plasma, p.mint, p.ice, p.cobalt].entries()) {
        const t = j * TAU / 8, u = x + .107 * Math.sin(t), v = y + .107 * Math.cos(t);
        a.drum(p.carbon, [u, v, .032], .039, .011, .039, 12, towards);
        a.drum(colour, [u, v, .04], .031, .005, .031, 12, towards);
      }
    });
  }
  if (level >= 3) {
    line.fixed('scanHead', () => {
      for (const x of [-.383, .383]) {
        a.box(p.carbon, [x, .106, -.322], [.104, .044, .19]);
        a.box(p.slate, [x, .422, -.34], [.056, .588, .066]);
        a.box(p.ochre, [x, .686, -.307], [.081, .142, .167]);
        for (let j = 0; j < 5; j++) a.box(p.steel, [x, .184 + j * .092, -.302], [.068, .023, .013]);
      }
      a.box(p.carbon, [0, .698, -.346], [.732, .106, .036]);
      for (let j = -18; j <= 18; j++)
        a.box(j % 4 ? p.blue : p.plasma, [j * .018, .695, -.327], [.012, .024 + .053 * Math.abs(Math.sin(j * .31)), .003]);
      for (const sign of [-1, 1]) a.drum(p.frost, [0, .699 + sign * .052, -.277], .014, .697, .014, 8, across);
    });
    rail(line, 'scanHead/reader', [.468, 0, 0], drive.scan, () => {
      a.box(p.frost, [-.234, .699, -.24], [.137, .148, .046]);
      a.box(p.cobalt, [-.234, .699, -.207], [.109, .122, .021]);
      for (const s of [-1, 1]) a.box(p.carbon, [-.234 + s * .048, .699, -.193], [.012, .1, .012]);
      a.lamp(p.blue, [-.234, .699, -.195], [.042, .075, .008]);
    });
  }
  return line;
}
export const createReceiver = factory('telescope', receiver);
