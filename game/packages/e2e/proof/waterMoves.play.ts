/** @spec docs/BACKLOG.md#O5-38 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 */
/** @verifies docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 */
/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @verifies docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @verifies docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
/** @spec docs/BACKLOG.md#O5-43 | docs/DESIGN_SYSTEM_APP.md §14.191 */
/** @verifies docs/BACKLOG.md#O5-43 | docs/DESIGN_SYSTEM_APP.md §14.191 | docs/MANUAL_PLAN.md §10.169 */
/** Each title starts on its own seeded proof database with waterMoves.sql.
 * The clock runs at normal speed. The only orders are made on screen. */
import { test, expect as assertion, type Page } from '@playwright/test';
import { crewSliderWords } from '../../client/src/i18n/crewSlider';
import { waterParts, waterPlant } from '../../client/src/i18n/waterPlant';
import { button } from './channelSteps';
import { places, type Gauge } from './earGauge';
import { approach, plantFilm } from './plantFilm';
import { sectionPictures, selectPart } from './sectionPictures';
import { LANGUAGES, VIEWS } from './views';
import { wheelTo } from './wheelTo';

const expect = assertion.configure({ timeout: 20_000 });
const stations = async (page: Page) => (await places(page)).filter(p => p.clip === 'waterworks');

for (const [size, options] of VIEWS) for (const lang of LANGUAGES) {
  test(`Water from the channel to the tanker · ${size} ${lang}`, async ({}, info) => {
    test.setTimeout(600_000);
    const fr = lang === 'fr', words = waterPlant[lang];
    await plantFilm(info, 'water', size, lang, options, async page => {
      await expect.poll(async () => (await stations(page)).filter(p => p.power > 0).length).toBe(3);
    }, async ({ page, press, picture, hear, recorded, out, panel, monitor, marker, openPlot, closePanel, back, inspectSite }) => {
      await picture('01-colony');
      for (let i = 0; i < 4; i++) await press(out);
      const far = await hear('02-far');
      const closest = (await stations(page)).sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))[0]!;
      await approach(page, closest.id, press);
      const near = await hear('03-close', 6000);
      const gain = (reading: Gauge) => reading.loops.find(voice => voice.id === closest.id)?.gain ?? 0;
      expect(gain(near)).toBeGreaterThan(gain(far));
      expect(near.sources.some(v => v.id.startsWith(closest.id + '.'))).toBe(true);
      expect(near.machines).toBeGreaterThan(near.music);
      expect(near.machines).toBeGreaterThan(near.nature);
      expect(near.machines).toBeGreaterThan(far.machines);
      for (let i = 0; i < 7; i++) await press(out);

      const open = (level: number) =>
        openPlot(level - 1, new RegExp(' — (station de pompage|waterworks) ' + marker(level), 'i'));
      const look = async (level: number, tag: string, active: boolean) => {
        await inspectSite(level, active, tag, tag === '04-level-3' ? async () => {
          // The operator, valves and trailer remain on the back pad.
          const full = await hear('04-both-pads', 42_000);
          const [station] = await stations(page);
          recorded(full, station!.id, ['tap', 'slide', 'room/tread', 'machine/coupling', 'draw']);
        } : undefined);
        await expect.poll(async () => (await stations(page)).length).toBe(1);
        await expect(monitor.locator('.work-frame canvas')).toHaveAccessibleName(words.machine);
        const recording = await hear(tag + '-machine', active ? 6000 : 2800);
        const source = (await stations(page))[0]!;
        if (active) {
          expect(source.power).toBeGreaterThan(0);
          recorded(recording, source.id, ['waterworks', 'fan', 'pump', 'channel']);
          expect(recording.sources.some(s => s.clip === 'return')).toBe(level === 3);
          expect(recording.machines).toBeGreaterThan(recording.music);
          expect(recording.machines).toBeGreaterThan(recording.nature);
        } else {
          expect(source.power).toBe(0);
          expect(recording.loops).toHaveLength(0);
          expect(recording.sources).toEqual([]);
          expect(recording.machines).toBeLessThan(-90);
        }
        return source.id;
      };

      let last = '';
      for (const level of [1, 2, 3]) {
        await open(level);
        last = await look(level, '04-level-' + level, true);
        await sectionPictures(monitor, press, info, '04-water-L' + level, lang);
        // Right cooling head in the opening view. The camera scales with
        // height on these screens. Hit the visible equipment itself.
        const canvas = monitor.locator('.work-frame canvas');
        const glass = (await canvas.boundingBox())!;
        const position = { x: glass.width / 2 + .208 * glass.height, y: .685 * glass.height };
        if (size === 'phone') await canvas.tap({ position });
        else await canvas.click({ position });
        await expect(monitor.getByRole('status')).toContainText(words.fans[1]);
        await picture('04-fan-' + level);
        await press(monitor.locator('.work-tool button'));
        const fitted = waterParts(level, level === 3 ? 'heavy_water' : 'water');
        const tool = level === 1 ? words.filter : level === 2 ? words.second : words.bend;
        await selectPart(monitor, press, size, lang, fitted.map(part => words[part][0]), tool);
        await picture('05-detail-' + level);
        await press(monitor.locator('.work-tool button'));
        if (level === 3) {
          await press(button(monitor, fr ? 'Arrêt sur image' : 'Still frame'));
          await expect(monitor).toHaveAttribute('data-motion', 'hold');
          const held = await hear('06-held');
          recorded(held, last, ['waterworks', 'return']);
          expect(held.maxHits).toBe(0);
          expect(held.machines).toBeGreaterThan(-70);
          await press(button(monitor, fr ? 'Reprendre' : 'Resume'));
          await expect(monitor).toHaveAttribute('data-motion', 'live');
          await press(button(monitor, fr ? 'Monter la caméra' : 'Raise camera'));
          await press(button(monitor, fr ? 'Tourner à gauche' : 'Turn left'));
          const round = await hear('07-sampling-round', 42_000);
          recorded(round, last, ['fan', 'pump', 'channel', 'return', 'sampler', 'machine/dip', 'draw']);
          await picture('07-fans-and-probe');
        }
        await back();
        await closePanel();
      }

      // The first plant on the way in need not be the one making heavy
      // water. Keep this last plot in the lens through both saved orders.
      await approach(page, last, press);
      const audible = (reading: Gauge) => reading.loops.some(voice => voice.id === last && voice.gain > 0);
      expect(audible(await hear('07-before-stop'))).toBe(true);
      await open(3);
      const crew = panel.getByRole('slider', { name: new RegExp('^' + crewSliderWords[lang].name) });
      const rate = panel.getByRole('slider', { name: fr ? 'Régime' : 'Run at', exact: true });
      const apply = button(panel, fr ? 'Appliquer' : 'Apply');
      const original = Number(await crew.inputValue());
      expect(original).toBeGreaterThan(0);
      const change = async (target: number, tag: string) => {
        await wheelTo(crew);
        await press(crew);
        if (!target) await page.keyboard.press('Home');
        else {
          await page.keyboard.press('End');
          const max = Number(await crew.inputValue());
          expect(max).toBeGreaterThanOrEqual(target);
          for (let n = max; n > target; n--) await page.keyboard.press('ArrowLeft');
        }
        await expect(crew).toHaveValue(String(target));
        await expect(panel.locator('.production-workforce input')).toHaveValue(String(target));
        await expect(rate).toHaveValue('100');
        // A full rate cannot replace the crew or draw drinking water for heavy water.
        if (!target) await expect(panel.locator('.shift-forecast')).toContainText(
          fr ? 'Sans équipe · production nulle' : 'No team · output zero');
        await expect(apply).toHaveAttribute('data-preview', 'true');
        await picture(tag + '-draft');
        await wheelTo(apply);
        await press(apply);
        await expect(page.locator('.planet-notice')).toHaveText(fr ? 'Réglages appliqués.' : 'Settings applied.');
        await expect(apply).toHaveAttribute('data-preview', 'false');
        await expect.poll(async () => {
          const points = await stations(page);
          return points.filter(p => p.power > 0).length === (target ? 3 : 2) &&
            points.some(p => p.id === last && (target ? p.power > 0 : p.power === 0));
        }).toBe(true);
        await picture(tag + '-applied');
      };

      await change(0, '08-stop');
      await closePanel();
      const stopped = await hear('08-stopped-on-map');
      expect(audible(stopped)).toBe(false);
      expect(stopped.sources.some(v => v.id.startsWith(last + '.'))).toBe(false);
      await open(3);
      expect(await look(3, '09-off', false)).toBe(last);
      await back();
      await change(original, '10-restart');
      await closePanel();
      expect(audible(await hear('10-restarted-on-map'))).toBe(true);
      await open(3);
      expect(await look(3, '11-on', true)).toBe(last);
      await back();
      await closePanel();
      await picture('12-back');
    });
  });
}
