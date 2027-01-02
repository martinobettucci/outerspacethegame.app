/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 | docs/AUDIO_PLAN.md §18 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 | docs/AUDIO_PLAN.md §17 */
/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
/** @spec docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §14 | docs/DESIGN_SYSTEM_APP.md §14.143 */
/** @spec docs/BACKLOG.md#O1-45 | docs/AUDIO_PLAN.md §11.2 | docs/DAT.md §14.46 | docs/DESIGN_SYSTEM_APP.md §14.67 | docs/MANUAL_PLAN.md §10.46 */
import type { DriveFrame } from '../architecture/buildingDrive';
import type { ListeningDesk } from '../../../audio/listeningDesk';
import { yardSound } from '../../../audio/yardVoices';
import { civicAt } from '../architecture/civicWork';
import { yardAt } from '../architecture/yardOrders';
import { project, siteVoices } from '../../../audio/locations';
import { deckY, houseX, rigX, yardWidth } from './mount';
import type { SiteReading } from './site';
import type { WorkLens } from './workLens';
import type { dockVisit } from './dockVisit';

export function monitorMix(
  { building, staffed, load, flight, yard, civic, works, frozenAt, scale }: SiteReading,
  lens: WorkLens,
  ms: number,
  motor?: number | DriveFrame,
) {
  const rig = lens.rig;
  const pitch = (x: number, y: number) => ({
    ...project(rig.project(x, 0, y), rig.width, rig.height),
    selected: true,
  });
  const { sources, contacts } = siteVoices(
    building,
    staffed && frozenAt === null,
    works ?? load,
    building.status !== 'active',
    pitch(rigX, lens.machineHeight),
    pitch(houseX, 0.26),
    ms,
    scale,
    yard ? yardSound(yard, ms, motor) : motor ?? flight?.load,
    typeof motor === 'object' ? {
      inspect: true, selected: true, detail: 1, aim: { x: 0, y: 0 },
      project: (x, y, z, house) => project(house
        ? rig.project(houseX + x, z, .061 + y)
        : rig.project(rigX + yardWidth * x, yardWidth * z, deckY + yardWidth * y), rig.width, rig.height),
    } : undefined,
    civic,
  );
  return { points: sources, contacts, zoom: rig.view.zoom * (lens.angle === 'machine' ? 3.88 : 1.55) };
}

/** Restore the previous listener on exit. Steady sources have no
 * per-frame work. A moving shaft carries the phases of its parts. */
export function sitePickup(desk: ListeningDesk, token: object) {
  let last = '',
    closed = false;
  return {
    place(site: SiteReading, lens: WorkLens, ms: number, motor?: number | DriveFrame,
      dock?: ReturnType<typeof dockVisit>) {
      if (closed) return;
      const { building: b } = site;
      const { x, z, yaw, tilt, zoom } = lens.rig.view;
      const key = [
        site.load, dock?.revision,
        site.yard && yardAt(site.yard, ms).next,
        site.civic && civicAt(site.civic, ms).load,
        typeof motor === 'object' ? motor.revision : motor,
        typeof motor === 'object' ? motor.activity : undefined,
        typeof motor === 'object' ? motor.seconds : undefined,
        b.level, b.recipe, b.lines?.map(row => row.recipe).join(','),
        site.works,
        site.staffed,
        b.status,
        b.condition?.revision,
        b.condition?.incidentAt != null || b.condition?.repairDueAt != null ? Math.floor(ms / 250) : 0,
        lens.angle,
        lens.rig.width,
        lens.rig.height,
        x,
        z,
        yaw,
        tilt,
        zoom,
      ].join('/');
      if (last === key) return;
      last = key;
      const mix = monitorMix(site, lens, ms, motor);
      if (dock) mix.points.push(...dock.listen(lens.rig.camera, mix.zoom, true));
      desk.field(token, mix.points, mix.zoom, 15, true, mix.contacts);
    },
    release() {
      if (!closed) desk.clear(token);
      closed = true;
    },
  };
}
