/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @verifies docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 */
/** @verifies docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 */
/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @verifies docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @verifies docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** Normal speed. Each title gets its own fresh seed with mineMoves.sql.
 * The player gives orders on the panel only. Read the listening meters
 * beside the isolated stereo take, including both stops and restarts. */
import { expect as assertion, test } from '@playwright/test';
import { GENERIC_MINE, type FoodId } from '@atg/shared';
import { visits } from '../../client/studies/yard/plantTargets';
import { noTeam } from '../../client/src/i18n/noTeam';
import { mineWords, siteName } from '../../client/src/i18n/genericMine';
import { productionParts, productionTools } from '../../client/src/i18n/productionTools';
import { button } from './channelSteps';
import { places } from './earGauge';
import { approach, plantFilm } from './plantFilm';
import { sectionPictures, selectPart } from './sectionPictures';
import { LANGUAGES, VIEWS } from './views';
import { wheelTo } from './wheelTo';

const expect = assertion.configure({ timeout: 20_000 });
const foods: FoodId[] = ['food_1', 'food_2', 'food_3'];
const running = (active: boolean) => active ? 'on' : 'off';

for (const [size, options] of VIEWS) for (const lang of LANGUAGES) {
  test(`From rock to truck and bed to tray · ${size} ${lang}`, async ({}, info) => {
    test.setTimeout(1_600_000);
    const fr = lang === 'fr', words = productionTools[lang];
    await plantFilm(info, 'production', size, lang, options, async page => {
      await expect.poll(async () => (await places(page)).filter(p => p.clip === 'farm' && p.power > 0).length).toBe(6);
      await expect.poll(async () => (await places(page)).filter(p => p.clip === 'mine' && p.power > 0).length).toBe(7);
    }, async ({ page, press, picture, hear, recorded, out, panel, monitor, marker, openPlot, closePanel, back, inspectSite }) => {
      const field = (plot: number) => visits[plot]!.recipe.startsWith('food_');
      const open = async (plot: number) => {
        const { level, recipe } = visits[plot]!;
        const label = siteName(lang, { key: field(plot) ? 'farm' : 'mine', recipe, works: null });
        await openPlot(plot, new RegExp(' — ' + label + ' ' + marker(level) + '$', 'i'));
      };
      const openMachinery = async (plot: number, tag: string, active = true, preserves = true) => {
        const { level, recipe } = visits[plot]!;
        const separator = recipe === GENERIC_MINE.recipe, farm = field(plot);
        const canvas = await inspectSite(level, active, tag);
        const name = separator ? mineWords[lang].separator : farm ? words.farm :
          /^extract:(hydrogen|oxygen|deuterium)$/.test(recipe) ? words.well : words.pit;
        await expect(canvas).toHaveAccessibleName(name);
        const beds = async () => (await places(page)).filter(p => p.clip === (farm ? 'farm' : 'mine'));
        await expect.poll(async () => (await beds()).length).toBe(farm ? level : 1);
        const reading = await hear(tag + '-machine', active ? 6000 : 2800);
        const points = await beds();
        const id = points[0]!.id.split('.')[0]!;
        const ids = !active ? [] : !farm ? [id] :
          foods.slice(0, level).filter(f => preserves || f !== 'food_2').map(food => id + '.' + food);
        expect(points.filter(p => p.power > 0).map(p => p.id).sort()).toEqual([...ids].sort());
        const heard = reading.sources.filter(s => s.clip === 'mine' || s.clip === 'farm');
        expect(heard.map(loop => loop.id).sort()).toEqual([...ids].sort());
        if (!preserves) expect(reading.sources.some(p => p.id.startsWith(id + '.food_2.'))).toBe(false);
        if (active) {
          recorded(reading, id, [separator ? 'separator' : farm ? 'irrigation' : name === words.well ? 'fan' : 'drill']);
          expect(reading.machines).toBeGreaterThan(-70);
          expect(reading.machines).toBeGreaterThan(reading.music);
          expect(reading.machines).toBeGreaterThan(reading.nature);
          expect(reading.loops.every(loop => loop.gain > 0)).toBe(true);
        } else {
          expect(reading.machines).toBeLessThan(-90);
          expect(reading.sources).toEqual([]);
        }
        return { canvas, id };
      };

      await picture('01-mixed-plots');
      const far = await hear('02-distant');
      const nearest = (await places(page)).filter(p => p.clip === 'mine' && p.power > 0)
        .sort((a,b) => Math.hypot(a.x,a.y) - Math.hypot(b.x,b.y))[0]!;
      await approach(page, nearest.id, press);
      const near = await hear('03-mine-close', 6000);
      expect(near.machines).toBeGreaterThan(near.music);
      expect(near.machines).toBeGreaterThan(near.nature);
      expect(near.machines).toBeGreaterThan(far.machines);
      expect(near.sources.find(v => v.id === nearest.id)!.gain)
        .toBeGreaterThan(far.sources.find(v => v.id === nearest.id)?.gain ?? 0);
      expect(near.sources.some(v => v.id.startsWith(nearest.id + '.'))).toBe(true);
      for (let i = 0; i < 8; i++) await press(out);

      const ids: string[] = [];
      for (const [plot, visit] of visits.entries()) {
        const { level, recipe, finger: [x,y,touch], list } = visit;
        const tag = '04-plot-' + (plot+1);
        await open(plot);
        const { canvas, id } = await openMachinery(plot, tag, plot !== 10);
        ids.push(id);
        await sectionPictures(monitor, press, info, tag + '-L' + level, lang);
        const glass = (await canvas.boundingBox())!;
        const position = { x: glass.width / 2 + x * glass.height, y: (.5 + y) * glass.height };
        if (size === 'phone') await canvas.tap({ position });
        else await canvas.click({ position });
        await expect(monitor.getByRole('status')).toContainText(words[touch][1]);
        await picture(tag + '-touched');
        await press(monitor.locator('.work-tool button'));
        const fitted = productionParts(field(plot) ? 'farm' : 'mine', level, recipe, foods.slice(0, level));
        await selectPart(monitor, press, size, lang, fitted.map(part => words[part][0]), words[list]);
        await picture(tag + '-chosen');
        await press(monitor.locator('.work-tool button'));
        // Record a full handoff even for the short teams on this starter.
        if (level === 3) {
          await press(button(monitor, fr ? 'Monter la caméra' : 'Raise camera'));
          await press(button(monitor, fr ? 'Tourner à gauche' : 'Turn left'));
          const turn = await hear(tag + '-handoff', plot === 2 ? 110_000 : plot === 6 ? 26_000 : 75_000);
          const parts = recorded(turn, id, plot === 2
            ? ['drill', 'cable', 'crusher', 'belt', 'slide', 'tyres', 'machine/tip']
            : plot === 5 ? ['compressor', 'fan', 'relief', 'slide', 'tyres', 'bottle', 'machine/coupling']
            : plot === 6 ? ['separator'] : ['irrigation', 'dose', 'shutter', 'tray', 'vent']);
          if (plot === 2) for (const suffix of ['slide0', 'slide1'])
            expect(parts.some(p => p.id === id + '.' + suffix), suffix).toBe(true);
          if (plot === 9) for (const food of foods)
            expect(parts.some(p => p.id.startsWith(id + '.' + food + '.')), food).toBe(true);
          await picture(tag + '-side');
        }
        await back();
        await closePanel();
      }

      // Stop and restart the two mines with their own controls. Listen in both views.
      for (const plot of [2, 6]) {
        await approach(page, ids[plot]!, press);
        await open(plot);
        const separator = plot === 6;
        const field = separator ? panel.getByRole('slider', { name: fr ? 'Régime' : 'Run at', exact: true })
          : panel.locator('.production-workforce input');
        const initial = await field.inputValue();
        expect(Number(initial)).toBeGreaterThan(0);
        if (separator) {
          expect(initial).toBe('100');
          await expect(panel.locator('.production-workforce, .crew-slider, [data-action="assign-crew"]')).toHaveCount(0);
        }
        for (const value of ['0', initial]) {
          const active = value !== '0', tag = (separator ? '05-separator-rate-' : '05-crew-') + running(active);
          await wheelTo(field);
          await press(field);
          if (separator) await page.keyboard.press(active ? 'End' : 'Home');
          else {
            await page.keyboard.press('Control+a');
            await page.keyboard.type(value);
          }
          await expect(field).toHaveValue(value);
          if (!active && !separator) await expect(panel.locator('.shift-forecast')).toContainText(noTeam[lang].stop);
          const apply = button(panel, fr ? 'Appliquer' : 'Apply');
          await expect(apply).toHaveAttribute('data-preview', 'true');
          await wheelTo(apply);
          await press(apply);
          await expect(apply).toHaveAttribute('data-preview', 'false');
          if (separator) {
            const alert = page.locator('.site-alarm[data-state="no-team"]').filter({ hasText: mineWords[lang].name });
            await expect(alert).toHaveCount(0);
            await expect(panel).not.toContainText(noTeam[lang].stop);
            const total = panel.locator('.mine-yield p b');
            await expect.poll(async () => parseFloat((await total.innerText()).replace(',', '.')))
              .toBe(active ? GENERIC_MINE.totalPerDay : 0);
            await wheelTo(total);
            await picture(tag + '-bins');
          }
          await closePanel();
          await expect.poll(async () => (await places(page)).some(p =>
            p.id === ids[plot] && (active ? p.power > 0 : p.power === 0))).toBe(true);
          // Opening a panel from the keyboard steps the camera back. Listen at the machine.
          await approach(page, ids[plot]!, press);
          const map = await hear(tag + '-plot');
          expect(map.sources.some(v => v.id === ids[plot])).toBe(active);
          expect(map.sources.some(v => v.id.startsWith(ids[plot]! + '.'))).toBe(active);
          await open(plot);
          expect((await openMachinery(plot, tag, active)).id).toBe(ids[plot]);
          await back();
        }
        await closePanel();
        for (let i = 0; i < 8; i++) await press(out);
      }

      // Each food keeps its own voice on the map and in Machinery. Check
      // the saved state on the panel before listening to the new mix.
      const farm = ids[9]!;
      await approach(page, farm + '.food_1', press);
      await open(9);
      for (const active of [false, true]) {
        const tag = '06-preserves-' + running(active);
        const lines = panel.getByTestId('farm-lines'), row = lines.locator('li[data-food="food_2"]');
        const toggle = row.locator('.farm-line__keys').getByRole('button').first();
        await wheelTo(toggle);
        await press(toggle);
        await expect(row).toHaveAttribute('data-tone', active ? 'success' : 'idle');
        await picture(tag + '-setting');
        await closePanel();
        await expect.poll(async () => (await places(page)).filter(p => p.clip === 'farm' && p.id.startsWith(farm + '.') && p.power > 0)
          .map(p => p.id).sort()).toEqual(foods.filter(f => active || f !== 'food_2').map(f => farm + '.' + f));
        // At low output on a phone all three motors can be heard while a
        // shutter is parked. Leave room for its next stroke and the tray.
        const map = await hear(tag + '-plot', active ? 24_000 : 6000);
        const heard = map.sources.filter(v => v.clip === 'farm' && v.id.startsWith(farm + '.')).map(v => v.id).sort();
        expect(map.sources.some(v => v.id.startsWith(farm + '.food_2.'))).toBe(active);
        expect(heard).toEqual(foods.filter(f => active || f !== 'food_2').map(f => farm + '.' + f));
        await open(9);
        const { id } = await openMachinery(9, tag, true, active);
        expect(id).toBe(farm);
        if (!active) {
          const beside = await hear(tag + '-beside-live-trays', 60_000);
          expect(beside.sources.some(v => v.id.includes('.food_2'))).toBe(false);
          for (const food of ['food_1', 'food_3']) recorded(beside, farm + '.' + food, ['shutter', 'tray']);
          await press(button(monitor, fr ? 'Arrêt sur image' : 'Still frame'));
          await expect(monitor).toHaveAttribute('data-motion', 'hold');
          const held = await hear(tag + '-hold');
          expect(held.machines).toBeGreaterThan(held.music);
          expect(held.machines).toBeGreaterThan(held.nature);
          expect(held.loops.filter(v => v.clip === 'farm').map(v => v.id).sort())
            .toEqual([farm + '.food_1', farm + '.food_3']);
          expect(held.sources.some(v => v.id.includes('.food_2'))).toBe(false);
          await press(button(monitor, fr ? 'Reprendre' : 'Resume'));
          await expect(monitor).toHaveAttribute('data-motion', 'live');
        }
        await back();
      }
      await closePanel();
      await picture('07-return');
    });
  });
}
