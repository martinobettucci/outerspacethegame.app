/** @spec docs/BACKLOG.md#O1-98 | docs/DESIGN_SYSTEM_APP.md §14.147 | docs/MANUAL_PLAN.md §10.131 */
/** @verifies docs/BACKLOG.md#O1-98 | docs/DESIGN_SYSTEM_APP.md §14.147 */
/** What the key that follows a craft must do, whatever the craft, the screen and
 * the hand. Shared by the journey of the key and by the Crusader. */
import { expect, type Locator, type Page } from '@playwright/test';
import type { Lang } from './views';

export const FOLLOW_WORDS = {
  en: { spoken: /^(Follow|Following) ship$/, follow: 'Follow', following: 'Following', stays: 'The chart stays here', follows: 'The chart follows ',
    strip: 'Active fleet operations' },
  fr: { spoken: /^(Suivre le|Suivi du) vaisseau$/, follow: 'Suivre', following: 'Suivi', stays: 'La carte reste ici', follows: 'La carte suit ',
    strip: 'Opérations de flotte actives' },
} as const;

export const followKey = (helm: Locator, lang: Lang) =>
  helm.getByRole('button', { name: FOLLOW_WORDS[lang].spoken });
export const followNote = (page: Page) => page.locator('.chart-follow-note').getByRole('status');
export const followRingOf = (page: Page) => page.locator('.chart-follow-ring:visible');

/** Two things on the screen that share no pixel. */
export async function apart(first: Locator, second: Locator, what: string) {
  const a = (await first.boundingBox())!, b = (await second.boundingBox())!;
  const clear = a.x + a.width <= b.x + 0.5 || b.x + b.width <= a.x + 0.5 ||
    a.y + a.height <= b.y + 0.5 || b.y + b.height <= a.y + 0.5;
  expect(clear, `${what}: ${JSON.stringify(a)} covers ${JSON.stringify(b)}`).toBe(true);
}

/** The head of the panel, and the panel beside the works strip. */
export async function headIsClear(page: Page, helm: Locator, lang: Lang) {
  await apart(helm.locator('.helm-plate>img'), helm.locator('.helm-plate small'), 'picture on the class');
  const strip = page.getByRole('region', { name: FOLLOW_WORDS[lang].strip });
  if (await strip.count()) await apart(helm, strip, 'panel on the works strip');
}

/** The sentence is read, and covers nothing that has to be read. */
export async function said(page: Page, helm: Locator, lang: Lang, sentence: string) {
  const line = followNote(page);
  await expect(line).toHaveText(sentence);
  await apart(line, helm, 'sentence on the panel');
  const strip = page.getByRole('region', { name: FOLLOW_WORDS[lang].strip });
  if (await strip.count()) await apart(line, strip, 'sentence on the works strip');
  const notices = page.locator('.galaxy-notice:visible');
  for (let i = 0; i < await notices.count(); i++) await apart(line, notices.nth(i), 'sentence on a notice');
}

/** Takes the key once and reads everything that answers. */
export async function press(page: Page, helm: Locator, lang: Lang, name: string, on: boolean,
  act: (key: Locator) => Promise<void>, seen?: () => Promise<void>) {
  const words = FOLLOW_WORDS[lang], key = followKey(helm, lang);
  await act(key);
  await expect(followRingOf(page)).toHaveAttribute('data-follow', on ? 'on' : 'off');
  await seen?.();
  await expect(key).toHaveText(on ? words.following : words.follow);
  await expect(key).toHaveAttribute('aria-pressed', String(on));
  await said(page, helm, lang, on ? words.follows + name : words.stays);
}
