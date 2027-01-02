/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @verifies docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** A fresh seeded world with forgedLoss.sql at ×1200 for each visit.
 * Read only the bridge. Build on that same world, then wait for its census. */
import { expect as assertion, test, type Locator } from '@playwright/test';
import { peopleLabels } from '../../client/src/i18n/peopleLabels';
import { ageLabels } from '../../client/src/i18n/ageLabels';
import { flowLabels } from '../../client/src/i18n/flowLabels';
import { confirmSpend } from './confirmUnlock';
import { pickSite } from './phoneReadings';
import { readTabs } from './statsTabs';
import { wheelTo } from './wheelTo';
import { openBlock } from '../tests/panelBlocks';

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
    const fr = lang === 'fr', words = peopleLabels[lang], ages = ageLabels[lang], flow = flowLabels[lang];
    const title = fr ? 'Bilan planétaire' : 'Planet stats';
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    const press = (item: Locator) => finger ? item.tap() : item.click();
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    const picture = async (label: string) => {
      await page.waitForTimeout(400);
      await page.screenshot({ path: info.outputPath(`${view}-${lang}-${label}.png`) });
    };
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
      await picture(label);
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
    const open = async () => {
      await press(button(title));
      await press(stats.getByRole('tab', { name: 'Population', exact: true }));
    };
    await open();
    const line = stats.getByTestId('residents').locator('[data-people="forged"]');
    const passing = (pass: string) => line.locator(`[data-pass="${pass}"] b`);
    const warning = line.getByTestId('no-workshop');
    const graph = stats.getByTestId('population-ages').locator('.ages-chart[data-folk="forged"]');
    // The total and the two boxes that make it.
    const split = async () => {
      await expect(line).toContainText(flow.chassis.actives);
      await expect(line).toContainText(flow.chassis.seniors);
      return parts(await line.locator('.people-flow__head strong, .people-flow__box b').allTextContents());
    };
    const before = await split();
    expect(before.total).toBe(54000);
    expect(before.worn).toBeGreaterThanOrEqual(25600);
    await expect(passing('worn')).not.toHaveText('0');
    await expect(passing('overhauled')).toHaveText('0');
    await expect(passing('built')).toHaveText('0');
    // The Forged are built, never born. The two other peoples have children.
    await expect(passing('born')).toHaveCount(0);
    for (const who of ['human', 'vess'])
      await expect(stats.getByTestId('residents').locator(`[data-people="${who}"] [data-pass="born"] b`)).not.toHaveText('0');
    await expect(warning).toHaveCount(1);
    await expect(warning).toContainText(flow.noWorkshop);
    await shot('01-day', line);

    const dates = async () => {
      const rows = await graph.locator('tbody tr').evaluateAll(lines =>
        lines.map(line => Array.from(line.querySelectorAll('td'), cell => cell.textContent ?? '')));
      expect(rows).toHaveLength(4);
      const readings = rows.map(([service, worn, total]) => parts([total!, service!, worn!]));
      for (const item of readings) expect(item.total).toBe(readings[0]!.total);
      return readings;
    };
    const decline = await dates();
    expect(decline[0]!.total).toBe(before.total);
    for (const [i, item] of decline.entries()) {
      const earlier = i ? decline[i - 1]! : before;
      expect(item.service).toBeLessThan(earlier.service);
      expect(item.worn).toBeGreaterThan(earlier.worn);
    }
    const keys = graph.getByRole('button');
    await expect(keys).toHaveCount(4);
    for (const key of await keys.all()) await expect(key).toHaveAccessibleName(/ · 54k$/);
    await wheelTo(keys.first());
    await press(keys.first());
    if (!finger) {
      await page.keyboard.press('Tab');
      await expect(keys.nth(1)).toBeFocused();
      await page.keyboard.press('Enter');
    }
    const selected = finger ? 0 : 1;
    await expect(keys.nth(selected)).toHaveAttribute('aria-expanded', 'true');
    // A census can land between the click and the reading. Compare the
    // opened column with its table row from the same paint of the graph.
    const shown = await graph.evaluate((root, index) => {
      const values = (cells: NodeListOf<Element>) => Array.from(cells, cell => cell.textContent ?? '');
      return {
        text: root.querySelector('.ages-reading')!.textContent,
        reading: values(root.querySelectorAll('.ages-reading b')),
        row: values(root.querySelectorAll('tbody tr')[index]!.querySelectorAll('td')),
      };
    }, selected);
    expect(shown.text).toContain(ages.date(finger ? 30 : 60));
    expect(shown.reading).toEqual(shown.row.slice(0, 2));
    await shot('02-decline', graph);
    await readTabs(stats, press, picture);
    await press(stats.getByRole('tab', { name: 'Population', exact: true }));
    const plan = warning.getByTestId('go-workshop');
    await wheelTo(plan);
    await expect(plan).toHaveText(flow.showWorkshop);
    await press(plan);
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
    await expect(warning).toHaveCount(0);
    // The workshop overhauls once its site is finished.
    await expect(passing('overhauled')).not.toHaveText('0', { timeout: 90_000 });
    const current = await split(), restored = await dates();
    expect(restored[0]!.service).toBeGreaterThan(current.service);
    expect(restored[0]!.worn).toBeLessThan(current.worn);
    await shot('03-overhaul', line);
    await shot('04-recovery', graph);

    // Check an actual census, as well as the curve calculated before it.
    await expect.poll(async () => (await split()).service, { timeout: 115_000, intervals: [1000, 2000] })
      .toBeGreaterThan(current.service);
    const after = await split();
    expect(after.worn).toBeLessThan(current.worn);
    expect(after.total).toBe(before.total);
    await shot('05-back-in-service', line);

    // The order and the prices are at the workshop itself.
    await page.keyboard.press('Escape');
    await expect(stats).toHaveCount(0);
    await pickSite(page, plot, finger);
    await openBlock(page, 'forged', press);
    const desk = page.getByTestId('workshop-desk');
    await expect(desk).toHaveCount(1);
    await expect(desk).toContainText(words.buildCost);
    await expect(desk).toContainText(words.overhaulCost);
    const order = desk.getByRole('button', { name: words.order, exact: true });
    await expect(order).toBeEnabled();
    await wheelTo(order);
    await expect(order).toBeInViewport({ ratio: 0.98 });
    await picture('06-workshop');
    await info.attach('census.json', { contentType: 'application/json', body: JSON.stringify({ before, decline, current, restored, after }) });
    expect(errors).toEqual([]);
  });
});
