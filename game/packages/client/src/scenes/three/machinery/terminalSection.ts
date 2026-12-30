/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
import { paint as p, TAU, type Atelier } from '../atelier';
import { portBerths } from '../../berthPlan';
import { flightCycles as drive, FlightLine, rail } from '../architecture/flightCycles';
import { up } from '../architecture/motionPlan';
import { factory, flightDesk } from './factoryStation';
import { towards } from './sectionDetails';

/** A cut through the terminal. Each pair of guides leads to a different
 * size of berth. The pedestal between them carries the radar drive. */
function terminal(level: number, a: Atelier) {
  const line = new FlightLine(a, level);
  flightDesk(line, 'portDesk', [.012, .084, .335]);
  const z = -.204;
  line.fixed('watchWheel', () => {
    a.drum(p.slate, [0, .108, z], .146, .048, .132, 16);
    a.drum(p.joint, [0, .231, z], .089, .198, .089, 16);
    for (let i = 0; i < 10; i++) {
      const t = i * TAU / 10;
      a.box(p.frost, [.094 * Math.sin(t), .224, z + .094 * Math.cos(t)], [.023, .184, .014], [0, t, 0]);
    }
    a.drum(p.ochre, [0, .338, z], .114, .016, .114, 20);
    a.drum(p.steel, [0, .356, z], .083, .02, .083, 20);
    for (const x of [-.04, 0, .04]) {
      a.box(p.carbon, [x, .097, .087], [.036, .026, .344]);
      a.lamp(p.blue, [x, .112, .098], [.012, .003, .248]);
    }
  });
  line.turn('watchWheel/ring', [0, .366, z], up, 0, TAU, drive.watch, () => {
    a.drum(p.cobalt, [0, .383, z], .124, .034, .124, 24);
    for (let i = 0; i < 24; i++) {
      const t = i * TAU / 24;
      a.box(i % 6 ? p.brass : p.pearl, [.131 * Math.sin(t), .383, z + .131 * Math.cos(t)],
        [.018, .028, .021], [0, t, 0]);
    }
    a.hoop(p.steel, [0, .4, z], .099, .007);
    a.drum(p.carbon, [0, .422, z], .048, .044, .032);
    a.box(p.ochre, [0, .457, z], [.27, .026, .042]);
    a.lamp(p.ice, [.11, .474, z], [.042, .009, .032]);
    for (let i = -3; i <= 3; i++) a.box(p.joint, [i * .027, .462, z + .022], [.012, .012, .004]);
  });

  for (const [i, size] of portBerths(level).entries()) {
    const tier = size === 's' ? 0 : size === 'm' ? 1 : 2;
    const name = ['smallGates', 'mediumGates', 'largeGates'][tier]!;
    const sign = i % 2 ? 1 : -1;
    const x = sign * (.214 + tier * .046), bed = .155 + .154 * tier, start = .12 - .24 * tier;
    const width = .132 + .036 * tier, paint = [p.mint, p.cobalt, p.terra][tier]!;
    line.fixed(name + '/frame-' + i, () => {
      for (const k of [-1, 1]) {
        const u = x + k * (width / 2 - .016);
        a.box(p.joint, [u, .093, start + .08], [.055, .018, .181]);
        a.box(p.slate, [u, (bed + .092) / 2, start + .08], [.03, bed - .092, .124]);
        a.box(p.steel, [u, bed - .007, start + .094], [.034, .014, .215]);
        if (tier) for (let j = 0; j < tier + 1; j++)
          a.box(p.ochre, [u, .133 + .1 * j, start + .144], [.03, .014, .006]);
      }
      a.box(paint, [x, bed - .022, start + .092], [width + .016, .021, .196]);
      a.box(p.carbon, [x, bed + .034, start], [width, .096, .035]);
      a.box(p.pearl, [x, bed + .087, start], [width + .01, .01, .05]);
      for (const k of [-1, 1]) a.lamp(p.blue, [x + k * .038, bed + .094, start], [.024, .006, .032]);
    });
    rail(line, name + '/head-' + i, [0, 0, .079], q => drive.gate(q, i), () => {
      const head = start + .141;
      a.box(p.carbon, [x, bed + .008, head - .046], [width, .016, .121]);
      a.box(paint, [x, bed + .043, head - .057], [width, .054, .112]);
      a.box(p.pearl, [x, bed + .075, head - .056], [width + .007, .01, .128]);
      a.box(p.joint, [x, bed + .044, head + .005], [width - .012, .06, .012]);
      for (let j = 0; j <= tier; j++) {
        const u = x + (j - tier / 2) * .052;
        a.drum(p.steel, [u, bed + .044, head + .018], .022, .021, .022, 12, towards);
        a.drum(p.glass, [u, bed + .044, head + .031], .016, .005, .016, 12, towards);
      }
      for (const k of [-1, 1]) {
        a.box(p.brass, [x + k * width / 2, bed + .042, head - .053], [.01, .036, .079]);
        a.lamp(p.amber, [x + k * (width / 2 - .016), bed + .085, head - .033], [.011, .009, .062]);
      }
    });
  }
  return line;
}
export const createTerminal = factory('spaceport', terminal);
