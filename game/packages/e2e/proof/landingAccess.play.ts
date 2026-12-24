/** @spec docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
/** @verifies docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
import { test, expect } from '@playwright/test';
import { button, key, shot } from './channelSteps';
const small = process.env.ATG_SMALL_VIEW === '1';
test.use({ viewport: small ? { width: 1152, height: 720 } : { width: 1440, height: 900 } });
test('Follow both bridge languages into a local landing exercise and return to the same career', async ({
  page,
}, proof) => {
  test.setTimeout(155000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await button(page, 'No account? Awaken a new Sovereign').click();
  await page.getByLabel('E-mail', { exact: true }).click();
  await page.keyboard.type('mira-watch@atg.local');
  await key(page, 'Tab');
  await page.keyboard.type('Watch-bridge-47');
  await page.getByLabel('Sovereign name', { exact: true }).click();
  await page.keyboard.type('Alcor');
  await page.getByRole('radio', { name: 'Civic', exact: true }).click();
  await button(page, 'Awaken').click();
  const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
  await expect(nav).toBeVisible({ timeout: 26000 });
  const reader = page.getByRole('dialog', { name: 'Codex', exact: true });
  for (const fr of [false, true]) {
    if (fr) {
      await button(page, 'Bridge settings').click();
      await page.getByRole('radio', { name: 'Français', exact: true }).click();
      await key(page, 'Escape');
    }
    await button(nav, 'Codex').click();
    await button(reader, fr ? 'Poste de défense' : 'Defense & conquest').click();
    const title = fr ? 'Exercice de débarquement' : 'Landing exercise';
    await reader.getByText(title, { exact: true }).click();
    const link = reader.getByRole('link', {
      name: fr ? 'Ouvrir l’exercice de débarquement' : 'Open the landing exercise',
    });
    await expect(link).toBeVisible();
    await link.hover();
    await page.waitForTimeout(380);
    await shot(page, proof, fr ? 'fr-book' : 'en-book');
    const next = page.waitForEvent('popup');
    if (fr) {
      await key(page, 'Tab');
      await expect(link).toBeFocused();
      await key(page, 'Enter');
    } else await link.click();
    const study = await next;
    study.on('pageerror', (e) => errors.push(e.message));
    await expect(study.getByRole('heading', { name: title })).toBeVisible();
    await expect(study).toHaveURL(new RegExp('/studies/descent/\\?lang=' + (fr ? 'fr' : 'en') + '$'));
    await button(study, fr ? 'Variante' : 'Variant').click();
    const priority = study.getByRole('switch', { name: fr ? 'Canon en priorité' : 'Cannon first' });
    await priority.click();
    const lever = study.getByRole('slider', {
      name: fr ? 'Vue de la démonstration' : 'Demonstration view',
    });
    const rail = await lever.boundingBox();
    if (!rail) throw Error('Missing approach lever');
    const at = rail.x + rail.width * 0.125,
      y = rail.y + rail.height * 0.5;
    await study.mouse.move(at, y);
    await study.mouse.down();
    await study.mouse.move(rail.x + rail.width * 0.88, y, { steps: 10 });
    await study.mouse.up();
    await expect(lever).toHaveValue('3');
    await expect(study.getByRole('status')).toContainText(fr ? 'Rampe ouverte' : 'Ramp open');
    await key(study, 'Home');
    await expect(lever).toHaveValue('0');
    await study.waitForTimeout(650);
    await shot(study, proof, fr ? 'fr-exercise' : 'en-exercise');
    // Keep both tabs alive. The bridge remains the same authenticated session.
    await page.bringToFront();
    await expect(reader).toBeVisible();
    await key(page, 'Escape');
    await expect(button(nav, 'Codex')).toBeFocused();
    await expect(page.getByText('Alcor', { exact: true }).first()).toBeVisible();
  }
  expect(errors).toEqual([]);
});
