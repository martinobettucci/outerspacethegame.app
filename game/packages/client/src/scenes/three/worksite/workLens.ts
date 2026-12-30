/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §18 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @spec docs/BACKLOG.md#O1-45 | docs/AUDIO_PLAN.md §11.2 | docs/DAT.md §14.46 | docs/DESIGN_SYSTEM_APP.md §14.67 | docs/MANUAL_PLAN.md §10.46 */
/** @spec docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
import type { BuildingKey } from '@atg/shared';
import { PlanCamera } from '../orbit';
import { deckY, rigX } from './mount';

export type WorkAngle = 'establish' | 'machine';
export type LensKey = 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown' | '+' | '-' | 'Home';

export class WorkLens {
  readonly rig = new PlanCamera({
    minTilt: 22,
    maxTilt: 73,
    yaw: 25,
    tilt: 32,
    minZoom: 0.68,
    maxZoom: 2.1,
  });
  private width = 1;
  private height = 1;
  angle: WorkAngle = 'establish';
  constructor(
    private roof: number,
    private top: number,
    key?: BuildingKey,
  ) {
    // Leave room above the rear of the plot for the radar, aerial,
    // travelling crane and exhaust stack in the establishing view.
    // The open machine keeps its own scale.
    if (key === 'spaceport' || key === 'obs_station' || key === 'shipyard' || key === 'weapon_foundry')
      this.roof += .1;
    this.select(this.angle);
  }
  get machineHeight() {
    return deckY + this.top * 0.43;
  }
  select(angle: WorkAngle) {
    this.angle = angle;
    const x = angle === 'machine' ? rigX : 0;
    Object.assign(this.rig.home, {
      x,
      z: 0,
      yaw: angle === 'machine' ? 19 : 25,
      tilt: angle === 'machine' ? 28 : 32,
      zoom: 1,
    });
    this.rig.bounds = { minX: x - 0.16, maxX: x + 0.16, minZ: -0.2, maxZ: 0.2 };
    this.rig.reset();
    this.resize();
  }
  resize(w = this.width, h = this.height) {
    this.width = w;
    this.height = h;
    const close = this.angle === 'machine',
      v = this.rig.view;
    const scale = close
      ? Math.min(w / 1.26, h / Math.max(0.96, 0.57 + this.top * 0.83))
      : Math.min(w / 2.63, h / Math.max(1.59, 1.05 + this.roof * 0.67));
    const y = close ? this.machineHeight : 0.065 + this.roof * 0.36;
    this.rig.resize(w, h, scale, 0, y * scale * v.zoom * Math.cos((v.tilt * Math.PI) / 180));
  }
  key(name: LensKey) {
    this.rig.key(name, true);
    this.resize();
  }
  attach(canvas: HTMLCanvasElement, paint: () => void) {
    const arrow = (event: KeyboardEvent) => {
      if (
        !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key) ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      this.key(event.key as LensKey);
      paint();
    };
    canvas.addEventListener('keydown', arrow, true);
    const remove = this.rig.attach(
      canvas,
      () => {
        this.resize();
        paint();
      },
      { drag: 'turn', wheel: true },
    );
    return () => {
      remove();
      canvas.removeEventListener('keydown', arrow, true);
    };
  }
}
