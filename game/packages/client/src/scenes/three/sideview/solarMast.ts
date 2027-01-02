/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
import * as T from 'three';
import { paint as p, TAU } from '../atelier';
import { GROUND, SEAT, UNIT } from './generatorPlant';
import { Kit } from './kit';
import { lamp } from './machines';
import type { Field } from './solarPlan';

export const GEAR_Y = -2.04;
export const GEAR_Z = .36;
const LADDER = 1.73;
export const LANDING = 1.84;
const lip = { bevel: .01 };

/** The fixed housing stops below the ball. A cut through the front of the
 * last sleeve exposes the pinion. No opaque cylinder behind that cut. */
export function tower(k: Kit, { level, pivot, landing, z }: Field) {
  k.part('solar mast', () => k.at([0, GROUND, z], 0, () => {
    const top = pivot - GROUND, deck = landing - GROUND, cut = top - 2.98;
    const tube = (y: number) => 1.196 - .468 * (y - SEAT) / (top - SEAT - .65);
    k.rod('machine', p.slate, [0, SEAT, 0], [0, SEAT + 1.46, 0], 2.366, 1.794, 24);
    k.rod('steel', p.carbon, [0, SEAT + 1.46, 0], [0, SEAT + 1.58, 0], 1.794, 1.794, 24);
    k.rod('paint', p.frost, [0, SEAT + 1.58, 0], [0, cut, 0], tube(SEAT + 1.58), tube(cut), 32);
    for (let y = 2.72; y < cut; y += 1.54) k.rod('steel', p.steel, [0, y, 0], [0, y + .048, 0], tube(y) + .013, tube(y) + .011, 32);
    for (let i = 0; i < 12; i++) k.at([0, 0, 0], (i + .5) * TAU / 12, () => {
      k.rod('steel', p.steel, [0, SEAT + 1.58, tube(SEAT + 1.58)], [0, cut, tube(cut)], .017);
      k.box('steel', p.steel, [0, SEAT + .72, 2.06], [.12, 1.48, .17], { rot: [-.37, 0, 0] });
    });
    for (const [phase, radius] of [[.16, .049], [.5, .042], [.86, .034]] as const) {
      // The top collar frames the opening. It follows the back of the cut.
      const centre = SEAT + phase * (top - SEAT - .65), r = radius * UNIT;
      if (phase === .86) {
        k.add('paint', p.ochre, new T.CylinderGeometry(r, r, .572, 24, 1, true, .94, TAU - 1.88).translate(0, centre, 0));
      } else {
        k.rod('paint', p.ochre, [0, centre - .286, 0], [0, centre + .286, 0], r, r, 24);
        for (let i = 0; i < 16; i++) k.at([0, 0, 0], TAU * i / 16, () =>
          k.rod('steel', p.brass, [0, centre, r - .01], [0, centre, r + .057], .048, .048, 6));
      }
    }
    const sleeve = new T.CylinderGeometry(.747, tube(cut), 1.799, 28, 1, true, .94, TAU - 1.88);
    k.add('paint', p.frost, sleeve.translate(0, cut + .9, 0));
    // A dark rear wall, two journals and the mouth of the bearing.
    k.box('machine', p.joint, [0, cut + .9, -.22], [1.32, 1.8, .26]);
    for (const s of [-1, 1]) k.box('steel', p.steel, [s * .659, cut + .9, .38], [.137, 1.8, .41]);
    for (const y of [cut, top - 1.25])
      k.rod('steel', p.carbon, [0, y - .08, 0], [0, y + .08, 0], .92, .92, 24);
    k.add('steel', p.brass, new T.TorusGeometry(.785, .092, 12, 40).rotateX(Math.PI / 2).translate(0, top - .965, 0));
    k.add('steel', p.slate, new T.CylinderGeometry(.785, .88, .22, 32, 1, true).translate(0, top - 1.086, 0));
    for (const x of [-.39, .39]) {
      k.rod('steel', p.brass, [x, cut + .12, .17], [x, cut + .48, .17], .102);
      k.rod('steel', p.frost, [x, cut + 1.4, .17], [x, cut + 1.64, .17], .08);
    }
    k.rod('steel', p.steel, [0, top + GEAR_Y, -.12], [0, top + GEAR_Y, GEAR_Z - .13], .16);
    lamp(k, p.amber, 2.1, [0, cut + 1.55, .4], [.99, .067, .08]);

    if (level > 1) for (const s of [-1, 1]) {
      const x = .157 * UNIT * s;
      // The inner half bears on the concrete lip, the outer half on the shoe.
      k.box('concrete', p.slate, [4.485 * s, .358, 0], [.59, .716, 1.8]);
      k.box('paint', p.ochre, [x, .716 + .43, 0], [1.404, .86, 1.768], { bevel: .09 });
      k.box('steel', p.carbon, [x, .716 + .11, 0], [1.42, .22, 1.8]);
      k.rod('steel', p.steel, [x, 1.38, 0], [s * 1.04, 4.72, 0], .416, .234, 14);
      k.rod('steel', p.slate, [x, 1.3, -.8], [x, 1.3, .81], .32, .32, 12);
      if (level === 3) {
        // Offset the two rear stays where they cross, behind the flared base.
        const back = -2.35 + s * .32;
        k.rod('steel', p.carbon, [x, 1.38, -.67], [s * 1.97, 2.26, back], .234);
        k.rod('steel', p.carbon, [s * 1.97, 2.26, back], [-s * .78, 3.393, back], .234);
        k.rod('steel', p.slate, [-s * .78, 3.393, back], [-s * .78, 3.393, -.73], .245);
        k.rod('steel', p.brass, [x, 1.3, .81], [x, 1.3, .94], .16, .16, 6);
      }
    }

    // Climb along the front right edge, through the gap in the parapet.
    const outline = new T.Shape();
    for (let i = 4; i <= 21; i++) {
      const a = i * TAU / 20, x = LANDING * Math.sin(a), z = -LANDING * Math.cos(a);
      if (i === 4) outline.moveTo(x, z); else outline.lineTo(x, z);
    }
    outline.closePath();
    k.add('steel', p.slate, new T.ExtrudeGeometry(outline, { depth: .18, bevelEnabled: false })
      .rotateX(-Math.PI / 2).translate(0, deck - .18, 0));
    const rail = (a: number, y: number) => [1.78 * Math.sin(a), deck + y, 1.78 * Math.cos(a)] as const;
    for (let i = 0; i < 20; i++) {
      if (i === 2 || i === 3) continue;
      const a = i * TAU / 20;
      k.rod('paint', p.ochre, rail(a, 0), rail(a, 1.05), .036);
      if (i !== 1) for (const y of [.14, .53, 1.04])
        k.rod('paint', p.amber, rail(a, y), rail(a + TAU / 20, y), y > 1 ? .042 : .029);
      if (!(i % 4)) k.rod('steel', p.steel, rail(a, -.18), [Math.sin(a), deck - .93, Math.cos(a)], .085);
    }
    // The feet clear the plinth. The handholds stay within the radius
    // of the parapet so even a grazing sun cannot trap the ladder.
    const rung = (s: number, y: number) => {
      const r = LADDER + .77 * Math.max(0, deck - y) / (deck - SEAT);
      return [(r + s * .316) * Math.SQRT1_2, y, (r - s * .316) * Math.SQRT1_2] as const;
    };
    for (const s of [-1, 1]) {
      k.rod('paint', p.ochre, rung(s, SEAT), rung(s, deck), .044);
      k.rod('paint', p.ochre, rung(s, deck), rung(s, deck + 1.06), .044);
    }
    for (let y = SEAT + .3; y < deck; y += .305)
      k.rod('steel', p.brass, rung(-1, y), rung(1, y), .033);
    k.box('machine', p.steel, [0, deck + .81, .94], [.83, 1.58, .24]);
    k.box('paint', p.frost, [0, deck + .82, 1.072], [.68, 1.4, .055]);
    k.rod('steel', p.brass, [.22, deck + .64, 1.13], [.22, deck + .92, 1.13], .04);
    k.rod('steel', p.carbon, [0, deck + 1.92, .86], [0, deck + 2.06, 1.38], .057);
    lamp(k, 0xffc475, 3, [0, deck + 2.02, 1.38], [.38, .08, .27]);

    k.box('machine', p.slate, [-.23, 3.7, 1.16], [.81, .92, .38]);
    for (let n = 0; n < 4; n++) {
      const x = -.49 + n * .17;
      k.rod('steel', p.steel, [x - .21, SEAT, 2.52], [x - .21, SEAT + .17, 2.52], .08, .08, 10);
      k.hose('rubber', n === 0 ? p.cobalt : p.black, [[x, 3.24, 1.25], [x, 2.8, 1.25],
        [x, 2.58, 1.75], [x, 2.1, 2.04], [x, 1.3, 2.38], [x - .21, SEAT + .12, 2.52]], .061);
    }
  }));
}

/** Teeth and bolts are a part of the exposed wheel. */
export function pinion() {
  const k = new Kit();
  k.part('drive gear', () => {
    k.rod('steel', p.brass, [0, 0, -.13], [0, 0, .13], .41, .41, 28);
    k.rod('steel', p.carbon, [0, 0, .13], [0, 0, .17], .3, .3, 20);
    k.rod('steel', p.frost, [0, 0, .17], [0, 0, .24], .126, .12, 6);
    for (let i = 0; i < 18; i++) {
      const a = i * TAU / 18;
      k.box('steel', p.steel, [.44 * Math.cos(a), .44 * Math.sin(a), 0], [.12, .084, .187], { rot: [0, 0, a], ...lip });
      if (!(i % 3)) k.rod('steel', p.brass, [.234 * Math.cos(a), .234 * Math.sin(a), .165], [.234 * Math.cos(a), .234 * Math.sin(a), .207], .042, .042, 6);
    }
  });
  return k;
}
