/** @spec docs/BACKLOG.md#O1-80 | docs/DESIGN_SYSTEM_APP.md §14.137 | docs/MANUAL_PLAN.md §10.25 */
/** @verifies docs/BACKLOG.md#O1-80 | docs/DESIGN_SYSTEM_APP.md §14.137 | docs/MANUAL_PLAN.md §10.25 */
import { test, expect, type Locator } from '@playwright/test';
import { shot } from './channelSteps';
import { collectClipping } from '../tests/clipping';

const french = process.env.ATG_PROOF_LANG === 'fr';
const viewport = process.env.ATG_PHONE_VIEW === '1'
  ? { width: 390, height: 844 }
  : process.env.ATG_SMALL_VIEW === '1'
    ? { width: 1152, height: 720 }
    : { width: 1440, height: 900 };
test.use({ viewport, contextOptions: { reducedMotion: 'reduce' } });

const words = french
  ? {
      inspect: 'Inspecter le site', back: 'Retour au bâtiment', settings: 'Réglages de passerelle',
      play: 'Animer', still: 'Arrêt sur image', legend: 'Animations', reduce: 'Réduire',
      device: 'Votre appareil demande moins d’animations.',
      choice: 'Les animations sont réglées sur «\u00a0Réduire\u00a0».', close: 'Fermer',
    }
  : {
      inspect: 'Inspect site', back: 'Return to building', settings: 'Bridge settings',
      play: 'Play', still: 'Still frame', legend: 'Motion', reduce: 'Reduce',
      device: 'Your device asks for less motion.', choice: 'Motion is set to Reduce.', close: 'Close',
    };

test('A player whose device asks for less motion starts the picture, keeps it and can hold it again', async ({
  page,
}, proof) => {
  test.setTimeout(290_000);
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) errors.push(m.text());
  });
  const wait = (ms: number) => page.waitForTimeout(ms);
  const root = page.locator('html');
  const desk = page.locator('.work-monitor');
  const inspect = page.locator('.ls-building-panel');
  const picture = desk.locator('canvas');
  const plate = desk.locator('.motion-hold[data-held]');
  const button = (scope: Locator, name: string) => scope.getByRole('button', { name, exact: true });
  const click = (scope: Locator, name: string) => button(scope, name).click();
  const bridge = () => page.getByRole('button', { name: words.settings, exact: true });

  /** The world, then the spaceport on its map, then its monitor: every step is a click. */
  async function reach() {
    await page.getByRole('navigation').getByRole('button', { name: /Velix/ }).first().click();
    const map = page.getByTestId('planet-canvas');
    await expect(map).toHaveAttribute('data-surface', 'geology', { timeout: 45_000 });
    const port = page.locator('.planet-tile-keyboard-target[aria-label*="— spaceport "], .planet-tile-keyboard-target[aria-label*="— spatioport "]').first();
    await expect(port).toHaveCount(1);
    await wait(1200);
    const at = (await port.boundingBox())!;
    await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2);
    await expect(inspect).toBeVisible();
    await click(inspect, words.inspect);
    await expect(desk).toBeVisible();
    await expect(desk.locator('.work-frame')).toHaveAttribute('data-signal', 'on', { timeout: 40_000 });
    await wait(2600);
  }
  /** Two pictures of the site taken apart in time, with the pointer out of the way. */
  async function pictures(name: string) {
    await page.mouse.move(2, 2);
    await wait(900);
    const first = await picture.screenshot({ path: proof.outputPath(name + '-a.png') });
    await wait(1900);
    const second = await picture.screenshot({ path: proof.outputPath(name + '-b.png') });
    return first.equals(second);
  }

  await page.goto('/');
  await expect(root).toHaveAttribute('data-motion', 'reduce');
  await page.getByLabel('E-mail', { exact: true }).click();
  await page.keyboard.type('combat-1288@atg.local');
  await page.locator('input[type=password]').click();
  await page.keyboard.type('OrbitStage-47');
  await page.locator('form button[type=submit]').click();
  await expect(page.getByRole('navigation').first()).toBeVisible({ timeout: 25_000 });
  if (french) {
    await page.getByRole('button', { name: 'Bridge settings', exact: true }).click();
    const frenchKey = page.getByRole('radio', { name: 'Français', exact: true });
    await frenchKey.click();
    await expect(frenchKey).toBeChecked();
    await page.getByRole('dialog').getByRole('button', { name: 'Fermer' }).click();
  }

  // Held by the device, which the player did not choose here: the screen says so and offers its key.
  await reach();
  await expect(desk).toHaveAttribute('data-motion', 'hold');
  await expect(plate).toContainText(words.device);
  await expect(button(plate, words.play)).toBeEnabled();
  expect(await pictures('held')).toBe(true);
  await shot(page, proof, '01-held');
  expect(await desk.evaluate(collectClipping)).toEqual([]);

  await click(plate, words.play);
  await expect(root).toHaveAttribute('data-motion', 'full');
  await expect(desk).toHaveAttribute('data-motion', 'live');
  await expect(plate).toHaveCount(0);
  await expect(button(desk, words.still)).toBeFocused();
  expect(await pictures('playing')).toBe(false);
  await shot(page, proof, '02-playing');

  // The choice is the player's, for the whole game: a reload keeps it, over the device.
  await page.reload();
  await expect(root).toHaveAttribute('data-motion', 'full');
  await reach();
  await expect(desk).toHaveAttribute('data-motion', 'live');
  await expect(plate).toHaveCount(0);
  expect(await pictures('reloaded')).toBe(false);

  // Reduce in the settings holds it again, and the screen names that reason.
  await click(desk, words.back);
  await bridge().click();
  const choices = page.getByRole('dialog').getByRole('group', { name: words.legend, exact: true });
  await expect(choices.getByRole('radio')).toHaveCount(3);
  const reduceKey = choices.getByRole('radio', { name: words.reduce, exact: true });
  await reduceKey.click();
  await expect(reduceKey).toBeChecked();
  await expect(root).toHaveAttribute('data-motion', 'reduce');
  await wait(400);
  await shot(page, proof, '03-settings');
  await page.getByRole('dialog').getByRole('button', { name: words.close }).click();
  await click(inspect, words.inspect);
  await expect(desk.locator('.work-frame')).toHaveAttribute('data-signal', 'on', { timeout: 40_000 });
  await wait(2600);
  await expect(desk).toHaveAttribute('data-motion', 'hold');
  await expect(plate).toContainText(words.choice);
  expect(await pictures('chosen')).toBe(true);
  await shot(page, proof, '04-reduced-by-choice');
  expect(await desk.evaluate(collectClipping)).toEqual([]);
  expect(errors).toEqual([]);
});
