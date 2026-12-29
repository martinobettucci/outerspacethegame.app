/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 | docs/MANUAL_PLAN.md §10.177 */
import type { Language } from './terms';

export const stockUseLabels = {
  en: {
    block: 'Can be spent', none: 'Nothing here takes it.', close: 'Close', short: 'Not enough in store',
    perDay: '/day', perShot: '/shot',
    groups: { build: 'Build', level: 'Level up', make: 'Make', print: 'Print a plan', unlock: 'Unlock', production: 'Use in production', feed: 'Feed or train', sell: 'Trade' },
    gateOwn: 'Gate to your world', gateGuest: 'Gate to another captain', gateFrom: (name: string) => `Gate from ${name}`,
    habitatHull: 'Habitat hull', habitatLoad: 'Habitat stores', repair: 'Repair', fit: 'Fit', probe: 'Probe',
    forged: 'New Forged', overhaul: 'Overhaul', charter: 'Charter', training: 'Training', provisions: 'Supplies', refuel: 'Fuel',
    ammunition: 'Ammunition', course: 'Course', marketOffer: 'Market offer', pool: 'Trading pool',
    hospitality: 'Hospitality', offerFrom: (name: string) => `Offer from ${name}`, buyer: 'a visitor',
    auction: 'Auction', bourse: 'Exchange', recruit: 'Recruit',
  },
  fr: {
    block: 'Peut être dépensé', none: 'Rien ici ne l’utilise.', close: 'Fermer', short: 'Stock insuffisant',
    perDay: '/jour', perShot: '/tir',
    groups: { build: 'Construire', level: 'Monter de niveau', make: 'Fabriquer', print: 'Imprimer un plan', unlock: 'Débloquer', production: 'Employer en production', feed: 'Nourrir ou former', sell: 'Échanger' },
    gateOwn: 'Porte vers un de vos mondes', gateGuest: 'Porte vers un autre capitaine', gateFrom: (name: string) => `Porte depuis ${name}`,
    habitatHull: 'Coque d’habitat', habitatLoad: 'Vivres de l’habitat', repair: 'Réparer', fit: 'Monter', probe: 'Sonde',
    forged: 'Nouveaux Forgés', overhaul: 'Révision', charter: 'Charte', training: 'Formation', provisions: 'Vivres', refuel: 'Carburant',
    ammunition: 'Munitions', course: 'Cap', marketOffer: 'Offre du marché', pool: 'Réserve d’échange',
    hospitality: 'Hospitalité', offerFrom: (name: string) => `Offre de ${name}`, buyer: 'un visiteur',
    auction: 'Enchère', bourse: 'Bourse', recruit: 'Recrue',
  },
} satisfies Record<Language, unknown>;
