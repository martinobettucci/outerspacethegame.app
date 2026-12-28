/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @verifies docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 26 | docs/FLIGHT.md §8/20 | docs/MANUAL_PLAN.md §5 */
/**
 * A boosted departure flies two speeds. The review, the recorded arrival, the
 * positions on the chart and the new course taken on the way all agree.
 */
import { expect, test } from '@playwright/test';
import { CONVERSIONS, legProgress, type BatchDef, type FlightPayment } from '@atg/shared';
import { installRigViaPipeline, registerSovereign, selectFleetShip } from './lib.js';
import { openTab } from '../proof/shipTabs.js';
import { confirmSpend } from '../proof/confirmUnlock';

interface FlightView {
  id: string; x: number; y: number; hullCategory: string;
  conversions: { jump_primer?: { boostUntilMs?: number } };
  mission: { payment: FlightPayment; originX: number; destX: number; departedAt: string; arrivesAt: string } | null;
}
/** The local suite runs at ×7200, a game day lasts twelve seconds. */
const DAY = 12_000;

test('A primer boost ends on the way, in the review, on the chart and at arrival', async ({ page }, info) => {
  test.setTimeout(420_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const home = await registerSovereign(page, 'primer-trip-' + Date.now() + '@test.local', 'Sprinter', 'Scientific');
  for (const resource of ['fuel_cold', 'fuel_hot', 'fuel_gas']) {
    const given = await page.request.post('/api/test/grant', { data: { planetId: home, resource, tons: 60 } });
    expect(given.ok()).toBe(true);
  }
  const vessel = await selectFleetShip(page, (s) => s.hullCategory === 'cargo');
  const read = async () =>
    ((await (await page.request.get('/api/fleet')).json()) as { ships: FlightView[] }).ships.find((s) => s.id === vessel.id)!;
  await installRigViaPipeline(page, home, vessel.id, 'jump_primer');
  expect((await page.request.post(`/api/ships/${vessel.id}/refuel`, { data: {} })).ok()).toBe(true);

  await selectFleetShip(page, (s) => s.id === vessel.id);
  const panel = page.getByRole('complementary', { name: 'First hauler' });
  const gear = panel.getByRole('region', { name: /Active gear — jump primer/ });
  await openTab(page, 'Systems');
  await gear.getByLabel(/Duration \(game-hours\)/).fill('24');
  await gear.getByRole('button', { name: 'Start process and hold the ship' }).click();
  await confirmSpend(page);
  await expect(gear.getByText(/Jump boost left/)).toBeVisible({ timeout: 90_000 });
  const until = (await read()).conversions.jump_primer!.boostUntilMs!;
  const left = await gear.getByText(/Jump boost left/).innerText();
  await expect(gear.getByText(/Jump boost left/)).not.toHaveText(left);
  await page.screenshot({ path: info.outputPath('boost-left.png') });

  // Three game days of boost cover at most 108 pc. The rest runs at ordinary speed.
  const { x, y } = await read();
  const sent = await page.request.post(`/api/ships/${vessel.id}/move`, { data: { x: x + 120, y, from: { x, y } } });
  expect(sent.ok()).toBe(true);
  const { mission } = await read();
  const { payment } = mission!;
  const [departed, arrives] = [Date.parse(mission!.departedAt), Date.parse(mission!.arrivesAt)];
  expect(payment.bends).toHaveLength(1);
  const bend = payment.bends![0]!;
  expect(Math.abs(bend.atMs - until)).toBeLessThan(2);
  const fast = (bend.share * 120) / ((bend.atMs - departed) / DAY);
  const slow = ((1 - bend.share) * 120) / ((arrives - bend.atMs) / DAY);
  expect(fast / slow).toBeCloseTo((CONVERSIONS.jump_primer as BatchDef).charge!.boostSpeedMult, 2);

  // A new course before the end of the boost still announces both speeds.
  await selectFleetShip(page, (s) => s.id === vessel.id);
  await expect.poll(() => Date.now(), { timeout: 60_000 }).toBeGreaterThan(until - 10_000);
  await page.getByRole('button', { name: 'Change course', exact: true }).click();
  await page.getByLabel('Choose destination', { exact: true }).selectOption('body:' + home);
  const review = page.getByRole('dialog', { name: 'Review course' });
  const boost = review.getByText('Primer boost', { exact: true }).locator('+ dd');
  await expect(boost).toContainText(/ends after .+ pc out, then [\d.]+ pc\/day/);
  await page.screenshot({ path: info.outputPath('review-two-speeds.png') });
  // The row leaves with the boost while the ship keeps flying the same leg.
  await expect(boost).toHaveCount(0, { timeout: 20_000 });
  const line = legProgress(departed, arrives, Date.now(), payment.bends);
  const now = await read();
  expect(now.mission!.payment.id).toBe(payment.id);
  expect(now.conversions.jump_primer?.boostUntilMs ?? 0).toBeLessThan(Date.now());
  expect(Math.abs((now.x - x) / 120 - line)).toBeLessThan(0.05);

  await page.getByRole('button', { name: 'Launch', exact: true }).click();
  await expect(page.locator('.galaxy-notice')).toContainText('Course changed');
  expect((await read()).mission!.payment).not.toHaveProperty('bends');
  expect(errors).toEqual([]);
});
