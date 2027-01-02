/** @spec docs/BACKLOG.md#O1-36 | docs/OVERHAUL.md §O1.36 | docs/DESIGN_SYSTEM_APP.md §14.50 | docs/MANUAL_PLAN.md §1/6/10.28 */
import type { CodexSectionId } from './route';
import { HANDBOOK_PLATES, type HandbookLang } from './handbookPlates';
import { rankEntries } from './handbookIndex';
import type { HandbookMatchRow } from './HandbookMatches';
type Page = { id: CodexSectionId; title: string; requires?: 'crusader' };
export function readerPages<T extends Page>(pages: readonly T[], registry: boolean, carrier: boolean) {
  return pages.filter(
    (page) =>
      (page.id !== 'registry' || registry) &&
      ((page.id !== 'crusader' && page.requires !== 'crusader') || carrier),
  );
}

export function searchTopics(
  allowed: readonly Page[],
  query: string,
  lang: HandbookLang,
): HandbookMatchRow[] {
  const entries = allowed.map(({ id, title }) => {
    const { en, fr } = HANDBOOK_PLATES[id];
    return {
      id,
      en: { ...en, title, terms: [en.title, ...en.terms] },
      fr: { ...fr, terms: [title, ...fr.terms] },
    };
  });
  return rankEntries(entries, query, lang).map((item) => {
    const excerpt = item.excerpt;
    // A matched word can occur in a label and several aliases. Prefer the
    // short exact term and keep only aliases that add new matched words.
    const terms = item.matchedTerms
      .filter((t) => t.highlights.length)
      .sort((a, b) => a.text.length - b.text.length);
    let text = excerpt.text;
    const spans = [...excerpt.highlights];
    if (!spans.length && terms.length) {
      const seen = new Set(
        item.title.highlights.map((span) => item.title.text.slice(span.start, span.end).toLowerCase()),
      );
      for (const term of terms) {
        const words = term.highlights.map((s) => term.text.slice(s.start, s.end).toLowerCase());
        if (words.every((word) => seen.has(word))) continue;
        for (const word of words) seen.add(word);
        const offset = text.length + 3;
        text += ' · ' + term.text;
        for (const s of term.highlights) spans.push({ start: offset + s.start, end: offset + s.end });
      }
    }
    return { id: item.id, title: item.title.text, text, spans, fallback: item.fallback };
  });
}
