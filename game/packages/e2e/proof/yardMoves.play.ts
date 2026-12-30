/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** A fresh pair of worlds and four local orders for each visit at ×120. */
import { expect as assertion, test } from '@playwright/test';
import { raisedYard, yardVisits, type YardVisit } from '../../client/studies/yard/yardTargets';
import { yardMachines, yardParts, yardTools, yardWords } from '../../client/src/i18n/yardTools';
import { mechanisms } from '../../client/src/scenes/three/worksite/site';
import { siteName } from '../../client/src/i18n/genericMine';
import { t as en } from '../../client/src/i18n/en';
import { fr } from '../../client/src/i18n/fr';
import { button } from './channelSteps';
import { confirmSpend } from './confirmUnlock';
import { places } from './earGauge';
import { approach, plantFilm } from './plantFilm';
import { sectionPictures, selectPart } from './sectionPictures';
import { LANGUAGES, VIEWS, wheelIn } from './views';
import { wheelTo } from './wheelTo';
import { openBlock } from '../tests/panelBlocks';

const expect = assertion.configure({ timeout: 20_000 });
const sounds = {
  shipyard: ['sampler'],
  military_district: ['sampler', 'wheel', 'slide'],
  weapon_foundry: ['sampler', 'wheel', 'fan'],
  stargate_yard: ['wheel', 'slide', 'cable'],
};

for (const [size, options] of VIEWS) for (const lang of LANGUAGES) {
  test(`From the slipway to the ring · ${size} ${lang}`, async ({}, info) => {
    test.setTimeout(2_100_000);
    const words = yardTools[lang], bridge = (lang === 'fr' ? fr : en).planet;
    await plantFilm(info, 'yards', size, lang, options, async page => {
      for (const { key } of yardVisits)
        await expect.poll(async () => (await places(page)).filter(p => p.clip === key && p.power > 0).length).toBe(1);
    }, async ({ page, press, picture, hear, recorded, out, panel, monitor, marker, openPlot, closePanel, back, inspectSite }) => {
      const field = await places(page);
      const ids = yardVisits.map(({ key }) => field.find(p => p.clip === key)!.id);
      expect(new Set(ids).size).toBe(yardVisits.length);
      const live = async (plot: number) => (await places(page)).some(p => p.id === ids[plot] && p.power > 0);
      const open = (plot: number, { key, level, recipe } = yardVisits[plot]!) =>
        openPlot(plot, new RegExp(' — ' + siteName(lang, { key, recipe, works: null }) + ' ' + marker(level) + '$', 'i'));
      const machinery = async (plot: number, { key, level }: YardVisit, active: boolean, tag: string) => {
        const canvas = await inspectSite(level, active, tag);
        await expect(canvas).toHaveAccessibleName(yardMachines[mechanisms[key]][lang === 'fr' ? 1 : 0]);
        await expect.poll(async () => (await places(page)).filter(p => p.clip === key).map(p => p.id)).toEqual([ids[plot]]);
        await expect.poll(() => live(plot)).toBe(active);
        await expect(monitor.locator('.work-duty strong[aria-live]')).toHaveCount(1);
        return canvas;
      };
      const visit = async (plot: number, one: YardVisit, tag: string) => {
        const { key, level, recipe, finger: [x, y, touch], list } = one;
        const canvas = await machinery(plot, one, true, tag);
        await sectionPictures(monitor, press, info, tag, lang);
        const box = (await canvas.boundingBox())!;
        const position = { x: box.width / 2 + x * box.height, y: (.5 + y) * box.height };
        if (size === 'phone') await canvas.tap({ position });
        else await canvas.click({ position });
        await expect(monitor.getByRole('status')).toContainText(words[touch][1]);
        await expect(monitor.locator('.work-tool')).toContainText(words[touch][0]);
        await picture(tag + '-touched');
        await press(monitor.locator('.work-tool button'));
        const fit = { part: one.part }, fitted = yardWords(lang, fit);
        const names = yardParts(key, level, recipe, fit)!.map(k => fitted[k][0]);
        await selectPart(monitor, press, size, lang, names, words[list]);
        await picture(tag + '-selected');
        await press(monitor.locator('.work-tool button'));
        await selectPart(monitor, press, size, lang, names, fitted.yardWork);
        await picture(tag + '-order');
        await press(monitor.locator('.work-tool button'));
        // The open tools share a 24 second cycle at full speed.
        const bed = (await places(page)).find(p => p.id === ids[plot])!;
        expect(bed.power).toBeGreaterThan(0);
        const turn = await hear(tag + '-cycle', Math.max(28_000, Math.ceil(25_000 * .88 / bed.power)));
        expect(turn.machines).toBeGreaterThan(-70);
        expect(turn.machines).toBeGreaterThan(turn.music);
        expect(turn.machines).toBeGreaterThan(turn.nature);
        recorded(turn, ids[plot]!, key === 'shipyard' && level === 2 ? [...sounds.shipyard, 'rolling'] : sounds[key]);
        await back();
      };

      const far = await hear('01-four-orders');
      for (const [plot, one] of yardVisits.entries()) {
        const tag = '02-' + one.key;
        await approach(page, ids[plot]!, press);
        // Approach the same bearing on the working map before opening the section.
        await picture(tag + '-map');
        const near = await hear(tag + '-plot', 6000);
        recorded(near, ids[plot]!, [one.key]);
        if (plot === 0) expect(near.machines).toBeGreaterThan(far.machines);
        for (let i = 0; i < 10; i++) await press(out);
        await open(plot);
        await visit(plot, one, tag);
        if (plot === 0) {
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
          await picture('03-raise-yard');
          await confirmSpend(page);
          // The hull on order keeps its own account beside the one of the new level.
          const accounts = panel.getByTestId('works-account');
          await expect(accounts).toHaveCount(2);
          await expect(accounts.last()).toHaveAttribute('data-state', 'running');
          await expect(accounts.first()).toHaveAttribute('data-state', 'running');
          await closePanel();
          await expect.poll(() => live(plot)).toBe(false);
          await picture('03-yard-under-works');
        } else await closePanel();
      }

      // The clock on an accepted order cannot drive an unattended foundry.
      const foundry = yardVisits.findIndex(p => p.key === 'weapon_foundry');
      await open(foundry);
      const shift = await openBlock(panel, 'shift', press);
      const crew = shift.locator('input[type="number"]'), team = await crew.inputValue();
      expect(Number(team)).toBeGreaterThan(0);
      for (const value of ['0', team]) {
        const active = value !== '0', tag = '04-foundry-' + (active ? 'back' : 'away');
        await openBlock(panel, 'shift', press);
        await wheelTo(crew);
        await press(crew);
        await page.keyboard.press('Control+a');
        await page.keyboard.type(value);
        await expect(crew).toHaveValue(value);
        const apply = button(shift, bridge.apply);
        await wheelTo(apply);
        await press(apply);
        await expect(apply).toHaveAttribute('data-preview', 'false');
        await closePanel();
        await expect.poll(() => live(foundry)).toBe(active);
        await picture(tag + '-plot');
        await open(foundry);
        await machinery(foundry, yardVisits[foundry]!, active, tag);
        if (!active) await expect(monitor.locator('.work-duty strong[aria-live]')).toHaveText(words.stops.crew);
        const reading = await hear(tag, 4200);
        if (active) recorded(reading, ids[foundry]!, ['fan', 'wheel']);
        else {
          expect(reading.machines).toBeLessThan(-90);
          expect(reading.sources).toEqual([]);
        }
        await back();
      }
      await closePanel();

      await expect.poll(() => live(0), { timeout: 900_000, intervals: [2000] }).toBe(true);
      await open(0, raisedYard);
      await visit(0, raisedYard, '05-forming-rolls');
      await closePanel();
      await picture('06-return');
    });
  });
}
