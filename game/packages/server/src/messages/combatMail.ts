/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 */
/** @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 */
/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 */
/** @spec docs/BACKLOG.md#O4-25 | docs/COMBAT.md §30 | docs/DAT.md §14.151 */
/** @spec docs/BACKLOG.md#O4-21 | docs/COMBAT.md §29.2 | docs/DAT.md §14.138 | docs/MANUAL_PLAN.md §10.118 */
/** @spec docs/BACKLOG.md#O6-71 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.1 | docs/FLIGHT.md §14 | docs/SCHEMA.md §121 | docs/DAT.md §14.100 */
/** @spec docs/BACKLOG.md#O4-20 | docs/COMBAT.md §7 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
import { ALL_UNIT_KEYS, BUILDINGS, GENERIC_MINE, decimal, isFood, type ResourceId, equipmentLevel, factLabel as label, ALL_RESOURCE_IDS, term, type CombatHit } from '@atg/shared';
import { frenchLineMail } from './lineMail.js';
import { readGroundMessage } from './groundMail.js';
import { guards } from './catalogue.js';

/** The mailbox stores one English wording, also for reports written long ago.
 * The French reading is made from it when the mailbox is opened. Names of
 * hulls and worlds are quoted as stored. Debris reports have their own reader
 * on the client. An unknown sentence gets no French reading. */

type Reading = readonly [pattern: RegExp, french: (...parts: string[]) => string];

const plural = (n: string, one: string, many: string) => `${decimal(n)} ${n === '1' ? one : many}`;
/** A stored unit name: the present one, or the key spelled out, as older reports wrote it. */
const units = new Map<string, string>(ALL_UNIT_KEYS.map((key) => [term('en', key), key]));
const system = (words: string) => label(units.get(words) ?? words.replaceAll(' ', '_'));
/** Buildings and resources by their English name. */
const names = new Map([...Object.keys(BUILDINGS), GENERIC_MINE.recipe, ...ALL_RESOURCE_IDS].map((key) => [term('en', key), term('fr', key)]));
const catalogue = (name: string) => names.get(name) ?? name;
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const model = (words: string, level: string) => system(words) + equipmentLevel(' L' + level);
const removedPads = (n: string) => plural(n, 'rampe de sondes en trop retirée', 'rampes de sondes en trop retirées');
/** « carbon 35 T » read as « carbone 35 T ». */
const goodsLine = (line: string) => line.replace(/^(.+) (\S+) T$/u, (_, name: string, tonnes: string) => `${catalogue(name)} ${decimal(tonnes)} T`);
const named = (en: string, fr: string): Reading => [new RegExp(`^${en} · (.+)$`, 'u'), (name) => `${fr} · ${name}`];
const exact = (en: string, fr: string): Reading => [
  new RegExp('^' + en.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&') + '$', 'u'), () => fr,
];

const titles: readonly Reading[] = [
  exact('Touchdown', 'Au sol'),
  // @spec docs/BACKLOG.md#O5-25 | docs/SCHEMA.md §137
  [/^(.+) · one probe pad per planet$/u, (world) => `${world} · une seule rampe de sondes par planète`],
  named('Intercept', 'Interception'),
  named('Siege', 'Siège'),
  exact('Attacked at the meeting', 'Attaque subie au rendez-vous'),
  exact('Attack at the meeting', 'Attaque au rendez-vous'),
  named('Ground fire', 'Tir au sol'),
  [/^Volley (\d+)$/u, (n) => 'Salve ' + n],
  named('Disengaged', 'Repli'),
  exact('Contact ended', 'Contact terminé'),
  exact('Siege lifted', 'Siège levé'),
  named('Boarding', 'Abordage'),
  named('Force landing', 'Atterrissage forcé'),
  named('Ship seized', 'Vaisseau capturé'),
  named('Control transferred', 'Changement de souverain'),
  named('Host world lost', 'Monde hôte perdu'),
  exact('Boarding interrupted', 'Abordage interrompu'),
  exact('Occupation interrupted', 'Occupation interrompue'),
  exact('Boarding broken', 'Abordage brisé'),
  exact('Occupation broken', 'Occupation brisée'),
  named('Reserve ready', 'Réserve prête'),
  [/^(.+) · screen online$/u, (world) => world + ' · défense alimentée'],
  [/^(.+) · cells depleted$/u, (world) => world + ' · cellules épuisées'],
  // @spec docs/BACKLOG.md#O5-28 | docs/DAT.md §14.143
  [/^(.+) · works stopped$/u, (world) => world + ' · travaux arrêtés'],
  named('Guest reserve impounded', 'Réserve invitée saisie'),
  named('Withdrawal', 'Retrait'),
  named('Deployment canceled', 'Déploiement annulé'),
  exact('Ground command lost', 'Commandement au sol perdu'),
  exact('Starfall', 'Supernova'),
];

export function schoolStop(world: string, goods: ResourceId[]) {
  const food = goods.some(isFood), cells = goods.includes('fuel_cells');
  return { title: world + ' · works stopped', detail: food && cells ? 'Training waits for food and fuel cells.'
    : food ? 'Training waits for food.' : 'Training waits for fuel cells.' };
}

const details: readonly Reading[] = [
  [/^Send at least (\d+(?:\.\d+)?) adults first\. Smaller groups can reinforce an open assault\.$/u,
    n => guards.groundFirst(Number(n)).fr],
  exact('Training waits for food and fuel cells.', 'La formation attend des vivres et des piles à combustible.'),
  exact('Training waits for food.', 'La formation attend des vivres.'),
  exact('Training waits for fuel cells.', 'La formation attend des piles à combustible.'),
  // @spec docs/BACKLOG.md#O5-25 | docs/SCHEMA.md §137
  [/^(\d+) extra probe pads? removed\. Returned to this world’s store: (.+)\.$/u, (n, goods) =>
    `${removedPads(n!)}. Rendu à la réserve de ce monde : ${goods!.split(', ').map(goodsLine).join(', ')}.`],
  [/^(\d+) extra probe pads? removed\. Nothing had been paid for (?:it|them), so nothing is returned\.$/u, (n) =>
    `${removedPads(n!)}. Rien n’avait été payé pour ${n === '1' ? 'elle' : 'elles'} : rien n’est rendu.`],
  // @spec docs/BACKLOG.md#O5-28 | docs/DAT.md §14.143
  [/^(.+) waits for (.+)\.$/u, (site, goods) =>
    `${capital(names.get(site!) ?? catalogue(site!.charAt(0).toLowerCase() + site!.slice(1)))} attend : ${goods!.split(', ').map(catalogue).join(', ')}.`],
  exact('The occupation continues.', 'L’occupation continue.'),
  [/^(.+) opened fire at (\d+\.\d+) pc\.$/u, (team, pc) => `Tir ouvert par ${team} à ${decimal(pc)} pc.`],
  [/^(.+) attacked your fleet\.$/u, (captain) => `${captain} a attaqué votre flotte.`],
  [/^You attacked the fleet of (.+)\.$/u, (captain) => `Vous avez attaqué la flotte de ${captain}.`],
  [/^(.+) committed to ground fire\.$/u, (team) => `Tir sur la surface engagé par ${team}.`],
  [/^([a-z -]+) opened fire on (.+)\.$/u, (unit, target) => `${capital(system(unit!))} · tir ouvert sur ${target}.`],
  [/^(\d+) hits? · (\d+\.\d+) HP of fire$/u, (n, hp) =>
    `${plural(n!, 'impact', 'impacts')} · ${decimal(hp)} PV de dégâts`],
  [/^Released after (\d+) rounds in contact\.$/u, (n) =>
    `Contact rompu après ${plural(n!, 'manche', 'manches')}.`],
  exact('The world or its protection changed.', 'Le monde ou sa protection a changé.'),
  exact('No legal target remains in range.', 'Plus aucune cible autorisée à portée.'),
  exact('No gun or ship can fire.', 'Aucune arme ni aucun vaisseau ne peut tirer.'),
  exact('Surviving ships broke contact.', 'Les vaisseaux survivants ont rompu le contact.'),
  exact('The firing objective has ended.', 'L’objectif de tir a pris fin.'),
  [/^(.+) must maintain control for (\d+) game hours\.$/u, (ship, hours) =>
    `${ship} doit garder le contrôle pendant ${decimal(hours)} heures de jeu.`],
  exact('The hull, damage, crew, installed fit and cargo changed hands together.',
    'La coque, ses dégâts, son équipage, son équipement et sa cargaison ont changé de mains ensemble.'),
  [/^(\d+\.\d+) T, (\d+) articles? and (\d+) reserve hulls? captured\. (\d+\.\d+) T and (\d+) articles? held for local collection\.$/u,
    (kept, items, hulls, back, saved) =>
      `Capturés : ${decimal(kept)} T, ${plural(items!, 'article', 'articles')} et `
      + `${plural(hulls!, 'vaisseau de réserve', 'vaisseaux de réserve')}. À retirer sur place : `
      + `${decimal(back)} T et ${plural(saved!, 'article', 'articles')}.`],
  exact('Deployed units and reserve hulls changed hands. Check Defense for surviving collection rights.',
    'Les unités déployées et les vaisseaux de réserve ont changé de mains. Consultez Défense pour vos droits de retrait.'),
  exact('The site changed hands.', 'Le site a changé de mains.'),
  exact('The previous hold was interrupted.', 'La prise de contrôle précédente a été interrompue.'),
  exact('The hold was interrupted.', 'La prise de contrôle a été interrompue.'),
  exact('The commander withdrew the order.', 'Le commandant a retiré l’ordre.'),
  exact('The attacking hull was lost.', 'Le vaisseau attaquant est perdu.'),
  exact('Ownership changed.', 'Le propriétaire a changé.'),
  [/^(.+) was destroyed during the operation\.$/u, (ship) => `${ship} a été détruit pendant l’opération.`],
  [/^([a-z -]+) L(\d) entered a private warehouse\.$/u, (unit, n) =>
    `${capital(model(unit!, n!))} · rangement dans un entrepôt privé.`],
  [/^([a-z -]+) L(\d) entered the ground buffer\.$/u, (unit, n) =>
    `${capital(model(unit!, n!))} · rangement dans la réserve au sol.`],
  [/^([a-z -]+) L(\d) entered the onboard warehouses\.$/u, (unit, n) =>
    `${capital(model(unit!, n!))} · rangement dans les entrepôts du bord.`],
  [/^([a-z -]+) L(\d) received its daily service\.$/u, (unit, n) =>
    `${capital(model(unit!, n!))} · service du jour reçu.`],
  [/^([a-z -]+) L(\d) has no power\. Supply cells before the next daily service\.$/u, (unit, n) =>
    `${capital(model(unit!, n!))} · hors tension. Livrez des cellules avant le prochain service du jour.`],
  [/^Fire control disabled\. Removal after (\d+) game hours off siege\.$/u, (hours) =>
    `Tir désactivé. Retrait après ${decimal(hours)} heures de jeu hors siège.`],
  exact('Vehicle returned to local storage.', 'Le véhicule est revenu dans la réserve locale.'),
  exact('Storage full. Dock a carrier to collect this vehicle.',
    'Réserve pleine. Posez un transporteur pour reprendre ce véhicule.'),
  exact('Garrison capacity fell. The vehicle remains in private storage.',
    'La capacité de la garnison a baissé. Le véhicule reste dans la réserve privée.'),
  exact('The blast destroyed the entire garrison.', 'L’explosion a détruit toute la garnison.'),
  exact('The colony fell silent. All local weapons are offline.',
    'La colonie s’est tue. Toutes les armes locales sont hors service.'),
  [/^(?:(\d+) ships?)?(?: and )?(?:(\d+) worlds?)? lost to a supernova\. Your personal ship is protected\. Check outstanding claims in the Exchange\.$/u,
    (ships, worlds) => [ships && plural(ships, 'vaisseau perdu', 'vaisseaux perdus'),
      worlds && plural(worlds, 'monde perdu', 'mondes perdus')].filter(Boolean).join(' et ')
      + ' dans une supernova. Votre vaisseau personnel est protégé. Consultez vos retraits en attente dans la Bourse.'],
  // An interruption quotes the guard that failed at the end of the hold.
  ...Object.values(guards).flatMap((guard) => typeof guard === 'function' ? [] : [exact(guard.en, guard.fr)]),
  [/^Close to within (\d+(?:\.\d+)?) pc and maintain position\.$/u, (pc) => guards.boardingRange(Number(pc)).fr],
];

function read(text: string, readings: readonly Reading[]): string | undefined {
  for (const [pattern, french] of readings) {
    const found = pattern.exec(text);
    if (found) return french(...found.slice(1));
  }
  return undefined;
}

/** What the garrison adds after a sentence: the batteries left without ore,
 * then the tonnes that its fire spent. */
const appended = /^(.*?)(?: No ore left for: (.+?)\.)?(?: Garrison fire spent (.+)\.)?$/u;
const ofGood = (name: string) => (/^[aeiouh]/iu.test(name) ? 'd’' : 'de ') + name;

function readDetail(detail: string): string | undefined {
  const [, base, dry, spent] = appended.exec(detail) ?? [, detail];
  if (!dry && !spent) return read(detail, details);
  const first = read(base!, details) ?? read(base!.replace(/\.$/u, ''), details);
  if (!first) return undefined;
  const sentences = [first.endsWith('.') ? first : first + '.'];
  if (dry) {
    const models = dry.split(', ').map((entry) => {
      const known = /^(.+) L(\d)$/u.exec(entry);
      return known ? model(known[1]!, known[2]!) : entry;
    });
    sentences.push(`Plus de minerai pour : ${models.join(', ')}.`);
  }
  if (spent) {
    const goods = spent.split(', ').map((entry) => {
      const known = /^(\d+(?:\.\d+)?) T (.+)$/u.exec(entry);
      return known ? `${decimal(known[1]!)} T ${ofGood(catalogue(known[2]!))}` : entry;
    });
    sentences.push(`Le tir de la garnison a consommé ${goods.join(', ')}.`);
  }
  return sentences.join(' ');
}

/** Only a part the game named itself. The picture of the shot tells a
 * battery or a building from a hull, whose name belongs to its captain. */
function systemName(name: string): string | undefined {
  if (name === 'Defense screen') return 'Écran de défense';
  if (name === 'Surface structure') return 'Structure au sol';
  if (name === term('en', GENERIC_MINE.recipe) + ' L' + GENERIC_MINE.level)
    return term('fr', GENERIC_MINE.recipe) + equipmentLevel(' L' + GENERIC_MINE.level);
  const known = /^([a-z -]+) L(\d)$/u.exec(name);
  return known ? capital(model(known[1]!, known[2]!)) : undefined;
}

export interface FrenchReport {
  title: string;
  detail: string;
  /** Batteries and buildings of the volley, by their stored name. */
  names?: Record<string, string>;
}

export function frenchReport(report: { title: string; detail: string; hits?: CombatHit[] | null }): FrenchReport | undefined {
  const line = frenchLineMail(report.title, report.detail);
  if (line) return line;
  const ground = readGroundMessage(report.title, report.detail);
  if (ground) return ground;
  const names: Record<string, string> = {};
  for (const { source, target, replay } of report.hits ?? []) {
    for (const [name, shape] of [[source, replay?.from], [target, replay?.to]] as const) {
      const french = shape && shape.kind !== 'ship' ? systemName(name) : undefined;
      if (french) names[name] = french;
    }
  }
  const lost = /^Destroyed · (.+)$/u.exec(report.title);
  const title = lost
    ? 'Détruit · ' + lost[1]!.split(', ').map((name) => names[name] ?? name).join(', ')
    : read(report.title, titles);
  const detail = readDetail(report.detail);
  if (!title && !detail) return undefined;
  return {
    title: title ?? report.title, detail: detail ?? report.detail,
    ...(Object.keys(names).length && { names }),
  };
}
