/** @spec docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/FLIGHT.md §21 | docs/DAT.md §14.193 | docs/DESIGN_SYSTEM.md §§1.5, 6–9 | docs/DESIGN_SYSTEM_APP.md §14.195 | docs/MANUAL_PLAN.md §10.173 */
import { junkHitHp, junkHitLeaves } from '@atg/shared';
import type { JunkFieldView, ShipView } from '../api';
import { debrisLabels } from '../i18n/debrisLabels';
import { useLanguage } from '../i18n/session';
import { sameCell } from './recovery';

/** Under the key of a landing or a take-off: what debris takes from this hull
 * on the way. Leaving the ground through a gate is a take-off too. */
export function DebrisToll({ ship, fields, order }: {
  ship: Pick<ShipView, 'x' | 'y' | 'hull' | 'accessories'>;
  fields: readonly JunkFieldView[];
  order: 'landing' | 'takeoff';
}) {
  const words = debrisLabels[useLanguage()];
  const field = fields.find((f) => sameCell(f, ship));
  if (!field || !(ship.hull.maxHp > 0)) return null;
  const { hp } = ship.hull;
  const lost = hp - junkHitLeaves(hp, junkHitHp(field.amountT, ship.accessories));
  return lost > 0 ? <p className="gx-note gx-warm">{words.overhead[order](lost)}</p> : null;
}
