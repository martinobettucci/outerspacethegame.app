/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-36 | docs/DAT.md §14.157 | docs/DESIGN_GUIDE.md §4.1 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.161 | docs/MANUAL_PLAN.md §10.138 */
/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §3.2-v2/§5.1 | docs/MANUAL_PLAN.md §§5, 10.128 | docs/DESIGN_SYSTEM_APP.md §14.150 */
import { FOOD_VALUE } from '@atg/shared';
import type { L } from '../i18n/displayUnits';

/** The real meals in a tonne of staple rations, worth the same for both peoples. */
const staple = `${Math.round(FOOD_VALUE.food_1.human * 1000)}\u00a0kg`;

/** What the foods are worth and how a farm shares its work. The figures come
 * with the table and the facts of the chapter, read from the live rules. */
export const mealsCopy: Record<L, {
  table: string; food: string; paragraphs: string[]; farm: string[]; foodsByLevel: string;
}> = {
  en: {
    table: 'Real meals in one tonne',
    food: 'Food',
    paragraphs: [
      'Humans and Vess eat at the same table. A food feeds one people better than the other, so the game counts real meals: a tonne of staple rations holds ' + staple + ' of them. The Forged do not eat.',
      'Each people first eats the food that suits it best. Then the staple rations are shared, more of them going to the people that lacks more. Last, each people eats what the other leaves of its best food. A people starves only when a part of its real meals is missing, whatever the food in store.',
      'In Planet stats, Population gives for each people the real meals it receives and needs in a game day. Red marks a shortage. The alarm for food, births and every reserve in days count these real meals. Several foods can feed the same people, and the days left take them all into account.',
    ],
    farm: [
      'A farm grows one food at level 1, and one more at each level. The foods at work share its batches in equal parts, and each uses its own resources. The panel shows for each what goes in, what comes out, what is missing and whom it feeds best.',
      'When a resource runs out, the food that needs it stands still and the others take its share at once. It takes its share back when the resource returns. Stop and Start do the same by hand, for one food at a time, and take effect at once.',
      'Add a food fills a free place and starts at once. Change replaces a food. If the change takes time, only that food stops while the others keep working. The same food cannot take two places. A farm that loses a level loses its last food.',
    ],
    foodsByLevel: 'Foods of a farm, by level',
  },
  fr: {
    table: 'Vrais repas dans une tonne',
    food: 'Nourriture',
    paragraphs: [
      'Les Humains et les Vess mangent à la même table. Une nourriture convient mieux à un peuple qu’à l’autre. Le jeu compte donc de vrais repas : une tonne de rations de base en contient ' + staple + '. Les Forgés ne mangent pas.',
      'Chaque peuple mange d’abord la nourriture qui lui convient le mieux. Les rations de base sont ensuite partagées, avec une part plus grande pour le peuple qui manque le plus. Enfin, chacun mange ce que l’autre laisse de sa meilleure nourriture. Un peuple ne meurt de faim que s’il lui manque une part de ses vrais repas, quelle que soit la nourriture en stock.',
      'Dans le Bilan planétaire, Population donne les vrais repas reçus et nécessaires par peuple. Le rouge marque un manque. L’alerte de nourriture, les naissances et toutes les réserves en jours comptent ces vrais repas. Plusieurs nourritures peuvent nourrir un même peuple, et les jours restants tiennent compte de toutes.',
    ],
    farm: [
      'Une ferme cultive une nourriture au niveau 1, puis une de plus à chaque niveau. Les nourritures en service se partagent ses lots à parts égales, et chacune utilise ses propres ressources. Le panneau montre pour chacune ce qui entre, ce qui sort, ce qui manque et qui elle nourrit le mieux.',
      'Quand une ressource s’épuise, la nourriture qui en a besoin s’arrête et les autres prennent aussitôt sa part. Elle la reprend quand la ressource revient. Arrêter et Démarrer font de même à la main, pour une nourriture à la fois, avec un effet immédiat.',
      'Ajouter une nourriture occupe une place libre et démarre aussitôt. Changer remplace une nourriture. Si le changement prend du temps, elle seule s’arrête et les autres continuent. La même nourriture ne prend pas deux places. Une ferme qui perd un niveau perd sa dernière nourriture.',
    ],
    foodsByLevel: 'Nourritures d’une ferme, selon le niveau',
  },
};
