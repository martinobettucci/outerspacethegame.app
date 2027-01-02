/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
import { Mesh, type Object3D, type Raycaster } from 'three';
import { isFood } from '@atg/shared';
import { flightPart } from '../../../i18n/flightTools';
import { civicPart } from '../../../i18n/civicTools';
import { yardPart } from '../../../i18n/yardTools';
import { tradePart } from '../../../i18n/tradeTools';
import { factoryPart } from '../../../i18n/factoryTools';
import { generatorPart } from '../../../i18n/generatorTools';
import { servicePart } from '../../../i18n/serviceTools';
import { productionTools, type MachinePart, type ProductionPart } from '../../../i18n/productionTools';
import type { WaterPart } from '../../../i18n/waterPlant';
import { partsOf } from '../jointSkin';

/** Intersect the actual triangles after the last drive step. A click on a
 * blank support must not select a machine hidden behind it. */
function faceName(root: Object3D, ray: Raycaster) {
  const hit = ray.intersectObject(root, true)[0];
  if (!hit || !(hit.object instanceof Mesh) || hit.faceIndex == null) return;
  const vertex = hit.faceIndex * 3;
  const part = partsOf(hit.object).find(p => vertex >= p.first && vertex < p.first + p.count);
  if (part?.name === 'foundation' && hit.object.parent?.userData.deckPart) return hit.object.parent.userData.deckPart as string;
  return part?.name;
}

export function machinePartAt(root: Object3D, ray: Raycaster): MachinePart | undefined {
  const name = faceName(root, ray);
  if (!name) return;
  const [first, next] = name.split('/');
  const food = first && isFood(first) ? first : undefined;
  const id = (food ? next : first)?.replace(/^flow-/, '');
  // A line of matter carries the name of its machine and its own number.
  const line = id?.replace(/-\d+$/, '');
  if (line && (factoryPart(line) || flightPart(line))) return line;
  if (id && yardPart(id)) return next === 'part' ? 'yardWork' : next === 'article' ? 'benchWork' : id;
  if (id && (civicPart(id) || tradePart(id) || servicePart(id) || generatorPart(id))) return id;
  if (id === 'crop') return food;
  if (id === 'bins' && next?.startsWith('stream')) return 'outlet';
  if (id && id !== 'guide' && Array.isArray(productionTools.en[id as ProductionPart])) return id as ProductionPart;
  return waterName(name);
}

export function waterPartAt(root: Object3D, ray: Raycaster): WaterPart | undefined {
  return waterName(faceName(root, ray) ?? '');
}

export function waterName(name: string): WaterPart | undefined {
  if (name === 'filter') return 'filter';
  const pump = /^(?:pump|case|gland|piston|flow-pump)-([01])/.exec(name);
  if (pump) return pump[1] === '1' ? 'second' : 'pump';
  if (/^(fan-|boss-|lip-|backing-|condenser|flow-cooling)/.test(name)) return 'fans';
  if (/^(bridge|probe|rail|gallery|water|flow-channel)/.test(name)) return 'bridge';
  if (/^(heavy-return|flow-return)/.test(name)) return 'bend';
  if (name.endsWith('meter')) return 'meter';
  if (/^(feed|flow-feed|flow-riser)/.test(name)) return 'feed';
}
