/** @verifies docs/BACKLOG.md#O2-52 | docs/FLIGHT.md §20 | docs/MANUAL_PLAN.md §10.126 */
/** @verifies docs/BACKLOG.md#O2-25 | docs/FLIGHT.md §8/20 | docs/DESIGN_GUIDE.md §9.1 | docs/MANUAL_PLAN.md §5 */
import { test, expect } from '@playwright/test';
import { MIN_FLIGHT_PC, type FlightPayment, type FlightTurn } from '@atg/shared';
import { pickEmailByDna, registerSovereign, selectFleetShip } from './lib';

interface CourseView {
  id: string;
  status: string;
  x: number;
  y: number;
  mission: { payment: FlightPayment; originX: number; originY: number; destBodyId: string | null } | null;
}

test('Review follows the moving hull and rejects an old or fabricated course', async ({ page }, info) => {
  await page.setViewportSize({ width: 1152, height: 720 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  const home = await registerSovereign(page, 'manual-turn-' + Date.now() + '@test.local', 'Navigator');
  const vessel = await selectFleetShip(page, s => s.hullCategory === 'cargo');
  const read = async (): Promise<CourseView> => {
    const { ships } = await (await page.request.get('/api/fleet')).json() as { ships: CourseView[] };
    return ships.find(s => s.id === vessel.id)!;
  };
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const move = '/api/ships/' + vessel.id + '/move';
  const launch = async (data: unknown) => page.request.post(move, { data });
  const { x, y } = await read();
  const from = { x, y };
  const outbound = await launch({ x: x + 120, y, from });
  expect(outbound.ok()).toBe(true);
  await expect(button('Change course')).toBeVisible({ timeout: 15_000 });
  const first = (await read()).mission!.payment;
  expect(first.draws.length).toBeGreaterThan(0);
  expect(first).not.toHaveProperty('arcs');
  await button('Change course').click();
  const destination = page.getByLabel('Choose destination', { exact: true });
  await destination.selectOption('body:' + home);
  const review = page.getByRole('dialog', { name: 'Review course' });
  const turn = review.getByText('Turn position', { exact: true }).locator('+ dd');
  await expect(turn).toContainText('pc');
  const previous = await turn.innerText();
  await expect(turn).not.toHaveText(previous);
  await expect(review).toContainText('Not burned yet');
  await expect(review).toContainText('Powered range');
  await expect(button('Launch')).toBeEnabled();
  await expect(button('Launch')).toHaveClass(/chart-key--hot/);
  expect((await read()).mission!.payment.id).toBe(first.id);

  // A second console replaces the leg while this review is still open.
  const second = await launch({ x: x + 60, y: y + 30, legId: first.id });
  expect(second.ok()).toBe(true);
  const newLeg = (await read()).mission!.payment.id;
  expect(newLeg).not.toBe(first.id);
  await expect(button('Launch')).toBeDisabled({ timeout: 12_000 });
  await expect(review).toContainText('The course changed');
  await expect(button('Launch')).not.toHaveClass(/chart-key--hot/);
  await expect(button('Launch')).toHaveAccessibleDescription(/The course changed/);
  await page.screenshot({ path: info.outputPath('changed.png') });
  const stale = await launch({ bodyId: home, to: from, legId: first.id });
  expect(stale.ok()).toBe(false);
  expect((await stale.json()).error).toBe('not_available');
  expect((await launch({ x, y, from, legId: newLeg })).status()).toBe(400);
  expect((await launch({ x, y, legId: newLeg, returned: { cold: 100 } })).status()).toBe(400);
  expect((await read()).mission!.payment.id).toBe(newLeg);
  await page.keyboard.press('Escape');
  await expect(review).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(button('Change course')).toBeFocused();
  await button('Change course').click();
  await destination.selectOption('body:' + home);
  await expect(turn).toContainText('pc');
  await expect(button('Launch')).toBeEnabled();
  await page.screenshot({ path: info.outputPath('review.png') });
  const sent = page.waitForResponse(r => r.url().endsWith(move) && r.request().method() === 'POST');
  await button('Launch').click();
  const accepted = await sent;
  expect(accepted.ok()).toBe(true);
  expect(accepted.request().postDataJSON()).toEqual({ bodyId: home, to: from, legId: newLeg });
  const result = await accepted.json() as { turn: FlightTurn };
  expect(result.turn.x).toBeGreaterThan(x);
  expect(Object.values(result.turn.unburned).some(n => n > 0)).toBe(true);
  const after = await read();
  expect(after.mission).toMatchObject({ originX: result.turn.x, originY: result.turn.y, destBodyId: home });
  await expect(page.locator('.galaxy-notice')).toContainText('Course changed');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Codex' }).click();
  const manual = page.getByRole('dialog');
  await manual.getByRole('button', { name: 'Flight & settlement' }).click();
  const chapter = manual.getByRole('heading', { name: 'Change course in flight' });
  await expect(chapter).toBeVisible();
  await chapter.scrollIntoViewIfNeeded();
  await expect(manual).toContainText('Minimum ordinary flight distance · ' + MIN_FLIGHT_PC + ' pc');
  await page.screenshot({ path: info.outputPath('codex.png') });
  expect(errors).toEqual([]);
});

test('A probe can pay for its return with the unused part of its outbound burn', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const email = pickEmailByDna('probe-turn-' + Date.now(), av => (av.maxLevel.get('probe_pad') ?? 0) >= 1, 0);
  const planetId = await registerSovereign(page, email, 'Cartographer', 'Scientific');
  for (const [resource, tons] of Object.entries({ ore: 600, silicon: 300, fuel_cold: 100, fuel_hot: 100, fuel_gas: 100 })) {
    const supply = await page.request.post('/api/test/grant', { data: { planetId, resource, tons } });
    expect(supply.ok()).toBe(true);
  }
  const port = '/api/planets/' + planetId;
  const built = await page.request.post(port + '/build', {
    data: { building: 'probe_pad', tileIndex: null, recipe: null },
  });
  expect(built.ok()).toBe(true);
  const pad = (await built.json()).buildingId;
  await expect.poll(async () => {
    const { buildings } = await (await page.request.get(port)).json();
    return buildings.find((b: { id: string }) => b.id === pad)?.status;
  }, { timeout: 60_000 }).toBe('active');
  const ready = await page.request.post(port + '/probes', { data: { level: 1 } });
  expect(ready.ok()).toBe(true);
  const { probeId } = await ready.json();
  await selectFleetShip(page, s => s.id === probeId);
  const read = async () => {
    const { ships } = await (await page.request.get('/api/fleet')).json() as {
      ships: Array<CourseView & { fuelType: string; fuel: Record<string, number> }>;
    };
    return ships.find(s => s.id === probeId)!;
  };
  const origin = await read();
  const move = '/api/ships/' + probeId + '/move';
  const outbound = await page.request.post(move, { data: { x: origin.x + 330, y: origin.y } });
  expect(outbound.ok()).toBe(true);
  const enRoute = await read();
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await button('Change course').click();
  await page.getByLabel('Choose destination', { exact: true }).selectOption('body:' + planetId);
  const review = page.getByRole('dialog', { name: 'Review course' });
  await expect(review).toContainText('Turn position');
  await expect(review.getByText('Not burned yet').locator('+ dd')).toContainText(origin.fuelType);
  await expect(review.getByText('Crew endurance')).toHaveCount(0);
  const burn = review.getByText('Trip burn').locator('+ dd');
  await expect.poll(async () => parseFloat(await burn.innerText())).toBeGreaterThan(enRoute.mission!.payment.balance[origin.fuelType]!);
  await expect(button('Launch')).toBeEnabled();
  await page.screenshot({ path: info.outputPath('probe.png') });
  const response = page.waitForResponse(r => r.url().endsWith(move) && r.request().method() === 'POST');
  await button('Launch').click();
  const accepted = await response;
  expect(accepted.ok()).toBe(true);
  const { turn } = await accepted.json() as { turn: FlightTurn };
  expect(turn.unburned[origin.fuelType]).toBeGreaterThan(0);
  await expect.poll(async () => (await read()).status, { timeout: 45_000 }).toBe('hovering');
  expect((await read()).mission).toBeNull();
});
