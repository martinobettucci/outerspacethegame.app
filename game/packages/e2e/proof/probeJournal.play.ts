/** @verifies docs/BACKLOG.md#O1-114 | docs/DESIGN_SYSTEM_APP.md §14.202 | docs/MANUAL_PLAN.md §10.180 */
/** @spec docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150 | docs/DESIGN_SYSTEM.md §1.5 | docs/DESIGN_SYSTEM_APP.md §14.160 | docs/MANUAL_PLAN.md §10.137 */
/** @verifies docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150 | docs/DESIGN_SYSTEM.md §1.5 | docs/DESIGN_SYSTEM_APP.md §14.160 | docs/MANUAL_PLAN.md §10.137 */
import { devices, expect, test, type Locator } from '@playwright/test';
import { JOURNAL_OPACITY } from '@atg/shared';
import { cameraKeys } from './cameraKeys';

// A fresh flyingRadar.sql sky per view. Cover lasts 36 seconds at ×2400.
// All the contact, the flight and both openings happen at the bridge.
const fr = process.env.ATG_PROOF_LANG === 'fr';
const phone = process.env.ATG_PHONE_VIEW === '1';
const { defaultBrowserType: _, ...mobile } = devices['Pixel 7 landscape'];
test.use(phone ? mobile : { viewport: { width: 1440, height: 900 } });

test('the last reading survives a passage but cannot be chosen', async ({ page }, info) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  const press = (item: Locator) => phone ? item.tap() : item.click();
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const image = (name: string) => page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92 });
  const index = page.getByRole('combobox', { name: fr ? 'Contacts galactiques' : 'Galaxy contact index', exact: true });
  const destinations = page.getByRole('combobox', { name: fr ? 'Choisir la destination' : 'Choose destination', exact: true });
  const world = 'Aster Vale', scout = fr ? 'Farwatch N1' : 'Farwatch L1';
  const worldOption = index.getByRole('option', { name: world, exact: true });
  const key = button(fr ? 'Journal de la sonde' : 'Probe journal');
  const book = page.locator('#journal-reading');
  const mark = page.locator('.journal-marks [data-memory="planet"]').filter({ hasText: world });
  const card = page.getByRole('complementary', { name: world, exact: true });
  const ship = button(fr ? 'Envoyer le vaisseau' : 'Send ship');
  const turn = button(fr ? 'Changer de cap' : 'Change course');

  async function choose(list: Locator, name: string) {
    await expect(list.getByRole('option', { name, exact: false }).first()).toBeAttached();
    const steps = (await list.getByRole('option').allTextContents()).findIndex(label => label.trim().startsWith(name));
    expect(steps, name).toBeGreaterThan(0);
    await list.click();
    await page.keyboard.press('Home');
    for (let i = 0; i < steps; i++) await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
  }

  await page.goto('/');
  await press(page.getByLabel('E-mail', { exact: true }));
  await page.keyboard.type('demo@atg.local');
  await press(page.getByLabel('Password', { exact: true }));
  await page.keyboard.type('demo-password-1');
  await page.keyboard.press('Enter');
  await expect(page.locator('.galaxy-label--owned').first()).toBeVisible({ timeout: 60_000 });
  if (fr) {
    await press(button('Bridge settings'));
    await press(page.getByRole('radio', { name: 'Français', exact: true }));
    await page.keyboard.press('Escape');
  }
  await choose(index, scout);
  await expect(worldOption).toHaveCount(0);
  await expect(key).toHaveAttribute('aria-pressed', 'false');
  await image('01-unknown');
  await press(ship);
  await expect(destinations.getByRole('option', { name: world })).toHaveCount(0);
  await choose(destinations, 'Lowhaven');
  await expect(page.getByRole('dialog', { name: fr ? 'Vérifier la route' : 'Review course' })).toContainText('Lowhaven');
  await press(button(fr ? 'Lancer' : 'Launch'));
  await expect(turn).toBeVisible({ timeout: 20_000 });
  await press(button(fr ? 'Cadrer la portée' : 'Frame range'));
  await expect(worldOption).toHaveCount(1, { timeout: 60_000 });
  await expect(page.locator('.galaxy-label', { hasText: world })).toBeInViewport({ timeout: 18_000 });
  await image('02-live');
  // Keep the entire stretch behind us in view all the way to arrival.
  await cameraKeys(page, press);
  for (let i = 0; i < 4; i++) await press(button(fr ? 'Dézoomer' : 'Zoom out'));
  await expect(worldOption).toHaveCount(0, { timeout: 70_000 });
  await expect(page.locator('.galaxy-label', { hasText: world })).toHaveCount(0);
  await expect(mark).toHaveCount(0);
  await press(key);
  await expect(key).toHaveAttribute('aria-pressed', 'true');
  await expect(book).toContainText(fr ? 'souvenirs' : 'memories');
  const entry = book.getByRole('listitem').filter({ hasText: world });
  await expect(entry).toContainText(fr ? 'Qualité' : 'Quality', { timeout: 15_000 });
  await expect(entry.locator('time')).toHaveCount(2);
  await expect(entry.getByRole('button')).toHaveCount(0);
  await expect(mark).toBeInViewport();
  await expect(mark).toHaveAttribute('opacity', String(JOURNAL_OPACITY));
  await expect(mark).toHaveCSS('pointer-events', 'none');
  await expect(page.locator('.journal-marks :is(button,a,[tabindex],[role])')).toHaveCount(0);
  await expect(worldOption).toHaveCount(0);
  await image('03-book');
  // Press right on the remembered planet. The empty chart under it
  // receives the gesture and clears the selected probe.
  const circle = await mark.locator('circle').boundingBox();
  if (!circle) throw new Error('Missing remembered planet');
  const chart = page.locator('.galaxy-canvas canvas').first();
  const box = await chart.boundingBox();
  if (!box) throw new Error('Missing chart');
  const position = { x: circle.x + circle.width / 2 - box.x, y: circle.y + circle.height / 2 - box.y };
  if (phone) await chart.tap({ position });
  else await chart.click({ position });
  await expect(book).toHaveCount(0);
  await expect(key).toHaveCount(0);
  await expect(card).toHaveCount(0);
  await expect(mark).toHaveCount(0);
  await image('04-through');
  await choose(index, scout);
  await press(key);
  await expect(mark).toBeInViewport();
  if (phone) await press(key);
  else await page.keyboard.press('Space');
  await expect(key).toHaveAttribute('aria-pressed', 'false');
  await expect(book).toHaveCount(0);
  await expect(mark).toHaveCount(0);
  await image('05-closed');
  await press(turn.or(ship));
  await expect(destinations).toBeVisible();
  await expect(destinations.getByRole('option', { name: world })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await press(key);
  await expect(mark).toBeInViewport();
  await choose(index, 'Lowhaven');
  await expect(page.getByRole('complementary', { name: 'Lowhaven', exact: true })).toBeVisible();
  await expect(book).toHaveCount(0);
  await expect(mark).toHaveCount(0);
  expect(errors).toEqual([]);
});
