/** @spec docs/BACKLOG.md#O1-72 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.99 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §14.82 | docs/MANUAL_PLAN.md §10.81 */
/** @verifies docs/BACKLOG.md#O1-72 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.99 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §14.82 | docs/MANUAL_PLAN.md §10.81 */
/** Played from the home page. A new captain meets the dome of a world without buildings on three screens. A second one leaves Draxath, looks at the ruins, and settles it again. */
import { devices, expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import { wheelTo } from './wheelTo';
import { openTab } from './shipTabs';
import { confirmSpend } from './confirmUnlock';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
const words = {
  en: {
    mark: /^Settlement of .+: \d[\d,]*k residents$/, card: /^Settlement dome · /,
    desks: ['Population', 'Supplies', 'Government', 'Statistics'], close: 'Close the settlement card', codex: 'Codex', chapter: 'Population',
    dome: /shows a glass dome beside its plots/,
  },
  fr: {
    mark: /^Colonie de .+ : \d[\d\s\u202f]*k habitants$/, card: /^Dôme de la colonie · /,
    desks: ['Population', 'Réserves', 'Gouvernement', 'Statistiques'], close: 'Fermer la fiche de la colonie', codex: 'Codex', chapter: 'Anneau d’habitation',
    dome: /dôme de verre/,
  },
};

function bridge(page: Page, info: TestInfo) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const button = (name: string | RegExp, root: Page | Locator = page) =>
    root.getByRole('button', { name, exact: typeof name === 'string' });
  return {
    errors,
    button,
    nav: page.getByRole('navigation', { name: /^(Main|Navigation principale|Principale)$/ }),
    async shot(name: string) {
      await page.waitForTimeout(900);
      await page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92 });
    },
    /** Tab until the control holds focus, as a captain without a pointer would. */
    async reach(target: Locator) {
      for (let i = 0; i < 260; i++) {
        if (await target.evaluate((el) => el === document.activeElement)) return;
        await page.keyboard.press('Tab');
      }
      throw Error('Tab never reached ' + target);
    },
  };
}

for (const [name, lang, use] of [
  ['desktop-en', 'en', { viewport: { width: 1440, height: 900 } }],
  ['small-fr', 'fr', { viewport: { width: 1152, height: 720 } }],
  ['phone-en', 'en', phone],
  ['phone-fr', 'fr', phone],
] as const)
  test.describe(name, () => {
    test.use(use);
    test('meet the dome of a world without buildings', async ({ page }, info) => {
      test.setTimeout(200_000);
      const w = words[lang];
      const finger = name.startsWith('phone');
      const { button, shot, reach, nav, errors } = bridge(page, info);
      const press = (at: Locator) => (finger ? at.tap() : at.click());
      const write = async (label: string, value: string) => {
        await press(page.getByLabel(label, { exact: true }));
        await page.keyboard.type(value);
      };
      await page.goto('/');
      await press(button('No account? Awaken a new Sovereign'));
      await write('E-mail', `dome-${name}-${Date.now()}@atg.local`);
      await write('Password', 'Dome-' + Date.now() + '-glass');
      await write('Sovereign name', 'Alcyone');
      await press(button('Awaken'));
      await expect(page.locator('.galaxy-label[data-body=star] span').first()).toBeVisible({ timeout: 60_000 });
      if (lang === 'fr') {
        await press(button('Bridge settings'));
        await press(page.getByRole('radio', { name: 'Français', exact: true }));
        await page.keyboard.press('Escape');
      }
      await press(nav.getByRole('group', { name: /^(Planets|Planètes)$/ }).getByRole('button').first());
      await expect(page.getByTestId('planet-canvas').locator('canvas')).toBeVisible({ timeout: 60_000 });
      const mark = button(w.mark);
      await expect(mark).toBeVisible({ timeout: 30_000 });
      await shot('1-dome');

      // The dome itself takes the pointer, below its marker.
      const box = (await mark.boundingBox())!;
      const at = [box.x + box.width / 2, box.y + box.height * 3] as const;
      const picture = page.getByTestId('planet-canvas');
      const area = (await picture.boundingBox())!;
      if (finger) await picture.tap({ position: { x: at[0] - area.x, y: at[1] - area.y } });
      else await page.mouse.click(...at);
      const card = page.getByRole('complementary', { name: w.card });
      await expect(card).toBeVisible();
      await shot('2-card');
      for (const [i, desk] of (['population', 'supplies', 'government'] as const).entries()) {
        if (i) await press(mark);
        await press(button(w.desks[i]!, card));
        await expect(page.locator(`[data-desk=${desk}]`)).toBeInViewport();
        await expect(card).toHaveCount(0);
      }
      await shot('3-government');

      // Then the keyboard alone.
      await reach(mark);
      await shot('4-focus');
      await page.keyboard.press('Enter');
      await expect(card).toBeFocused();
      await reach(button(w.desks[3]!, card));
      await page.keyboard.press('Enter');
      await expect(page.getByRole('dialog')).toBeVisible();
      await shot('5-statistics');
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await reach(button(w.close, card));
      await page.keyboard.press('Enter');
      await expect(card).toHaveCount(0);
      await expect(mark).toBeFocused();

      await press(button(w.codex));
      await press(button(w.chapter).last());
      const page1 = page.getByText(w.dome).first();
      if (!finger) await wheelTo(page1);
      await expect(page1).toBeVisible();
      await shot('6-codex');
      expect(errors).toEqual([]);
    });
  });

/** Prepared by `prepareCareer.ts evacuation watch` on its own database, whose name starts with atg_dev_proof_orbital_. */
test('leave Draxath, look at its ruins and settle it again', async ({ page }, info) => {
  test.skip(process.env.ATG_DESERTED !== '1', 'Run on the evacuation career with ATG_DESERTED=1.');
  test.setTimeout(1_500_000);
  const { button, shot, reach, nav, errors } = bridge(page, info);
  const key = (value: string) => page.keyboard.press(value);
  const home = button(/Draxath/, nav);
  const aboard = page.getByRole('complementary', { name: 'Steel Dawn' });
  const cabin = aboard.getByRole('region', { name: 'Settlers' });
  const slider = cabin.getByRole('slider', { name: 'People to embark' });
  const command = async () => {
    await key('f');
    await button(/Steel Dawn/, page.getByRole('complementary', { name: 'Fleet roster' })).click();
    await button('Command ship').click();
    await openTab(aboard, 'Cabin');
    await expect(cabin).toBeVisible();
  };
  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).click();
  await page.keyboard.type('atlas-30476766@atg.local');
  await key('Tab');
  await page.keyboard.type('OrbitStage-47');
  await key('Enter');
  await expect(home).toBeVisible();
  await home.click();
  const mark = button(/^Settlement of Draxath: /);
  await expect(mark).toBeVisible({ timeout: 60_000 });
  await shot('1-inhabited');

  // The last departure needs a census without a partial resident. It comes every few days.
  const leave = button('Review departure', cabin);
  await expect(async () => {
    await key('Escape');
    await command();
    await expect(slider).toBeEnabled();
    await slider.click();
    await key('End');
    await expect(leave).toBeEnabled({ timeout: 1500 });
    await leave.click();
    await button('Abandon and embark').click({ timeout: 3000 });
    await expect(home).toHaveCount(0);
  }).toPass({ timeout: 900_000, intervals: [6_000] });
  await shot('2-embarked');
  await key('Escape');

  const plaque = page.getByRole('complementary', { name: 'Draxath' });
  await page.getByLabel('Galaxy contact index').click();
  await page.keyboard.type('Draxath');
  await key('Enter');
  await expect(plaque).toContainText('Wild world — colonizable');
  const look = button('Look at the ruins', plaque);
  await expect(look).toBeVisible({ timeout: 20_000 });
  await wheelTo(look);
  await shot('3-chart');
  await look.click();
  const ruin = button('Derelict dome on Draxath');
  await expect(ruin).toBeVisible({ timeout: 60_000 });
  await shot('4-ruins');
  const sign = (await ruin.boundingBox())!;
  await page.mouse.move(sign.x + sign.width / 2, sign.y + sign.height * 3);
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, -240);
  await shot('5-ruins-close');
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 240);
  await reach(ruin);
  await key('Enter');
  const note = page.getByRole('complementary', { name: 'Derelict dome · Draxath' });
  await expect(note).toContainText('nobody runs this world');
  await expect(note.getByRole('button')).toHaveCount(1);
  await shot('6-ruins-card');
  await key('Escape');
  await expect(ruin).toBeFocused();
  await button('Galaxy chart').click();

  await command();
  await openTab(aboard, 'Berth');
  const airborne = button('Undock', aboard);
  await wheelTo(airborne);
  await airborne.click();
  await openTab(aboard, 'Cabin');
  const settle = button('Colonize', cabin);
  await expect(settle).toBeVisible({ timeout: 20_000 });
  await wheelTo(settle);
  await settle.click();
  await confirmSpend(page);
  await shot('7-establishing');
  await expect(home).toBeVisible({ timeout: 400_000 });
  await home.click();
  await expect(mark).toBeVisible({ timeout: 60_000 });
  await expect(ruin).toHaveCount(0);
  await shot('8-settled-again');
  await mark.click();
  await expect(page.getByRole('complementary', { name: 'Settlement dome · Draxath' })).toBeVisible();
  await shot('9-affairs');
  expect(errors).toEqual([]);
});
