/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @verifies docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** A fresh seeded world with forgedLoss.sql at ×1200 for each visit.
 * Read only the bridge. Build on that same world, then wait for its census. */
import { expect as assertion, test, type Locator } from '@playwright/test';
import { peopleLabels } from '../../client/src/i18n/peopleLabels';
import { ageLabels } from '../../client/src/i18n/ageLabels';
import { confirmSpend } from './confirmUnlock';
import { pickSite } from './phoneReadings';
import { wheelTo } from './wheelTo';

const expect = assertion.configure({ timeout: 20_000 });
const views = [
  ['wide', { width: 1440, height: 900 }],
  ['small', { width: 1152, height: 720 }],
  ['phone', { width: 390, height: 844 }],
] as const;

// Work in inhabitants, so the addition checks the last printed digit.
const inhabitants = (text: string) => Math.round(1000 * Number(text.replace(/[k\s]/g, '').replace(',', '.')));
function parts(values: string[]) {
  expect(values).toHaveLength(3);
  const [total, service, worn] = values.map(inhabitants) as [number, number, number];
  expect(service + worn).toBe(total);
  return { total, service, worn };
}

for (const [view, viewport] of views) test.describe(view, () => {
  const finger = view === 'phone';
  test.use({ viewport, hasTouch: finger, isMobile: false, actionTimeout: 40_000 });
  for (const lang of ['en', 'fr'] as const) test(`Forged before and after the workshop · ${view} ${lang}`, async ({ page }, info) => {
    test.setTimeout(360_000);
    const fr = lang === 'fr', words = peopleLabels[lang], ages = ageLabels[lang];
    const title = fr ? 'Bilan planétaire' : 'Planet stats';
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    const press = (item: Locator) => finger ? item.tap() : item.click();
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    const shot = async (label: string, target: Locator) => {
      await wheelTo(target);
      await expect(target).toBeInViewport({ ratio: 0.98 });
      const overflow = await target.evaluate(el => el.scrollWidth - el.clientWidth);
      expect(overflow, label).toBeLessThanOrEqual(1);
      // The window itself must not be wider than its glass: its right edge would be cut.
      const wide = await page.locator('.ls-stats-content').evaluateAll(all => all.map(el => {
        const edge = el.getBoundingClientRect().right - 11;
        return [...el.querySelectorAll('*')].filter(item => !item.closest('.ages-table')
          && item.getClientRects().length && item.getBoundingClientRect().right > edge)
          .map(item => `${item.tagName} ${item.getAttribute('class')} ${Math.round(item.getBoundingClientRect().right - edge)}`);
      }).flat());
      expect(wide.filter(item => !item.startsWith('DIV hw-tabs ')), label).toEqual([]);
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
    const desk = page.locator('.planet-inspector [data-desk="population"]');
    const warning = page.getByTestId('forged-warning');
    const split = async (root: Locator) => {
      const reading = root.getByTestId('forged-split');
      await expect(reading).toContainText(words.chassis.service);
      await expect(reading).toContainText(words.chassis.worn);
      await expect(reading.locator('.forged-bar > span')).toHaveCount(2);
      return parts(await reading.locator('strong').allTextContents());
    };
    const before = await split(desk);
    expect(before.total).toBe(54000);
    expect(before.worn).toBeGreaterThanOrEqual(25600);
    await expect(warning).toHaveCount(1);
    await expect(desk.getByTestId('forged-pace')).toContainText(fr ? '100 j en jeu' : '100 d in game');
    await shot('01-population', desk.getByTestId('forged-split'));

    const stats = page.getByRole('dialog', { name: title });
    const open = async () => {
      await press(button(title));
      await press(stats.getByRole('tab', { name: 'Population', exact: true }));
    };
    await open();
    const daily = stats.getByTestId('population-ages');
    const flow = daily.locator('.ages-groups:not(.ages-graphs) [data-folk="forged"]');
    const graph = daily.locator('.ages-chart[data-folk="forged"]');
    const workshop = stats.getByTestId('forged-workshop');
    const order = workshop.getByRole('button', { name: words.order, exact: true });
    await expect(order).toBeDisabled();
    expect((await split(stats.getByTestId('population-pyramid'))).total).toBe(before.total);
    expect((await split(stats.locator('.people-card[data-people="forged"]'))).total).toBe(before.total);
    await expect(daily).toContainText(words.chassis.work);
    await expect(flow.locator('dd').first()).not.toHaveText('0');
    await expect(flow.locator('dd').nth(1)).toHaveText('0');
    await expect(flow.locator('dd').last()).toHaveText('0');
    await shot('02-day', flow);

    const dates = async () => {
      const rows = await graph.locator('tbody tr').evaluateAll(lines =>
        lines.map(line => Array.from(line.querySelectorAll('td'), cell => cell.textContent ?? '')));
      expect(rows).toHaveLength(5);
      const readings = rows.map(parts);
      for (const item of readings) expect(item.total).toBe(readings[0]!.total);
      return readings;
    };
    const decline = await dates();
    expect(decline[0]!.total).toBe(before.total);
    for (const [i, item] of decline.entries()) if (i) {
      expect(item.service).toBeLessThan(decline[i - 1]!.service);
      expect(item.worn).toBeGreaterThan(decline[i - 1]!.worn);
    }
    const keys = graph.getByRole('button');
    await expect(keys).toHaveCount(5);
    for (const key of await keys.all()) {
      await expect(key).toHaveAccessibleName(new RegExp(`Total .* ${words.chassis.service}.*${words.chassis.worn}`));
    }
    await press(keys.nth(1));
    if (!finger) {
      await page.keyboard.press('Tab');
      await expect(keys.nth(2)).toBeFocused();
      await page.keyboard.press('Enter');
    }
    const selected = finger ? 1 : 2;
    await expect(keys.nth(selected)).toHaveAttribute('aria-expanded', 'true');
    const detail = graph.locator('.ages-key');
    await expect(detail).toContainText(ages.date(finger ? 30 : 60));
    // A census can land between the click and the reading. Compare the
    // selected key with its table row from the same paint of the graph.
    const shown = await graph.evaluate((root, index) => {
      const row = root.querySelectorAll('tbody tr')[index]!;
      const values = (cells: NodeListOf<Element>) => Array.from(cells, cell => cell.textContent ?? '');
      return {
        label: root.querySelector('.ages-key strong')!.textContent,
        key: values(root.querySelectorAll('.ages-key b')),
        row: values(row.querySelectorAll('td')),
      };
    }, selected);
    const selectedDay = parts(shown.row);
    expect(shown.label).toContain(ages.total + ' ' + shown.row[0]);
    expect(shown.key.map(inhabitants)).toEqual([selectedDay.service, selectedDay.worn]);
    await shot('03-decline', graph);
    const births = stats.getByTestId('birth-split');
    await expect(births).toContainText(words.names.forged + ' 0');
    await expect(births.locator('strong').first()).not.toHaveText('0');
    await shot('04-births', births);
    await expect(warning).toHaveCount(1);
    await expect(warning).toContainText(words.chassis.plan);
    await shot('05-warning', warning);
    await press(warning.getByRole('button', { name: words.chassis.plan }));
    await expect(stats).toHaveCount(0);

    const card = page.locator('.ls-card-dock article[data-plan="workshop"]');
    await expect(card).toBeFocused();
    await expect(card).toHaveAttribute('data-state', 'placeable');
    await expect(card).toBeInViewport();
    if (finger) await card.locator('button[aria-pressed]').tap();
    else await page.keyboard.press('Enter');
    const plot = page.getByRole('button', { name: /^\S+ 7 —/ });
    await pickSite(page, plot, finger);
    if (finger) {
      const review = page.getByTestId('spend-review');
      const pay = review.locator('.unlock-confirm');
      await expect(pay).toHaveAttribute('aria-disabled', 'false');
      await pay.tap();
      await expect(review).toHaveCount(0);
    } else await confirmSpend(page, 'keyboard');
    await expect(plot).toHaveAttribute('data-occupied', 'true');

    await open();
    await expect(order).toBeEnabled({ timeout: 90_000 });
    await expect(warning).toHaveCount(0);
    await expect(flow).toContainText(words.chassis.caught);
    await expect(flow.locator('dd').last()).toHaveText('0');
    await expect(flow.locator('dd').nth(1)).not.toHaveText('0');
    const restored = await dates();
    expect(restored[1]!.service).toBeGreaterThan(restored[0]!.service);
    expect(restored[1]!.worn).toBeLessThan(restored[0]!.worn);
    await shot('06-overhaul', flow);
    await shot('07-recovery', graph);

    // Check an actual census, as well as the curve calculated before it.
    await expect.poll(async () => (await split(flow)).service, { timeout: 115_000, intervals: [1000, 2000] })
      .toBeGreaterThan(restored[0]!.service);
    const after = await split(flow);
    expect(after.worn).toBeLessThan(restored[0]!.worn);
    expect(after.total).toBe(before.total);
    await expect(warning).toHaveCount(0);
    const cardReading = stats.locator('.people-card[data-people="forged"]');
    expect((await split(cardReading)).total).toBe(before.total);
    await shot('08-back-in-service', cardReading.getByTestId('forged-split'));
    await info.attach('census.json', { contentType: 'application/json', body: JSON.stringify({ before, decline, restored, after }) });
    expect(errors).toEqual([]);
  });
});
