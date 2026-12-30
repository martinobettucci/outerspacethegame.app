/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** One fresh four-world career for each screen and language at ×120. */
import { expect as assertion, test } from '@playwright/test';
import { civicVisits, raisedDistrict, type CivicVisit } from '../../client/studies/yard/civicTargets';
import { civicMachines, civicParts, civicReason, civicTools } from '../../client/src/i18n/civicTools';
import { mechanisms } from '../../client/src/scenes/three/worksite/site';
import { siteName } from '../../client/src/i18n/genericMine';
import { t as en } from '../../client/src/i18n/en';
import { fr } from '../../client/src/i18n/fr';
import { openBlock } from '../tests/panelBlocks';
import { button } from './channelSteps';
import { confirmSpend } from './confirmUnlock';
import { places } from './earGauge';
import { approach, plantFilm } from './plantFilm';
import { sectionPictures, selectPart } from './sectionPictures';
import { LANGUAGES, VIEWS, wheelIn } from './views';
import { wheelTo } from './wheelTo';

const expect = assertion.configure({ timeout: 20_000 });
const sounds = {
  diplomatic_district: ['sampler','wheel'], casino: ['rolling','wheel'], faction_hq: ['sampler','wheel'],
  terraformer: ['compressor','fan'], artificial_planet_yard: ['sampler','slide'], artificial_land: ['pump','slide'],
};
for (const [size, options] of VIEWS) for (const lang of LANGUAGES) {
  test(`From the signal desk to the habitat · ${size} ${lang}`, async ({}, info) => {
    test.setTimeout(2_100_000);
    const words = civicTools[lang], bridge = (lang === 'fr' ? fr : en).planet;
    await plantFilm(info, 'civic', size, lang, options, async page => {
      await expect.poll(async () => (await places(page)).some(p => p.clip === 'diplomatic_district' && p.power > 0)).toBe(true);
    }, async ({ page, press, picture, hear, recorded, out, panel, monitor, marker, openPlot, closePanel, back, inspectSite }) => {
      const planets = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ })
        .getByRole('group', { name: /^(Planets|Planètes)$/ });
      const choose = async (world: string) => {
        await press(planets.getByRole('button').filter({ hasText: world }));
        await expect(page.getByTestId('planet-canvas')).toHaveAttribute('data-surface', 'geology', { timeout: 60_000 });
      };
      const source = async (one: CivicVisit) => {
        await expect.poll(async () => (await places(page)).filter(p => p.clip === one.key).length,
          { timeout: 60_000 }).toBe(1);
        return (await places(page)).find(p => p.clip === one.key)!.id;
      };
      const live = async (id: string) => (await places(page)).some(p => p.id === id && p.power > 0);
      const labelOf = ({ key, level }: CivicVisit) =>
        new RegExp(' — ' + siteName(lang,{ key, recipe: null, works: null }) + ' ' + marker(level) + '(?: · |$)', 'i');
      const open = (one: CivicVisit) => openPlot(one.plot, labelOf(one));
      const machinery = async (one: CivicVisit, id: string, active: boolean, tag: string) => {
        const canvas = await inspectSite(one.level, active, tag);
        await expect(canvas).toHaveAccessibleName(civicMachines[mechanisms[one.key]][lang === 'fr' ? 1 : 0]);
        await expect(monitor.getByRole('heading')).toContainText(marker(one.level));
        await expect.poll(async () => (await places(page)).filter(p => p.clip === one.key).map(p => p.id)).toEqual([id]);
        await expect.poll(() => live(id)).toBe(active);
        const reason = civicReason(lang, active ? { load: 1 } : { load: 0, stop: 'crew' });
        await expect(monitor.locator('.work-duty strong[aria-live]')).toHaveText(reason);
        return canvas;
      };
      const visit = async (one: CivicVisit, id: string, tag: string) => {
        const { key, level, finger: [x,y,touch], list } = one;
        const canvas = await machinery(one,id,true,tag);
        await sectionPictures(monitor,press,info,tag,lang);
        const box = (await canvas.boundingBox())!;
        const position = { x: box.width / 2 + x * box.height, y: (.5+y) * box.height };
        if (size === 'phone') await canvas.tap({ position });
        else await canvas.click({ position });
        await expect(monitor.getByRole('status')).toContainText(words[touch][1]);
        await expect(monitor.locator('.work-tool')).toContainText(words[touch][0]);
        await picture(tag + '-touched');
        await press(monitor.locator('.work-tool button'));
        // Both long projects are within their first interval throughout
        // this visit. A paid hull has its frame and no module yet.
        const work = key === 'terraformer' ? { piece: 'field' as const, load: 1 }
          : key === 'artificial_planet_yard' ? { piece: 'truss' as const, load: 1, cores: 0 } : undefined;
        const names = civicParts(key,level,work)!.map(k => words[k][0]);
        await selectPart(monitor,press,size,lang,names,words[list]);
        await picture(tag + '-selected');
        await press(monitor.locator('.work-tool button'));
        if (work) {
          await selectPart(monitor,press,size,lang,names,work.piece === 'field' ? words.airField : words.hullFrame);
          await picture(tag + '-project');
          await press(monitor.locator('.work-tool button'));
        }
        // Centre the equipment again before listening. The side view can
        // put the front motors outside the image and cut their sound.
        await press(button(monitor, lang === 'fr' ? 'Recentrer' : 'Reset camera'));
        const bed = (await places(page)).find(p => p.id === id)!;
        expect(bed.power).toBeGreaterThan(0);
        const clips = key === 'diplomatic_district' && level === 2 ? [...sounds[key],'shutter'] : sounds[key];
        for (const clip of clips)
          await expect.poll(async () => (await places(page)).some(p => p.id.startsWith(id + '.') && p.clip === clip
            && p.power > 0 && Math.max(Math.abs(p.x),Math.abs(p.y)) < 1), { timeout: 30_000 }).toBe(true);
        const take = await hear(tag + '-inside', Math.ceil(17_000 * .88 / bed.power));
        expect(take.machines).toBeGreaterThan(-70);
        recorded(take,id,clips);
        await back();
      };

      const ids = new Set<string>();
      let previous = civicVisits[0]!.world;
      for (const one of civicVisits) {
        const tag = one.world + '-' + one.key;
        if (one.world !== previous) await choose(one.world);
        previous = one.world;
        const id = await source(one);
        ids.add(id);
        await expect.poll(() => live(id)).toBe(true);
        // The deck lies off the shore, where the camera stops before centring it.
        await approach(page,id,press,one.key === 'artificial_land' ? .95 : undefined);
        await picture(tag + '-map');
        recorded(await hear(tag + '-approach', 6000),id,[one.key]);
        for (let i=0; i<10; i++) await press(out);
        await open(one);
        await visit(one,id,tag);
        if (one.key === 'diplomatic_district') {
          await openBlock(panel,'change',press);
          const raise = button(panel,bridge.levelUp + ' → ' + marker(2));
          await wheelTo(raise);
          await press(raise);
          const review = page.getByTestId('spend-review'), crew = review.getByTestId('work-crew');
          await wheelIn(review.locator('.unlock-body'),crew);
          const track = (await crew.boundingBox())!, position = { x: track.width * .9, y: track.height / 2 };
          if (size === 'phone') await crew.tap({ position });
          else await crew.click({ position });
          await expect(crew).not.toHaveValue('0');
          await picture('district-raise');
          await confirmSpend(page);
          const plot = page.locator('.planet-tile-keyboard-target[data-occupied="true"]').nth(one.plot);
          const finished = async () => labelOf(raisedDistrict).test(await plot.getAttribute('aria-label') ?? '');
          const running = panel.locator('[data-testid="works-account"][data-state="running"]');
          await expect.poll(async () => await finished() || await running.isVisible()).toBe(true);
          await closePanel();
          await expect.poll(async () => await finished() || !(await live(id))).toBe(true);
          await picture(await finished() ? 'district-raised' : 'district-works');
        } else if (one.key === 'casino') {
          const shift = await openBlock(panel,'shift',press);
          const crew = shift.locator('input[type="number"]'), team = await crew.inputValue();
          expect(Number(team)).toBeGreaterThan(0);
          for (const value of ['0',team]) {
            const active = value !== '0', label = 'casino-' + (active ? 'back' : 'away');
            await openBlock(panel,'shift',press);
            await wheelTo(crew);
            await press(crew);
            await page.keyboard.press('Control+a');
            await page.keyboard.type(value);
            await expect(crew).toHaveValue(value);
            const apply = button(shift,bridge.apply);
            await wheelTo(apply);
            await press(apply);
            await expect(apply).toHaveAttribute('data-preview','false');
            await closePanel();
            await expect.poll(() => live(id)).toBe(active);
            await expect.poll(async () => (await places(page)).some(p => p.clip === 'artificial_land' && p.power > 0)).toBe(true);
            await picture(label + '-map');
            await open(one);
            await machinery(one,id,active,label);
            const take = await hear(label,5200);
            if (active) recorded(take,id,['rolling']);
            else {
              expect(take.machines).toBeLessThan(-90);
              expect(take.sources).toEqual([]);
            }
            await back();
          }
          await closePanel();
        } else await closePanel();
      }
      expect(ids.size).toBe(civicVisits.length);
      await choose(raisedDistrict.world);
      const id = await source(raisedDistrict);
      expect(ids.has(id)).toBe(true);
      await expect.poll(() => live(id), { timeout: 900_000, intervals: [2000] }).toBe(true);
      await open(raisedDistrict);
      await visit(raisedDistrict,id,'district-level-two');
      await closePanel();
      await picture('return');
    });
  });
}
