/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @verifies docs/BACKLOG.md#O4-1 | docs/OVERHAUL.md §O4.1 | docs/COMBAT.md §10 | docs/ANIMATION.md §6 | docs/DESIGN_SYSTEM_APP.md §14.51 | docs/MANUAL_PLAN.md §10.29 */
/** @spec docs/BACKLOG.md#O4-1 | docs/OVERHAUL.md §O4.1 | docs/COMBAT.md §10 | docs/ANIMATION.md §6 | docs/DESIGN_SYSTEM_APP.md §14.51 | docs/MANUAL_PLAN.md §10.29 */
/** @spec docs/BACKLOG.md#O6-23 | docs/OVERHAUL.md §O6.1/13/23 | docs/DAT.md §14.26 */
/** @verifies docs/BACKLOG.md#O6-20 | docs/OVERHAUL.md §O6.20 | docs/GAME_BOOK.md §9/14/19 | docs/FLIGHT.md §1–12 | docs/DAT.md §14 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
/** @spec docs/BACKLOG.md#O6-20 | docs/OVERHAUL.md §O6.20 | docs/GAME_BOOK.md §9/14/19 | docs/FLIGHT.md §1–12 | docs/DAT.md §14 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/§O6.13 | docs/DAT.md §14.7 | CLAUDE.md §15/§16 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/§O6.13 | docs/DAT.md §14.7 | CLAUDE.md §15/§16 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–O6.3 | docs/DAT.md §14 */
/** @verifies docs/BACKLOG.md#O4 | docs/COMBAT.md §10–10.1 | docs/SCHEMA.md §073 | docs/ANIMATION.md §3 | docs/DESIGN_SYSTEM_APP.md §14.17–14.18 | docs/MANUAL_PLAN.md §10 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/§O6.3/§O6.10 | docs/COMBAT.md §10–10.1 | docs/MANUAL_PLAN.md §7 */
/** @verifies docs/BACKLOG.md#O4 | docs/COMBAT.md §10 | docs/SCHEMA.md §073 | docs/ANIMATION.md §3 | docs/DESIGN_SYSTEM_APP.md §14.17 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
/** @verifies docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
/** Two public logins. A prepared pair has reached contact with no hostile order.
 * Only the defending player enters the optional isolated recording studio. */
import { expect, type Browser, type TestInfo, type Page } from '@playwright/test';
import { localRun } from '../localRun';
import type { Recording } from './studio';
import { openBlock } from '../tests/panelBlocks';
export async function conductRaid(
  browser: Browser,
  page: Page,
  info: TestInfo,
  capture?: () => Promise<Recording>,
) {
  const fallback = process.env.ATG_VIEW_OFF === '1' && !capture;
  const remote = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: info.outputPath('patrol'), size: { width: 1440, height: 900 } },
  });
  const attacker = await remote.newPage();
  const failures: string[] = [];
  const nav = (p: Page) => p.getByRole('navigation', { name: 'Main', exact: true });
  const login = async (p: Page, email: string) => {
    p.on('pageerror', (e) => failures.push(e.message));
    p.on('console', (m) => {
      if (
        fallback &&
        /THREE.WebGLRenderer: (Error creating WebGL context|A WebGL context could not be created)/i.test(
          m.text(),
        )
      )
        return;
      if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) failures.push(m.text());
    });
    if (p.url() === 'about:blank') await p.goto(localRun('played').baseURL + '/');
    await p.getByLabel('E-mail', { exact: true }).click();
    await p.keyboard.type(email + '@atg.local');
    await p.keyboard.press('Tab');
    await p.keyboard.type('OrbitStage-47');
    await p.keyboard.press('Enter');
    await expect(nav(p)).toBeVisible();
  };
  const button = (name: string, p = page) => p.getByRole('button', { name, exact: true });
  const shot = async (name: string, p = page) => {
    await p.screenshot({ path: info.outputPath(name + '.jpeg'), quality: 94, type: 'jpeg' });
    expect(failures).toEqual([]);
  };
  const surface = async () => {
    await nav(page).getByRole('group', { name: 'Planets' }).getByRole('button').first().click();
    if (fallback) await expect(page.getByRole('region', { name: 'Surface radar' })).toBeVisible();
    else await expect(page.getByTestId('planet-canvas').locator('canvas')).toBeVisible();
  };
  const reconnect = async () => {
    await Promise.all([
      page.waitForEvent('load'),
      page.getByRole('link', { name: 'Reconnect to bridge' }).click(),
    ]);
    await expect(nav(page)).toBeVisible();
    await surface();
  };
  const key = (k: string) => page.keyboard.press(k);
  const stepTo = async (label: RegExp, pointer = false) => {
    const target = page.getByRole('button', { name: label }).first();
    await expect(target).toBeAttached({ timeout: 20000 });
    // A repair lasts less than a minute: the backup display takes the pointer the second time.
    if (pointer) await target.click();
    else {
      for (let i = 0; i < 130 && !(await target.and(page.locator(':focus')).count()); i++) await key('Tab');
      await expect(target).toBeFocused();
    }
    console.log('Selected', (await target.getAttribute('aria-label')) ?? (await target.innerText()));
    if (!capture && !fallback) {
      const plate = page.getByRole('group', { name: 'Site condition' });
      await expect(plate).toContainText('Active');
      await expect(plate).toHaveAttribute(
        'data-phase',
        label.source.includes('Repair') ? 'repair' : 'fire',
      );
      await expect(plate.locator('.scb__hp')).toContainText('HP');
      await shot(label.source.includes('Repair') ? '10b-repair-sight' : '02b-sight');
    } else if (fallback) {
      await expect(target).toContainText('Active');
      await expect(target).toContainText('HP');
      await shot(label.source.includes('Repair') ? '10b-radar-repair' : '02b-radar');
    }
    if (!pointer) await key('Enter');
  };
  const condition = page.getByRole('region', { name: 'Site condition' });
  const damage = /^Tile .*Damaged/;
  try {
    await login(page, 'flight-2628');
    await surface();
    const hear = await capture?.();
    if (hear) {
      await button('Audio mixer').click();
      const fader = page.getByTestId('audio-slider-music');
      await fader.click();
      await key('End');
      await button('Audio mixer').click();
      await hear('ashore', 3200);
    }
    await login(attacker, 'combat-1288');
    await button('Defense', attacker).click();
    await attacker
      .getByRole('button', { name: /Comet Watch/ })
      .first()
      .click();
    await attacker
      .getByRole('button', { name: /^Surface/ })
      .first()
      .click();
    const strike = button('Strike surface', attacker);
    await expect(strike).toBeVisible();
    await shot('01-raid', attacker);
    await expect(strike).toBeEnabled();
    await strike.click();
    const modal = attacker.getByRole('dialog', { name: 'Strike surface' });
    await expect(modal).toContainText('Ornev');
    await shot('02-terms', attacker);
    const confirm = () => modal.getByRole('button', { name: 'Confirm order' }).click();
    if (hear) await hear('firing', 580, confirm);
    else await confirm();
    const began = Date.now();
    await expect(attacker.getByText(/Surface strike ordered/)).toBeVisible();
    await page.bringToFront();
    await stepTo(damage);
    await openBlock(page, 'integrity');
    await expect(condition).toContainText('Fire');
    if (hear) {
      await button('Audio mixer').click();
      await expect(page.getByText('General quarters', { exact: true })).toBeVisible();
      await shot('03a-quarter');
      await hear('battle', 4000);
      await button('Audio mixer').click();
    } else await page.waitForTimeout(1000);
    await shot('03-contact');
    await button('Inspect damage up close').click();
    if (fallback) {
      const area = page.getByRole('group', { name: 'Parcel inspection' });
      await expect(area).toBeInViewport();
      await expect(area).toContainText('Active');
      await expect(area).toContainText('HP');
    }
    await page.waitForTimeout(720);
    await openBlock(page, 'integrity');
    await expect(button('Review repair')).toBeEnabled({ timeout: 25000 });
    const before = await condition.locator('header').innerText();
    expect(before).not.toMatch(/(1,500 \/ 1,500|3,000 \/ 3,000|6,000 \/ 6,000)/);
    console.log('Shell after last hit', before);
    await shot('04-on-fire');
    await key('Escape');
    await page.mouse.move(10, 10);
    if (!hear && !fallback) {
      const pin = await page.getByRole('button', { name: damage }).first().boundingBox();
      if (!pin) throw Error('No visible damaged parcel');
      await page.mouse.move(pin.x + pin.width / 2, pin.y + pin.height / 2);
      const plate = page.getByRole('group', { name: 'Site condition' });
      await expect(plate).toHaveAttribute('data-phase', 'fire');
      await expect(plate.locator('.scb__current')).toContainText(
        before.split('\n').at(-1)!.split(' /')[0]!,
      );
      await page.waitForTimeout(360);
    }
    await shot('05-flames');
    if (hear) {
      await button('Audio mixer').click();
      await expect(page.getByText('All clear', { exact: true })).toBeVisible({ timeout: 26000 });
      await shot('05a-release');
      await hear('after', 8100);
      await expect(page.getByText('Bridge watch', { exact: true })).toBeVisible({ timeout: 11000 });
      await hear('watch', 3100);
      await button('Audio mixer').click();
    }
    await reconnect();
    const beacon = page.getByRole('button', { name: /^Locate telescope .* Fire/ });
    await beacon.click();
    await page.waitForTimeout(880);
    await openBlock(page, 'integrity');
    await expect(condition.locator('header')).toHaveText(before, { useInnerText: true });
    await expect(condition).toContainText('Fire');
    await shot('06-live-after-reconnect');
    await expect(condition).toContainText('Scorched', { timeout: 120000 });
    console.log('Cool after', Date.now() - began);
    await expect(condition.locator('header')).toHaveText(before, { useInnerText: true });
    await expect(page.getByRole('button', { name: /^Tile .*Damaged · Scorched/ }).first()).toBeAttached();
    await shot('07-cooled');
    await expect(page.getByRole('button', { name: /^Locate telescope .* Damage/ })).toBeVisible();
    await button('Review repair').click();
    await expect(condition.getByRole('button', { name: 'Cancel' })).toBeFocused();
    await key('Escape');
    await expect(button('Review repair')).toBeFocused();
    await key('Enter');
    await shot('08-confirm-debit');
    await key('Tab');
    const spend = condition.getByRole('button', { name: /^Spend .* T ore/ });
    await expect(spend).toBeFocused();
    const started = Date.now();
    await key('Enter');
    await expect(condition).toContainText('Site repair');
    await shot('09-emergency');
    await key('Escape');
    await page.waitForTimeout(1450);
    await shot('10-drones');
    if (hear) {
      await button('Audio mixer').click();
      await expect(page.getByText('Industry', { exact: true })).toBeVisible();
      await shot('10a-repairs');
      await hear('construction', 4200);
      await button('Audio mixer').click();
    }
    await reconnect();
    await stepTo(/^Tile .*Repair in progress/, fallback);
    await button('Inspect damage up close').click();
    if (fallback) {
      const area = page.getByRole('group', { name: 'Parcel inspection' });
      await expect(area).toBeInViewport();
      await expect(area).toContainText('Active');
      await expect(area).toContainText('HP');
    }
    await page.waitForTimeout(650);
    await openBlock(page, 'integrity');
    await expect(condition).toContainText('Site repair');
    await shot('11-resume');
    await expect(condition).not.toContainText('Site repair', { timeout: 48000 });
    const after = await condition.locator('header').innerText();
    expect(after).toMatch(/(1,500 \/ 1,500|3,000 \/ 3,000|6,000 \/ 6,000)/);
    console.log('Work complete', Date.now() - started, after);
    await expect(page.locator('.surface-sight,.surface-incident')).toHaveCount(0);
    await shot('12-delivery');
    await expect(page.getByRole('button', { name: /^Locate telescope / })).toHaveCount(0);
    await reconnect();
    await expect(page.getByRole('button', { name: damage })).toHaveCount(0);
    await page.waitForTimeout(1700);
    await shot('13-back-online');
    expect(failures).toEqual([]);
  } finally {
    await remote.close();
  }
}
