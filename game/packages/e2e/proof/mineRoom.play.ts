/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @verifies docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 | docs/MANUAL_PLAN.md §10.181 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 | docs/MANUAL_PLAN.md §10.181 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** Each title starts on its own seeded proof database with mineRoom.sql, at
 * normal speed and with the development dial enabled. The dial of the time
 * window uses up the last ore. Every title is filmed with its sound. */
import { roomCut } from '../tests/roomCut';
import { expect as assertion, test, type Locator } from '@playwright/test';
import { mineWords, siteName } from '../../client/src/i18n/genericMine';
import { blockOf, openBlock } from '../tests/panelBlocks';
import { button } from './channelSteps';
import { places } from './earGauge';
import { plantFilm } from './plantFilm';
import { tabTo } from './tabTo';
import { LANGUAGES, VIEWS, wheelIn } from './views';
import { wheelTo } from './wheelTo';

const expect = assertion.configure({ timeout: 20_000 });
/** On the scale of the dial, from its centre, at 0.42 of its width: ×1200. */
const QUICK = { x: .917, y: .547 };
/** The five mines of the seed, in the order of their plots. */
const MINES = [[1, 'extract:ore'], [2, 'extract:carbon'], [3, 'extract:hydrogen'], [3, 'generic_mine'], [1, 'extract:gold']] as const;

for (const [size, options] of VIEWS) for (const lang of LANGUAGES) {
  test(`Inside the mine · ${size} ${lang}`, async ({}, info) => {
    test.setTimeout(1_500_000);
    const say = <T>(en: T, fr: T) => (lang === 'fr' ? fr : en);
    await plantFilm(info, 'mine-room', size, lang, options, async page => {
      // Four mines at work. The fifth has nothing left to extract.
      await expect.poll(async () => (await places(page)).filter(p => p.clip === 'mine' && p.power > 0).length).toBe(4);
    }, async ({ page, press, picture, hear, panel, marker, openPlot, closePanel, fits }) => {
      const errors: string[] = [];
      page.on('pageerror', e => errors.push(e.message));
      const room = page.getByRole('region', { name: say('Inside the mine', 'Dans la mine'), exact: true })
        .or(page.getByRole('region', { name: mineWords[lang].name, exact: true }).and(page.locator('.room-view')));
      const camera = page.locator('.room-console'), signs = room.locator('.room-sign');
      const enter = button(panel, say('Go inside', 'Entrer'));
      const line = room.locator('.room-plate > div:first-of-type > p'), notes = room.locator('.room-notes');
      const running = (what: string) => say(new RegExp(`${what} · \\d+% of full pace`), new RegExp(`${what} · \\d+\\s?% du plein rythme`, 'u'));
      const mine = (plot: number) => {
        const [level, recipe] = MINES[plot]!;
        return openPlot(plot, new RegExp(' — ' + siteName(lang, { key: 'mine', recipe, works: null }) + ' ' + marker(level), 'i'));
      };
      const goIn = async (objects: number) => {
        await wheelTo(enter);
        await press(enter);
        await expect(button(room, say('Back to the colony', 'Retour à la colonie'))).toBeFocused();
        await expect(signs).toHaveCount(objects, { timeout: 60_000 });
        await expect(page.getByTestId('planet-canvas')).toBeHidden();
        await fits(room);
      };
      const goOut = async () => {
        await page.keyboard.press('Escape');
        await expect(room).toHaveCount(0);
        await expect(enter).toBeFocused();
        await expect(page.getByTestId('planet-canvas')).toBeVisible();
        await closePanel();
      };
      const fold = async () => {
        if (await panel.isVisible()) await press(button(room, say('Fold the panel', 'Replier le panneau')));
        await expect(panel).toBeHidden();
      };
      const unfold = async () => {
        if (!await panel.isVisible()) await press(button(room, say('Show the panel', 'Afficher le panneau')));
        await expect(panel).toBeVisible();
      };
      const move = async (name: string) => { await press(button(camera, name)); await page.waitForTimeout(700); };
      const right = say('Slide right', 'Aller à droite'), left = say('Slide left', 'Aller à gauche');
      const up = say('Look higher', 'Regarder plus haut'), down = say('Look lower', 'Regarder plus bas');
      const first = () => move(say('First view', 'Première vue'));
      const along = camera.locator('.surface-bearing > span').last();
      const toTheEnd = async () => {
        for (let i = 0; i < 30 && !/100\s*%/.test(await along.innerText()); i++) await move(right);
        await expect(along).toContainText(/100\s*%/);
      };
      /** As low as the picture goes. A screen that shows the whole height has nothing lower. */
      const toTheBottom = async () => {
        const key = button(camera, down);
        for (let i = 0; i < 4 && await key.isEnabled(); i++) await move(down);
      };
      const canvas = room.locator('.room-canvas canvas');
      /** The place of an object on the glass, seen or not, and the way that brings it nearer. */
      const placeOf = async (key: Locator) => {
        const area = (await canvas.boundingBox())!, at = await key.evaluate(el => ({ x: parseFloat(el.style.left), y: parseFloat(el.style.top) }));
        const beside = at.x < 30 ? left : at.x > area.width - 30 ? right : null;
        const above = at.y < 80 ? up : at.y > area.height - 60 ? down : null;
        return { ...at, area, way: above && await button(camera, above).isEnabled() ? above : beside };
      };
      const seek = async (name: RegExp) => {
        const key = button(room, name);
        for (let i = 0; i < 20 && await key.getAttribute('data-shown') !== 'true'; i++) {
          const { way, x, area } = await placeOf(key);
          await move(way ?? (x > area.width / 2 ? right : left));
        }
        await expect(key).toHaveAttribute('data-shown', 'true');
        return key;
      };
      const review = page.getByTestId('spend-review');
      const pressLine = async (row: Locator) => { await wheelTo(row); await press(row); };
      /** From the picture to a control of the panel, which only shows it. */
      const reach = async (name: RegExp, control: Locator, tag?: string) => {
        await fold();
        await first();
        await press(await seek(name));
        await expect(control).toBeFocused();
        await expect(control).toBeInViewport();
        await expect(review).toHaveCount(0);
        if (tag) await picture(tag);
      };
      const rate = panel.getByRole('slider', { name: say('Run at', 'Régime'), exact: true });
      const setRate = async (key: 'Home' | 'End', value: string) => {
        await unfold();
        const work = await openBlock(panel, 'make', pressLine), apply = button(work, say('Apply', 'Appliquer'));
        await wheelTo(rate);
        await press(rate);
        await page.keyboard.press(key);
        await expect(rate).toHaveValue(value);
        await wheelTo(apply);
        await press(apply);
        await expect(apply).toHaveAttribute('data-preview', 'false');
      };
      const clips = (reading: { sources: { clip: string }[] }) => reading.sources.map(s => s.clip).join(' ');
      const machines = ['room/cage', 'drill', 'belt', 'crusher', 'cable', 'compressor', 'separator', 'bottle'];
      const FACE = say(/^Rock face/, /^Front de taille/), TREES = say(/^Valve trees/, /^Têtes de puits/);
      const WINDER = say(/^Winder/, /^Treuil/), FLOW = say(/^Compressor/, /^Compresseur/);

      // 1. Ore at level one: the hall, the shaft and one gallery.
      await picture('01-colony');
      await mine(0);
      await picture('02-door');
      await goIn(5);
      await expect(line).toContainText(running(say('Ore', 'Minerai')));
      await expect(notes).toHaveCount(0);
      await picture('03-first-view');
      await fold();
      await roomCut(room, lang, picture);
      await first();
      const hall = await hear('04-hall-and-shaft', 20_000);
      await toTheBottom();
      const pit = await hear('05-ore-faces', 26_000);
      await toTheEnd();
      await picture('06-end-of-the-gallery');

      // 2. A store opens its stock, with a pointer or with the keys.
      const inspection = page.getByRole('dialog', { name: say('Stock inspection', 'Inspection des stocks') });
      const store = button(room, say(/^Ore ·/, /^Minerai ·/));
      await first();
      if (size === 'small') { await tabTo(store); await page.keyboard.press('Enter'); }
      else {
        for (let i = 0; i < 20; i++) { const { way } = await placeOf(store); if (!way) break; await move(way); }
        const { area } = await placeOf(store), box = (await store.boundingBox())!;
        const position = { x: box.x + box.width / 2 - area.x, y: box.y + box.height / 2 - area.y };
        if (size === 'phone') await canvas.tap({ position });
        else {
          await page.mouse.move(area.x + position.x, area.y + position.y);
          await expect(room.locator('.room-tag')).toHaveText((await store.getAttribute('aria-label'))!);
          await canvas.click({ position });
        }
      }
      await expect(inspection.getByRole('heading', { name: say('Ore', 'Minerai'), exact: true })).toBeVisible();
      await picture('07-stock');
      await page.keyboard.press('Escape');
      await expect(inspection).toHaveCount(0);

      // 3. Each place of work leads to its control, and changes nothing.
      const retool = button(panel, say('Retool', 'Changer d’outillage'));
      const make = blockOf(panel, 'make'), hands = make.locator('.production-workforce input');
      await reach(say(/^Duty board/, /^Tableau de service/), hands, '08-crew');
      await reach(FACE, retool, '09-extraction');
      await reach(WINDER, rate, '10-pace');
      await reach(say(/^Level plate/, /^Plaque de niveau/), button(panel, say(/→ L2$/, /→ N2$/)), '11-level');
      await expect(line).toContainText(running(say('Ore', 'Minerai')));

      // 4. A pause: dark galleries, still machines, everybody under the lamp of their floor.
      await setRate('Home', '0');
      await expect(notes).toHaveText(say('The mine is paused. The production rate starts it again.', 'La mine est en pause. Le rythme de production la relance.'), { timeout: 30_000 });
      await fold();
      await first();
      // Each miner ends the hole under way before leaving: longer on a slow display.
      await page.waitForTimeout(30_000);
      // The cage and its doors carry the last people home after extraction stops.
      await page.waitForTimeout(80_000);
      const paused = clips(await hear('12-paused', 9000));
      for (const clip of machines) expect(paused, clip).not.toContain(clip);
      await picture('13-hall-at-rest');
      await toTheBottom();
      await picture('14-gallery-at-rest');
      await setRate('End', '100');
      await expect(notes).toHaveCount(0, { timeout: 30_000 });
      await fold();
      await first();
      const again = await hear('15-running-again', 9000);

      // 5. The hours go by and the deposit gives its last ore: bare faces, red lamp.
      const title = say('Durations', 'Durées'), dial = page.getByRole('dialog', { name: title, exact: true });
      const pace = dial.getByRole('slider', { name: say('Shared pace', 'Rythme commun') });
      await press(button(page, title));
      await expect(pace).toBeInViewport({ ratio: .99 });
      const plate = (await pace.boundingBox())!, position = { x: plate.width * QUICK.x, y: plate.height * QUICK.y };
      if (size === 'phone') await pace.tap({ position });
      else await pace.click({ position });
      await expect(pace).toHaveAttribute('aria-valuetext', '×1200');
      await expect(notes).toHaveText(say('The deposit is used up. The mine can extract something else.', 'Le gisement est épuisé. La mine peut extraire autre chose.'), { timeout: 180_000 });
      await press(button(dial, say('Reset ×1', 'Rétablir ×1')));
      await expect(pace).toHaveAttribute('aria-valuetext', '×1');
      await page.keyboard.press('Escape');
      await expect(dial).toHaveCount(0);
      await expect(room).toBeVisible();
      await first();
      await picture('16-deposit-used-up');
      await toTheBottom();
      await picture('17-bare-faces');

      // 6. From the bare face to something else. The first change may be free and
      // at once. The next one stops the mine and changes its head.
      const change = async (good: RegExp) => {
        await reach(FACE, retool);
        await page.keyboard.press('Enter');
        const list = page.locator('.ls-recipe-list'), recipe = button(list, good);
        await wheelIn(list, recipe);
        await press(recipe);
        await expect(review).toBeVisible();
        const atOnce = (await review.innerText()).includes(say('At once', 'Immédiatement'));
        await press(review.locator('.unlock-confirm'));
        await expect(review).toHaveCount(0);
        return atOnce;
      };
      if (await change(/uranium/i)) {
        await expect(line).toContainText(running('Uranium'), { timeout: 30_000 });
        await expect(notes).toHaveCount(0);
        await fold();
        await first();
        await toTheBottom();
        await picture('18-behind-the-shield');
        expect(await change(say(/sulfur/i, /soufre/i))).toBe(false);
      }
      await expect(notes).toHaveText(say('The mine is being fitted for something else. It starts again when it is done.', 'La mine est rééquipée pour autre chose. Elle repartira ensuite.'), { timeout: 30_000 });
      await expect(signs).toHaveCount(1, { timeout: 60_000 });
      await fold();
      await first();
      await picture('19-refit');
      expect(clips(await hear('20-refit-silent', 4000))).toBe('');
      await goOut();

      // 7. A dry extraction at level two, around a broken prop.
      await mine(1);
      await goIn(5);
      await expect(line).toContainText(running(say('Carbon', 'Carbone')));
      await expect(notes).toHaveText(say('The mine is damaged. The broken prop is behind the barrier.', 'La mine est endommagée. L’étai cassé est derrière la barrière.'));
      await fold();
      await first();
      await picture('21-two-galleries');
      await toTheBottom();
      const seams = await hear('22-black-seam', 20_000);
      await toTheEnd();
      await picture('23-end-of-level-two');
      await goOut();

      // 8. A well at level three: nobody holds a pick.
      await mine(2);
      await goIn(4);
      await expect(line).toContainText(running(say('Hydrogen', 'Hydrogène')));
      await expect(notes).toHaveCount(0);
      await fold();
      await first();
      const well = await hear('24-wellhead', 16_000);
      await seek(TREES);
      await picture('25-valve-trees');
      await toTheBottom();
      const deep = await hear('26-lowest-gallery', 12_000);
      expect([well, deep].map(clips).join(' ')).not.toMatch(/drill|crusher/);
      await reach(TREES, retool, '27-extraction-of-a-well');
      await reach(FLOW, rate, '28-flow');
      await goOut();

      // 9. The Autonomous Generic Mine has a seam on each face, a gas pipe in each gallery.
      await mine(3);
      await goIn(13);
      await expect(room).toHaveAccessibleName(mineWords[lang].name);
      await expect(room.getByRole('button', { name: say(/^Duty board/, /^Tableau de service/) })).toHaveCount(0);
      await expect(hands).toHaveCount(0);
      await expect(notes).toHaveCount(0);
      await expect(line).toContainText(running(say('12 resources', '12 ressources')));
      await fold();
      await first();
      const wide = await hear('29-every-seam', 16_000);
      const automatic = (take: typeof wide) => {
        expect(take.sources.some(s => s.gain > 0 && s.rms > -80 && machines.includes(s.clip))).toBe(true);
        expect(clips(take)).not.toMatch(/room\/(step|cage)/);
      };
      automatic(wide);
      for (const [i, way] of [down, down, down].entries()) {
        if (await button(camera, way).isEnabled()) await move(way);
        await picture(`${30 + i}-gallery-${i + 1}`);
      }
      const loud = [hall, pit, again, seams, well, deep, wide].flatMap(r => r.sources.filter(s => s.rms > -80 && s.gain > 0).map(s => s.clip));
      // Only the seven nearest sounds have a voice (AUDIO_PLAN §13.2). Each one is heard somewhere along the visit.
      for (const clip of ['mine', 'drill', 'belt', 'crusher', 'cable', 'compressor', 'separator', 'bottle', 'room/step']) expect(loud.some(name => name === clip || name.startsWith(`${clip}-`)), clip).toBe(true);

      // 10. Only the rate changes. The room stays empty as the machines stop and start.
      await setRate('Home', '0');
      await expect(notes).toHaveText(say('The mine is paused. The production rate starts it again.', 'La mine est en pause. Le rythme de production la relance.'), { timeout: 30_000 });
      await expect(signs).toHaveCount(13, { timeout: 60_000 });
      await fold();
      await first();
      await page.waitForTimeout(5000);
      await picture('33-separator-paused');
      expect(clips(await hear('34-separator-silent', 4000))).toBe('');
      await setRate('End', '100');
      await expect(notes).toHaveCount(0, { timeout: 30_000 });
      await expect(line).toContainText(running(say('12 resources', '12 ressources')));
      await fold();
      await first();
      automatic(await hear('34-separator-running', 16_000));
      await goOut();

      // 11. A mine that its empty deposit had stopped before the visit.
      await mine(4);
      await goIn(5);
      await expect(notes).toHaveText(say('The deposit is used up. The mine can extract something else.', 'Le gisement est épuisé. La mine peut extraire autre chose.'));
      await expect(line).toContainText(say(/Gold · 0%/, /Or · 0\s?%/u));
      await fold();
      await first();
      await toTheBottom();
      await picture('35-stopped-mine');
      const still = clips(await hear('36-stopped-silent', 6000));
      for (const clip of machines) expect(still, clip).not.toContain(clip);
      await goOut();
      expect(errors).toEqual([]);
    });
  });
}
