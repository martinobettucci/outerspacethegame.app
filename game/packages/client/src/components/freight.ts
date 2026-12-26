/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–8 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
import { containersUsedTotal } from '@atg/shared';
import type { ShipView } from '../api';
import { routeValue } from '../i18n/issuedNames';

type Manifest = Pick<ShipView, 'cargo' | 'itemCargo' | 'vehicleContainers' | 'containers'>;
export function freightLimits(ship: Manifest, resource: string, available: number) {
  // Partial tonnes can share the last box only with their own commodity.
  const aboard = ship.cargo[resource] ?? 0;
  const occupiedByOthers = containersUsedTotal(
    { ...ship.cargo, [resource]: 0 },
    ship.itemCargo,
    ship.vehicleContainers,
  );
  const room = Math.max(0, ship.containers - occupiedByOthers - aboard);
  return { aboard, room, load: Math.max(0, Math.min(available, room)) };
}

export function cargoMass(value: number, lang: 'en' | 'fr' = 'en') {
  if (value > 0 && value < 0.001) return '<' + routeValue(0.001, lang);
  return routeValue(Number(value.toFixed(3)), lang);
}
