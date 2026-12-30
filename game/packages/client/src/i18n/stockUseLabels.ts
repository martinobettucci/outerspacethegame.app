/** @spec docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 | docs/MANUAL_PLAN.md §10.177 */
import type { Language } from './terms';

export const stockUseLabels = {
  en: {
    sources: 'Where to get it', noSource: 'No known source.', locked: 'Locked',
    sourceGroups: { produce: 'Produce here', build: 'Build', ship: 'On a ship', recover: 'Recover', trade: 'Trade', locked: 'Not open yet' },
    unlock: 'Unlock first', noPlot: 'No free plot', missingHost: 'Building needed', storeFull: 'Store full',
    level: (mark: string) => mark + ' required', government: 'Governance conflict',
    retool: 'Retool', make: 'Make', unload: 'Unload', disassemble: 'Disassemble', recycle: 'Recycle Forged',
    debris: 'Debris field', reverse: 'Reverse', buy: 'Market purchase',
    guide: (key: string, groups: string) =>
      `Choose “${key}” to find a source under ${groups}. “Up to” gives what the building can produce in a day at full pace. Press a picture to go to the source. A lock tells you what is missing. The locked tile opens its file or the building panel if a higher level is needed. A press orders nothing. Escape returns to the stock window.`,
    block: 'Can be spent', none: 'Nothing here takes it.', close: 'Close', short: 'Not enough in store',
    perDay: '/day', perShot: '/shot', upTo: (reading: string) => 'up to ' + reading,
    groups: { build: 'Build', level: 'Level up', make: 'Make', print: 'Print a plan', unlock: 'Unlock', production: 'Use in production', feed: 'Feed or train', sell: 'Trade' },
    gateOwn: 'Gate to your world', gateGuest: 'Gate to another captain', gateFrom: (name: string) => `Gate from ${name}`,
    habitatHull: 'Habitat hull', habitatLoad: 'Habitat stores', repair: 'Repair', fit: 'Fit', probe: 'Probe',
    forged: 'New Forged', overhaul: 'Overhaul', charter: 'Charter', training: 'Training', provisions: 'Supplies', refuel: 'Fuel',
    ammunition: 'Ammunition', course: 'Course', marketOffer: 'Market offer', pool: 'Trading pool',
    hospitality: 'Hospitality', offerFrom: (name: string) => `Offer from ${name}`, buyer: 'a visitor',
    auction: 'Auction', bourse: 'Exchange', recruit: 'Recruit',
  },
  fr: {
    sources: 'Où en trouver', noSource: 'Aucune source connue.', locked: 'Verrouillé',
    sourceGroups: { produce: 'Produire ici', build: 'Construire', ship: 'À bord', recover: 'Récupérer', trade: 'Échanger', locked: 'Pas encore accessible' },
    unlock: 'À débloquer', noPlot: 'Aucune case libre', missingHost: 'Bâtiment requis', storeFull: 'Entrepôt plein',
    level: (mark: string) => mark + ' requis', government: 'Gouvernement incompatible',
    retool: 'Changer de production', make: 'Fabriquer', unload: 'Décharger', disassemble: 'Démonter', recycle: 'Recycler des Forgés',
    debris: 'Champ de débris', reverse: 'Sens inverse', buy: 'Achat au marché',
    guide: (key: string, groups: string) =>
      `« ${key} » regroupe les sources dans les rubriques ${groups}. « Jusqu’à » donne ce que le bâtiment peut produire en un jour à plein régime. Appuyez sur une image pour rejoindre la source. Un cadenas indique ce qui manque. L’image verrouillée ouvre la fiche correspondante ou le panneau du bâtiment si son niveau est trop bas. Un appui ne commande rien. Échap vous ramène au stock.`,
    block: 'Peut être dépensé', none: 'Rien ici ne l’utilise.', close: 'Fermer', short: 'Stock insuffisant',
    perDay: '/jour', perShot: '/tir', upTo: (reading: string) => 'jusqu’à ' + reading,
    groups: { build: 'Construire', level: 'Monter de niveau', make: 'Fabriquer', print: 'Imprimer un plan', unlock: 'Débloquer', production: 'Employer en production', feed: 'Nourrir ou former', sell: 'Échanger' },
    gateOwn: 'Porte vers un de vos mondes', gateGuest: 'Porte vers un autre capitaine', gateFrom: (name: string) => `Porte depuis ${name}`,
    habitatHull: 'Coque d’habitat', habitatLoad: 'Vivres de l’habitat', repair: 'Réparer', fit: 'Monter', probe: 'Sonde',
    forged: 'Nouveaux Forgés', overhaul: 'Révision', charter: 'Charte', training: 'Formation', provisions: 'Vivres', refuel: 'Carburant',
    ammunition: 'Munitions', course: 'Cap', marketOffer: 'Offre du marché', pool: 'Réserve d’échange',
    hospitality: 'Hospitalité', offerFrom: (name: string) => `Offre de ${name}`, buyer: 'un visiteur',
    auction: 'Enchère', bourse: 'Bourse', recruit: 'Recrue',
  },
} satisfies Record<Language, unknown>;
