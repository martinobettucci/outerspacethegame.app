/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 | docs/MANUAL_PLAN.md §10.181 */
/** @spec docs/BACKLOG.md#O1-115 | docs/DESIGN_SYSTEM_APP.md §14.204 | docs/MANUAL_PLAN.md §10.182 */
/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.157, 14.174 | docs/MANUAL_PLAN.md §§10.134, 10.152 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.157 | docs/MANUAL_PLAN.md §10.134 */
import { GENERIC_MINE, type Language } from '@atg/shared';
import type { PlanetBuilding } from '../api';
import { term } from './catalogue';

const en = {
  name: 'Generic mine',
  action: 'Convert the mine',
  review: 'Make this a generic mine',
  title: 'Generic mine · permanent change',
  ordered: 'Conversion to a generic mine ordered.',
  purpose: (count: number, each: string, total: string) =>
    `Gather all ${count} basic materials together, up to ${each} of each per game day (${total} in all). The deposits stay intact. No crystals.`,
  permanent: 'Once the work ends, this change is permanent. You can dismantle the mine, but you cannot change it back.',
  stop: 'The mine stops immediately. It keeps its plot, level, crew and run setting. Its former deposit is free for another mine only when the work ends.',
  abandon: 'If you abandon the work, the original mine starts again with its deposit. Half of what the work has taken comes back.',
  cancelWork: 'The original mine keeps its level, crew and deposit. It resumes work at its former setting.',
  compare: 'What changes',
  now: 'Today',
  after: 'After the work',
  good: 'Material',
  all: (count: number) => `All ${count} basic materials`,
  perDay: 'Total per game day',
  best: (crew: string) => `Recommended crew: ${crew}`,
  present: 'At work',
  left: 'Left in the deposit',
  trace: 'No deposit',
  free: (left: string) => `${left} · free`,
  basis: (run: string) => `Both columns use the same assignments, run setting (${run}) and stock. The number at work can change if supplies wake the Forged. A fuller store slows all outputs together.`,
  daily: 'Each game day',
  rule: (crew: string) =>
    `The separator needs the same crew as a level ${GENERIC_MINE.level} mine. Aim for ${crew} workers here. Without a crew it stops. Too few or too many workers slow every outlet.`,
  confirm: 'Confirm the permanent change',
  type: (world: string) => `Type the name of the world exactly as shown, “${world}”.`,
  mismatch: 'The name does not match.',
  cost: 'Materials for the work',
  separator: 'Rotary separator',
  guide: {
    where: (level: number, action: string) =>
      `Open a level ${level} mine and choose “${action}”. Compare today’s output and the deposit left with what the new mine will give. Type the name of the world to confirm.`,
    trade: (count: number, each: string, all: string, rich: string) =>
      `A good deposit can give ${rich} of the same material. On a dry seam, consider the rotary separator. It collects all ${count} basic materials together, up to ${each} each and ${all} in total. It takes nothing from deposits, even where one still produces or has run dry. It never gives crystals.`,
    limit: 'Limit per planet, including work in progress',
    time: 'Base working time before reductions',
    paid: 'The mine stops as soon as you order. The work draws on the store as it goes. You can start with an empty store. Work waits for missing goods and continues when they arrive.',
    crew: (full: string) =>
      `Free adults shorten the work. Full crew: ${full}. Move the slider before you confirm, or while the work runs. The price stays the same, so the stock gives up the materials faster.`,
    returns: (abandon: string, demolish: string) =>
      `Give up before the end to keep the original mine and its deposit and recover ${abandon} of the materials already taken. Once finished, the change is permanent. Dismantling returns ${demolish} of the whole investment, including the conversion.`,
    read: 'The plot, level, crew and setting stay the same. If nobody is at work, select the alert on the planet to reach Workforce. Check the forecast and choose Apply. The old deposit becomes free when work ends. The run setting and a full store slow all outputs together. Compare the daily total in the team forecast. The panel of the mine gives each material. Inside, each rock face is another seam and each gallery has its gas pipe.',
  },
};
const fr: typeof en = {
  name: 'Mine générique',
  action: 'Transformer la mine',
  review: 'Transformer en mine générique',
  title: 'Mine générique · transformation définitive',
  ordered: 'Transformation en mine générique commandée.',
  purpose: (count, each, total) =>
    `Recueillez les ${count} matières de base à la fois, jusqu’à ${each} de chaque par jour de jeu (${total} au total). Les gisements restent intacts. Aucun cristal.`,
  permanent: 'Une fois les travaux terminés, la transformation est définitive. Vous pourrez démolir la mine, mais plus revenir en arrière.',
  stop: 'La mine s’arrête immédiatement. Elle garde sa parcelle, son niveau, son équipe et son réglage. Son ancien gisement se libère pour une autre mine à la fin des travaux.',
  abandon: 'Si vous abandonnez les travaux, la mine initiale reprend avec son gisement. Vous récupérez la moitié des matières déjà prises.',
  cancelWork: 'La mine initiale garde son niveau, son équipe et son gisement. Elle reprend au réglage précédent.',
  compare: 'Ce qui change',
  now: 'Aujourd’hui',
  after: 'Après les travaux',
  good: 'Matière',
  all: count => `Les ${count} matières de base`,
  perDay: 'Total par jour de jeu',
  best: crew => `Équipe conseillée\u00a0: ${crew}`,
  present: 'Au travail',
  left: 'Reste du gisement',
  trace: 'Aucun gisement',
  free: left => `${left} · libre`,
  basis: run => `Les deux colonnes conservent les mêmes affectations, le régime actuel (${run}) et le même stock. Les présences peuvent changer si les nouvelles ressources réveillent des Forgés. Quand le stock se remplit, toutes les sorties ralentissent ensemble.`,
  daily: 'Chaque jour de jeu',
  rule: crew =>
    `Le séparateur demande la même équipe qu’une mine de niveau ${GENERIC_MINE.level}. Visez ${crew} personnes au travail. Sans équipe, il s’arrête. Trop ou trop peu de personnel ralentit toutes les sorties.`,
  confirm: 'Confirmer la transformation définitive',
  type: world => `Recopiez le nom exact du monde « ${world} ».`,
  mismatch: 'Le nom ne correspond pas.',
  cost: 'Matières pour les travaux',
  separator: 'Séparateur rotatif',
  guide: {
    where: (level, action) =>
      `Ouvrez une mine de niveau ${level} et choisissez « ${action} ». Comparez le débit actuel et les réserves du gisement à la production prévue. Recopiez le nom du monde pour confirmer.`,
    trade: (count, each, all, rich) =>
      `Un bon filon peut fournir ${rich} de la même matière. Sur un filon épuisé, pensez au séparateur rotatif. Il recueille les ${count} matières de base à la fois, jusqu’à ${each} de chaque et ${all} au total. Il ne prélève rien sur les gisements, même là où un filon produit encore ou a déjà été épuisé. Il ne donne aucun cristal.`,
    limit: 'Limite par planète, travaux en cours compris',
    time: 'Durée de base avant les réductions',
    paid: 'La mine s’arrête dès la commande. Les travaux puisent dans le stock au fur et à mesure. Vous pouvez les lancer même si le stock est vide. Ils attendent les matières manquantes et reprennent à leur arrivée.',
    crew: full =>
      `Des adultes libres raccourcissent les travaux. Équipe complète : ${full}. Déplacez le curseur avant de confirmer, ou pendant les travaux. Le prix reste le même : le stock cède les matières plus vite.`,
    returns: (abandon, demolish) =>
      `Si vous abandonnez en cours de route, vous gardez la mine initiale et son gisement et récupérez ${abandon} des matières déjà prises. Une fois les travaux finis, la transformation est définitive. La démolition rend ${demolish} de l’investissement total, transformation comprise.`,
    read: 'La parcelle, le niveau, l’équipe et le réglage restent les mêmes. Si personne ne travaille, sélectionnez l’alerte sur la planète pour régler le personnel. Vérifiez la prévision puis choisissez Appliquer. L’ancien gisement se libère à la fin des travaux. Le réglage et le remplissage du stock freinent toutes les sorties ensemble. Comparez le total du jour dans la prévision d’équipe. Le panneau de la mine donne chaque matière. À l’intérieur, chaque front de taille montre une autre veine et chaque galerie a sa conduite de gaz.',
  },
};
export const mineWords = { en, fr };

export const siteName = (lang: Language, site: Pick<PlanetBuilding, 'key' | 'recipe' | 'works'>) =>
  site.recipe === GENERIC_MINE.recipe || site.works?.kind === 'generic' ? mineWords[lang].name : term(lang, site.key);
