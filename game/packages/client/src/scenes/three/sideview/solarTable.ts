/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
import * as T from 'three';
import { paint as p, TAU } from '../atelier';
import { Kit } from './kit';
import { GLASS, TABLE, UNIT, type Field } from './solarPlan';

const cells = [0x275895, 0x3066aa, 0x243f83, 0x356aa4];
const flat = { bevel: 0 };
/** The comb is solid. Even edge on, the little copper shoes, channels and
 * the gaps between neighbouring leaves catch the light independently. */
function leaf(k: Kit, w: number, d: number) {
  const edge = .0095 * UNIT, face = TABLE + edge;
  k.box('paint', p.frost, [0, TABLE, 0], [w, edge * 2, d], { bevel: .045 });
  k.box('rubber', p.joint, [0, face + .045, 0], [w - .22, .09, d - .22], flat);
  const nx = Math.round(w / (UNIT * .045)), nz = Math.round(d / (UNIT * .045));
  const dx = (w - .016 * UNIT) / nx, dz = (d - .016 * UNIT) / nz;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const x = (i - (nx - 1) / 2) * dx, z = (j - (nz - 1) / 2) * dz;
    const tint = cells[(3 * i + 7 * j) % cells.length]!;
    k.box('silicon', tint, [x, GLASS - .092, z], [dx - .066, .108, dz - .066], { bevel: .018 });
    for (const s of [-1, 1]) k.box('steel', 0x8db5df, [x + s * dx * .22, GLASS - .034, z], [.014, .008, dz - .066], flat);
  }
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - .07), z = s * (d / 2 - .07);
    k.box('steel', 0xdb9953, [s * w * .252, GLASS - .015, 0], [.063, .03, d - .36], flat);
    k.box('steel', p.pearl, [x, face + .072, 0], [.14, .144, d], { bevel: .012 });
    k.box('steel', p.pearl, [0, face + .072, z], [w - .28, .144, .14], { bevel: .012 });
    // The ribs below carry the sheet to the two flanges of the steel arm.
    k.box('steel', p.carbon, [s * w * .33, TABLE - .01425 * UNIT, 0], [.31, .0095 * UNIT, d - .24]);
    for (let i = 0; i < 7; i++) {
      const px = (i - 3) * (w - .38) / 6;
      k.rod('steel', p.slate, [px, TABLE, z], [px, TABLE, s * d / 2], .05, .049, 6);
      k.rod('steel', p.brass, [x, face + .14, (i - 3) * (d - .38) / 6], [x, face + .16, (i - 3) * (d - .38) / 6], .037, .037, 6);
    }
    for (const t of [-1, 1]) {
      k.box('paint', p.slate, [x, TABLE, t * (d / 2 - .32)], [.14, .51, .25]);
      k.box('steel', p.brass, [s * (w / 2 - .18), TABLE, t * (d / 2 - .1)], [.3, .51, .2]);
    }
  }
  k.box('machine', 0x52667c, [0, TABLE - edge - .033, 0], [w - .48, .066, d - .38], flat);
  for (let i = 0; i < nz; i++) {
    k.box('steel', p.frost, [0, TABLE - edge - .1, (i - (nz - 1) / 2) * dz], [w * .57, .068, .09]);
  }
}

/** Everything from the hollow bearing upwards shares one moving frame.
 * The flanges meet the runners at their underside. */
export function solarTable({ level, leaves }: Field) {
  const k = new Kit();
  k.part('swivel and arms', () => {
    const arm = (level === 1 ? .455 : .63) * UNIT, cross = .687 * UNIT;
    k.add('steel', p.steel, new T.SphereGeometry(.044 * UNIT, 20, 12));
    k.rod('paint', p.ochre, [0, .85, 0], [0, TABLE, 0], .6, .55, 16);
    k.rod('steel', p.carbon, [0, TABLE - .42, 0], [0, TABLE + .3, 0], .936, .936, 20);
    k.rod('steel', p.brass, [0, TABLE + .3, 0], [0, TABLE + .572, 0], .83, .75, 20);
    for (let i = 0; i < 12; i++) {
      const a = i * TAU / 12, x = .68 * Math.cos(a), z = .68 * Math.sin(a);
      k.rod('steel', p.carbon, [x, TABLE + .545, z], [x, TABLE + .605, z], .047, .047, 6);
    }
    const bottom = .055 * UNIT, top = TABLE - .019 * UNIT;
    k.box('steel', p.steel, [0, (bottom + top) / 2, 0], [arm, top - bottom, .62]);
    for (const y of [bottom + .04, top - .04]) k.box('steel', p.frost, [0, y, 0], [arm, .08, .81]);
    if (level === 3) for (const s of [-1, 1]) {
      const length = cross / 2 - .4;
      k.box('paint', p.ochre, [0, (bottom + top) / 2, s * (.4 + length / 2)], [.82, top - bottom, length]);
      for (const t of [-1, 1])
        k.box('steel', p.slate, [t * .4, bottom + .036, s * (.4 + length / 2)], [.07, .072, length]);
    }
    // The pair of runners on each side of the central gap meets the same arm.
    if (level > 1) for (const l of leaves) if (l.x) {
      for (const s of [-1, 1])
        k.box('steel', p.steel, [l.x + s * l.width * .33, top - .1, Math.sign(l.z) * .44], [.31, .2, .54]);
    } else for (const s of [-1, 1]) {
      k.box('steel', p.steel, [0, top - .1, l.z + s * .34 * l.depth], [l.width * .77, .2, .38]);
    }
  });
  leaves.forEach((l, i) => k.part('leaf ' + (i + 1), () =>
    k.at([l.x, 0, l.z], 0, () => leaf(k, l.width, l.depth))));
  return k;
}
