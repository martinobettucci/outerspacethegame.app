/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O1-108 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-108 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @verifies docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O1-106 | docs/DESIGN_SYSTEM_APP.md §14.139 */
/** @verifies docs/DESIGN_SYSTEM_APP.md §14.151.1 | docs/MOVEMENTS.md §§30–31 | docs/MANUAL_PLAN.md §10.125.1 */
/** Local weather power career, TIME_SCALE=4. Three pairs and a free hand.
 * Each visit leaves the machines running for the next language. */
import { expect, test, type Locator } from '@playwright/test';
import { BUILDINGS, GENERATOR_CELLS, GENERATOR_KEYS, levelMark, resourceName, term, UNIT_UPKEEP_CELLS_PER_DAY, type GeneratorKey } from '@atg/shared';
import { collectClipping } from '../tests/clipping';
import { powerMachines } from '../../client/src/i18n/powerLabels';
import { generatorParts, generatorTools } from '../../client/src/i18n/generatorTools';
import { generatorVisit } from '../../client/studies/yard/generatorTargets';
import { button, shot } from './channelSteps';
import { sectionPictures, selectPart } from './sectionPictures';
import { LANGUAGES, VIEWS } from './views';
import { blockOf, openBlock } from '../tests/panelBlocks';

const worlds = [[10, 1], [90, 2], [50, 3], [25, 0]] as const;
const value = (text: string) => Number(text.trim().replace(',', '.'));

/** The visible values are rounded to the nearest thousandth. */
async function read(row: Locator, level: number) {
  await expect(row).toHaveCount(3);
  const [now, average, units] = (await row.allTextContents()).map(value);
  for (const rate of [now, average]) {
    expect(rate).toBeGreaterThan(0);
    expect(rate).toBeLessThanOrEqual(GENERATOR_CELLS[level - 1]!);
  }
  expect(units).toBeCloseTo(average! / UNIT_UPKEEP_CELLS_PER_DAY, 2);
  return average!;
}

for (const [view, options] of VIEWS) test.describe(view + ' power', () => {
  test.use(options);
  const press = (key: Locator) => view === 'phone' ? key.tap() : key.click();
  for (const lang of LANGUAGES) for (const [percent, level] of worlds) {
    test(lang + ' reads fuel cells under ' + percent + '% daylight', async ({ page }, info) => {
      test.setTimeout(300_000);
      const fr = lang === 'fr', tag = [view, lang, percent].join('-') + '-';
      const errors: string[] = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto('/');
      await press(page.getByLabel('E-mail', { exact: true }));
      await page.keyboard.type('weather-' + percent + '@atg.local');
      await page.keyboard.press('Tab');
      await page.keyboard.type('OrbitStage-47');
      await page.keyboard.press('Enter');
      const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
      await expect(nav).toBeVisible({ timeout: 60_000 });
      await press(page.getByRole('button', { name: /^(Bridge settings|Réglages de passerelle)$/ }));
      await press(page.getByRole('radio', { name: fr ? 'Français' : 'English', exact: true }));
      await expect(nav).toHaveAccessibleName(fr ? 'Navigation principale' : 'Main');
      await page.keyboard.press('Escape');
      await press(nav.getByRole('group', { name: fr ? 'Planètes' : 'Planets', exact: true }).getByRole('button').first());
      await expect(page.getByTestId('planet-canvas')).toHaveAttribute('data-surface', 'geology', { timeout: 60_000 });
      const sky = page.getByRole('button', { name: fr ? /^Heure locale .*Ouvrir le bulletin météo/ : /^Local hour .*Open the weather bulletin/ });
      await expect(sky).toBeVisible({ timeout: 30_000 });
      await shot(page, info, tag + 'world');

      // Read the actual bill from each order and cancel it. The next visit
      // must find the same two plots or the same pair at the same levels.
      const quote = async (key: GeneratorKey, target: 1 | 2 | 3) => {
        const review = page.getByTestId('spend-review');
        await expect(review).toBeVisible();
        const bill = review.locator('.unlock-bill li');
        const def = BUILDINGS[key];
        const price = target === 1 ? def.placementCost : def.levelUpCost[target - 2]!;
        await expect(bill).toHaveCount(Object.keys(price).length);
        for (const [material, cost] of Object.entries(price)) {
          const line = bill.filter({ hasText: resourceName(lang, material) });
          await expect(line.locator('strong')).toHaveText(String(cost) + ' T');
        }
        // A placement shows the table of the building, its three levels; a
        // level review compares the two levels it goes between.
        const peaks = review.locator(target === 1 ? '.about-levels tr' : '.level-table tr').filter({
          hasText: fr ? 'Piles par jour à pleine puissance' : 'Fuel cells a day at full output',
        }).locator('td');
        await expect(peaks).toHaveCount(target === 1 ? GENERATOR_CELLS.length : 2);
        expect((await peaks.allTextContents()).map(value))
          .toEqual(target === 1 ? [...GENERATOR_CELLS] : GENERATOR_CELLS.slice(target - 2, target));
        await shot(page, info, tag + key + '-order');
        await page.keyboard.press('Escape');
        await expect(review).toHaveCount(0);
      };

      if (!level) {
        const hand = page.locator('.ls-card-dock article[data-plan]');
        for (const key of GENERATOR_KEYS) {
          const card = page.locator('.ls-card-dock article[data-plan="' + key + '"]');
          await expect(card).toHaveAttribute('data-state', 'placeable');
          await hand.first().press('Home');
          for (let n = 0, count = await hand.count(); n < count && await card.getAttribute('data-spread') !== 'true'; n++)
            await page.keyboard.press('ArrowRight');
          await expect(card).toHaveAttribute('data-spread', 'true');
          await expect(card.locator('.ls-card-single')).toHaveText(fr ? 'Un seul par planète' : 'One per planet');
          const place = card.getByRole('button', { name: fr ? 'Placer' : 'Place', exact: true });
          await expect(place).toBeInViewport({ ratio: .95 });
          await read(card.locator('[data-preview-power] dd'), 1);
          expect(await card.evaluate(collectClipping)).toEqual([]);
          await shot(page, info, tag + key + '-hand');
          await expect(place).toHaveAccessibleDescription(fr ? /actuel|moyenne/i : /now|average/i);
          await press(place);
          await expect(place).toHaveAttribute('aria-pressed', 'true');
          const plots = page.getByRole('button', { name: fr ? /^Case \d+ — construire / : /^Tile \d+ — build / });
          await plots.first().press('Enter');
          await quote(key, 1);
          if (await card.getAttribute('data-selected') === 'true') await card.press('Enter');
          await expect(card).toHaveAttribute('data-selected', 'false');
        }
        await press(page.locator('.planet-tech-trigger'));
        const tree = page.locator('.tech-tree-map');
        for (const key of GENERATOR_KEYS) {
          const name = new RegExp('^' + term(lang, key), 'i');
          const node = tree.getByRole('button', { name });
          await expect(node).toHaveAttribute('data-state', 'unlocked');
          await press(node);
          await expect(page.locator('.tech-dossier h3')).toHaveText(name);
          await expect(page.locator('.tech-dossier__facts').first()).toContainText(levelMark(lang, 3));
          await shot(page, info, tag + key + '-technology');
        }
        await page.keyboard.press('Escape');
        expect(errors).toEqual([]);
        return;
      }

      await press(sky);
      const panel = page.getByRole('dialog', { name: fr ? 'Bulletin météo' : 'Weather bulletin', exact: true });
      const spells = panel.locator('.sky-spells li');
      await expect(panel.locator('.sky-spell-rate').first()).toBeVisible({ timeout: 20_000 });
      expect(await spells.count()).toBeGreaterThan(1);
      for (const key of GENERATOR_KEYS) {
        const rates = spells.locator('[data-output="' + key + '"] b');
        await expect(rates).toHaveCount(await spells.count());
        if (key === 'wind_turbine') {
          const winds = spells.locator('.sky-spell-rate small');
          await expect(winds).toHaveCount(await spells.count());
          for (const speed of await winds.allTextContents()) expect(speed).toMatch(fr ? /^Vent à .*%/ : /^Wind at .*%/);
        }
        for (const rate of (await rates.allTextContents()).map(value)) {
          expect(rate).toBeGreaterThan(0);
          expect(rate).toBeLessThanOrEqual(GENERATOR_CELLS[level - 1]!);
        }
      }
      await shot(page, info, tag + 'bulletin');
      await expect(panel.getByRole('button', { name: /^Codex/ })).toBeFocused();
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      await expect(panel.locator('.hw-window__glass')).toBeFocused();
      await page.keyboard.press('End');
      await expect(spells.last()).toBeInViewport();
      expect(await panel.evaluate(collectClipping)).toEqual([]);
      await shot(page, info, tag + 'wind');
      await page.keyboard.press('Escape');
      await expect(panel).toHaveCount(0);

      const site = page.getByRole('region', { name: fr ? 'Réglages du bâtiment' : 'Building settings' });
      for (const key of GENERATOR_KEYS) {
        const name = term(lang, key) + ' ' + levelMark(lang, level);
        const tile = new RegExp('^' + (fr ? 'Case' : 'Tile') + ' \\d+ — ' + name, 'i');
        await page.getByRole('button', { name: tile }).press('Enter');
        const machine = blockOf(site, 'power').filter({ has: page.locator('[data-generator="' + key + '"]') });
        const rows = machine.locator('tr[data-output]');
        await expect(rows).toHaveCount(level === 3 ? 1 : 2);
        const current = rows.first().locator('td');
        const average = await read(current, level);
        if (level < 3) expect(await read(rows.last().locator('td'), level + 1)).toBeGreaterThan(average);
        // Only what holds the machine back is written: a full share of sun says nothing.
        if (key === 'solar_field' && percent === 10) await expect(machine).toContainText(/40\s*%/);
        await expect(machine).not.toContainText(/100\s*%/);
        await expect(blockOf(site, 'shift')).toHaveCount(0);
        const manual = machine.getByRole('button', { name: /^Codex/ });
        await manual.press('Tab');
        await expect(machine.getByRole('button', { name: fr ? 'Arrêter' : 'Stop', exact: true })).toBeFocused();
        expect(await machine.evaluate(collectClipping)).toEqual([]);
        await shot(page, info, tag + key + '-rates');
        await press(manual);
        const passage = page.locator('[data-passage=power]');
        await expect(passage).toBeInViewport({ timeout: 20_000 });
        await expect(passage).toHaveText(fr ? 'Des piles grâce au soleil et au vent' : 'Fuel cells from sun and wind');
        await shot(page, info, tag + key + '-guide');
        await page.keyboard.press('Escape');
        await expect(manual).toBeFocused();

        await press(site.getByRole('button', { name: fr ? 'Inspecter le site' : 'Inspect site' }));
        const monitor = page.locator('.work-monitor[role=dialog]');
        await expect(monitor.locator('.work-frame')).toHaveAttribute('data-signal', 'on', { timeout: 60_000 });
        await expect(monitor.locator('.work-duty[data-on=true]')).toContainText(fr ? 'piles/jour' : 'cells/day');
        await shot(page, info, tag + key + '-whole');
        await press(monitor.getByRole('button', { name: fr ? 'Machines' : 'Machinery', exact: true }));
        const caption = powerMachines[key === 'solar_field' ? 'sunTracker' : 'windRotor'][fr ? 1 : 0];
        await expect(monitor.locator('.work-index')).toHaveText(caption);
        const canvas = monitor.locator('.work-frame canvas');
        await expect(canvas).toHaveAccessibleName(caption);
        const label = tag + key + '-L' + level;
        await sectionPictures(monitor, press, info, label, lang);
        const words = generatorTools[lang], dismiss = monitor.locator('.work-tool button');
        const { finger: [x, y, touch], list } = generatorVisit(key, level);
        const glass = (await canvas.boundingBox())!;
        const position = { x: glass.width / 2 + x * glass.height, y: (.5 + y) * glass.height };
        if (view === 'phone') await canvas.tap({ position });
        else await canvas.click({ position });
        await expect(monitor.getByRole('status')).toContainText(words[touch][1]);
        await shot(page, info, label + '-touched');
        await press(dismiss);
        const names = generatorParts(key, level)!.map(id => words[id][0]);
        await selectPart(monitor, press, view, lang, names, words[list]);
        await shot(page, info, label + '-chosen');
        await press(dismiss);
        const still = monitor.locator('.work-shutter');
        await press(still);
        await expect(still).toHaveAttribute('aria-pressed', 'true');
        expect(await monitor.evaluate(collectClipping)).toEqual([]);
        await shot(page, info, tag + key + '-still');
        await press(still);
        await expect(still).toHaveAttribute('aria-pressed', 'false');
        await page.keyboard.press('Escape');
        await expect(monitor).toHaveCount(0);

        await press(machine.getByRole('button', { name: fr ? 'Arrêter' : 'Stop', exact: true }));
        await expect(current).toHaveText(['0', '0', '0']);
        await expect(machine.getByRole('status')).toContainText(fr ? 'arrêté' : 'stopped');
        await shot(page, info, tag + key + '-off');
        await press(button(site, fr ? 'Inspecter le site' : 'Inspect site'));
        await expect(monitor.locator('.work-frame')).toHaveAttribute('data-signal', 'on', { timeout: 60_000 });
        await expect(monitor.locator('.work-duty')).toHaveAttribute('data-on', 'false');
        await press(button(monitor, fr ? 'Machines' : 'Machinery'));
        await expect(canvas).toHaveAccessibleName(caption);
        await page.waitForTimeout(650);
        await shot(page, info, label + '-braked');
        await page.keyboard.press('Escape');
        await expect(monitor).toHaveCount(0);
        await press(machine.getByRole('button', { name: fr ? 'Redémarrer' : 'Start', exact: true }));
        await expect(machine.getByRole('status')).toHaveCount(0);
        await read(current, level);
        if (level < 3) {
          await press((await openBlock(site, 'change', press)).locator('[data-room-desk=level]'));
          await quote(key, level === 1 ? 2 : 3);
          await expect(machine).toBeVisible();
        }
        await page.keyboard.press('Escape');
        await expect(site).toHaveCount(0);
      }

      const title = fr ? 'Bilan planétaire' : 'Planet stats';
      await press(page.getByRole('button', { name: title, exact: true }));
      const stats = page.getByRole('dialog', { name: title, exact: true });
      await press(stats.getByRole('tab', { name: fr ? 'Industrie' : 'Industry', exact: true }));
      for (const key of GENERATOR_KEYS) {
        const row = stats.locator('[data-site][data-building="' + key + '"]');
        await expect(row).toHaveCount(1);
        await expect(row.locator('.industry-gives')).toContainText(new RegExp(resourceName(lang, 'fuel_cells') + '.*[1-9]', 'i'));
        await expect(row.locator('.industry-level b')).toHaveText(/^\d+\s*%$/);
      }
      await shot(page, info, tag + 'industry');
      await press(stats.getByRole('tab', { name: fr ? 'Ressources' : 'Resources', exact: true }));
      const fuel = stats.locator('li[data-resource=fuel_cells]');
      await press(fuel.locator('.ledger-row'));
      const lines = fuel.getByTestId('resource-breakdown').locator('[data-source=building]');
      for (const key of GENERATOR_KEYS)
        await expect(lines.filter({ hasText: new RegExp(term(lang, key) + ' ' + levelMark(lang, level), 'i') })).toHaveCount(1);
      await shot(page, info, tag + 'ledger');
      await page.keyboard.press('Escape');
      await expect(stats).toHaveCount(0);
      expect(errors).toEqual([]);
    });
  }
});
