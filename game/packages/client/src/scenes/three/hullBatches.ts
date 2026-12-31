/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
import * as T from 'three';
import { disposeTree } from './atelier';
import { joined, measured } from './corners';
import { hullLamp } from './hullMechanism';
import type { HullFrame } from './hullDrive';

export type StandingHull = { model: T.Group; port: string; station?: { paint: ((frame: HullFrame) => void)[] } };

/** A busy map has stationary, low-detail hulls. Join their actual corners
 * once per reading, with one lamp batch per port. Leave the detailed ships
 * of the inspection yard and the separate ground aprons alone. */
export function dockBatches(root: T.Group, docked: StandingHull[],
  lamp?: (port: string, mesh: T.Mesh) => void) {
  type Face = Parameters<typeof joined>[0][number] & { source: T.Mesh; station?: StandingHull['station'] };
  const finishes = new Map<string, { first: T.Mesh; port: string; faces: Face[] }>();
  for (const { model, port, station } of docked) {
    model.updateMatrixWorld(true);
    model.traverse(o => {
      if (!(o instanceof T.Mesh)) return;
      const key = o.name === 'lamps' ? 'lamps/' + port : (o.userData.skin ?? 'bare');
      let group = finishes.get(key);
      if (!group) finishes.set(key, group = { first: o, port, faces: [] });
      group.faces.push({ geometry: o.geometry, matrix: o.matrixWorld, source: o, station });
    });
  }
  for (const { first, port, faces } of finishes.values()) {
    // At this detail the hull and its fittings use the same uncoated
    // metal. Covers keep their own surface. All retain vertex colour.
    const finish = first.material;
    const mesh = new T.Mesh(measured(joined(faces)), Array.isArray(finish) ? finish.map(m => m.clone()) : finish.clone());
    mesh.name = first.name;
    mesh.userData = { ...first.userData };
    mesh.castShadow = first.castShadow;
    mesh.receiveShadow = first.receiveShadow;
    if (mesh.name === 'lamps') {
      lamp?.(port, mesh);
      const rgb = mesh.geometry.getAttribute('color') as T.BufferAttribute;
      let offset = 0;
      for (const { geometry, station, source } of faces) {
        station?.paint.push(hullLamp(source, rgb, offset));
        offset += geometry.getAttribute('color').array.length;
      }
    }
    root.add(mesh);
  }
  for (const { model } of docked) disposeTree(model);
}
