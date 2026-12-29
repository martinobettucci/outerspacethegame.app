/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** Normal speed, one new storeMoves.sql seed for each visit. The owner's
 * dismantling decision removes an actual article and returns actual steel.
 * Only this comparison seed places three housing levels next to one
 * another. In ordinary play a world can have one home.
 * Use the same stereo recording, meters and film clock as the water visit. */
import { expect as assertion, test } from '@playwright/test';
import { serviceAngles, serviceVisits } from '../../client/studies/yard/serviceTargets';
import { colonyLabels } from '../../client/src/i18n/colonyLabels';
import { siteName } from '../../client/src/i18n/genericMine';
import { serviceParts, serviceTools } from '../../client/src/i18n/serviceTools';
import { waterPlant } from '../../client/src/i18n/waterPlant';
import { button } from './channelSteps';
import { places } from './earGauge';
import { approach, plantFilm } from './plantFilm';
import { LANGUAGES, VIEWS } from './views';
import { wheelTo } from './wheelTo';
import { blockOf, openBlock } from '../tests/panelBlocks';

const expect = assertion.configure({ timeout: 20_000 });
for (const [size, options] of VIEWS) for (const lang of LANGUAGES) {
  test(`From homes to the two stores · ${size} ${lang}`, async ({}, info) => {
    test.setTimeout(1_000_000);
    const fr = lang === 'fr', words = serviceTools[lang], labels = colonyLabels[lang];
    await plantFilm(info, 'stores', size, lang, options, async page => {
      await expect.poll(async () => (await places(page)).filter(p => p.clip === 'residential' && p.power > 0).length).toBe(3);
      await expect.poll(async () => (await places(page)).filter(p => p.clip === 'warehouse' && p.power > 0).length).toBe(0);
    }, async ({ page, press, picture, sample, hear, out, panel, monitor, marker, openPlot, closePanel, back, fits, inspectSite }) => {
      const open = async (plot: number) => {
        const { key, level } = serviceVisits[plot]!;
        const label = siteName(lang, { key, recipe: null, works: null });
        await openPlot(plot, new RegExp(' — ' + label + ' ' + marker(level) + '$', 'i'));
      };
      const shift = async (plot: number, next: string) => {
        await open(plot);
        const team = blockOf(panel, 'shift');
        const box = team.locator('input[type="number"]');
        const before = await box.inputValue();
        await wheelTo(box);
        await press(box);
        await page.keyboard.press('Control+a');
        await page.keyboard.type(next);
        await expect(box).toHaveValue(next);
        const apply = button(team, fr ? 'Appliquer' : 'Apply');
        await wheelTo(apply);
        await press(apply);
        await expect(apply).toBeDisabled();
        // A shrinking population also takes people from the crews.
        const placed = Number(await box.inputValue());
        expect(placed).toBeLessThanOrEqual(Number(next));
        expect(placed).toBeGreaterThanOrEqual(Math.max(0, Number(next) - 1));
        await picture('team-' + plot + '-' + next);
        await closePanel();
        return before;
      };
      const listen = async (tag: string, id: string, active: boolean) => {
        await expect.poll(async () => (await places(page)).filter(p => p.id === id && p.power > 0).length)
          .toBe(Number(active));
        const reading = await hear(tag, active ? 4600 : 2400);
        expect(reading.loops.map(loop => loop.id)).toEqual(active ? [id] : []);
        if (active) {
          expect(reading.machines).toBeGreaterThan(-70);
          expect(reading.loops[0]!.gain).toBeGreaterThan(0);
        } else expect(reading.machines).toBeLessThan(-90);
        return reading;
      };
      const hold = async (tag: string, id: string) => {
        await press(button(monitor, fr ? 'Arrêt sur image' : 'Still frame'));
        await expect(monitor).toHaveAttribute('data-motion', 'hold');
        await listen(tag + '-held', id, true);
        await press(button(monitor, fr ? 'Reprendre' : 'Resume'));
        await expect(monitor).toHaveAttribute('data-motion', 'live');
      };
      const onMap = async (key: 'warehouse' | 'depot', active: boolean) => {
        await expect.poll(async () => (await places(page)).filter(p => p.clip === key).length).toBe(3);
        await expect.poll(async () => (await places(page)).filter(p => p.clip === key && p.power > 0).length)
          .toBe(Number(active));
      };
      const depot = 5, warehouse = 8;
      // Food and water can leave the reserve between polls. Release the
      // receiving crew before recording silence on all three dry lines.
      const receivers = await shift(depot, '0');
      expect(Number(receivers)).toBeGreaterThan(0);
      await onMap('depot', false);
      await picture('01-mixed-plots');
      const far = await hear('02-distant');
      const nearest = (await places(page)).filter(p => p.clip === 'residential' && p.power > 0)
        .sort((a,b) => Math.hypot(a.x,a.y) - Math.hypot(b.x,b.y))[0]!;
      await approach(page, nearest.id, press);
      const near = await hear('03-homes-close', 6000);
      expect(near.loops.find(p => p.id === nearest.id)!.gain).toBeGreaterThan(far.loops.find(p => p.id === nearest.id)?.gain ?? 0);
      expect(near.machines).toBeGreaterThan(far.machines);
      for (let n = 0; n < 8; n++) await press(out);

      const ids: string[] = [];
      for (const [plot, visit] of serviceVisits.entries()) {
        const { key, level, finger: [x,y,touch], list } = visit;
        const homes = key === 'residential', tag = '04-' + key + '-' + level;
        await open(plot);
        const canvas = await inspectSite(level, homes, tag);
        await expect(canvas).toHaveAccessibleName(homes ? words.homes : key === 'depot' ? words.bulk : words.store);
        // Keep a clean pair for each level. inspectSite already took
        // the whole site with the actual placed building at the back.
        await picture(tag + '-inside');
        await expect.poll(async () => (await places(page)).map(p => p.clip)).toEqual([key]);
        const id = (await places(page))[0]!.id;
        ids.push(id);
        const sound = await listen(tag + '-machine', id, homes);
        if (homes) {
          expect(sound.machines).toBeGreaterThan(sound.music);
          expect(sound.machines).toBeGreaterThan(sound.nature);
        }
        const glass = (await canvas.boundingBox())!;
        const position = { x: glass.width / 2 + x * glass.height, y: (.5 + y) * glass.height };
        if (size === 'phone') await canvas.tap({ position });
        else await canvas.click({ position });
        await expect(monitor.getByRole('status')).toContainText(words[touch][1]);
        await picture(tag + '-touched');
        await press(monitor.locator('.work-tool button'));
        await press(button(monitor, waterPlant[lang].key));
        const keys = monitor.locator('.work-tools-list');
        const fitted = serviceParts(key, level)!;
        await fits(keys);
        await expect(keys.getByRole('button')).toHaveText(fitted.map(part => words[part][0]));
        if (size === 'phone') await press(button(keys, words[list][0]));
        else {
          for (let n = 0; n <= fitted.indexOf(list); n++) await page.keyboard.press('Tab');
          await expect(button(keys, words[list][0])).toBeFocused();
          await page.keyboard.press('Enter');
        }
        await expect(monitor.getByRole('status')).toContainText(words[list][1]);
        await fits(monitor.locator('.work-tool'));
        await picture(tag + '-chosen');
        await press(monitor.locator('.work-tool button'));
        // One click turns fifteen degrees. Frame the open face low,
        // then follow the lines around the end to the return side.
        const camera = {
          ArrowLeft: button(monitor, fr ? 'Tourner à gauche' : 'Turn left'),
          ArrowRight: button(monitor, fr ? 'Tourner à droite' : 'Turn right'),
          ArrowDown: button(monitor, fr ? 'Descendre la caméra' : 'Lower camera'),
          ArrowUp: button(monitor, fr ? 'Monter la caméra' : 'Raise camera'),
        };
        for (const {view,moves} of serviceAngles) {
          for (const [control,count] of moves) for (let i=0;i<count;i++) await press(camera[control]);
          await picture(tag + '-' + view);
          if (view === 'cut' && level === 3 && homes) await hold(tag, id);
        }
        if (level === 3 && homes) {
          // The outdoor shuttle and both lifts share the same take.
          await press(button(monitor, fr ? 'Ensemble' : 'Whole site'));
          await picture(tag + '-both-lifts');
          await sample(tag + '-lift-and-shuttle', 42_000);
        }
        await back();
        await closePanel();
      }
      expect(new Set(ids).size).toBe(9);

      let count = 225;
      const recycle = async (tag: string) => {
        await open(warehouse);
        await openBlock(panel, 'store', press);
        const key = button(panel, labels.openWarehouse);
        await wheelTo(key);
        await press(key);
        const store = page.locator('.cmd-warehouse-modal');
        const balance = store.locator('.cmd-dossier h3');
        await expect(balance).toContainText('× ' + count);
        const order = button(store, labels.disassembleSelectedItem);
        await wheelTo(order);
        await press(order);
        const review = page.getByTestId('spend-review');
        await expect(review).toBeVisible();
        await picture(tag + '-refund');
        await press(button(review, fr ? /^Démonter/ : /^Disassemble/));
        await expect(review).toHaveCount(0);
        await expect(balance).toContainText('× ' + --count);
        await press(button(store, labels.closeWarehouse));
        await expect(store).toHaveCount(0);
        await closePanel();
      };

      // Both stocks change, but neither team is present. The new balance
      // persists when a crew returns. Only another real order calls it.
      const drivers = await shift(warehouse, '0');
      expect(Number(drivers)).toBeGreaterThan(0);
      await recycle('05-no-crew');
      await onMap('warehouse', false);
      await onMap('depot', false);
      await shift(warehouse, drivers);
      await onMap('warehouse', false);
      // Let the new team see an unchanged inventory for a whole item
      // reading. Its return alone must never start the truck or its loop.
      const waiting = await hear('05-drivers-waiting', 5000);
      expect(waiting.loops.some(v => v.id === ids[warehouse])).toBe(false);
      await onMap('warehouse', false);
      await approach(page, ids[warehouse]!, press);
      await recycle('06-withdraw');
      await onMap('warehouse', true);
      const truck = await hear('06-truck-on-plot');
      expect(truck.loops.some(v => v.id === ids[warehouse])).toBe(true);
      await open(warehouse);
      await inspectSite(3, true, '06-truck');
      await listen('06-take-case', ids[warehouse]!, true);
      await hold('06-crane', ids[warehouse]!);
      await expect(monitor.locator('.work-duty')).toHaveAttribute('data-on', 'false', { timeout: 110_000 });
      await listen('06-truck-parked', ids[warehouse]!, false);
      await back();
      await closePanel();
      await onMap('warehouse', false);

      // Observe the returned steel from the other pad. Allow a prior
      // real withdrawal of provisions to finish ahead of the refund.
      await shift(depot, receivers);
      await approach(page, ids[depot]!, press);
      await recycle('07-receive');
      await onMap('depot', true);
      await onMap('warehouse', true);
      // The withdrawal opens the warehouse and turns the view to it.
      await approach(page, ids[depot]!, press);
      await onMap('depot', true);
      const steel = await hear('07-gantry-on-plot');
      expect(steel.loops.some(v => v.id === ids[depot])).toBe(true);
      await open(depot);
      await inspectSite(3, true, '07-gantry');
      await listen('07-weighing', ids[depot]!, true);
      await sample('07-receiving-line', 64_000);
      await picture('07-landing');
      await back();
      await closePanel();
      await shift(depot, '0');
      await onMap('depot', false);
      await open(depot);
      await inspectSite(3, false, '08-park');
      await listen('08-silent', ids[depot]!, false);
      await back();
      await closePanel();
      await picture('09-return');
    });
  });
}
