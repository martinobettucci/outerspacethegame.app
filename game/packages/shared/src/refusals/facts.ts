/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @spec docs/BACKLOG.md#O6-71 | docs/DESIGN_SYSTEM_APP.md §5 | docs/DAT.md §14.100 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
import { isResource, resourceName } from '../vocabulary/terms.js';
import { term } from '../vocabulary/catalogue.js';
import { formatWatch } from '../instants.js';

export type Description = Readonly<{ en: string; fr: string }>;
export type Argument = string | number | null | undefined;
export const pair = (en: string, fr: string): Description => ({ en, fr });
/** Said wherever a level is asked for that the DNA of the world never reaches. */
export const beyondWorld: Description = pair(
  'This world cannot raise it that far.',
  'Ce monde ne permet pas d’atteindre ce niveau.',
);
/** A requirement, followed by the fact that this world cannot meet it. */
export const beyond = (need: Description): Description =>
  pair(`${need.en} ${beyondWorld.en}`, `${need.fr} ${beyondWorld.fr}`);
const vocabulary = new Map([
  ['Table name', 'Le nom de la table'],
  ['Faction name', 'Le nom de la faction'],
  ['Insignia', 'L’insigne'],
  ['Charter', 'La charte'],
  ['gas', 'à gaz'],
  ['civil', 'civil'],
  ['cold', 'froid'],
  ['hot', 'chaud'],
  ['obs', 'observation'],
  ['cargo', 'soute'],
  ['fuel', 'carburant'],
  ['accessory', 'accessoire'],
  ['engine', 'moteur'],
  ['weapon', 'arme'],
  ['armor', 'blindage'],
  ['industrialist', 'industriel'],
  ['civic', 'civique'],
  ['militarist', 'militariste'],
  ['diplomatic', 'diplomatique'],
  ['mercantile', 'marchand'],
]);

/** Use only for public tokens. Player names never take this path. */
export function label(value: Argument): string {
  const key = String(value ?? '');
  if (vocabulary.has(key)) return vocabulary.get(key)!;
  return isResource(key) ? resourceName('fr', key) : term('fr', key);
}
/** The same token in the English sentence. */
export function word(value: Argument): string {
  return term('en', String(value ?? ''));
}
/** A quantity of a resource: « 5 T d’acier lourd ». */
export function ofResource(value: Argument): string {
  const name = label(value);
  const common = name.charAt(0).toLocaleLowerCase('fr') + name.slice(1);
  return (/^[aeiouyhéèêœ]/iu.test(common) ? 'd’' : 'de ') + common;
}
/** Numeric arguments can have a meaningful server-specified number of trailing zeros. */
export function decimal(value: Argument): string {
  const text = String(value);
  if (!/^-?\d+(?:\.\d+)?$/u.test(text)) return text;
  const [integer, fraction] = text.split('.');
  const integral = integer!.replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
  return fraction === undefined ? integral : integral + ',' + fraction;
}
/** An instant in a sentence, written like every date of the bridge. The seconds
 * stay: a captain who comes back on the minute shown would be refused again. */
export function moment(value: Argument, lang: 'en' | 'fr') {
  const ms = typeof value === 'number' ? value : Date.parse(String(value));
  return Number.isFinite(ms) ? formatWatch(lang, ms, true) : String(value);
}
export function equipmentLevel(value: Argument) {
  return String(value).replace(/^ L(?=\d)/u, ' N');
}
