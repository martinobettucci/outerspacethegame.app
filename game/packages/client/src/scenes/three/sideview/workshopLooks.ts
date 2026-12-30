/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.203 | docs/DESIGN_SYSTEM_APP.md §14.211 */
import * as T from 'three';
import type { Kit } from './kit';
import type { Matter } from './matter';
import { Kit as Drawing } from './kit';
import { PLATE } from './workshopPlan';

/** Colours of the building seen from the colony: carbon and pearl, brass rails, ochre arms, ice light. */
export const tone = { carbon: 0x2b3238, pearl: 0xd9d4cb, brass: 0xb58a3c, ochre: 0xb9791f, ice: 0xbfeaff, cobalt: 0x2f55a8, lime: 0x8fae3a, mint: 0x6fb9a0, red: 0xa8321f, slab: 0x7d7a74, amber: 0xffb765 } as const;
export const shine = (c: number, power: number) => new T.Color(c).multiplyScalar(power);

/** A plate of the shell: pearl, a little hollow, with its brass edge. */
export function shellPlate(k: Kit) {
  const { length: l, width: w, thick: t } = PLATE;
  k.box('panel', tone.pearl, [0, t / 2, 0], [l, t, w * 0.62], { bevel: 0.01 });
  for (const s of [-1, 1]) k.box('panel', 0xc8c3ba, [0, t * 0.4, s * w * 0.4], [l * 0.92, t * 0.7, w * 0.2], { bevel: 0.007 });
  k.box('steel', tone.brass, [0, t + 0.001, 0], [l * 0.5, 0.004, 0.012], { bevel: 0 });
}
/** A silicon board: dark, narrow, with its tracks. */
export function siliconBoard(k: Kit) {
  const { length: l, width: w, thick: t } = PLATE;
  k.box('paint', 0x17544a, [0, t * 0.35, 0], [l * 0.72, t * 0.7, w * 0.72], { bevel: 0.004 });
  for (const s of [-0.3, 0, 0.3]) k.box('steel', tone.brass, [0, t * 0.74, s * w * 0.7], [l * 0.62, 0.004, 0.009], { bevel: 0 });
  for (const s of [-1, 1]) k.box('machine', 0x1c2226, [s * l * 0.18, t * 0.82, 0], [0.05, 0.01, 0.05], { bevel: 0 });
}
/** A bar of light steel, seen by its end. */
export function steelBar(k: Kit) {
  k.box('steel', 0xc3c9cb, [0, 0.08, 0], [0.3, 0.16, 0.74], { bevel: 0.03 });
  for (const s of [-0.2, 0.2]) k.box('paint', tone.brass, [0, 0.08, s], [0.306, 0.166, 0.04], { bevel: 0.004 });
}
/** A fuel cell on its shelf. */
export function fuelCell(k: Kit, on: number) {
  k.rod('machine', tone.carbon, [0, 0, 0], [0, 0.06, 0], 0.13, 0.13, 20); k.rod('panel', 0x5a6670, [0, 0.06, 0], [0, 0.44, 0], 0.115, 0.115, 20);
  k.rod('steel', tone.brass, [0, 0.44, 0], [0, 0.5, 0], 0.13, 0.09, 20); k.box('gauge', shine(tone.ice, 0.25 + 1.4 * on), [0, 0.25, 0.117], [0.08, 0.28, 0.006], { bevel: 0 });
}

/** Many equal pieces in one draw, each put where it is. Under test each one is followed on its own. */
export class Pieces {
  private readonly meshes: T.InstancedMesh[];
  private readonly m = new T.Matrix4(); private readonly p = new T.Vector3(); private readonly q = new T.Quaternion(); private readonly s = new T.Vector3();
  constructor(matter: Matter, root: T.Group, name: string, readonly count: number, draw: (k: Kit) => void) {
    const k = new Drawing();
    k.part(name.toLowerCase(), () => draw(k));
    this.meshes = k.geometries().map(([stuff, g], i) => {
      const o = new T.InstancedMesh(g, matter.of(stuff), count);
      o.name = name; o.receiveShadow = true; o.castShadow = false; o.frustumCulled = false;
      if (!i && Drawing.witness) o.userData.each = k.volumes;
      root.add(o);
      return o;
    });
  }
  /** `place` puts each one and says whether it is there. */
  set(place: (i: number, p: T.Vector3) => boolean) {
    for (let i = 0; i < this.count; i++) { const there = place(i, this.p); this.m.compose(this.p, this.q, this.s.setScalar(there ? 1 : 0)); for (const o of this.meshes) o.setMatrixAt(i, this.m); }
    for (const o of this.meshes) o.instanceMatrix.needsUpdate = true;
  }
}
