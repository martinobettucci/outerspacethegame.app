/** @spec docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.236 | docs/MANUAL_PLAN.md §10.213 */
import { Box3, Group, type Object3D } from 'three';
import { disposeTree } from './atelier';
import { APRON_DECK, apronPads, groundAprons, hullScale } from './groundCraft';
import type { PlanCamera, PlanPoint } from './orbit';
import type { Field } from './planetRelief';
import type { Rect } from './quay';
import type { Standing } from './settlementPlot';
import { buildVessel } from './vessels';

/** A short cut to a free apron in the existing scene. The visit has no
 * ship key, fleet order, picking surface or permanent place on the board. */
export function civilianLanding(scene: Object3D, grid: Field, plot: Standing, rig: PlanCamera,
  held: readonly PlanPoint[], piers: readonly PlanPoint[], shore: readonly Rect[]) {
  const vessel = { id: 'civilian', hullCategory: 'civil', hullSize: 'm', engineType: 'cold' } as const;
  const pad = groundAprons(grid, [vessel], held, piers, plot, shore)[0]!;
  const root = new Group();
  const ship = buildVessel(vessel, true);
  const scale = hullScale(pad.radius);
  const bottom = APRON_DECK - new Box3().setFromObject(ship).min.y * scale;
  ship.rotation.y = pad.yaw;
  ship.scale.setScalar(scale);
  ship.position.set(pad.x, bottom, pad.z);
  root.add(apronPads([pad]), ship);
  root.traverse(part => { part.raycast = () => {}; });
  scene.add(root);
  const view = { ...rig.view };
  let start: number | undefined, down = false;
  return {
    pad, root, ship,
    frame(width: number, height: number) {
      // The bank is outside the plots that constrain manual panning.
      const bounds = rig.bounds;
      rig.bounds = undefined;
      const unit = Math.min(width, height) * 0.96;
      const tilt = 32;
      rig.resize(width, height, unit, 0, height * 0.09 + APRON_DECK * unit * Math.cos(tilt * Math.PI / 180));
      rig.set({ x: pad.x, z: pad.z, yaw: pad.yaw * 180 / Math.PI + 34, tilt, zoom: 1 });
      rig.bounds = bounds;
    },
    tick(ms: number, still: boolean) {
      if (down) return;
      start ??= ms;
      const t = still ? 1 : Math.min(1, (ms - start) / 2100);
      // Keep even the highest part of the hull inside the picture.
      // Brake under thrust, reaching the pad with zero vertical speed.
      const fall = (1 - t) ** 2;
      ship.position.set(pad.x - 0.075 * Math.cos(pad.yaw) * fall, bottom + 0.30 * fall,
        pad.z + 0.075 * Math.sin(pad.yaw) * fall);
      down = t === 1;
    },
    dispose() {
      disposeTree(root);
      rig.set(view);
    },
  };
}
