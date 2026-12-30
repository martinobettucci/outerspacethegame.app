/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
import { paint, type XYZ } from '../atelier';
import { vane } from './factoryCycles';
import type { ProductionLine } from './stroke';

/** The stationary spindle ends flush against the underside of the hub.
 * There is room for the pitch of the blade between its root and this pin. */
export function stationFan(line: ProductionLine, name: string, hub: XYZ, r: number, period: number,
  base: number, blades = 5) {
  const [x, y, z] = hub, top = y - .004;
  line.fixed(name + '-spindle', () =>
    line.kit.drum(paint.steel, [x, (top + base) / 2, z], r * .19, top - base, r * .19, 8));
  vane(line, name, hub, r, period, blades);
}
