/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/MANUAL_PLAN.md §§5, 10.160 */
import { buildHours, ARTIFICIAL_LAND, DEMOLISH_HOURS, DEMOLISH_REFUND_RATIO, LAND_LEVEL_BY_SIZE, LAND_RESTART_HOURS, LAND_UPKEEP_CELLS, localeFor } from '@atg/shared';
import type { Language } from '../i18n/terms';

const number = (n: number, lang: Language) => n.toLocaleString(localeFor(lang), { maximumFractionDigits: 2 });
const hours = [1, 2, 3].map((level) => buildHours(ARTIFICIAL_LAND, level));
const { s, m, l } = LAND_LEVEL_BY_SIZE;

/** Every figure is read from the rules. */
export const landCopy = {
  en: {
    land: [
      `Artificial land is a platform on piles beside the shore, tied to the main land by a bridge. A world has one at most and it takes no plot. Each level opens one more plot. A small world stops at level ${s}, a medium one at ${m} and a large one at ${l}. Worlds with a poison climate and artificial worlds cannot have any.`,
      `Its levels take ${hours.map((h) => number(h, 'en')).join(', then ')} game hours without a crew. Goods are taken as the works advance, as for any building. The plots already open keep working while a level is built.`,
      'Its plots are marked A1, A2 and A3. Pick them on the map, in the list of plots or with the keyboard, like the others. They hold any building except mines and crystal extractors, which need natural ground.',
      `The structure uses ${number(LAND_UPKEEP_CELLS, 'en')} fuel cells a game day for each open plot, even an empty one. Its panel shows the cells used, the store and the time left before they run out. Nobody has to work there.`,
      `When the cells run out, its lights go out and the buildings on its plots stop. They keep their goods and their teams. They start again on their own once the store holds ${number(LAND_RESTART_HOURS, 'en')} game hour of upkeep. An alert stays in the works list until then.`,
      `Dismantling removes one level at a time and gives back ${number(DEMOLISH_REFUND_RATIO * 100, 'en')}% of its materials. The last plot must be empty. It closes at once and the works take ${DEMOLISH_HOURS} game hours. The review names the plot that goes and the cells used afterwards.`,
      'Select the structure and open Machinery to see its jacks, ballast pumps and cell cabinets. Everything there stops without power.',
    ],
    schemas: [
      'A printed plan carries a level: L1, L2 or L3. This is the highest level that its world of origin can give the design. Read the level in the name, in the market, in the store and in the hold.',
      'A world can read a plan even if its DNA lacks the design. It then builds it on artificial land only, and never above the level of the plan. A better plan raises that limit. The technologies that the design asks for are still needed, and their plans can be read too.',
      'A mine, a crystal extractor or a structure that takes no plot stays out of reach of a world whose DNA lacks it. Its plan can still be read as a step towards another design.',
      'Before you buy or read a plan at your own port, the screen says where the design can go, how many artificial plots are free and what the plan would teach. The plan that is read is used up.',
    ],
  },
  fr: {
    land: [
      `La terre artificielle est une plateforme sur pieux au bord du rivage, reliée à la terre principale par une passerelle. Un monde en a une seule et elle ne prend aucune parcelle. Chaque niveau ouvre une parcelle de plus. Un petit monde s’arrête au niveau ${s}, un moyen au niveau ${m} et un grand au niveau ${l}. Les mondes toxiques et les mondes artificiels ne peuvent pas en avoir.`,
      `Ses niveaux demandent ${hours.map((h) => number(h, 'fr')).join(', puis ')} heures de jeu sans ouvriers. Les matières sont prises au fil des travaux, comme pour tout bâtiment. Les parcelles déjà ouvertes continuent de servir pendant qu’un niveau se construit.`,
      'Ses parcelles sont marquées A1, A2 et A3. Choisissez-les sur la carte, dans la liste des parcelles ou au clavier, comme les autres. Elles reçoivent tous les bâtiments, sauf les mines et les extracteurs de cristaux, qui ont besoin d’un sol naturel.',
      `La structure consomme ${number(LAND_UPKEEP_CELLS, 'fr')} piles par jour de jeu pour chaque parcelle ouverte, même vide. Son panneau montre les piles consommées, le stock et le temps qui reste avant la fin des piles. Personne n’a besoin d’y travailler.`,
      `Quand les piles manquent, ses lumières s’éteignent et les bâtiments de ses parcelles s’arrêtent. Ils gardent leurs biens et leurs équipes. Ils repartent seuls dès que le stock contient ${number(LAND_RESTART_HOURS, 'fr')} heure de jeu d’entretien. Jusque-là, une alerte reste dans la liste des travaux.`,
      `Le démontage retire un niveau à la fois et rend ${number(DEMOLISH_REFUND_RATIO * 100, 'fr')}\u00a0% de ses matières. La dernière parcelle doit être vide. Elle ferme aussitôt et les travaux durent ${DEMOLISH_HOURS} heures de jeu. Le récapitulatif nomme la parcelle qui part et les piles consommées ensuite.`,
      'Sélectionnez la structure et ouvrez Machines pour voir ses vérins, ses pompes de ballast et ses armoires de piles. Tout s’y arrête sans énergie.',
    ],
    schemas: [
      'Un plan imprimé porte un niveau\u00a0: N1, N2 ou N3. C’est le niveau le plus haut que son monde d’origine peut donner à ce modèle. Ce niveau se lit dans son nom, au marché, en stock et en soute.',
      'Un monde peut lire un plan même si son ADN n’a pas ce modèle. Il le construit alors seulement sur une terre artificielle, et jamais au-delà du niveau du plan. Un meilleur plan relève cette limite. Les technologies demandées par le modèle restent nécessaires, et leurs plans se lisent aussi.',
      'Une mine, un extracteur de cristaux ou une structure sans parcelle reste hors de portée d’un monde dont l’ADN ne l’a pas. Son plan peut quand même être lu comme étape vers un autre modèle.',
      'Avant d’acheter ou de lire un plan dans votre port, l’écran dit où ce modèle peut aller, combien de parcelles artificielles sont libres et ce que le plan apprendrait. Le plan lu est consommé.',
    ],
  },
} as const;
