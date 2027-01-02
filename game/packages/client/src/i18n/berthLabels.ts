/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.218 | docs/MANUAL_PLAN.md §10.196 */
/** @spec docs/BACKLOG.md#O2-37 | docs/BACKLOG.md#O3-5 | docs/FLIGHT.md §5 | docs/DIPLOMACY.md §4 | docs/DESIGN_SYSTEM_APP.md §14.104, §14.108 | docs/MANUAL_PLAN.md §10.87, §10.92 */
/** @spec docs/BACKLOG.md#O2-39 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/DESIGN_SYSTEM_APP.md §14.117 | docs/MANUAL_PLAN.md §10.98 */
/** @spec docs/BACKLOG.md#O6-49 | docs/DESIGN_SYSTEM_APP.md §14.104 | docs/MANUAL_PLAN.md §10.87 */
import type { SupplyLine } from '@atg/shared';

import { needsLabels } from './needsLabels';

const en = {
  yardExit: 'Leaving the yard',
  exits: {
    berth: 'A berth is free. The hull docks there, ready to crew.',
    vault: 'No free berth. The hull goes to a private place and waits there without crew or upkeep. Retrieve it when a berth is free.',
    deployment: 'The first departure is allowed from the yard, even without a berth of this size.',
    field: 'This hull needs no berth.',
    orbit: 'Assembled in orbit. It needs no berth.',
    none: 'No free berth and no free private place for this size. The yard refuses the order and takes nothing.',
  },
  hullWaiting: 'Hull finished. Waiting for a free berth or a private place.',
  berthWaiting: 'Ready, waiting for a free berth',
  nextBerths: 'Next berths',
  nextUpgrade: (level: number, size: string) => `Spaceport level ${level} adds berths for size ${size} hulls. This world can build it.`,
  openPort: 'Open the spaceport',
  supplies: 'Founding supplies',
  suppliesFrom: (world: string) => `Taken from ${world} at launch. They travel with the settlers and are lost with them.`,
  suppliesAboard: 'Aboard with the settlers. They become the first stock of the colony.',
  suppliesMissing: 'Founding supplies missing',
  suppliesUnknown: 'The stock of the departure world could not be read. The server checks it at launch.',
  suppliesReading: 'Reading the stock of the departure world…',
  suppliesElsewhere: 'No founding supplies aboard. They are only loaded when leaving one of your worlds. This expedition cannot found a colony.',
  suppliesPlan: 'Taken from this world when the expedition leaves for a wild one, or when its last residents board.',
  lastLoad: 'They board with the last residents and are lost with them.',
  lastShort: 'The stock is not sufficient. The settlers will board without founding supplies, and this expedition cannot found a colony.',
  lastUnready: (settlers: string) =>
    `Load a colonizer and at least ${settlers} settlers before the last boarding. Otherwise the ship leaves without founding supplies and cannot found a colony.`,
  need: 'Taken',
  stock: 'In stock',
  after: 'Left',
  missing: 'missing',
  shortfall: 'short, can wait',
  optionalNote: 'Without fuel cells, the Forged wait on standby.',
  fromPort: 'Founding supplies from port',
  goods: { food: 'Real meals', cells: 'Fuel cells', water: 'Water', oxygen: 'Oxygen' },
  homeLow: (world: string) => `Little stays on ${world} after this launch`,
  homeRunway: (good: string, amount: string, time: string) => `${good}: ${amount} left, empty in ${time}`,
  homeEmpty: (good: string) => `${good}: empty at launch`,
  homeFuel: (type: string) => `Fuel (${type})`,
  homeOpen: 'You can still launch.',
  storeAllied: 'Store at this ally',
  storeNeedsPort: 'No active spaceport here: a stored hull would have no berth to leave by. Build a spaceport first.',
  alliedPlace: 'A private room open to guests has a free place of this size. The crew returns to your hand. You can retrieve the ship later, even if the alliance ends.',
  alliedFull: 'No room open to guests has a free place of this size.',
  alliedSizes: (sizes: string) => `Free places · ${sizes}`,
  noPlace: 'Full',
};

const fr: typeof en = {
  yardExit: 'Sortie du chantier',
  exits: {
    berth: 'Un quai est libre. La coque y accoste, prête à recevoir son équipage.',
    vault: 'Aucun quai libre. La coque rejoint une place privée et y attend sans équipage ni entretien. Récupérez-la quand un quai se libère.',
    deployment: 'Le premier départ est permis depuis le chantier, même sans quai de cette taille.',
    field: 'Cette coque n’a pas besoin de quai.',
    orbit: 'Assemblée en orbite. Elle n’a pas besoin de quai.',
    none: 'Aucun quai ni place privée libre pour cette taille. Le chantier refuse la commande et ne prélève rien.',
  },
  hullWaiting: 'Coque terminée. En attente d’un quai libre ou d’une place privée.',
  berthWaiting: 'Prêt, en attente d’un quai libre',
  nextBerths: 'Prochains quais',
  nextUpgrade: (level, size) => `Le spatioport de niveau ${level} ajoute des quais pour les coques ${size}. Ce monde peut le construire.`,
  openPort: 'Ouvrir le spatioport',
  supplies: 'Provisions de fondation',
  suppliesFrom: (world) => `Prélevées sur ${world} au départ. Elles voyagent avec les colons et sont perdues avec eux.`,
  suppliesAboard: 'À bord avec les colons. Elles deviennent le premier stock de la colonie.',
  suppliesMissing: 'Provisions de fondation manquantes',
  suppliesUnknown: 'Le stock du monde de départ n’a pas pu être lu. Le serveur le vérifie au départ.',
  suppliesReading: 'Lecture du stock du monde de départ…',
  suppliesElsewhere: 'Aucune provision de fondation à bord. Elles se chargent seulement en quittant l’un de vos mondes. Cette expédition ne peut pas fonder de colonie.',
  suppliesPlan: 'Prélevées sur ce monde quand l’expédition part vers un monde sauvage, ou quand ses derniers habitants embarquent.',
  lastLoad: 'Elles embarquent avec les derniers habitants et sont perdues avec eux.',
  lastShort: 'Le stock ne suffit pas. Les colons embarqueront sans provisions de fondation, et cette expédition ne pourra pas fonder de colonie.',
  lastUnready: (settlers) =>
    `Chargez un colonisateur et au moins ${settlers} colons avant le dernier embarquement. Sinon, le vaisseau part sans provisions de fondation et ne pourra pas fonder de colonie.`,
  need: 'Prélevé',
  stock: 'En stock',
  after: 'Reste',
  missing: 'manquants',
  shortfall: 'en moins, non bloquant',
  optionalNote: 'Sans piles, les Forgés attendent en veille.',
  fromPort: 'Provisions de fondation depuis le port',
  goods: { food: 'Vrais repas', cells: 'Piles à combustible', water: 'Eau', oxygen: 'Oxygène' },
  homeLow: (world) => `Il reste peu sur ${world} après ce départ`,
  homeRunway: (good, amount, time) => `${good}\u00a0: ${amount}, vide dans ${time}`,
  homeEmpty: (good) => `${good}\u00a0: vide dès le départ`,
  homeFuel: (type) => `Carburant (${type})`,
  homeOpen: 'Le départ reste possible.',
  storeAllied: 'Remiser chez cet allié',
  storeNeedsPort: 'Aucun spatioport actif ici : une coque remisée n’aurait aucun quai pour ressortir. Construisez d’abord un spatioport.',
  alliedPlace: 'Une salle privée ouverte aux invités a une place libre de cette taille. L’équipage rejoint votre main. Vous pourrez récupérer le vaisseau plus tard, même si l’alliance prend fin.',
  alliedFull: 'Aucune salle ouverte aux invités n’a de place libre de cette taille.',
  alliedSizes: (sizes) => `Places libres · ${sizes}`,
  noPlace: 'Complet',
};

export const berthLabels = { en, fr };

/** One line of the departure check: what a hull takes from the port to found its world.
 * @spec docs/BACKLOG.md#O6-72 | docs/DESIGN_SYSTEM_APP.md §14.104 */
export function foundingLoad(lang: 'en' | 'fr', lines: readonly Pick<SupplyLine, 'key' | 'tons'>[]): string {
  const words = berthLabels[lang], locale = lang === 'fr' ? 'fr-FR' : 'en-US';
  // Every departure with living passengers also loads meals and oxygen.
  const coolant = !lines.some(line => line.key === 'food' || line.key === 'oxygen');
  return [words.fromPort, ...lines.map((line) =>
    `${coolant && line.key === 'water' ? needsLabels[lang].coolant : words.goods[line.key]} ${line.tons.toLocaleString(locale, { maximumFractionDigits: 2 })}\u00a0T`)].join(' · ');
}
