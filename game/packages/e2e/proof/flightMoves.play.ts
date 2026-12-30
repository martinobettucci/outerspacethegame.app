/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** Fresh starter with its own docked hauler. The first job, raising the
 * telescope, runs during the rest of the inspection circuit. */
import { expect as assertion, test } from '@playwright/test';
import { flightVisits, raisedTelescope, type FlightVisit } from '../../client/studies/yard/flightTargets';
import { t as en } from '../../client/src/i18n/en';
import { fr as french } from '../../client/src/i18n/fr';
import { flightParts, flightTools } from '../../client/src/i18n/flightTools';
import { siteName } from '../../client/src/i18n/genericMine';
import { openBlock } from '../tests/panelBlocks';
import { button } from './channelSteps';
import { confirmSpend } from './confirmUnlock';
import { places } from './earGauge';
import { approach, plantFilm } from './plantFilm';
import { sectionPictures, selectPart } from './sectionPictures';
import { LANGUAGES, VIEWS, wheelIn } from './views';
import { wheelTo } from './wheelTo';

const expect = assertion.configure({ timeout: 20_000 });
const titles = { spaceport: 'terminal', probe_pad: 'bench', telescope: 'receiver', obs_station: 'bearing' } as const;

for (const [size, options] of VIEWS) for (const lang of LANGUAGES) {
  test(`From the berth to the stars · ${size} ${lang}`, async ({}, info) => {
    test.setTimeout(2_100_000);
    const words = flightTools[lang], bridge = (lang === 'fr' ? french : en).planet;
    await plantFilm(info, 'flight', size, lang, options, async page => {
      for (const { key } of flightVisits)
        await expect.poll(async () => (await places(page)).filter(p => p.clip === key && p.power > 0).length).toBe(1);
    }, async ({ page, press, picture, hear, recorded, out, panel, monitor, marker, openPlot, closePanel, back, inspectSite }) => {
      const works = async (id: string, key: string) => (await places(page)).some(p => p.id === id && p.clip === key && p.power > 0);
      const open = ({ plot, key, level }: FlightVisit) =>
        openPlot(plot, new RegExp(' — ' + siteName(lang, { key, recipe: null, works: null }) + ' ' + marker(level) + '(?: · .*)?$', 'i'));
      const machinery = async (one: FlightVisit, tag: string, active = true) => {
        const { key, level } = one;
        const canvas = await inspectSite(level, active, tag);
        await expect(canvas).toHaveAccessibleName(words[titles[key]]);
        await expect.poll(async () => (await places(page)).filter(p => p.clip === key).length).toBe(1);
        const id = (await places(page)).find(p => p.clip === key)!.id;
        await expect.poll(() => works(id, key)).toBe(active);
        const levelNow = await hear(tag + '-machine', active ? 8000 : 2800);
        if (active) {
          expect(levelNow.machines).toBeGreaterThan(-70);
          expect(levelNow.machines).toBeGreaterThan(levelNow.music);
          expect(levelNow.machines).toBeGreaterThan(levelNow.nature);
          const parts = recorded(levelNow, id, [key === 'probe_pad' ? 'vent' : 'wheel']);
          if (key === 'spaceport') {
            // The starter has only one occupied small berth.
            expect(parts.some(p => p.id === id + '.berth-0' && p.rms > -80)).toBe(true);
            expect(parts.some(p => p.id.startsWith(id + '.berth-') && p.id !== id + '.berth-0')).toBe(false);
          }
        } else {
          await expect(monitor.locator('.work-duty [aria-live="polite"]')).toHaveText(words.stops.crew);
          expect(levelNow.machines).toBeLessThan(-90);
          expect(levelNow.sources).toEqual([]);
        }
        return { canvas, id };
      };
      const visit = async (one: FlightVisit, tag: string) => {
        const { key, level, finger: [x, y, touch], list } = one;
        const { canvas, id } = await machinery(one, tag);
        await sectionPictures(monitor, press, info, tag, lang);
        const glass = (await canvas.boundingBox())!;
        const position = { x: glass.width / 2 + x * glass.height, y: (.5 + y) * glass.height };
        if (size === 'phone') await canvas.tap({ position });
        else await canvas.click({ position });
        await expect(monitor.getByRole('status')).toContainText(words[touch][1]);
        await picture(tag + '-touched');
        await press(monitor.locator('.work-tool button'));
        await selectPart(monitor, press, size, lang, flightParts(key, level)!.map(part => words[part][0]), words[list]);
        await picture(tag + '-chosen');
        await press(monitor.locator('.work-tool button'));
        return id;
      };

      await picture('01-yard');
      const berth = (await places(page)).find(p => p.clip === 'spaceport')!;
      await approach(page, berth.id, press);
      recorded(await hear('02-at-quay', 8000), berth.id, ['wheel']);
      for (let i = 0; i < 8; i++) await press(out);

      const ids = new Map<string, string>();
      for (const one of flightVisits) {
        await open(one);
        ids.set(one.key, await visit(one, '03-' + one.key + '-L' + one.level));
        await back();
        if (one.key === 'telescope') {
          await openBlock(panel, 'change', press);
          const raise = button(panel, bridge.levelUp + ' → ' + marker(2));
          await wheelTo(raise);
          await press(raise);
          const review = page.getByTestId('spend-review'), crew = review.getByTestId('work-crew');
          await wheelIn(review.locator('.unlock-body'), crew);
          const track = (await crew.boundingBox())!, position = { x: track.width * .9, y: track.height / 2 };
          if (size === 'phone') await crew.tap({ position });
          else await crew.click({ position });
          await expect(crew).not.toHaveValue('0');
          await picture('04-raise');
          await confirmSpend(page);
          await expect(panel.getByTestId('works-account')).toHaveAttribute('data-state', 'running');
          await closePanel();
          await expect.poll(() => works(ids.get(one.key)!, one.key)).toBe(false);
          await picture('04-works');
        } else await closePanel();
      }
      expect(new Set(ids.values()).size).toBe(flightVisits.length);
      expect(ids.get('spaceport')).toBe(berth.id);

      const station = flightVisits.find(v => v.key === 'obs_station')!;
      await open(station);
      const field = panel.locator('.production-workforce input'), team = await field.inputValue();
      expect(Number(team)).toBeGreaterThan(0);
      for (const value of ['0', team]) {
        const active = value !== '0', tag = '05-crew-' + (active ? 'back' : 'away');
        const shift = await openBlock(panel, 'shift', press);
        await wheelTo(field);
        await press(field);
        await page.keyboard.press('Control+a');
        await page.keyboard.type(value);
        await expect(field).toHaveValue(value);
        const apply = button(shift, bridge.apply);
        await wheelTo(apply);
        await press(apply);
        await expect(apply).toHaveAttribute('data-preview', 'false');
        await closePanel();
        await expect.poll(() => works(ids.get(station.key)!, station.key)).toBe(active);
        await picture(tag + '-plot');
        await open(station);
        expect((await machinery(station, tag, active)).id).toBe(ids.get(station.key));
        await back();
      }
      await closePanel();

      await expect.poll(() => works(ids.get('telescope')!, 'telescope'), { timeout: 900_000, intervals: [2000] }).toBe(true);
      await open(raisedTelescope);
      expect(await visit(raisedTelescope, '06-new-filters')).toBe(ids.get('telescope'));
      await back();
      await closePanel();
      await picture('07-return');
    });
  });
}
