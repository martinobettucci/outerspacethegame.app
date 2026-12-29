/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O1-108 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-108 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 */
/** @verifies docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 */
/** @spec docs/BACKLOG.md#O5-43 | docs/DESIGN_SYSTEM_APP.md §14.191 */
/** @verifies docs/BACKLOG.md#O5-43 | docs/DESIGN_SYSTEM_APP.md §14.191 | docs/MANUAL_PLAN.md §10.169 */
import { test, expect as assertion, type Page } from '@playwright/test';
import { crewSliderWords } from '../../client/src/i18n/crewSlider';
import { noTeam } from '../../client/src/i18n/noTeam';
import { waterPlant } from '../../client/src/i18n/waterPlant';
import { button } from './channelSteps';
import { places } from './earGauge';
import { plantFilm } from './plantFilm';
import { LANGUAGES, VIEWS } from './views';
import { wheelTo } from './wheelTo';
import { blockOf } from '../tests/panelBlocks';

const expect = assertion.configure({ timeout: 20_000 });
const stations = async (page: Page) => (await places(page)).filter(p => p.clip === 'waterworks');

for (const [size, options] of VIEWS) for (const lang of LANGUAGES) {
  test(`The last worker at the waterworks · ${size} ${lang}`, async ({}, info) => {
    test.setTimeout(360_000);
    const fr = lang === 'fr', words = noTeam[lang];
    await plantFilm(info, 'water', size, lang, options, async page => {
      await expect.poll(async () => (await stations(page)).filter(p => p.power > 0).length).toBe(1);
    }, async ({ page, press, picture, hear, recorded, panel, monitor, marker, openPlot, closePanel, back, fits, inspectSite }) => {
      const open = () => openPlot(0, new RegExp(' — (station de pompage|waterworks) ' + marker(2), 'i'));
      const crew = panel.getByRole('slider', { name: new RegExp('^' + crewSliderWords[lang].name) });
      const apply = button(panel, fr ? 'Appliquer' : 'Apply');
      const forecast = panel.locator('.shift-forecast');
      const curve = blockOf(panel, 'make').locator('.ls-efficiency__readout');
      const reason = panel.getByTestId('panel-stop');
      const surface = page.locator('.site-alarm[data-state="no-team"]');
      const readRates = async (today: boolean, after: boolean) => {
        await expect(forecast.locator('tbody tr[data-made=true]')).toHaveCount(1);
        await expect(forecast.locator('tbody tr[data-made=false]')).toHaveCount(2);
        for (const row of await forecast.locator('tbody tr').all()) {
          const values = (await row.locator('td').allTextContents()).map(s => Number(s.replace(',', '.').replace('−', '-')));
          // Before and after an order without effect, one figure is enough.
          expect(values).toHaveLength(today === after ? 1 : 3);
          for (const [i, running] of [today, after].slice(0, values.length).entries()) {
            if (running) expect(values[i]).toBeGreaterThan(0);
            else expect(values[i]).toBe(0);
          }
        }
      };
      const inspect = async (on: boolean, tag: string) => {
        const glass = await inspectSite(2, on, tag);
        await expect(glass).toHaveAccessibleName(waterPlant[lang].machine);
        await expect(monitor.locator('.work-duty')).toHaveAttribute('data-on', String(on));
        await expect.poll(async () => (await stations(page)).length).toBe(1);
        const reading = await hear(tag + '-machinery', on ? 6000 : 3000);
        const [station] = await stations(page);
        if (on) {
          expect(station!.power).toBeGreaterThan(0);
          recorded(reading, station!.id, ['waterworks', 'fan', 'pump', 'channel']);
        } else {
          expect(station!.power).toBe(0);
          expect(reading.sources).toEqual([]);
          expect(reading.loops).toHaveLength(0);
          expect(reading.machines).toBeLessThan(-90);
        }
        await back();
        return station!.id;
      };
      const save = async () => {
        await expect(apply).toHaveAttribute('data-preview', 'true');
        await wheelTo(apply);
        await press(apply);
        await expect(page.locator('.planet-notice')).toHaveText(fr ? 'Réglages appliqués.' : 'Settings applied.');
        await expect(apply).toHaveAttribute('data-preview', 'false');
      };

      await open();
      const original = Number(await crew.inputValue());
      expect(original).toBeGreaterThan(1);
      const id = await inspect(true, '01-running');
      await wheelTo(crew);
      await press(crew);
      await page.keyboard.press('Home');
      await expect(crew).toHaveValue('0');
      await expect(curve).toContainText(/(Output|Rendement)\s*0\s*%/);
      await expect(forecast).toContainText(words.stop);
      await expect(forecast).toContainText(words.assign);
      await readRates(true, false);
      await fits(forecast);
      await wheelTo(forecast.locator('.shift-forecast__why'));
      await picture('02-before-apply');
      expect((await stations(page)).find(p => p.id === id)!.power).toBeGreaterThan(0);
      await save();
      await expect(reason).toContainText(words.stop);
      await readRates(false, false);
      await expect.poll(async () => (await stations(page)).find(p => p.id === id)?.power).toBe(0);
      await wheelTo(curve);
      await picture('03-zero');
      expect(await inspect(false, '04-dark')).toBe(id);
      await closePanel();

      await expect(surface).toContainText(words.stop);
      await picture('05-shortage');
      await page.keyboard.press('w');
      const directory = page.getByRole('dialog', { name: fr ? 'Index des mondes' : 'World index' });
      const current = directory.locator('.wf-row[aria-current=true]');
      await expect(current).toContainText(words.stop);
      await expect(current).toContainText(words.index);
      await fits(current);
      await picture('06-index');
      await page.keyboard.press('Escape');
      await expect(directory).toHaveCount(0);

      const title = fr ? 'Bilan planétaire' : 'Planet stats';
      await press(button(page, title));
      const stats = page.getByRole('dialog', { name: title });
      const alarm = stats.getByTestId('survival-alarms').locator('[data-supply="water"]');
      await expect(alarm.locator('time')).toHaveText(fr ? /^Reste / : / left$/);
      // The remedy stands in the panel of the building, one press away.
      await expect(alarm).not.toContainText(words.assign);
      await picture('07-water');
      await press(stats.getByRole('tab', { name: fr ? 'Industrie' : 'Industry', exact: true }));
      const row = stats.locator('[data-site][data-building="waterworks"]');
      await expect(row).toHaveCount(1);
      await expect(row.locator('.industry-level b')).toHaveText(/^0\s*%$/);
      await expect(row.locator('.industry-level')).toContainText(fr ? 'Équipe' : 'Crew');
      await expect(stats).not.toContainText(words.assign);
      await wheelTo(row);
      await picture('08-industry');

      // A press on the row leaves the window for the panel of this building.
      await press(row);
      await expect(stats).toHaveCount(0);
      await expect(panel).toBeVisible();
      await expect(crew).toHaveValue('0');
      await expect(reason).toContainText(words.stop);
      await picture('08-panel');
      await closePanel();

      // The alarm opens the same station. The first hand already gives output.
      await press(surface);
      await expect(panel).toBeVisible();
      await wheelTo(crew);
      await press(crew);
      await page.keyboard.press('Home');
      await page.keyboard.press('ArrowRight');
      await expect(crew).toHaveValue('1');
      await readRates(false, true);
      await wheelTo(forecast.locator('thead'));
      await picture('09-one-worker');
      await wheelTo(crew);
      await press(crew);
      await page.keyboard.press('Home');
      for (let n = 0; n < original; n++) await page.keyboard.press('ArrowRight');
      await expect(crew).toHaveValue(String(original));
      await save();
      await expect(reason.filter({ hasText: words.stop })).toHaveCount(0);
      await readRates(true, true);
      await expect(surface).toHaveCount(0);
      expect(await inspect(true, '10-restarted')).toBe(id);
      await closePanel();
      await page.keyboard.press('w');
      await expect(current).toBeVisible();
      await expect(current).not.toContainText(words.stop);
      await picture('11-clear');
      await page.keyboard.press('Escape');
    });
  });
}
