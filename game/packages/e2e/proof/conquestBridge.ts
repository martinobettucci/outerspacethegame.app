/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/BACKLOG.md#O4-20 | docs/COMBAT.md §§3–5 | docs/DESIGN_GUIDE.md §§4.1, 10.3–10.4 | CLAUDE.md §15/§16 */
/** @verifies docs/BACKLOG.md#O2-51 | docs/BACKLOG.md#O4-20 | docs/COMBAT.md §§3–5 | docs/DESIGN_GUIDE.md §§4.1, 10.3–10.4 | docs/OVERHAUL.md §O6.1 */
/** The bridge of a captain, from the home page, for the journeys of O4.20.
 * Default: 1440 × 900 in English. ATG_SMALL_VIEW=1: 1152 × 720 in French.
 * ATG_PHONE=1: a phone held sideways, by touch, in English.
 * ATG_PROOF_LANG chooses either language on any of the three views. */
import {
  devices, expect, type Browser, type BrowserContextOptions, type Locator, type Page, type TestInfo,
} from '@playwright/test';
import { localRun } from '../localRun';
import { wheelTo } from './wheelTo';

const small = process.env.ATG_SMALL_VIEW === '1';
export const french = process.env.ATG_PROOF_LANG ? process.env.ATG_PROOF_LANG === 'fr' : small;
const touch = process.env.ATG_PHONE === '1';
const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
export const screen: BrowserContextOptions = touch ? phone
  : { viewport: small ? { width: 1152, height: 720 } : { width: 1440, height: 900 } };
export const t = <T>(en: T, fr: T) => (french ? fr : en);
/** The game names these two hulls itself, in the language of the reader. */
export const hauler = t('First hauler', 'Premier cargo');
export const flagship = t('Sovereign anchor', 'Ancre souveraine');

export interface Bridge {
  page: Page;
  nav: Locator;
  button: (name: string | RegExp, root?: Locator) => Locator;
  press: (target: Locator) => Promise<void>;
  pick: (list: Locator, label: string | RegExp) => Promise<void>;
  shot: (name: string) => Promise<void>;
  reload: () => Promise<void>;
}

/** Type the address and the password on the home page, then choose the language in the settings. */
export async function board(page: Page, info: TestInfo, address: string, errors: string[], atHome = false): Promise<Bridge> {
  page.on('pageerror', (e) => errors.push(address + ' ' + e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) errors.push(address + ' ' + m.text());
  });
  const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
  const button = (name: string | RegExp, root?: Locator) =>
    (root ?? page).getByRole('button', { name, exact: typeof name === 'string' });
  const press = async (target: Locator) => {
    await expect(target).toBeEnabled({ timeout: 25_000 });
    if (touch) await target.tap();
    else await target.click();
  };
  // The recorder has already opened the home page.
  if (!atHome) await page.goto('/');
  await press(page.getByLabel('E-mail', { exact: true }));
  await page.keyboard.type(address + '@atg.local');
  await page.keyboard.press('Tab');
  await page.keyboard.type('OrbitStage-47');
  await page.keyboard.press('Enter');
  await expect(nav).toBeVisible({ timeout: 45_000 });
  if (french) {
    await press(button('Bridge settings'));
    await press(page.getByRole('radio', { name: 'Français', exact: true }));
    await page.keyboard.press('Escape');
    await expect(nav).toHaveAccessibleName('Navigation principale');
  }
  return {
    page, nav, button, press,
    /** A native list keeps its keys: move in it as a player would. */
    async pick(list, label) {
      const names = await list.locator('option').allInnerTexts();
      const goal = names.findIndex((n) => (typeof label === 'string' ? n.includes(label) : label.test(n)));
      expect(goal, `${label} in ${names.join(' | ')}`).toBeGreaterThanOrEqual(0);
      await list.press('Home');
      for (let i = 0; i < goal; i++) await list.press('ArrowDown');
      await list.press('Enter');
    },
    async shot(name) {
      await page.waitForTimeout(700);
      await page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92 });
      expect(errors).toEqual([]);
    },
    async reload() {
      await Promise.all([
        page.waitForEvent('load'),
        press(page.getByRole('link', { name: t('Reconnect to bridge', 'Revenir à la passerelle') })),
      ]);
      await expect(nav).toBeVisible({ timeout: 45_000 });
    },
  };
}

/** The other captain has a bridge of their own, on a separate session. */
export async function secondBridge(browser: Browser, info: TestInfo, address: string, errors: string[]) {
  const context = await browser.newContext({
    ...screen, baseURL: localRun('played').baseURL,
    recordVideo: { dir: info.outputPath('second'), size: { width: 1440, height: 900 } },
  });
  return board(await context.newPage(), info, address, errors);
}

/** Find a hull by its name on the Fleet station. */
export async function roster(b: Bridge, name: string) {
  await b.press(b.button(t('Fleet', 'Flotte'), b.nav));
  const list = b.page.getByRole('complementary', { name: t('Fleet roster', 'Liste des vaisseaux') });
  await expect(list).toBeVisible({ timeout: 30_000 });
  await expect(list.getByRole('button').first()).toBeVisible({ timeout: 25_000 });
  return list.getByRole('button', { name: new RegExp(name) });
}

/** Open the command panel of a hull. */
export async function command(b: Bridge, name: string) {
  await b.press((await roster(b, name)).first());
  await b.press(b.button(t('Command ship', 'Commander le vaisseau')));
  const panel = b.page.getByRole('complementary', { name });
  await expect(panel).toBeVisible();
  return panel;
}

/** Roll to a control low in a panel, then press it. */
export async function reach(b: Bridge, target: Locator) {
  await expect(target).toBeVisible({ timeout: 25_000 });
  if (!touch) await wheelTo(target);
  await b.press(target);
}

/** Select the hull and its contact on the Defense station. */
export async function sight(b: Bridge, hull: string, contact?: string) {
  await b.press(b.button(t('Defense', 'Défense'), b.nav));
  const deck = b.page.getByRole('region', { name: t('Defense', 'Défense'), exact: true });
  await b.press(deck.getByRole('button', { name: new RegExp(hull) }).first());
  if (contact) await b.press(deck.getByRole('button', { name: new RegExp(contact) }).first());
  return deck;
}

/** Read the warning, then confirm the order. */
export async function order(b: Bridge, action: string, shot: string) {
  await reach(b, b.button(action));
  const dialog = b.page.getByRole('dialog', { name: action, exact: true });
  await expect(dialog).toBeVisible();
  await b.shot(shot);
  await b.press(b.button(t('Confirm order', 'Confirmer l’ordre'), dialog));
  await expect(dialog).toBeHidden();
}
