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
  names: { civilian: 'Civilians', engineer: 'Engineers', medic: 'Medics', official: 'Officials', soldier: 'Soldiers' },
  works: { engineer: 'mining', medic: 'food, medicine', official: 'steel, water', soldier: 'fuel cells' } satisfies Record<Specialist, string>,
  everyJob: 'every job',
  gain: (work: string, pct: string) => `${work} +${pct}`,
  noGain: (work: string) => `${work}: no gain`,
  wanted: 'Target share',
  spoken: (name: string, today: string, gain: string, share: string, future: string) =>
    `${name} today ${today}, ${gain}. Once trained ${share}, ${future}.`,
  once: 'Once trained',
  facts: (time: string) => `Training in housing · ${time} away from work. Pupils take an extra ration as they study. Residents eat first.`,
  unhoused: 'No housing in service: the order waits for it. Nobody is trained until then.',
  lastSchool: 'If housing is still out of service at the next count, the class will be lost without a refund.',
  untilCount: 'Enough until the next count.',
  forecast: 'Counted in the supply dates',
  how: 'Drag a handle or touch a rung. The five shares always make 100%.',
  today: 'Today',
  order: 'Wanted',
  mark: (share: string) => `${share}: full gain`,
  raiseFirst: 'Raise a trade first.',
  pupils: (count: string) => `${count} in training`,
  retired: (count: string) => `${count} retired`,
  line: (name: string, facts: string[]) => `${name}: ${facts.join(' · ')}`,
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
  names: { civilian: 'Civils', engineer: 'Ingénieurs', medic: 'Médecins', official: 'Fonctionnaires', soldier: 'Soldats' },
  works: { engineer: 'extraction', medic: 'vivres, soins', official: 'acier, eau', soldier: 'piles' },
  everyJob: 'tous les travaux',
  gain: (work, pct) => `${work} +${pct}`,
  noGain: (work) => `${work} : aucun gain`,
  wanted: 'Part visée',
  spoken: (name, today, gain, share, future) =>
    `${name} aujourd’hui ${today}, ${gain}. Après formation ${share}, ${future}.`,
  once: 'Après formation',
  facts: (time) => `Formation dans les logements · ${time} hors du poste. Les élèves prennent une ration de plus au fil du cours. Les habitants passent d’abord.`,
  unhoused: 'Aucun logement en service : l’ordre l’attend. Personne n’est formé d’ici là.',
  lastSchool: 'Si les logements restent hors service au prochain décompte, la classe sera perdue sans remboursement.',
  untilCount: 'Les réserves suffisent jusqu’au prochain décompte.',
  forecast: 'Compté dans les échéances',
  how: 'Tirez une poignée ou touchez un cran. Les cinq parts font toujours 100 %.',
  today: 'Aujourd’hui',
  order: 'Voulu',
  mark: (share) => `${share} : gain complet`,
  raiseFirst: 'Levez d’abord un métier.',
  pupils: (count) => `En formation ${count}`,
  retired: (count) => `Retraite ${count}`,
  line: (name, facts) => `${name} : ${facts.join(' · ')}`,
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
    `Métiers. Dans le Bilan planétaire, onglet Population, une carte règle les parts des actifs. Les civils sont en haut. Tirez une poignée, touchez un cran ou utilisez les flèches du clavier. Chaque cran vaut ${step}. Monter un métier prend d’abord aux civils. La forme pleine, les grands chiffres et les gains du jour décrivent les actifs d’aujourd’hui. Le contour et la ligne « Après formation » indiquent votre objectif.`,
    `Avant de toucher « Fixer les parts », lisez la ration supplémentaire par jour, le stock disponible au-delà de la réserve, la première pénurie prévue et le total restant par produit. « Rétablir » revient à l’ordre en vigueur. Vous pouvez donner l’ordre même si le stock est vide. Seuls les spécialistes déjà formés donnent un gain.`,
    `Formation. Au décompte quotidien, les spécialistes en surnombre redeviennent civils. Les logements en service accueillent jusqu’à ${size} des actifs par classe, au moins ${minimum}. Les ingénieurs passent en premier, puis les médecins, les fonctionnaires et les soldats. Les élèves restent civils et quittent leur poste pour ${duration} de cours. Le premier décompte après la fin des cours leur donne le métier. Sans logement en service au décompte, la classe est perdue sans remboursement. L’ordre reste en attente.`,
    `La classe reflète les peuples des actifs. Pour ${minimum} élèves, chaque jour de cours ajoute ${human} de conserves pour les Humains, ${vess} de repas de culture pour les Vess ou ${forged} de piles pour les Forgés. Les autres vivres se remplacent comme à la table des habitants. La formation ne prend ni eau, ni air, ni liquide de refroidissement. Dans Ressources, sa ligne indique ce que la classe prend au fil du cours.`,
    `Les habitants passent d’abord. La formation laisse de côté leur réserve de ${reserve}. Si les vivres ou les piles manquent, la classe garde son avance et les élèves reviennent au travail. Dès que la réserve le permet, le cours reprend tout seul.`,
  ] : [
    `Trades. In the planet stats, under Population, a map sets the shares of the working adults. Civilians are at the top. Drag a handle, touch a rung or use the arrow keys. Each step is ${step}. Raising a trade takes from civilians first. The filled shape, large figures and current gains describe today’s adults. The outline and the Once trained line show your target.`,
    `Before you press Set shares, check the extra ration per day, the stock above the reserve, the first expected shortage and the remaining total for each good. Reset returns to the order in force. You can give the order even on an empty store. Only trained specialists give a gain.`,
    `Training. At each daily count surplus specialists become civilians. Housing in service takes up to ${size} of working adults per class, at least ${minimum}. Engineers go first, then medics, officials and soldiers. Pupils remain civilians and leave their posts for ${duration} of lessons. They gain the trade at the first count after finishing. If no housing is in service at a count, the class is lost without a refund. The order waits.`,
    `Each class reflects the peoples of the working adults. For ${minimum} pupils, a day of lessons adds ${human} of preserved food for Humans, ${vess} of cultured meals for Vess or ${forged} of fuel cells for the Forged. Foods can replace each other just as they do for the residents. Training takes no extra water, air or coolant. Under Resources, the Training line shows the draw as the class studies.`,
    `Residents come first. Training leaves their reserve of ${reserve} untouched. If food or cells run short, pupils go back to work and keep their progress. As soon as supplies allow, lessons resume on their own.`,
  ];
}
