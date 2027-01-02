/** @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 | docs/DESIGN_SYSTEM_APP.md §14.235 | docs/MANUAL_PLAN.md §10.212 */
/** @spec docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/FLIGHT.md §21 | docs/DAT.md §14.193 | docs/DESIGN_SYSTEM.md §§1.5, 6–9 | docs/DESIGN_SYSTEM_APP.md §14.195 | docs/MANUAL_PLAN.md §10.173 */
/** @spec docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/GAME_BOOK.md §18 | docs/MANUAL_PLAN.md §10.105 */
/** @spec docs/BACKLOG.md#O1-67 | docs/GAME_BOOK.md §22 | docs/FLIGHT.md §§13, 15, 22 | docs/DAT.md §14.83 | docs/DESIGN_SYSTEM.md §§7, 9 | docs/DESIGN_SYSTEM_APP.md §14.100 | docs/MANUAL_PLAN.md §10.82 */
import type { DebrisFamily } from '../scenes/debrisField';
import type { HoldReason } from '../components/recovery';

const number = (locale: string, digits: number) => {
  const format = new Intl.NumberFormat(locale, { maximumFractionDigits: digits });
  return (value: number) => format.format(value);
};
/** Hull points to a hundredth, or two useful digits below a tenth. Never zero for a real loss. */
const figure = (locale: string) => {
  const plain = number(locale, 2);
  const small = new Intl.NumberFormat(locale, { maximumSignificantDigits: 2 });
  return (value: number) => (value < 0.1 ? small.format(value) : plain(value));
};
const en = { mass: number('en-US', 2), hit: figure('en-US'), pc: number('en-US', 1) };
const fr = { mass: number('fr-FR', 2), hit: figure('fr-FR'), pc: number('fr-FR', 1) };

interface DebrisWords {
  families: Record<DebrisFamily, string>;
  reasons: Record<HoldReason, string>;
  cell: string;
  mass: string;
  /** One landing, one take-off or one crossing. */
  pass: string;
  /** One day in the cell without moving. */
  stay: string;
  equipment: string;
  collector: string;
  noCollector: string;
  noShip: string;
  send: string;
  fitted: string;
  unfitted: string;
  here: string;
  tonnes: (t: number) => string;
  hit: (hp: number) => string;
  wear: (hp: number) => string;
  wreckage: (t: number, hp: number) => string;
  overhead: Record<'landing' | 'takeoff', (hp: number) => string>;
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
    pass: 'Each passage',
    stay: 'Each day there',
    equipment: 'Equipment',
    collector: 'Junk collector',
    noCollector: 'None of your ships can collect this debris.',
    noShip: 'You have no ship to send.',
    send: 'Send a ship',
    fitted: 'Junk collector',
    unfitted: 'No collector',
    here: 'On site. Open its controls to collect.',
    tonnes: (t) => `${en.mass(t)} T`,
    hit: (hp) => `−${en.hit(hp)} HP`,
    wear: (hp) => `−${en.hit(hp)} HP`,
    wreckage: (t, hp) => `${en.mass(t)} T · −${en.hit(hp)} HP each passage`,
    overhead: {
      landing: (hp) => `Debris overhead · Landing −${en.hit(hp)} HP`,
      takeoff: (hp) => `Debris overhead · Take-off −${en.hit(hp)} HP`,
    },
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
    pass: 'Chaque passage',
    stay: 'Chaque jour sur place',
    equipment: 'Équipement',
    collector: 'Collecteur de débris',
    noCollector: 'Aucun de vos vaisseaux ne peut collecter ces débris.',
    noShip: 'Vous n’avez aucun vaisseau à envoyer.',
    send: 'Envoyer un vaisseau',
    fitted: 'Collecteur de débris',
    unfitted: 'Sans collecteur',
    here: 'Sur place. Ouvrez ses commandes pour collecter.',
    tonnes: (t) => `${fr.mass(t)} T`,
    hit: (hp) => `−${fr.hit(hp)} PV`,
    wear: (hp) => `−${fr.hit(hp)} PV`,
    wreckage: (t, hp) => `${fr.mass(t)} T · −${fr.hit(hp)} PV par passage`,
    overhead: {
      landing: (hp) => `Débris au-dessus du port · Atterrissage −${fr.hit(hp)} PV`,
      takeoff: (hp) => `Débris au-dessus du port · Décollage −${fr.hit(hp)} PV`,
    },
    distance: (pc) => `${fr.pc(pc)} pc`,
    howTo: (cell) =>
      `Arrêtez-vous dans la même case de ${fr.mass(cell)} pc avec de la place en soute, puis collectez.`,
    where: (level) =>
      `Le collecteur se fabrique dans un atelier de niveau ${level} ou plus, sur un monde qui l’a débloqué. Installez-le sur un vaisseau remisé, puis rappelez-le au port.`,
  },
};

/** One vocabulary for the chart, the hold and the account of the loss. */
export const cargoWords = {
  en: {
    closed: 'Closed containers',
    inspect: 'Stop or hover here to inspect the field.',
    report: (ship: string) => ship + ' · Cargo left adrift',
    freeHold: 'Take cargo with any free hold. Only fragments need a collector.',
    boxesOnly: 'Take cargo with any free hold.',
    here: 'Choose a ship',
    room: 'Room in the hold',
    full: 'No room for this cargo.',
    choose: 'Choose what to take.',
    ceiling: 'Maximum (T)',
    most: 'All that fits',
    positive: 'Enter a positive amount or leave it blank.',
    take: 'Take cargo',
    load: 'Into the hold',
    gone: 'That cargo is gone. Choose again.',
    busy: 'Release the ship and its lines first.',
  },
  fr: {
    closed: 'Conteneurs fermés',
    inspect: 'Arrêtez-vous ou restez en survol ici pour examiner le champ.',
    report: (ship: string) => ship + ' · Cargaison laissée à la dérive',
    freeHold: 'Une place en soute suffit. Seuls les fragments demandent un collecteur.',
    boxesOnly: 'Une place en soute suffit pour prendre la cargaison.',
    here: 'Choisir un vaisseau',
    room: 'Place en soute',
    full: 'Pas de place pour cette cargaison.',
    choose: 'Choisissez quoi prendre.',
    ceiling: 'Maximum (T)',
    most: 'Tout ce qui tient',
    positive: 'Entrez une quantité positive ou laissez la case vide.',
    take: 'Prendre la cargaison',
    load: 'Vers la soute',
    gone: 'Cette cargaison a disparu. Choisissez à nouveau.',
    busy: 'Libérez d’abord le vaisseau et ses liaisons.',
  },
};
