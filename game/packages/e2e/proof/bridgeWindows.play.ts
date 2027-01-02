/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O1-66 | docs/DESIGN_SYSTEM_APP.md §§14.91, 14.110–14.113 | docs/MANUAL_PLAN.md §§5, 10.95 */
/** @verifies docs/BACKLOG.md#O1-66 | docs/DESIGN_SYSTEM.md §§5–8 | docs/DESIGN_SYSTEM_APP.md §§14.91, 14.110–14.113 | docs/MANUAL_PLAN.md §§5, 10.95 */
/**
 * A captain with a working colony reads the world, a warehouse and its hold, the
 * plan press, the panels of the chart and every tab of a ship, then the handbook,
 * in both languages. Career: flight cargo. Nothing is ordered, so the three sizes share it.
 */
import { devices, expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import { wheelTo } from './wheelTo';
import { openBlock } from '../tests/panelBlocks';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];

async function visit(page: Page, info: TestInfo, hand: 'mouse' | 'keyboard' | 'phone') {
  test.setTimeout(420_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const shot = async (name: string) => {
    await page.waitForTimeout(700);
    await page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92 });
  };
  const focused = (item: Locator) => item.and(page.locator(':focus')).count();
  /** The chosen hand reaches a control: a click, or Tab until it has the focus. */
  const reach = async (item: Locator) => {
    await expect(item).toBeVisible({ timeout: 45_000 });
    if (hand !== 'keyboard') return item.click();
    for (let i = 0; i < 220 && !(await focused(item)); i++) await page.keyboard.press('Tab');
    await expect(item).toBeFocused();
  };
  /** One gesture of the chosen hand: a click, or Tab then Enter. */
  const press = async (item: Locator) => {
    await reach(item);
    if (hand === 'keyboard') await page.keyboard.press('Enter');
  };
  /** Brings the last line of a panel on screen: the wheel, or Tab down to its last key. */
  const readToTheEnd = async (panel: Locator) => {
    if (hand === 'keyboard') {
      const last = panel.getByRole('button').last();
      for (let i = 0; i < 160 && !(await focused(last)); i++) await page.keyboard.press('Tab');
      return expect(last).toBeInViewport();
    }
    await panel.hover({ position: { x: 30, y: 120 } });
    for (let i = 0; i < 14; i++) await page.mouse.wheel(0, 300);
  };

  await page.goto('/');
  for (const [field, text] of [
    ['E-mail', 'flight-2628@atg.local'],
    ['Password', 'Hold-demo-' + (process.env.ATG_E2E_CLIENT_PORT ?? '5183')],
  ] as const) {
    await reach(page.getByLabel(field, { exact: true }));
    await page.keyboard.type(text);
  }
  await page.keyboard.press('Enter');
  const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
  await expect(nav).toBeVisible({ timeout: 45_000 });

  for (const fr of [false, true]) {
    const tag = fr ? 'fr' : 'en';
    await press(page.getByRole('button', { name: /^(Bridge settings|Réglages de passerelle)$/ }));
    const tongue = page.getByRole('radio', { name: fr ? 'Français' : 'English', exact: true });
    await expect(tongue).toBeVisible({ timeout: 45_000 });
    if (hand !== 'keyboard') await tongue.click();
    else if (!(await tongue.isChecked())) {
      // The arrows move the choice inside a radio group, from the one already made.
      await reach(page.getByRole('radio', { name: fr ? 'English' : 'Français', exact: true }));
      await page.keyboard.press(fr ? 'ArrowDown' : 'ArrowUp');
    }
    await expect(nav).toHaveAccessibleName(fr ? 'Navigation principale' : 'Main');
    await page.keyboard.press('Escape');

    await press(nav.getByRole('group', { name: fr ? 'Planètes' : 'Planets', exact: true }).getByRole('button').first());
    const inspector = page.locator('.planet-inspector');
    await expect(inspector).toBeVisible({ timeout: 45_000 });
    const tiles = page.getByRole('group', { name: fr ? 'Cases de la planète' : 'Planet surface tiles' });
    const store = tiles.getByRole('button', { name: fr ? /^Case .*entrepôt/i : /^Tile .*warehouse/i }).first();
    await expect(store).toBeVisible({ timeout: 45_000 });
    await shot(tag + '-01-world');
    await readToTheEnd(inspector);
    await shot(tag + '-02-inspector-end');

    const building = page.getByRole('region', { name: fr ? 'Réglages du bâtiment' : 'Building settings' });
    await store.press('Enter');
    await expect(building).toBeVisible();
    await shot(tag + '-03-warehouse');
    await openBlock(building, 'store', press);
    await press(building.getByRole('button', { name: fr ? 'Ouvrir l’entrepôt' : 'Open warehouse', exact: true }));
    const deck = page.getByRole('dialog', { name: fr ? /entrepôt/i : /warehouse/i });
    await expect(deck).toBeVisible();
    await shot(tag + '-04-deck');
    await page.keyboard.press('Escape');
    await expect(deck).toHaveCount(0);
    await page.keyboard.press('Escape');

    await tiles.getByRole('button', { name: fr ? /^Case .*(chantier naval|spatioport)/i : /^Tile .*(shipyard|spaceport)/i }).first().press('Enter');
    await expect(building).toBeVisible();
    await shot(tag + '-05-shipyard');
    await readToTheEnd(building);
    await shot(tag + '-06-shipyard-end');
    await page.keyboard.press('Escape');

    await press(nav.getByRole('button', { name: fr ? /^Galaxie/ : /^Galaxy/ }));
    const inspect = page.getByRole('button', { name: fr ? /^Examiner / : /^Inspect / }).first();
    const body = page.locator('.galaxy-panel--body');
    await expect(inspect).toBeVisible({ timeout: 45_000 });
    await inspect.press('Enter');
    await expect(body).toBeVisible();
    await shot(tag + '-07-body');
    await page.keyboard.press('Escape');

    await press(nav.getByRole('button', { name: fr ? /^Flotte/ : /^Fleet/ }));
    await press(page.locator('.fleet-choice').first());
    await press(page.getByRole('button', { name: fr ? /^Commander/ : 'Command ship' }).last());
    const helm = page.locator('.galaxy-panel--ship');
    await expect(helm).toBeVisible({ timeout: 45_000 });
    const tabs = helm.getByRole('tab');
    for (let i = 0; i < (await tabs.count()); i++) {
      if (hand === 'keyboard' && i) await page.keyboard.press('ArrowRight');
      else await press(tabs.nth(i));
      await expect(tabs.nth(i)).toHaveAttribute('aria-selected', 'true');
      await shot(`${tag}-08-ship-${i}`);
    }

    await press(nav.getByRole('button', { name: 'Codex', exact: true }));
    const book = page.getByRole('dialog', { name: 'Codex', exact: true });
    await press(book.getByRole('button', { name: fr ? 'Cabine d’écoute' : 'Audio', exact: true }));
    const lesson = book.getByText(fr ? /un récepteur affiche une onde bleue/ : /a receiver shows a moving blue wave/);
    await expect(lesson).toBeVisible();
    if (hand !== 'keyboard') await wheelTo(lesson);
    await shot(tag + '-09-codex');
    await page.keyboard.press('Escape');
    await expect(book).toHaveCount(0);
  }
  expect(errors).toEqual([]);
}

test('Read the panels of a colony with the mouse', ({ page }, info) => visit(page, info, 'mouse'));
test.describe('compact desk', () => {
  test.use({ viewport: { width: 1152, height: 720 } });
  test('Read the panels of a colony from the keyboard', ({ page }, info) => visit(page, info, 'keyboard'));
});
test.describe('phone', () => {
  test.use(phone);
  test('Read the panels of a colony on a phone held sideways', ({ page }, info) => visit(page, info, 'phone'));
});
