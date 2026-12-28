/** @spec docs/BACKLOG.md#O1 | docs/OVERHAUL.md §O1.1–O1.2/§O6.9 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/GAME_BOOK.md §17/26 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
export type Site = {
  /** The plant occupies its own loading strip. */
  drawOff?: boolean;
  id: number;
  x: number;
  z: number;
  use: 'residential' | 'industry' | 'works' | 'service';
  load: number;
};
export type Point = { x: number; z: number };
export type Lane = { from: Point; to: Point };
export type RoadMap = { lanes: Lane[]; loops: Point[][] };
export type VehicleType = 'cab' | 'truck' | 'bus';
export type Traveler = {
  x: number;
  z: number;
  yaw: number;
  type: VehicleType;
  lights: number;
  stop: number;
};
