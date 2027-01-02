/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O5-44 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.191 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.193 | docs/MANUAL_PLAN.md §10.171 */
/** @verifies docs/BACKLOG.md#O5-44 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.191 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.193 | docs/MANUAL_PLAN.md §10.171 */
/** A fresh seeded world with forgedRecycle.sql at ×1200 for each visit.
 * The captain reads the workshop, reviews a recycling, orders it, waits for one
 * daily count, then stops the rest. */
import { devices, expect as assertion, test, type Locator } from '@playwright/test';
import { flowLabels } from '../../client/src/i18n/flowLabels';
import { ledgerLabels } from '../../client/src/i18n/ledgerLabels';
import { peopleLabels } from '../../client/src/i18n/peopleLabels';
import { pickSite } from './phoneReadings';
import { wheelTo } from './wheelTo';
import { openBlock } from '../tests/panelBlocks';

const expect = assertion.configure({ timeout: 20_000 });
const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
const views = [
  ['wide', { viewport: { width: 1440, height: 900 } }],
  ['small', { viewport: { width: 1152, height: 720 } }],
  ['phone', phone],
  ['narrow', { viewport: { width: 390, height: 844 }, hasTouch: true }],
] as const;
const ORDER = 20;

// A printed count, in thousands: "19.5k" or "19,5k".
const thousands = (text: string) => Number(text.replace(/[k\s]/g, '').replace(',', '.'));

for (const [view, device] of views) test.describe(view, () => {
  const finger = view === 'phone' || view === 'narrow';
  test.use({ ...device, actionTimeout: 40_000 });
  for (const lang of ['en', 'fr'] as const) test(`Forged taken apart at the workshop · ${view} ${lang}`, async ({ page }, info) => {
    test.setTimeout(360_000);
    const fr = lang === 'fr', words = peopleLabels[lang], review = words.recycleReview;
    const title = fr ? 'Bilan planétaire' : 'Planet stats';
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    const press = (item: Locator) => finger ? item.tap() : item.click();
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    // A sideways phone shows less than a whole block: aim at one small reading,
    // and check the width of the block that holds it.
    const shot = async (label: string, target: Locator, block: Locator = target) => {
      // Upright, the building panel lies under the middle of the window: the wheel turns over it, never over the map.
      const low = view === 'narrow' && await target.evaluate(el => !!el.closest('.ls-building-panel'));
      await wheelTo(target, low ? (await page.evaluate(() => window.innerHeight)) * 0.85 : undefined);
      await expect(target).toBeInViewport({ ratio: 0.98 });
      const overflow = await block.evaluate(el => el.scrollWidth - el.clientWidth);
      expect(overflow, label).toBeLessThanOrEqual(1);
      await page.screenshot({ path: info.outputPath(`${view}-${lang}-${label}.png`) });
    };

    await page.goto('/');
    for (const [label, value] of [['E-mail', 'demo@atg.local'], ['Password', 'demo-password-1']] as const) {
      await press(page.getByLabel(label, { exact: true }));
      await page.keyboard.type(value);
    }
    await page.keyboard.press('Enter');
    const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
    await expect(nav).toBeVisible({ timeout: 60_000 });
    if (fr) {
      await press(button('Bridge settings'));
      await press(page.getByRole('radio', { name: 'Français', exact: true }));
      await expect(nav).toHaveAccessibleName('Navigation principale');
      await page.keyboard.press('Escape');
    }
    await press(nav.getByRole('group', { name: fr ? 'Planètes' : 'Planets', exact: true }).getByRole('button').first());
    await expect(page.getByTestId('planet-canvas').locator('canvas')).toBeVisible({ timeout: 60_000 });

    const stats = page.getByRole('dialog', { name: title });
    const residents = stats.getByTestId('residents').locator('[data-people="forged"]');
    const total = residents.locator('.people-flow__head strong').first();
    const leaving = residents.locator('[data-pass="recycled"]');
    const read = async () => {
      await press(button(title));
      await press(stats.getByRole('tab', { name: 'Population', exact: true }));
    };
    const shut = async () => { await page.keyboard.press('Escape'); await expect(stats).toHaveCount(0); };
    await read();
    const before = thousands((await total.textContent())!);
    expect(before).toBe(54);
    await expect(leaving).toHaveCount(0);
    await shut();

    // The orders of the workshop stand in its own panel.
    const workshop = page.getByTestId('workshop-desk'), row = workshop.getByTestId('recycle-order');
    const open = async () => {
      await pickSite(page, page.getByRole('button', { name: /^\S+ 7 —/ }), finger);
      await openBlock(page, 'forged', press);
      await expect(workshop).toBeVisible();
    };
    const panel = page.getByRole('region', { name: /^(Building settings|Réglages du bâtiment)$/ });
    const leave = async () => { await page.keyboard.press('Escape'); await expect(panel).toHaveCount(0); };
    await open();
    await expect(workshop).not.toContainText(words.recycling);
    await shot('01-workshop', row, workshop);

    // The number, typed over the one proposed.
    await press(row.getByRole('spinbutton'));
    await page.keyboard.press('Control+A');
    await page.keyboard.type(String(ORDER));
    await press(row.getByRole('button', { name: words.recycle, exact: true }));
    const dialog = page.getByTestId('spend-review');
    await expect(dialog).toContainText(review.title);
    await expect(dialog).toContainText(review.leaves);
    await expect(dialog).toContainText(review.comes);
    await expect(dialog.locator('.unlock-bill li')).toHaveCount(2);
    await expect(dialog).toContainText(review.stop);
    // The captain has adults without a post: no post empties.
    await expect(dialog).not.toContainText(review.posts);
    const body = dialog.locator('.unlock-body');
    await shot('02-review-leaves', body.locator('.unlock-block').first(), body);
    await shot('02-review-comes', body.locator('.unlock-bill'), body);

    const pay = dialog.locator('.unlock-confirm');
    await expect(pay).toHaveAttribute('aria-disabled', 'false');
    await press(pay);
    await expect(dialog).toHaveCount(0);
    const left = workshop.locator('dt', { hasText: words.recycling }).locator('+ dd');
    await expect(left).toHaveText(ORDER + 'k');
    await expect(row.getByRole('button', { name: words.stopRecycle, exact: true })).toBeVisible();
    await shot('03-ordered-still', left, workshop);
    await shot('03-ordered-keys', row, workshop);

    // The line of the Forged and the ledger announce the coming count.
    await leave();
    await read();
    await expect(leaving).toContainText(flowLabels[lang].pass.recycled);
    await shot('04-residents', leaving, residents);
    await press(stats.getByRole('tab', { name: ledgerLabels[lang].tab.resources, exact: true }));
    const steel = stats.locator('li[data-resource="steel_l"]');
    await press(steel.locator('.ledger-row'));
    await expect(steel).toContainText(ledgerLabels[lang].recycled);
    await shot('04-ledger', steel.getByText(ledgerLabels[lang].recycled).first(), steel);
    await press(stats.getByRole('tab', { name: 'Population', exact: true }));

    // One daily count: fewer Forged, less left to recycle.
    await expect.poll(async () => thousands((await total.textContent())!), { timeout: 115_000, intervals: [1000, 2000] })
      .toBeLessThan(before);
    await shut();
    await open();
    expect(thousands((await left.textContent())!)).toBeLessThan(ORDER);
    await shot('05-after-count', left, workshop);

    await press(row.getByRole('button', { name: words.stopRecycle, exact: true }));
    await expect(workshop).not.toContainText(words.recycling);
    await expect(row.getByRole('button', { name: words.stopRecycle, exact: true })).toHaveCount(0);
    await shot('06-stopped', row, workshop);
    expect(errors).toEqual([]);
  });
});
