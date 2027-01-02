/** @verifies docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.241 */
/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @verifies docs/BACKLOG.md §P2 “Fret de véhicules” | docs/VEHICLE_FREIGHT.md | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6–7 | docs/SCHEMA.md §060/103 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md §P2 “Fret de véhicules” | docs/VEHICLE_FREIGHT.md | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6–7 | docs/SCHEMA.md §060/103 | docs/DESIGN_SYSTEM_APP.md §5.1/14.43 | docs/MANUAL_PLAN.md §5 */
import { expect, test } from '@playwright/test';
import { localRun } from '../localRun';
import { bridgeOrders } from './bridgeOrders';
import { gatePlayer, LOCAL_CAREER_PASSWORD } from '../../server/src/db/proofIndustry';
import { openTab } from './shipTabs';
import { openBlock } from '../tests/panelBlocks';

// Use a fresh gate freight demonstration, with test endpoints off.
// Only the local demonstration identity is shared with preparation.
const radar = process.env.ATG_VIEW_OFF === '1';
const compact = process.env.ATG_SMALL_VIEW === '1';
test.use({
  ...(radar ? { launchOptions: { executablePath: localRun('played').executablePath, args: ['--disable-webgl'] } } : {}),
  actionTimeout: 90_000,
  viewport: compact ? { width: 1152, height: 720 } : { width: 1440, height: 900 },
  contextOptions: { reducedMotion: compact ? 'reduce' : 'no-preference' },
});

test('carry Kestrel from the home warehouse to the colony in First hauler', async ({ page }, info) => {
  const { login, button, key, pick, select, wait } = bridgeOrders(page, info);
  test.setTimeout(480_000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    if (m.type() !== 'error' || m.text().includes('401 (Unauthorized)')) return;
    if (radar && /THREE.WebGLRenderer: Error creating WebGL context|THREE.WebGLRenderer: A WebGL context could not be created/i.test(m.text())) return;
    errors.push(m.text());
  });
  const shot = async (label: string) => {
    await wait(500);
    await page.screenshot({ path: info.outputPath(label + '.jpeg'), type: 'jpeg', quality: 94 });
    expect(errors).toEqual([]);
  };
  await login(gatePlayer.email, LOCAL_CAREER_PASSWORD);
  const nav = page.getByRole('navigation', { name: 'Main' });
  await expect(button(/Draliv/, nav)).toBeVisible();
  await button(/Ormir/, nav).click();
  const tiles = radar ? page.getByRole('region', { name: 'Surface radar' })
    : page.getByRole('group', { name: 'Planet surface tiles' });
  const tile = button(/Tile .*warehouse/i, tiles);
  await expect(tile).toBeAttached({ timeout: 60_000 });
  if (radar) await tile.click();
  else {
    await wait(1200);
    const rect = (await tile.boundingBox())!;
    await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
  }
  await openBlock(page, 'store');
  await button('Open warehouse').click();
  const depot = page.getByRole('dialog', { name: 'Warehouse command deck' });
  const reserve = button(/Stored · Kestrel/, depot);
  await reserve.click();
  const serial = (await depot.locator('.vf-dossier h3').innerText()).split('#')[1]!;
  expect(serial).toMatch(/^[a-f0-9]{6}$/);
  await expect(depot.locator('.vf-dossier')).toContainText('Hold · 0 → 1 / 3');
  await shot('01-home');
  await key('Escape');
  await expect(reserve).toBeFocused();
  await key('Enter');
  await button('Load vehicle', depot).click();
  await expect(button(/Aboard · Kestrel/, depot)).toHaveAccessibleName(new RegExp(serial));
  await button(/Aboard · Kestrel/, depot).click();
  await expect(depot.locator('.vf-dossier')).toContainText('Hold · 1 → 0 / 3');
  await shot('02-aboard');
  await key('Escape');
  await key('Escape');
  await expect(depot).toHaveCount(0);

  await select(/First hauler/);
  const helm = page.getByRole('complementary', { name: /First hauler/i });
  const hold = page.getByRole('dialog', { name: /Open hull/ });
  await button(/Open hull/, helm).click();
  await expect(hold.getByRole('region', { name: 'Cargo containers' })).toContainText('1/3 containers');
  await button(/Aboard · Kestrel/, hold).click();
  await expect(hold.locator('.vf-dossier h3')).toContainText(serial);
  await shot('03-cargo');
  await button('Close hull').click();
  await button('Send ship', helm).click();
  const target = page.getByRole('combobox', { name: 'Choose destination' });
  await expect(target.getByRole('option', { name: 'Draliv', exact: true })).toHaveCount(1, { timeout: 15_000 });
  await pick(target, 'Draliv');
  const course = page.getByRole('dialog', { name: 'Review course' });
  await expect(course).toContainText('Draliv');
  await expect(course).toContainText(/Speed\s*·\s*hold.*33%/s);
  await expect(button('Launch', course)).toBeEnabled();
  await shot('04-review');
  await button('Launch', course).click();
  await expect(helm.locator('.helm-signal')).toContainText('in flight');
  await button(/Open hull/, helm).click();
  await button(/Aboard · Kestrel/, hold).click();
  await expect(button('Unload vehicle', hold)).toBeDisabled();
  await expect(hold.locator('.vf-dossier')).toContainText('Dock at a planet');
  await shot('05-in-flight');
  await button('Close hull').click();
  await openTab(helm, 'Berth', { timeout: 180_000 });
  await expect(button('Land', helm)).toBeEnabled({ timeout: 180_000 });
  await button('Land', helm).click();
  await expect(helm.locator('.helm-signal')).toContainText(/at the dock|on the ground/);
  await openTab(helm, 'Flight');
  await button(/Open hull/, helm).click();
  await button(/Aboard · Kestrel/, hold).click();
  await expect(hold.locator('.vf-dossier')).toContainText('Draliv');
  await expect(hold.locator('.vf-dossier h3')).toContainText(serial);
  await shot('06-delivery');
  await button('Unload vehicle', hold).click();
  await expect(button(/Stored · Kestrel/, hold)).toHaveAccessibleName(new RegExp(serial));
  await expect(hold.getByRole('region', { name: 'Cargo containers' })).toContainText('0/3 containers');
  await button(/Stored · Kestrel/, hold).click();
  await expect(hold.locator('.vf-dossier')).toContainText('Draliv');
  await expect(hold.locator('.vf-dossier h3')).toContainText(serial);
  await shot('07-ashore');
  await button('Close hull').click();
  await key('f');
  const fleet = page.getByRole('complementary', { name: 'Fleet roster' });
  const delivered = button(/Kestrel/i, fleet);
  await delivered.click();
  await expect(delivered).toContainText(new RegExp(serial, 'i'));
  await expect(delivered).toContainText('Draliv');
  await expect(delivered).toContainText(/in the warehouse/i);
  await shot('08-fleet');
});
