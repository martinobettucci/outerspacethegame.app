/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @verifies docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 | docs/DAT.md §14.142 | docs/MANUAL_PLAN.md §10.120 */
/** @verifies docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 | docs/DAT.md §14.142 | docs/MANUAL_PLAN.md §10.120 */
/** A waterworks is seen being built: four stages on the planet and in the
 * inspection, then a second level, then its demolition. A new Sovereign from the
 * home page, mouse only. The clock is chosen so that the first works last one
 * minute (TIME_SCALE=360). The second test reads the same works on a small desk
 * and on a phone held sideways, in both languages. */
import { expect, test, type Browser, type Page, type TestInfo } from '@playwright/test';
import { planetTechAvailability } from '@atg/shared';
import { awaken, VIEWS, type Lang } from './views';
import { confirmSpend, confirmUnlock } from './confirmUnlock';
import { openingReading } from './phoneReadings';
import { openBlock } from '../tests/panelBlocks';

const words = {
  en: {
    nav: 'Main', planets: 'Planets', unlock: 'Unlock', place: 'Place', inspect: 'Inspect site', back: 'Return to building',
    works: 'Progress of the works', raise: /^Level up → /, down: 'Demolish', water: /^water/i,
    stages: ['Groundworks', 'Structure', 'Semi-finished'], stands: 'Still standing',
  },
  fr: {
    nav: 'Navigation principale', planets: 'Planètes', unlock: 'Débloquer', place: 'Placer', inspect: 'Inspecter le site', back: 'Retour au bâtiment',
    works: 'Avancement des travaux', raise: /^Améliorer → /, down: 'Démolir', water: /^eau/i,
    stages: ['Terrassement', 'Structure', 'Semi-fini'], stands: 'Encore debout',
  },
};
const PLOT = 7;

/** The plans on offer come from the address alone: take a world that knows the
 * waterworks and can raise them. */
function address(tag: string): string {
  for (let i = 0; ; i++) {
    const email = `stages-${tag}-${Date.now()}-${i}@atg.local`;
    if ((planetTechAvailability('atg-dev-universe-0001:starter:' + email).maxLevel.get('waterworks') ?? 0) >= 2) return email;
  }
}

async function site(page: Page, info: TestInfo, name: string, lang: Lang) {
  const w = words[lang], errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await awaken(page, address(name), lang);
  await page.getByRole('navigation', { name: w.nav, exact: true })
    .getByRole('group', { name: w.planets, exact: true }).getByRole('button').first().click();
  const world = page.getByTestId('planet-canvas').locator('canvas');
  await expect(world).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(5000);

  const card = page.locator('.ls-card-dock article[data-plan="waterworks"]');
  const choose = async (action: string) => {
    await page.mouse.move(2, 2);
    await card.hover({ position: { x: 16, y: 70 } });
    await page.waitForTimeout(300);
    await card.getByRole('button', { name: action, exact: true }).click();
  };
  const plot = page.getByRole('button', { name: new RegExp('^\\S+ ' + PLOT + ' —') }).first();
  const press = async () => {
    const box = (await plot.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  };
  await choose(w.unlock);
  await confirmUnlock(page);
  await choose(w.place);
  await page.getByRole('dialog').getByRole('button', { name: w.water }).first().click();
  await plot.waitFor();
  await press();
  await confirmSpend(page);
  await expect(plot).toHaveAttribute('data-occupied', 'true', { timeout: 20_000 });

  const works = page.getByRole('region', { name: w.works });
  const monitor = page.locator('.work-monitor');
  const shot = (step: string) => page.screenshot({ path: info.outputPath(`${name}-${lang}-${step}.jpeg`), type: 'jpeg', quality: 92 });
  return {
    w, errors, world, works, monitor, plot, press, shot,
    stage: (n: number, timeout = 60_000) => expect(works.locator('strong')).toContainText(w.stages[n]!, { timeout }),
    look: async () => {
      await page.getByRole('button', { name: w.inspect, exact: true }).click();
      await expect(monitor.locator('.work-frame')).toHaveAttribute('data-signal', 'on', { timeout: 25_000 });
    },
    leave: () => monitor.getByRole('button', { name: w.back, exact: true }).click(),
  };
}

test('a waterworks rises on its plot and under the eye of the inspection, grows a level, then comes down', async ({ page }, info) => {
  test.setTimeout(900_000);
  const s = await site(page, info, 'wide', 'en');
  const planet = await s.world.elementHandle();
  await s.press();
  await s.stage(0);
  await page.waitForTimeout(1500);
  await s.shot('1-grounds-planet');

  // Inside the inspection, the next stage comes without a new connection.
  await s.look();
  const lens = await s.monitor.locator('canvas').elementHandle();
  await expect(s.monitor.locator('.work-duty strong')).toContainText('Groundworks');
  await page.waitForTimeout(1200);
  await s.shot('1-grounds-inspection');
  await s.monitor.getByRole('button', { name: 'Machinery', exact: true }).click();
  await page.waitForTimeout(700);
  await s.shot('1-grounds-stores');
  await s.monitor.getByRole('button', { name: 'Whole site', exact: true }).click();
  await expect(s.monitor.locator('.work-duty strong')).toContainText('Structure', { timeout: 30_000 });
  await page.waitForTimeout(400);
  await s.shot('2-structure-dust');
  await page.waitForTimeout(3000);
  await s.shot('2-structure-inspection');
  expect(await s.monitor.locator('canvas').evaluate((now, then) => now === then, lens)).toBe(true);
  await s.leave();
  await s.stage(1);
  await s.shot('2-structure-planet');
  await s.stage(2);
  await page.waitForTimeout(2500);
  await s.shot('3-semi-planet');
  await s.look();
  await page.waitForTimeout(1500);
  await s.shot('3-semi-inspection');
  await expect(s.monitor.locator('.work-duty strong')).not.toContainText('Semi-finished', { timeout: 60_000 });
  await page.waitForTimeout(2500);
  await s.shot('4-finished-inspection');
  await s.leave();
  await expect(s.works).toHaveCount(0);
  await page.waitForTimeout(1500);
  await s.shot('4-finished-planet');

  // The second level grows on a building that stays.
  await openBlock(page, 'change');
  await page.getByRole('button', { name: s.w.raise }).click();
  await confirmSpend(page);
  for (const [n, step] of ['grounds', 'structure', 'semi'].entries()) {
    await s.stage(n, 180_000);
    await page.waitForTimeout(2500);
    await s.shot(`5-level2-${step}-planet`);
    await s.look();
    await page.waitForTimeout(1500);
    await s.shot(`5-level2-${step}-inspection`);
    await s.leave();
  }
  await expect(s.works).toHaveCount(0, { timeout: 180_000 });
  await page.waitForTimeout(2500);
  await s.shot('5-level2-planet');

  // The demolition walks the same stages backwards.
  await openBlock(page, 'change');
  await page.getByRole('button', { name: s.w.down, exact: true }).click();
  await confirmSpend(page);
  // The order closes the settings. The plot opens them again.
  await expect(s.monitor).toHaveCount(0);
  await s.press();
  await expect(s.works).toContainText(s.w.stands, { timeout: 20_000 });
  for (const n of [2, 1, 0]) {
    await s.stage(n);
    await page.waitForTimeout(1800);
    await s.shot(`6-down-${n}-planet`);
    if (n === 1) {
      await s.look();
      await page.waitForTimeout(1200);
      await s.shot('6-down-1-inspection');
      await s.leave();
    }
  }
  await expect(s.plot).toHaveCount(0, { timeout: 60_000 });
  await page.waitForTimeout(1500);
  await s.shot('6-down-planet');
  expect(await s.world.evaluate((now, then) => now === then, planet), 'the colony was never loaded again').toBe(true);
  expect(s.errors).toEqual([]);
});

async function reading(browser: Browser, info: TestInfo, view: (typeof VIEWS)[number], lang: Lang) {
  const context = await browser.newContext({ ...view[1], baseURL: info.project.use.baseURL });
  const page = await context.newPage();
  const s = await site(page, info, view[0], lang);
  await s.press();
  for (const n of [0, 1, 2]) {
    await s.stage(n);
    if (n === 0) await openingReading(page, s.plot, String(PLOT).padStart(2, '0'));
    await page.waitForTimeout(1500);
    await s.shot(`${n + 1}-panel`);
    const box = (await s.works.boundingBox())!;
    const spill = await s.works.evaluate((el) => el.scrollWidth - el.clientWidth);
    expect.soft(spill, `${view[0]} ${lang}: the words of the stage fit their panel`).toBeLessThanOrEqual(0);
    expect.soft(box.x + box.width).toBeLessThanOrEqual(await page.evaluate(() => window.innerWidth));
    if (n === 1) {
      await s.look();
      await page.waitForTimeout(1200);
      await s.shot('2-inspection');
      await s.leave();
    }
  }
  expect(s.errors).toEqual([]);
  await context.close();
}

test('the stage reads on every desk and in both languages', async ({ browser }, info) => {
  test.setTimeout(600_000);
  const rounds = [[VIEWS[1], 'en'], [VIEWS[1], 'fr'], [VIEWS[2], 'en'], [VIEWS[2], 'fr'], [VIEWS[0], 'fr']] as const;
  for (const [view, lang] of rounds) await test.step(view[0] + ' ' + lang, () => reading(browser, info, view, lang));
});
