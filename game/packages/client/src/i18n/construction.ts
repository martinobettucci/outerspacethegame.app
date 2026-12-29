/** @spec docs/BACKLOG.md#O5-46 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.194 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.198 | docs/MANUAL_PLAN.md §10.176 */
/** @spec docs/BACKLOG.md#O5-42 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.190 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @spec docs/BACKLOG.md#O1-108 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
import { PREFABRICATION, PREFABRICATION_SAVING } from '@atg/shared';
import { percentText } from './tradeLabels';
import type { Language } from './terms';

const en = {
  normal: 'Normal duration',
  result: 'With this crew',
  minimum: (limit: string) => `Minimum reached. Works take at least ${limit} of the normal time.`,
  crew: 'Construction crew',
  crewRule: 'Workers take no other job. They are free when the works end.',
  noHands: 'All adults are occupied. Free some from a building or another site first.',
  lines: {
    agreed: 'Agreed when work began', industry: 'Industrial government', engineer: 'Engineer at this post',
    workers: 'Construction crew', trade: 'Engineers by trade', study: 'Prefabrication',
  },
  price: 'Each saving applies to the time left by the previous one. The same goods leave the store faster.',
  savings: 'Each saving applies to the time left by the previous one.',
  hints: 'What could shorten the works',
  add: (more: string, gain: string) => `Send up to ${more} more adults to save another ${gain}.`,
  governor: (gain: string) => `Appoint another industrial governor before you order to save another ${gain}.`,
  specialist: 'Before you order, appoint a more skilled engineer as governor or bring one to the docks on your ship. Only the best one counts.',
  train: 'Train more engineers in Population to help the crew work faster.',
  withTrade: 'The engineers on this world help as soon as you send workers.',
  study: (name: string, gain: string) => `Study ${name} here for a total saving of ${gain} from that research.`,
  effect: (gain: string) => `Shortens constructions, level upgrades and retools on this world by ${gain} in total, including works already under way. The price stays the same.`,
  applies: (name: string, world: string) => `${name} takes effect at once on ${world}. There is nothing to place or make.`,
  posted: (count: string) => `${count} adults on site.`,
  fewer: (actual: string, wanted: string) => `Only ${actual} of the ${wanted} adults you sent are still here. The work can continue, but it may take longer.`,
  waitNotice: 'Waiting for goods',
  waiting: 'The workers stay on site while they wait. Set the crew to zero to call them back.',
  remaining: 'Work left at this pace',
  apply: 'Change the crew',
  recall: 'Call the workers back',
  kept: 'What is built and paid stays.',
  keptWork: 'Work already done stays.',
  suspend: 'Suspend works',
  resume: 'Resume works',
  suspended: 'Suspended by you',
  paused: (back: string) => 'No workers or goods are used.' + (back && ` ${back} workers return when you resume.`),
  level: 'The building stays closed.',
};
const fr: typeof en = {
  normal: 'Durée normale',
  result: 'Avec cette équipe',
  minimum: limit => `Minimum atteint. Les travaux durent au moins ${limit} du temps normal.`,
  crew: 'Équipe de chantier',
  crewRule: 'Les ouvriers n’occupent aucun autre poste. Ils sont libres à la fin des travaux.',
  noHands: 'Tous les adultes sont occupés. Libérez des postes dans un bâtiment ou sur un autre chantier.',
  lines: {
    agreed: 'Durée convenue au départ', industry: 'Gouvernement industriel', engineer: 'Spécialiste technique en poste',
    workers: 'Équipe de chantier', trade: 'Ingénieurs de métier', study: 'Préfabrication',
  },
  price: 'Chaque réduction s’applique au temps restant après la précédente. Le chantier prend les mêmes quantités plus vite.',
  savings: 'Chaque réduction s’applique au temps restant après la précédente.',
  hints: 'Comment raccourcir les travaux',
  add: (more, gain) => `Envoyez jusqu’à ${more} adultes de plus pour gagner encore ${gain}.`,
  governor: gain => `Nommez un autre gouverneur industriel avant la commande pour gagner encore ${gain}.`,
  specialist: 'Un meilleur ingénieur au gouvernement ou à bord de l’un de vos vaisseaux à quai peut raccourcir les travaux. Seul le meilleur en poste au moment de la commande compte.',
  train: 'Formez plus d’ingénieurs dans Population pour aider les ouvriers à travailler plus vite.',
  withTrade: 'Les ingénieurs de ce monde aident dès que vous envoyez des ouvriers.',
  study: (name, gain) => `Étudiez ${name} ici pour atteindre une réduction totale de ${gain} grâce à cette recherche.`,
  effect: gain => `Réduit de ${gain} au total la durée des constructions, des montées de niveau et des changements d’outillage sur ce monde, même en cours. Le prix reste le même.`,
  applies: (name, world) => `${name} s’applique aussitôt sur ${world}. Vous n’avez rien à placer ni à fabriquer.`,
  posted: count => `${count} adultes sur place.`,
  fewer: (actual, wanted) => `Il reste ${actual} des ${wanted} adultes envoyés. Les travaux peuvent continuer et prendre plus de temps.`,
  waitNotice: 'En attente de matières',
  waiting: 'Les ouvriers restent sur le chantier en attendant les matières. Ramenez l’effectif à zéro pour les rappeler.',
  remaining: 'Travail restant à ce rythme',
  apply: 'Changer l’équipe',
  recall: 'Rappeler les ouvriers',
  kept: 'Les travaux réalisés et les matières déjà payées sont conservés.',
  keptWork: 'Le travail déjà fait est conservé.',
  suspend: 'Suspendre les travaux',
  resume: 'Reprendre les travaux',
  suspended: 'Suspendu par vous',
  paused: back => 'Aucun ouvrier mobilisé, aucune matière prise.' + (back && ` ${back} ouvriers reviennent à la reprise.`),
  level: 'Le bâtiment reste fermé.',
};
export const crewWords = { en, fr };

export function savingText(lang: Language, saving: number) {
  const value = Math.round(saving * 10_000) / 100;
  return percentText(lang, value, Number.isInteger(value) ? 0 : Number.isInteger(value * 10) ? 1 : 2);
}

export const studySaving = (lang: Language, key: string) =>
  savingText(lang, (PREFABRICATION.findIndex(study => study === key) + 1) * PREFABRICATION_SAVING);

const guideEn = {
  people: (gain: string, limit: string) =>
    `Before you build, raise a level or retool, move the slider to send free adults. A full crew saves ${gain} of the time. The review shows game time and your real wait. Each saving applies in turn, down to ${limit} of the normal duration. The same price comes out faster, so check the daily take before you order. A larger crew does not raise what the works need to start, except by a little when your production almost covers them.`,
  crew: 'Full crew by level of the building',
  trade: (gain: string, share: string) =>
    `Engineers by trade are adults trained on this world. With a full crew they save up to another ${gain} when they make up ${share} of working-age adults. A smaller crew gets less help. Without a crew there is no trade saving. An engineer posted as a character has a separate effect agreed when the works begin.`,
  study: 'Each study takes effect on this world at once, even on works under way. Each line gives the total time saved by that research.',
  edit: `Work, in Planet stats, shows who is free, and the construction crews with those that wait for goods. Workers cannot hold another job. They stay on site during a shortage. Open the building, move the slider and press “${en.apply}”. At zero, press “${en.recall}”. If adults leave, work goes on with fewer hands. Send replacements yourself. The crew is free when the work ends.`,
  stop: `In the works list or the building panel, press “${en.suspend}” next to abandon. The site goes dark and quiet. Its crew is free. The building stays closed, with no end date. Progress and payments stand. Nothing more leaves the store and nothing comes back. A delivery cannot restart this work.`,
  resume: `Only “${en.resume}” restarts the work. Its crew comes back, or as many adults as are free. It waits if goods are missing. You can also abandon while suspended.`,
};
const guideFr: typeof guideEn = {
  people: (gain, limit) =>
    `Avant de construire, de monter de niveau ou de changer d’outillage, déplacez le curseur pour envoyer des adultes libres. Une équipe complète réduit la durée de ${gain}. Le récapitulatif indique le temps en jeu et l’attente réelle. Les réductions se suivent, jusqu’à un minimum de ${limit} de la durée normale. Les mêmes matières partent plus vite. Vérifiez la quantité par jour avant de confirmer. Une équipe plus grande n’augmente pas ce qu’il faut pour démarrer, sauf d’un peu quand votre production suffit presque aux travaux.`,
  crew: 'Équipe complète selon le niveau du bâtiment',
  trade: (gain, share) =>
    `Les ingénieurs de métier sont des adultes formés sur ce monde. Avec une équipe complète, ils font gagner jusqu’à ${gain} de plus quand ils représentent ${share} des adultes en âge de travailler. Une équipe réduite en profite moins. Sans ouvriers, ce gain disparaît. Le personnage spécialiste en poste apporte un gain distinct, fixé au départ du chantier.`,
  study: 'Chaque étude agit aussitôt sur ce monde, même sur les travaux en cours. Chaque ligne donne le gain total de cette recherche.',
  edit: `Travail, dans le Bilan planétaire, distingue les adultes libres et les équipes de chantier, dont celles qui attendent des matières. Les ouvriers n’occupent aucun autre poste. Ils restent sur place en cas de pénurie. Ouvrez le bâtiment, déplacez le curseur et choisissez « ${fr.apply} ». À zéro, choisissez « ${fr.recall} ». Si des adultes partent, le chantier continue à effectif réduit. À vous d’envoyer des renforts. Les ouvriers sont libres à la fin des travaux.`,
  stop: `Dans la liste des travaux ou sur la fiche du bâtiment, choisissez « ${fr.suspend} » à côté de l’abandon. Le chantier s’éteint et se tait. Les ouvriers sont libres. Le bâtiment reste fermé, sans date de fin. Vous gardez l’avancement et les paiements acquis. Le chantier ne prend ni ne rend rien. Une livraison ne le relance pas.`,
  resume: `Seule la touche « ${fr.resume} » relance le chantier. Son équipe revient, ou autant d’adultes qu’il y en a de libres. Il attend si les matières manquent. Vous pouvez aussi abandonner les travaux suspendus.`,
};
export const constructionGuide = { en: guideEn, fr: guideFr };
