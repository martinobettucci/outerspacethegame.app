/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @verifies docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @verifies docs/BACKLOG.md#O6-23 | docs/OVERHAUL.md §O6.1/13/23 | docs/DAT.md §14.26 */
/** @spec docs/BACKLOG.md#O6-23 | docs/OVERHAUL.md §O6.1/13/23 | docs/DAT.md §14.26 */
import { localRun } from '../localRun';
/** @verifies docs/BACKLOG.md#O1-36 | docs/OVERHAUL.md §O1.36 | docs/DESIGN_SYSTEM_APP.md §14.50 | docs/MANUAL_PLAN.md §1/6/10.28 */
/** @spec docs/BACKLOG.md#O1-36 | docs/OVERHAUL.md §O1.36 | docs/DESIGN_SYSTEM_APP.md §14.50 | docs/MANUAL_PLAN.md §1/6/10.28 */
import { expect, test, type Locator } from '@playwright/test';
const small = process.env.ATG_SMALL_VIEW === '1';
const backup = process.env.ATG_VIEW_OFF === '1';
const carrier = process.env.ATG_PRIVATE_PAGE === '1';
test.use({
  ...(backup
    ? { launchOptions: { executablePath: localRun('played').executablePath, args: ['--disable-webgl'] } }
    : {}),
  viewport: small ? { width: 1152, height: 720 } : { width: 1366, height: 840 },
  contextOptions: { reducedMotion: small ? 'reduce' : 'no-preference' },
});

test('Find a chapter by instrument and restore a reading position', async ({ page }, info) => {
  test.setTimeout(110000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (
      m.type() === 'error' &&
      !m.text().includes('401 (Unauthorized)') &&
      !(
        backup &&
        /THREE.WebGLRenderer: (Error creating WebGL context|A WebGL context could not be created)/i.test(
          m.text(),
        )
      )
    )
      errors.push(m.text());
  });
  const key = (k: string) => page.keyboard.press(k);
  const wait = (n: number) => page.waitForTimeout(n);
  const shot = async (name: string) => {
    await wait(440);
    await page.screenshot({ path: info.outputPath(name + '.jpeg'), quality: 95, type: 'jpeg' });
  };
  const button = (name: string | RegExp, root?: Locator) =>
    (root ?? page).getByRole('button', { name, exact: typeof name === 'string' });
  const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
  const enter = async (label: string, text: string) => {
    await page.getByLabel(label, { exact: true }).click();
    await key('Control+a');
    await page.keyboard.type(text);
  };
  await page.goto('/');
  if (!carrier) await button('No account? Awaken a new Sovereign').click();
  await enter('E-mail', carrier ? 'jump-17936@atg.local' : 'librarian@atg.local');
  await key('Tab');
  await page.keyboard.type(carrier ? 'OrbitStage-47' : 'Watch-bridge-47');
  if (!carrier) {
    await enter('Sovereign name', 'Callisto');
    await page.getByRole('radio', { name: 'Civic', exact: true }).click();
    await button('Awaken').click();
  } else await key('Enter');
  await expect(nav).toBeVisible({ timeout: 26000 });
  const book = button('Codex', nav);
  const reader = page.getByRole('dialog', { name: 'Codex', exact: true });
  const search = reader.getByRole('searchbox');
  const article = reader.getByRole('article');
  const heading = (name: string) => article.getByRole('heading', { name, exact: true });
  const topics = reader.getByRole('option');
  await book.click();
  await expect(heading('Cargo & the hold')).toBeVisible();
  await expect(search).toBeVisible();
  await expect(
    reader.locator(backup ? '.hb-wheel svg' : '.hb-wheel canvas[data-painted=yes]'),
  ).toBeVisible();
  await shot('01-open');
  if (carrier) await expect(button('Flying colony', reader)).toBeVisible();
  else await expect(button('Flying colony', reader)).toHaveCount(0);
  await key('/');
  await expect(search).toBeFocused();
  await expect(search).toHaveValue('');
  await page.keyboard.type('crusader');
  await expect(search).toHaveValue('crusader');
  await expect(topics).toHaveCount(carrier ? 1 : 0);
  await shot('02-licence');
  if (carrier) {
    await key('Enter');
    await expect(heading('Flying colony')).toBeVisible();
    await shot('03-private');
  } else {
    await expect(reader).not.toContainText(/Crusader|Flying colony/i);
    await key('Escape');
    await expect(search).toHaveValue('');
    await expect(reader).toBeVisible();
  }
  await search.click();
  await page.keyboard.type('buildings');
  await expect(topics).toHaveCount(1);
  await key('ArrowDown');
  await expect(reader.getByRole('listbox')).toBeFocused();
  const wheel = reader.locator(backup ? '.hb-wheel svg' : '.hb-wheel canvas');
  const before = await wheel.screenshot({ path: info.outputPath('needle-before.png') });
  await key('Enter');
  await expect(heading('Buildings')).toBeVisible();
  await expect(article).toBeFocused();
  await wait(540);
  {
    const after = await wheel.screenshot({ path: info.outputPath('needle-after.png') });
    expect(before.equals(after)).toBe(false);
    if (small) {
      await wait(390);
      expect(after.equals(await wheel.screenshot({ path: info.outputPath('needle-settled.png') }))).toBe(
        true,
      );
    }
  }
  await key('PageDown');
  await wait(600);
  const location = async () => Math.round((await heading('Buildings').boundingBox())!.y);
  const y = await location();
  expect(y).toBeLessThan(0);
  await shot('04-page');
  await button('Ship gear', reader).click();
  await expect(heading('Ship gear')).toBeVisible();
  await button('Previous page', reader).click();
  await wait(650);
  expect(Math.abs((await location()) - y)).toBeLessThanOrEqual(2);
  await shot('05-restored');
  await button('Next page', reader).click();
  await expect(heading('Ship gear')).toBeVisible();
  await key('Escape');
  await expect(reader).toHaveCount(0);
  await expect(book).toBeFocused();
  if (carrier) {
    await button('Bridge settings').click();
    await page.getByRole('radio', { name: 'Français', exact: true }).click();
    await key('Escape');
    await book.click();
    await button('Dock du Crusader', reader).click();
    await expect(heading('Dock du Crusader')).toBeVisible();
    await expect(article).toContainText('Le Crusader est une colonie qui reste toujours en vol.');
    await expect(article).toContainText('quais volants');
    await expect(article).not.toContainText('Flying colony');
    await shot('08-colonie-volante');
    await key('Escape');
    await expect(reader).toHaveCount(0);
  } else {
    await button('Bridge settings').click();
    await page.getByRole('radio', { name: 'Français', exact: true }).click();
    await key('Escape');
    await book.click();
    await expect(search).toHaveAccessibleName('Trouver un chapitre');
    await expect(button('Page précédente', reader)).toBeDisabled();
    await search.click();
    await page.keyboard.type('equipage');
    await expect(topics.first()).toContainText('rations');
    await shot('06-francais');
    await topics.first().click();
    await expect(heading('Tour de contrôle')).toBeVisible();
    await expect(article).toContainText('FRANÇAIS');
    await expect(heading('Programmes de vol')).toBeVisible();
    await expect(article).toContainText('Dans Flotte, sélectionnez une coque avec équipage');
    await expect(article).not.toContainText('ARTICLE EN ANGLAIS');
    await shot('07-flight');
    await key('/');
    await page.keyboard.type('gisement');
    await key('ArrowDown');
    await key('Escape');
    await expect(search).toHaveValue('');
    await expect(search).toBeFocused();
    await key('Escape');
    await expect(reader).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});
