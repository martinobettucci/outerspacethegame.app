/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.157 | docs/MANUAL_PLAN.md §10.134 */
/** @verifies docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.157 | docs/MANUAL_PLAN.md §10.134 */
/** @spec docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
/** @verifies docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
import { test, expect } from '@playwright/test';
import { button, shot } from './channelSteps';
import { collectClipping } from '../tests/clipping';

const compact = process.env.ATG_SMALL_VIEW === '1',
  fr = !compact;
test.use({ viewport: compact ? { width: 1152, height: 720 } : { width: 1440, height: 900 } });
test('Watch every site mechanism from the development teaching deck', async ({ page }, proof) => {
  test.setTimeout(780000);
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('/studies/yard/?lang=' + (fr ? 'fr' : 'en'));
  const cards = page.locator('.yard-room>div>button');
  const deck = page.locator('.yard-room');
  const desk = page.locator('.work-monitor');
  const surface = desk.locator('.work-frame');
  const pageTitle = fr ? 'École de prise de vue' : 'Site camera training';
  await expect(page.getByRole('heading', { name: pageTitle })).toBeVisible();
  await expect(cards).toHaveCount(32);
  const wait = (ms: number) => page.waitForTimeout(ms);
  async function pick(name: string, pos: number) {
    const field = deck.getByRole('combobox', { name });
    await field.click();
    await page.keyboard.press('Home');
    for (let n = 0; n < pos; n++) await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
  }
  async function picture(file: string) {
    await page.mouse.move(2, 2);
    await wait(970);
    await shot(page, proof, file);
    expect(await desk.evaluate(collectClipping)).toEqual([]);
  }
  await wait(1050);
  await shot(page, proof, 'index');
  const seen = new Set<string>();
  for (let i = 0; i < 33; i++) {
    // The last camera only exists at level three on natural ground.
    if (i === 32) {
      await pick(fr ? 'Niveau' : 'Level', 2);
      await expect(cards).toHaveCount(33);
    }
    const card = cards.nth(i);
    const title = (await card.locator('strong').innerText()).trim();
    const mechanism = (await card.locator('small').innerText()).trim();
    const n = String(i).padStart(2, '0');
    console.log(n, title, mechanism);
    await pick('Terrain', i === 28 ? 4 : i % 4);
    await pick(fr ? 'Niveau' : 'Level', i % 3);
    await pick(fr ? 'Activité' : 'Activity', i === 31 ? 0 : 4 - (i % 3));
    await card.click();
    await expect(surface).toHaveAttribute('data-signal', 'on', { timeout: 24000 });
    await expect(desk.getByRole('heading')).toContainText(title.split(' · ')[0]!);
    await wait(930);
    await picture('wide-' + n);
    await button(desk, fr ? 'Machines' : 'Machinery').click();
    await expect(desk.locator('.work-index')).toHaveText(mechanism);
    await picture('rig-' + n);
    seen.add(mechanism);
    await page.keyboard.press('Escape');
    await expect(desk).toHaveCount(0);
    await expect(card).toBeFocused();
    expect(errors).toEqual([]);
  }
  expect(seen.size).toBe(24);
});
