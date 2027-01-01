/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
import * as T from 'three';
import type { RoomPlan } from '../../../interior/roomPlan';
import type { SolarFacts } from '../../../interior/solar';
import { paint as p } from '../atelier';
import { cableGallery, GROUND, STAND } from './generatorPlant';
import { Kit } from './kit';
import { lamp } from './machines';
import { sideOf } from './openAir';
import type { Field } from './solarPlan';
import type { Mark } from './stage';

const flat = { bevel: 0 };
export const VANE = { x: 7.3, y: GROUND + 3.64, z: -6.9 };

/** A single unbroken section behind the machines, including the rock
 * exposed at both ends of the cable gallery. The grade is above the cut. */
export function foundation(k: Kit, { room, x }: Field) {
  // Continue all the way to the edge of the landscape, including the
  // extra travel allowed behind the controls on a short phone screen.
  const { length: l, depth: d } = room, out = sideOf(room);
  k.part('foundation', () => {
    k.box('rock', 0x40342c, [l / 2, -2.52, -d / 2], [l + out * 2, 5, d], flat);
    k.box('concrete', p.slate, [l / 2, -.12, -1.11], [l, .24, 2.26], flat);
    k.box('floor', 0x858889, [l / 2, GROUND - .24, -d / 2], [l, .48, d], flat);
    k.box('rock', 0x382e29, [l / 2, 1.21, -(d + 2.46) / 2], [l, 2.42, d - 2.46], flat);
    for (const end of [0, l]) {
      const s = end ? 1 : -1;
      k.box('rock', 0x695341, [end + s * out / 2, 1.4, -d / 2], [out, 2.96, d], flat);
      k.box('concrete', p.slate, [end - s * .33, 1.21, -1.214], [.66, 2.42, 2.49], flat);
      for (let i = 0; i < 36; i++) {
        const r = .3 + (i * 13 % 15) / 20;
        k.add('rock', i % 2 ? 0x5b483c : 0x47372f,
          new T.IcosahedronGeometry(r, 0).scale(1.57, 1, .54).rotateX(i * .37)
            .translate(end + s * (1.45 + i * .79), 1.12 + Math.sin(i * 3.43), -.08));
      }
      k.box('concrete', p.frost, [end - s * .49, GROUND - .24, -.35], [.98, .5, .76]);
      for (const z of [-1.12, -9.1, -17.08]) {
        const a = end - s * .64;
        for (let j = 0; j < 5; j++) k.rod('paint', p.ochre, [a, GROUND, z - j * 1.54], [a, GROUND + 1, z - j * 1.54], .045);
        for (const y of [.42, .98]) k.rod('paint', p.ochre, [a, GROUND + y, z], [a, GROUND + y, z - 6.16], .052);
      }
    }
    for (let u = 1.6; u < l; u += 2.4) {
      k.box('steel', p.slate, [u, 2.66, .006], [.055, .39, .02], flat);
      k.box('steel', p.carbon, [u, .12, -.1], [.28, .24, .21]);
      k.box('steel', p.carbon, [u, 2.36, -.1], [.28, .12, .21]);
    }
    for (const a of [1.23, x - 6.5, x + 1.1, l - 1.23]) {
      k.box('steel', p.slate, [a, 2.66, .034], [.79, .29, .08]);
      lamp(k, p.amber, 3.1, [a, 2.66, .093], [.61, .14, .04]);
    }
  });
  const ends = [1.02, l - 1.02];
  for (const a of ends) k.part('edge lantern', () => k.at([a, GROUND, -1.33], 0, () => {
    k.rod('steel', p.slate, [0, 0, 0], [0, .39, 0], .24, .22);
    k.rod('paint', p.steel, [0, .39, 0], [0, 2.46, 0], .1, .078);
    k.box('steel', p.carbon, [0, 2.47, 0], [.51, .16, .29]);
    lamp(k, 0xffc880, 3.7, [0, 2.35, .038], [.41, .09, .29]);
  }));
  k.at([x, 0, 0], 0, () => cableGallery(k, -x + .66, l - x - .66));
}

/** The voltmeter, fixed scale, breaker and weather vane are read from the
 * walk. Nothing is hung in front of the inspection hatch of the drive. */
export function path(k: Kit, level: number, facts: SolarFacts) {
  k.part('meter', () => k.at([STAND.meter, GROUND, STAND.z], 0, () => {
    k.box('steel', p.slate, [0, .11, 0], [1.09, .22, .7]);
    k.box('paint', p.cobalt, [0, .97, 0], [.87, 1.63, .4]);
    k.box('steel', p.pearl, [0, 1.49, 0], [1.03, .86, .5], { bevel: .06 });
    k.box('rubber', p.black, [0, 1.51, .255], [.91, .69, .03]);
    for (let n = 0; n < 11; n++) {
      const a = -.92 + n * .184;
      k.box('paint', n === 10 ? p.amber : p.ice, [.424 * Math.sin(a), 1.31 + .424 * Math.cos(a), .28],
        [.016, n % 5 ? .058 : .106, .012], { rot: [0, 0, -a] });
    }
    k.rod('steel', p.brass, [0, 1.31, .264], [0, 1.31, .306], .065);
    k.box('steel', p.joint, [0, .64, .21], [.57, .67, .043]);
    k.rod('steel', p.steel, [0, .64, .22], [0, .64, .357], .077);
    for (const s of [-1, 1]) k.rod('steel', p.brass, [s * .18, .64, .22], [s * .18, .64, .32], .053);
  }));
  if (!facts.works) k.part('level plate', () => k.at([STAND.plate, GROUND, STAND.z], 0, () => {
    k.box('steel', p.carbon, [0, .08, 0], [.89, .16, .56]);
    k.rod('steel', p.steel, [0, .16, 0], [0, 1.47, 0], .095);
    k.box('steel', p.brass, [0, 1.59, 0], [1.45, .87, .22], { bevel: .07 });
    k.box('paint', p.slate, [0, 1.59, .119], [1.29, .72, .041]);
    for (let i = 0; i < level; i++) {
      const y = 1.54 + (i - (level - 1) / 2) * .17;
      for (const s of [-1, 1]) k.box('paint', p.amber, [s * .14, y, .158], [.32, .09, .052], { rot: [0, 0, -.49 * s] });
    }
    for (const i of [-1, 1]) for (const j of [-1, 1])
      k.rod('steel', p.frost, [i * .56, 1.59 + j * .28, .136], [i * .56, 1.59 + j * .28, .175], .03, .03, 6);
  }));
  k.part('wind post', () => k.at([VANE.x, GROUND, VANE.z], 0, () => {
    k.rod('steel', p.steel, [0, 0, 0], [0, 3.55, 0], .079, .044);
    for (const y of [.33, .77, 1.21]) k.rod('paint', p.ochre, [0, y, 0], [0, y + .22, 0], .085);
  }));
}

/** Distinct silhouettes on the ground, visible even with the table high
 * out of the picture. The guards are also the points of inspection. */
export function service(k: Kit, f: SolarFacts) {
  if (f.damaged || f.state === 'repair' || f.state === 'abandoned') k.part('guard', () => k.at([0, GROUND, STAND.z], 0, () => {
    for (const s of [-1, 1]) {
      k.box('steel', p.slate, [s * .96, .09, 0], [.33, .18, .79]);
      k.rod('paint', p.terra, [s * .96, .18, 0], [s * .96, 1.47, 0], .063);
    }
    const board = (y: number, angle: number, c: number) => {
      k.box('paint', c, [0, y, 0], [2.16, .27, .096], { rot: [0, 0, angle] });
      for (let i = -3; i <= 3; i++)
        k.box('paint', p.black, [i * .27 * Math.cos(angle), y + i * .27 * Math.sin(angle), .052], [.115, .29, .018], { rot: [0, 0, angle - .51] });
    };
    if (f.state === 'abandoned') { board(.84, .5, p.terra); board(.84, -.5, p.terra); }
    else { board(.66, 0, p.amber); board(1.24, 0, f.state === 'repair' ? p.cobalt : p.amber); }
    k.box('machine', p.carbon, [0, .95, -.81], [1.33, 1.9, .51]);
    k.box('paint', p.frost, [-.14, 1.28, -.538], [1.04, 1.04, .06], { rot: [0, 0, f.state === 'ruined' ? -.42 : -.08] });
    k.hose('rubber', p.black, [[.15, 1.85, -.46], [-.23, 1.42, -.42], [.08, 1.52, -.42], [-.19, 1.1, -.4], [-.08, .73, -.4]], .041);
    if (f.state === 'repair' || f.state === 'ruined') for (let i = 0; i < 5; i++)
      k.rod('steel', i % 2 ? p.terra : p.brass, [.36, 1.6, -.43], [.75 + i * .112, .68 + .184 * i, -.39], .029);
  }));
  if (!f.works) return;
  k.part('work stand', () => k.at([STAND.plate, GROUND, STAND.z], 0, () => {
    const c = f.held ? p.terra : f.state === 'repair' ? p.cobalt : p.ochre;
    for (const s of [-1, 1]) for (const t of [-1, 1])
      k.rod('steel', p.slate, [s * .77, 0, t * .46], [s * .65, 1.24, t * .064], .058);
    k.box('paint', c, [0, 1.23, 0], [1.91, .24, .42]);
    k.box('steel', p.carbon, [0, 1.43, 0], [.99, .19, .45]);
    if (f.held) for (const s of [-1, 1]) k.box('paint', p.pearl, [s * .12, 1.23, .216], [.11, .16, .026]);
    else for (let i = 0; i < 4; i++) k.rod('steel', i % 2 ? p.frost : p.terra, [-.36 + i * .23, 1.5, 0], [-.38 + i * .28, 1.69 + .08 * (i % 3), 0], .05);
    for (const u of [0, 2.6]) {
      for (const v of [-1, 1]) k.rod('paint', c, [u, 0, -2.7 + v * .6], [u, 3.12, -2.7 + v * .6], .066);
      for (let i = 0; i < 5; i++) k.rod('steel', p.frost, [u, .35 + i * .58, -3.3], [u, .35 + i * .58, -2.1], .05);
    }
    k.box('steel', p.steel, [1.3, 2.12, -2.7], [2.78, .16, 1.45]);
    for (const v of [-1, 1]) k.rod('paint', c, [0, 3.1, -2.7 + v * .6], [2.6, 3.1, -2.7 + v * .6], .05);
    if (f.state === 'demolishing') for (const s of [-1, 1]) k.box('paint', p.terra, [1.3, 1.3, -2.05], [3, .24, .08], { rot: [0, 0, s * .55] });
  }));
}

export function markers({ x }: Field, { objects }: RoomPlan) {
  const marks = new Map<string, Mark>();
  const add = (id: string, dx: number, height: number, w: number) => {
    if (!objects.some(o => o.id === id)) return;
    const px = x + dx, z = STAND.z;
    marks.set(id, { aimAtPin: true, pins: [new T.Vector3(px, GROUND + height + .21, z + .34)],
      boxes: [new T.Box3(new T.Vector3(px - w / 2, GROUND, z - .4), new T.Vector3(px + w / 2, GROUND + height, z + .4))] });
  };
  add('desk-power', STAND.meter, 1.92, 1.09);
  add('desk-guard', STAND.guard, 1.92, 2.22);
  add('desk-level', STAND.plate, 2.03, 1.45);
  add('desk-stand', STAND.plate, 1.88, 1.91);
  return marks;
}
