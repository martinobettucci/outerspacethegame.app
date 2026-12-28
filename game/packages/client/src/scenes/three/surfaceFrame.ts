/** @spec docs/BACKLOG.md#O5-40 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM_APP.md §14.183 */
/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
import { PlanCamera } from './orbit';
import type { ParcelPoint } from './parcelLayout';
import type { Field } from './planetRelief';
import { domeLift, type SettlementPlot } from './settlementPlot';

export const initialScale = 148 / Math.SQRT2;
export const parcelMast = .76;
export const pierMast = .9;

/** Measure the home view in board units. The same orthographic projection
 * drives the picture, the buttons and picks. Never change the current pose
 * when a new berth arrives, a window changes shape or the language changes. */
export function frameColony(
  rig: PlanCamera, grid: Field, dome: SettlementPlot, piers: readonly ParcelPoint[],
  width: number, height: number, header: number, shore: readonly ParcelPoint[] = [],
) {
  const home = new PlanCamera({ yaw: rig.home.yaw, tilt: rig.home.tilt });
  home.resize(1, 1, 1, -.5, -.5); // Unit scale and origin (0, 0).
  const tilt = Math.sin(rig.home.tilt * Math.PI / 180);
  const foot = home.project(dome.x, dome.z);
  let bottom = foot.y + dome.reach * tilt;
  let top = Math.min(0, home.project(dome.x, dome.z, dome.radius * 1.2).y);
  let across = Math.abs(foot.x) + dome.reach;
  let centres = Math.abs(foot.x);
  const include = (p: ParcelPoint, mast: number, radius: number) => {
    const base = home.project(p.x, p.z);
    const roof = home.project(p.x, p.z, mast);
    centres = Math.max(centres, Math.abs(base.x));
    across = Math.max(across, Math.abs(base.x) + radius);
    bottom = Math.max(bottom, base.y + radius * tilt);
    top = Math.min(top, roof.y);
  };
  for (const p of grid.sites) include(p, parcelMast, Math.SQRT1_2);
  for (const p of piers) include(p, pierMast, .54);
  for (const p of shore) include(p, parcelMast, .95);

  // The keyboard diamonds measure 54 × 28. Leave space on either side
  // even when a short picture needs a smaller scale than the desk.
  const zoom = Math.max(rig.minZoom, Math.min(rig.maxZoom, rig.home.zoom));
  const scale = Math.max(1, Math.min(initialScale * zoom,
    (width / 2 - 6) / across,
    (width / 2 - 28) / Math.max(centres, .01),
    (height - header - 30) / (bottom - top),
  ));
  const preferred = height / 2 - 20 - domeLift(dome, height / 2 + 20, scale);
  const centre = Math.max(header + 15 - top * scale, Math.min(preferred, height - 15 - bottom * scale));
  rig.resize(width, height, scale / zoom, 0, centre - height / 2);
}
