/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
import { mineWords } from './genericMine';
import type { Language } from './terms';

/** The blocks of a building panel in their one order: §14.196. */
export const PANEL_BLOCKS = [
  'works',
  'make', 'shift', 'power',
  'generic', 'forged', 'land', 'hulls', 'landing', 'gates', 'store', 'probes', 'climate', 'world', 'market', 'pool',
  'gear',
  'storage',
  'post', 'garrison',
  'effects', 'integrity',
  'change',
] as const;
export type PanelBlockId = (typeof PANEL_BLOCKS)[number];

/** The name of a block is a noun of one to three words. */
const names: Record<Language, Record<PanelBlockId, string>> = {
  en: {
    works: 'Works', make: 'Production', shift: 'Service crew', power: 'Power',
    generic: mineWords.en.name, forged: 'Forged', land: 'Plots', hulls: 'Hulls', landing: 'Landing', gates: 'Stargates',
    store: 'Stored goods', probes: 'Probes', climate: 'Climate', world: 'New world', market: 'Market offer', pool: 'Trading pool',
    gear: 'Gear fabrication', storage: 'Storage', post: 'Character', garrison: 'Garrison',
    effects: 'Effects', integrity: 'Integrity', change: 'Transformation',
  },
  fr: {
    works: 'Travaux', make: 'Production', shift: 'Équipe de service', power: 'Énergie',
    generic: mineWords.fr.name, forged: 'Forgés', land: 'Parcelles', hulls: 'Coques', landing: 'Accostage', gates: 'Portes stellaires',
    store: 'Réserve', probes: 'Sondes', climate: 'Climat', world: 'Nouveau monde', market: 'Offre du marché', pool: 'Fonds d’échange',
    gear: 'Fabrication d’équipement', storage: 'Stockage', post: 'Personnage', garrison: 'Garnison',
    effects: 'Effets', integrity: 'Intégrité', change: 'Transformation',
  },
};

export const panelWords = {
  en: {
    block: names.en,
    perDay: (amount: string) => amount + ' a day',
    free: (count: string) => count + ' free',
    vacant: 'Free',
    ends: 'Ends in',
    max: (level: string) => level + ' at most',
    lastLevel: 'This is the highest level.',
    gauge: 'Crew and output',
    crewShare: 'Crew',
    ofBest: (share: string) => share + ' of the best',
    output: 'Output',
    gaugeSaid: (crew: string, output: string) => 'crew ' + crew + ' of the best, output ' + output,
  },
  fr: {
    block: names.fr,
    perDay: (amount: string) => amount + ' par jour',
    free: (count: string) => count + ' libres',
    vacant: 'Libre',
    ends: 'Fin dans',
    max: (level: string) => level + ' au plus',
    lastLevel: 'C’est le niveau le plus haut.',
    gauge: 'Équipe et rendement',
    crewShare: 'Équipe',
    ofBest: (share: string) => share + ' de la meilleure',
    output: 'Rendement',
    gaugeSaid: (crew: string, output: string) => 'équipe à ' + crew + ' de la meilleure, rendement de ' + output,
  },
} satisfies Record<Language, object>;
