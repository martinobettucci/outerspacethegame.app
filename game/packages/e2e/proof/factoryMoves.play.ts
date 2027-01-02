/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-59 | docs/AUDIO_PLAN.md §16 | docs/ASSET_PIPELINE.md §10.19 | docs/DAT.md §14.188 */
/** @verifies docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-59 | docs/AUDIO_PLAN.md §16 | docs/ASSET_PIPELINE.md §10.19 | docs/DAT.md §14.188 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
/** Each title gets its own fresh seed with factoryMoves.sql. A game day lasts
 * twelve minutes, so that a level raised at the start is ready before the end.
 * The machines themselves keep their real pace at any speed of the clock.
 * The player gives orders on the panel only. */
import { expect as assertion, test, type Locator } from '@playwright/test';
import { factoryVisits, raisedVisit, type FactoryVisit } from '../../client/studies/yard/factoryTargets';
import { t as en } from '../../client/src/i18n/en';
import { factoryParts, factoryTools } from '../../client/src/i18n/factoryTools';
import { fr as french } from '../../client/src/i18n/fr';
import { term } from '../../client/src/i18n/catalogue';
import { siteName } from '../../client/src/i18n/genericMine';
import { button } from './channelSteps';
import { confirmSpend } from './confirmUnlock';
import { places } from './earGauge';
import { approach, plantFilm } from './plantFilm';
import { sectionPictures, selectPart } from './sectionPictures';
import { LANGUAGES, VIEWS, wheelIn } from './views';
import { wheelTo } from './wheelTo';
import { openBlock } from '../tests/panelBlocks';

const expect = assertion.configure({ timeout: 20_000 });
const label = { smelter: 'smelter', refinery: 'refinery', crystal_extractor: 'extractor', fuelcell_plant: 'cells', workshop: 'workshop' } as const;
/** The recordings of one full cycle at the third level. */
const strokes = {
  smelter: ['cable', 'slide', 'belt', 'furnace', 'pour', 'rolling', 'fan', 'relief', 'machine/tip'],
  refinery: ['channel', 'return', 'slide', 'bottle', 'tray', 'fan', 'flare', 'machine/dip'],
  crystal_extractor: ['shaker', 'saw', 'slide', 'belt', 'machine/coupling'],
  fuelcell_plant: ['transformer', 'machine/discharge', 'machine/press', 'dose', 'tray', 'belt', 'slide', 'machine/coupling'],
  workshop: ['belt', 'slide', 'arc', 'machine/press', 'cable', 'exchange/load-1'],
} as const;
const shop = 8, cells = 7;

for (const [size, options] of VIEWS) for (const lang of LANGUAGES) {
  test(`From ore and crystal to finished goods · ${size} ${lang}`, async ({}, info) => {
    test.setTimeout(2_100_000);
    const fr = lang === 'fr', words = factoryTools[lang], bridge = (fr ? french : en).planet;
    await plantFilm(info, 'factories', size, lang, options, async page => {
      for (const key of ['smelter', 'refinery', 'crystal_extractor', 'fuelcell_plant'] as const)
        await expect.poll(async () => (await places(page)).filter(p => p.clip === key && p.power > 0).length).toBe(2);
      expect((await places(page)).some(p => p.clip === 'workshop' && p.power > 0)).toBe(false);
    }, async ({ page, press, picture, hear, recorded, out, panel, monitor, marker, openPlot, closePanel, back, inspectSite }) => {
      const works = async (id: string, key: string) => (await places(page)).some(p => p.id === id && p.clip === key && p.power > 0);
      const open = (plot: number, { key, level, recipe }: FactoryVisit) =>
        openPlot(plot, new RegExp(' — ' + siteName(lang, { key, recipe, works: null }) + ' ' + marker(level) + '$', 'i'));
      const machinery = async ({ key, level }: FactoryVisit, tag: string, active = true) => {
        const canvas = await inspectSite(level, active, tag);
        await expect(canvas).toHaveAccessibleName(words[label[key]]);
        await expect.poll(async () => (await places(page)).filter(p => p.clip === key).length).toBe(1);
        const id = (await places(page)).find(p => p.clip === key)!.id;
        await expect.poll(() => works(id, key)).toBe(active);
        const reading = await hear(tag + '-machine', active ? 6000 : 2800);
        if (active) {
          expect(reading.machines).toBeGreaterThan(-70);
          expect(reading.machines).toBeGreaterThan(reading.music);
          expect(reading.machines).toBeGreaterThan(reading.nature);
        } else {
          expect(reading.machines).toBeLessThan(-90);
          expect(reading.sources).toEqual([]);
        }
        return { canvas, id };
      };
      const visit = async (one: FactoryVisit, tag: string) => {
        const { key, level, finger: [x, y, touch], list } = one, { canvas, id } = await machinery(one, tag);
        await sectionPictures(monitor, press, info, tag, lang);
        const glass = (await canvas.boundingBox())!;
        const position = { x: glass.width / 2 + x * glass.height, y: (.5 + y) * glass.height };
        if (size === 'phone') await canvas.tap({ position });
        else await canvas.click({ position });
        await expect(monitor.getByRole('status')).toContainText(words[touch][1]);
        await picture(tag + '-touched');
        await press(monitor.locator('.work-tool button'));
        await selectPart(monitor, press, size, lang, factoryParts(key, level)!.map(part => words[part][0]), words[list]);
        await picture(tag + '-chosen');
        await press(monitor.locator('.work-tool button'));
        if (level === 3) {
          // A small crew works slower than a full one. Leave time for a whole cycle.
          const bed = (await places(page)).find(p => p.id === id && p.clip === key)!;
          expect(bed.power).toBeGreaterThan(0);
          // The bed has 0.88 of shaft speed. Allow an extra two drive
          // seconds for the first contact and the tail of the final one.
          const turn = await hear(tag + '-cycle', Math.max(60_000, Math.ceil(18_000 * .88 / bed.power)));
          recorded(turn, id, [...strokes[key]]);
        }
        return id;
      };
      const type = async (box: Locator, value: string) => {
        await wheelTo(box);
        await press(box);
        await page.keyboard.press('Control+a');
        await page.keyboard.type(value);
        await expect(box).toHaveValue(value);
      };

      await picture('01-factory-yard');
      const far = await hear('02-distant');
      const nearest = (await places(page)).filter(p => p.clip === 'smelter' && p.power > 0)
        .sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))[0]!;
      await approach(page, nearest.id, press);
      const near = await hear('03-smelter-close', 6000);
      // The parts of the building aimed at are as near as its plot: the furnace,
      // set high at the back, is heard beside the blower.
      recorded(near, nearest.id, ['furnace', 'fan']);
      expect(near.machines).toBeGreaterThan(far.machines);
      expect(near.machines).toBeGreaterThan(near.music);
      for (let i = 0; i < 8; i++) await press(out);

      const ids: string[] = [];
      for (const [plot, one] of factoryVisits.entries()) {
        const tag = '04-' + one.key + '-L' + one.level;
        await open(plot, one);
        if (plot === shop) {
          // Without an order the fixture is empty, dark and silent, and says so.
          await machinery(one, '05-no-order', false);
          await expect(monitor.locator('.work-duty')).toContainText(words.noOrder);
          await back();
          await openBlock(panel, 'gear', press);
          const make = button(panel, bridge.gearFabricate + ' ' + term(lang, 'harvest_rig'));
          await wheelTo(make);
          await press(make);
          await confirmSpend(page);
          await closePanel();
          await expect.poll(async () => (await places(page)).some(p => p.clip === 'workshop' && p.power > 0)).toBe(true);
          await open(plot, one);
        }
        ids.push(await visit(one, tag));
        await back();
        if (plot === 0) {
          // Raise the smelter now. It is dark and silent while the works last.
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
          await expect.poll(() => works(ids[0]!, 'smelter')).toBe(false);
          await picture('04-works');
        } else await closePanel();
      }
      expect(new Set(ids).size).toBe(factoryVisits.length);

      // The crew goes home. The map, the machinery and the ear stop together.
      await open(cells, factoryVisits[cells]!);
      const crew = panel.locator('.production-workforce input'), team = await crew.inputValue();
      expect(Number(team)).toBeGreaterThan(0);
      for (const value of ['0', team]) {
        const active = value !== '0', tag = '06-crew-' + (active ? 'back' : 'away');
        await type(crew, value);
        const apply = button(panel, bridge.apply);
        await wheelTo(apply);
        await press(apply);
        await expect(apply).toHaveAttribute('data-preview', 'false');
        await closePanel();
        await expect.poll(() => works(ids[cells]!, 'fuelcell_plant')).toBe(active);
        await picture(tag + '-plot');
        await open(cells, factoryVisits[cells]!);
        await machinery(factoryVisits[cells]!, tag, active);
        await back();
      }
      await closePanel();

      // The works end by themselves. The same smelter has kept its parts and gained one.
      await expect.poll(() => works(ids[0]!, 'smelter'), { timeout: 900_000, intervals: [2000] }).toBe(true);
      await open(0, raisedVisit);
      expect(await visit(raisedVisit, '07-raised')).toBe(ids[0]);
      await back();
      await closePanel();
      await picture('08-return');
    });
  });
}
