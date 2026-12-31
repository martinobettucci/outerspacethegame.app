/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
import { Group, type Object3D } from 'three';
import { groundCraft } from '../groundCraft';
import { colonyGrid } from '../planetRelief';
import { houseX } from './mount';
import type { SiteReading } from './site';

/** The very same seats, hulls, scale and covers as on the map. Only the
 * selected building is in the yard. Ground aprons stay on the colony. */
export function dockVisit(scene: Object3D, finish: (frame: Group) => void) {
  const carrier = new Group();
  carrier.position.set(houseX, .061, 0);
  scene.add(carrier);
  const ships = groundCraft(carrier, colonyGrid(2), finish);
  let load = 0;
  const power = () => load;
  return {
    read({ building: b, craft }: SiteReading) {
      return ships.reconcile(craft ? { ...craft, ground: [] } : null,
        [{ id: b.id, x: 0, z: 0, level: b.level }], [], []);
    },
    get changing() { return ships.changing; },
    get revision() { return ships.revision; },
    listen: ships.listen,
    light(night: number, activity: number, seconds?: number, held?: boolean) {
      load = activity;
      ships.light(night, power, seconds, held);
    },
  };
}
