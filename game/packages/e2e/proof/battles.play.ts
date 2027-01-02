/** @spec docs/BACKLOG.md#O4-16 | docs/COMBAT.md §27 | docs/DESIGN_SYSTEM_APP.md §14.76 | docs/MANUAL_PLAN.md §10.55 | docs/DAT.md §14.56 */
/** @verifies docs/BACKLOG.md#O4-16 | docs/COMBAT.md §27 | docs/DESIGN_SYSTEM_APP.md §14.76 | docs/MANUAL_PLAN.md §10.55 | docs/DAT.md §14.56 */
import { inspectMonitor } from './inspectMonitor';
/** @spec docs/BACKLOG.md#O4-3 | docs/BACKLOG.md#O4-4 | docs/COMBAT.md §§12–13 | docs/SCHEMA.md §089 | docs/DAT.md §§14.34–14.35 | docs/DESIGN_SYSTEM_APP.md §§14.58–14.59 | docs/MANUAL_PLAN.md §§10.35–10.36 */
/** @verifies docs/BACKLOG.md#O4-3 | docs/BACKLOG.md#O4-4 | docs/COMBAT.md §§12–13 | docs/SCHEMA.md §089 | docs/DAT.md §§14.34–14.35 | docs/DESIGN_SYSTEM_APP.md §§14.58–14.59 | docs/MANUAL_PLAN.md §§10.35–10.36 */
import { test, expect, type Page } from '@playwright/test';
import { button, key, shot } from './channelSteps';
import { collectClipping } from '../tests/clipping';

const compact = process.env.ATG_SMALL_VIEW === '1';
const viewport = compact ? { width: 1152, height: 720 } : { width: 1440, height: 900 };
test.use({ viewport });
test('Switch between an active engagement and both captains without an extra shot', async ({
  browser,
  page,
}, proof) => {
  test.setTimeout(280000);
  const pilot = await browser.newPage({ viewport });
  const errors: string[] = [];
  const login = async (p: Page, address: string) => {
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) errors.push(m.text());
    });
    await p.goto('/');
    await p.getByLabel('E-mail', { exact: true }).click();
    await p.keyboard.type(address);
    await key(p, 'Tab');
    await p.keyboard.type('OrbitStage-47');
    await key(p, 'Enter');
    await expect(p.getByRole('navigation', { name: 'Main', exact: true })).toBeVisible({ timeout: 26000 });
  };
  const inspect = async (p: Page) => {
    await expect(p.locator('.fleet-optics-off')).toHaveCount(0);
    expect(await p.locator('.def').evaluate(collectClipping)).toEqual([]);
  };
  try {
    await login(pilot, 'combat-watch@atg.local');
    await button(pilot, 'Bridge settings').click();
    await pilot.getByRole('radio', { name: 'Français', exact: true }).click();
    await key(pilot, 'Escape');
    await button(pilot, 'Défense').click();
    await button(pilot, 'Combats').click();
    await expect(pilot.getByText('Aucun combat en cours')).toBeVisible();
    await shot(pilot, proof, 'guest-empty');
    await login(page, 'combat-1288@atg.local');
    await button(page, 'Defense').click();
    await button(page, /Watchkeeper of the Eastern Approach/).click();
    await expect(page.getByRole('heading', { name: 'First hauler' })).toBeVisible();
    await button(page, 'Orders').click();
    const standing = page.getByLabel('Standing fleet maneuver');
    await standing.click();
    await key(page, 'Home');
    await key(page, 'ArrowDown');
    await key(page, 'Enter');
    await button(page, 'Apply orders').click();
    await expect(page.getByText('Standing orders saved.')).toBeVisible();
    await shot(page, proof, 'standing');
    await button(page, 'Scope').click();
    await button(page, 'Engage').click();
    await button(page.getByRole('dialog', { name: 'Engage' }), 'Confirm order').click();
    await button(page, /^Battles\s*1/).click();
    await expect(page.getByRole('region', { name: 'Fire control' })).toBeVisible();
    await expect(button(page, 'Shield')).toHaveAttribute('aria-pressed', 'true');
    await button(page, 'Fan fire').click();
    await expect(button(page, 'Transmit')).toBeDisabled();
    await shot(page, proof, 'reason');
    await button(page, 'Evasion').click();
    await button(page, /B1.*First hauler/).click();
    await button(page, 'Transmit').click();
    await expect(page.getByText('Maneuver accepted for the next volley.')).toBeVisible();
    await expect(button(page, 'Replace')).toBeVisible();
    await shot(page, proof, 'committed');
    await inspectMonitor(page, proof, false, 'space');
    await inspect(page);
    await expect(pilot.getByRole('navigation', { name: 'Combats en cours' })).toBeVisible({
      timeout: 13000,
    });
    await expect(pilot.locator('.fw-bank.own')).toContainText('Premier cargo');
    await shot(pilot, proof, 'defender');
    await inspect(pilot);
    await expect(pilot.locator('.fw-tuner time').filter({ hasText: 'ÉCHÉANCE' })).toBeVisible();
    await expect(pilot.locator('.fw-tuner .ls-operation-timer__value')).toHaveCSS('display', 'flex');
    await button(pilot, 'Se replier').click();
    await expect(button(pilot, 'En repli')).toBeDisabled();
    await shot(pilot, proof, 'extraction');
    await expect(button(page, /Replay 1/)).toBeEnabled({ timeout: 71000 });
    await button(page, /Replay 1/).click();
    await shot(page, proof, 'shot');
    await expect(button(page, 'Shield')).toHaveAttribute('aria-pressed', 'true');
    await button(page, 'Contacts').click();
    await button(page, /^Battles\s*1/).click();
    await button(page, 'Still').click();
    await expect(button(page, 'Still')).toHaveAttribute('aria-pressed', 'true');
    await shot(page, proof, 'returned');
    await expect(pilot.locator('.fw-log')).toContainText('Premier cargo', { timeout: 14000 });
    await shot(pilot, proof, 'hull');
    await expect(page.getByText('No active battles')).toBeVisible({ timeout: 195000 });
    await expect(pilot.getByText('Aucun combat en cours')).toBeVisible({ timeout: 12000 });
    await button(page, 'Open reports').click();
    await expect(
      page.getByRole('region', { name: 'Report history' }).getByRole('button', { name: /Contact ended/ }),
    ).toBeVisible();
    await shot(page, proof, 'ended');
    expect(errors).toEqual([]);
  } finally {
    await pilot.close();
  }
});
