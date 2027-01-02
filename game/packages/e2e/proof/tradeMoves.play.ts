/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
/** Start each title on a fresh tradeMoves.sql world at ×120. The people
 * at the five sites work at their own pace, including during the film. */
import { expect as assertion, test } from '@playwright/test';
import { raisedLab, tradeVisits, type TradeVisit } from '../../client/studies/yard/tradeTargets';
import { tradeMachines, tradeParts, tradeTools } from '../../client/src/i18n/tradeTools';
import { tradeMechanisms } from '../../client/src/tradeSites';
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
  lab: ['channel', 'slide', 'dose', 'tray'],
  research_center: ['wheel', 'slide', 'tray'],
  clinic: ['fan', 'sampler', 'slide'],
  market: ['wheel', 'vent'],
  commerce_district: ['wheel', 'sampler'],
};

for (const [size, options] of VIEWS) for (const lang of LANGUAGES) {
  test(`From the laboratory to the market · ${size} ${lang}`, async ({}, info) => {
    test.setTimeout(2_100_000);
    const words = tradeTools[lang], bridge = (lang === 'fr' ? fr : en).planet;
    await plantFilm(info, 'trade', size, lang, options, async page => {
      for (const { key } of tradeVisits)
        await expect.poll(async () => (await places(page)).filter(p => p.clip === key && p.power > 0).length).toBe(1);
    }, async ({ page, press, picture, hear, recorded, out, panel, monitor, marker, openPlot, closePanel, back, inspectSite }) => {
      const field = await places(page);
      const ids = tradeVisits.map(({ key }) => field.find(p => p.clip === key)!.id);
      expect(new Set(ids).size).toBe(tradeVisits.length);
      const live = async (plot: number) => (await places(page)).some(p => p.id === ids[plot] && p.power > 0);
      const open = (plot: number, { key, level, recipe } = tradeVisits[plot]!) =>
        openPlot(plot, new RegExp(' — ' + siteName(lang, { key, recipe, works: null }) + ' ' + marker(level) + '$', 'i'));
      const machinery = async (plot: number, { key, level }: TradeVisit, active: boolean, tag: string) => {
        const canvas = await inspectSite(level, active, tag);
        await expect(canvas).toHaveAccessibleName(tradeMachines[tradeMechanisms[key]][lang === 'fr' ? 1 : 0]);
        await expect.poll(async () => (await places(page)).filter(p => p.clip === key).map(p => p.id)).toEqual([ids[plot]]);
        await expect.poll(() => live(plot)).toBe(active);
        return canvas;
      };
      const visit = async (plot: number, one: TradeVisit, tag: string) => {
        const { key, level, recipe, finger: [x, y, touch], list } = one;
        const canvas = await machinery(plot, one, true, tag);
        await sectionPictures(monitor, press, info, tag, lang);
        const box = (await canvas.boundingBox())!;
        const position = { x: box.width / 2 + x * box.height, y: (.5 + y) * box.height };
        if (size === 'phone') await canvas.tap({ position });
        else await canvas.click({ position });
        await expect(monitor.getByRole('status')).toContainText(words[touch][1]);
        await picture(tag + '-touched');
        await press(monitor.locator('.work-tool button'));
        const names = tradeParts(key, level, recipe)!.map(k => words[k][0]);
        await selectPart(monitor, press, size, lang, names, words[list]);
        await picture(tag + '-selected');
        await press(monitor.locator('.work-tool button'));
        // Even a small team gets a full turn. Read the common motor after
        // releasing the still image. Record samples from every fitted drive.
        const bed = (await places(page)).find(p => p.id === ids[plot])!;
        expect(bed.power).toBeGreaterThan(0);
        const turn = await hear(tag + '-cycle', Math.max(32_000, Math.ceil(19_000 * .88 / bed.power)));
        expect(turn.machines).toBeGreaterThan(-70);
        expect(turn.machines).toBeGreaterThan(turn.music);
        expect(turn.machines).toBeGreaterThan(turn.nature);
        recorded(turn, ids[plot]!, key === 'lab' && level === 2 ? [...sounds.lab, 'cable'] : sounds[key]);
        await back();
      };

      const far = await hear('01-five-sites');
      for (const [plot, one] of tradeVisits.entries()) {
        const tag = '02-' + one.key;
        await approach(page, ids[plot]!, press);
        // Compare the same colony before the first order. Keep a stereo
        // reading for every plot as well as a whole turn of the open bench.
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
          await picture('03-raise-lab');
          await confirmSpend(page);
          await expect(panel.getByTestId('works-account')).toHaveAttribute('data-state', 'running');
          await closePanel();
          await expect.poll(() => live(plot)).toBe(false);
          await picture('03-lab-under-works');
        } else await closePanel();
      }

      // Care has a minimum even with an empty roster. That minimum must
      // leave the couch still, the lights dark and the whole site silent.
      const clinic = tradeVisits.findIndex(p => p.key === 'clinic');
      await open(clinic);
      const shift = await openBlock(panel, 'shift', press);
      const crew = shift.locator('input[type="number"]'), team = await crew.inputValue();
      expect(Number(team)).toBeGreaterThan(0);
      for (const value of ['0', team]) {
        const active = value !== '0', tag = '04-ward-' + (active ? 'back' : 'away');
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
        await expect.poll(() => live(clinic)).toBe(active);
        await picture(tag + '-plot');
        await open(clinic);
        await machinery(clinic, tradeVisits[clinic]!, active, tag);
        if (!active) await expect(monitor.locator('.work-duty strong[aria-live]')).toHaveText(words.noHands);
        const reading = await hear(tag, 4200);
        if (active) recorded(reading, ids[clinic]!, ['fan']);
        else {
          expect(reading.machines).toBeLessThan(-90);
          expect(reading.sources).toEqual([]);
        }
        await back();
      }
      await closePanel();

      await expect.poll(() => live(0), { timeout: 900_000, intervals: [2000] }).toBe(true);
      await open(0, raisedLab);
      await visit(0, raisedLab, '05-sample-lift');
      await closePanel();
      await picture('06-return');
    });
  });
}
