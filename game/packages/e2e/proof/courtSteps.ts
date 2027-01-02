/** @spec docs/BACKLOG.md §O3.6 | docs/DIPLOMACY.md §1/§3 | docs/EXCHANGE.md §7 | docs/COMBAT.md §1 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O1-119 | docs/DESIGN_SYSTEM_APP.md §14.214 */
/** @verifies docs/BACKLOG.md §O3.6 | docs/DIPLOMACY.md §1/§3 | docs/EXCHANGE.md §7 | docs/COMBAT.md §1 | docs/MANUAL_PLAN.md §5 */
/** Shared gestures of the trade and treaty journeys. Every one of them is a
 * visible control used with the mouse or the keyboard. */
import { expect as base, type Browser, type Locator, type Page, type TestInfo } from '@playwright/test';

type Place = Page | Locator;

/** Two to four browsers share the machine. Leave each screen time to answer. */
export const expect = base.configure({ timeout: 20_000 });

/** Both desktop sizes of the contract. ATG_FLOOR_VIEW=1 plays the small one. */
export const screen = process.env.ATG_FLOOR_VIEW === '1' ? { width: 1280, height: 800 } : { width: 1440, height: 900 };

export const button = (where: Place, name: string | RegExp) =>
  where.getByRole('button', { name, exact: typeof name === 'string' });
export const field = (where: Place, name: string | RegExp) =>
  where.getByRole('combobox', { name, exact: typeof name === 'string' });
export const mainMenu = (page: Page) => page.getByRole('navigation', { name: 'Main', exact: true });
export const open = (page: Page, name: string | RegExp) => button(mainMenu(page), name).click();
/** A tab may carry a count after its name. */
export const view = (page: Page, name: string) => page.getByRole('tab', { name: new RegExp('^' + name) }).click();

export async function write(input: Locator, text: string) {
  await input.click();
  await input.press('Control+a');
  await input.pressSequentially(text);
}

/** Read the selected label after each key: native menus skip placeholders. */
export async function choose(select: Locator, label: string | RegExp) {
  const target = select.getByRole('option', { name: label, exact: typeof label === 'string' });
  await expect(target).toHaveCount(1);
  const wanted = await target.textContent();
  const selected = select.locator('option:checked');
  if ((await selected.textContent()) !== wanted) {
    await select.press('Home');
    const limit = await select.getByRole('option').count();
    for (let step = 0; step < limit && (await selected.textContent()) !== wanted; step++) {
      await select.press('ArrowDown');
    }
  }
  await expect(selected).toHaveText(wanted!);
}

export async function confirm(page: Page, label: string, words?: string) {
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  if (words) await dialog.getByRole('checkbox', { name: 'I confirm this choice' }).click();
  await button(dialog, label).click();
  await expect(dialog).toHaveCount(0);
}

export async function told(page: Page, text: string | RegExp) {
  await expect(page.getByRole('status').filter({ hasText: text }).first()).toBeVisible();
}

export async function refresh(page: Page) {
  await page.bringToFront();
  await button(page, 'Refresh communications').click();
}

/** Turn the wheel over a panel until one of its lines is in sight. */
export async function wheel(page: Page, panel: Locator, line: Locator) {
  await panel.hover();
  await expect(async () => {
    const box = (await line.boundingBox())!;
    if (box.y + box.height > screen.height - 140) await page.mouse.wheel(0, 200);
    else if (box.y < 140) await page.mouse.wheel(0, -200);
    await expect(line).toBeInViewport({ ratio: 1, timeout: 300 });
  }).toPass({ timeout: 15_000 });
}

export function camera(info: TestInfo) {
  return async (page: Page, title: string) => {
    await page.waitForTimeout(500);
    await page.screenshot({ path: info.outputPath(title + '.jpeg'), type: 'jpeg', quality: 92 });
  };
}

export async function login(page: Page, address: string) {
  await page.bringToFront();
  await page.goto('/');
  await write(page.getByLabel('E-mail', { exact: true }), address);
  await page.keyboard.press('Tab');
  await page.keyboard.type('OrbitStage-47');
  await page.keyboard.press('Enter');
  await expect(mainMenu(page)).toBeVisible({ timeout: 30_000 });
}

/** Read the same screen in French, then return to English. */
export async function inFrench(page: Page, read: () => Promise<void>) {
  for (const french of [true, false]) {
    await button(page, french ? 'Bridge settings' : 'Réglages de passerelle').click();
    await page.getByRole('radio', { name: french ? 'Français' : 'English', exact: true }).click();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('navigation', { name: french ? 'Navigation principale' : 'Main', exact: true })).toBeVisible();
    if (french) await read();
  }
}

/** One more Sovereign on a separate machine, with its own film. */
export async function seat(browser: Browser, info: TestInfo, name: string) {
  const context = await browser.newContext({
    baseURL: info.project.use.baseURL, viewport: screen, reducedMotion: 'reduce',
    recordVideo: { dir: info.outputPath(name + '-video'), size: screen },
  });
  return context.newPage();
}

/** Page errors and refused requests that the journey did not ask for. */
export function listen(pages: Page[]) {
  const errors: string[] = [];
  for (const page of pages) {
    page.setDefaultTimeout(20_000);
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (line) => {
      if (line.type() === 'error' && !line.text().includes('401 (Unauthorized)')) errors.push(line.text());
    });
  }
  return errors;
}

/** Select a world by its name in the galaxy index and return its card. */
export async function world(page: Page, name: string) {
  await page.bringToFront();
  await open(page, 'Galaxy');
  await choose(field(page, 'Galaxy contact index'), name);
  const card = page.getByRole('complementary', { name, exact: true });
  await expect(card).toBeVisible();
  return card;
}

export const awaitingReply = 'A hail is already awaiting their reply.';

export async function hail(page: Page, name: string) {
  const card = await world(page, name);
  await button(card, 'Ping').click();
  // The sentence takes the place of the key until the captain answers.
  await expect(card.getByText(awaitingReply)).toBeVisible();
}

export async function answer(page: Page, from: string) {
  const incoming = page.getByRole('region', { name: 'Incoming hails' });
  await expect(incoming).toContainText(from);
  await button(incoming, 'Ping back').click();
  await told(page, /Channel open/);
}

/** Take command of one ship from the fleet roster. */
export async function command(page: Page, name: RegExp) {
  await page.bringToFront();
  await open(page, 'Fleet');
  await button(page.getByRole('complementary', { name: 'Fleet roster' }), name).click();
  await button(page, 'Command ship').click();
  const helm = page.getByRole('complementary', { name });
  await expect(helm.locator('.helm-signal')).toBeVisible();
  return helm;
}
