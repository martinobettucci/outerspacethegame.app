/** @verifies docs/BACKLOG.md#O6-71 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @verifies docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
import { BUILDINGS, GEAR, HULLS, resourceName, RESOURCES, TECH_NODES, term, UNITS } from '@atg/shared';
import type { Page, Response } from '@playwright/test';
import { untranslatedPairs, type Caption, type CaptionKind } from '../../client/src/i18n/captionPairs';

/** Words a screen shows or announces. Both proofs read the same English and
 * French screens and compare the two lists. */

type Reading = { kind: CaptionKind; text: string };

/** Runs in the page and only reads it. A text hidden by its own style is
 * skipped, a text reserved for a screen reader is kept. */
function readCaptions(within: string | null): Reading[] {
  const found: Reading[] = [];
  const add = (kind: Reading['kind'], value: string | null | undefined) => {
    const text = (value ?? '').replace(/\s+/gu, ' ').trim();
    if (/\p{L}/u.test(text)) found.push({ kind, text });
  };
  const root = (within && [...document.querySelectorAll(within)].at(-1)) || document.body;
  for (const el of root.querySelectorAll('*')) {
    if (el.closest('script,style,noscript,template')) continue;
    const drawn = el instanceof HTMLOptionElement || el.checkVisibility({ visibilityProperty: true });
    if (!drawn) continue;
    for (const node of el.childNodes) if (node.nodeType === Node.TEXT_NODE) add('visible', node.textContent);
    // A sentence split by <b> is also read as a whole when its block is short.
    if (el.childElementCount && el.childElementCount < 6 && (el.textContent ?? '').length < 160) {
      add('visible', (el as HTMLElement).innerText);
    }
    for (const name of ['aria-label', 'aria-description', 'aria-valuetext', 'aria-roledescription', 'aria-placeholder']) {
      add('aria-label', el.getAttribute(name));
    }
    add('title', el.getAttribute('title'));
    add('title', el.getAttribute('data-title'));
    add('placeholder', el.getAttribute('placeholder'));
    add('alt', el.getAttribute('alt'));
    for (const side of ['::before', '::after']) {
      const painted = getComputedStyle(el, side).content;
      if (painted.startsWith('"')) add('visible', painted.slice(1, -1));
    }
  }
  return found;
}

/** A name that ends in dots, an option wider than the closed list that will show it,
 * or a side panel wider than its own frame. */
function readElided(): string[] {
  const pen = document.createElement('canvas').getContext('2d')!;
  const found: string[] = [];
  for (const el of document.body.querySelectorAll<HTMLElement>('*')) {
    const style = getComputedStyle(el);
    if (el.matches('aside, .galaxy-panel') && el.scrollWidth > el.clientWidth + 1 && el.checkVisibility({ visibilityProperty: true })) {
      found.push(`${el.getAttribute('aria-label') ?? el.className} · panel ${el.scrollWidth - el.clientWidth} too wide`);
    }
    if (el instanceof HTMLSelectElement) {
      // The dock list opens a dossier and always shows its own invitation, never a choice.
      if (!el.checkVisibility({ visibilityProperty: true }) || el.size > 1 || el.closest('.cmd-quay')) continue;
      // The Exchange gives a long choice more room: measured as if it were chosen.
      const roomy = el.closest<HTMLElement>('[data-wide]');
      const before = roomy?.dataset.wide;
      const overrun = (text: string) => {
        if (roomy) roomy.dataset.wide = String(text.length > 15);
        pen.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        const room = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
        const arrow = style.appearance === 'none' ? 0 : 16;
        return pen.measureText(text).width + (parseFloat(style.letterSpacing) || 0) * text.length - room + arrow;
      };
      for (const { text, disabled } of el.options) {
        // An option nobody can choose is only read in the open list.
        if (disabled) continue;
        const lost = overrun(text);
        if (lost > 1) found.push(`${text} · field ${Math.round(lost)} in ${el.getAttribute('aria-label') ?? el.closest('label')?.textContent?.slice(0, 30) ?? el.className}`);
      }
      if (roomy) roomy.dataset.wide = before;
    } else if (style.textOverflow === 'ellipsis' && style.overflowX !== 'visible' && style.clipPath === 'none' && el.scrollWidth > el.clientWidth + 1 && el.checkVisibility({ visibilityProperty: true })) {
      found.push(`${(el.textContent ?? '').replace(/\s+/g, ' ').trim()} · ellipsis ${el.scrollWidth - el.clientWidth} in ${el.className || el.parentElement?.className}`);
    } else if (/inline$|flex|grid/.test(style.display) && style.textTransform === 'none' && getComputedStyle(el, '::first-letter').textTransform === 'uppercase' && /^\p{Ll}/u.test(el.textContent ?? '') && el.checkVisibility({ visibilityProperty: true })) {
      // `::first-letter` only paints a block: this title keeps a small letter.
      found.push(`${(el.textContent ?? '').trim()} · small letter in ${el.className || el.parentElement?.className}`);
    }
  }
  return found;
}
export const elided = (page: Page): Promise<string[]> => page.evaluate(readElided);

/** `within` reads only the dialog in front, for a dossier opened in it. */
export async function captions(page: Page, within: string | null = null): Promise<Reading[]> {
  const unique = new Map<string, Reading>();
  for (const item of await page.evaluate(readCaptions, within)) unique.set(item.kind + '|' + item.text, item);
  return [...unique.values()];
}

/** Every item the game can name, with its key and both names. */
export const vocabulary: ReadonlyArray<{ key: string; en: string; fr: string }> = [
  ...Object.keys(RESOURCES).map((key) => ({ key, en: resourceName('en', key), fr: resourceName('fr', key) })),
  ...[BUILDINGS, UNITS, HULLS, GEAR, TECH_NODES]
    .flatMap((book) => Object.keys(book))
    .map((key) => ({ key, en: term('en', key), fr: term('fr', key) })),
];

const fold = (text: string) => ' ' + text.toLowerCase().replace(/[^\p{L}\p{N}_]+/gu, ' ').trim() + ' ';
const frenchBook = vocabulary.map((item) => fold(item.fr)).join('|');
/** English names whose words never occur in a French name, such as "ore". */
const englishOnly = [...vocabulary.map((item) => fold(item.en)), ' first hauler ', ' sovereign anchor ']
  .filter((name, i, all) => all.indexOf(name) === i && !frenchBook.includes(name));
const rawKeys = vocabulary.map((item) => item.key).filter((key) => key.includes('_'));

/** The two names the server gives. French has its own: never a captain's choice. */
const issued = ['First hauler', 'Sovereign anchor'];

const foreign = 'foreign ';

/** Names in the responses the page itself received: captains, worlds, ships.
 * A server word that belongs to the vocabulary is never taken for a name.
 * The first ship of another captain is a name to us (DAT §14.64): it is kept
 * together with the captain it belongs to, so ours is still examined. */
export function hearNames(page: Page, captain: string): Set<string> {
  const names = new Set<string>();
  const walk = (value: unknown, field = '') => {
    if (Array.isArray(value)) for (const item of value) walk(item, field);
    else if (value && typeof value === 'object') {
      const record = value as Record<string, unknown>;
      const owner = record.ownerName;
      if (typeof owner === 'string' && owner !== captain && typeof record.name === 'string' && issued.includes(record.name)) names.add(foreign + record.name);
      for (const [key, item] of Object.entries(record)) walk(item, key);
    } else if (typeof value === 'string' && /name$/i.test(field) && field !== 'issuedName') {
      const words = fold(value);
      if (/^\p{Lu}/u.test(value) && !issued.includes(value) && value.length < 60 && !englishOnly.some((name) => words.includes(name))) names.add(value);
    }
  };
  page.on('response', async (response: Response) => {
    if (!response.url().includes('/api/') || !response.headers()['content-type']?.includes('json')) return;
    walk(await response.json().catch(() => null));
  });
  return names;
}

export interface Leak { station: string; kind: string; reason: string; text: string }

/** The six signs of an identifier: a hull code, the serial of an article. In small letters
 * it needs a figure among them, for « facade » is a word. Set aside, never read as one. */
const CODE = /(?<![\p{L}\p{N}])(?:[0-9A-F]{6}|(?=[a-f]{0,5}[0-9])[0-9a-f]{6})(?![\p{L}\p{N}])/gu;

/** The rest of the screen was read when its dialog opened. */
export const frontOnly = (station: string) => (/ dossier |^technology /.test(station) ? '[role=dialog]' : null);

/** Lists what the French pass still says in English. */
export function leaks(station: string, english: readonly Reading[], french: readonly Reading[], names: Iterable<string>, reviewed: readonly string[]): Leak[] {
  // Only the lists of the Defense console show ships of other captains.
  const theirs = /^defense/.test(station) ? [...names].filter((name) => name.startsWith(foreign)).map((name) => name.slice(foreign.length)) : [];
  const allow = [...reviewed, ...theirs, ...[...names].filter((name) => !name.startsWith(foreign))];
  // Hull codes are set aside from what is compared. The key is the caption with its figures
  // set aside too: only a caption that reads the same in both languages meets its counterpart.
  const keyed = (list: readonly Reading[]): Caption[] =>
    list.map((item) => {
      const text = item.text.replace(CODE, '#');
      return { ...item, text, key: text.toLowerCase().replace(/\d+(?:[.,\s]\d+)*/gu, '#') };
    });
  const result: Leak[] = untranslatedPairs(keyed(english), keyed(french), { allow })
    .map((f) => ({ station, kind: f.kind, reason: 'same text', text: f.translated }));
  const known = [...allow].map(fold).filter((name) => name.trim()).sort((a, b) => b.length - a.length);
  for (const { kind, text } of french) {
    const raw = rawKeys.find((key) => fold(text).includes(' ' + key + ' '));
    if (raw) { result.push({ station, kind, reason: 'raw key ' + raw, text }); continue; }
    let words = fold(text);
    const name = englishOnly.find((entry) => words.includes(entry));
    if (!name) continue;
    for (const entry of known) words = words.split(entry).join(' ');
    if (words.includes(name)) result.push({ station, kind, reason: 'English name' + name, text });
  }
  return result;
}

/** Words written the same way in both languages. Reviewed one by one: a new
 * entry needs the same reason, never a missing translation. */
export const reviewed: readonly string[] = [
  // Name of the game, engraved keys and channels of the bridge.
  'ATG', 'TV', 'CRT', 'Codex', 'Esc',
  // Each language is offered under its own name.
  'English', 'Français',
  // A people keeps its own name.
  'Vess',
  // Units and dial marks: parsec, unit per parsec, azimuth, transfer tape.
  'pc', 'u/pc', 'AZ', 'TFR',
  // Same word in both languages.
  'Factions', 'Stock', 'Aluminium', 'Mine', 'mine', 'Casino', 'casino', 'Vivarium', 'vivarium', 'Cargo', 'cargo', 'Civil', 'civil', 'Combat', 'combat', 'Seniors', 'Global', 'Infrastructure', 'Places', 'bar', 'OBS', 'Station OBS',
];
