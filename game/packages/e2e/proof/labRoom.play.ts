/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.232 | docs/DESIGN_SYSTEM_APP.md §§14.223, 14.237 | docs/ANIMATION.md §35 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.232 | docs/DESIGN_SYSTEM_APP.md §§14.223, 14.237 | docs/ANIMATION.md §35 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 | docs/MANUAL_PLAN.md §10.201 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 | docs/MANUAL_PLAN.md §10.201 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** Each title starts on its own seeded proof database with labRoom.sql, at
 * normal speed: no store of the five worlds runs out during the visit. The
 * captain orders an accessory, pauses the lab and changes its medicine on
 * screen. Every title is filmed with its sound. */
import { expect as assertion, test, type Locator } from '@playwright/test';
import { term } from '../../client/src/i18n/catalogue';
import { siteName } from '../../client/src/i18n/genericMine';
import { interiorLabels } from '../../client/src/i18n/interiorLabels';
import { resourceName } from '../../client/src/i18n/terms';
import { blockOf, openBlock } from '../tests/panelBlocks';
import { roomCut } from '../tests/roomCut';
import { button } from './channelSteps';
import { confirmSpend } from './confirmUnlock';
import { places } from './earGauge';
import { plantFilm } from './plantFilm';
import { tabTo } from './tabTo';
import { LANGUAGES, VIEWS, wheelIn } from './views';
import { wheelTo } from './wheelTo';

const expect = assertion.configure({ timeout: 20_000 });
/** The other four worlds of the seed. The home world is the one that every visit opens first. */
const WORLDS = { sarn: 'Sarn', ilmar: 'Ilmar', tovik: 'Tovik', orsa: 'Orsa' } as const;

for (const [size, options] of VIEWS) for (const lang of LANGUAGES) {
  test(`Inside the lab · ${size} ${lang}`, async ({}, info) => {
    test.setTimeout(1_500_000);
    const say = <T>(en: T, fr: T) => (lang === 'fr' ? fr : en);
    await plantFilm(info, 'lab-room', size, lang, options, async page => {
      // The lab of the home world: its own air, as its lines are heard from inside only.
      await expect.poll(async () => (await places(page)).filter(p => p.clip === 'lab' && p.power > 0).length).toBeGreaterThan(0);
    }, async ({ page, press, picture, hear, panel, marker, openPlot, closePanel, fits }) => {
      const errors: string[] = [];
      page.on('pageerror', e => errors.push(e.message));
      const words = interiorLabels[lang];
      const room = page.getByRole('region', { name: words.inside.lab, exact: true });
      const camera = page.locator('.room-console'), signs = room.locator('.room-sign');
      const enter = button(panel, say('Go inside', 'Entrer'));
      const line = room.locator('.room-plate > div:first-of-type > p'), notes = room.locator('.room-notes');
      const running = (level: number, medicine: 'med_1' | 'med_2' | 'med_3') => new RegExp(`^${marker(level)} · ${resourceName(lang, medicine)} · ` + say('[1-9]\\d*% of full pace$', '[1-9]\\d*\\s?% du plein rythme$'), 'iu');
      const lab = (level: number) => openPlot(0, new RegExp(' — ' + siteName(lang, { key: 'lab', recipe: null, works: null }) + ' ' + marker(level), 'i'));
      const worlds = page.getByRole('navigation', { name: say('Main', 'Navigation principale'), exact: true })
        .getByRole('group', { name: say('Planets', 'Planètes'), exact: true });
      const travel = async (name: string, climate: string) => {
        await press(button(worlds, name));
        await expect(page.locator('.planet-scene')).toHaveAttribute('data-climate', climate, { timeout: 30_000 });
        await expect(page.getByTestId('planet-canvas')).toHaveAttribute('data-surface', 'geology', { timeout: 60_000 });
        await page.waitForTimeout(1800);
      };
      const goIn = async (level: number) => {
        await wheelTo(enter);
        await press(enter);
        await expect(button(room, say('Back to the colony', 'Retour à la colonie'))).toBeFocused();
        await expect(button(room, say(/^Duty board/, /^Tableau de service/))).toHaveCount(1, { timeout: 60_000 });
        await expect(line).toHaveText(new RegExp('^' + marker(level) + ' · '));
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
      const pressLine = async (row: Locator) => { await wheelTo(row); await press(row); };
      const clips = (reading: { sources: { clip: string }[] }) => reading.sources.map(s => s.clip).join(' ');
      const heard = (reading: { sources: { clip: string; rms: number; gain: number }[] }) => reading.sources.filter(s => s.rms > -80 && s.gain > 0).map(s => s.clip);
      const review = page.getByTestId('spend-review');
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
      /** Up along the core to its top: each press climbs a quarter of the way. */
      /** On a wide screen the whole height is in view already, and the two keys stay off. */
      const climb = async () => { for (let i = 0; i < 5 && await button(camera, up).isEnabled(); i++) await move(up); };
      const machines = ['belt', 'cable', 'dose', 'vent', 'room/stir', 'room/fill'];
      const REACTOR = say(/^Reactors/, /^Réacteurs/), BENCH = say(/^Accessory bench/, /^Établi des accessoires/), DESK = say(/^Control desk/, /^Pupitre de commande/), DUTY = say(/^Duty board/, /^Tableau de service/), PLATE = say(/^Level plate/, /^Plaque de niveau/);
      const stockOf = (resource: 'water' | 'lithium' | 'sulfur' | 'phosphor' | 'med_1' | 'med_2' | 'med_3') => new RegExp(`^${resourceName(lang, resource)} ·`, 'i');
      const make = blockOf(panel, 'make'), hands = make.locator('.production-workforce input'), retool = button(panel, say('Retool', 'Changer d’outillage'));

      // 1. The first medicine at level one: from the tank and the jars to the bench, under the plants of the two other pods.
      await picture('01-colony');
      await lab(1);
      await picture('02-door');
      await goIn(1);
      await expect(line).toHaveText(running(1, 'med_1'));
      await expect(notes).toHaveCount(0);
      await picture('03-first-view');
      await fold();
      await roomCut(room, lang, picture);
      await first();
      const dosing = await hear('04-reactor-and-table', 30_000);
      await bring(stockOf('med_1'));
      const packing = await hear('05-packing', 26_000);
      await toTheEnd();
      await picture('06-bench');
      await first();
      await climb();
      await picture('06b-capped-core');

      // 2. The rack of jars opens its stock, with a pointer or with the keys.
      const inspection = page.getByRole('dialog', { name: say('Stock inspection', 'Inspection des stocks') });
      const jars = button(room, stockOf('lithium'));
      await first();
      if (size === 'small') { await tabTo(jars); await page.keyboard.press('Enter'); }
      else {
        await bring(stockOf('lithium'));
        const { area } = await placeOf(jars), box = (await jars.boundingBox())!;
        const position = { x: box.x + box.width / 2 - area.x, y: box.y + box.height / 2 - area.y };
        if (size === 'phone') await canvas.tap({ position });
        else {
          await page.mouse.move(area.x + position.x, area.y + position.y);
          await expect(room.locator('.room-tag')).toHaveText((await jars.getAttribute('aria-label'))!);
          await canvas.click({ position });
        }
      }
      await expect(inspection.getByRole('heading', { name: new RegExp(`^${resourceName(lang, 'lithium')}$`, 'i') })).toBeVisible();
      await picture('07-stock');
      await page.keyboard.press('Escape');
      await expect(inspection).toHaveCount(0);

      // 3. Each place of work leads to its control, and changes nothing.
      await reach(DUTY, hands, '08-crew');
      await reach(REACTOR, retool, '09-medicine');
      await reach(DESK, rate, '10-pace');
      await reach(BENCH, panel.locator('[data-use-target^="make:"]').locator(':focus'), '11-accessories');
      await expect(line).toHaveText(running(1, 'med_1'));

      // 4. An accessory: the bench gets its article, its maker and its sound.
      const synth = button(panel, say('Fabricate ', 'Fabriquer ') + term(lang, 'med_synth'));
      await wheelTo(synth);
      await press(synth);
      await confirmSpend(page);
      const ordered = button(room, new RegExp(`${BENCH.source} · ${term(lang, 'med_synth')}$`, 'i'));
      await expect(ordered).toHaveCount(1, { timeout: 60_000 });
      await fold();
      await first();
      await seek(BENCH);
      const bench = await hear('12-bench-at-work', 16_000);

      // 5. A pause: lights out, the crew under its lamps. Whoever rides comes down with the case first. The bench goes on.
      await setRate('Home', '0');
      await expect(notes).toHaveText(words.labPaused, { timeout: 30_000 });
      await fold();
      await first();
      await page.waitForTimeout(8000);
      const paused = clips(await hear('13-paused', 9000));
      for (const clip of machines) expect(paused, clip).not.toContain(clip);
      // The last ones arrive within a minute and a half of the stop.
      await page.waitForTimeout(85_000);
      await picture('14-terrace-at-rest');
      await seek(BENCH);
      await picture('15-bench-goes-on');
      await setRate('End', '100');
      await expect(notes).toHaveCount(0, { timeout: 30_000 });
      await fold();
      await first();
      await picture('16-running-again');

      // 6. Another medicine. The first change may be free and at once. The next one
      // stops the lab, and a reactor glass waits on its trestle.
      const change = async (medicine: 'med_2' | 'med_3') => {
        await reach(REACTOR, retool);
        await page.keyboard.press('Enter');
        const list = page.locator('.ls-recipe-list'), recipe = button(list, new RegExp(resourceName(lang, medicine), 'i'));
        await wheelIn(list, recipe);
        await press(recipe);
        await expect(review).toBeVisible();
        const atOnce = (await review.innerText()).includes(say('At once', 'Immédiatement'));
        await press(review.locator('.unlock-confirm'));
        await expect(review).toHaveCount(0);
        return atOnce;
      };
      if (await change('med_2')) {
        await expect(button(room, stockOf('sulfur'))).toHaveCount(1, { timeout: 60_000 });
        await expect(line).toHaveText(running(1, 'med_2'));
        await fold();
        await first();
        await picture('17-another-medicine');
        expect(await change('med_3')).toBe(false);
      }
      await expect(notes).toHaveText(words.labRefit, { timeout: 30_000 });
      await expect(signs).toHaveCount(3, { timeout: 60_000 });
      await fold();
      await first();
      await picture('18-refit');
      expect(clips(await hear('19-refit-silent', 4000))).toBe('');
      await goOut();

      // 7. Level two on the second medicine: a second line in its pod, the extractors, the open lattice, a split pipe behind its barrier.
      await travel(WORLDS.sarn, 'hot');
      await lab(2);
      await goIn(2);
      await expect(line).toHaveText(running(2, 'med_2'));
      await expect(notes).toHaveText(words.labDamaged);
      await expect(button(room, PLATE)).toHaveCount(0);
      await fold();
      await first();
      const pair = await hear('20-second-medicine-and-split-pipe', 24_000);
      await bring(stockOf('med_2'));
      await picture('21-boxes-on-the-rack');
      await goOut();

      // 8. Level three on the third medicine: three lines, and the lantern at the end of the climb.
      await travel(WORLDS.ilmar, 'cold');
      await lab(3);
      await goIn(3);
      await expect(line).toHaveText(running(3, 'med_3'));
      await expect(notes).toHaveCount(0);
      await expect(button(room, PLATE)).toHaveCount(0);
      await fold();
      await first();
      await picture('22-level-three');
      for (let i = 0; i < 2; i++) await move(right);
      const three = await hear('23-three-lines', 24_000);
      await bring(stockOf('med_3'));
      await picture('24-cold-boxes');
      await first();
      await climb();
      await picture('24b-lantern');
      await page.waitForTimeout(5000);
      await picture('24c-crystal-higher');
      await goOut();
      const loud = [dosing, packing, bench, pair, three].flatMap(heard);
      // Only the seven nearest sounds have a voice (AUDIO_PLAN §13.2). Each one is heard somewhere along the visit.
      for (const clip of ['lab', 'slide', 'cable', 'belt', 'room/stir', 'room/fill', 'room/step']) expect(loud.some(name => name === clip || name.startsWith(`${clip}-`)), clip).toBe(true);

      // 9. A full store: the same rest, and an amber frame round the full rack.
      await travel(WORLDS.orsa, 'cold');
      await lab(2);
      await goIn(2);
      await expect(notes).toHaveText(words.labFull);
      await fold();
      await first();
      await picture('25-store-full');
      await bring(stockOf('med_1'));
      await picture('26-full-rack');
      await goOut();

      // 10. No sulfur: the same rest, and a red frame round the empty rack of jars.
      await travel(WORLDS.tovik, 'hot');
      await lab(1);
      await goIn(1);
      await expect(notes).toHaveText(words.labMissing(resourceName(lang, 'sulfur')));
      await fold();
      await first();
      const starved = clips(await hear('27-no-sulfur', 9000));
      for (const clip of machines) expect(starved, clip).not.toContain(clip);
      await bring(stockOf('sulfur'));
      await picture('28-empty-jars');
      await reach(PLATE, button(panel, say(/→ L2$/, /→ N2$/)), '29-level');

      // 11. Nobody serves: dark, still, silent and empty.
      await unfold();
      await openBlock(panel, 'make', pressLine);
      const apply = button(make, say('Apply', 'Appliquer'));
      await wheelTo(hands);
      await press(hands);
      await page.keyboard.press('Control+a');
      await page.keyboard.type('0');
      await wheelTo(apply);
      await press(apply);
      await expect(notes).toHaveText(words.unstaffed, { timeout: 30_000 });
      await fold();
      await first();
      await page.waitForTimeout(5000);
      await picture('30-nobody');
      expect(clips(await hear('31-nobody-silent', 4000))).toBe('');
      await goOut();
      expect(errors).toEqual([]);
    });
  });
}
