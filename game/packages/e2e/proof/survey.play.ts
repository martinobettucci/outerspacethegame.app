/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @verifies docs/BACKLOG.md#O5-25 | docs/DESIGN_GUIDE.md §3.4.1 | docs/MANUAL_PLAN.md §10.129 */
/** @spec docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @verifies docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @verifies docs/BACKLOG.md#O6-20 | docs/OVERHAUL.md §O6.20 | docs/GAME_BOOK.md §9/14/19 | docs/FLIGHT.md §1–12 | docs/DAT.md §14 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
/** @spec docs/BACKLOG.md#O6-20 | docs/OVERHAUL.md §O6.20 | docs/GAME_BOOK.md §9/14/19 | docs/FLIGHT.md §1–12 | docs/DAT.md §14 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–O6.3 | docs/DAT.md §14 */
/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O2 | docs/DESIGN_SYSTEM_APP.md §14.9 | docs/GAME_BOOK.md §4 | docs/MANUAL_PLAN.md §4 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §13 | docs/DESIGN_GUIDE.md §8.1 | docs/GAME_BOOK.md §12 | docs/MANUAL_PLAN.md §4 */
/** @verifies docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.6–§14.7 | docs/OVERHAUL.md §O6.7 | docs/MANUAL_PLAN.md §6 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §12 | docs/DESIGN_GUIDE.md §8.1–8.4 | docs/OVERHAUL.md §O6.5 | docs/DAT.md §14 */
/** @verifies docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–8 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–3 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
/** @spec docs/BACKLOG.md#O5-43 | docs/DESIGN_SYSTEM_APP.md §14.191 */
/** @verifies docs/BACKLOG.md#O5-43 | docs/DESIGN_SYSTEM_APP.md §14.191 | docs/MANUAL_PLAN.md §10.169 */
/** @verifies docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.241 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { openTab } from './shipTabs';
import { confirmSpend } from './confirmUnlock';
import { blockOf, openBlock, worksOver } from '../tests/panelBlocks';

test.use({ viewport: { width: 1440, height: 900 } });

test('Raise a pad, inspect the probes, scoop and rendezvous to refuel a hauler', async ({
  page,
}, info) => {
  const failures: string[] = [];
  page.on('pageerror', (e) => failures.push(e.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().includes('401 (Unauthorized)'))
      failures.push(message.text());
  });
  const button = (name: string | RegExp, root: Page | Locator = page) =>
    root.getByRole('button', { name, exact: typeof name === 'string' });
  const key = (value: string) => page.keyboard.press(value);
  const wait = (ms: number) => page.waitForTimeout(ms);
  const shot = (name: string) =>
    page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92 });
  const enter = async (label: string, value: string) => {
    await page.getByLabel(label, { exact: true }).click();
    await key('Control+a');
    await page.keyboard.type(value);
  };

  await page.goto('/');
  test.setTimeout(620_000);
  await enter('E-mail', 'flight-2628@atg.local');
  await key('Tab');
  await page.keyboard.type('OrbitStage-47');
  await key('Enter');
  const nav = page.getByRole('navigation', { name: 'Main' });

  await expect(nav).toBeVisible();
  const fleet = page.getByRole('complementary', { name: 'Fleet roster' });
  const report = page.getByRole('region', { name: 'Hull inspection' });
  const order = page.getByRole('region', { name: 'Probe fuel order' });
  const rack = page.getByRole('region', { name: 'Survey operations' });
  const pad = button(/^Service pier 1/);
  const station = page.getByRole('region', { name: 'Building settings' });
  const activate = async () => {
    await expect(pad).toHaveCount(1, { timeout: 16000 });
    const pier = (await pad.boundingBox())!;
    await page.mouse.click(pier.x + pier.width / 2, pier.y + pier.height / 2);
    await expect(blockOf(station, 'probes')).toBeVisible();
  };
  const roster = async (n: number) => {
    await button(new RegExp('Survey probe ' + n), fleet).click();
    await expect(report).toHaveAttribute('data-hull-sprite', 'probe:none');
  };
  await expect(page.locator('.galaxy-label--owned').first()).toBeVisible();
  await nav.getByRole('group',{name:'Planets'}).getByRole('button').first().click();
  await page.getByTestId('planet-canvas').locator('canvas').waitFor();
  const card = page.getByRole('article', { name: /^probe pad · placeable/i });
  await card.hover({ position: { x: 16, y: 70 } });
  await wait(320);
  await button('Place', card).click();
  await confirmSpend(page);
  await page.mouse.move(2, 2);
  await expect(pad).toBeAttached({ timeout: 26000 });
  await expect(page.getByLabel('Active works')).toHaveCount(0, { timeout: 50000 });
  await activate();
  await shot('01-pier');
  for (const n of [2, 3]) {
    await openBlock(station, 'change');
    await button('Level up → L' + n, station).click();
    await confirmSpend(page);
    await expect(pad).toHaveAccessibleName(new RegExp(' L' + n), { timeout: 85000 });
    await worksOver(station, 126000);
    await shot('02-level-' + n);
  }
  // A pad starts what its level and its crew allow: give it the team it asks for.
  await openBlock(station, 'probes');
  await expect(station).toContainText('Level 3: 15 starts a game day, full staff.');
  // Every adult of this world is at work: the workshop stands its team down first.
  const shift = blockOf(station, 'shift');
  await key('Escape');
  await expect(station).toHaveCount(0);
  const workshop = (await button(/Tile \d+ — workshop L2/i).boundingBox())!;
  await page.mouse.click(workshop.x + workshop.width / 2, workshop.y + workshop.height / 2);
  await expect(station).toContainText(/workshop/i);
  await shift.getByRole('slider', { name: /^Crew/ }).click();
  await key('Home');
  await button('Apply', shift).click();
  await expect(button('Apply', shift)).toHaveAttribute('data-preview', 'false');
  await expect(shift.getByRole('spinbutton')).toHaveValue('0');
  await key('Escape');
  await expect(station).toHaveCount(0);
  await activate();
  await button(/^(Best crew|Take everyone)/, shift).click();
  await button('Apply', shift).click();
  // The starts of a day, in full: a team on its first day still gives them all.
  await expect(station.locator('.service-reading dd').last()).toHaveText('15');
  await shot('02b-crew');
  await openBlock(station, 'probes');
  await button('Open orbital chart').click();
  await expect(rack).toContainText('15 / 15 slots');

  for (const n of [1, 2, 3]) {
    await button('Probe level ' + n, rack).click();
    await expect(button('Build probe', rack)).toBeEnabled();
    await button('Build probe', rack).click();
    await confirmSpend(page);
    await expect(rack).toContainText(n + ' in orbit');
  }
  await expect(rack).toContainText('12 / 15 slots');
  const ready = page.getByRole('combobox', { name: 'Ready probe' });
  await expect(ready.locator('option:checked')).toContainText('Tanker');
  await ready.click();
  await key('Home');
  await key('Enter');
  await expect(ready.locator('option:checked')).toContainText('Scout');
  await button('Send probe', rack).click();
  await expect(page.locator('.galaxy-canvas canvas')).toBeFocused();
  await key('Escape');
  await expect(ready).toBeVisible();
  await ready.click();
  await key('End');
  await key('Enter');
  await expect(ready.locator('option:checked')).toContainText('Tanker');
  await wait(250);
  await shot('03-survey');

  await button('Fleet', nav).click();
  for (const n of [1, 2, 3]) {
    await roster(n);
    await wait(970);
    await shot('04-fold-' + n);
    await wait(3750);
    await button('Reset ship view', report).click();
    await wait(600);
    await shot('05-deployed-' + n);
  }
  await button('Command ship').click();
  await openTab(page, 'Systems');
  const first = button(/Use .+ later/, order).first();
  const original = await first.getAttribute('aria-label');
  await first.click();
  await button('Save fuel order', order).click();
  await expect(page.getByText('Probe fuel order saved.')).toBeVisible();
  await shot('06-order');
  await Promise.all([
    page.waitForEvent('load'),
    page.getByRole('link', { name: 'Reconnect to bridge' }).click(),
  ]);
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
  await expect(page.locator('.galaxy-label--owned').first()).toBeVisible();
  await button('Fleet', nav).click();
  await roster(3);
  await button('Command ship').click();
  await openTab(page, 'Systems');
  await expect(button(/Use .+ later/, order).nth(1)).toHaveAttribute('aria-label', original!);

  await button('Send ship').click();
  const star = page.locator('.galaxy-label[data-body=star]').first();
  await star.click();
  await expect(button('Launch')).toBeEnabled();
  await shot('07-course');
  await button('Launch').click();
  await expect(page.getByRole('region', { name: 'Active fleet operations' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Active fleet operations' })).toHaveCount(0, {
    timeout: 60000,
  });
  await openTab(page, 'Flight');
  await expect(page.getByText('Probe telescope', { exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Fuel', exact: true })).toContainText('-0.03');
  await shot('08-star');
  await openTab(page, 'Systems');
  await button(/Star scoop/).click();
  await expect(page.getByText(/Tank filled from starlight/)).toBeVisible();
  await wait(520);
  await shot('09-scoop');
  await button(/Star scoop/).click();
  await expect(page.getByRole('alertdialog')).toContainText('Tanks nearly full');
  await expect(button('Keep current fuel')).toBeFocused();
  await shot('09a-safety');
  await key('Escape');
  await expect(page.getByRole('alertdialog')).toHaveCount(0);

  const hauler = async () => {
    await button('Fleet', nav).click();
    await button(/First hauler/i, fleet).click();
    await button('Command ship').click();
    await openTab(page, 'Flight');
  };
  const ops = page.getByRole('region', { name: 'Active fleet operations' });
  const voyage = async () => {
    await button('Launch').click();
    await expect(ops).toBeVisible();
    await expect(ops).toHaveCount(0, { timeout: 195000 });
  };
  const gauge = page.getByRole('progressbar', { name: 'Fuel', exact: true });
  const tank = async () => Number(await gauge.getAttribute('aria-valuenow'));
  await hauler();
  await button('Send ship').click();
  await expect(page.locator('.galaxy-canvas canvas')).toBeFocused();
  await key('ArrowDown');
  await key('ArrowDown');
  await key('Enter');
  await expect(page.getByRole('dialog', { name: 'Review course' })).toContainText('Deep space');
  await expect(button('Launch')).toBeEnabled();
  await shot('10-hauler');
  await voyage();
  await wait(600);
  const rateText = await page.getByRole('region', { name: 'Fuel', exact: true }).innerText();
  const rate = Number(rateText.match(/-([\d.]+) u\/day/)?.[1]);
  // Use the lab's own time basis for the expected drain. The bridge never prints it.
  const speed = Number(process.env.TIME_SCALE ?? 1);
  expect(speed).toBeGreaterThan(0);
  expect(rate).toBe(0.2);
  const drainPerMs = (rate * speed) / 86_400_000;
  const before = await tank();
  const observedAt = Date.now();
  expect(before).toBeGreaterThan(0);
  expect(before).toBeLessThan(58);
  await shot('11-off-station');

  await button('Fleet', nav).click();
  await roster(3);
  await button('Command ship').click();
  await button('Send ship').click();
  const destination = page.getByRole('combobox', { name: 'Choose destination' });
  await expect(destination.locator('option').filter({ hasText: 'First hauler' })).toHaveCount(1);
  await destination.click();
  await key('End');
  await key('Enter');
  await expect(page.getByRole('dialog', { name: 'Review course' })).toContainText('First hauler');
  await expect(page.getByRole('dialog')).toContainText('Fixed coordinates');
  await shot('12-rendezvous');
  await voyage();
  await wait(500);
  await openTab(page, 'Systems');
  await shot('13-link');

  const panel = page.getByRole('region', { name: 'Tanker anchor (L3)' });
  const recipient = panel.getByRole('combobox', { name: 'Anchor to' });
  await recipient.click();
  await key('End');
  await key('Enter');
  await expect(recipient.locator('option:checked')).toContainText('First hauler');
  await expect(panel).toContainText('cold aboard');
  const lever = panel.getByRole('slider', { name: 'Transfer setting' });
  await button('Fit', panel).click();
  await expect(button('Anchor & transfer', panel)).toBeEnabled();
  await enter('Units', '95');
  await expect(button('Anchor & transfer', panel)).toBeDisabled();
  await enter('Units', '2.01');
  await key('Shift+Tab');
  await expect(lever).toBeFocused();
  await key('ArrowLeft');
  await expect(panel.getByLabel('Units', { exact: true })).toHaveValue('2');
  await wait(550);
  await shot('14-analog');
  const room = panel.locator('.probe-relay>div').filter({ hasText: 'Room' }).locator('b');
  const free = parseFloat(await room.innerText());
  const readingAt = Date.now();
  await button('Anchor & transfer', panel).click();
  await expect(page.locator('.galaxy-notice')).toContainText('2.00 u cold');
  await expect(recipient).toBeVisible({ timeout: 18000 });
  const delta = async () =>
    free - parseFloat(await room.innerText()) + (Date.now() - readingAt) * drainPerMs;
  // Each read can lag by one five-second fleet poll, plus rounding to hundredths.
  await expect.poll(async () => Math.abs((await delta()) - 2)).toBeLessThan(0.011 + drainPerMs * 5500);
  await shot('15-release');
  await hauler();
  const atEnd = await tank();
  const waitingCost = drainPerMs * (Date.now() - observedAt);
  console.log(JSON.stringify({ before, waitingCost, atEnd, delivered: atEnd - before + waitingCost }));
  expect(Math.abs(atEnd - before + waitingCost - 2)).toBeLessThan(0.001 + drainPerMs * 5500);
  await shot('16-complete');
  await expect(failures).toEqual([]);
});
