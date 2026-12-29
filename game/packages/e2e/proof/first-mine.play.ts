/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @verifies docs/BACKLOG.md#O5-28 | docs/DESIGN_GUIDE.md §§6.0, 17 | docs/DESIGN_SYSTEM_APP.md §14.79 */
/** @spec docs/BACKLOG.md#O1-60 | docs/DESIGN_SYSTEM_APP.md §14.94 */
/** @verifies docs/BACKLOG.md#O1-60 | docs/DESIGN_SYSTEM_APP.md §14.94 */
/** @verifies docs/BACKLOG.md#O1-47 | docs/DESIGN_SYSTEM_APP.md §§14.51, 14.81 | docs/DAT.md §14.61 | docs/MANUAL_PLAN.md §10.62 */
/** @spec docs/BACKLOG.md#O1-47 | docs/DESIGN_SYSTEM_APP.md §§14.51, 14.81 | docs/DAT.md §14.61 | docs/MANUAL_PLAN.md §10.62 */
/** @verifies docs/BACKLOG.md#O6-37 | docs/OVERHAUL.md §O6.37 | docs/DESIGN_SYSTEM_APP.md §§5, 14.24 */
/** @spec docs/BACKLOG.md#O6-37 | docs/OVERHAUL.md §O6.37 | docs/DESIGN_SYSTEM_APP.md §§5, 14.24 */
/** @spec docs/BACKLOG.md#O1-39 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM_APP.md §14.79 | docs/MANUAL_PLAN.md §10.59 */
/** @verifies docs/BACKLOG.md#O1-39 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM_APP.md §14.79 | docs/MANUAL_PLAN.md §5/§10.59 */
/** A new Sovereign spends the ore of the first mine, reads the notice in both languages, then builds the mine. */
import { expect, test } from '@playwright/test';
import { confirmSpend, confirmUnlock } from './confirmUnlock';
import { openCard } from '../tests/lib';

test('A new Sovereign keeps enough ore for the first mine', async ({ page }, info) => {
  test.setTimeout(240_000);
  if (process.env.ATG_SMALL_VIEW === '1') await page.setViewportSize({ width: 1152, height: 720 });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true });
  const shot = (name: string) =>
    page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 94 });
  const enter = async (label: string, value: string) => {
    await page.getByLabel(label, { exact: true }).click();
    await page.keyboard.type(value);
  };

  await page.goto('/');
  await button('No account? Awaken a new Sovereign').click();
  await enter(
    'E-mail', // Repeat the same seven neighbouring jobs in a fresh development universe.
    'first-mine-1798157955750@atg.local',
  );
  await enter('Password', 'Mine-' + Date.now() + '-ore');
  await enter('Sovereign name', 'Prospector');
  await button('Awaken').click();
  const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
  await expect(nav).toBeVisible({ timeout: 25_000 });

  await nav.getByRole('group', { name: 'Planets', exact: true }).getByRole('button').first().click();
  await expect(page.getByTestId('planet-canvas')).toBeVisible({ timeout: 30_000 });
  const hand = page.getByRole('region', { name: /^(Construction cards|Cartes de construction)$/ });
  const card = (name: RegExp) => hand.getByRole('article').filter({ hasText: name }).first();
  const depot = card(/^(depot|dépôt)/i);
  const mine = card(/^mine/i);
  const free = page.getByRole('button', { name: /^Tile \d+ — build / });
  /** Orders on the first free tile, then waits for the site to appear there. */
  const settle = async (site: RegExp) => {
    const label = (await free.first().getAttribute('aria-label'))!;
    await free.first().press('Enter');
    await confirmSpend(page);
    const tile = page.getByRole('button', { name: new RegExp('^' + label.split(' — ')[0] + ' — ') });
    await expect(tile).not.toHaveAccessibleName(/— build /, { timeout: 15_000 });
    await expect(tile).toHaveAccessibleName(site, { timeout: 15_000 });
  };
  const notice = depot.getByRole('note');

  // Two studies and a few depots bring the stock down, until the next one would delay the mine.
  const studies = hand.locator('article[data-state="unlockable"]').filter({ hasText: /\dOre/ });
  for (const step of ['first', 'second']) {
    const left = await studies.count();
    await openCard(studies.last());
    await shot('01-study-' + step);
    await studies
      .last()
      .getByRole('button', { name: /^Unlock/ })
      .click();
    await confirmUnlock(page);
    await expect(studies).toHaveCount(left - 1);
  }
  // Depots of 10 T could end on 8 or 9 T, still enough for the mine. The probe pad breaks that series.
  const stock = page.getByRole('button', { name: /^Ore .* T / }).locator('strong');
  const reading = await stock.innerText();
  if (parseInt(reading, 10) % 10 >= 8) {
    const pad = card(/^probe pad/);
    await openCard(pad);
    await pad.getByRole('button', { name: 'Place', exact: true }).click();
    await confirmSpend(page);
    // The pad takes its ore along the way: its site opens, the stock hardly moves.
    await expect(page.locator('[data-work-site]')).toHaveCount(1, { timeout: 15_000 });
  }
  let placed = 0;
  for (; placed < 8; placed++) {
    await openCard(depot);
    if (await notice.isVisible()) break;
    await depot.getByRole('button', { name: 'Place', exact: true }).click();
    await settle(/depot/i);
  }
  await openCard(depot);
  await expect(notice).toHaveText(
    /^Leaves [\d.]+ T of ore\. The first ore mine costs 8 T and would have to wait\.$/,
  );
  await expect(depot.getByRole('button', { name: 'Place', exact: true })).toBeEnabled();
  console.log('After', placed, 'depots:', await notice.innerText());
  await shot('02-notice-en');

  const language = async (settings: string, choice: string) => {
    await button(settings).click();
    await page.getByRole('radio', { name: choice, exact: true }).click();
    await page.keyboard.press('Escape');
  };
  await language('Bridge settings', 'Français');
  await openCard(depot);
  await expect(notice).toHaveText(
    /^Laisse [\d,]+ T de minerai\. La première mine de minerai coûte 8 T et devrait attendre\.$/,
  );
  console.log(await notice.innerText());
  await shot('03-notice-fr');
  const jobs = page.getByRole('region', { name: 'Chantiers en cours' }).locator('[data-work-site]');
  expect(placed).toBeGreaterThanOrEqual(6);
  await expect(jobs).toHaveCount(placed + Number(parseInt(reading, 10) % 10 >= 8));
  await expect(page.getByRole('button', { name: /^Minerai [0-9]/ })).toHaveCount(1);
  const flash = page.locator('.planet-notice');
  await expect(flash).toHaveText('Construction lancée.', { timeout: 2400 });
  const roofLights = page.locator('.work-beacon');
  const sites = await jobs.evaluateAll((buttons) => buttons.map((b) => b.getAttribute('data-work-site')));
  expect(new Set(sites).size).toBe(sites.length);
  const checkLights = async () => {
    await expect(roofLights.first()).toBeVisible();
    const results = await roofLights.evaluateAll((nodes) =>
      nodes.map((n) => {
        const box = n.getBoundingClientRect();
        return { id: n.textContent, x: box.x, y: box.y, right: box.right, bottom: box.bottom };
      }),
    );
    expect(results.length).toBeGreaterThan(0);
    for (const [i, lamp] of results.entries()) {
      expect(sites).toContain(lamp.id);
      for (const other of results.slice(i + 1)) {
        expect(
          lamp.x >= other.right ||
            lamp.right <= other.x ||
            lamp.y >= other.bottom ||
            lamp.bottom <= other.y,
        ).toBe(true);
      }
    }
    console.log('Projected sites', results.map((p) => p.id).join(' '), 'of', sites.length);
  };
  await checkLights();
  const ordinary = await jobs.evaluateAll((buttons) => {
    const clip = buttons[0]!.closest('.planet-active-works__list')!.getBoundingClientRect();
    return buttons.slice(0, 2).every((b) => {
      const r = b.getBoundingClientRect();
      return r.top >= clip.top - 1 && r.bottom <= clip.bottom + 1;
    });
  });
  expect(ordinary).toBe(true);
  await button('Tourner à droite').click();
  await button('Incliner vers le bas').click();
  await button('Dézoomer').click();
  await page.waitForTimeout(540);
  await checkLights();
  await shot('03-turn');
  await button('Réinitialiser la vue').click();
  const firstSite = jobs.first();
  // This world runs at the pace of the player: one of the two clocks is enough.
  await expect(firstSite).toContainText('réel');
  await expect(firstSite).not.toContainText('en jeu');
  await firstSite.click();
  const panel = page.getByRole('region', { name: 'Réglages du bâtiment' });
  await expect(panel).toBeVisible();
  await page.waitForTimeout(450);
  await checkLights();
  await shot('03-location');
  await panel.getByRole('button', { name: 'Fermer', exact: true }).click();
  await expect(panel).toHaveCount(0);
  await button('Réinitialiser la vue').click();
  await page.mouse.move(2, 2);
  await page.keyboard.press('Tab');
  for (let i = 0; i < 150; i++) {
    if (await jobs.last().and(page.locator(':focus')).count()) break;
    await page.keyboard.press('Tab');
  }
  await expect(jobs.last()).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(panel).toBeVisible();
  await panel.getByRole('button', { name: 'Fermer', exact: true }).click();
  await button('Réinitialiser la vue').click();
  await language('Réglages de passerelle', 'English');

  // The mine itself carries no notice. Once it is under way, the depot speaks for the ore it still takes.
  await openCard(mine);
  await expect(mine.getByRole('note')).toHaveCount(0);
  await mine.getByRole('button', { name: 'Place', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Extract ore/ })
    .click();
  await settle(/mine/i);
  await openCard(depot);
  await expect(notice).toHaveText(
    /^Leaves [\d.]+ T of ore\. The ore mine under way still has [\d.]+ T to take and would stop\.$/,
  );
  await shot('04-mine-under-way');
  expect(errors).toEqual([]);
});
