/** @verifies docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.241 */
/** @spec docs/BACKLOG.md#O2-36 | docs/FLIGHT.md §28 | docs/ANIMATION.md §15 | docs/DESIGN_SYSTEM_APP.md §14.78 | docs/MANUAL_PLAN.md §10.58 | docs/DAT.md §14.59 */
/** @verifies docs/BACKLOG.md#O2-36 | docs/FLIGHT.md §28 | docs/ANIMATION.md §15 | docs/DESIGN_SYSTEM_APP.md §14.78 | docs/MANUAL_PLAN.md §10.58 | docs/DAT.md §14.59 */
/** @spec docs/BACKLOG.md#O6-36 | docs/BACKLOG.md#O2-24 | docs/DAT.md §§14.16/14.51 | docs/GAME_BOOK.md §§6/22/27 | docs/DESIGN_GUIDE.md §9.3 | docs/FLIGHT.md §16 */
/** @verifies docs/BACKLOG.md#O6-36 | docs/BACKLOG.md#O2-24 | docs/DAT.md §§14.16/14.51 | docs/GAME_BOOK.md §§6/22/27 | docs/DESIGN_GUIDE.md §9.3 | docs/FLIGHT.md §16 */
/** @verifies docs/BACKLOG.md#O2-24 | docs/GAME_BOOK.md §6/22/27 | docs/DESIGN_GUIDE.md §9.3 | docs/FLIGHT.md §16/18 | docs/DAT.md §14.16/14.17 | docs/MANUAL_PLAN.md §5 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { STARGATE_EXIT_SCATTER_MAX_PC } from '@atg/shared';
import { openTab } from './shipTabs';
import { lostGateWorld } from '../../server/src/db/lostGateWorld';

// prepareCareer.ts gate lost, TIME_SCALE=1. Each visit consumes its sun.
// The career chooses its founding world: the names come from the same draw.
const { email, home, far: beyond, star: sunName } = lostGateWorld();
const small = process.env.ATG_SMALL_VIEW === '1';
const viewport = small ? { width: 1152, height: 720 } : { width: 1440, height: 900 };
test.use({
  viewport,
  video: { mode: 'on', size: viewport },
  contextOptions: {
    reducedMotion: small || process.env.ATG_REDUCED_MOTION === '1' ? 'reduce' : 'no-preference',
  },
});

test('Witness Starfall, read the one-way warning and take Daybreak into open space', async ({
  page,
}, info) => {
  test.setTimeout(600_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().includes('401 (Unauthorized)'))
      errors.push(message.text());
  });
  const button = (name: string | RegExp, root: Page | Locator = page) =>
    root.getByRole('button', { name, exact: typeof name === 'string' });
  // Allow the renderer to encode the frame without changing input deadlines.
  const shot = (name: string) =>
    page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 95, timeout: 60_000 });
  const nav = page.getByRole('navigation', { name: 'Main' });
  const index = page.getByLabel('Galaxy contact index');
  const helm = (name: string) => page.getByRole('complementary', { name, exact: true });
  const waitForSurvey = async () => {
    // The bridge can already list our planets while the chart is still
    // waiting for its survey. Give that receipt its own event budget.
    await expect(page.getByRole('main')).not.toHaveText(/^(Tuning station…|Loading…)$/, {
      timeout: 60_000,
    });
    await expect(index).toBeVisible({ timeout: 16_000 });
  };
  // Read names in the open menu. The list changes when the star and
  // collector disappear. Walk up from End without using game IDs.
  const choose = async (name: string, menu = index) => {
    await expect(menu).toContainText(name, { timeout: 16_000 });
    await menu.click();
    const labels = await menu.getByRole('option').allTextContents();
    const steps = labels
      .map((text) => text.trim())
      .reverse()
      .indexOf(name);
    expect(steps).toBeGreaterThanOrEqual(0);
    await page.keyboard.press('End');
    for (let i = 0; i < steps; i++) await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Enter');
    if (menu === index) await expect(helm(name)).toBeVisible({ timeout: 16_000 });
  };
  const position = async (readout: Locator) => {
    await expect(readout).toBeInViewport();
    const text = await readout.innerText();
    const pair = /([\d.]+) · ([\d.]+) pc/.exec(text);
    if (!pair) throw Error('Unreadable position: ' + text);
    return { x: Number(pair[1]), y: Number(pair[2]) };
  };

  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).click();
  await page.keyboard.press('Control+a');
  await page.keyboard.type(email);
  await page.keyboard.press('Tab');
  await page.keyboard.type('OrbitStage-47');
  await page.keyboard.press('Enter');
  await expect(button(new RegExp(home), nav)).toBeVisible({ timeout: 16_000 });
  await expect(button(new RegExp(beyond), nav)).toBeVisible();

  // Confirm the star is on the chart and record our colony before it is lost.
  await waitForSurvey();
  await expect(index).toContainText(sunName, { timeout: 16_000 });
  const star = button('Inspect ' + sunName);
  await expect(star).toBeVisible({ timeout: 16_000 });
  await choose(beyond);
  const far = helm(beyond);
  await expect(far.getByText('Your world', { exact: true })).toBeVisible();
  const origin = await position(far.locator('dd').filter({ hasText: /\d+ · \d+ pc/ }));
  await shot('01-colony');

  const traveller = helm('Daybreak');
  const passage = traveller.getByRole('region', { name: 'Available gates' });
  const readGate = async (control: Locator) => {
    await expect(control).toBeEnabled();
    // Centre the whole route on short screens before pointing to its exit.
    await passage.hover();
    await control.hover();
    await expect(passage.getByText('Exit within 15 pc', { exact: true })).toBeInViewport({ ratio: 1 });
  };
  await choose('Daybreak');
  await openTab(traveller, 'Berth');
  const link = button(`Traverse gate → ${beyond} · No toll`, passage);
  await readGate(link);
  await expect(passage).toContainText('Passage online');
  await expect(passage.locator('.gate-scatter')).toHaveCount(0);
  await shot('02-living-gate');
  const inspect = async (tag: string, oneWay: boolean) => {
    await button('Inspect gate', passage).click();
    const model = passage.getByRole('region', { name: 'Gate model' });
    const glass = model.getByRole('img', { name: /3D view of/ });
    await expect(glass).toBeVisible();
    if (oneWay) await expect(glass).toHaveAccessibleName(/One-way/);
    else await expect(glass).not.toHaveAccessibleName(/One-way/);
    await glass.click();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('-');
    await page.waitForTimeout(1150);
    await shot(tag);
    await page.keyboard.press('Home');
    await button('Close gate view', passage).click();
    await expect(model).toHaveCount(0);
  };
  await inspect('02b-living-ring', false);

  // The working distance protects the rig from heat only. Deliberately
  // keep it deployed after the flare and lose the hauler with the colony.
  await choose('First hauler');
  const collector = helm('First hauler');
  await openTab(collector, 'Systems');
  const meter = collector.getByRole('region', { name: 'Stellar collector' });
  const deploy = button(new RegExp('^Harvest ' + sunName), meter);
  await deploy.hover();
  await expect(meter).toContainText('STANDBY');
  await expect(meter).toContainText(`${sunName} · 5.00 pc`);
  await expect(meter).toContainText('FLARE');
  await expect(meter.getByText('Leave the blast radius to survive.')).toBeInViewport();
  await shot('03-flare');
  await deploy.click();
  await expect(meter).toContainText('INTAKE', { timeout: 15_000 });
  await expect(button('Stop harvest', meter)).toBeEnabled();
  await shot('04-harvest');
  await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText(`Starfall · ${sunName}`, { timeout: 60_000 });
  await shot('05-starfall');
  await expect(star).toHaveCount(0);
  await expect(button(new RegExp(beyond), nav)).toHaveCount(0);
  await expect(button(new RegExp(home), nav)).toBeVisible();

  await page.keyboard.press('d');
  await button('Reports').click();
  const history = page.getByRole('region', { name: 'Report history' });
  await expect(button(/Starfall/, history)).toHaveCount(1, { timeout: 20_000 });
  await button(/Starfall/, history).click();
  const detail = page.getByRole('region', { name: 'Event detail' });
  await expect(detail).toContainText('1 ship and 1 world lost to a supernova.');
  await shot('06-report');

  await button('Galaxy', nav).click();
  await waitForSurvey();
  await choose('Daybreak');
  await expect(index).not.toContainText('First hauler');
  await expect(traveller.getByText('at the dock', { exact: true })).toBeVisible();
  await expect(traveller.locator('.helm-signal')).toContainText(home);
  await openTab(traveller, 'Berth');
  const exit = button(
    `Traverse gate → Open space near ${beyond} · No toll · Far world lost, no gate back`,
    passage,
  );
  await readGate(exit);
  await expect(passage).toContainText('One-way exit · far world lost');
  await expect(exit.getByText(`Open space near ${beyond}`, { exact: true })).toBeInViewport({ ratio: 1 });
  await expect(exit.getByText('Far world lost · no gate back', { exact: true })).toBeInViewport({
    ratio: 1,
  });
  await shot('07-one-way');
  await inspect('07b-single-ring', true);
  const scope = passage.getByText(`Inspect scatter · Open space near ${beyond}`, { exact: true });
  await scope.click();
  const screen = passage.getByRole('region', { name: 'One-way jump' });
  await expect(screen).toContainText('No return gate at the far end');
  await expect(screen).toContainText(home);
  await expect(screen).toContainText(beyond);
  await expect(screen).toContainText(String(STARGATE_EXIT_SCATTER_MAX_PC));
  await screen.hover();
  await page.mouse.wheel(0, 130);
  await page.waitForTimeout(330);
  await expect(screen).toBeInViewport({ ratio: 0.98 });
  await shot('07c-scatter');
  await page.keyboard.press('Enter');
  await expect(screen).toBeHidden();
  await expect(exit).toBeEnabled();
  await exit.click();
  await expect(page.getByRole('status').and(page.locator(':not(.radar-announcement)'))).toContainText('Gate crossed — scattered off the fixed point.');
  await expect(traveller.getByText('idle', { exact: true })).toBeVisible();
  await expect(traveller.getByText('Deep space', { exact: true })).toBeVisible();
  await expect(traveller.getByRole('region', { name: 'Available gates', includeHidden: true })).toHaveCount(0);
  const instruments = await openTab(traveller, 'Flight');
  const landed = await position(
    instruments.getByText(/\d+\.\d+ · \d+\.\d+ pc/),
  );
  await shot('08-deep-space');

  // Use the ordinary course preview as a rangefinder, without launching.
  // The target and helm round to hundredths, the colony card to whole pc.
  await button('Send ship', traveller).click();
  await choose(beyond, page.getByLabel('Choose destination'));
  const review = page.getByRole('dialog', { name: 'Review course' });
  await expect(review).toContainText(beyond);
  const target = await position(review.locator('dd').filter({ hasText: /\d+\.\d+ · \d+\.\d+ pc/ }));
  expect(Math.abs(target.x - origin.x)).toBeLessThanOrEqual(0.51);
  expect(Math.abs(target.y - origin.y)).toBeLessThanOrEqual(0.51);
  const reading = review.locator('dt:text-is("Distance") + dd');
  await expect(reading).toHaveText(/^\d+\.\d+ pc$/);
  await expect(reading).toBeInViewport({ ratio: 1 });
  const distance = parseFloat(await reading.innerText());
  expect(distance).toBeLessThanOrEqual(STARGATE_EXIT_SCATTER_MAX_PC);
  expect(Math.abs(distance - Math.hypot(landed.x - target.x, landed.y - target.y))).toBeLessThan(0.02);
  await shot('09-distance');
  await button('Adjust course', review).click();
  await button('Cancel course · Esc').click();
  await expect(traveller.getByText('idle', { exact: true })).toBeVisible();
  await expect(traveller.getByText('Deep space', { exact: true })).toBeVisible();
  console.info(JSON.stringify({ colony: beyond, target, landed, displayedPc: distance }));
  expect(errors).toEqual([]);
});
