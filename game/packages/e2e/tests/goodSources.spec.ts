/** @spec docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** @verifies docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** Real first-colony readings with no prepared inventory, grants, waiting for
 * production or time controls. The same assertions hold at ×1 and ×3600. */
import { expect as assertion, test } from '@playwright/test';
import { stockUseLabels } from '../../client/src/i18n/stockUseLabels';
import { awaken, LANGUAGES } from '../proof/views';

const expect = assertion.configure({ timeout: 20_000 });
for (const lang of LANGUAGES) {
  test('a new colony finds its first mine and the file for a converter, ' + lang, async ({ page }) => {
    test.setTimeout(180_000);
    const nav = await awaken(page, `e2e-sources-${lang}-${Date.now()}@test.local`, lang);
    const words = stockUseLabels[lang];
    await nav.getByRole('group', { name: lang === 'fr' ? 'Planètes' : 'Planets', exact: true })
      .getByRole('button').first().click();
    const cell = (id: string) => page.locator('.cmd-resource-cell[data-resource="' + id + '"]');
    await expect(cell('ore')).toBeAttached({ timeout: 60_000 });
    const orders: string[] = [];
    page.on('request', (request) => {
      const path = new URL(request.url()).pathname;
      if (request.method() !== 'GET' && path.startsWith('/api/')) orders.push(path);
    });
    const stock = page.locator('.sample-screen');
    const source = stock.locator('[data-stock="sources"]');
    const board = page.locator('.uses-window');
    const open = async (good: string) => {
      await cell(good).click();
      await expect(source).toContainText(words.sources);
      await source.click();
      await expect(board.locator('[data-resource-picture="' + good + '"]')).toHaveCount(1);
    };

    // The pilot's tank is not a stock of star fuel on this world.
    await cell('fuel_hot').click();
    await expect(stock).toContainText(words.noSource);
    await expect(source).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(stock).toHaveCount(0);

    // Reaching the hand does not press Place or choose a recipe or a plot.
    await open('ore');
    const build = board.getByRole('region', { name: words.sourceGroups.build, exact: true });
    await build.locator('[data-use="building:mine"]').click();
    await expect(board).toHaveCount(0);
    await expect(stock).toHaveCount(0);
    const card = page.locator('[data-use-target="card:mine"] [data-use-key]');
    await expect(card).toBeFocused();
    await expect(card).toBeInViewport();
    await expect(card).toHaveAttribute('aria-pressed', 'false');

    await open('steel_l');
    const furnace = board.locator('[data-use="gear:arc_furnace"]');
    await expect(furnace).toHaveAttribute('data-locked', 'true');
    await furnace.click();
    await expect(stock).toHaveCount(0);
    await expect(board).toHaveCount(0);
    const file = page.locator('[data-use-target="tech:gear_arc_furnace"]');
    await expect(file).toBeVisible();
    await expect(file.and(page.locator(':focus')).or(file.locator('[data-use-key]:focus'))).toBeInViewport();
    expect(orders).toEqual([]);
  });
}
