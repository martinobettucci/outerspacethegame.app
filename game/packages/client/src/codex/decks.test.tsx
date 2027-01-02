/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
/** @verifies docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
import { CRUSADER } from '@atg/shared';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { deckLabels } from '../i18n/deckLabels';
import { BookLanguage, bookFor } from './language';
import { CODEX_SECTIONS } from './sections';
import { readerPages } from './topics';

it.each(['en', 'fr'] as const)('guides only the owner from the bridge to camera and orders in %s', (lang) => {
  const page = readerPages(CODEX_SECTIONS, false, true).find((p) => p.id === 'crusader')!;
  expect(page.requires).toBe('crusader');
  expect(readerPages(CODEX_SECTIONS, true, false)).not.toContain(page);
  const html = renderToStaticMarkup(<BookLanguage lang={lang}><page.Body lang={lang} planetId={null} /></BookLanguage>);
  const [lead, decks] = html.split('data-passage="decks"');
  expect(lead).toContain(bookFor(lang).pct(CRUSADER.migrationFraction));
  const labels = deckLabels[lang];
  for (const word of [labels.title, labels.areas.stores, labels.areas.article, labels.areas.hulls,
    labels.areas.orders, labels.ticket, labels.frame, labels.open, labels.close, labels.panel])
    expect(decks, word).toContain(word);
  expect(decks).toContain(lang === 'fr' ? 'défiler' : 'scroll');
});
