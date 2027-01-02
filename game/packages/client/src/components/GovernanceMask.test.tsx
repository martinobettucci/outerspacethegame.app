/** @spec docs/BACKLOG.md#O4-20 | docs/GAME_BOOK.md §11 | docs/DESIGN_SYSTEM_APP.md §14.108 */
/** @verifies docs/BACKLOG.md#O4-20 | docs/GAME_BOOK.md §11 | docs/DESIGN_SYSTEM_APP.md §14.108 | CLAUDE.md §18 */
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { LanguageScope } from '../i18n/session';
import { GovernanceMask } from './GovernanceMask';

const read = (lost: number, lang: 'en' | 'fr') => renderToStaticMarkup(
  <LanguageScope lang={lang}>
    <GovernanceMask allowed={12} lost={Array.from({ length: lost }, (_, i) => `tech-${i}`)} />
  </LanguageScope>,
).replace(/<[^>]+>/g, '');

it.each(['en', 'fr'] as const)('says nothing about loss when nothing is lost (%s)', (lang) => {
  const text = read(0, lang);
  expect(text).toContain('12');
  expect(text).not.toMatch(/lost|perdu/);
  expect(text).not.toMatch(/[-−]0/);
});

it('counts and names what a governor takes away, in agreement', () => {
  expect(read(1, 'en')).toContain('−1 lost');
  expect(read(1, 'fr')).toContain('−1 perdu');
  expect(read(1, 'fr')).not.toContain('perdus');
  expect(read(2, 'fr')).toContain('−2 perdus');
});
