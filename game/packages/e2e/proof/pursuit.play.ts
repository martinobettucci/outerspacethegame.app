/** @verifies docs/BACKLOG.md#O4-6 | docs/COMBAT.md §16 | docs/SCHEMA.md §093 | docs/DAT.md §14.39 | docs/DESIGN_SYSTEM_APP.md §14.63 | docs/MANUAL_PLAN.md §10.40 */
/** @spec docs/BACKLOG.md#O4-6 | docs/COMBAT.md §16 | docs/SCHEMA.md §093 | docs/DAT.md §14.39 | docs/DESIGN_SYSTEM_APP.md §14.63 | docs/MANUAL_PLAN.md §10.40 */
/** @verifies docs/BACKLOG.md#O4-7 | docs/BACKLOG.md#O4-8 | docs/COMBAT.md §18 | docs/SCHEMA.md §094 | docs/DAT.md §14.41 | docs/DESIGN_SYSTEM_APP.md §14.64 | docs/MANUAL_PLAN.md §10.41 */
/** @spec docs/BACKLOG.md#O4-7 | docs/BACKLOG.md#O4-8 | docs/COMBAT.md §18 | docs/SCHEMA.md §094 | docs/DAT.md §14.41 | docs/DESIGN_SYSTEM_APP.md §14.64 | docs/MANUAL_PLAN.md §10.41 */
/** @spec docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
/** @spec docs/BACKLOG.md#O2-33 | docs/FLIGHT.md §25 | docs/COMBAT.md §§14–15 | docs/SCHEMA.md §092 | docs/DAT.md §14.38 | docs/DESIGN_SYSTEM_APP.md §14.62 | docs/MANUAL_PLAN.md §10.39 */
/** @verifies docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
/** @spec docs/BACKLOG.md#O2-33 | docs/FLIGHT.md §25 | docs/COMBAT.md §§14–15 | docs/SCHEMA.md §092 | docs/DAT.md §14.38 | docs/DESIGN_SYSTEM_APP.md §14.62 | docs/MANUAL_PLAN.md §10.39 */
import { test, expect, type Page } from '@playwright/test';
import { button, key, shot } from './channelSteps';
import { collectClipping } from '../tests/clipping';

const compact = process.env.ATG_SMALL_VIEW === '1';
const viewport = compact ? { width: 1152, height: 720 } : { width: 1440, height: 900 };
test.use({ viewport });
test('Reinforce a live battle, then track the marked aggressor from the private log', async ({
  browser,
  page,
}, proof) => {
  test.setTimeout(220000);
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
  const desk = pilot.getByRole('region', { name: 'Fleets and expeditions' });
  async function check(frame: string) {
    await expect(pilot.locator('.fleet-optics-off')).toHaveCount(0);
    await shot(pilot, proof, frame);
    expect(await desk.evaluate(collectClipping)).toEqual([]);
  }
  const pick = (name: RegExp) => button(desk.locator('.wing-pick'), name).click();
  const b = (name: string | RegExp) => button(pilot, name);
  try {
    await login(pilot, 'flight-2628@atg.local');
    await b('Defense').click();
    await expect(b('Vengeance')).toHaveCount(0);
    await login(page, 'combat-1288@atg.local');
    await button(page, 'Defense').click();
    await button(page, /Comet Watch/).click();
    await button(page.locator('.def-index'), /Polar Guard/).click();
    await expect(page.getByRole('heading', { name: 'Polar Guard' })).toBeVisible();
    await button(page, 'Engage').click();
    await button(page.getByRole('dialog', { name: 'Engage' }), 'Confirm order').click();
    await expect(b('Vengeance')).toBeEnabled({ timeout: 18000 });
    await expect(pilot.locator('.wing-hostile')).toContainText('Polar Guard');
    await shot(pilot, proof, 'warning');
    await b(/^Battles\s*1/).click();
    const gun = pilot.locator('.fw-gun');
    await expect(gun).toContainText('Polar Guard');
    await b('Evasion').click();
    await b('Transmit').click();
    await expect(gun).toContainText('Accepted');
    await b('Reinforce').click();
    await expect(b('Follow battle')).toBeEnabled({ timeout: 12000 });
    await pick(/Saffron Wing/);
    await expect(b('Relief')).toHaveAttribute('aria-pressed', 'true');
    await check('rally');
    await b('Review departure').click();
    await expect(b('Engage now')).toBeEnabled();
    await check('timing');
    await b('Engage now').click();
    await expect(desk.locator('.wing-journal')).toContainText('Reinforcements admitted');
    await check('backup');
    await b('Follow battle').click();
    const bank = pilot.getByRole('region', { name: 'Our ships' });
    await expect(bank).toContainText('Saffron Wing');
    await expect(bank).toContainText('Polar Guard');
    await expect(gun).toContainText('Polar Guard');
    await expect(gun).toContainText('Accepted');
    await shot(pilot, proof, 'two');
    await b('Contacts').click();
    await b('Vengeance').click();
    await expect(desk.locator('.wing-alarm')).toContainText('Comet Watch');
    await pick(/Peregrine/);
    const cap = desk.getByRole('slider', { name: 'Additional parsecs' });
    await cap.click();
    await key(pilot, 'Home');
    await key(pilot, 'ArrowRight');
    await key(pilot, 'ArrowRight');
    await expect(cap).toHaveValue('2');
    await key(pilot, 'Tab');
    await key(pilot, 'ArrowRight');
    await expect(desk.getByRole('slider', { name: 'Fuel reserve' })).toHaveValue('3');
    await expect(desk.getByRole('region', { name: 'Radar coverage' })).toContainText('Planet and ship');
    await check('pursuit');
    await b(/^Signals/).click();
    await check('incident');
    await b(/Vengeance · Comet Watch/)
      .first()
      .click();
    await expect(desk.locator('.wing-alarm')).toContainText('Comet Watch');
    await b('Review departure').click();
    await expect(b('Engage now')).toBeEnabled();
    await check('fire');
    await b('Engage now').click();
    await expect(desk.locator('.wing-journal')).toContainText('Target engaged');
    await expect(b('Follow battle')).toHaveCount(2);
    await check('revenge');
    await b('Follow battle').first().click();
    await expect(bank).toContainText('Peregrine');
    await expect(bank).toContainText('Polar Guard');
    await expect(bank).toContainText('Saffron Wing');
    await expect(
      pilot.getByRole('navigation', { name: 'Active battles' }).getByRole('button'),
    ).toHaveCount(1);
    await expect(gun).toContainText('Polar Guard');
    await expect(gun).toContainText('Accepted');
    await shot(pilot, proof, 'together');
    await expect(gun).toContainText('Saffron Wing', { timeout: 73500 });
    await expect(b(/Replay 1/)).toBeEnabled();
    await shot(pilot, proof, 'rotation');
    expect(await pilot.locator('.def').evaluate(collectClipping)).toEqual([]);
    expect(errors).toEqual([]);
  } finally {
    await pilot.close();
  }
});
