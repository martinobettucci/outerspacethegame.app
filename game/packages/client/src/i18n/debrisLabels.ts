/** @spec docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/GAME_BOOK.md §18 | docs/MANUAL_PLAN.md §10.105 */
/** @spec docs/BACKLOG.md#O1-67 | docs/GAME_BOOK.md §22 | docs/FLIGHT.md §§13, 15, 22 | docs/DAT.md §14.83 | docs/DESIGN_SYSTEM.md §§7, 9 | docs/DESIGN_SYSTEM_APP.md §14.100 | docs/MANUAL_PLAN.md §10.82 */
import type { DebrisFamily } from '../scenes/debrisField';
import type { HoldReason } from '../components/recovery';

const number = (locale: string, digits: number) => {
  const format = new Intl.NumberFormat(locale, { maximumFractionDigits: digits });
  return (value: number) => format.format(value);
};
const en = { mass: number('en-US', 2), wear: number('en-US', 3), pc: number('en-US', 1) };
const fr = { mass: number('fr-FR', 2), wear: number('fr-FR', 3), pc: number('fr-FR', 1) };

interface DebrisWords {
  families: Record<DebrisFamily, string>;
  reasons: Record<HoldReason, string>;
  cell: string;
  mass: string;
  danger: string;
  equipment: string;
  collector: string;
  noCollector: string;
  noShip: string;
  send: string;
  fitted: string;
  unfitted: string;
  here: string;
  tonnes: (t: number) => string;
  wear: (hp: number) => string;
  distance: (pc: number) => string;
  howTo: (cell: number) => string;
  where: (level: number) => string;
}

export const debrisLabels: Record<'en' | 'fr', DebrisWords> = {
  en: {
    families: {
      hull: 'Broken hull frames',
      cargo: 'Burst cargo containers',
      engine: 'Torn engine block',
      solar: 'Solar and antenna wreckage',
      slag: 'Crushed plating and slag',
    },
    reasons: {
      flight: 'In flight. Wait for its arrival.',
      escort: 'In escort. Release it first.',
      stored: 'In storage. Retrieve it to port first.',
      fuel: 'Stranded. Refuel it first.',
      crew: 'No crew. Assign one before departure.',
      undock: 'On site. Undock to collect.',
      claim: 'Claiming a wreck. It must hold position.',
    },
    cell: 'CELL',
    mass: 'Fragments',
    danger: 'Danger',
    equipment: 'Equipment',
    collector: 'Junk collector',
    noCollector: 'None of your ships can collect this debris.',
    noShip: 'You have no ship to send.',
    send: 'Send a ship',
    fitted: 'Junk collector',
    unfitted: 'No collector',
    here: 'On site. Open its controls to collect.',
    tonnes: (t) => `${en.mass(t)} T`,
    wear: (hp) => `−${en.wear(hp)} HP/d`,
    distance: (pc) => `${en.pc(pc)} pc`,
    howTo: (cell) => `Stop in the same ${en.mass(cell)} pc cell with room in the hold, then collect.`,
    where: (level) =>
      `The collector is made in a workshop, level ${level} or higher, on a world that has unlocked it. Fit a junk collector to a ship in storage, then retrieve it to port.`,
  },
  fr: {
    families: {
      hull: 'Membrures de coque brisées',
      cargo: 'Conteneurs éventrés',
      engine: 'Bloc moteur arraché',
      solar: 'Panneaux solaires et antennes',
      slag: 'Tôles broyées et scories',
    },
    reasons: {
      flight: 'En vol. Attendez son arrivée.',
      escort: 'En escorte. Libérez-le d’abord.',
      stored: 'Remisé. Rappelez-le d’abord au port.',
      fuel: 'En panne sèche. Faites d’abord le plein.',
      crew: 'Sans équipage. Affectez-en un avant le départ.',
      undock: 'Sur place. Décollez pour collecter.',
      claim: 'Récupère une épave. Il doit tenir sa position.',
    },
    cell: 'CASE',
    mass: 'Fragments',
    danger: 'Danger',
    equipment: 'Équipement',
    collector: 'Collecteur de débris',
    noCollector: 'Aucun de vos vaisseaux ne peut collecter ces débris.',
    noShip: 'Vous n’avez aucun vaisseau à envoyer.',
    send: 'Envoyer un vaisseau',
    fitted: 'Collecteur de débris',
    unfitted: 'Sans collecteur',
    here: 'Sur place. Ouvrez ses commandes pour collecter.',
    tonnes: (t) => `${fr.mass(t)} T`,
    wear: (hp) => `−${fr.wear(hp)} PV/j`,
    distance: (pc) => `${fr.pc(pc)} pc`,
    howTo: (cell) =>
      `Arrêtez-vous dans la même case de ${fr.mass(cell)} pc avec de la place en soute, puis collectez.`,
    where: (level) =>
      `Le collecteur se fabrique dans un atelier de niveau ${level} ou plus, sur un monde qui l’a débloqué. Installez-le sur un vaisseau remisé, puis rappelez-le au port.`,
  },
};
