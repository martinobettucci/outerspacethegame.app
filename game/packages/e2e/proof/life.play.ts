/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @verifies docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @verifies docs/BACKLOG.md#O6-20 | docs/OVERHAUL.md §O6.20 | docs/GAME_BOOK.md §9/14/19 | docs/FLIGHT.md §1–12 | docs/DAT.md §14 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
/** @spec docs/BACKLOG.md#O6-20 | docs/OVERHAUL.md §O6.20 | docs/GAME_BOOK.md §9/14/19 | docs/FLIGHT.md §1–12 | docs/DAT.md §14 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–O6.3 | docs/DAT.md §14 */
/** @verifies docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.4 | docs/DESIGN_SYSTEM_APP.md §14.16 | docs/MANUAL_PLAN.md §4 */
/** @verifies docs/BACKLOG.md#O1 | docs/OVERHAUL.md §O1.1–O1.2/§O6.9 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/GAME_BOOK.md §17/26 | docs/MANUAL_PLAN.md §10 */
/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O4 | docs/ANIMATION.md §1–§4 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/OVERHAUL.md §O6.9 | docs/MANUAL_PLAN.md §10 */
import { test, expect, type Page, type Locator } from '@playwright/test';
test('Observe traffic and the living coast on a developed world', async ({ page }, info) => {
  const failures: string[] = [];
  page.on('pageerror', (e) => failures.push(e.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().includes('401 (Unauthorized)'))
      failures.push(message.text());
  });
  const button = (name: string | RegExp, root: Page | Locator = page) =>
    root.getByRole('button', { name, exact: typeof name === 'string' });
  const key = (value: string) => page.keyboard.press(value);
  const wait = (ms: number) => page.waitForTimeout(ms);
  const shot = (name: string) =>
    page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92 });
  const enter = async (label: string, value: string) => {
    await page.getByLabel(label, { exact: true }).click();
    await key('Control+a');
    await page.keyboard.type(value);
  };

  await page.goto('/');
  test.setTimeout(110_000);
  const working = process.env.DATABASE_URL?.includes('proof_carrier_');
  await enter('E-mail', working ? 'jump-17936@atg.local' : 'flight-2628@atg.local');
  await key('Tab');
  await page.keyboard.type('OrbitStage-47');
  await key('Enter');
  const nav = page.getByRole('navigation', { name: 'Main' });

  await expect(nav).toBeVisible();

  await nav.getByRole('group',{name:'Planets'}).getByRole('button').first().click();
  const surface = page.getByTestId('planet-canvas').locator('canvas');
  await expect(surface).toBeVisible();
  const zoom = page.getByRole('group', { name: 'Surface magnification' });
  await wait(4500);
  if (!working) await expect(page.getByTestId('first-steps-hint')).toHaveCount(0);
  const overview = page.getByRole('img', { name: /Assigned including reservations/ });
  await expect(overview).toBeVisible();
  console.log('Initial staff', await overview.getAttribute('aria-label'));
  await shot('01-shore');
  console.log('Wide view', Date.now());
  await page.mouse.move(2, 2);
  await wait(3950);
  await shot('02-traffic');
  if (working) {
    const plants = button(
      /^Tile \d+ — (mine|crystal extractor|smelter|refinery|fuel cell plant|waterworks|farm) L/i,
    );
    const count = await plants.count();
    expect(count).toBeGreaterThan(2);
    console.log('Industrial sites', count);
    for (let i = 0; i < count; i++) {
      const plant = plants.nth(i);
      for (let j = 0; j < 100 && !(await plant.and(page.locator(':focus')).count()); j++) await key('Tab');
      await expect(plant).toBeFocused();
      await key('Enter');
      const workers = page.getByRole('spinbutton', { name: /Workforce/i });
      const run = page.getByRole('slider', { name: 'Run at' });
      await expect(workers).toBeVisible();
      const seats = Math.min(42, Number(await workers.getAttribute('max')));
      if (seats > 0) {
        await workers.click();
        await key('Control+a');
        await page.keyboard.type(String(seats));
        await run.click();
        await key('End');
        await button('Apply').click();
        await expect(page.getByText('Settings applied.', { exact: true })).toBeVisible();
        if (i === 1) await shot('02a-shift');
        await wait(450);
      }
      await key('Escape');
      await expect(workers).toHaveCount(0);
    }
    await page.mouse.move(2, 2);
    await wait(4800);
    const shiftReading = await overview.getAttribute('aria-label');
    console.log('Staffed', shiftReading);
    expect(shiftReading).toMatch(/mine .*? staffing/);
    await shot('02b-duty');
  }
  const box = await surface.boundingBox();
  if (!box) throw Error('Missing ground');
  const x = box.x + box.width * 0.5,
    y = box.y + box.height * 0.48;
  for (let n = 0; n < 3; n++) await button('Zoom in', zoom).click();
  await page.mouse.move(4, 4);
  console.log('Road level', Date.now());
  await wait(1500);
  await shot('03-near');
  await wait(4650);
  await shot('04-later');
  await page.mouse.move(x, y);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(x + 135, y + 63, { steps: 10 });
  await page.mouse.up({ button: 'right' });
  await page.mouse.move(4, 4);
  await wait(1950);
  await shot('05-rotation');
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 285, y + 156, { steps: 12 });
  await page.mouse.up();
  for (let n = 0; n < 2; n++) await button('Zoom in', zoom).click();
  await page.mouse.move(4, 4);
  await wait(1800);
  await shot('06-coast');
  await wait(4000);
  await shot('07-wind');
  await expect(surface).toBeVisible();
  expect(failures).toEqual([]);
});
