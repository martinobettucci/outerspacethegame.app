/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
import { paint as p } from '../atelier';
import { coupling, gasDraw, gate, loadPath, oreStream, outlets, truckPath } from '../architecture/handoff';
import { type ProductionLine, stroke } from '../architecture/stroke';
import { towards } from './sectionDetails';

const z = .37, start = -.245, sides = [-1, 1];

/** The underground truck has a low electric tractor and an open wagon.
 * Its axles, charge and bottle use the site's existing delivery stroke. */
function rail(line: ProductionLine, twin: boolean, gas?: number) {
  const a = line.kit, track = truckPath(twin);
  line.fixed('truck', () => {
    for (const s of sides) {
      a.box(p.steel, [0, .089, z + s * .041], [.884, .01, .019]);
      for (const x of [-.438, .438]) a.box(p.ochre, [x, .108, z + s * .041], [.014, .028, .024]);
    }
    for (let i = 0; i < 18; i++) {
      const x = -.425 + .05 * i;
      a.box(p.slate, [x, .088, z], [.019, .008, .148]);
      a.box(p.brass, [x, .094, z + .062], [.008, .005, .009]);
    }
    for (const x of [-.422, -.152]) {
      for (const s of sides) a.box(p.steel, [x, .161, z + s * .078], [.016, .154, .014]);
      a.box(p.ochre, [x, .236, z], [.022, .013, .169]);
      a.lamp(p.ice, [x, .227, z], [.017, .005, .111]);
    }
    // A cut arch at the end of the run shows the return of the load.
    for (const s of sides) a.box(p.steel, [-.287, .237, z + s * .073], [.289, .016, .024]);
    for (let k = 0; k < 5; k++) a.box(p.carbon, [-.395 + .054 * k, .242, z], [.021, .008, .145]);
  });
  line.travel('truck/chassis', track, () => {
    a.box(p.joint, [start - .036, .1225, z], [.218, .027, .067]);
    a.box(p.ochre, [start - .111, .1585, z], [.066, .045, .09]);
    a.box(p.carbon, [start - .11, .188, z], [.061, .014, .078]);
    for (let k = 0; k < 4; k++) a.box(p.frost, [start - .133 + .015 * k, .161, z + .046], [.008, .024, .004]);
    for (const s of sides) {
      a.lamp(p.ice, [start - .145, .157, z + s * .032], [.004, .012, .014]);
      a.box(p.steel, [start + .069, .142, z + s * .045], [.009, .012, .017]);
    }
    a.box(p.slate, [start, .14, z], [.15, .008, .114]);
    if (gas !== undefined) {
      for (const s of sides) {
        a.drum(gas, [start + s * .04, .168, z], .024, .048, .024, 12);
        a.drum(p.frost, [start + s * .04, .192, z], .024, .01, .01, 12);
        a.drum(p.brass, [start + s * .04, .168, z], .025, .006, .025, 12);
      }
      a.beam(p.brass, [start - .04, .196, z], [start + .04, .196, z], .006);
      a.drum(p.steel, [start, .202, z], .017, .01, .017, 12);
    } else for (const s of sides) {
      a.box(p.terra, [start, .164, z + s * .05], [.141, .04, .008]);
      a.box(p.ochre, [start + s * .068, .164, z], [.008, .04, .095]);
      for (const k of [-1, 0, 1])
        a.box(p.steel, [start + k * .045, .164, z + s * .055], [.006, .04, .004]);
    }
  });
  for (const d of [-.113, -.043, .044]) {
    const x = start + d;
    line.tyre('truck/axle' + d, [x, .115, z], .021, track, () => {
      for (const s of sides) {
        a.drum(p.steel, [x, .115, z + s * .03425], .006, .0015, .006, 8, towards);
        a.drum(p.carbon, [x, .115, z + s * .041], .021, .012, .021, 12, towards);
        a.drum(p.ochre, [x, .115, z + s * .0485], .013, .003, .013, 8, towards);
        a.box(p.pearl, [x, .121, z + s * .051], [.005, .009, .002]);
      }
    });
  }
}

export function tip(line: ProductionLine, ore: number) {
  const twin = line.level >= 2, a = line.kit;
  rail(line, twin);
  line.travel('truck/charge', loadPath(twin), () => {
    for (const x of [-.035, 0, .035]) for (const k of sides)
      a.drum(ore, [start + x, .155, z + .018 * k], .016, .022, .008, 5);
  });
  for (const [i, x] of outlets.slice(0, twin ? 2 : 1).entries()) {
    const id = i ? 'split' : 'hopper';
    line.fixed(id, () => {
      a.beam(p.slate, [x, .255, .289], [x, .255, z], .019, .021, false, 10);
      a.drum(p.brass, [x, .24, z], .024, .034, .021, 10);
      for (const s of sides) a.box(p.frost, [x + .019, .216, z + .027 * s], [.098, .013, .007]);
    });
    line.travel(id + '/slide', gate(i, twin), () => {
      a.box(p.terra, [x, .216, z], [.035, .011, .042]);
      a.lamp(p.amber, [x, .216, z + .022], [.024, .007, .002]);
    });
    line.travel(id + '/stream', oreStream(i, twin), () =>
      a.drum(ore, [x, .197, z], .007, .022, .014, 7));
  }
}

export function fill(line: ProductionLine, gas: number) {
  rail(line, false, gas);
  const a = line.kit, x = outlets[0];
  line.fixed('coupler', () => {
    for (const s of sides) {
      a.box(p.slate, [x + s * .083, .216, .259], [.022, .264, .03]);
      a.box(p.frost, [x + s * .083, .346, .317], [.021, .023, .144]);
      a.box(p.brass, [x + s * .02, .292, z], [.007, .054, .042]);
      a.beam(p.steel, [x + s * .083, .28, .26], [x + s * .083, .338, z], .007);
    }
    a.box(p.carbon, [x, .342, z], [.198, .042, .062]);
    a.box(p.glass, [x, .342, .403], [.155, .023, .006]);
    a.beam(p.brass, [x, .347, .218], [x, .347, .34], .012);
  });
  line.move('coupler/hose', { kind: 'column', floor: .281, track: coupling },
    (j, q) => j.stretch(1, .321, 1 - stroke(coupling, q.time).y / .008),
    () => a.drum(p.mint, [x, .317, z], .009, .008, .009, 10));
  line.travel('coupler/nozzle', coupling, () => {
    a.drum(p.steel, [x, .28, z], .011, .066, .011, 10);
    a.drum(p.terra, [x, .243, z], .014, .008, .014, 12);
    a.drum(p.brass, [x, .253, z], .015, .009, .015, 8);
  });
  line.flow('coupler', [x - .066, .342, .412], [x + .066, .342, .412], .009, 0, gasDraw);
}
