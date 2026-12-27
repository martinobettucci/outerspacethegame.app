/** @spec docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @verifies docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @verifies docs/BACKLOG.md#O6-23 | docs/OVERHAUL.md §O6.1/13/23 | docs/DAT.md §14.26 */
/** @spec docs/BACKLOG.md#O6-23 | docs/OVERHAUL.md §O6.1/13/23 | docs/DAT.md §14.26 */
/** @verifies docs/BACKLOG.md#O1-80 | docs/DESIGN_SYSTEM_APP.md §14.137 */
import {localRun} from '../localRun';
/** @verifies docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
import { expect, test, type Locator } from '@playwright/test';

const small = process.env.ATG_SMALL_VIEW === '1';
const backup = process.env.ATG_VIEW_OFF === '1';
test.use({
  ...(backup ? { launchOptions: { executablePath:localRun('played').executablePath, args: ['--disable-webgl'] } } : {}),
  viewport: small ? { width: 1152, height: 720 } : { width: 1366, height: 840 },
  contextOptions: { reducedMotion: small ? 'reduce' : 'no-preference' },
});

test('Tune the bridge, preserve the pilot language and fly without letter shortcuts', async ({
  page,
}, info) => {
  test.setTimeout(195000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (
      m.type() === 'error' &&
      !m.text().includes('401 (Unauthorized)') &&
      !(
        backup &&
        /THREE.WebGLRenderer: (Error creating WebGL context|A WebGL context could not be created)/i.test(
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
  const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
  const enter = async (label: string, text: string) => {
    await page.getByLabel(label, { exact: true }).click();
    await key('Control+a');
    await page.keyboard.type(text);
  };
  const auth = async (id: string, name?: string) => {
    if (name) await button('No account? Awaken a new Sovereign').click();
    await enter('E-mail', id + '@atg.local');
    await key('Tab');
    await key('Control+a');
    await page.keyboard.type('Watch-bridge-47');
    if (name) {
      await enter('Sovereign name', name);
      await page.getByRole('radio', { name: 'Civic', exact: true }).click();
      await button('Awaken').click();
    } else await button('Enter the Silence').click();
    await expect(nav).toBeVisible({ timeout: 25000 });
    await expect(page.locator('.galaxy-label--owned').first()).toBeVisible();
  };
  const exit = async () => {
    await button(/^(Log out|Déconnexion)$/).click();
    await expect(button('Enter the Silence')).toBeVisible();
  };
  await page.goto('/');
  await auth('optics-one', 'Argent');
  const tune = button(/^(Bridge settings|Réglages de passerelle)$/);
  const desk = page.getByRole('dialog', { name: /^(Bridge settings|Réglages de passerelle)$/ });
  const fader = (name: string) => desk.getByRole('radio', { name, exact: true });
  const dip = (name: string) => desk.getByRole('switch', { name, exact: true });
  const route = desk.getByRole('tab', { name: /^(Commands|Commandes)$/ });
  const profile = desk.getByRole('tab', { name: /^(Display|Affichage)$/ });
  const box = desk.getByRole('combobox');
  const glass = desk.locator('.ots-glass canvas');
  const compare = async (name: string, frozen: boolean) => {
    if (backup) {
      await expect(desk.locator('.ots-glass > svg')).toBeVisible();
      return;
    }
    await expect(glass).toHaveAttribute('data-painted', 'yes');
    await wait(430);
    const a = await glass.screenshot({ path: info.outputPath(name + '1.png') });
    await wait(1300);
    const b = await glass.screenshot({ path: info.outputPath(name + '2.png') });
    expect(a.equals(b)).toBe(frozen);
  };
  await expect(tune).toHaveAttribute('aria-keyshortcuts', 'I');
  await tune.click();
  await expect(profile).toHaveAttribute('aria-selected', 'true');
  const fits = async (item: Locator, minWidth: number, minHeight: number) => {
    const bounds = (await item.boundingBox())!;
    expect(bounds.width).toBeGreaterThanOrEqual(minWidth);
    expect(bounds.height).toBeGreaterThanOrEqual(minHeight);
    expect(bounds.x).toBeGreaterThanOrEqual(-1);
    expect(bounds.y).toBeGreaterThanOrEqual(-1);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(page.viewportSize()!.height + 1);
  };
  await fits(tune, 30, 30);
  await fits(desk, 320, 290);
  await fits(route, 40, 28);
  await shot('01-optics');
  await compare('system', small);
  await key('Escape');
  await expect(tune).toBeFocused();
  await key('i');
  await expect(desk).toBeVisible();
  await dip('High contrast').press('Space');
  await expect(dip('High contrast')).toBeChecked();
  await fader('Follow the device').press('ArrowRight');
  await fader('Full').press('ArrowRight');
  await expect(fader('Reduce')).toBeChecked();
  await compare('quiet', true);
  await fader('Normal').press('ArrowRight');
  await expect(fader('Strong')).toBeChecked();
  await fader('100%').press('ArrowLeft');
  await expect(fader('120%')).toBeChecked();
  await shot('02-contrast');
  await fader('Français').click();
  await expect(profile).toHaveText('Affichage');
  await expect(dip('Contraste élevé')).toBeChecked();
  await dip('Raccourcis clavier').press('Space');
  await expect(dip('Raccourcis clavier')).not.toBeChecked();
  await fits(desk, 320, 290);
  await fits(button('Fermer', desk), 40, 28);
  await fits(button('Rétablir les réglages par défaut', desk), 70, 25);
  await shot('03-french');
  await profile.press('End');
  await expect(route).toBeFocused();
  await key('Enter');
  await box.click();
  await page.keyboard.type('gWfc?phmb');
  await expect(box).toHaveValue('gWfc?phmb');
  await expect(desk.getByRole('option')).toHaveCount(0);
  await key('Escape');
  await expect(box).toHaveValue('');
  await expect(desk).toBeVisible();
  await page.keyboard.type('defense');
  await expect(desk.getByRole('option').first()).toContainText('Défense');
  await shot('04-filter');
  await key('Escape');
  await key('Escape');
  await expect(desk).toHaveCount(0);
  await expect(tune).toBeFocused();
  await key('f');
  await key('i');
  await key('n');
  await wait(320);
  await expect(button('Télévision')).toHaveAttribute('aria-expanded', 'false');
  await expect(button('Télévision')).not.toHaveAttribute('aria-keyshortcuts', 'N');
  await expect(desk).toHaveCount(0);
  await expect(page.locator('.atg-fleet')).toHaveCount(0);
  await expect(button('Flotte', nav)).not.toHaveAttribute('aria-keyshortcuts', 'F');
  await shot('05-bridge');
  await tune.click();
  await route.click();
  await box.click();
  await page.keyboard.type('flotte');
  await key('Enter');
  await expect(page.locator('.atg-fleet')).toBeVisible();
  await expect(desk).toHaveCount(0);
  await shot('06-roster');
  await button('Durées').click();
  await expect(page.getByRole('dialog').getByRole('rowheader').nth(1)).toHaveAccessibleName('1 jour de jeu');
  await shot('06-durations');
  await key('Escape');
  await exit();
  await auth('optics-one');
  await expect(button('Flotte', nav)).toBeEnabled();
  await tune.click();
  await expect(dip('Contraste élevé')).toBeChecked();
  await expect(fader('120 %')).toBeChecked();
  await expect(fader('Réduire')).toBeChecked();
  await expect(dip('Raccourcis clavier')).not.toBeChecked();
  await key('Escape');
  await exit();
  await auth('optics-two', 'Selen');
  await expect(button('Fleet', nav)).toBeEnabled();
  await tune.click();
  await expect(fader('English')).toBeChecked();
  await expect(fader('120%')).toBeChecked();
  await button('Restore defaults', desk).click();
  await expect(fader('100%')).toBeChecked();
  await expect(dip('High contrast')).not.toBeChecked();
  await expect(dip('Keyboard shortcuts')).toBeChecked();
  await compare('reset', small);
  await route.click();
  await shot('07-board');
  const pad = desk.getByRole('group', { name: 'Station keys' });
  const fleet = button('Fleet', pad);
  await fits(fleet, 60, 24);
  await fleet.click();
  await expect(page.locator('.atg-fleet')).toBeVisible();
  await expect(desk).toHaveCount(0);
  await tune.click();
  await route.click();
  await route.press('Home');
  await expect(profile).toBeFocused();
  await key('Enter');
  await button('Close', desk).click();
  await expect(tune).toBeFocused();
  await expect(button('News TV')).toHaveAttribute('aria-keyshortcuts', 'N');
  await key('n');
  await expect(button('News TV')).toHaveAttribute('aria-expanded', 'true');
  await key('Escape');
  await expect(button('News TV')).toHaveAttribute('aria-expanded', 'false');
  await key('g');
  await expect(page.locator('.galaxy-label--owned').first()).toBeVisible();
  await key('f');
  await expect(page.locator('.atg-fleet')).toBeVisible();
  await key('g');
  await expect(page.locator('.galaxy-label--owned').first()).toBeVisible();
  await shot('08-normal');
  expect(errors).toEqual([]);
});
