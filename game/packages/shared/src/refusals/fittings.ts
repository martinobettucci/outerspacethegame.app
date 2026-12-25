/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O3-23 | docs/DESIGN_GUIDE.md §8 | docs/MANUAL_PLAN.md §5 */
import { term } from '../vocabulary/catalogue.js';
import { pair } from './facts.js';

const slot = (family: string) => (family === 'cargo' ? 'soute' : term('fr', family));

/** Why a hull does not take an item. */
export const fittings = {
  cargoOnly: pair('Cargo only', 'Transport en soute uniquement'),
  needsCargoHull: pair('Hold extensions require a Cargo hull.', 'Les extensions de soute exigent une coque cargo.'),
  gradeInstalled: pair(
    'An equal or higher grade is already installed.',
    'Un niveau égal ou supérieur est déjà installé.',
  ),
  alreadyInstalled: pair('Already installed', 'Déjà installé'),
  noSlot: (family: string) => pair(`No ${family} slot`, `Aucun emplacement · ${slot(family)}`),
  slotsFull: (family: string, used: number, capacity: number) =>
    pair(
      `${family} slots full (${used}/${capacity})`,
      `Emplacements occupés · ${slot(family)} (${used}/${capacity})`,
    ),
};
