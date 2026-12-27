/** @spec docs/BACKLOG.md#O1-87 | docs/DESIGN_SYSTEM_APP.md §14.141 | docs/MANUAL_PLAN.md §10.124 */
/** @verifies docs/BACKLOG.md#O1-87 | docs/DESIGN_SYSTEM_APP.md §14.141 */
/**
 * Portmaster finds an accessory on the technology chart, reads what it is for,
 * and studies it, at a desk and on a phone, in both languages. Play it on a
 * fresh `salvage` career, whose world lacks many accessories.
 */
import { devices, expect, test, type Browser, type Locator, type Page, type TestInfo } from '@playwright/test';
import { purposeOf, TECH_NODES, titleTerm } from '@atg/shared';
import { bridgeOrders } from './bridgeOrders';
import { confirmUnlock } from './confirmUnlock';
import { wheelTo } from './wheelTo';

const NAV = /^(Main|Navigation principale)$/;
const DNA = /Technology DNA|ADN technologique/;
const PIECES = Object.values(TECH_NODES).filter((node) => node.kind === 'accessory').length;
const ITEM = 'hull_patch_kit';

async function openChart(page: Page, press: (target: Locator) => Promise<void>) {
  const planets = page.getByRole('navigation', { name: NAV }).getByRole('group', { name: /^(Planets|Planètes)$/ });
  await press(planets.getByRole('button').first());
  await press(page.getByRole('button', { name: DNA }).first());
  const tree = page.getByRole('dialog').filter({ has: page.locator('.tech-dossier') });
  await expect(tree.locator('.tech-tree-node--accessory')).toHaveCount(PIECES);
  return tree;
}

/** No key of the chart covers another, and each name fits its key. */
async function legible(tree: Locator) {
  expect(await tree.locator('.tech-tree-node').evaluateAll((keys) => {
    const boxes = keys.map((key) => key.getBoundingClientRect());
    return keys.flatMap((key, i) => {
      const faults: string[] = [];
      const a = boxes[i]!;
      if (boxes.some((b, j) => i < j && a.left < b.right - 1 && b.left < a.right - 1
        && a.top < b.bottom - 1 && b.top < a.bottom - 1)) faults.push('covered');
      if (key.scrollHeight > key.clientHeight + 1 || key.scrollWidth > key.clientWidth + 1) faults.push('clipped');
      return faults.map((fault) => `${fault}: ${key.textContent}`);
    });
  })).toEqual([]);
}

async function onPhone(browser: Browser, info: TestInfo) {
  const context = await browser.newContext({ ...devices['Pixel 7'], baseURL: info.project.use.baseURL });
  const page = await context.newPage();
  page.setDefaultTimeout(45_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const press = (target: Locator) => target.tap();
  await page.goto('/');
  for (const [label, value] of [['E-mail', 'exchange-176@atg.local'], ['Password', 'OrbitStage-47']] as const) {
    await page.getByLabel(label, { exact: true }).tap();
    await page.keyboard.type(value);
  }
  await page.getByRole('button', { name: 'Enter the Silence' }).tap();
  await expect(page.getByRole('navigation', { name: NAV })).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: /^(Bridge settings|Réglages.*)$/ }).tap();
  await page.getByRole('radio', { name: 'Français', exact: true }).tap();
  await page.keyboard.press('Escape');
  const tree = await openChart(page, press);
  const key = tree.locator('.tech-tree-node--accessory').filter({ hasText: titleTerm('fr', ITEM) });
  await key.tap();
  await expect(tree.locator('.tech-dossier')).toContainText(purposeOf('gear', ITEM, 'fr'));
  await page.screenshot({ path: info.outputPath('phone-fr-1-chart.jpeg'), type: 'jpeg', quality: 94 });
  await legible(tree);
  const purpose = tree.locator('.tech-dossier').getByText(purposeOf('gear', ITEM, 'fr'));
  await expect(purpose).toBeInViewport();
  await page.screenshot({ path: info.outputPath('phone-fr-2-file.jpeg'), type: 'jpeg', quality: 94 });
  expect(errors).toEqual([]);
  await context.close();
}

test('An accessory is found on the chart, read and studied', async ({ page, browser }, info) => {
  const { shot, login } = bridgeOrders(page, info);
  test.setTimeout(420_000);
  page.setDefaultTimeout(45_000);
  const small = process.env.ATG_SMALL_VIEW === '1';
  if (small) await page.setViewportSize({ width: 1152, height: 720 });
  const tag = small ? '1152' : '1440';
  const press = (target: Locator) => target.click();
  await login('exchange-176@atg.local', 'OrbitStage-47');

  for (const lang of ['en', 'fr'] as const) {
    const fr = lang === 'fr';
    if (fr) {
      await page.getByRole('button', { name: 'Bridge settings' }).click();
      await page.getByRole('radio', { name: 'Français', exact: true }).click();
      await page.keyboard.press('Escape');
    }
    const tree = await openChart(page, press);
    await shot(`${tag}-${lang}-1-chart`);
    await legible(tree);
    const key = tree.locator('.tech-tree-node--accessory').filter({ hasText: titleTerm(lang, ITEM) });
    await wheelTo(key);
    await key.click();
    const file = tree.locator('.tech-dossier');
    await expect(file).toContainText(purposeOf('gear', ITEM, lang));
    await expect(file).toContainText(fr ? 'Fabriqué par' : 'Made at');
    await shot(`${tag}-${lang}-2-accessory`);

    const study = tree.locator('.tech-dossier__unlock');
    const review = page.getByRole('dialog', { name: /^(Unlock |Débloquer)/ });
    await wheelTo(study);
    await study.click();
    await expect(review.locator('[data-part="about"]')).toContainText(purposeOf('gear', ITEM, lang));
    await shot(`${tag}-${lang}-3-study`);
    if (fr) {
      await confirmUnlock(page);
      await expect(review).toHaveCount(0);
      await expect(key).toHaveAttribute('data-state', 'unlocked');
      await wheelTo(key);
      await shot(`${tag}-fr-4-studied`);
    } else {
      await page.keyboard.press('Escape');
      await expect(review).toHaveCount(0);
    }
    await page.keyboard.press('Escape');
    await expect(tree).toHaveCount(0);

    // The manual says where the accessories are drawn.
    await page.getByRole('navigation', { name: NAV }).getByRole('button', { name: 'Codex', exact: true }).click();
    const book = page.getByRole('dialog', { name: 'Codex' });
    await book.getByRole('button', { name: fr ? 'Atelier d’équipement' : 'Ship gear', exact: true }).click();
    await shot(`${tag}-${lang}-5-codex`);
    await page.keyboard.press('Escape');
    await expect(book).toHaveCount(0);
  }
  if (small) return;
  await onPhone(browser, info);
});
