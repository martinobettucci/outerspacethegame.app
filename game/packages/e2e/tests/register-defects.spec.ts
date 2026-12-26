/** @spec docs/BACKLOG.md#O6-71 | docs/GAME_BOOK.md §13 | docs/DAT.md §14.100 | docs/DESIGN_SYSTEM_APP.md §5 | docs/MANUAL_PLAN.md §10.104
 * @verifies docs/BACKLOG.md#O6-71 | docs/GAME_BOOK.md §13 | docs/DAT.md §14.100 | docs/DESIGN_SYSTEM_APP.md §5 | docs/MANUAL_PLAN.md §10.104 */
/**
 * What the player reads for three corrections, through the real screens, in
 * both languages and at three sizes:
 * - a pod whose price rose is refused with the new price, and the key follows;
 *   a price that fell is the one paid;
 * - a refused relisting names its date as a sentence, not as a raw instant;
 * - a combat unit bears one English name on the technology map.
 * The fixture (materials, research, two buildings, an older account) uses the
 * test endpoints; everything proved is done with the pointer and the keyboard.
 */
import { RESOURCES, TECH_NODES } from '@atg/shared';
import { devices, expect, test, type Page } from '@playwright/test';
import { speak, type Lang } from './frenchTour';
import { pickEmailByDna, registerSovereign, shot } from './lib.js';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
const views = {
  bridge: { viewport: { width: 1440, height: 900 } },
  laptop: { viewport: { width: 1152, height: 720 } },
  phone,
};

const words = {
  en: {
    market: 'Market', census: 'Census', recruit: 'Recruitment', pay: /^Pay with/, open: /^Open pod/,
    opened: 'Pod opened — a recruit steps out.', rose: /The pod price rose to ([\d,.]+) T of carbon/,
    refused: 'Recruitment refused', auctions: 'Auctions', sell: /^Sell an asset/, list: 'List an asset',
    asking: 'Asking price (T)', review: 'Review listing', create: 'Create listing',
    listed: 'Listing published.', withdraw: 'Withdraw listing', reopens: 'Relisting opens at ',
    warehouse: /^Warehouse/, close: 'Close',
    unit: /Light turret/i, oldUnit: /Turret light/i, article: /Hull patch kit/i,
  },
  fr: {
    market: 'Marché', census: 'Recensement', recruit: 'Recrutement', pay: /^Payer en/, open: /^Ouvrir la capsule/,
    opened: 'La capsule s’ouvre. Une recrue en sort.', rose: /Le prix de la capsule est monté à ([\d\s,.]+) T de carbone/,
    refused: 'Recrutement refusé', auctions: 'Enchères', sell: /^Mettre en vente/, list: 'Proposer à la vente',
    asking: 'Prix demandé (T)', review: 'Vérifier l’annonce', create: 'Publier l’annonce',
    listed: 'Annonce publiée.', withdraw: 'Retirer l’annonce', reopens: 'Remise en vente possible à partir du ',
    warehouse: /^Entrepôt/, close: 'Fermer',
    unit: /Tourelle légère/i, oldUnit: /Turret light/i, article: /Collecteur de débris/i,
  },
} as const;

const rail = (page: Page) => page.locator('.ls-command-rail');
const amount = (text: string, lang: Lang) =>
  Number(lang === 'fr' ? text.replace(/\s/g, '').replace(',', '.') : text.replace(/,/g, ''));
/** The price the key shows, as a number. */
async function keyPrice(page: Page, lang: Lang) {
  const text = await page.locator('.recruit-open').innerText();
  return amount(/—\s*([\d\s,.]+?)\s*T/i.exec(text)![1]!, lang);
}

async function post(page: Page, path: string, data: object) {
  const answer = await page.request.post('/api' + path, { data });
  expect(answer.ok(), path + ' ' + (answer.ok() ? '' : await answer.text())).toBe(true);
}

async function furnish(page: Page, planetId: string) {
  const supply = async () => {
    for (const resource of Object.keys(RESOURCES)) await post(page, '/test/grant', { planetId, resource, tons: 600 });
  };
  await supply();
  for (let pass = 0; pass < 4; pass++) {
    for (const node of Object.keys(TECH_NODES)) await page.request.post(`/api/planets/${planetId}/unlock`, { data: { node } });
  }
  await supply();
  type World = { tiles: number; buildings: Array<{ key: string; status: string }> };
  const world = async () => (await page.request.get('/api/planets/' + planetId)).json() as Promise<World>;
  const { tiles } = await world();
  let tileIndex = 0;
  for (const building of ['warehouse', 'market']) {
    if ((await world()).buildings.some((b) => b.key === building)) continue;
    let placed = false;
    for (; tileIndex < tiles && !placed; tileIndex++) {
      placed = (await page.request.post(`/api/planets/${planetId}/build`, { data: { building, tileIndex, recipe: null } })).ok();
    }
    expect(placed, building).toBe(true);
  }
  await expect.poll(async () => (await world()).buildings
    .filter((b) => ['warehouse', 'market'].includes(b.key) && b.status === 'active').length,
  { timeout: 120_000 }).toBe(2);
  await supply();
  for (const itemKey of ['hull_patch_kit', 'junk_collector']) await post(page, '/test/grant-item', { planetId, itemKey });
}

async function recruitment(page: Page, lang: Lang) {
  const t = words[lang];
  await rail(page).getByRole('button', { name: t.market, exact: true }).click();
  await page.getByRole('button', { name: t.census, exact: true }).click();
  await page.getByRole('button', { name: t.recruit, exact: true }).click();
  await expect(page.getByLabel(t.pay)).toBeVisible();
  await page.getByLabel(t.pay).selectOption('carbon');
}

/** The screen keeps the price it read while the universe's stock moves. A pod
 * price follows the stock of the paying resource against all the others. */
async function move(page: Page, planetId: string, resources: readonly string[], grants: number) {
  for (const resource of resources) {
    for (let i = 0; i < grants; i++) await post(page, '/test/grant', { planetId, resource, tons: 100_000 });
  }
  await page.waitForTimeout(6_500); // Two census periods at the campaign clock.
}

async function podPrice(page: Page, planetId: string, lang: Lang, frame: string) {
  const t = words[lang];
  await recruitment(page, lang);
  const read = await keyPrice(page, lang);
  await shot(page, `${frame}-1-price-read`);

  await move(page, planetId, ['carbon'], lang === 'en' ? 1 : 3);
  expect(await keyPrice(page, lang)).toBe(read);
  await page.locator('.recruit-open').click();
  const status = page.getByRole('status').filter({ hasText: t.refused });
  await expect(status).toContainText(t.rose);
  const named = amount(t.rose.exec(await status.innerText())![1]!, lang);
  expect(named).toBeGreaterThan(read);
  await expect.poll(() => keyPrice(page, lang)).toBe(named);
  await expect(page.locator('.pod-reveal')).toHaveCount(0);
  await shot(page, `${frame}-2-price-rose`);

  await page.locator('.recruit-open').click();
  await expect(page.getByRole('status').filter({ hasText: t.opened })).toBeVisible();
  await expect(page.locator('.pod-reveal')).toBeVisible();

  // The price falls: the key keeps the higher one, the lower one is paid.
  await recruitment(page, lang);
  const shown = await keyPrice(page, lang);
  await move(page, planetId, Object.keys(RESOURCES).filter((r) => r !== 'carbon'), lang === 'en' ? 2 : 6);
  await page.locator('.recruit-open').click();
  await expect(page.getByRole('status').filter({ hasText: t.opened })).toBeVisible();
  const paid = page.locator('.pod-reveal__binding');
  await expect.poll(async () => amount(/^\s*([\d\s,.]+?)\s*T/.exec(await paid.innerText())![1]!, lang)).toBeLessThan(shown);
  await paid.scrollIntoViewIfNeeded();
  await shot(page, `${frame}-3-lower-price-paid`);
}

async function auctions(page: Page, lang: Lang) {
  const t = words[lang];
  await rail(page).getByRole('button', { name: t.market, exact: true }).click();
  await page.getByRole('button', { name: t.auctions, exact: true }).click();
  await page.getByRole('tab', { name: t.sell }).click();
}

/** Opens the listing form of one article and reads its terms. */
async function review(page: Page, lang: Lang, article: RegExp) {
  const t = words[lang];
  await page.getByRole('tabpanel').getByRole('article').filter({ hasText: article })
    .getByRole('button', { name: t.list, exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('spinbutton', { name: t.asking }).fill('5');
  await dialog.getByRole('button', { name: t.review, exact: true }).click();
  return dialog;
}

/** A second window of the same account lists and withdraws the article while
 * the first one is still reading its terms. */
async function relistRefused(page: Page, lang: Lang, frame: string) {
  const t = words[lang];
  const { article } = t;
  await auctions(page, lang);
  const stale = await review(page, lang, article);
  const other = await page.context().newPage();
  await other.goto('/');
  await auctions(other, lang);
  const form = await review(other, lang, article);
  await form.getByRole('button', { name: t.create, exact: true }).click();
  await expect(other.getByRole('status').filter({ hasText: t.listed })).toBeVisible();
  await other.getByRole('tabpanel').getByRole('button', { name: t.withdraw, exact: true }).click();
  await other.getByRole('dialog').getByRole('button', { name: t.withdraw, exact: true }).click();
  await expect(other.getByRole('dialog')).toHaveCount(0);
  await other.close();
  await page.bringToFront();
  await stale.getByRole('button', { name: t.create, exact: true }).click();
  const refusal = stale.getByRole('alert').filter({ hasText: t.reopens });
  await expect(refusal).toBeVisible();
  await expect(refusal).not.toContainText(/\d{4}-\d\d-\d\dT/);
  await refusal.scrollIntoViewIfNeeded();
  await shot(page, `${frame}-4-relisting-date`);
  await stale.getByRole('button', { name: t.close, exact: true }).click();
}

/** A seller shows an article in the public warehouse before listing it. */
async function display(page: Page, article: RegExp) {
  const card = page.getByRole('tabpanel').getByRole('article').filter({ hasText: article });
  await card.getByRole('button', { name: 'Move object', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Review transfer', exact: true }).click();
  await dialog.getByRole('button', { name: 'Move object', exact: true }).click();
  await expect(dialog).toHaveCount(0);
}

async function unitName(page: Page, lang: Lang, frame: string) {
  const t = words[lang];
  await rail(page).locator('.world-ports').getByRole('button').first().click();
  await expect(page.locator('.planet-plaque')).toBeVisible({ timeout: 30_000 });
  await page.locator('.planet-tech-trigger').click();
  const dialog = page.getByRole('dialog');
  const node = dialog.locator('.tech-tree-node').filter({ hasText: t.unit }).first();
  await expect(node).toBeVisible();
  await node.click();
  await expect(dialog).not.toContainText(t.oldUnit);
  await node.scrollIntoViewIfNeeded();
  await shot(page, `${frame}-5-unit-name`);
  await expect(async () => {
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0, { timeout: 700 });
  }).toPass({ timeout: 10_000 });
}

for (const [view, use] of Object.entries(views)) {
  test.describe(view, () => {
    // The planet scene settles slowly on a machine without a graphics card.
    test.use({ ...use, actionTimeout: 60_000 });
    test('a pod price, a relisting date and a unit name, in both languages', async ({ page }) => {
      test.setTimeout(900_000);
      const faults: string[] = [];
      page.on('pageerror', (e) => faults.push(e.message));
      const run = Date.now().toString(36);
      // A starting world whose knowledge holds both buildings of the fixture.
      const email = pickEmailByDna(`e2e-defects-${view}-${run}`,
        (dna) => dna.available.has('warehouse') && dna.available.has('market'), 0);
      const planetId = await registerSovereign(page, email, 'Surveyor ' + run);
      await furnish(page, planetId);
      await post(page, '/test/age-account', { days: 46 });
      await page.reload();

      await auctions(page, 'en');
      await page.getByRole('button', { name: 'Trading', exact: true }).click();
      await page.getByRole('tab', { name: words.en.warehouse }).click();
      await page.getByRole('button', { name: 'Open to visitors', exact: true }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Open to visitors', exact: true }).click();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await display(page, /Hull patch kit/i);
      await display(page, /Junk collector/i);

      for (const lang of ['en', 'fr'] as const) {
        if (lang === 'fr') {
          await speak(page, 'fr');
          await page.keyboard.press('Escape');
        }
        const frame = `defects-${view}-${lang}`;
        await unitName(page, lang, frame);
        await relistRefused(page, lang, frame);
        await podPrice(page, planetId, lang, frame);
      }
      expect(faults).toEqual([]);
    });
  });
}
