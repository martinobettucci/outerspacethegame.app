/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O5-24 | docs/GAME_BOOK.md §16 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §7.7 | docs/DAT.md §14.103 | docs/DESIGN_SYSTEM_APP.md §14.121 | docs/MANUAL_PLAN.md §10.102 */
/** @verifies docs/BACKLOG.md#O5-24 | docs/GAME_BOOK.md §16 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §7.7 | docs/DAT.md §14.103 | docs/DESIGN_SYSTEM_APP.md §14.121 | docs/MANUAL_PLAN.md §10.102 */
/** Career: `gate supply` at TIME_SCALE=3600. A mine plan already in the
 * warehouse is optional: when it was printed before makers were recorded,
 * its sheet is read as well (ATG_OLD_PLAN=1). */
import { devices, expect, test, type Locator, type Page } from '@playwright/test';
import { speak, type Lang } from '../tests/frenchTour';
import { tabTo } from './tabTo';
import { wheelTo } from './wheelTo';
import { openBlock } from '../tests/panelBlocks';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
const words = {
  en: {
    registry: 'Registry', custody: 'Custody', review: 'Review packing', confirm: 'Confirm packing', back: 'Back',
    receipts: 'Receipts', store: 'Magazine', planet: 'Planet', mine: /mine/i,
    own: 'You · 5% of each resale', old: 'Not recorded: made before the register kept makers · no share',
    ignore: 'An outside marketplace may ignore this share.', former: 'A former receipt of this holding stays void for ever.',
    named: '1 receipt under seal names you as maker · 5% of each resale', nobody: 'Nobody made it. The receipt asks for no share.',
    gone: 'Void: exported again since',
  },
  fr: {
    registry: 'Registre', custody: 'Scellés', review: 'Examiner la mise sous scellés', confirm: 'Confirmer la mise sous scellés', back: 'Retour',
    receipts: 'Reçus', store: 'Réserve', planet: 'Planète', mine: /mine/i,
    own: /Vous · 5\s%\sde chaque revente/, old: /Non consigné\s: fabriqué avant la tenue de ce registre · aucune part/,
    ignore: 'Une place de marché extérieure peut ignorer cette part.', former: 'Un ancien reçu de ce bien reste nul pour toujours.',
    named: /1 reçu sous scellés vous nomme comme fabricant · 5\s%\sde chaque revente/, nobody: 'Personne ne l’a fabriqué. Le reçu ne demande aucune part.',
    gone: /Nul\s: exporté de nouveau depuis/,
  },
};
const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' });
const nav = (page: Page) => page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });

const plans = async (stock: Locator) => Number(/mine plan L[123]×(\d+)/.exec((await stock.textContent()) ?? '')?.[1] ?? 0);

/** Prints one mine plan at the port, opened from the keyboard: the mark of the
 * ships in the warehouse can lie over the middle of the port. */
async function printPlan(page: Page) {
  await nav(page).getByRole('button', { name: /Ormir/ }).click();
  const port = page.getByRole('button', { name: /^Tile .*spaceport/i }).first();
  // The surface places its keys once the scene is drawn, later on a busy machine.
  await expect(port).toBeAttached({ timeout: 90_000 });
  await tabTo(port);
  await page.keyboard.press('Enter');
  await openBlock(page, 'gear');
  const press = page.locator('.design-press');
  const plan = press.getByRole('combobox', { name: 'Building plan' });
  await plan.click();
  await page.keyboard.type('Mine');
  await page.keyboard.press('Enter');
  await expect(plan).toHaveValue('plan_mine');
  const stock = page.locator('.ls-building-panel .cmd-fabrication-balance').first();
  const before = await plans(stock);
  await button(page, 'Review print').click();
  await button(page, 'Print one plan').click();
  await expect(press).toContainText('Order accepted');
  await expect.poll(() => plans(stock), { timeout: 60_000 }).toBe(before + 1);
}

let errors: string[] = [];
test.beforeEach(() => { errors = []; });
const watch = (p: Page) => {
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) errors.push(m.text());
  });
};
const shot = async (p: Page, name: string) => {
  await p.waitForTimeout(350);
  await p.screenshot({ path: test.info().outputPath(name + '.jpeg'), type: 'jpeg', quality: 90 });
};
const login = async (p: Page) => {
  await p.goto('/');
  await p.getByLabel('E-mail', { exact: true }).click();
  await p.keyboard.type('jump-17936@atg.local');
  await p.keyboard.press('Tab');
  await p.keyboard.type('OrbitStage-47');
  await p.keyboard.press('Enter');
  await expect(nav(p)).toBeVisible({ timeout: 25_000 });
  await expect(p.locator('.galaxy-label--owned').first()).toBeVisible({ timeout: 25_000 });
};
const open = async (p: Page, lang: Lang) => {
  await nav(p).getByRole('button', { name: words[lang].registry, exact: true }).click();
  await button(p, words[lang].custody).click();
  await expect(p.locator('.ccx-case')).toBeVisible({ timeout: 25_000 });
};
const rows = (p: Page) => p.locator('.ccx-row').filter({ hasText: words.en.mine });
const sheet = (p: Page) => p.locator('.ccx-sheet');
/** Reads each mine plan and returns with the captain's own on the counter. */
const own = async (p: Page, lang: Lang) => {
  for (let i = 0; i < (await rows(p).count()); i++) {
    await rows(p).nth(i).locator('label').click();
    await expect(sheet(p)).toContainText(/·/);
    if ((await sheet(p).innerText()).match(words[lang].own)) return i;
  }
  throw Error('No plan names this captain as its maker.');
};
/** The bar that holds the order never covers the share. */
const readable = async (p: Page) => {
  const said = p.locator('.ccx-review li').first();
  await wheelTo(said);
  // The wheel turns a moment after the call: read once the panel has stopped.
  await expect(async () => {
    const [line, bar] = [await said.boundingBox(), await p.locator('.ccx-review .ccx-actions').boundingBox()];
    expect(line!.y + line!.height).toBeLessThanOrEqual(bar!.y);
  }).toPass({ timeout: 5_000 });
};
/** The terms are read in full before the order, at each size and language. */
const terms = async (p: Page, lang: Lang, frame: string) => {
  await button(p, words[lang].review).click();
  const review = p.locator('.ccx-review');
  await expect(review).toContainText(words[lang].ignore);
  await expect(review.locator('li').last()).toHaveText(words[lang].former);
  await readable(p);
  await shot(p, frame);
};

const french = async (p: Page, size: string) => {
  await speak(p, 'fr');
  await button(p, /Fermer/).first().click();
  await open(p, 'fr');
  if (process.env.ATG_OLD_PLAN === '1') {
    // The captain's own plan is under seal: the other one is free.
    for (let i = 0; i < (await rows(p).count()); i++) {
      await rows(p).nth(i).locator('label').click();
      if ((await sheet(p).innerText()).match(words.fr.old)) break;
    }
    await expect(sheet(p)).toContainText(words.fr.old);
    await wheelTo(sheet(p).getByText('Non consigné', { exact: false }).first());
    await shot(p, `07-not-recorded-${size}-fr`);
    await button(p, words.fr.review).click();
    await readable(p);
    await shot(p, `08-terms-${size}-fr`);
    await button(p, words.fr.back).click();
  }
  await own(p, 'fr');
  await wheelTo(sheet(p).getByText('Fabricant', { exact: true }));
  await shot(p, `09-maker-you-${size}-fr`);
  await button(p, words.fr.planet).click();
  const desk = p.locator('.winter-maker');
  await expect(desk).toContainText(words.fr.nobody);
  await wheelTo(desk.getByText(words.fr.nobody));
  await shot(p, `10-planet-${size}-fr`);
  await button(p, words.fr.receipts).click();
  await expect(p.locator('.custody-archive')).toContainText(words.fr.named);
  await expect(p.locator('.custody-archive')).toContainText(words.fr.gone);
  await shot(p, `11-receipts-${size}-fr`);
  const spill = await p.locator('.magazine-body').evaluate((e) => e.scrollWidth - e.clientWidth);
  expect(spill, 'nothing wider than the screen').toBeLessThanOrEqual(1);
};

test.describe.configure({ mode: 'serial' });
test('Export the same plan twice and read who made it before each order', async ({ page }) => {
  test.setTimeout(480_000);
  watch(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page);
  await printPlan(page);
  await open(page, 'en');
  const mine = await own(page, 'en');
  await shot(page, '01-maker-you-1440-en');
  if (process.env.ATG_OLD_PLAN === '1') {
    await rows(page).nth(1 - mine).locator('label').click();
    await expect(sheet(page)).toContainText(words.en.old);
    await shot(page, '02-not-recorded-1440-en');
    await rows(page).nth(mine).locator('label').click();
  }
  await terms(page, 'en', '03-terms-1440-en');
  await page.setViewportSize({ width: 1152, height: 720 });
  await readable(page);
  await shot(page, '03-terms-1152-en');

  // First export. The receipt number is read on the sheet, as a captain would.
  const receipt = async () =>
    (await sheet(page).locator('.ccx-field').filter({ hasText: 'Simulated receipt' }).locator('code').innerText()).trim();
  const seal = async () => {
    await button(page, words.en.confirm).click();
    await expect(sheet(page).locator('.ccx-state')).toContainText('Packing');
    await expect(sheet(page).locator('.ccx-state')).toContainText('Sealed', { timeout: 75_000 });
    return receipt();
  };
  const first = await seal();
  await button(page, 'Review release').click();
  await page.getByRole('radiogroup').locator('label').first().click();
  await button(page, 'Confirm release').click();
  await expect(sheet(page).locator('.ccx-state')).toContainText('Available');

  // The same plan again.
  await button(page, words.en.review).click();
  const second = await seal();
  expect(second).not.toBe(first);
  await shot(page, '04-second-seal-1152-en');
  await button(page, words.en.receipts).click();
  const archive = page.locator('.custody-archive');
  const card = (code: string) => archive.locator('.ca-receipt').filter({ hasText: code.toLowerCase() });
  await expect(archive).toContainText(words.en.named);
  await expect(card(first)).toContainText(words.en.gone);
  await expect(card(second)).not.toContainText(words.en.gone);
  await expect(card(second)).toContainText(words.en.own);
  await shot(page, '05-receipts-1152-en');
  await page.setViewportSize({ width: 1440, height: 900 });
  await shot(page, '05-receipts-1440-en');

  // The Codex of this screen says the same.
  await page.locator('.magazine-room').getByRole('button', { name: 'Codex', exact: true }).click();
  const book = page.getByText('A holding that came back can go under seal again.', { exact: false });
  await wheelTo(book);
  await expect(page.getByText(/asks for the maker\s5% of each resale/)).toBeVisible();
  await shot(page, '06-codex-1440-en');
  await page.keyboard.press('Escape');
  expect(errors).toEqual([]);
});

test('Read both receipts in French, on a small screen and on a phone', async ({ page, browser }, info) => {
  test.setTimeout(480_000);
  watch(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page);
  await french(page, '1440');
  await page.setViewportSize({ width: 1152, height: 720 });
  await shot(page, '11-receipts-1152-fr');

  const context = await browser.newContext({ ...phone, baseURL: info.project.use.baseURL });
  const pocket = await context.newPage();
  watch(pocket);
  await login(pocket);
  await open(pocket, 'en');
  await own(pocket, 'en');
  await wheelTo(sheet(pocket).getByText('Maker', { exact: true }));
  await shot(pocket, '12-maker-you-phone-en');
  await button(pocket, words.en.receipts).click();
  await expect(pocket.locator('.custody-archive')).toContainText(words.en.named);
  await shot(pocket, '12-receipts-phone-en');
  await french(pocket, 'phone');
  await pocket.setViewportSize({ width: 412, height: 839 });
  await shot(pocket, '13-receipts-upright-fr');
  await context.close();
  expect(errors).toEqual([]);
});
