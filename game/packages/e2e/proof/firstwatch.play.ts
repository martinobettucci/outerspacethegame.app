/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
/** @verifies docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
/** @spec docs/BACKLOG.md#O1-30 | docs/FIRST_HOUR.md §1–2 | docs/GAME_BOOK.md §0/4/19 | docs/DESIGN_GUIDE.md §17/19 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/MANUAL_PLAN.md §10.8 | docs/DAT.md §14.12 */
/** @verifies docs/BACKLOG.md#O1-30 | docs/FIRST_HOUR.md §1–2 | docs/GAME_BOOK.md §0/4/19 | docs/DESIGN_GUIDE.md §17/19 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/MANUAL_PLAN.md §10.8 | docs/DAT.md §14.12 */
import { expect, test, type Locator } from '@playwright/test';
import { confirmSpend } from './confirmUnlock';

const small = process.env.ATG_SMALL_VIEW === '1';
test.use({
  viewport: small ? { width: 1152, height: 720 } : { width: 1366, height: 840 },
  contextOptions: { reducedMotion: small ? 'reduce' : 'no-preference' },
});

test('Two captains use the lesson tuner, build their own telescope and return', async ({ page }, info) => {
  test.setTimeout(215000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) errors.push(m.text());
  });
  const key = (value: string) => page.keyboard.press(value);
  const wait = (n: number) => page.waitForTimeout(n);
  const shot = async (name: string) => {
    await wait(340);
    await page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 94 });
  };
  const button = (name: string | RegExp, parent?: Locator) =>
    (parent ?? page).getByRole('button', { name, exact: typeof name === 'string' });
  const dial = page.getByRole('slider', { name: 'Lesson tuner' });
  const school = page.getByRole('dialog', { name: 'Training receiver' });
  const french = page.getByRole('dialog', { name: 'Récepteur de formation' });
  const panel = page.locator('.flight-school');
  const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
  const room = () => button('First watch', nav);
  const frame = panel.locator('.flight-school-display canvas');
  const enter = async (label: string, text: string) => {
    await page.getByLabel(label, { exact: true }).click();
    await key('Control+a');
    await page.keyboard.type(text);
  };
  const auth = async (id: string, name?: string) => {
    if (name) await button('No account? Awaken a new Sovereign').click();
    await enter('E-mail', id + '@atg.local');
    await key('Tab');
    await key('Control+a');
    await page.keyboard.type('Watch-bridge-47');
    if (name) {
      await enter('Sovereign name', name);
      await page.getByRole('radio', { name: 'Civic', exact: true }).click();
      await button('Awaken').click();
    } else await button('Enter the Silence').click();
    await expect(nav).toBeVisible({ timeout: 25000 });
    await expect(page.locator('.galaxy-label--owned').first()).toBeVisible();
  };
  const exit = async () => {
    await button(/^(Log out|Déconnexion)$/).click();
    await expect(button('Enter the Silence')).toBeVisible();
  };
  await page.goto('/');
  await auth('opening-0', 'Pathfinder');
  await expect(school).toHaveCount(0);
  await room().click();
  await expect(school).toBeFocused();
  await expect(school).toContainText('0 of 7 complete');
  await expect(frame).toBeVisible();
  await wait(600);
  await shot('01-home');
  const initial = await frame.screenshot();
  await wait(840);
  expect((await frame.screenshot()).equals(initial)).toBe(small);
  await key('Escape');
  await expect(room()).toBeFocused();
  await key('h');
  await expect(school).toBeVisible();
  const grip = button('Move receiver with arrow keys', school);
  await grip.click();
  await key('Shift+ArrowLeft');
  await expect(panel).toHaveAttribute('data-dock', 'free');
  await button('Dock left', school).click();
  await expect(panel).toHaveAttribute('data-dock', 'left');
  const left = (await panel.boundingBox())!,
    rail = (await nav.boundingBox())!;
  expect(left.x).toBeGreaterThanOrEqual(rail.x + rail.width);
  await button('Passer en français', school).click();
  await expect(french).toBeVisible();
  await expect(french).toContainText('Votre terrain');
  await shot('02-port');
  await button('Aller à la surface', french).click();
  await expect(panel).toHaveCount(0);
  await page.getByTestId('planet-canvas').waitFor();
  await key('h');
  await expect(button(/^Leçon 1, .*terminée/, french)).toBeVisible();
  await expect(french).toHaveAttribute('data-dock', 'left');
  await button('Ancrer à droite', french).click();
  await button('Switch to English', french).click();
  await expect(school).toBeVisible();
  await dial.click();
  await key('Home');
  await key('ArrowRight');
  await expect(dial).toHaveAttribute('aria-valuetext', 'The telescope');
  await wait(2700);
  await shot('03-lens');
  await button('Find the telescope', school).click();
  const card = page.getByRole('article', { name: /^telescope/i });
  await expect(card).toBeFocused();
  await expect(page.getByLabel('Active works')).toHaveCount(0);
  await shot('04-card');
  await button('Place', card).click();
  const tile = button(/^Tile 3 —/i);
  await tile.waitFor();
  await key('h');
  await expect(button('Resume placement', school)).toBeVisible();
  await key('Escape');
  await expect(panel).toHaveCount(0);
  await expect(button('Cancel placement')).toBeVisible();
  await room().click();
  await button('Resume placement', school).click();
  await expect(panel).toHaveCount(0);
  await expect(button('Cancel placement')).toBeVisible();
  const box = (await tile.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await confirmSpend(page);
  await expect(tile).toHaveAttribute('data-occupied', 'true', { timeout: 14000 });
  await key('h');
  await expect(school).toContainText('Construction is under way');
  await shot('05-building');
  await expect(button(/^Lesson 2, .*completed/, school)).toBeVisible({ timeout: 80000 });
  await expect(school).toContainText('Your telescope is online');
  await shot('06-live');
  await button(/^Lesson 3,/, school).click();
  await key('ArrowRight');
  await key('Enter');
  await expect(panel.getByRole('heading')).toHaveText('The mine');
  await wait(3200);
  await shot('07-mine');
  await button(/^Lesson 5,/, school).click();
  await wait(1700);
  await shot('08-greenhouse');
  await button(/^Lesson 6,/, school).click();
  await wait(1700);
  await shot('09-shift');
  await button(/^Lesson 3,/, school).click();
  await wait(1800);
  await shot('10-probe');
  await button('Go to surface', school).click();
  const pad = page.getByRole('article', { name: /^probe pad/i });
  await expect(pad).toBeFocused();
  await expect(page.getByLabel('Active works')).toHaveCount(0);
  await key('h');
  await button(/^Lesson 7,/, school).click();
  await wait(2700);
  await shot('11-watch');
  await button('Passer en français', school).click();
  await button('Ancrer à gauche', french).click();
  await key('Escape');
  await expect(panel).toHaveCount(0);
  await exit();
  await auth('outpost-0', 'Waypoint');
  await room().click();
  await expect(school).toContainText('0 of 7 complete');
  await expect(school).toHaveAttribute('data-dock', 'right');
  await shot('12-second');
  await key('Escape');
  await exit();
  await auth('opening-0');
  await expect(panel).toHaveCount(0);
  await button('Codex', nav).click();
  await button('Formation · École de pilotage').click();
  await expect(french).toBeVisible();
  await expect(french).toHaveAttribute('data-dock', 'left');
  await expect(button(/^Leçon 1, .*terminée/, french)).toBeVisible();
  await expect(button(/^Leçon 2, .*terminée/, french)).toBeVisible();
  await button(/^Leçon 2,/, french).click();
  await expect(french).toContainText('Relecture');
  await shot('13-return');
  await key('Escape');
  await expect(panel).toHaveCount(0);
  await expect(button('Formation', nav)).toBeEnabled();
  expect(errors).toEqual([]);
});
