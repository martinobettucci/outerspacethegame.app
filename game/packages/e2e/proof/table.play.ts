/** @verifies docs/BACKLOG.md#O6-23 | docs/OVERHAUL.md §O6.1/13/23 | docs/DAT.md §14.26 */
/** @spec docs/BACKLOG.md#O6-23 | docs/OVERHAUL.md §O6.1/13/23 | docs/DAT.md §14.26 */
import {localRun} from '../localRun';
/** @spec docs/BACKLOG.md#O1-32 | docs/GAME_BOOK.md §17 | docs/DESIGN_SYSTEM_APP.md §14.44 | docs/MANUAL_PLAN.md §10.23 | docs/OPTIONAL_SERVICES.md §7.4 | docs/ASSET_PIPELINE.md §10 */
/** @verifies docs/BACKLOG.md#O1-32 | docs/GAME_BOOK.md §17 | docs/DESIGN_SYSTEM_APP.md §14.44 | docs/MANUAL_PLAN.md §10.23 | docs/OPTIONAL_SERVICES.md §7.4 | docs/ASSET_PIPELINE.md §10 */
import { expect, test, type Locator } from '@playwright/test';

const small = process.env.ATG_SMALL_VIEW === '1';
const backup = process.env.ATG_VIEW_OFF === '1';
test.use({
  ...(backup ? { launchOptions: { executablePath:localRun('played').executablePath, args: ['--disable-webgl'] } } : {}),
  viewport: small ? { width: 1152, height: 720 } : { width: 1366, height: 840 },
  contextOptions: { reducedMotion: small ? 'reduce' : 'no-preference' },
});

test('Examine stored vehicles at Velix and return to the same selection', async ({ page }, info) => {
  test.setTimeout(210000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (
      m.type() === 'error' &&
      !m.text().includes('401 (Unauthorized)') &&
      !(
        backup &&
        /THREE.WebGLRenderer: Error creating WebGL context|THREE.WebGLRenderer: A WebGL context could not be created/i.test(
          m.text(),
        )
      )
    )
      errors.push(m.text());
  });
  const key = (value: string) => page.keyboard.press(value);
  const wait = (n: number) => page.waitForTimeout(n);
  const shot = async (name: string) => {
    await wait(340);
    await page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 94 });
  };
  const button = (name: string | RegExp, parent?: Locator) =>
    (parent ?? page).getByRole('button', { name, exact: typeof name === 'string' });
  const nav = page.getByRole('navigation', { name: 'Main' });
  const enter = async (label: string, text: string) => {
    await page.getByLabel(label, { exact: true }).click();
    await key('Control+a');
    await page.keyboard.type(text);
  };
  const login = async () => {
    await enter('E-mail', 'combat-1288@atg.local');
    await key('Tab');
    await key('Control+a');
    await page.keyboard.type('OrbitStage-47');
    await key('Enter');
    await expect(button(/Velix/, nav)).toBeVisible();
    await expect(page.locator('.galaxy-label--owned').first()).toBeVisible();
  };
  await page.goto('/');
  await login();

  const open = async () => {
    await button('Registry', nav).click();
    await button('Custody').click();
    await expect(page.locator('.ccx-case')).toBeVisible();
  };
  await open();
  const tabs = ['Ships', 'Ground units', 'Personnel'] as const;
  const title = page.locator('.ccx-name');
  const status = page.locator('.ccx-sheet .ccx-state');
  const table = page.getByRole('group', { name: 'Reserve categories' });
  const chosen = async (i: number) => {
    const tab = button(tabs[i]!, table);
    if (i === 1) {
      await tab.press('Enter');
    } else {
      await tab.click();
    }
    await expect(tab).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.ccx-row')).toHaveCount(1);
    await expect(title).toContainText(['First hauler', 'light turret', 'pilot'][i]!);
    if (i === 2) await expect(page.locator('.ppass .atg-portrait')).toBeVisible();
    else await expect(page.locator('.vr-vehicle')).toBeVisible();
    await wait(680);
  };
  const view = async (i: number, step: string) => {
    await shot(step + '-' + ['ship', 'unit', 'person'][i]);
  };

  const optical = page.getByRole('dialog', { name: 'Inspection table' });
  for (let i = 0; i < 2; i++) {
    await chosen(i);
    const prior = await title.innerText();
    const state = await status.innerText();
    const show = button(i ? /Inspect Light turret/i : /Inspect First hauler/i);
    await expect(show).toBeVisible();
    await view(i, '00');
    if (i) await show.click();
    else await show.press('Enter');
    await expect(optical).toBeVisible();
    const glass = optical.locator('.oi-optic');
    await expect(optical).toContainText(prior.split('·').at(-1)!.trim());
    if (i === 1) await expect(optical).toContainText('L1');
    if (backup) {
      await expect(optical).toContainText('Still preview');
      await expect(glass.locator('img')).toBeVisible();
      await expect(optical.getByRole('slider')).toHaveCount(0);
      await view(i, '01-backup');
    } else {
      const output = optical.locator('output');
      const screen = glass.locator('canvas');
      await expect(screen).toBeVisible();
      await expect(output).toHaveText('32° / 31° · 100%');
      await wait(1800);
      await view(i, '01-large');
      const sample = await screen.screenshot();
      await wait(610);
      expect(sample.equals(await screen.screenshot())).toBe(small);
      await key('ArrowRight');
      await key('ArrowUp');
      await key('=');
      await expect(output).toHaveText('44° / 39° · 120%');
      await key('Tab');
      await expect(glass).toBeFocused();
      const bounds = await glass.boundingBox();
      if (!bounds) throw Error('Missing projection');
      const x = bounds.x + bounds.width * 0.6,
        y = bounds.y + bounds.height * 0.55;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x - 180, y - 65, { steps: 10 });
      await page.mouse.up();
      await expect(output).toContainText(/11[01]° \/ 2[12]°/);
      await page.mouse.wheel(0, -95);
      await expect(output).toContainText('144%');
      await view(i, '02-tilt');
      await button('Zoom out', optical).click();
      await expect(output).toContainText('120%');
      const level = optical.getByRole('slider', { name: 'Magnification' });
      await level.press('End');
      await expect(output).toContainText('300%');
      await level.press('ArrowLeft');
      await expect(output).toContainText('299%');
      await view(i, '03-macro');
      await button('Reset view', optical).click();
      await expect(output).toHaveText('32° / 31° · 100%');
      await button('Turn left', optical).click();
      await key('Home');
      await expect(output).toHaveText('32° / 31° · 100%');
    }
    if (i) await button(/Close/, optical).click();
    else await key('Escape');
    await expect(optical).toHaveCount(0);
    await expect(show).toBeFocused();
    await expect(title).toHaveText(prior);
    await expect(status).toHaveText(state);
  }
  expect(errors).toEqual([]);
});
