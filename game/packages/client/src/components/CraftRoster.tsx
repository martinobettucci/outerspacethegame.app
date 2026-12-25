/** @spec docs/BACKLOG.md#O1-57 | docs/GAME_BOOK.md §17 | docs/DESIGN_SYSTEM.md §§7, 9 | docs/DESIGN_SYSTEM_APP.md §14.92 | docs/MANUAL_PLAN.md §10.74 */
import { ChevronRight, Orbit, PlaneLanding, Rocket, Warehouse } from 'lucide-react';
import type { ShipView } from '../api';
import type { RosterPlace } from '../scenes/whereabouts';
import { hullPortrait } from '../scenes/three/VesselStage';
import { aircraft } from '../watch/expeditionReadings';
import { whereLabels } from '../i18n/whereLabels';

const icons = { ground: PlaneLanding, dock: Rocket, warehouse: Warehouse, orbit: Orbit };

/** Every craft of one place is one full-width key: the same target for a
 * finger, a pointer and the Tab key. */
export function CraftRoster({
  groups,
  lang,
  codes,
  onSelect,
}: {
  groups: readonly { place: RosterPlace; craft: readonly ShipView[] }[];
  lang: 'en' | 'fr';
  codes?: ReadonlyMap<string, string>;
  onSelect: (ship: ShipView) => void;
}) {
  const words = whereLabels[lang];
  const names = groups.flatMap((g) => g.craft.map((s) => s.name));
  return groups.map(({ place, craft }) => {
    const Icon = icons[place];
    return (
      <div key={place} role="group" aria-label={words.places[place]} className="craft-roster" data-place={place}>
        <h3>
          <Icon size={14} aria-hidden /> {words.places[place]} <b>{craft.length}</b>
        </h3>
        <ul>
          {craft.map((ship) => {
            const twin = names.filter((name) => name === ship.name).length > 1;
            const name = twin && codes?.get(ship.id) ? ship.name + ' · ' + codes.get(ship.id) : ship.name;
            return (
              <li key={ship.id}>
                <button type="button" aria-label={words.command(name, words.places[place])} onClick={() => onSelect(ship)}>
                  <img src={hullPortrait(ship)} width={44} height={30} alt="" draggable={false} />
                  <span>
                    <strong>{name}</strong>
                    <small>{aircraft(ship, lang)}</small>
                  </span>
                  <ChevronRight size={15} aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    );
  });
}
