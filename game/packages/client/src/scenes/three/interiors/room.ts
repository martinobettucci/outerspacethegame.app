/** @spec docs/BACKLOG.md#O1-58 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import type * as T from 'three';
import type { RoomPlan } from '../../../interior/roomPlan';
import type { Round } from './crew';

/** What one building brings to the shared room. The frame, the camera, the
 * light, the crew, the picking and the release of memory are not its concern. */
export interface RoomStyle {
  accent: number;
  floor: number;
  suit: number;
  height: (level: number) => number;
  /** Fixed furniture. Built again only when the level or the service changes. */
  furniture: (level: number, lit: boolean) => T.Object3D;
  /** Real objects of the plan, one model by object id. */
  contents: (plan: RoomPlan) => Map<string, T.Object3D>;
  /** Scenery that belongs to the state but opens nothing by itself. */
  dressing?: (plan: RoomPlan) => T.Object3D;
  /** Rounds of the crew. The plan decides how many of them are walked. */
  rounds: (level: number) => readonly Round[];
}
