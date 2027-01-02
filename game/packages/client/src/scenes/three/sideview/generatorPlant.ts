/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** Common footing, converters and cable gallery of the two sky generators.
 * Local x is measured from the mast. The bottom of the cut is at y = 0. */
import * as T from 'three';
import { paint as p, TAU } from '../atelier';
import { Kit, type V3 } from './kit';
import { lamp } from './machines';
import { siteLooks } from './siteLooks';

export const UNIT = siteLooks.solar_field.unit;
export const GROUND = 2.9;
export const AXLE_Z = -12.25;
export const STAND = { meter: -3.32, guard: 0, plate: 3.32, z: -2.55 };
export const BOX = { x: -5.28, z: -5.46, span: .16 * UNIT, w: .15 * UNIT, d: .112 * UNIT, h: .076 * UNIT, foot: .038 * UNIT };
export const caseAt = (i: number) => BOX.x - i * BOX.span;
export const SEAT = (.148 - .1085) * UNIT;
export const FACE = BOX.z + BOX.d / 2;
const copper = 0xbe6935;
const trim = { bevel: .009 };

/** Two stepped drums, eight bolts and the pair of blue bottles behind them.
 * Each lead ends at the plinth of the open unit. */
export function mastFoot(k: Kit, colour: number) {
  k.part('mast foot', () => k.at([0, GROUND, AXLE_Z], 0, () => {
    const lip = (.136 - .1085) * UNIT;
    k.rod('concrete', p.slate, [0, 0, 0], [0, lip, 0], .16 * UNIT, .151 * UNIT, 24);
    k.rod('steel', p.steel, [0, lip, 0], [0, SEAT, 0], .127 * UNIT, .127 * UNIT, 24);
    for (const s of [-1, 1]) {
      const x = s * .076 * UNIT;
      k.rod('steel', p.slate, [x, .46, 3.32], [x, .46, 3.71], .235, .235, 12);
    }
    for (let i = 0; i < 8; i++) {
      const a = TAU * (i + .5) / 8, x = .111 * UNIT * Math.cos(a), z = .111 * UNIT * Math.sin(a);
      k.rod('steel', p.joint, [x, SEAT, z], [x, SEAT + .052, z], .33, .33, 12);
      k.rod('steel', p.brass, [x, SEAT + .052, z], [x, SEAT + .23, z], .286, .286, 6);
      k.rod('steel', p.steel, [x, SEAT + .23, z], [x, SEAT + .28, z], .14, .14, 8);
    }
    for (let i = 0; i < 24; i++) k.at([0, 0, 0], TAU * (i + .5) / 24, () => {
      k.box('steel', p.carbon, [0, .35, 4], [.19, .62, .18], trim);
      for (const y of [.15, .55]) k.rod('steel', p.frost, [0, y, 4], [0, y, 4.12], .048, .048, 6);
    });
  }));
  const back = AXLE_Z - .206 * UNIT;
  k.part('twin drums', () => {
    for (const s of [-1, 1]) k.at([s * .178 * UNIT, GROUND, back], 0, () => {
      k.rod('steel', p.carbon, [0, 0, 0], [0, 1.21, 0], 1.14, 1.11, 16);
      k.rod('paint', colour, [0, 1.21, 0], [0, 2.25, 0], 1.07, .97, 24);
      k.rod('steel', p.steel, [0, 2.25, 0], [0, 2.55, 0], .9, .88, 16);
      for (const [y, r] of [[.17, 1.15], [1.1, 1.13], [2.18, 1], [2.52, .9]] as const)
        k.rod('steel', p.frost, [0, y, 0], [0, y + .06, 0], r, r, 20);
      for (let i = 0; i < 8; i++) k.at([0, 0, 0], i * TAU / 8, () =>
        k.box('steel', p.steel, [0, .62, 1.1], [.075, .98, .15]));
      k.rod('steel', p.joint, [0, 2.58, 0], [0, 2.76, 0], .42, .42, 16);
      k.box('paint', p.pearl, [0, 1.68, 1.034], [.34, .18, .04]);
    });
    k.rod('steel', p.brass, [-3.6, GROUND + .77, back], [3.6, GROUND + .77, back], .205);
    k.rod('steel', p.steel, [0, GROUND + .77, back], [0, GROUND + .77, AXLE_Z - 3.96], .27);
  });
  for (const s of [-1, 1]) k.part('generator lead ' + s, () => {
    const x = s * .076 * UNIT, y = GROUND + .46, z = AXLE_Z + 3.71;
    k.hose('rubber', s < 0 ? colour : p.black, [
      [x, y, z + .14], [x, y, -8.17], [x - .38, y, -7.87], [BOX.x + s * .5 + .54, y, -7.67 + .27 * s],
      [BOX.x + s * .5, y, -7.38 + .22 * s], [BOX.x + s * .5, y, BOX.z - BOX.d / 2 - .16],
    ], .122, 18, 10);
    k.rod('steel', p.steel, [x, y, z], [x, y, z + .34], .182);
    const plug = BOX.x + s * .5, backFace = BOX.z - BOX.d / 2;
    k.rod('steel', p.slate, [plug, y, backFace - .22], [plug, y, backFace], .17);
  });
}

/** The front edges of the cases are on one line. The one at the end
 * opens on its copper. The others have three deep louvres each. */
export const fanAt = (i: number): V3 => [caseAt(i) + (i ? .42 : 1.14), GROUND + BOX.foot + .99, FACE - .18];
export function converter(k: Kit, i: number, colour: number) {
  const { w, h, foot, d } = BOX;
  k.part('converter ' + (i + 1), () => k.at([caseAt(i), GROUND, FACE], 0, () => {
    k.box('steel', p.carbon, [0, foot / 2, -d / 2], [w, foot, d]);
    k.ribs('steel', p.slate, [0, foot / 2, 0], w - .32, .62, .14, .07);
    for (const y of [.12, foot - .18]) k.box('steel', p.frost, [0, y, .06], [w, .072, .16]);
    k.box('paint', p.pearl, [0, foot + h / 2, -(d + .52) / 2], [w, h, d - .52], { bevel: .08 });
    for (const s of [-1, 1]) {
      k.box('paint', p.pearl, [s * (w / 2 - .08), foot + h / 2, -.26], [.16, h, .52]);
      k.box('paint', p.pearl, [0, foot + h / 2 + s * (h / 2 - .08), -.26], [w - .32, .16, .52]);
      k.box('steel', p.slate, [s * (w / 2 - .05), foot + h - .06, -d / 2], [.09, .12, d]);
    }
    k.box('steel', p.joint, [0, foot + h / 2, -.47], [w - .32, h - .32, .1]);
    k.box('paint', colour, [-1.4, foot + h / 2, -.18], [.72, h - .32, .42], { bevel: .04 });
    lamp(k, p.ice, 2.8, [-1.4, foot + 1.51, .045], [.37, .22, .03]);
    for (const x of [-1.57, -1.4, -1.23]) k.rod('steel', p.brass, [x, foot + .43, .02], [x, foot + .43, .09], .05);
    const fx = i ? .42 : 1.14, fy = foot + .99;
    k.rod('steel', p.black, [fx, fy, -.41], [fx, fy, -.34], .66, .66, 24);
    k.rod('steel', p.steel, [fx, fy, -.34], [fx, fy, -.27], .085);
    for (const r of [.58, .63]) k.add('steel', p.steel, new T.TorusGeometry(r, .025, 5, 28).translate(fx, fy, -.02));
    if (i) {
      for (const x of [-.93, 1.72]) k.box('paint', p.pearl, [x, fy, -.13], [.15, 1.62, .29]);
      for (const s of [-1, 0, 1]) k.box('steel', p.frost, [fx, fy + .37 * s, .05], [2.37, .11, .13], { rot: [.18, 0, 0] });
      return;
    }
    for (let n = 0; n < 7; n++) k.box('steel', p.steel, [fx + (n - 3) * .14, fy, .016], [.018, 1.18, .02], trim);
    // The ribs and feed bars behind the open cover.
    for (const y of [.31, .49, 1.52, 1.68]) k.box('steel', copper, [-.23, foot + y, -.21], [1.3, .075, .14], trim);
    k.rod('steel', p.steel, [-.97, fy, -.15], [.45, fy, -.15], .255, .255, 16);
    for (let n = 0; n < 17; n++) {
      const x = -.83 + n * .07;
      k.add('steel', n % 3 ? copper : 0xe99348, new T.TorusGeometry(.298, .032, 6, 18).rotateY(Math.PI / 2).translate(x, fy, -.15));
    }
    lamp(k, 0xff9f3c, 3.2, [-.28, foot + 1.745, -.1], [1.04, .048, .05]);
    k.at([w / 2 - .04, foot + .99, 0], -.83, () => {
      k.box('paint', p.pearl, [.68, 0, 0], [1.36, 1.82, .11]);
      k.box('steel', p.slate, [.68, 0, .06], [1.16, 1.58, .045]);
      for (let n = 0; n < 4; n++) {
        const x = .32 + n * .23;
        k.rod('steel', n % 2 ? p.frost : p.ochre, [x, -.1, .135], [x, .48, .135], .038);
        k.box('rubber', p.carbon, [x, -.12, .135], [.11, .3, .092]);
      }
      k.box('paint', p.steel, [.68, -.52, .12], [1.1, .27, .16]);
    });
  }));
}

export function blades() {
  const k = new Kit();
  k.part('fan', () => {
    k.rod('steel', p.brass, [0, 0, -.09], [0, 0, .09], .12, .11, 14);
    for (let i = 0; i < 5; i++) {
      const a = i * TAU / 5;
      k.box('paint', i ? p.frost : p.ochre, [.29 * Math.cos(a), .29 * Math.sin(a), 0], [.42, .142, .052], { rot: [0, 0, a + .2] });
    }
  });
  return k;
}

/** The two exposed cable runs turn into rack sockets. A fixed socket
 * makes no claim on the world's stock of fuel cells. */
export const OUTLET = 4.2;
export const feeds = [1.14, 1.64];
export function cableGallery(k: Kit, left: number, right: number) {
  k.part('cable gallery', () => {
    k.box('concrete', p.slate, [(left + right) / 2, 1.21, -2.27], [right - left, 2.42, .36], { bevel: 0 });
    for (let x = left + .5; x < right - .16; x += 2.05) {
      k.girder('steel', p.steel, [x, 0, -1.88], [x, 2.42, -1.88], .26, .24);
      for (const y of [.31, 2.12]) k.box('steel', p.carbon, [x, y, -1.47], [.16, .08, .83]);
    }
    for (const y of [.32, 2.1]) k.rod('steel', p.steel, [left, y, -1.25], [right, y, -1.25], .084);
    for (const [i, y] of feeds.entries()) {
      const x = BOX.x - .43 + .51 * i;
      k.hose('rubber', i ? p.black : 0x253e59, [[x, 2.246, -.61], [x, y + .34, -.61],
        [x + .14, y + .1, -.61], [x + .44, y, -.61], [x + 1.2, y, -.61], [OUTLET - .166, y, -.61]], .164, 24, 12);
      for (let cx = BOX.x + 1.42; cx < OUTLET; cx += 1.48)
        k.rod('steel', p.brass, [cx, y, -.61], [cx + .12, y, -.61], .18, .18, 12);
      k.rod('steel', p.steel, [OUTLET - .26, y, -.61], [OUTLET, y, -.61], .192, .192, 12);
      k.rod('steel', p.steel, [x, 2.14, -.61], [x, 2.42, -.61], .216, .216, 12);
    }
  });
  k.part('cell racks', () => {
    k.box('machine', p.carbon, [OUTLET + 2.38, 1.15, -.56], [4.76, 2.26, .66]);
    for (let n = 0; n < 6; n++) {
      const x = OUTLET + .43 + n * .779;
      for (const y of [.7, 1.66]) {
        k.box('steel', p.frost, [x, y, -.2], [.65, .81, .1]);
        k.box('rubber', p.joint, [x, y, -.14], [.54, .7, .04]);
        k.rod('steel', p.steel, [x, y, -.12], [x, y, -.06], .219, .219, 10);
        k.rod('rubber', p.black, [x, y, -.06], [x, y, -.04], .153);
        for (const s of [-1, 1]) k.rod('steel', p.brass, [x + s * .067, y, -.04], [x + s * .067, y, 0], .036);
        lamp(k, p.blue, 1.65, [x, y + .28, -.106], [.26, .037, .03]);
      }
    }
  });
}
