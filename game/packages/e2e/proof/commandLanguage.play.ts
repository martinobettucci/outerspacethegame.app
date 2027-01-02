/** @spec docs/BACKLOG.md#O1-48 | docs/DAT.md §14.64 | docs/DESIGN_SYSTEM_APP.md §14.83 | docs/SCHEMA.md §097 | docs/MANUAL_PLAN.md §10.64 */
/** @verifies docs/BACKLOG.md#O1-48 | docs/DAT.md §14.64 | docs/DESIGN_SYSTEM_APP.md §14.83 | docs/SCHEMA.md §097 | docs/MANUAL_PLAN.md §10.64 */
/** @spec docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @verifies docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @verifies docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
import { assertPublicTime } from '../../client/src/i18n/timeDisplayAudit';
import { test, expect } from '@playwright/test';
import { button, key, shot } from './channelSteps';
import { collectClipping } from '../tests/clipping';
test.use({
  viewport:
    process.env.ATG_SMALL_VIEW === '1'
      ? { width: 1152, height: 720 }
      : process.env.ATG_FLOOR_VIEW === '1'
        ? { width: 1280, height: 800 }
        : { width: 1440, height: 900 },
});
test('The same protected ship returns the actionable boarding reason across language changes', async ({
  page,
}, proof) => {
  test.setTimeout(150000);
  const errors: string[] = [];
  let rejected = 0;
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    if (msg.text().includes('409 (Conflict)')) {
      rejected++;
      return;
    }
    if (!msg.text().includes('401 (Unauthorized)')) errors.push(msg.text());
  });
  const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).click();
  await page.keyboard.type('combat-1288@atg.local');
  await key(page, 'Tab');
  await page.keyboard.type('OrbitStage-47');
  await key(page, 'Enter');
  await expect(nav).toBeVisible({ timeout: 26000 });
  for (const [index, lang] of (['en', 'fr', 'en'] as const).entries()) {
    const fr = lang === 'fr';
    if (index) {
      await button(page, fr ? 'Bridge settings' : 'Réglages de passerelle').click();
      await page.getByRole('radio', { name: fr ? 'Français' : 'English', exact: true }).click();
      await expect(nav).toHaveAccessibleName(fr ? 'Navigation principale' : 'Main');
      await key(page, 'Escape');
    }
    const label = fr ? 'Défense' : 'Defense';
    await button(nav, label).click();
    const defense = page.getByRole('region', { name: label, exact: true });
    await expect(defense).toBeVisible();
    await button(defense, /Watchkeeper of the Eastern Approach/).click();
    // The heading is Vanguard's contact. Only the private roster has an issued label.
    await expect(button(defense,fr ? /^Premier cargo cargo · S/i : /^First hauler cargo · S/i)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'First hauler', exact:true })).toBeVisible();
    const scope = button(defense, fr ? 'Radar' : 'Scope');
    if (await scope.isVisible()) await scope.click();
    // The same 357-day industrial career is older than account grace at ×1.
    const expiry = Number(process.env.TIME_SCALE ?? 1) === 1;
    const shield = fr
      ? expiry
        ? 'Bouclier expiré'
        : 'Bouclier fondateur'
      : expiry
        ? 'Shield expired'
        : 'Founder shield';
    await expect(page.getByLabel(shield, { exact: true })).toBeVisible();
    const victim = fr ? 'Aborder' : 'Board';
    await button(page, victim).click();
    const dialog = page.getByRole('dialog', { name: victim, exact: true });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(fr ? '0,5 pc' : '0.5 pc');
    const basis = Number(process.env.TIME_SCALE ?? 1);
    await assertPublicTime(page.locator('body'), { lang, forbiddenRate: basis });
    await expect(dialog).toContainText(fr ? '2 heures de jeu' : '2 game hours');
    if (basis === 1 || basis === 3600) {
      const wait = basis === 1 ? '2 h' : '2 s';
      await expect(dialog).toContainText((fr ? 'Durée réelle de ' : 'Real time is ') + wait + '.');
    }
    await expect(defense).toContainText(
      fr ? /\d+,\d\s*\/\s*\d+,\d\s*pc/i : /\d+\.\d\s*\/\s*\d+\.\d\s*pc/i,
    );
    await shot(page, proof, lang + '-' + index + '-warning');
    await button(dialog, fr ? 'Confirmer l’ordre' : 'Confirm order').click();
    const alert = defense.getByRole('alert');
    await expect(alert).toContainText(
      fr
        ? 'Impossible de capturer un vaisseau avec équipage et carburant.'
        : 'A crewed and fueled ship cannot be seized.',
    );
    await expect(alert).toContainText(
      fr
        ? 'Les sondes et les vaisseaux personnels sont protégés.'
        : 'Probes and personal ships are immune.',
    );
    await expect(alert).not.toContainText(fr ? 'crewed and fueled' : 'équipage et carburant');
    await expect(page.getByLabel(shield, { exact: true })).toBeVisible();
    await expect.poll(() => rejected).toBe(index + 1);
    await page.waitForTimeout(330);
    await shot(page, proof, lang + '-' + index + '-refused');
    const clipped = await page.locator('body').evaluate(collectClipping);
    expect.soft(clipped, lang + ' control bounds').toEqual([]);
    console.log('SCREEN', lang + '-defense', JSON.stringify((await defense.innerText()).slice(0, 4200)));
    await button(defense, fr ? 'Fermer' : 'Dismiss').click();
    await button(nav, fr ? 'Galaxie' : 'Galaxy').click();
  }
  expect(errors).toEqual([]);
  expect(rejected).toBe(3);
});
