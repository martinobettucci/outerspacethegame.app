/** @spec docs/BACKLOG.md#O1-98 | docs/DESIGN_SYSTEM_APP.md §14.147 */
/** @verifies docs/BACKLOG.md#O1-98 | docs/DESIGN_SYSTEM_APP.md §14.147 | docs/MANUAL_PLAN.md §10.131 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LanguageScope } from '../i18n/session';
import { FollowKey } from './ShipInstrument';
import { FollowNote } from './FollowNote';

const key = (lang: 'en' | 'fr', tracking: boolean) =>
  renderToStaticMarkup(
    <LanguageScope lang={lang}><FollowKey tracking={tracking} toggle={() => {}} /></LanguageScope>,
  );
const note = (lang: 'en' | 'fr', change?: { following: boolean; name: string }) =>
  renderToStaticMarkup(<FollowNote lang={lang} change={change} />);

describe('key that follows a craft', () => {
  it.each([
    ['en', false, 'Follow', 'Follow ship'],
    ['en', true, 'Following', 'Following ship'],
    ['fr', false, 'Suivre', 'Suivre le vaisseau'],
    ['fr', true, 'Suivi', 'Suivi du vaisseau'],
  ] as const)('shows its word in %s when following is %s', (lang, tracking, word, spoken) => {
    const html = key(lang, tracking);
    expect(html).toContain('>' + word + '</span>');
    expect(html).toContain('aria-label="' + spoken + '"');
    expect(html).toContain('aria-pressed="' + tracking + '"');
    expect(html).toContain('<svg');
    expect(spoken.startsWith(word)).toBe(true);
  });
});

describe('sentence of the chart', () => {
  it.each([
    ['en', true, 'The chart follows Probe'],
    ['en', false, 'The chart stays here'],
    ['fr', true, 'La carte suit Probe'],
    ['fr', false, 'La carte reste ici'],
  ] as const)('says the change in %s when following becomes %s', (lang, following, sentence) => {
    expect(note(lang, { following, name: 'Probe' })).toContain('<p role="status">' + sentence + '</p>');
  });
  it('says nothing when the following has not changed', () => {
    // The live region stays, so that the next sentence is read aloud.
    expect(note('en')).toBe('<div class="chart-follow-note" aria-live="polite"></div>');
  });
});
