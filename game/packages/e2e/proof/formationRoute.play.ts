/** @spec docs/BACKLOG.md#O2-35 | docs/FLIGHT.md §27 | docs/FLEET_INSTRUCTIONS.md §11 | docs/DAT.md §14.49 | docs/DESIGN_SYSTEM_APP.md §14.70 | docs/MANUAL_PLAN.md §10.49 */
/** @verifies docs/BACKLOG.md#O2-35 | docs/FLIGHT.md §27 | docs/FLEET_INSTRUCTIONS.md §11 | docs/DAT.md §14.49 | docs/DESIGN_SYSTEM_APP.md §14.70 | docs/MANUAL_PLAN.md §10.49 */
import { test, expect } from '@playwright/test';
import { aboard, key, button, shot } from './channelSteps';
import { collectClipping } from '../tests/clipping';
const fr = process.env.ATG_SMALL_VIEW === '1';
test.use({ viewport: fr ? { width: 1152, height: 720 } : { width: 1440, height: 900 } });
test('Open the command of an assigned wing and release a vessel before plotting a solo flight', async ({
  page,
}, proof) => {
  test.setTimeout(155000);
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) errors.push(m.text());
  });
  const b = (name: string | RegExp) => button(page, name),
    t = (en: string, f: string) => (fr ? f : en);
  await aboard(page, 'flight-2628');
  if (fr) {
    await b('Bridge settings').click();
    await page.getByRole('radio', { name: 'Français', exact: true }).click();
    await key(page, 'Escape');
    await expect(page.locator('.cab-opt')).toHaveCount(0);
  }
  await key(page, 'f');
  await b(t('Fleets and expeditions', 'Flottes et expéditions')).click();
  const desk = page.locator('.wing-desk');
  const edit = desk.locator('.wing-edit');
  const save = async () => {
    await b(t('Save fleet', 'Enregistrer la flotte')).click();
    await expect(desk.getByText(t('Fleet saved.', 'Flotte enregistrée.'))).toBeVisible();
    await expect(desk.getByRole('heading', { name: 'Carina' })).toBeVisible();
  };
  await expect(desk.locator('.wing-pick button')).not.toHaveCount(0);
  await expect(desk.locator('.wing-pick')).toHaveAttribute('aria-busy', 'false');
  await shot(page, proof, 'loaded');
  const other = button(desk.locator('.wing-pick'), /Carina.*Saffron Wing/);
  if ((await other.count()) && (await button(desk.locator('.wing-pick'), /Carina.*Polar Guard/).count())) {
    await other.click();
    await b(t('Edit fleet', 'Modifier la flotte')).click();
    await b(t('Dissolve fleet', 'Dissoudre la flotte')).click();
    await b(t('Confirm release', 'Confirmer la dissolution')).click();
    await expect(other).toHaveCount(0);
  }
  await expect(button(desk.locator('.wing-pick'), /Carina/)).not.toHaveCount(2);
  if (!(await button(desk.locator('.wing-pick'), /Carina/).count())) {
    await button(desk.locator('.wing-pick'), /Polar Guard/).click();
    await b(t('New fleet', 'Nouvelle flotte')).click();
    await expect(page.getByLabel(t('Fleet name', 'Nom de la flotte'))).toBeFocused();
    await page.keyboard.type('Carina');
    await button(edit, /Saffron Wing/).click();
    await save();
  } else {
    await button(desk.locator('.wing-pick'), /Carina/).click();
    await b(t('Edit fleet', 'Modifier la flotte')).click();
    const member = button(edit, /Saffron Wing/);
    if ((await member.getAttribute('aria-pressed')) === 'false') await member.click();
    await save();
  }
  const helm = page.locator('.galaxy-panel--ship');
  const show = async (name: RegExp) => {
    await key(page, 'Escape');
    await button(
      page.getByRole('complementary', { name: t('Fleet roster', 'Liste des vaisseaux') }),
      name,
    ).click();
    await b(t('Command ship', 'Commander le vaisseau')).click();
    await expect(helm).toContainText(name);
  };
  await show(/Saffron Wing/);
  const command = button(helm, /Carina.*2/);
  await expect(command).toBeEnabled();
  const meters = helm.locator('.helm-gauge');
  await expect(meters.first()).toContainText(t('u cold', 'u froid'));
  await expect(meters.last()).toContainText(t(' HP', ' PV'));
  await expect(meters.first()).toContainText(fr ? /\d+,\d\// : /\d+\.\d\//);
  await shot(page, proof, 'member');
  expect(await helm.evaluate(collectClipping)).toEqual([]);
  await button(helm, t('Flight programmes', 'Programmes de vol')).click();
  const dialog = page.getByRole('dialog', { name: t('Flight programmes', 'Programmes de vol') });
  await expect(dialog).toContainText(t('Release the ship', 'Retirez le vaisseau'));
  await shot(page, proof, 'guard');
  await key(page, 'Escape');
  await expect(dialog).toHaveCount(0);
  await command.click();
  await expect(desk.getByRole('heading', { name: 'Carina' })).toBeVisible();
  await expect(desk).toContainText('Saffron Wing');
  await expect(desk).toContainText('Polar Guard');
  await shot(page, proof, 'together');
  await b(t('Edit fleet', 'Modifier la flotte')).click();
  await button(edit, /Saffron Wing/).click();
  await save();
  await show(/Polar Guard/);
  await expect(helm.locator('.helm-formation-info')).toContainText('Carina · 1');
  await button(helm, t('Send ship', 'Envoyer le vaisseau')).click();
  await expect(page.locator('.galaxy-scene')).toHaveAttribute('data-aim', 'yes');
  await shot(page, proof, 'single');
  await key(page, 'Escape');
  await key(page, 'f');
  await button(page.locator('.atg-roster'), /Saffron Wing/).click();
  await b(t('Command ship', 'Commander le vaisseau')).click();
  await expect(helm).toContainText('Saffron Wing');
  await expect(helm.locator('.helm-formation-info')).toHaveCount(0);
  await expect(button(helm, t('Send ship', 'Envoyer le vaisseau'))).toBeEnabled();
  await shot(page, proof, 'free');
  expect(errors).toEqual([]);
});
