/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O2-60 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.217 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.228 | docs/MANUAL_PLAN.md §10.206 */
/** @spec docs/BACKLOG.md#O1-108 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** The words of the Work and Industry tabs of Planet stats. */
import type { Employer, Hold } from '../components/serviceLevel';

export type Cause = Exclude<Hold, `input:${string}`>;
const en = {
  adults: 'What the adults do',
  parts: { posts: 'In buildings', standby: 'On standby', works: 'Construction crews',
    training: 'In training', free: 'Free' },
  waiting: (n: string) => `${n} waiting for goods`,
  idle: 'Free (too many)',
  asleep: (n: string) => `On standby · ${n}`,
  working: 'At work',
  where: 'Where they work',
  employers: { extraction: 'Extraction', food: 'Food and water', industry: 'Industry', energy: 'Energy', services: 'Services',
    defense: 'Defense', sites: 'Construction sites' } satisfies Record<Employer | 'sites', string>,
  ahead: 'Workers to come',
  aheadIf: 'Adults expected if supplies, housing and crews stay as they are.',
  filled: 'Posts filled today',
  best: 'Posts with the best crews',
  spare: (n: string) => `${n} to spare`,
  short: (n: string) => `${n} short`,
  just: 'Just enough',
  adultsAt: 'Adults', against: 'Against the best crews',
  buildings: 'Buildings',
  none: 'No building on this world.',
  columns: { takes: 'Takes a day', gives: 'Gives a day', crew: 'Crew / best', level: 'Service level' },
  basics: (n: number) => `${n} basic materials`,
  hold: { crew: 'Crew', rate: 'Run rate', paused: 'Stopped by you', slowing: 'Store nearly full', full: 'Store full', energy: 'Energy',
    damage: 'Damage', repair: 'Under repair', weather: 'Weather', deposit: 'Deposit empty' } satisfies Record<Cause, string>,
  gives: { docks: 'Docks', ships: 'Stored ships', starts: 'Probe starts', slots: 'Trades', plots: 'Plots', casino: 'House winnings', faction_hq: 'Faction seat' },
};
const fr: typeof en = {
  adults: 'Ce que font les adultes',
  parts: { posts: 'Dans les bâtiments', standby: 'En veille', works: 'Équipes de chantier',
    training: 'En formation', free: 'Libres' },
  waiting: (n) => `dont ${n} en attente de matières`,
  idle: 'Libres (trop nombreux)',
  asleep: (n) => `En veille · ${n}`,
  working: 'Au travail',
  where: 'Où ils travaillent',
  employers: { extraction: 'Extraction', food: 'Vivres et eau', industry: 'Industrie', energy: 'Énergie', services: 'Services',
    defense: 'Défense', sites: 'Chantiers' },
  ahead: 'Les travailleurs à venir',
  aheadIf: 'Adultes attendus si le ravitaillement, les logements et les équipes ne changent pas.',
  filled: 'Postes occupés aujourd’hui',
  best: 'Postes avec les meilleures équipes',
  spare: (n) => `${n} en trop`,
  short: (n) => `manque ${n}`,
  just: 'Juste assez',
  adultsAt: 'Adultes', against: 'Face aux meilleures équipes',
  buildings: 'Bâtiments',
  none: 'Aucun bâtiment sur ce monde.',
  columns: { takes: 'Prend par jour', gives: 'Donne par jour', crew: 'Équipe / idéale', level: 'Niveau de service' },
  basics: (n) => `${n} matières de base`,
  hold: { crew: 'Équipe', rate: 'Régime', paused: 'Arrêté par vous', slowing: 'Stock presque plein', full: 'Stock plein', energy: 'Énergie',
    damage: 'Dégâts', repair: 'En réparation', weather: 'Météo', deposit: 'Gisement épuisé' },
  gives: { docks: 'Quais', ships: 'Vaisseaux rangés', starts: 'Départs de sondes', slots: 'Échanges', plots: 'Parcelles', casino: 'Gains de la maison', faction_hq: 'Siège de faction' },
};
export const workLabels = { en, fr };
