/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
/** @verifies docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.55, 14.103, 14.135 | docs/MANUAL_PLAN.md §10.146 */
/** @verifies docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.55, 14.103, 14.135 | docs/MANUAL_PLAN.md §10.146 */
/** conquest ground at normal speed. The visit starts after the actual descent. */
import { expect, test } from '@playwright/test';
import { board, reach, screen, secondBridge, t, type Bridge } from './conquestBridge';
import { wheelTo } from './wheelTo';

test.use(screen);

async function readLanding(b: Bridge, side: string) {
  await b.press(b.button(t('Defense', 'Défense'), b.nav));
  const alert = b.page.locator('.def-ground-alert');
  await expect(alert).toContainText('Rysh', { timeout: 25_000 });
  await expect(alert).toBeInViewport();
  await b.shot(side + '-alert');
  await reach(b, alert);

  const station = b.page.locator('.gd-station');
  await expect(station.locator('.gd-heading')).toContainText('Rysh');
  await expect(station.locator('.gd-watch')).toContainText(t('Fighting ashore','Combat au sol'));
  await expect(station.locator('.gd-heading h2')).toBeFocused();
  await b.shot(side + '-assault');
  await reach(b, b.button(t('Read report','Lire le rapport'),station));

  const title = t('Party ashore', 'Groupe à terre') + ' · Rysh';
  const reports = b.page.locator('.def-reports');
  // The alert and the assault must point to this receipt. There is a
  // second, folded list of events inside the detail.
  const row = reports.locator('.def-roster .def-choice').filter({ hasText:title });
  await expect(row).toHaveAttribute('aria-pressed','true', { timeout:25_000 });
  const detail = reports.locator('.def-cockpit');
  await expect(detail.getByRole('heading', { name: title, exact: true })).toBeVisible();
  const line = detail.getByText(t(/The ground assault has begun/, /L’assaut au sol commence/));
  await wheelTo(line);
  await b.shot(side + '-landing');
}

test('Both captains read the landing on Rysh and find the rules in the Codex', async ({ browser, page }, info) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  const attacker = await board(page, info, 'combat-1288', errors);
  await readLanding(attacker, 'attack');
  const defender = await secondBridge(browser, info, 'atlas-30476766', errors);
  try {
    await readLanding(defender, 'defence');
    await defender.press(defender.button('Codex', defender.nav));
    const book = defender.page.getByRole('dialog', { name: 'Codex', exact: true });
    await defender.press(defender.button(t('Defense & conquest', 'Poste de défense'), book));
    const section = book.getByRole('heading', { name: t('Landing party', 'Groupe de débarquement'), exact: true });
    await expect(section).toBeVisible();
    await wheelTo(section);
    await defender.shot('ground-codex');
    await defender.page.keyboard.press('Escape');
    await expect(book).toBeHidden();
    await expect(defender.page.locator('.def-reports')).toBeVisible();
    expect(errors).toEqual([]);
  } finally {
    await defender.page.context().close();
  }
});
