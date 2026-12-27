/** @spec docs/BACKLOG.md#O1-34 | docs/ANIMATION.md §1–3/5.3 | docs/DESIGN_SYSTEM_APP.md §14.48 | docs/MANUAL_PLAN.md §10.26 */
/** @verifies docs/BACKLOG.md#O1-34 | docs/ANIMATION.md §1–3/5.3 | docs/DESIGN_SYSTEM_APP.md §14.48 | docs/MANUAL_PLAN.md §10.26 */
import { test, expect } from '@playwright/test';

const small = process.env.ATG_SMALL_VIEW === '1';
test.use({
  viewport: small ? { width: 1152, height: 720 } : { width: 1366, height: 840 },
  contextOptions: { reducedMotion: small ? 'reduce' : 'no-preference' },
});
test('Visit a staffed harbour by mouse and keyboard and inspect its express deck', async ({
  page,
}, info) => {
  test.setTimeout(210000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) errors.push(m.text());
  });
  const key = (v: string) => page.keyboard.press(v);
  const wait = (n: number) => page.waitForTimeout(n);
  const shot = async (v: string) => {
    await wait(460);
    await page.screenshot({ path: info.outputPath(v + '.jpeg'), quality: 96, type: 'jpeg' });
  };
  const nav = page.getByRole('navigation', { name: 'Main' });
  const world = nav.getByRole('button', { name: /Velix/ });
  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).click();
  await key('Control+a');
  await page.keyboard.type('combat-1288@atg.local');
  await key('Tab');
  await key('Control+a');
  await page.keyboard.type('OrbitStage-47');
  await key('Enter');
  await world.click();
  const field = page.getByTestId('planet-canvas');
  await expect(field).toHaveAttribute('data-surface', 'geology', { timeout: 28000 });
  const canvas = field.locator('canvas');
  const port = page.getByRole('button', { name: /^Tile [0-9]+ .*spaceport L/i }).first();
  await expect(port).toHaveCount(1);
  await page.mouse.move(8, 8);
  await wait(3400);
  await shot('01-basin');
  const a = await canvas.screenshot({ path: info.outputPath('basin-a.png') });
  await wait(1800);
  const b = await canvas.screenshot({ path: info.outputPath('basin-b.png') });
  expect(a.equals(b)).toBe(small);
  const box = (await canvas.boundingBox())!;
  const x = box.x + box.width * 0.5,
    y = box.y + box.height * 0.52;
  await page.mouse.move(x, y);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(x + 72, y + 55, { steps: 10 });
  await page.mouse.up({ button: 'right' });
  await page.mouse.move(8, 8);
  await expect(canvas).toBeFocused();
  await shot('02-quay');
  await key('Shift+ArrowLeft');
  await key('PageDown');
  await key('Home');
  for (let n = 0; n < 65 && !(await port.and(page.locator(':focus')).count()); n++) await key('Tab');
  await expect(port).toBeFocused();
  await key('Enter');
  const panel = page.locator('.ls-building-panel');
  await expect(panel.getByRole('heading', { name: /spaceport/i })).toBeVisible();
  await shot('03-port');
  const point = await port.boundingBox();
  if (!point) throw Error('Missing port location');
  const area = (await canvas.boundingBox())!;
  const u = point.x + point.width * 0.5;
  const v = point.y + point.height * 0.5;
  // Bring the apron just below the optical axis. Keep the instrument tray in view.
  // Start on open ground: a building marker would take the pointer.
  await page.mouse.move(area.x + area.width * 0.3, area.y + area.height * 0.68);
  await page.mouse.down();
  await page.mouse.move(
    area.x + area.width * 0.3 + (area.x + area.width * 0.5 - u),
    area.y + area.height * 0.68 + (area.y + area.height * 0.62 - v),
    { steps: 12 },
  );
  await page.mouse.up();
  await page.mouse.move(8, 8);
  await expect(canvas).toBeFocused();
  for (let i = 0; i < 5; i++) await key('=');
  await shot('04-terminal');
  if (!small) {
    await wait(4100);
    await shot('05-lift');
    await wait(5800);
    await shot('06-sky');
    if (process.env.ATG_FULL_SHIFT === '1') {
      // Include a complete schedule even with only one sortie in eight.
      for (let i = 0; i < 32; i++) {
        await wait(2150);
        await shot('traffic-' + String(i).padStart(2, '0'));
      }
    }
  }
  await key('Home');
  await key('g');
  await expect(page.locator('.galaxy-label--owned').first()).toBeVisible();
  await world.click();
  await expect(field).toHaveAttribute('data-surface', 'geology', { timeout: 28000 });
  await shot('07-return');
  expect(errors).toEqual([]);
});
