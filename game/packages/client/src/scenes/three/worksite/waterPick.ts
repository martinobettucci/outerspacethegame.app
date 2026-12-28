/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
import { Mesh, type Object3D, type Raycaster } from 'three';
import type { WaterPart } from '../../../i18n/waterPlant';
import { partsOf } from '../jointSkin';

/** Intersect the actual triangles after the last drive step. A click on a
 * blank support must not select a machine hidden behind it. */
export function waterPartAt(root: Object3D, ray: Raycaster): WaterPart | undefined {
  const hit = ray.intersectObject(root, true)[0];
  if (!hit || !(hit.object instanceof Mesh) || hit.faceIndex == null) return;
  const vertex = hit.faceIndex * 3;
  const part = partsOf(hit.object).find(p => vertex >= p.first && vertex < p.first + p.count);
  if (!part) return;
  const name = part.name;
  const pump = /^(?:pump|case|gland|piston|flow-pump)-([01])/.exec(name);
  if (pump) return pump[1] === '1' ? 'second' : 'pump';
  if (/^(fan-|boss-|lip-|backing-|condenser|flow-cooling)/.test(name)) return 'fans';
  if (/^(bridge|probe|rail|gallery|water|flow-channel)/.test(name)) return 'bridge';
  if (/^(heavy-return|flow-return)/.test(name)) return 'bend';
  if (name.endsWith('meter')) return 'meter';
  if (/^(feed|flow-feed|flow-riser)/.test(name)) return 'feed';
}
