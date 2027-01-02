/** @verifies docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/DESIGN_SYSTEM_APP.md §14.28 | docs/ANIMATION.md §2/§3 | docs/MANUAL_PLAN.md §10.6 | docs/OVERHAUL.md §O6.15 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/DESIGN_SYSTEM_APP.md §14.28 | docs/ANIMATION.md §2/§3 | docs/MANUAL_PLAN.md §10.6 | docs/OVERHAUL.md §O6.15 */
import { expect, test } from '@playwright/test';
import { openTab } from './shipTabs';

const compact = process.env.ATG_SMALL_VIEW === '1';
test.use({
  viewport: compact ? { width: 1152, height: 720 } : { width: 1440, height: 900 },
  contextOptions: { reducedMotion: compact ? 'reduce' : 'no-preference' },
});

test('Separate nearby worlds, rotate the chart and cancel an approach at the moved berth', async ({
  page,
}, info) => {
  test.setTimeout(100_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) errors.push(m.text());
  });
  const key = (value: string) => page.keyboard.press(value);
  const button = (name: string | RegExp) =>
    page.getByRole('button', { name, exact: typeof name === 'string' });
  async function shot(name: string) {
    await page.waitForTimeout(540);
    await page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 94 });
    expect(errors).toEqual([]);
  }
  const box = (label: string) => button('Inspect ' + label);
  const close = button('Close contact');
  const names = ['Kepler Reach', 'Rysh'];
  const rings = page.locator('.chart-reticle');
  async function clear() {
    const a = await box(names[0]!).boundingBox();
    const b = await box(names[1]!).boundingBox();
    expect(a).toBeTruthy();
    expect(b).toBeTruthy();
    expect(
      a!.x + a!.width <= b!.x ||
        b!.x + b!.width <= a!.x ||
        a!.y + a!.height <= b!.y ||
        b!.y + b!.height <= a!.y,
    ).toBeTruthy();
    // Every world of the player on the glass has a ring, the home world included.
    await expect.poll(() => rings.count()).toBeGreaterThanOrEqual(2);
    const count = await rings.count();
    const centres = [];
    for (let i = 0; i < count; i++) {
      const p = await rings.nth(i).boundingBox();
      if (!p) throw Error('Missing world reticle');
      centres.push({ x: p.x + p.width / 2, y: p.y + p.height / 2, r: (p.width - 18) / 2 });
    }
    for (const [i, u] of centres.entries())
      for (const v of centres.slice(i + 1))
        expect(Math.hypot(u.x - v.x, u.y - v.y) - u.r - v.r).toBeGreaterThan(7.5);
    return centres;
  }
  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).click();
  await page.keyboard.type('atlas-30476766@atg.local');
  await key('Tab');
  await page.keyboard.type('OrbitStage-47');
  await key('Enter');
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
  await key('g');
  await expect(box('Kepler Reach')).toBeVisible();
  await page.waitForTimeout(1740);
  await shot('01-pair');
  await clear();
  for (const name of names) {
    const index = page.getByLabel('Galaxy contact index');
    await index.click();
    await page.keyboard.type(name);
    await key('Enter');
    const panel = page.getByRole('complementary', { name, exact: true });
    await expect(panel).toBeVisible();
    await clear();
    await shot(name === 'Rysh' ? '03-parent' : '02-kepler');
    await close.click();
  }
  await button('Reset view').click();
  const inspected = new Set<string>();
  const worlds = (await clear()).length;
  for (let i = 0; i < worlds; i++) {
    await page.waitForTimeout(330);
    const p = (await clear())[i]!;
    await page.mouse.click(p.x, p.y);
    await expect(close).toBeVisible();
    const active = page.locator('.galaxy-label[aria-pressed=true]');
    await expect(active).toHaveCount(1);
    inspected.add((await active.getAttribute('aria-label'))!);
    await close.click();
  }
  expect(inspected.size).toBe(worlds);
  expect([...inspected]).toEqual(expect.arrayContaining(names.map((name) => 'Inspect ' + name)));
  const bounds = await page.getByTestId('galaxy-canvas').boundingBox();
  if (!bounds) throw Error('Chart not visible');
  let x = bounds.x + bounds.width * 0.44,
    y = bounds.y + bounds.height * 0.21;
  await page.mouse.move(x, y);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(x + 92, y - 33, { steps: 10 });
  await page.mouse.up({ button: 'right' });
  await key('q');
  await key('PageDown');
  await key('=');
  await shot('04-orbit');
  await clear();
  await button('Reset view').click();
  await clear();
  await key('f');
  await page
    .getByRole('complementary', { name: 'Fleet roster' })
    .getByRole('button', { name: /Sovereign/ })
    .click();
  await button('Command ship').click();
  await openTab(page, 'Berth');
  await expect(page.getByRole('region', { name: 'Available gates' })).toContainText(
    'Owner passage · no toll',
  );
  await clear();
  await shot('05-berthed');
  await button('Send ship').click();
  await button('Target Rysh').click();
  const review = page.getByRole('dialog', { name: 'Review course' });
  await expect(review).toContainText('Rysh');
  await expect(review).toContainText('10.25 pc');
  await shot('06-review');
  await key('Escape');
  await expect(review).toHaveCount(0);
  await expect(page.getByRole('combobox', { name: 'Choose destination' })).toBeVisible();
  await expect(button(/Cancel course/)).toBeVisible();
  await key('Escape');
  await expect(page.getByRole('combobox', { name: 'Choose destination' })).toHaveCount(0);
  await expect(button('Send ship')).toBeVisible();
  await shot('07-cancel');
});
