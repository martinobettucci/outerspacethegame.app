/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
import type { Vector3 } from 'three';
import { paint as p, TAU, type XYZ } from '../atelier';
import { face } from '../architecture/motionPlan';
import type { ProductionLine } from '../architecture/stroke';
import { across, cell, towards } from './sectionDetails';
import { sleepers } from './serviceStation';

const sides = [-1, 1], y = .603, z = -.204;
const trackerX = (i: number) => i ? -.011 : -.257;

/** Separate the two components of the table normal. A toothed quadrant
 * shows each bearing, including the last few degrees before its berth.
 * Two projections avoid a discontinuous azimuth flip at the zenith. */
function tracking(line: ProductionLine, normal: Vector3, i: number) {
  const a = line.kit, x = trackerX(i), axis: XYZ = i ? [1, 0, 0] : face;
  const along: XYZ = i ? across : towards;
  const at = (u: number, v: number, w: number): XYZ => i ? [x + w, y + v, z + u] : [x + u, y + v, z + w];
  const size = (u: number, v: number, w: number): XYZ => i ? [w, v, u] : [u, v, w];
  const id = i ? 'tilt' : 'traverse';
  line.fixed(id, () => {
    for (const s of sides) {
      a.box(p.slate, at(0, -.496, s * .062), size(.148, .046, .054));
      a.box(p.steel, at(0, -.258, s * .062), size(.059, .452, .031));
      a.box(p.ochre, at(0, -.136, s * .062), size(.079, .027, .039));
      a.drum(p.brass, at(0, 0, s * .062), .057, .05, .057, 16, along);
      a.drum(p.slate, at(0, 0, s * .094), .041, .014, .041, 12, along);
      for (let j = -1; j <= 1; j++) a.box(p.frost, at(j * .015, -.054, s * .08), size(.006, .021, .005));
    }
    for (let k = -7; k <= 7; k++) {
      const t = TAU * k / 28;
      a.box(k % 2 ? p.ochre : p.frost, at(.158 * Math.sin(t), -.158 * Math.cos(t), -.017),
        size(.036, .01, .036), i ? [-t, 0, 0] : [0, 0, t]);
    }
    a.box(p.steel, at(0, -.158, -.047), size(.048, .026, .057));
    a.beam(p.brass, at(0, -.28, -.062), [x, .323, -.311], .012);
    a.beam(p.steel, [x, .323, -.311], [x, .18, -.311], .013);
  });
  line.turn(id + '/quadrant', [x, y, z], axis, -TAU / 4, TAU / 4,
    () => Math.asin(Math.max(-1, Math.min(1, i ? normal.z : -normal.x))), () => {
      a.drum(p.carbon, [x, y, z], .038, .074, .038, 16, along);
      a.drum(p.slate, [x, y, z], .103, .026, .103, 24, along);
      a.drum(p.brass, at(0, 0, .016), .086, .008, .086, 24, along);
      a.drum(p.steel, at(0, 0, .023), .068, .006, .068, 16, along);
      for (let k = 0; k < 24; k++) {
        const t = k * TAU / 24;
        a.box(k % 3 ? p.steel : p.brass, at(.113 * Math.sin(t), -.113 * Math.cos(t), 0),
          size(.017, .024, .021), i ? [-t, 0, 0] : [0, 0, t]);
      }
      a.box(p.terra, at(0, .086, .029), size(.017, .109, .009));
      a.box(p.pearl, at(0, .133, .029), size(.029, .013, .012));
      a.box(p.ochre, at(0, .13, 0), size(.06, .018, .044));
    });
}

function inverter(line: ProductionLine, x: number, paired: boolean) {
  const a = line.kit, id = paired ? 'secondBank' : 'inverter', fanY = .321;
  line.fixed(id, () => {
    a.box(p.slate, [x, .104, .052], [.363, .04, .278]);
    a.box(p.frost, [x, .132, .052], [.35, .016, .274]);
    // The iron closes behind and below both exposed windings.
    for (const side of sides) {
      const u = x + side * .093;
      a.box(p.carbon, [u, .253, .061], [.063, .232, .063]);
      a.drum(p.steel, [u, .154, .061], .074, .023, .074, 12);
      for (let i = 0; i < 11; i++) {
        const colour = side === 1 ? p.terra : p.ochre;
        const t = .173 + .014 * i;
        a.drum(i % 3 ? colour : p.brass, [u, t, .061], .066, .012, .066, 14);
      }
      a.drum(p.steel, [u, .333, .061], .075, .026, .075, 14);
      a.drum(p.pearl, [u, .364, .061], .021, .053, .021, 12);
      a.drum(p.brass, [u, .393, .061], .031, .017, .031, 10);
      a.beam(p.brass, [u, .393, .061], [u, .393, -.046], .008);
      a.beam(p.steel, [u, .393, -.046], [u, .339, -.046], .009);
      a.box(p.steel, [u, .244, -.06], [.116, .208, .036]);
      for (let i = 0; i < 7; i++) a.box(p.frost, [u - .045 + .015 * i, .252, -.027], [.007, .215, .031]);
      a.lamp(side === 1 ? p.amber : p.ice, [u, .156, .141], [.072, .009, .006]);
    }
    a.box(p.carbon, [x, .355, .061], [.312, .018, .073]);
    a.box(p.slate, [x, .129, -.14], [.04, .09, .207]);
    a.beam(p.ochre, [x, .17, -.141], [x, .17, -.051], .014);
    a.box(p.glass, [x, .128, .187], [.301, .014, .009]);
    a.box(p.ochre, [x, .095, .224], [.026, .018, .067]);
    // The rack stands in the foreground. Suspend each fan from the
    // iron yoke so a player can see it spin above the cell contacts.
    a.box(p.steel, [x, .355, .133], [.049, .016, .072]);
    a.box(p.steel, [x, fanY, .172], [.112, .116, .017]);
    a.drum(p.joint, [x, fanY, .185], .053, .009, .053, 16, towards);
    for (const side of sides) {
      a.box(p.ochre, [x + side * .056, fanY, .198], [.006, .115, .016]);
      a.box(p.steel, [x, fanY + side * .056, .198], [.106, .006, .016]);
    }
  });
  for (const s of sides) {
    const u = x + s * .097;
    line.flow(id + '/' + s, [u - .047, .128, .196], [u + .047, .128, .196], .007, paired ? .5 : 0);
  }
  const pivot: XYZ = [x, fanY, .196];
  line.turn(id + '/impeller', pivot, face, -Math.PI, Math.PI, q => (paired ? -1 : 1) * q.time * TAU, () => {
    a.drum(p.brass, pivot, .013, .013, .013, 12, towards);
    for (let k = 0; k < 6; k++) {
      const t = k * TAU / 6;
      a.box(k ? p.mint : p.pearl, [x + .031 * Math.cos(t), fanY + .031 * Math.sin(t), .196],
        [.034, .014, .007], [0, 0, t + .21]);
    }
  });
}

function rack(line: ProductionLine) {
  const a = line.kit;
  line.fixed('fuelRack', () => {
    a.box(p.slate, [0, .111, .319], [.797, .054, .124]);
    a.box(p.carbon, [0, .144, .319], [.786, .012, .115]);
    for (let i = 0; i < 10; i++) cell(a, [(i - 4.5) * .074, .15, .319]);
    for (const s of sides) {
      for (const x of [-.383, 0, .383]) a.box(p.steel, [x, .219, .319 + s * .051], [.013, .167, .016]);
      a.box(p.ochre, [0, .29, .319 + s * .051], [.78, .013, .016]);
    }
    a.box(p.brass, [0, .287, .319], [.733, .022, .018]);
    for (let i = 0; i < 10; i++) a.box(p.steel, [(i - 4.5) * .074, .274, .319], [.016, .005, .017]);
    a.box(p.glass, [0, .109, .383], [.721, .024, .005]);
  });
  line.flow('fuelRack', [-.344, .109, .394], [.344, .109, .394], .014);
}

function switchboard(line: ProductionLine) {
  const a = line.kit, x = .261, h = .469;
  line.fixed('solarMeter', () => {
    a.box(p.carbon, [x, .107, -.216], [.267, .046, .258]);
    a.box(p.slate, [x, .323, -.237], [.183, .386, .168]);
    a.box(p.ochre, [x, .529, -.213], [.195, .026, .228]);
    a.box(p.frost, [x, .45, -.137], [.181, .144, .038]);
    a.drum(p.brass, [x, h, -.113], .059, .014, .059, 22, towards);
    a.drum(p.pearl, [x, h, -.104], .052, .005, .052, 22, towards);
    a.beam(p.brass, [-.011, .18, -.311], [x, .18, -.311], .014);
    for (let j = -5; j <= 5; j++) {
      const t = j * .24;
      a.box(j > 3 ? p.terra : p.joint, [x + .044 * Math.sin(t), h + .044 * Math.cos(t), -.1],
        [.003, .01, .002], [0, 0, -t]);
    }
    for (let j = -2; j <= 2; j++) {
      const u = x + .034 * j;
      a.box(p.steel, [u, .271, -.139], [.029, .184, .029]);
      a.drum(j % 2 ? p.cobalt : p.pearl, [u, .316, -.119], .012, .063, .012, 8);
      for (const s of sides) a.drum(p.brass, [u, .316 + s * .036, -.119], .014, .01, .014, 8);
      a.lamp(p.ice, [u, .37, -.116], [.021, .009, .006]);
      a.beam(j % 2 ? p.terra : p.ochre, [u, .279, -.119], [u, .201, -.119], .006);
    }
    // A branch to each bank lies below the electrical rack.
    for (const u of [-.204, .204]) {
      a.box(p.steel, [u, .107, -.165], [.029, .045, .255]);
      a.box(p.brass, [u, .099, .229], [.043, .03, .146]);
    }
  });
  const dial: XYZ = [x, h, -.089];
  line.turn('solarMeter/needle', dial, face, -1.2, 1.2, q => 1.2 - 2.4 * q.pressure, () => {
    a.drum(p.black, dial, .007, .02, .007, 8, towards);
    a.box(p.terra, [x, h + .019, -.089], [.004, .045, .005]);
  });
}

function distributor(line: ProductionLine) {
  const a = line.kit;
  line.fixed('bus', () => {
    for (const x of [.153, .374]) {
      a.box(p.slate, [x, .376, -.207], [.054, .584, .1]);
      a.box(p.frost, [x, .688, -.207], [.075, .042, .149]);
      for (let k = 0; k < 9; k++) {
        a.box(k % 3 ? p.steel : p.ochre, [x, .19 + .042 * k, -.152], [.049, .011, .025]);
      }
      a.beam(p.brass, [x, .557, -.126], [x, .423, -.126], .011);
      const lead = x < .2 ? .111 : .297;
      a.beam(p.terra, [x, .423, -.126], [lead, .423, -.046], .011);
      a.beam(p.ochre, [lead, .423, -.046], [lead, .393, -.046], .01);
      a.box(p.steel, [x, .545, -.14], [.052, .019, .061]);
    }
    a.box(p.carbon, [.26, .714, -.207], [.347, .027, .177]);
    for (const x of [.128, .216, .304, .392]) {
      a.drum(p.steel, [x, .783, -.207], .025, .112, .025, 10);
      for (let i = 0; i < 5; i++) a.drum(p.pearl, [x, .739 + .019 * i, -.207], .037, .01, .037, 12);
      a.drum(p.brass, [x, .841, -.207], .029, .017, .029, 12);
      a.lamp(p.amber, [x, .717, -.115], [.042, .011, .007]);
    }
    a.box(p.ochre, [.26, .858, -.207], [.352, .018, .039]);
    a.box(p.steel, [.26, .856, -.207], [.212, .019, .062]);
    a.box(p.steel, [.264, .56, -.174], [.214, .023, .072]);
    a.box(p.terra, [.264, .613, -.19], [.161, .091, .064]);
    a.box(p.glass, [.264, .613, -.154], [.136, .032, .011]);
  });
  line.flow('bus', [.205, .613, -.139], [.323, .613, -.139], .014);
}

export function hall(line: ProductionLine, normal: Vector3) {
  sleepers(line.kit, -.396, .411);
  tracking(line, normal, 0);
  tracking(line, normal, 1);
  line.fixed('inverter', () => line.kit.beam(p.steel, [-.257, .18, -.311], [-.011, .18, -.311], .016));
  inverter(line, -.204, false);
  rack(line);
  switchboard(line);
  if (line.level >= 2) inverter(line, .204, true);
  if (line.level >= 3) distributor(line);
}
