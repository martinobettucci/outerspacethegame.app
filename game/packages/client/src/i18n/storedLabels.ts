/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
import { BUILDINGS, GEAR, UNITS } from '@atg/shared';
import { levelMark, term, titleTerm } from './catalogue';
import type { Language } from './terms';

/** A receipt or a report keeps the English label written at the time of the act.
 * It is read back by catalogue name. Text nobody wrote in the catalogue, such
 * as a name chosen by a player, comes back unchanged. */
const written = new Map(
  [...Object.keys(UNITS), ...Object.keys(BUILDINGS), ...Object.keys(GEAR)].map((key) => [
    term('en', key).toLowerCase(),
    key,
  ]),
);

export function catalogueKey(label: string): string | undefined {
  return written.get(label.toLowerCase());
}

/** "turret heavy L2" or "Turret heavy · L2". */
export function machineName(text: string, lang: Language): string {
  if (lang === 'en') return text;
  const [, name = text, separator = '', level] = /^(.+?)( · | )L(\d+)$/u.exec(text) ?? [];
  const key = catalogueKey(name);
  if (!key) return text;
  return titleTerm(lang, key) + (level ? separator + levelMark(lang, level) : '');
}

type HeldKind = 'world' | 'ship' | 'article' | 'card' | 'unit' | 'npc';

/** Worlds and ships have proper names. Every other holding is a catalogue object. */
export function heldLabel(kind: HeldKind, label: string, lang: Language): string {
  if (kind === 'world' || kind === 'ship') return label;
  if (kind === 'npc') return label.split(' · ').map((part) => titleTerm(lang, part)).join(' · ');
  return machineName(label.charAt(0).toUpperCase() + label.slice(1), lang);
}
