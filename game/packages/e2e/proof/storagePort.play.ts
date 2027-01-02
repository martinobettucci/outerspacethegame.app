/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O2-37 | docs/FLIGHT.md §5 | docs/DESIGN_SYSTEM_APP.md §14.108 | docs/MANUAL_PLAN.md §10.92 */
/** @verifies docs/BACKLOG.md#O2-37 | docs/FLIGHT.md §5 | docs/DESIGN_SYSTEM_APP.md §14.108 | docs/MANUAL_PLAN.md §10.92 */
/** Storage and its way out, from the home page, with mouse and keyboard.
 * A new Sovereign has no spaceport and cannot store. The prepared `flight`
 * career (TIME_SCALE=3600) stores its hauler, demolishes its only port and
 * still gets the hauler back. Prepare a new database before another run. */
import { devices, expect, test, type Browser, type Page, type TestInfo } from '@playwright/test';
import { openTab } from './shipTabs';
import { tabTo } from './tabTo';
import { wheelTo } from './wheelTo';
import { confirmSpend } from './confirmUnlock';
import { openBlock } from '../tests/panelBlocks';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
const desk = { width: 1440, height: 900 };
const small = { width: 1152, height: 720 };
const words = {
  en: {
    nav: 'Main', fleet: 'Fleet', command: 'Command ship', hauler: 'First hauler', store: 'Warehouse',
    why: 'No active spaceport here: a stored hull would have no berth to leave by. Build a spaceport first.',
  },
  fr: {
    nav: 'Navigation principale', fleet: 'Flotte', command: 'Commander le vaisseau', hauler: 'Premier cargo', store: 'Remiser',
    why: 'Aucun spatioport actif ici : une coque remisée n’aurait aucun quai pour ressortir. Construisez d’abord un spatioport.',
  },
};
type Lang = keyof typeof words;

async function french(page: Page, on: boolean) {
  await page.getByRole('button', { name: on ? 'Bridge settings' : 'Réglages de passerelle', exact: true }).click();
  await page.getByRole('radio', { name: on ? 'Français' : 'English', exact: true }).click();
  await page.keyboard.press('Escape');
}

async function login(page: Page, address: string, password: string) {
  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).click();
  await page.keyboard.type(address);
  await page.getByLabel('Password', { exact: true }).click();
  await page.keyboard.type(password);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('navigation', { name: 'Main', exact: true })).toBeVisible({ timeout: 45_000 });
}

/** Fleet, the hauler, its command: the ship panel as a captain reaches it. */
async function helm(page: Page, lang: Lang) {
  const w = words[lang];
  await page.getByRole('navigation', { name: w.nav, exact: true }).getByRole('button', { name: w.fleet, exact: true }).click();
  await page.getByRole('button', { name: new RegExp(w.hauler) }).first().click();
  await page.getByRole('button', { name: w.command, exact: true }).click();
  const panel = page.getByRole('complementary', { name: w.hauler });
  await expect(panel).toBeVisible();
  return panel;
}

/** The storage button is closed and the reason stands under it. */
async function refusedBeforeTheOrder(page: Page, lang: Lang, file: string, info: TestInfo) {
  const w = words[lang];
  const panel = page.getByRole('complementary', { name: w.hauler });
  await openTab(panel, 'Berth');
  const store = panel.getByRole('button', { name: w.store, exact: true });
  await expect(store).toBeDisabled();
  await expect(store).toHaveAccessibleDescription(w.why);
  const reason = panel.getByText(w.why, { exact: true });
  // On a phone the panel is very short: from its top, turn the wheel over it in
  // small steps until the whole sentence shows.
  const box = (await panel.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.65);
  await page.mouse.wheel(0, -2000);
  await expect(async () => {
    try {
      await expect(reason).toBeInViewport({ ratio: 0.99, timeout: 500 });
    } catch (cut) {
      await page.mouse.wheel(0, 24);
      throw cut;
    }
  }).toPass({ timeout: 30_000, intervals: [100] });
  await page.waitForTimeout(900);
  await page.screenshot({ path: info.outputPath(file + '.jpeg'), type: 'jpeg', quality: 92 });
}

async function onThePhone(browser: Browser, info: TestInfo, address: string, password: string) {
  const context = await browser.newContext({ ...phone, baseURL: info.project.use.baseURL });
  const page = await context.newPage();
  await login(page, address, password);
  await helm(page, 'en');
  await refusedBeforeTheOrder(page, 'en', 'phone-en', info);
  await french(page, true);
  await helm(page, 'fr');
  await refusedBeforeTheOrder(page, 'fr', 'phone-fr', info);
  await context.close();
}

test('a new Sovereign reads why the only cargo cannot be stored yet', async ({ page, browser }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const address = 'storage-' + Date.now() + '@atg.local', password = 'Storage-bridge-47';
  await page.goto('/');
  await page.getByRole('button', { name: 'No account? Awaken a new Sovereign' }).click();
  await page.getByLabel('E-mail', { exact: true }).click();
  await page.keyboard.type(address);
  await page.keyboard.press('Tab');
  await page.keyboard.type(password);
  await page.getByLabel('Sovereign name').click();
  await page.keyboard.type('Sela');
  await page.getByRole('button', { name: 'Awaken' }).click();
  await expect(page.getByRole('navigation', { name: 'Main', exact: true })).toBeVisible({ timeout: 45_000 });

  await helm(page, 'en');
  await refusedBeforeTheOrder(page, 'en', '1440-en', info);
  await page.setViewportSize(small);
  await refusedBeforeTheOrder(page, 'en', '1152-en', info);
  await french(page, true);
  await refusedBeforeTheOrder(page, 'fr', '1152-fr', info);
  await page.setViewportSize(desk);
  await refusedBeforeTheOrder(page, 'fr', '1440-fr', info);
  await french(page, false);
  await onThePhone(browser, info, address, password);
  expect(errors).toEqual([]);
});

test('a stored hauler comes out although its world has lost its only port', async ({ page, browser }, info) => {
  test.setTimeout(420_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const shot = async (name: string) => {
    await page.waitForTimeout(1200);
    await page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92 });
  };
  await login(page, 'flight-2628@atg.local', 'OrbitStage-47');
  const nav = page.getByRole('navigation', { name: 'Main', exact: true });
  let panel = await helm(page, 'en');
  await openTab(panel, 'Berth');
  const store = panel.getByRole('button', { name: 'Warehouse', exact: true });
  await expect(store).toBeEnabled();
  await wheelTo(store);
  await shot('1-port-standing');
  await store.click();
  await openTab(panel, 'Berth');
  await expect(panel.getByRole('button', { name: 'Retrieve', exact: true })).toBeVisible();

  await nav.getByRole('group', { name: 'Planets', exact: true }).getByRole('button').first().click();
  await expect(page.getByTestId('planet-canvas')).toBeVisible({ timeout: 60_000 });
  const port = page.getByRole('button', { name: /^Tile [0-9]+ .*spaceport L/i }).first();
  await tabTo(port);
  await page.keyboard.press('Enter');
  const site = page.getByRole('region', { name: 'Building settings' });
  await openBlock(site, 'change');
  await wheelTo(site.getByRole('button', { name: 'Demolish', exact: true }));
  await site.getByRole('button', { name: 'Demolish', exact: true }).click();
  await confirmSpend(page);
  await expect(port).toHaveCount(0, { timeout: 120_000 });
  await shot('2-port-gone');

  panel = await helm(page, 'en');
  await openTab(panel, 'Berth');
  const retrieve = panel.getByRole('button', { name: 'Retrieve', exact: true });
  await wheelTo(retrieve);
  await shot('3-stored-no-port');
  await retrieve.click();
  // It comes out onto the bare ground, and cannot go back in.
  await expect(retrieve).toHaveCount(0, { timeout: 60_000 });
  await refusedBeforeTheOrder(page, 'en', '4-out-again-1440', info);
  await page.setViewportSize(small);
  await refusedBeforeTheOrder(page, 'en', '4-out-again-1152', info);
  await page.setViewportSize(desk);
  await french(page, true);
  await refusedBeforeTheOrder(page, 'fr', '4-out-again-fr', info);
  await french(page, false);
  await onThePhone(browser, info, 'flight-2628@atg.local', 'OrbitStage-47');
  expect(errors).toEqual([]);
});
