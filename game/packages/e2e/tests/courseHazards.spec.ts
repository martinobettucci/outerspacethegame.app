/** @verifies docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 | docs/FLIGHT.md §21 */
/** @verifies docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §8/21 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.5 | docs/MANUAL_PLAN.md §5 */
import { expect, test } from '@playwright/test';
import { engineTravel, GAME_DAY_SECONDS, HAZARD_RADIUS_PC, HULLS, HULL_WEAR_FRACTION_PER_DAY } from '@atg/shared';
import { registerSovereign, selectFleetShip } from './lib.js';

test('a live flare updates the open review, survives a cancellation and charges both sources on arrival', async ({ page }, info) => {
  test.slow();
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const home = await registerSovereign(page, 'cross-' + Date.now() + '@test.local', 'Port watch');
  const { timeScale } = await (await page.request.get('/api/me')).json();
  const sky = await (await page.request.get('/api/galaxy')).json();
  const origin = sky.bodies.find((b: { id: string }) => b.id === home);
  const sun = sky.bodies.find((b: { bodyType:string; x:number; y:number }) =>
    b.bodyType === 'star' && Math.abs(Math.hypot(b.x-origin.x,b.y-origin.y) - 40) < 0.001);
  expect(sun).toBeDefined();
  const ship = await selectFleetShip(page, s => s.name === 'First hauler');
  const read = async () => (await (await page.request.get('/api/fleet')).json()).ships
    .find((s: {id:string}) => s.id === ship.id);
  const initial = await read();
  await page.getByRole('button', { name: 'Send ship', exact: true }).click();
  const target = page.getByLabel('Choose destination');
  await target.selectOption('body:' + sun.id);
  const dialog = page.getByRole('dialog', { name: 'Review course' });
  const hazards = dialog.getByRole('region', { name: 'Known hazards' });
  await expect(hazards).toContainText(sun.name);
  await expect(hazards).not.toContainText('Flare');
  const flare = await page.request.post('/api/test/star-stock', { data: { starId: sun.id, stockU: 100 } });
  expect(flare.ok()).toBe(true);
  await expect(hazards).toContainText('Flare', { timeout: 15_000 });
  const rate = HULLS.cargo_s.armorHp * HULL_WEAR_FRACTION_PER_DAY;
  // The engine changes the wear of the climate field and the time in both zones.
  const engine = engineTravel('cargo', initial.engineType);
  const loss = rate * (sun.starFieldPc * engine.wear + HAZARD_RADIUS_PC) / (HULLS.cargo_s.speedPcPerDay * engine.speed);
  await expect(hazards).toContainText(loss.toFixed(2) + ' HP');
  await expect(hazards).not.toContainText(/stock|remaining fuel/i);
  await expect(dialog.getByRole('button', { name: 'Launch' })).toBeEnabled();
  const summary = hazards.locator('summary');
  await summary.focus();
  await page.keyboard.press('Enter');
  await expect(hazards.getByRole('list')).not.toBeVisible();
  await page.keyboard.press('Space');
  await expect(hazards.getByRole('list')).toBeVisible();
  await hazards.scrollIntoViewIfNeeded();
  expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('01-double-exposure.jpeg'), type:'jpeg', quality:93 });
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  expect(await read()).toMatchObject({ status:'docked', fuel:initial.fuel, hull:initial.hull });
  await target.selectOption('body:' + sun.id);
  await expect(hazards).toContainText('Flare');
  await dialog.getByRole('button', { name:'Launch' }).click();
  await expect.poll(async () => (await read()).status, {timeout:15_000}).toBe('transit');
  const moving = await read();
  expect(moving.status).toBe('transit');
  const arrives = Date.parse(moving.mission.arrivesAt);
  await expect.poll(async () => (await read()).status, { timeout: 50_000 }).toBe('hovering');
  // A poll after touchdown includes ongoing wear. Bound it by this
  // request's two wall times and the fleet gauge's tenth-HP rounding.
  const projected = (now: number) => initial.hull.hp - loss -
    Math.max(0, now - arrives) * timeScale / (GAME_DAY_SECONDS * 1000) * 2 * rate;
  const before = Date.now();
  const landed = await read();
  const after = Date.now();
  expect(landed.hull.hp).toBeGreaterThanOrEqual(projected(after) - 0.051);
  expect(landed.hull.hp).toBeLessThanOrEqual(projected(before) + 0.051);
  expect(landed.hull.wearPerDay).toBeCloseTo(2 * rate, 8);
  await expect(page.getByRole('region', {name:'Hull', exact:true})).toContainText('-'+(2*rate).toFixed(2)+' HP/day', {timeout:20_000});
  await page.screenshot({ path: info.outputPath('02-arrived.jpeg'), type:'jpeg', quality:93 });
  expect(errors).toEqual([]);
});
