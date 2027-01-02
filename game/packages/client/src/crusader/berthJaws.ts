/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
import { BufferAttribute, DynamicDrawUsage, Mesh, type Group } from 'three';
import { berthSizes, type HullFrame } from '../scenes/three/hullDrive';
import type { Deck } from './manifest';
import type { Place } from './layout';

export const jaw = { foot: .96, depth: .18, cap: .15, stroke: 1.86 };

/** The jaws share the paint and lamp batches of the status plates. In each
 * slot only the jaw and its light stand above the stripes at either edge.
 * The stem expands between the two seats. Its cap translates rigidly. */
export function berthJaws(signals: Group, places: Place[], deck: Deck) {
  const changes: ((f: HullFrame) => void)[] = [];
  const locks = places.filter(p => p.kind === 'lock');
  signals.traverse(mesh => {
    if (!(mesh instanceof Mesh)) return;
    const lamp = mesh.material.name === 'lamp';
    if (!lamp && mesh.material.name !== 'paint') return;
    const xyz = mesh.geometry.getAttribute('position') as BufferAttribute;
    for (const { box, i } of locks) {
      const bay = deck.locks[i]!;
      const bank = berthSizes.indexOf(bay.size);
      const offsets: number[] = [], start: number[] = [];
      for (let j = 0; j < xyz.count; j++) {
        const x = Math.abs(xyz.getX(j) - box.x), y = xyz.getY(j) - box.y;
        const z = Math.abs(xyz.getZ(j) - box.z);
        if (x < 3.2 || x > 4.1 || z < 2.5 || z > 5.5 || y < jaw.foot - .001 ||
            y > jaw.foot + jaw.depth + jaw.cap + .001) continue;
        // Only the upper ring of the square piston moves. The foot
        // stays flush on the steel and the entire lamp travels with it.
        if (!lamp && y < jaw.foot + jaw.depth / 2) continue;
        offsets.push(3*j + 1);
        start.push(xyz.getY(j));
      }
      if (!offsets.length) continue;
      xyz.setUsage(DynamicDrawUsage);
      let last = NaN;
      changes.push(f => {
        const extension = Math.min(1, Math.max(0, f.clamps[bank]! - (bay.number - 1)));
        if (last === extension) return;
        last = extension;
        for (let k = 0; k < offsets.length; k++)
          xyz.array[offsets[k]!] = start[k]! + extension * jaw.stroke;
        xyz.needsUpdate = true;
      });
    }
  });
  return (f: HullFrame) => { for (const update of changes) update(f); };
}

/** The fixed glass sits on two floors of the bridge. Its illumination
 * depends on the ship watch, independently of the quarters census. */
export function bridgeWindows(fixed: Group, box: Place['box']) {
  const panes: ((lit: boolean) => void)[] = [];
  fixed.traverse(mesh => {
    if (!(mesh instanceof Mesh) || mesh.material.name !== 'lamp') return;
    const xyz = mesh.geometry.getAttribute('position'), rgb = mesh.geometry.getAttribute('color') as BufferAttribute;
    const offsets: number[] = [];
    for (let j = 0; j < xyz.count; j++) {
      const y = xyz.getY(j) - box.y;
      if (y < 12 || y > 18 || Math.abs(xyz.getX(j) - box.x) > box.w / 2 || Math.abs(xyz.getZ(j) - box.z) > box.d / 2) continue;
      offsets.push(j*3, j*3+1, j*3+2);
    }
    const rest = offsets.map(j => rgb.array[j]!);
    let was = true;
    panes.push(lit => {
      if (lit === was) return;
      was = lit;
      for (let i = 0; i < offsets.length; i++) rgb.array[offsets[i]!] = lit ? rest[i]! : 0;
      rgb.needsUpdate = true;
    });
  });
  return (lit: boolean) => { for (const show of panes) show(lit); };
}
