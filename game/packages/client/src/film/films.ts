/** @spec docs/BACKLOG.md#O1-129 | docs/DAT.md §14.241 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.245 | docs/MANUAL_PLAN.md §10.219 */
import { ARCHETYPES, type Archetype } from '@atg/shared';
import type { Language } from '../i18n/terms';

export type FilmId = 'silence' | Archetype;
export interface Sheet {
  seconds: number;
  cues: { from: number; to: number; en: string; fr: string }[];
}

export function catalogue(files: Record<string, Sheet>) {
  const available = new Map<FilmId, Sheet>();
  for (const id of ['silence', ...ARCHETYPES] as const) {
    const sheet = files[`./${id}.json`];
    if (sheet) available.set(id, sheet);
  }
  return available;
}

export const films = catalogue(import.meta.glob<Sheet>('./*.json', { eager: true, import: 'default' }));

export function cueAt(sheet: Sheet, seconds: number, lang: Language) {
  const cue = sheet.cues.find(line => line.from <= seconds && seconds < line.to);
  if (!cue) return '';
  // A single cue can cover a whole shot. Share its time between short
  // phrases by length, preferring a sentence break to a mid-sentence cut.
  const text = cue[lang];
  const position = (seconds - cue.from) / (cue.to - cue.from) * text.length;
  let from = 0;
  while (text.length - from > 64) {
    const part = text.slice(from, from + 65);
    const stop = Math.max(part.lastIndexOf('. '), part.lastIndexOf('? '), part.lastIndexOf('! '));
    const space = part.lastIndexOf(' ');
    const end = from + (stop >= 31 ? stop + 1 : space > 0 ? space : 64);
    if (position < end) return text.slice(from, end);
    from = end + Number(text[end] === ' ');
  }
  return text.slice(from);
}

export function filmLanguage(chosen?: Language, browser = globalThis.navigator?.language) {
  return chosen ?? (/^fr(-|$)/i.test(browser ?? '') ? 'fr' : 'en');
}
