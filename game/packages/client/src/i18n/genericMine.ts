/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O1-116 | docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 | docs/MANUAL_PLAN.md §10.181 */
/** @spec docs/BACKLOG.md#O1-115 | docs/DESIGN_SYSTEM_APP.md §14.204 | docs/MANUAL_PLAN.md §10.182 */
/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.157 | docs/MANUAL_PLAN.md §10.134 */
import { GENERIC_MINE, type Language } from '@atg/shared';
import type { PlanetBuilding } from '../api';
import { term } from './catalogue';

const nameEn = term('en', GENERIC_MINE.recipe);
const nameFr = term('fr', GENERIC_MINE.recipe);
const en = {
  name: nameEn,
  action: 'Convert the mine',
  review: 'Review conversion',
  title: nameEn + ' · permanent change',
  ordered: nameEn + ' · conversion ordered.',
  purpose: (count: number, each: string, total: string) =>
    `${count} basic materials × ${each} = ${total} per game day at full rate. No crystals.`,
  permanent: 'You can dismantle the mine later, but you cannot change it back. The deposits stay intact.',
  stop: 'The mine stops immediately. Its plot, level and run setting stay the same.',
  abandon: 'If you abandon the work, the original mine starts again with its deposit.',
  cancelWork: 'The original mine keeps its level, crew and deposit. It resumes work at its former setting.',
  compare: 'What changes',
  now: 'Today',
  after: 'After the work',
  perDay: 'Total per game day',
  assigned: 'Assigned crew',
  released: 'Free',
  left: 'Left in the deposit',
  trace: 'No deposit',
  free: (left: string) => `${left} · free`,
  basis: 'A fuller store slows all outputs together.',
  daily: 'Each game day',
  cost: 'Materials for the work',
  separator: 'Rotary separator',
  guide: {
    where: (level: number, action: string) =>
      `Open a level ${level} mine and choose “${action}”. Compare today’s output and the deposit left with what the new mine will give. Tick the box to confirm.`,
    trade: (count: number, each: string, all: string, rich: string) =>
      `A good deposit can give ${rich} of the same material. On a dry seam, consider the rotary separator. It collects all ${count} basic materials together, up to ${each} each and ${all} in total. It takes nothing from deposits, even where one still produces or has run dry. It never gives crystals.`,
    limit: 'Limit per planet, including work in progress',
    time: 'Base working time before reductions',
    paid: 'The mine stops as soon as you order. The work draws on the store as it goes. You can start with an empty store. Work waits for missing goods and continues when they arrive.',
    crew: (full: string) =>
      `Free adults shorten the work. A full construction crew takes ${full}. Move the slider before you confirm, or while the work runs. The price stays the same, so the stock gives up the materials faster.`,
    returns: (abandon: string, demolish: string) =>
      `Give up before the end to keep the original mine and its deposit and recover ${abandon} of the materials already taken. Once finished, the change is permanent. Dismantling returns ${demolish} of the whole investment, including the conversion.`,
    read: 'When work ends, the original crew becomes free and another mine can use the deposit. The new mine runs on its own. It keeps its plot, level and run setting. Check the daily total and each material under Production. Reducing the run setting or filling the store slows every outlet. Inside, follow the different seams and the gas pipes. The machinery moves, lights up and makes a sound while the mine produces.',
  },
};
const fr: typeof en = {
  name: nameFr,
  action: 'Transformer la mine',
  review: 'Examiner la transformation',
  title: nameFr + ' · transformation définitive',
  ordered: nameFr + ' · transformation commandée.',
  purpose: (count, each, total) =>
    `${count} matières de base × ${each} = ${total} par jour de jeu à plein régime. Aucun cristal.`,
  permanent: 'Vous pourrez démolir la mine, mais plus revenir en arrière. Les gisements restent intacts.',
  stop: 'La mine s’arrête immédiatement. Elle garde sa parcelle, son niveau et son réglage.',
  abandon: 'Si vous abandonnez les travaux, la mine initiale reprend avec son gisement.',
  cancelWork: 'La mine initiale garde son niveau, son équipe et son gisement. Elle reprend au réglage précédent.',
  compare: 'Ce qui change',
  now: 'Aujourd’hui',
  after: 'Après les travaux',
  perDay: 'Total par jour de jeu',
  assigned: 'Équipe affectée',
  released: 'Libre',
  left: 'Reste du gisement',
  trace: 'Aucun gisement',
  free: left => `${left} · libre`,
  basis: 'Quand le stock se remplit, toutes les sorties ralentissent ensemble.',
  daily: 'Chaque jour de jeu',
  cost: 'Matières pour les travaux',
  separator: 'Séparateur rotatif',
  guide: {
    where: (level, action) =>
      `Ouvrez une mine de niveau ${level} et choisissez « ${action} ». Comparez le débit actuel et les réserves du gisement à la production prévue. Cochez la case pour confirmer.`,
    trade: (count, each, all, rich) =>
      `Un bon filon peut fournir ${rich} de la même matière. Sur un filon épuisé, pensez au séparateur rotatif. Il recueille les ${count} matières de base à la fois, jusqu’à ${each} de chaque et ${all} au total. Il ne prélève rien sur les gisements, même là où un filon produit encore ou a déjà été épuisé. Il ne donne aucun cristal.`,
    limit: 'Limite par planète, travaux en cours compris',
    time: 'Durée de base avant les réductions',
    paid: 'La mine s’arrête dès la commande. Les travaux puisent dans le stock au fur et à mesure. Vous pouvez les lancer même si le stock est vide. Ils attendent les matières manquantes et reprennent à leur arrivée.',
    crew: full =>
      `Des adultes libres raccourcissent les travaux. Une équipe de chantier complète compte ${full}. Déplacez le curseur avant de confirmer, ou pendant les travaux. Le chantier consomme les mêmes quantités plus vite.`,
    returns: (abandon, demolish) =>
      `Si vous abandonnez en cours de route, vous gardez la mine initiale et son gisement et récupérez ${abandon} des matières déjà prises. Une fois les travaux finis, la transformation est définitive. La démolition rend ${demolish} de l’investissement total, transformation comprise.`,
    read: 'À la fin des travaux, l’équipe se libère et une autre mine peut exploiter le gisement. La nouvelle mine fonctionne seule. Elle garde sa parcelle, son niveau et son réglage. Consultez le total quotidien et le détail de chaque matière dans Production. Réduire le régime ou remplir le stock ralentit toutes les sorties. À l’intérieur, suivez les différentes veines et les conduites de gaz. Les machines bougent, s’éclairent et font du bruit tant que la mine produit.',
  },
};
export const mineWords = { en, fr };

export const siteName = (lang: Language, site: Pick<PlanetBuilding, 'key' | 'recipe' | 'works'>) =>
  site.recipe === GENERIC_MINE.recipe || site.works?.kind === 'generic' ? mineWords[lang].name : term(lang, site.key);
