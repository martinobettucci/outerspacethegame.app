/** @spec docs/BACKLOG.md#O1-63 | docs/DESIGN_SYSTEM_APP.md §14.5 | docs/DESIGN_SYSTEM.md §7 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O1-63 | docs/DESIGN_SYSTEM_APP.md §14.5 | docs/DESIGN_SYSTEM.md §7 | docs/MANUAL_PLAN.md §5 */
/** A new captain reads one family of orders at a time, with a mouse and a
 * keyboard on two desks, and with one finger on a phone held sideways. */
import { devices, expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import { openTab, shipTab, type ShipTab } from './shipTabs';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];

async function journey(page: Page, info: TestInfo, touch: boolean) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) errors.push(m.text());
  });
  const press = (target: Locator) => (touch ? target.tap() : target.click());
  const open = (panel: Locator, name: ShipTab) => openTab(panel, name, { press: touch ? 'tap' : 'click' });
  const button = (name: string | RegExp, root: Page | Locator = page) =>
    root.getByRole('button', { name, exact: typeof name === 'string' });
  const write = async (field: Locator, text: string) => {
    await press(field);
    await page.keyboard.press('Control+a');
    await page.keyboard.type(text);
  };
  const shot = async (name: string) => {
    await page.waitForTimeout(700);
    await page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92 });
  };
  // The open family is the only one on screen, and its row fits the panel.
  const alone = async (panel: Locator, name: ShipTab) => {
    await expect(shipTab(panel, name)).toHaveAttribute('aria-selected', 'true');
    await expect(panel.getByRole('tabpanel')).toHaveCount(1);
    const row = (await panel.getByRole('tablist').boundingBox())!;
    const plate = (await panel.boundingBox())!;
    expect(row.x).toBeGreaterThanOrEqual(plate.x);
    expect(row.x + row.width).toBeLessThanOrEqual(plate.x + plate.width + 1);
    for (const tab of await panel.getByRole('tab').all()) {
      await expect(tab).toBeInViewport({ ratio: 0.99 });
      expect(await tab.evaluate((n) => n.scrollWidth - n.clientWidth)).toBeLessThanOrEqual(1);
    }
  };

  await page.goto('/');
  await press(button('No account? Awaken a new Sovereign'));
  await write(page.getByLabel('E-mail', { exact: true }), 'stations-' + Date.now() + '@atg.local');
  await write(page.getByLabel('Password', { exact: true }), 'Watch-bridge-47');
  await write(page.getByLabel('Sovereign name', { exact: true }), 'Oren');
  await press(button('Awaken'));
  const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
  await expect(nav).toBeVisible({ timeout: 45_000 });
  await press(button('Fleet', nav));
  await press(button(/First hauler/i, page.getByRole('complementary', { name: 'Fleet roster' })));
  await press(button('Command ship'));

  const ship = page.getByRole('complementary', { name: /First hauler|Premier cargo/i });
  await expect(ship.getByRole('tab')).toHaveText(['Flight', 'Berth', 'Hold', 'Trade', 'Systems']);
  await alone(ship, 'Flight');
  await shot('01-flight');

  // A tonnage typed in the hold survives a look at the other families.
  const hold = await open(ship, 'Hold');
  await alone(ship, 'Hold');
  const tons = hold.getByRole('spinbutton', { name: 'Tons', exact: true });
  await write(tons, '2.3');
  // The tank is empty. The closed Flight tab says so.
  await expect(shipTab(ship, 'Flight')).toHaveAttribute('data-lamp', 'urgent');
  await shot('02-hold-urgent-lamp');
  const berth = await open(ship, 'Berth');
  await alone(ship, 'Berth');
  await expect(tons).toBeHidden();
  await press(button('Refuel', berth));
  await expect(page.locator('.galaxy-notice')).toContainText('Tank refueled.');
  await expect(shipTab(ship, 'Flight')).not.toHaveAttribute('data-lamp');
  await shot('03-berth');
  await open(ship, 'Trade');
  await alone(ship, 'Trade');
  await shot('04-trade');
  await open(ship, 'Hold');
  await expect(tons).toHaveValue('2.3');

  if (!touch) {
    // The pressed tab has the keyboard. Walk the row from there.
    await press(shipTab(ship, 'Hold'));
    for (const [key, name] of [
      ['ArrowRight', 'Trade'], ['End', 'Systems'], ['ArrowRight', 'Flight'], ['ArrowLeft', 'Systems'], ['Home', 'Flight'],
    ] as const) {
      await page.keyboard.press(key);
      await expect(shipTab(ship, name)).toBeFocused();
      await alone(ship, name);
    }
    await shot('05-keyboard');
  }

  // The tab stays with the captain from one ship to the next that has it.
  const craft = page.getByRole('complementary').filter({ has: page.locator('.helm-signal') });
  const reach = async (who: RegExp) => {
    await press(button('Close ship'));
    await press(button('Fleet', nav));
    await press(button(who, page.getByRole('complementary', { name: 'Fleet roster' })));
    await press(button('Command ship'));
  };
  await reach(/Sovereign/);
  await expect(craft).toBeVisible();
  await shot('07-personal');
  await reach(/First hauler/i);

  await press(button('Bridge settings'));
  await press(page.getByRole('radio', { name: 'Français', exact: true }));
  await expect(nav).toHaveAccessibleName('Navigation principale');
  await page.keyboard.press('Escape');
  await expect(ship.getByRole('tab')).toHaveText(['Vol', 'Quai', 'Soute', 'Commerce', 'Systèmes']);
  for (const [i, name] of (['Berth', 'Hold', 'Trade', 'Systems', 'Flight'] as const).entries()) {
    await open(ship, name);
    await alone(ship, name);
    await shot('fr-' + (i + 1) + '-' + name.toLowerCase());
  }
  expect(errors).toEqual([]);
}

for (const [size, viewport] of [
  ['1440 by 900', { width: 1440, height: 900 }],
  ['1152 by 720', { width: 1152, height: 720 }],
] as const)
  test.describe(size, () => {
    test.use({ viewport });
    test('Give orders one tab at a time at ' + size, async ({ page }, info) => {
      await journey(page, info, false);
    });
  });

test.describe('phone', () => {
  test.use(phone);
  test('Give orders one tab at a time with one finger', async ({ page }, info) => {
    await journey(page, info, true);
  });
});
