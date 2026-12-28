/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @spec docs/BACKLOG.md#O5-33 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.117, 14.129 | docs/MANUAL_PLAN.md §10.98 */
/** @spec docs/BACKLOG.md#O5-27 | docs/DAT.md §14.98 | docs/DESIGN_SYSTEM_APP.md §14.117 | docs/MANUAL_PLAN.md §10.98 */
/** @spec docs/BACKLOG.md#O2-39 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.117 | docs/MANUAL_PLAN.md §10.98 */
const en = {
  names: { human: 'Humans', forged: 'Forged', vess: 'Vess' },
  ages: { children: 'Children', actives: 'Working age', seniors: 'Seniors' },
  chassis: {
    service: 'In service', worn: 'Worn out',
    mixedService: 'Adults and Forged in service', mixedWorn: 'Seniors and worn Forged',
  },
  goods: { food: 'Food', water: 'Water', oxygen: 'Oxygen', cells: 'Fuel cells',
    coolant: 'Coolant water', parts: 'Silicon parts', silicon: 'Silicon', steel_l: 'Light steel', fuel_cells: 'Fuel cells' },
  workshop: 'Forged workshop',
  overhaulShare: (share: string) => `Overhauls take ${share} of the day’s work.`,
  workshopHint: 'Worn Forged are overhauled first, then new ones are built. Each day pays for the part done that day.',
  capacity: 'Work each day',
  waiting: 'Still to build',
  buildCost: 'One new Forged',
  overhaulCost: 'One overhaul',
  toBuild: 'Forged to build',
  order: 'Order',
  stopOrder: 'Cancel the rest',
  crew: {
    empty: (best: string) => `The workshop has no crew. It works best with ${best}.`,
    small: (crew: string, best: string) => `The crew of ${crew} is too small. The workshop works best with ${best}.`,
    large: (crew: string, best: string) => `The crew of ${crew} is too large. The workshop works best with ${best}.`,
  },
  hold: {
    room: 'This world is full.',
    stock: (good: string) => `Waiting for stock · ${good}.`,
  },
  travellers: 'Who travels',
  everyone: 'All peoples, in proportion',
  only: (people: string) => `${people} only`,
  mix: 'Residents by people',
};

const fr: typeof en = {
  names: { human: 'Humains', forged: 'Forgés', vess: 'Vess' },
  ages: { children: 'Enfants', actives: 'Actifs', seniors: 'Seniors' },
  chassis: {
    service: 'En service', worn: 'Usés',
    mixedService: 'Adultes et Forgés en service', mixedWorn: 'Seniors et Forgés usés',
  },
  goods: { food: 'Nourriture', water: 'Eau', oxygen: 'Oxygène', cells: 'Piles à combustible',
    coolant: 'Eau de refroidissement', parts: 'Pièces en silicium', silicon: 'Silicium', steel_l: 'Acier léger', fuel_cells: 'Piles à combustible' },
  workshop: 'Atelier des Forgés',
  overhaulShare: (share: string) => `Les révisions prennent ${share} du travail du jour.`,
  workshopHint: 'Les Forgés usés sont révisés d’abord, puis les nouveaux sont construits. Chaque jour paie la part réalisée ce jour-là.',
  capacity: 'Travail par jour',
  waiting: 'Restent à construire',
  buildCost: 'Un nouveau Forgé',
  overhaulCost: 'Une révision',
  toBuild: 'Forgés à construire',
  order: 'Commander',
  stopOrder: 'Annuler le reste',
  crew: {
    empty: (best: string) => `L’atelier n’a pas d’équipe. Il travaille au mieux avec ${best}.`,
    small: (crew: string, best: string) => `L’équipe de ${crew} est trop petite. L’atelier travaille au mieux avec ${best}.`,
    large: (crew: string, best: string) => `L’équipe de ${crew} est trop nombreuse. L’atelier travaille au mieux avec ${best}.`,
  },
  hold: {
    room: 'Ce monde est plein.',
    stock: (good) => `En attente de stock · ${good}.`,
  },
  travellers: 'Qui voyage',
  everyone: 'Tous les peuples, en proportion',
  only: (people) => `${people} seulement`,
  mix: 'Habitants par peuple',
};

export const peopleLabels = { en, fr };
