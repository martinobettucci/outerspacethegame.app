/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
/** @verifies docs/BACKLOG.md#O1-70 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM_APP.md §14.168 */
import * as T from 'three';
import { Kit, type Volume } from '../scenes/three/sideview/kit';
import { Matter } from '../scenes/three/sideview/matter';
import { whole } from '../scenes/three/sideview/pace';
import { boneAt, FLESH } from '../scenes/three/sideview/people';
import { bodiesOf, depth, Grid, move, near, place, type Body, type Solid } from '../scenes/three/sideview/volumes';
import { inPicture, register } from './layout';
import { UpperWorks } from './model';
import type { Deck } from './manifest';

/** A witness to the actual solids sent to the room kit. The game never
 * imports this module. A rigid weld is one object, a sliding tool another. */
class Witness extends Matter {
  groups = new Map<T.Group, Volume[]>();
  override map() { return new Promise<T.Texture>(() => undefined); }
  override mesh(kit: Kit, name: string) {
    const group = super.mesh(kit, name);
    this.groups.set(group, kit.volumes);
    return group;
  }
}
type Joint = { matrix: T.Matrix4; body: Body; solid: Solid };
const identity = new T.Matrix4();
const tolerance = 0.003;
export function checkDeck(deck: Deck, seconds: number, volley?: Deck) {
  const matter = new Witness();
  const view = new UpperWorks(matter);
  const witness = Kit.witness;
  Kit.witness = true;
  try {
    whole(view.build(deck));
    view.tick(0, 0, false);
    view.root.updateMatrixWorld(true);
    const fixed: Solid[] = [], moving: Joint[] = [];
    function part(body: Body, name: string, matrix: T.Matrix4, slides = false) {
      const solid = place(body, name, 0);
      if (slides) moving.push({ solid, body, matrix });
      else { move(solid, body, matrix.elements); fixed.push(solid); }
    }
    const contacts = new Map<string, number>();
    for (const [group, volumes] of matter.groups) {
      // Test the muzzle lights over the entire stroke, even between flashes.
      if (!group.visible && !group.name.startsWith('flash-')) continue;
      const name = group.name.replace(/^flash-/, 'barrels-').replace(/^fault-/, 'mount-');
      const slides = /^(mount|barrels|hoist)-/.test(name);
      for (const v of volumes) for (const body of bodiesOf(v))
        part(body, v.part || name, group.matrixWorld, slides);
    }
    // A fitted craft must fit as a whole even between two clamps. Its
    // envelope is measured from all the vertices before they are joined.
    const places = register(deck).filter(inPicture);
    for (const [id, actual] of view.envelopes) {
      const b = places.find((p) => p.id === id)!.box;
      const slot = new T.Box3().setFromCenterAndSize(new T.Vector3(b.x, b.y + b.h / 2, b.z), new T.Vector3(b.w, b.h, b.d));
      if (!slot.expandByScalar(tolerance).containsBox(actual)) contacts.set('outside ' + id, 1);
      const half = actual.getSize(new T.Vector3()).multiplyScalar(0.5);
      const volume: Volume = { kind: 'box', at: actual.getCenter(new T.Vector3()), part: id,
        half: [new T.Vector3(half.x, 0, 0), new T.Vector3(0, half.y, 0), new T.Vector3(0, 0, half.z)] };
      for (const body of bodiesOf(volume)) part(body, 'load/' + id, identity);
    }
    for (const { id, person } of view.walkers) for (const f of FLESH) {
      const [, x, y, z] = boneAt(f.bone);
      const points = Float64Array.of(f.a[0] - x, f.a[1] - y, f.a[2] - z, f.b[0] - x, f.b[1] - y, f.b[2] - z);
      part({ points, skin: f.r }, id, person.mesh.skeleton.bones[f.bone]!.matrixWorld, true);
    }
    const grid = new Grid(fixed, 4);
    function test(a: Solid, b: Solid) {
      if (a.name === b.name) return;
      const pair = [a.name, b.name].sort().join(' / ');
      // The recoiling barrels are carried in their own trunnions.
      if (a.name.startsWith('barrels-') && b.name === a.name.replace('barrels-', 'mount-')) return;
      if (b.name.startsWith('barrels-') && a.name === b.name.replace('barrels-', 'mount-')) return;
      const d = depth(a, b, tolerance);
      if (d > tolerance) contacts.set(pair, Math.max(d, contacts.get(pair) ?? 0));
    }
    for (const s of fixed) grid.around(s, (o) => { if (s.name < o.name) test(s, o); });
    const roundTrip = Math.max(0, ...view.walkers.map((p) => p.route.lap));
    const flash = view.root.getObjectByName('flash-0');
    let samples = 0, shots = 0;
    for (let frame = 0; frame < Math.ceil(seconds * 30); frame++) {
      if (frame === 30 && volley) view.reconcile(volley);
      const before = flash?.visible;
      view.tick(frame * 1000 / 30, 1 / 30, false);
      if (!before && flash?.visible) shots++;
      if (frame % 3) continue;
      samples++;
      view.root.updateMatrixWorld(true);
      for (let i = 0; i < moving.length; i++) {
        const { solid, body, matrix } = moving[i]!;
        move(solid, body, matrix.elements);
        grid.around(solid, (o) => test(solid, o));
        for (let j = 0; j < i; j++) if (near(solid, moving[j]!.solid)) test(solid, moving[j]!.solid);
      }
    }
    return { contacts: [...contacts], static: fixed.length, moving: moving.length, samples, shots, roundTrip,
      people: view.walkers.length, loads: view.envelopes.size };
  } finally {
    Kit.witness = witness;
    view.dispose();
  }
}
