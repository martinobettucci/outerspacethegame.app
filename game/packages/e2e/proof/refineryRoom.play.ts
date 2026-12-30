/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 | docs/MANUAL_PLAN.md §10.184 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 | docs/MANUAL_PLAN.md §10.184 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** Each title starts on its own seeded proof database with refineryRoom.sql, at
 * normal speed and with the development dial enabled. The dial of the time
 * window uses up the last silicon. Every title is filmed with its sound. */
import { roomCut } from '../tests/roomCut';
import { expect as assertion, test, type Locator } from '@playwright/test';
import { term } from '../../client/src/i18n/catalogue';
import { resourceName } from '../../client/src/i18n/terms';
import { blockOf, openBlock } from '../tests/panelBlocks';
import { button } from './channelSteps';
import { confirmSpend } from './confirmUnlock';
import { places } from './earGauge';
import { plantFilm } from './plantFilm';
import { tabTo } from './tabTo';
import { LANGUAGES, VIEWS, wheelIn } from './views';
import { wheelTo } from './wheelTo';

const expect = assertion.configure({ timeout: 20_000 });
/** On the scale of the dial, from its centre, at 0.42 of its width: ×1200. */
const QUICK = { x: .917, y: .547 };

for (const [size, options] of VIEWS) for (const lang of LANGUAGES) {
  test(`Inside the refinery · ${size} ${lang}`, async ({}, info) => {
    test.setTimeout(1_500_000);
    const say = <T>(en: T, fr: T) => (lang === 'fr' ? fr : en);
    await plantFilm(info, 'refinery-room', size, lang, options, async page => {
      await expect.poll(async () => (await places(page)).filter(p => p.clip === 'refinery' && p.power > 0).length).toBe(3);
    }, async ({ page, press, picture, hear, panel, marker, openPlot, closePanel, fits }) => {
      const errors: string[] = [];
      page.on('pageerror', e => errors.push(e.message));
      const room = page.getByRole('region', { name: say('Inside the refinery', 'Dans la raffinerie'), exact: true });
      const camera = page.locator('.room-console'), signs = room.locator('.room-sign');
      const enter = button(panel, say('Go inside', 'Entrer'));
      const line = room.locator('.room-plate > div:first-of-type > p'), notes = room.locator('.room-notes');
      const running = (level: number) => say(new RegExp(`^L${level} · Fuel cells · \\d+% of full pace`, 'i'), new RegExp(`^N${level} · Piles à combustible · \\d+\\s?% du plein rythme`, 'iu'));
      const refinery = (level: number) => openPlot(level - 1, new RegExp(' — (raffinerie|refinery) ' + marker(level), 'i'));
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
      /** A stock carries no sign of its own: the camera goes to its place. */
      const bring = async (name: RegExp) => {
        const key = button(room, name);
        for (let i = 0; i < 20; i++) { const { way } = await placeOf(key); if (!way) break; await move(way); }
        expect((await placeOf(key)).way).toBeNull();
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
      const machines = ['belt', 'cable', 'slide', 'room/bath', 'room/liquor', 'room/fill', 'return'];
      const COLUMN = say(/^Twin columns/, /^Colonnes jumelles/), BENCH = say(/^Accessory bench/, /^Établi des accessoires/), DESK = say(/^Control desk/, /^Pupitre de commande/);
      const stockOf = (resource: 'crystal_hot' | 'silicon' | 'fuel_cells') => new RegExp(`^${resourceName(lang, resource)} ·`, 'i');

      // 1. The first crystal at level one: from the rack to the gate.
      await picture('01-colony');
      await refinery(1);
      await picture('02-door');
      await goIn(8);
      await expect(line).toHaveText(running(1));
      await expect(notes).toHaveCount(0);
      await picture('03-first-view');
      await fold();
      await roomCut(room, lang, picture);
      await first();
      const bath = await hear('04-bath-and-columns', 26_000);
      await bring(stockOf('fuel_cells'));
      const filling = await hear('05-filling-line', 20_000);
      await toTheEnd();
      await picture('06-bench-and-gate');

      // 2. The rack of crystals opens its stock, with a pointer or with the keys.
      const inspection = page.getByRole('dialog', { name: say('Stock inspection', 'Inspection des stocks') });
      const rack = button(room, stockOf('crystal_hot'));
      await first();
      if (size === 'small') { await tabTo(rack); await page.keyboard.press('Enter'); }
      else {
        for (let i = 0; i < 20; i++) { const { way } = await placeOf(rack); if (!way) break; await move(way); }
        const { area } = await placeOf(rack), box = (await rack.boundingBox())!;
        const position = { x: box.x + box.width / 2 - area.x, y: box.y + box.height / 2 - area.y };
        if (size === 'phone') await canvas.tap({ position });
        else {
          await page.mouse.move(area.x + position.x, area.y + position.y);
          await expect(room.locator('.room-tag')).toHaveText((await rack.getAttribute('aria-label'))!);
          await canvas.click({ position });
        }
      }
      await expect(inspection.getByRole('heading', { name: new RegExp(`^${resourceName(lang, 'crystal_hot')}$`, 'i') })).toBeVisible();
      await picture('07-stock');
      await page.keyboard.press('Escape');
      await expect(inspection).toHaveCount(0);

      // 3. Each place of work leads to its control, and changes nothing.
      const retool = button(panel, say('Retool', 'Changer d’outillage'));
      const make = blockOf(panel, 'make'), hands = make.locator('.production-workforce input');
      await reach(say(/^Duty board/, /^Tableau de service/), hands, '08-crew');
      await reach(COLUMN, retool, '09-crystal');
      await reach(DESK, rate, '10-pace');
      await reach(say(/^Level plate/, /^Plaque de niveau/), button(panel, say(/→ L2$/, /→ N2$/)), '11-level');
      await reach(BENCH, panel.locator('[data-use-target^="make:"]').locator(':focus'), '12-accessories');
      await expect(line).toHaveText(running(1));

      // 4. An accessory: the bench gets its part, its maker and its sound.
      const scoop = button(panel, say('Fabricate ', 'Fabriquer ') + term(lang, 'ram_scoop'));
      await wheelTo(scoop);
      await press(scoop);
      await confirmSpend(page);
      const ordered = button(room, new RegExp(`${BENCH.source} · ${term(lang, 'ram_scoop')}$`, 'i'));
      await expect(ordered).toHaveCount(1, { timeout: 60_000 });
      await fold();
      await first();
      await seek(BENCH);
      const bench = await hear('13-bench-at-work', 16_000);

      // 5. A pause: lights out, dull bulbs, the crew under its lamps. The bench goes on.
      await setRate('Home', '0');
      await expect(notes).toHaveText(say('The refinery is paused. The production rate starts it again.', 'La raffinerie est en pause. Le rythme de production la relance.'), { timeout: 30_000 });
      await fold();
      await first();
      await page.waitForTimeout(8000);
      const paused = clips(await hear('14-paused', 9000));
      for (const clip of machines) expect(paused, clip).not.toContain(clip);
      // The last ones arrive within a minute of the stop.
      await page.waitForTimeout(45_000);
      await picture('15-hall-at-rest');
      await seek(BENCH);
      await picture('16-bench-goes-on');
      await setRate('End', '100');
      await expect(notes).toHaveCount(0, { timeout: 30_000 });
      await fold();
      await first();
      await picture('17-running-again');

      // 6. Another crystal. The first change may be free and at once. The next one
      // stops the refinery, and a length of pipe waits behind the barrier.
      const change = async (good: RegExp) => {
        await reach(COLUMN, retool);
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
      if (await change(/nox/i)) {
        await expect(button(room, new RegExp(`^${resourceName(lang, 'crystal_nox')} ·`, 'i'))).toHaveCount(1, { timeout: 60_000 });
        await expect(line).toHaveText(running(1));
        await fold();
        await first();
        await picture('18-another-crystal');
        expect(await change(new RegExp(resourceName(lang, 'crystal_temperate'), 'i'))).toBe(false);
      }
      await expect(notes).toHaveText(say('The bath is being fitted for another crystal. No fuel cell is made until then.', 'Le bain est préparé pour un autre cristal. Aucune pile n’est produite.'), { timeout: 30_000 });
      await expect(signs).toHaveCount(3, { timeout: 60_000 });
      await fold();
      await first();
      await picture('19-refit');
      expect(clips(await hear('20-refit-silent', 4000))).toBe('');
      await goOut();

      // 7. Level two around a split pipe: a second bulb and the exchangers.
      await refinery(2);
      await goIn(8);
      await expect(line).toHaveText(running(2));
      await expect(notes).toHaveText(say('The refinery is damaged. The cracked pipe is behind the barrier.', 'La raffinerie est endommagée. Le tuyau fendu est derrière la barrière.'));
      await fold();
      await first();
      await picture('21-split-pipe');
      for (let i = 0; i < 2; i++) await move(right);
      const cooled = await hear('22-exchangers', 20_000);
      await toTheEnd();
      await picture('23-end-of-level-two');
      await goOut();

      // 8. Level three: three bulbs, the upper deck, the flare, and four cells on each tray.
      await refinery(3);
      await goIn(7);
      await expect(button(room, say(/^Level plate/, /^Plaque de niveau/))).toHaveCount(0);
      await expect(line).toHaveText(running(3));
      await expect(notes).toHaveCount(0);
      await fold();
      await first();
      const wide = await hear('24-three-bulbs', 24_000);
      for (let i = 0; i < 3; i++) await move(right);
      await picture('25-flare');
      await bring(stockOf('fuel_cells'));
      const four = await hear('26-four-cells', 16_000);
      const loud = [bath, filling, bench, cooled, wide, four].flatMap(r => r.sources.filter(s => s.rms > -80 && s.gain > 0).map(s => s.clip));
      // Only the seven nearest sounds have a voice (AUDIO_PLAN §13.2). Each one is heard somewhere along the visit.
      for (const clip of ['refinery', 'belt', 'cable', 'room/bath', 'room/liquor', 'room/fill', 'room/step']) expect(loud.some(name => name === clip || name.startsWith(`${clip}-`)), clip).toBe(true);

      // 9. The hours go by and the last silicon is used up: the silo is empty inside its red frame.
      const title = say('Durations', 'Durées'), dial = page.getByRole('dialog', { name: title, exact: true });
      const pace = dial.getByRole('slider', { name: say('Shared pace', 'Rythme commun') });
      await press(button(page, title));
      await expect(pace).toBeInViewport({ ratio: .99 });
      const plate = (await pace.boundingBox())!, position = { x: plate.width * QUICK.x, y: plate.height * QUICK.y };
      if (size === 'phone') await pace.tap({ position });
      else await pace.click({ position });
      await expect(pace).toHaveAttribute('aria-valuetext', '×1200');
      await expect(notes).toHaveText(say(/^No fuel cell can be made without: silicon\.$/i, /^Aucune pile ne peut être produite sans : silicium\.$/iu), { timeout: 180_000 });
      await press(button(dial, say('Reset ×1', 'Rétablir ×1')));
      await expect(pace).toHaveAttribute('aria-valuetext', '×1');
      await page.keyboard.press('Escape');
      await expect(dial).toHaveCount(0);
      await expect(room).toBeVisible();
      await first();
      await page.waitForTimeout(8000);
      const starved = clips(await hear('27-no-silicon', 9000));
      for (const clip of machines) expect(starved, clip).not.toContain(clip);
      await page.waitForTimeout(45_000);
      await bring(stockOf('silicon'));
      await picture('28-empty-silo');

      // 10. Nobody serves: dark, still, silent and empty.
      await unfold();
      await openBlock(panel, 'make', pressLine);
      const apply = button(make, say('Apply', 'Appliquer'));
      await wheelTo(hands);
      await press(hands);
      await page.keyboard.press('Control+a');
      await page.keyboard.type('0');
      await wheelTo(apply);
      await press(apply);
      await expect(notes).toHaveText(say('No one is on duty here.', 'Personne n’est de service ici.'), { timeout: 30_000 });
      await fold();
      await first();
      await page.waitForTimeout(5000);
      await picture('29-nobody');
      expect(clips(await hear('30-nobody-silent', 4000))).toBe('');
      await goOut();
      expect(errors).toEqual([]);
    });
  });
}
