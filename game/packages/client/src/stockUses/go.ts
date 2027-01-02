/** @spec docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 */
/** Which screen a place is on, and the mark the keyboard looks for there. */
import type { View } from '../state.tsx';
import type { UsePlace } from './stockUses';

export const markOf = (place: UsePlace): string =>
  place.at === 'card' ? 'card:' + place.building : place.at === 'tech' ? 'tech:' + place.node : place.mark;

/** Null when the place is on the colony itself. */
export function screenOf(place: UsePlace, planetId: string): View | null {
  switch (place.at) {
    case 'ship':
      if (place.mark === 'unload') return { kind: 'galaxy', shipId: place.shipId, bank: 'Hold', unload: place.good };
      if (place.mark === 'fit') return { kind: 'galaxy', shipId: place.shipId, bank: 'Hold', ...(place.item && { fit: place.item }) };
      if (place.mark === 'refuel' || place.mark === 'provision') return { kind: 'galaxy', shipId: place.shipId, bank: 'Berth' };
      return { kind: 'galaxy', shipId: place.shipId, bank: 'Systems',
        ...('reverse' in place && place.reverse && { reverse: place.mark.slice('convert:'.length) }) };
    case 'chart':
      return { kind: 'galaxy', bodyId: place.bodyId, probe: place.level };
    case 'defense':
      return { kind: 'combat', tab: 'garrison', bodyId: place.bodyId,
        ...(place.mark === 'production' && place.unit
          ? { make: { key: place.unit, level: place.level ?? 1 } }
          : { unitId: place.vehicle }) };
    case 'market':
      return { kind: 'market', tab: place.tab, bodyId: place.bodyId, ...(place.pay && { pay: place.pay }) };
    case 'bourse':
      return { kind: 'bourse', bodyId: place.bodyId, ...(place.get ? { get: place.get } : { give: place.give }) };
    case 'charters':
      return { kind: 'comms', tab: 'charters', bodyId: planetId };
    default:
      return null;
  }
}
