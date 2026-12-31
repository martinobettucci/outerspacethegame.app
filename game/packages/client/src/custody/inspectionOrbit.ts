/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @spec docs/BACKLOG.md#O1-32 | docs/GAME_BOOK.md §17 | docs/DESIGN_SYSTEM_APP.md §14.44 | docs/MANUAL_PLAN.md §10.23 | docs/OPTIONAL_SERVICES.md §7.4 | docs/ASSET_PIPELINE.md §10 */
import { Box3, Group, Vector3 } from 'three';
import { HULLS, type UnitKey } from '@atg/shared';
import { buildUnit } from '../scenes/three/colonyModels';
import { exhibitVessel } from '../scenes/three/vessels';
import type { MobileCard } from './useCustody';

export function exhibit(unit: MobileCard) {
  const v = unit.vehicle!;
  const hull = HULLS[unit.key as keyof typeof HULLS];
  const model =
    unit.kind === 'unit'
      ? buildUnit(unit.key as UnitKey, v.level)
      : exhibitVessel({
          hullCategory: hull.category,
          hullSize: hull.size,
          upgrades: v.upgrades,
          accessories: v.accessories,
          status: 'warehoused',
        });
  const box = new Box3().setFromObject(model, true);
  const size = box.getSize(new Vector3());
  const factor = 2 / Math.max(0.001, size.x, size.z);
  const body = new Group();
  body.add(model);
  model.position.sub(box.getCenter(new Vector3()));
  body.scale.setScalar(factor);
  return { body, size: size.multiplyScalar(factor) };
}

export const standardView = { azimuth: 32, elevation: 31, magnification: 1 };
export type View = typeof standardView;
export function orbitBy(at: View, bearing: number, tilt: number, ratio = 1): View {
  const wrap = (v: number) => ((v % 360) + 360) % 360;
  if (![bearing, tilt, ratio].every(Number.isFinite) || ratio <= 0) return at;
  return {
    azimuth: wrap(at.azimuth + bearing),
    elevation: Math.max(7, Math.min(83, at.elevation + tilt)),
    magnification: Math.max(0.7, Math.min(3, at.magnification * ratio)),
  };
}
export function inspectorKey(key: string) {
  switch (key) {
    case 'ArrowRight':
      return 'right';
    case 'ArrowLeft':
      return 'left';
    case 'ArrowUp':
      return 'up';
    case 'ArrowDown':
      return 'down';
    case '=':
    case '+':
      return 'in';
    case '-':
    case '_':
      return 'out';
    case 'Home':
    case '0':
      return 'reset';
    default:
      return null;
  }
}
export type Adjustment = NonNullable<ReturnType<typeof inspectorKey>>;
export function adjustView(at: View, action: Adjustment): View {
  switch (action) {
    case 'left':
      return orbitBy(at, -12, 0);
    case 'right':
      return orbitBy(at, 12, 0);
    case 'up':
      return orbitBy(at, 0, 8);
    case 'down':
      return orbitBy(at, 0, -8);
    case 'in':
      return orbitBy(at, 0, 0, 1.2);
    case 'out':
      return orbitBy(at, 0, 0, 1 / 1.2);
    case 'reset':
      return standardView;
  }
}
