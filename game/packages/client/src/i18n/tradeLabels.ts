/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.218 | docs/MANUAL_PLAN.md §10.196 */
/** @spec docs/BACKLOG.md#O2-56 | docs/DESIGN_GUIDE.md §4.4 | docs/DESIGN_SYSTEM_APP.md §14.213 | docs/MANUAL_PLAN.md §10.191 */
/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.146, 14.163 | docs/MANUAL_PLAN.md §10.140 */
/** @spec docs/BACKLOG.md#O1-97 | docs/DESIGN_SYSTEM_APP.md §14.146 | docs/DESIGN_GUIDE.md §4.4 | docs/MANUAL_PLAN.md §10.117 */
import {
  SCHOOL, TRADE_RUNG, WORK_KEPT_DAYS, emptyResidents, schoolRation, type People, type Trade,
} from '@atg/shared';
import { massOf } from '../watch/supplyScale';
import { formatMetric, formatPeople } from './displayUnits';

type Lang = 'en' | 'fr';
type Specialist = Exclude<Trade, 'civilian'>;

export const percentText = (lang: Lang, value: number, digits = 0) =>
  lang === 'fr' ? formatMetric(lang, value, '%', digits) : `${formatMetric(lang, value, '', digits)}%`;

const en = {
  title: 'Trades',
  instant: 'The Forged switch trades immediately, free of charge.',
  names: { civilian: 'Civilians', engineer: 'Engineers', medic: 'Medics', official: 'Officials', soldier: 'Soldiers' },
  works: { engineer: 'mining', medic: 'food, medicine', official: 'steel, water', soldier: 'fuel cells' } satisfies Record<Specialist, string>,
  everyJob: 'every job',
  gain: (work: string, pct: string) => `${work} +${pct}`,
  noGain: (work: string) => `${work}: no gain`,
  wanted: 'Target share',
  spoken: (name: string, today: string, gain: string, share: string, future: string) =>
    `${name} today ${today}, ${gain}. Once trained ${share}, ${future}.`,
  once: 'Once trained',
  facts: (time: string) => `Training in housing · a class lasts ${time}. Its pupils leave their posts and take an extra ration. Residents eat first.`,
  unhoused: 'No housing in service: the order waits for it. Nobody is trained until then.',
  lastSchool: 'If housing is still out of service at the next count, the class will be lost without a refund.',
  untilCount: 'Enough until the next count.',
  forecast: 'Counted in the supply dates',
  how: 'Drag a handle or touch a rung. The five shares always make 100%.',
  today: 'Today',
  order: 'Wanted',
  mark: (share: string) => `${share}: full gain`,
  raiseFirst: 'Raise a trade first.',
  retired: (count: string) => `${count} retired`,
  line: (name: string, fact: string) => `${name}: ${fact}`,
  seats: (count: string, name: string) => `${count} ${name}`,
  mixed: (count: string, seats: string) => `${count} (${seats})`,
  inClass: (who: string) => `In class: ${who}`,
  todayClass: (who: string) => `Today’s class: ${who}`,
  renewal: 'Daily renewal',
  newAdults: (who: string) => `New adults studying today: ${who}`,
  ends: 'Class ends',
  send: 'Set shares',
  unchanged: 'No change to send',
  nobody: 'Nobody to train',
  plan: (people: string, time: string) => `${people} to train · ${time} of lessons`,
  draft: 'If you set these shares',
  accepted: 'Order in force',
  trained: (who: string, goal: string) => `${who} of ${goal} trained`,
  school: (count: string, progress: string) => `${count} studying · ${progress} complete`,
  wait: { food: 'Waiting for food', cells: 'Waiting for fuel cells', both: 'Waiting for food and fuel cells' },
  paused: (count: string, progress: string) => `${count} waiting · ${progress} saved`,
  next: 'Class at the next count',
  due: 'Next count',
  graduating: 'Course paid in full · trade at the next count',
  complete: 'Targets met',
  noSchool: 'Waiting for housing',
  held: 'Training on hold',
  daily: 'Extra per game day',
  total: 'Left to take',
  estimate: 'At today’s population, with supplies topped up if needed.',
  cover: (time: string) => `Store above the residents’ reserve · ${time} at this class size`,
  short: (what: string, when: string) => `${what} · ${when}`,
  now: 'now',
  enough: 'Enough through the last class at current flows.',
  reset: 'Reset',
  unsent: 'Nothing is sent before Set shares.',
};

const fr: typeof en = {
  title: 'Métiers',
  instant: 'Les Forgés changent de métier immédiatement, sans frais.',
  names: { civilian: 'Civils', engineer: 'Ingénieurs', medic: 'Médecins', official: 'Fonctionnaires', soldier: 'Soldats' },
  works: { engineer: 'extraction', medic: 'vivres, soins', official: 'acier, eau', soldier: 'piles' },
  everyJob: 'tous les travaux',
  gain: (work, pct) => `${work} +${pct}`,
  noGain: (work) => `${work} : aucun gain`,
  wanted: 'Part visée',
  spoken: (name, today, gain, share, future) =>
    `${name} aujourd’hui ${today}, ${gain}. Après formation ${share}, ${future}.`,
  once: 'Après formation',
  facts: (time) => `Formation dans les logements · une classe dure ${time}. Ses élèves quittent leur poste et prennent une ration de plus. Les habitants passent d’abord.`,
  unhoused: 'Aucun logement en service : l’ordre l’attend. Personne n’est formé d’ici là.',
  lastSchool: 'Si les logements restent hors service au prochain décompte, la classe sera perdue sans remboursement.',
  untilCount: 'Les réserves suffisent jusqu’au prochain décompte.',
  forecast: 'Compté dans les échéances',
  how: 'Tirez une poignée ou touchez un cran. Les cinq parts font toujours 100 %.',
  today: 'Aujourd’hui',
  order: 'Voulu',
  mark: (share) => `${share} : gain complet`,
  raiseFirst: 'Levez d’abord un métier.',
  retired: (count) => `Retraite ${count}`,
  line: (name, fact) => `${name} : ${fact}`,
  seats: (count, name) => `${count} ${name}`,
  mixed: (count, seats) => `${count} (${seats})`,
  inClass: (who) => `En classe : ${who}`,
  todayClass: (who) => `Classe du jour : ${who}`,
  renewal: 'Renouvellement quotidien',
  newAdults: (who) => `Nouveaux actifs en cours aujourd’hui : ${who}`,
  ends: 'Fin du cours',
  send: 'Fixer les parts',
  unchanged: 'Rien à envoyer',
  nobody: 'Personne à former',
  plan: (people, time) => `${people} à former · ${time} de cours`,
  draft: 'Si vous fixez ces parts',
  accepted: 'Ordre en vigueur',
  trained: (who, goal) => `${who} sur ${goal} formés`,
  school: (count, progress) => `${count} en cours · ${progress} accomplis`,
  wait: { food: 'En attente de vivres', cells: 'En attente de piles', both: 'En attente de vivres et de piles' },
  paused: (count, progress) => `${count} en attente · ${progress} conservés`,
  next: 'Classe au prochain décompte',
  due: 'Prochain décompte',
  graduating: 'Cours payé · métier au prochain décompte',
  complete: 'Parts atteintes',
  noSchool: 'En attente de logements',
  held: 'Formation en pause',
  daily: 'En plus par jour de jeu',
  total: 'Reste à prendre',
  estimate: 'À population constante, en réapprovisionnant si nécessaire.',
  cover: (time) => `Stock au-delà de la réserve des habitants · ${time} pour une classe de cette taille`,
  short: (what, when) => `${what} · ${when}`,
  now: 'maintenant',
  enough: 'Les apports actuels couvrent toutes les classes.',
  reset: 'Rétablir',
  unsent: 'Rien ne part avant « Fixer les parts ».',
};

export const tradeLabels = { en, fr };

/** In the manual, weigh the smallest class of each people at the common table. */
export function schoolGuide(lang: Lang, days: (n: number) => string) {
  function smallestClass(people: People) {
    const residents = emptyResidents();
    residents[people].actives = SCHOOL.minClass;
    const { meals, cells } = schoolRation(residents, SCHOOL.minClass);
    return massOf(people === 'forged' ? cells : meals[people], lang);
  }
  const human = smallestClass('human'), vess = smallestClass('vess'), forged = smallestClass('forged');
  const step = percentText(lang, TRADE_RUNG), size = percentText(lang, SCHOOL.classPct);
  const minimum = formatPeople(lang, SCHOOL.minClass);
  const duration = days(SCHOOL.days), reserve = days(WORK_KEPT_DAYS);
  return lang === 'fr' ? [
    `Métiers. Dans le Bilan planétaire, onglet Population, une carte règle les parts des actifs. Les civils sont en haut. Tirez une poignée, touchez un cran ou utilisez les flèches du clavier. Chaque cran vaut ${step}. Monter un métier prend d’abord aux civils. La forme pleine, les grands chiffres et les gains du jour décrivent les actifs d’aujourd’hui. Le contour indique votre objectif.`,
    'Si seuls les Forgés habitent le monde, « Fixer les parts » change leurs métiers immédiatement et sans frais, même sans logements. Les Forgés qui sortent de l’atelier prennent leur poste au décompte quotidien. La classe en cours s’arrête dès le départ ou la mort du dernier Humain ou Vess.',
    `Dès qu’un Humain ou un Vess habite le monde, tout nouvel ordre passe par la formation. « Après formation » indique ce qui changera. Avant de toucher « Fixer les parts », lisez la ration supplémentaire par jour, le stock disponible au-delà de la réserve, la première pénurie prévue et le total restant par produit. « Rétablir » revient à l’ordre en vigueur. Seules les dernières parts fixées comptent. Vous pouvez donner l’ordre même si le stock est vide. Seuls les spécialistes déjà formés donnent un gain.`,
    `Formation. Une classe dure ${duration}. Au décompte quotidien, les logements en service en ouvrent une pour ce qui manque à vos parts : au plus ${size} des actifs, au moins ${minimum}. Les ingénieurs passent en premier, puis les médecins, les fonctionnaires et les soldats. Les élèves restent civils et quittent leur poste. Le premier décompte après le cours leur donne le métier, et ils gardent ce métier tant que vos parts le demandent : les spécialistes en trop redeviennent civils. Tant qu’il en manque, le lendemain en ouvre une autre. Vos parts atteintes, la classe continue pour les enfants devenus adultes, à la place des retraités : c’est le renouvellement quotidien. Plus vous gardez de civils, plus elle est petite. Sans logement en service au décompte, la classe est perdue sans remboursement. L’ordre reste en attente.`,
    `La classe reflète les peuples des actifs. Pour ${minimum} élèves, chaque jour de cours ajoute ${human} de conserves pour les Humains, ${vess} de repas de culture pour les Vess ou ${forged} de piles pour les Forgés. Les autres vivres se remplacent comme à la table des habitants. La formation ne prend ni eau, ni air, ni liquide de refroidissement. Dans Ressources, sa ligne indique ce que la classe prend au fil du cours.`,
    `Les habitants passent d’abord. La formation laisse de côté leur réserve de ${reserve}. Si les vivres ou les piles manquent, la classe garde son avance et les élèves reviennent au travail. Dès que la réserve le permet, le cours reprend tout seul.`,
  ] : [
    `Trades. In the planet stats, under Population, a map sets the shares of the working adults. Civilians are at the top. Drag a handle, touch a rung or use the arrow keys. Each step is ${step}. Raising a trade takes from civilians first. The filled shape, large figures and current gains describe today’s adults. The outline shows your target.`,
    'With only Forged on the world, Set shares changes their trades immediately and free of charge, even without housing. New Forged from the workshop take posts at the daily count. Any class ends as soon as the last Human or Vess leaves or dies.',
    `As soon as a Human or Vess lives on the world, new orders require training. Once trained shows what will change. Before you press Set shares, check the extra ration per day, the stock above the reserve, the first expected shortage and the remaining total for each good. Reset returns to the order in force. Only the last shares you set count. You can give the order even on an empty store. Only trained specialists give a gain.`,
    `Training. A class lasts ${duration}. At each daily count, housing in service opens one for what is missing from your shares: up to ${size} of working adults, at least ${minimum}. Engineers go first, then medics, officials and soldiers. Pupils remain civilians and leave their posts. The first count after the lessons gives them the trade, and they keep it for good while your shares ask for it: surplus specialists become civilians. While some are missing, the next day opens another class. Once your shares are reached, the class goes on for the children who become adults and replace those who retire: this is the daily renewal. The more civilians you keep, the smaller it is. If no housing is in service at a count, the class is lost without a refund. The order waits.`,
    `Each class reflects the peoples of the working adults. For ${minimum} pupils, a day of lessons adds ${human} of preserved food for Humans, ${vess} of cultured meals for Vess or ${forged} of fuel cells for the Forged. Foods can replace each other just as they do for the residents. Training takes no extra water, air or coolant. Under Resources, the Training line shows the draw as the class studies.`,
    `Residents come first. Training leaves their reserve of ${reserve} untouched. If food or cells run short, pupils go back to work and keep their progress. As soon as supplies allow, lessons resume on their own.`,
  ];
}
