/** @verifies docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.241 */
/** @spec docs/BACKLOG.md#O1-69 | docs/BROADCAST.md §7.1 | docs/DESIGN_SYSTEM_APP.md §14.127 | docs/MANUAL_PLAN.md §10.109 */
/** @verifies docs/BACKLOG.md#O1-69 | docs/BROADCAST.md §7.1 | docs/DESIGN_SYSTEM_APP.md §14.127 | docs/MANUAL_PLAN.md §10.109 */
/** A founding party colonizes a wild world, then the sovereign reads the news.
 * Career: prepareCareer.ts gate founders. Mouse and keyboard from the home page. */
import { expect as check, test, type Locator } from '@playwright/test';
import { openTab } from './shipTabs';
import { tabTo } from './tabTo';
import { wheelTo } from './wheelTo';

/** A loaded machine draws the chart slowly: every wait is generous. */
const expect = check.configure({ timeout: 45_000 });
test.use({ actionTimeout: 60_000, navigationTimeout: 90_000 });
const english: Record<string, string> = { Human: 'Human', Forged: 'Forged', Vess: 'Vess' };
const french: Record<string, string> = { Human: 'Humain', Forged: 'Forgé', Vess: 'Vess' };

test('The news names the people who landed on a new colony', async ({ page }, info) => {
  test.setTimeout(1_200_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) errors.push(m.text());
  });
  const key = (value: string) => page.keyboard.press(value);
  const shot = async (name: string) => {
    await page.waitForTimeout(500);
    await page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92 });
  };
  const button = (name: string | RegExp, parent?: Locator) =>
    (parent ?? page).getByRole('button', { name, exact: typeof name === 'string' });
  const nav = page.getByRole('navigation', { name: 'Main' });
  const enter = async (label: string, text: string) => {
    await page.getByLabel(label, { exact: true }).click();
    await key('Control+a');
    await page.keyboard.type(text);
  };

  await page.goto('/');
  await enter('E-mail', 'jump-17936@atg.local');
  await key('Tab');
  await key('Control+a');
  await page.keyboard.type('OrbitStage-47');
  await key('Enter');
  await expect(button(/Ormir/, nav)).toBeVisible();
  await expect(page.locator('.galaxy-label--owned').first()).toBeVisible();

  // The founding party waits aboard at home. Take the helm and leave for a wild world.
  const destination = 'Draliv';
  await key('f');
  const roster = page.getByRole('complementary', { name: 'Fleet roster' });
  await button(/Invitation/, roster).click();
  await button('Command ship').click();
  const helm = page.getByRole('complementary', { name: /Invitation/ });
  // A wild world takes a colonizer, loaded at home. The founding stores follow it.
  await openTab(helm, 'Cabin');
  await button('Load colonizer', helm).click();
  await expect(helm.getByText('Colonizer aboard')).toBeVisible();
  await button('Send ship', helm).click();
  const select = page.getByRole('combobox', { name: 'Choose destination' });
  await expect(select.getByRole('option', { name: destination, exact: true })).toHaveCount(1);
  await select.click();
  await page.keyboard.type(destination);
  await key('Enter');
  const course = page.getByRole('dialog', { name: 'Review course' });
  await expect(course).toContainText(destination);
  await button('Launch', course).click();
  await expect(course).toHaveCount(0);
  await expect(helm.locator('.helm-signal')).toContainText(/in orbit/i, { timeout: 200_000 });
  await openTab(helm, 'Cabin');
  const settlers = helm.getByRole('region', { name: 'Settlers' });

  // The mix the player sees aboard, before anyone lands.
  // One line per people. Its age bands are listed inside, without a total.
  const aboard = settlers
    .getByRole('list', { name: 'Who travels' })
    .getByRole('listitem')
    .filter({ has: page.locator('strong') });
  await expect(aboard.first()).toBeVisible();
  const mix = (await aboard.allInnerTexts()).map((text) => {
    const match = text.match(/(Human|Forged|Vess)\D*([\d.,]+)(k?)/);
    if (!match) throw Error('Unreadable manifest line: ' + text);
    const size = Number(match[2]!.replace(',', '')) * (match[3] ? 1000 : 1);
    return { people: match[1]!, size };
  });
  const order = [...mix].sort((a, b) => b.size - a.size).map((line) => line.people);
  console.info('Aboard:', JSON.stringify(mix), '-> expected order', order.join(', '));
  await shot('01-aboard');
  await button('Colonize', helm).click();
  await button('Confirm establishment').click();
  await expect(page.getByRole('timer', { name: /^Colony founding/ }).first()).toBeVisible();
  await shot('02-establishing');
  // Three game days, then the colony joins the rail.
  await expect(button(destination, nav)).toBeVisible({ timeout: 200_000 });

  const listed = (names: Record<string, string>, and: string) =>
    order
      .map((people) => names[people])
      .join(', ')
      .replace(/, ([^,]+)$/, ` ${and} $1`);
  const report = {
    en: `has established a colony on ${destination}. Its settlers are ${listed(english, 'and')}. The new settlement is now on the chart.`,
    fr: `a fondé une colonie sur ${destination}. Ses colons appartiennent ${order.length > 1 ? 'aux peuples' : 'au peuple'} ${listed(french, 'et')}. Elle figure désormais sur la carte.`,
  };
  const speak = async (language: 'Français' | 'English') => {
    await button(/^(Bridge settings|Réglages de passerelle)$/).click();
    await page.getByRole('radio', { name: language, exact: true }).click();
    await key('Escape');
  };
  const views = [
    ['1440', 1440, 900],
    ['1152', 1152, 720],
    // A phone held sideways lays the page out on 1280 points (index.html).
    ['phone', 1280, 533],
  ] as const;

  for (const lang of ['en', 'fr'] as const) {
    const fr = lang === 'fr';
    if (fr) await speak('Français');
    for (const [view, width, height] of views) {
      await page.setViewportSize({ width, height });
      await key('n');
      const tv = page.getByRole('region', {
        name: fr ? 'Récepteur du journal télévisé' : 'Relay news receiver',
      });
      const lines = tv.locator('.relay-lines');
      await expect(lines).toContainText(report[lang], { timeout: 20_000 });
      await button(fr ? 'Bulletin complet' : 'Full report', tv).click();
      await expect(lines).toHaveAttribute('data-copy', 'full');
      await expect(lines).toContainText(report[lang]);
      const transcript = tv.locator('.relay-transcript');
      await expect(tv).toBeInViewport({ ratio: 0.99 });
      const size = await transcript.evaluate((e) => ({
        hidden: e.scrollHeight - e.clientHeight,
        wide: e.scrollWidth - e.clientWidth,
      }));
      console.info(`Report ${lang} ${view}:`, JSON.stringify(size));
      expect(size.wide).toBeLessThanOrEqual(1);
      await shot(`03-news-${lang}-${view}`);
      if (size.hidden > 1) {
        // The keyboard reaches the end of a long report.
        await tabTo(transcript);
        await key('End');
        await expect
          .poll(() => transcript.evaluate((e) => e.scrollHeight - e.clientHeight - e.scrollTop))
          .toBeLessThanOrEqual(2);
        await shot(`03-news-${lang}-${view}-end`);
      }
      await button(fr ? 'Fermer la télévision' : 'Close TV', tv).click();
      await expect(tv).toHaveCount(0);
    }
    // The Codex says the same thing, in the language of the bridge.
    await page.setViewportSize({ width: 1440, height: 900 });
    await button('Codex', page.getByRole('navigation', { name: fr ? 'Navigation principale' : 'Main' })).click();
    const book = page.getByRole('dialog', { name: 'Codex', exact: true });
    await key('/');
    const chapter = fr ? 'Cabine d’écoute' : 'Audio';
    await page.keyboard.type(fr ? 'Cabine' : chapter);
    await book
      .getByRole('option')
      .filter({ hasText: chapter })
      .first()
      .click();
    const paragraph = book.getByText(
      fr ? 'nomme les peuples des colons débarqués' : 'with the peoples of the settlers who landed',
    );
    for (const [view, width, height] of views) {
      await page.setViewportSize({ width, height });
      await wheelTo(paragraph);
      await expect(paragraph).toBeInViewport();
      await shot(`04-codex-${lang}-${view}`);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await key('Escape');
    await expect(book).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});
