/** @spec docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.236 | docs/MANUAL_PLAN.md §10.213 */
/** @verifies docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.236 | docs/MANUAL_PLAN.md §10.213 */
/** A new rescue career at ×1 per visit. Its farm used the last water.
 * Compare the two offers with the next census on the very same world. */
import { expect as assertion, test, type Locator } from '@playwright/test';
import { headcount, people, RESCUE, rescueParty, rescueStores, resourceName } from '@atg/shared';
import { collectClipping } from '../tests/clipping';
import { aboard } from './channelSteps';
import { LANGUAGES, wheelIn } from './views';
import { wheelTo } from './wheelTo';

const expect = assertion.configure({ timeout: 25_000 });
const views = [
  ['wide', { width: 1440, height: 900 }],
  ['small', { width: 1152, height: 720 }],
  ['phone', { width: 390, height: 844 }],
  ['landscape', { width: 915, height: 412 }],
] as const;

for (const [view, viewport] of views) test.describe(view, () => {
  const finger = view === 'phone' || view === 'landscape';
  test.use({ viewport, hasTouch: finger, isMobile: false, actionTimeout: 40_000,
    contextOptions: { reducedMotion: view === 'small' ? 'reduce' : 'no-preference' } });

  for (const lang of LANGUAGES) test('Civilian rescue ' + view + ' ' + lang, async ({ page }, proof) => {
    test.setTimeout(300_000);
    const word = (en: string, fr: string) => lang === 'fr' ? fr : en;
    const press = (key: Locator) => finger ? key.tap() : key.click();
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => {
      if (m.type() === 'error' && !/401 \(Unauthorized\)/.test(m.text())) errors.push(m.text());
    });
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    const title = word('Planet stats', 'Bilan planétaire');
    const stats = page.getByRole('dialog', { name: title, exact: true });
    const residents = stats.getByTestId('residents');
    const call = residents.getByTestId('rescue-call'), state = residents.getByTestId('rescue-state');
    const table = page.locator('.rescue-table');
    const party = table.locator('.table-side').last(), fares = table.locator('.table-side').first();
    const warning = table.getByTestId('rescue-outlook');
    const agree = table.getByTestId('rescue-agree'), confirm = table.getByRole('checkbox');
    const passengers = party.locator('.table-amount').first();
    const photo = async (label: string, area: Locator) => {
      await expect(area).toBeVisible();
      await page.screenshot({ path: proof.outputPath([view, lang, label].join('-') + '.jpeg'), quality: 94 });
      expect(await area.evaluate(collectClipping), label).toEqual([]);
      const excess = await area.evaluate(el => Math.max(...[el, ...el.querySelectorAll(
        '.hw-window__glass,.table-head,.table-side,.table-chip,.table-good,.table-editor,.rescue-reading,.rescue-accord,button',
      )].map(e => e.scrollWidth - e.clientWidth)));
      expect(excess, label).toBeLessThanOrEqual(1);
    };
    const census = async () => {
      await press(button(title));
      await press(stats.getByRole('tab', { name: 'Population', exact: true }));
      await expect(state).toBeVisible();
      await wheelTo(state);
    };
    const offer = async (amount: string) => {
      await press(table.locator('.table-good').filter({ hasText: resourceName(lang, 'ore') }));
      const form = table.locator('.table-editor');
      if (amount === 'all') await press(form.getByRole('button', { name: word('Everything', 'Tout'), exact: true }));
      else {
        await press(form.getByRole('textbox'));
        await page.keyboard.press('Control+a');
        await page.keyboard.type(amount);
      }
      await press(form.locator('button[type="submit"]'));
      await expect(form).toHaveCount(0);
    };

    await aboard(page, 'exchange-176');
    const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
    if (lang === 'fr') {
      await press(button('Bridge settings'));
      await press(page.getByRole('radio', { name: 'Français', exact: true }));
      await expect(nav).toHaveAccessibleName('Navigation principale');
      await page.keyboard.press('Escape');
    }
    await press(nav.getByRole('group', { name: /^(Planets|Planètes)$/ }).getByRole('button').first());
    const canvas = page.getByTestId('planet-canvas').locator('canvas');
    await expect(canvas).toBeVisible({ timeout: 60_000 });
    await expect(page.getByTestId('rescue-call')).toHaveCount(0);
    await census();
    await expect(residents.locator('[data-people]')).toHaveCount(1);
    await expect(residents.locator('[data-people="forged"]')).toHaveCount(1);
    await expect(call).toHaveText(word('Call a civilian ship', 'Appeler un vaisseau civil'));
    await photo('01-loss', state);
    await press(call);
    await expect(canvas).toHaveAttribute('data-rescue', 'landing');
    // Both boxes are read in one instant, while the landing is on: read one
    // after the other on a busy machine, the second could come after its end.
    await expect.poll(() => canvas.evaluate((picture) => {
      const scene = picture.closest('.planet-scene[data-rescue]');
      if (!scene) return 'the landing is over';
      const [a, b] = [picture.getBoundingClientRect(), scene.getBoundingClientRect()];
      return Math.max(...(['x', 'y', 'width', 'height'] as const).map((side) => Math.abs(a[side] - b[side]))) <= 2 ? 'fills the scene' : 'smaller than the scene';
    }), { message: 'the landing fills the scene', intervals: [50] }).toBe('fills the scene');
    await expect(page.locator('.planet-scene > .ls-card-dock')).toBeHidden();
    await page.waitForTimeout(1000);
    await photo('02-landing', page.getByTestId('rescue-landing'));

    await expect(table).toBeVisible();
    await expect(canvas).not.toHaveAttribute('data-rescue', 'landing');
    await expect(party).toContainText(word('Civilian ship', 'Vaisseau civil'));
    await expect(party).toContainText(people(RESCUE.min, lang));
    await expect(table.locator('time')).toContainText('UTC');
    await expect(confirm).toBeDisabled();
    await photo('03-table', table);
    await press(table.locator('[data-help="rescue"]'));
    const rule = page.locator('[data-passage="rescue"]');
    await expect(rule).toBeInViewport();
    await photo('04-help', rule);
    await page.keyboard.press('Escape');
    await expect(rule).toHaveCount(0);

    await offer('1');
    await expect(table.locator('.meet-warning')).toContainText(word('Add more goods', 'Ajoutez des marchandises'));
    await expect(confirm).toBeDisabled();
    await expect(agree).toBeDisabled();
    await offer('10');
    await expect(passengers).toHaveText(/^\d+k$/);
    const small = Number((await passengers.innerText()).replace(/\D/g, ''));
    expect(small).toBeGreaterThanOrEqual(RESCUE.min);
    expect(small).toBeLessThan(RESCUE.max);
    await expect(warning).toContainText(word('Water', 'Eau'));
    await expect(agree).toBeDisabled();
    await photo('05-small-group', table);
    await press(table.getByTestId('confirm-check'));
    await expect(agree).toBeEnabled();

    // Changing even one quantity takes the tick back.
    await offer('all');
    await expect(confirm).not.toBeChecked();
    await expect(agree).toBeDisabled();
    await expect(passengers).toHaveText(people(RESCUE.max, lang));
    await expect(party).toContainText(RESCUE.supplyDays + word(' d', ' j'));
    await expect(fares).toContainText(word('stays here', 'reste ici'));
    await expect(warning).toContainText(word('will die', 'mourront'));
    await expect(warning).toContainText(word('Water', 'Eau'));
    await expect(warning).toContainText(word('No births', 'Aucune naissance'));
    for (const target of [agree, confirm, warning.locator('strong')]) await expect(target).toBeInViewport();
    await photo('06-full-group', table);
    const chips = party.locator('.table-chips');
    for (const key of Object.keys(rescueStores(RESCUE.max))) {
      const row = chips.locator('.table-chip').filter({ hasText: resourceName(lang, key) });
      await expect(row).toHaveCount(1);
    }
    await wheelIn(chips, chips.locator('.table-chip').last().locator('.table-amount'));
    await expect(passengers).toBeInViewport({ ratio: 0.99 });
    await photo('07-stores', table);

    await press(table.getByTestId('confirm-check'));
    await expect(agree).toBeEnabled();
    await press(agree);
    await expect(table).toHaveCount(0);
    await expect(state).toContainText(word('Next rescue', 'Prochain secours'));
    const receipt = state.locator('time');
    await expect(receipt).toContainText('UTC');
    const date = await receipt.getAttribute('datetime');
    const arrived = rescueParty(RESCUE.max);
    for (const who of ['human', 'vess'] as const) {
      const row = residents.locator('[data-people="' + who + '"]');
      await expect(row.locator('.people-flow__head strong')).toHaveText(people(headcount(arrived[who]), lang));
    }
    await expect(residents.locator('[data-people="forged"]')).toHaveCount(1);
    await expect(call).toHaveCount(0);
    await wheelTo(state);
    await photo('08-return', state);
    await page.keyboard.press('Escape');
    await census();
    await expect(receipt).toHaveAttribute('datetime', date!);
    await expect(call).toHaveCount(0);
    await photo('09-next-call', state);
    expect(errors).toEqual([]);
  });
});
