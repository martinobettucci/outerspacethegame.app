/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @verifies docs/BACKLOG.md#O1-92 */
import { expect as assertion, test, type Locator, type Page } from '@playwright/test';
import { t as en } from '../../client/src/i18n/en';
import { fr } from '../../client/src/i18n/fr';
import { fleetLabels } from '../../client/src/i18n/fleetLabels';
import { helmLabels } from '../../client/src/i18n/helmLabels';
import { bridgeLabels } from '../../client/src/i18n/bridgeLabels';
import { button } from './channelSteps';
import { places } from './earGauge';
import { approach, plantFilm } from './plantFilm';
import { openTab } from './shipTabs';
import { LANGUAGES, VIEWS, type Lang } from './views';

const expect = assertion.configure({ timeout: 30_000 });
type Press = (key: Locator) => Promise<void>;

/** The chart can still be pointing to the chosen destination. Pan from
 * the central glass in short steps to keep clear of the keys at its edge. */
async function approachFlight(page: Page, id: string, press: Press, lang: Lang) {
  const view = page.getByTestId('galaxy-canvas').locator('canvas').first();
  const closer = button(page.locator('.galaxy-zoom'), bridgeLabels[lang].zoomIn);
  const position = async () => (await places(page)).find(p => p.id === id);
  const centre = async () => {
    for (let i = 0; i < 8; i++) {
      const p = await position();
      if (!p) throw Error('Lost the freighter on the chart');
      if (Math.hypot(p.x, p.y) < .055) return;
      const box = (await view.boundingBox())!;
      const half = (n: number) => Math.max(-.55, Math.min(.55, n)) / 4;
      const x = box.x + box.width / 2, y = box.y + box.height / 2;
      const dx = half(p.x) * box.width, dy = half(p.y) * box.height;
      await page.mouse.move(x + dx, y + dy);
      await page.mouse.down();
      await page.mouse.move(x - dx, y - dy, { steps: 8 });
      await page.mouse.up();
      await page.waitForTimeout(360);
    }
  };
  await centre();
  for (let i = 0; i < 7; i++) {
    await press(closer);
    await page.waitForTimeout(190);
    if (i % 2 === 1) await centre();
  }
  await centre();
  await expect.poll(async () => {
    const p = await position();
    return p ? Math.hypot(p.x, p.y) : Infinity;
  }).toBeLessThan(.24);
}

for (const [size, options] of VIEWS) for (const lang of LANGUAGES) {
  test(`From the apron to open space · ${size} ${lang}`, async ({}, info) => {
    test.setTimeout(600_000);
    const french = lang === 'fr', words = french ? fr : en;
    const fleet = fleetLabels[lang], course = helmLabels[lang];
    const hauler = french ? 'Premier cargo' : 'First hauler';
    const portLabel = french ? /^Spatioport \d+ : 1 quai occupé sur / : /^Spaceport \d+: 1 of \d+ berths taken/;
    const groundLabel = french ? 'Commander Ancre souveraine · Au sol' : 'Command Sovereign anchor · On the ground';
    await plantFilm(info, 'hulls', size, lang, options, async page => {
      await expect(button(page, groundLabel)).toBeVisible();
      await expect(button(page, portLabel)).toHaveText(/^1\/\d+$/);
      for (const clip of ['personal', 'cargo_s'])
        await expect.poll(async () => (await places(page)).filter(p => p.clip === clip && p.power > 0).length).toBe(1);
    }, async ({ page, press, picture, hear, recorded, out, fits }) => {
      const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
      const here = await places(page);
      const anchor = here.find(p => p.clip === 'personal')!.id;
      const cargo = here.find(p => p.clip === 'cargo_s')!.id;
      expect(anchor).not.toBe(cargo);
      await picture('01-two-craft');
      await approach(page, anchor, press);
      recorded(await hear('02-ground', 6000), anchor, ['personal', 'vent']);
      for (let i = 0; i < 10; i++) await press(out);

      await approach(page, cargo, press);
      const berth = await hear('03-quay', 6000);
      recorded(berth, cargo, ['cargo_s', 'vent']);
      expect(berth.sources.some(s => s.id === cargo + '.thrust')).toBe(false);
      for (let i = 0; i < 10; i++) await press(out);
      await press(button(page, portLabel));
      const dock = page.getByRole('group', { name: french ? 'À quai' : 'At the dock', exact: true });
      const order = button(dock, (french ? 'Commander ' : 'Command ') + hauler + (french ? ' · À quai' : ' · At the dock'));
      await expect(order).toBeVisible();
      await picture('04-manifest');
      await press(order);
      const helm = page.getByRole('complementary', { name: hauler, exact: true });
      await openTab(helm, 'Flight', size === 'phone' ? { press: 'tap' } : {});
      await press(button(helm, words.galaxy.sendShip));
      await expect(page.getByTestId('galaxy-canvas').locator('canvas').first()).toBeFocused();
      for (let i = 0; i < (size === 'phone' ? 9 : 14); i++) await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      const review = page.getByRole('dialog', { name: course.reviewCourse });
      await expect(button(review, course.launch)).toBeEnabled();
      await picture('05-course');
      await press(button(review, course.launch));
      await expect(button(helm, fleet.changeCourse)).toBeVisible();
      await press(button(helm, fleet.closeShip));
      await expect(helm).toBeHidden();
      await expect.poll(async () => (await places(page)).some(p =>
        p.id === cargo + '.thrust' && p.clip === 'hot' && p.power > 0)).toBe(true);
      await approachFlight(page, cargo, press, lang);
      recorded(await hear('06-in-flight', 6500), cargo, ['cargo_s', 'hot']);

      await press(button(nav, /^(Fleet|Flotte)/));
      const roster = page.getByRole('complementary', { name: fleet.fleetRoster });
      await press(button(roster, new RegExp('^' + hauler, 'i')).first());
      const glass = page.locator('.atg-vessel-stage[data-hull-sprite="cargo:s"]');
      await expect(glass.locator('canvas')).toBeVisible();
      await expect(glass.locator('.drive-indicator span')).toHaveText(fleet.burnCruise);
      await fits(glass);
      recorded(await hear('07-inspection', 6000), cargo, ['cargo_s', 'hot', 'vent']);
      for (let i = 0; i < 4; i++) await press(button(glass, fleet.rotateRight));
      await press(button(glass, fleet.zoomIn));
      await expect(glass.locator('.drive-indicator span')).toHaveText(fleet.burnCruise);
      recorded(await hear('08-engine-side', 5000), cargo, ['cargo_s', 'hot']);
    });
  });
}
