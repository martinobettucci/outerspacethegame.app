/** @spec docs/BACKLOG.md#O1-133 | docs/DAT.md §§14.246, 14.248 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-133 | docs/DAT.md §§14.246, 14.248 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O5-45 | docs/DAT.md §14.199 | docs/DESIGN_SYSTEM_APP.md §14.205 | docs/MANUAL_PLAN.md §10.183 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O5-45 | docs/DAT.md §14.199 | docs/DESIGN_SYSTEM_APP.md §14.205 | docs/MANUAL_PLAN.md §10.183 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O1-131 | docs/DAT.md §14.246 */
/** @verifies docs/BACKLOG.md#O1-131 | docs/DAT.md §14.246 */
/** Each title starts on its own seeded proof database with smelterRoom.sql, at
 * normal speed and with the development dial enabled. The dial of the time
 * window uses up the last carbon. The captain orders the burning on screen.
 * Every title is filmed with its sound. */
import { roomCut } from '../tests/roomCut';
import { BUILDINGS, RECIPES, resourceName } from '@atg/shared';
import { expect as assertion, test, type Locator } from '@playwright/test';
import { burnLabels } from '../../client/src/i18n/burnLabels';
import { ledgerLabels } from '../../client/src/i18n/ledgerLabels';
import { siteName } from '../../client/src/i18n/genericMine';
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
/** The levels of the seed, in the order of the plots. */
const LEVELS = [1, 2, 3, 1] as const;

for (const [size, options] of VIEWS) for (const lang of LANGUAGES) {
  test(`Inside the smelter · ${size} ${lang}`, async ({}, info) => {
    test.setTimeout(1_500_000);
    const say = <T>(en: T, fr: T) => (lang === 'fr' ? fr : en);
    await plantFilm(info, 'smelter-room', size, lang, options, async page => {
      await expect.poll(async () => (await places(page)).filter(p => p.clip === 'smelter' && p.power > 0).length).toBe(4);
    }, async ({ page, press, picture, hear, panel, marker, openPlot, closePanel, fits }) => {
      const errors: string[] = [];
      page.on('pageerror', e => errors.push(e.message));
      const room = page.getByRole('region', { name: say('Inside the smelter', 'Dans la fonderie'), exact: true });
      const camera = page.locator('.room-console'), signs = room.locator('.room-sign');
      const enter = button(panel, say('Go inside', 'Entrer'));
      const line = room.locator('.room-plate > div:first-of-type > p'), notes = room.locator('.room-notes');
      const light = resourceName(lang, 'steel_l'), heavy = resourceName(lang, 'steel_h');
      const running = (what: string) => say(new RegExp(`${what} · \\d+% of full pace`), new RegExp(`${what} · \\d+\\s?% du plein rythme`, 'u'));
      const smelter = (plot: number) =>
        openPlot(plot, new RegExp(' — ' + siteName(lang, { key: 'smelter', recipe: null, works: null }) + ' ' + marker(LEVELS[plot]!), 'i'));
      const goIn = async (level: number, objects: number) => {
        await wheelTo(enter);
        await press(enter);
        await expect(button(room, say('Back to the colony', 'Retour à la colonie'))).toBeFocused();
        await expect(line).toHaveText(new RegExp(`^${marker(level)} · `));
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
      const machines = ['furnace', 'pour', 'room/rail', 'belt', 'fan', 'rolling', 'room/steam', 'room/lance', 'room/drums', 'flare'];
      const FURNACE = say(/^Furnace/, /^Haut fourneau/), CONTROL = say(/^Control desk/, /^Pupitre/);

      // 1. Light steel at level one: the charge, the furnace, the line.
      await picture('01-colony');
      // Two level-one smelters. Open the first plot from its own Industry row.
      const statsName = say('Planet stats', 'Bilan planétaire');
      await button(page, statsName).click();
      const stats = page.getByRole('dialog', { name: statsName });
      await stats.getByRole('tab', { name: say('Industry', 'Industrie'), exact: true }).click();
      const row = stats.locator('[data-site][data-building="smelter"]').filter({ hasText: ledgerLabels[lang].plot(1) });
      await expect(row).toHaveCount(1);
      await wheelTo(row);
      const levelText = row.locator('.industry-level b');
      await expect(levelText).toHaveText(/^[1-9]\d?\s?%$/u);
      const industry = await levelText.innerText();
      await picture('01-industry');
      await row.getByRole('button').click();
      await expect(stats).toHaveCount(0);
      await expect(panel).toBeVisible();
      await picture('02-door');
      await goIn(1, 7);
      await expect(line).toContainText(running(light));
      await expect(notes).toHaveCount(0);
      await picture('03-first-view');
      expect((await line.innerText()).match(/\d+\s?%/u)?.[0]).toBe(industry);
      await unfold();
      const now = (await openBlock(panel, 'make', pressLine)).locator('.shift-forecast tbody tr[data-made="true"] td').first();
      await wheelTo(now);
      const most = BUILDINGS.smelter.batchesPerDayByLevel![0] * RECIPES.steel_l.outputs.steel_l!;
      const cast = Number((await now.innerText()).replace(/\s/g, '').replace(',', '.'));
      // The crew is short: the furnaces cast well under the most.
      expect(cast).toBeLessThan(most * .6);
      expect(cast).toBeGreaterThan(0);
      await picture('03-title-and-panel');
      await fold();
      await roomCut(room, lang, picture);
      await first();
      const front = await hear('04-furnace', 40_000);
      for (let i = 0; i < 3; i++) await move(right);
      const casting = await hear('05-casting-line', 40_000);
      await toTheEnd();
      const out = await hear('06-stacks-and-gate', 16_000);

      // 2. A vessel opens its stock, with a pointer or with the keys.
      const inspection = page.getByRole('dialog', { name: say('Stock inspection', 'Inspection des stocks') });
      const vessel = button(room, new RegExp(`^${resourceName(lang, 'ore')} ·`));
      await first();
      if (size === 'small') { await tabTo(vessel); await page.keyboard.press('Enter'); }
      else {
        for (let i = 0; i < 20; i++) { const { way } = await placeOf(vessel); if (!way) break; await move(way); }
        const { area } = await placeOf(vessel), box = (await vessel.boundingBox())!;
        const position = { x: box.x + box.width / 2 - area.x, y: box.y + box.height / 2 - area.y };
        if (size === 'phone') await canvas.tap({ position });
        else {
          await page.mouse.move(area.x + position.x, area.y + position.y);
          await expect(room.locator('.room-tag')).toHaveText((await vessel.getAttribute('aria-label'))!);
          await canvas.click({ position });
        }
      }
      await expect(inspection.getByRole('heading', { name: resourceName(lang, 'ore'), exact: true })).toBeVisible();
      await picture('07-stock');
      await page.keyboard.press('Escape');
      await expect(inspection).toHaveCount(0);

      // 3. Each place of work leads to its control, and changes nothing.
      const retool = button(panel, say('Retool', 'Changer d’outillage'));
      const make = blockOf(panel, 'make'), hands = make.locator('.production-workforce input');
      await reach(say(/^Duty board/, /^Tableau de service/), hands, '08-crew');
      await reach(FURNACE, retool, '09-recipe');
      await reach(CONTROL, rate, '10-pace');
      await reach(say(/^Level plate/, /^Plaque de niveau/), button(panel, say(/→ L2$/, /→ N2$/)), '11-level');
      await expect(line).toContainText(running(light));

      // 4. A pause: cold metal, still machines, everybody under the duty lamps.
      await setRate('Home', '0');
      await expect(notes).toHaveText(say('You have stopped the furnace.', 'Vous avez arrêté le haut fourneau.'), { timeout: 30_000 });
      await fold();
      await first();
      // The heat under way is poured before the crew leaves: longer on a slow display.
      await page.waitForTimeout(60_000);
      const paused = clips(await hear('12-paused', 9000));
      for (const clip of machines) expect(paused, clip).not.toContain(clip);
      // The last ones arrive within two minutes of the stop.
      await page.waitForTimeout(50_000);
      await picture('13-furnace-at-rest');
      await toTheEnd();
      await picture('14-line-at-rest');
      await setRate('End', '100');
      await expect(notes).toHaveCount(0, { timeout: 30_000 });
      await fold();
      await first();
      const again = await hear('15-running-again', 16_000);

      // 5. The hours go by and the store gives its last carbon.
      const title = say('Durations', 'Durées'), dial = page.getByRole('dialog', { name: title, exact: true });
      const pace = dial.getByRole('slider', { name: say('Shared pace', 'Rythme commun') });
      const short = say('The furnace is out of: ', 'Le haut fourneau manque de : ') + resourceName(lang, 'carbon') + '.';
      await press(button(page, title));
      await expect(pace).toBeInViewport({ ratio: .99 });
      const plate = (await pace.boundingBox())!, position = { x: plate.width * QUICK.x, y: plate.height * QUICK.y };
      if (size === 'phone') await pace.tap({ position });
      else await pace.click({ position });
      await expect(pace).toHaveAttribute('aria-valuetext', '×1200');
      await expect(notes).toHaveText(short, { timeout: 180_000, ignoreCase: true });
      await press(button(dial, say('Reset ×1', 'Rétablir ×1')));
      await expect(pace).toHaveAttribute('aria-valuetext', '×1');
      await page.keyboard.press('Escape');
      await expect(dial).toHaveCount(0);
      await expect(room).toBeVisible();
      await expect(signs).toHaveCount(7);
      await first();
      await picture('16-out-of-carbon');
      await goOut();

      // 6. The other furnace of light steel lacks the same carbon, and is damaged.
      await smelter(3);
      await goIn(1, 7);
      const cracked = say('A cooling pipe is cracked, behind the barrier.', 'Un tuyau de refroidissement est fendu, derrière la barrière.');
      await expect(notes).toContainText(cracked);
      await expect(notes).toContainText(short, { ignoreCase: true });
      await fold();
      await first();
      await picture('17-damaged');
      await goOut();

      // 7. Heavy steel at level two, with its uranium behind the shield. The first
      // change may be free and at once. The next one stops the furnace.
      await smelter(1);
      await goIn(2, 7);
      await expect(line).toContainText(running(heavy));
      await expect(notes).toHaveCount(0);
      await fold();
      await first();
      await bring(new RegExp(`^${resourceName(lang, 'uranium')} ·`, 'i'));
      await picture('18-behind-the-shield');
      const second = await hear('19-heavy-steel', 30_000);
      await toTheEnd();
      await picture('20-end-of-level-two');
      const change = async (steel: string) => {
        await reach(FURNACE, retool);
        await page.keyboard.press('Enter');
        const list = page.locator('.ls-recipe-list'), recipe = button(list, new RegExp(steel, 'i'));
        await wheelIn(list, recipe);
        await press(recipe);
        await expect(review).toBeVisible();
        const atOnce = (await review.innerText()).includes(say('At once', 'Immédiatement'));
        await press(review.locator('.unlock-confirm'));
        await expect(review).toHaveCount(0);
        return atOnce;
      };
      if (await change(light)) {
        await expect(notes).toHaveText(short, { timeout: 30_000, ignoreCase: true });
        expect(await change(heavy)).toBe(false);
      }
      await expect(notes).toHaveText(say('No metal is cast until the new moulds are in place.', 'Aucune coulée avant la pose des nouveaux moules.'), { timeout: 30_000 });
      // Three vessels are left: nobody holds the desks.
      await expect(signs).toHaveCount(3, { timeout: 60_000 });
      await fold();
      await first();
      await picture('21-refit');
      expect(clips(await hear('22-refit-silent', 4000))).toBe('');
      await goOut();

      // 8. Heavy steel at level three: more lines, stoves and stacks.
      await smelter(2);
      await goIn(3, 6);
      await expect(line).toContainText(running(heavy));
      await expect(notes).toHaveCount(0);
      await fold();
      await first();
      const large = await hear('23-level-three', 40_000);
      for (let i = 0; i < 3; i++) await move(right);
      const lines = await hear('24-every-line', 40_000);
      await toTheEnd();
      await picture('25-end-of-level-three');
      await goOut();
      const loud = [front, casting, out, again, second, large, lines].flatMap(r => r.sources.filter(s => s.rms > -80 && s.gain > 0).map(s => s.clip));
      // Only the seven nearest sounds have a voice (AUDIO_PLAN §13.2). Each one is heard somewhere along the visit.
      for (const clip of ['smelter', 'furnace', 'pour', 'room/rail', 'belt', 'fan', 'rolling', 'room/step']) expect(loud.some(name => name === clip || name.startsWith(`${clip}-`)), clip).toBe(true);
      expect(loud).not.toContain('flare');

      // 9. The captain burns a surplus in that smelter, from the window of the stock.
      const cell = page.locator('.cmd-resource-deck .cmd-resource-cell[data-resource="sulfur"]');
      await press(cell);
      await expect(inspection).toBeVisible();
      await press(inspection.locator('.burn-key'));
      await expect(review.locator('[data-smelter][aria-pressed="true"]')).toContainText(marker(3));
      const amount = review.locator('.burn-amount input[type="number"]');
      await wheelTo(amount);
      await press(amount);
      await page.keyboard.press('Control+a');
      await page.keyboard.type('60');
      await expect(amount).toHaveValue('60');
      await picture('26-burning-review');
      await press(review.locator('.unlock-confirm'));
      await expect(review).toHaveCount(0);
      await page.keyboard.press('Escape');
      await expect(inspection).toHaveCount(0);

      // 10. A different job: the burner roars, nothing is smelted, nobody casts.
      const sulfur = resourceName(lang, 'sulfur');
      await smelter(2);
      await goIn(3, 6);
      await expect(line).toContainText(running(say('Burning ', 'Incinération · ') + sulfur));
      await expect(notes).toHaveCount(0);
      await fold();
      await first();
      // The heat under way when the order came is poured first.
      await page.waitForTimeout(60_000);
      const burning = await hear('27-burning', 20_000);
      expect(clips(burning)).toContain('flare');
      expect(clips(burning)).toContain('room/drums');
      for (const clip of ['furnace', 'pour', 'room/rail', 'fan', 'rolling']) expect(clips(burning), clip).not.toContain(clip);
      for (let i = 0; i < 3; i++) await move(right);
      await picture('28-still-lines');
      const words = burnLabels[lang];
      await reach(say(/^Burner/, /^Brûleur/), button(panel.locator('.burn-account'), words.stop), '29-order');

      // 11. Nobody serves: dark, still, silent and empty. The order waits.
      await openBlock(panel, 'make', pressLine);
      const apply = button(make, say('Apply', 'Appliquer'));
      await wheelTo(hands);
      await press(hands);
      await page.keyboard.press('Control+a');
      await page.keyboard.type('0');
      await wheelTo(apply);
      await press(apply);
      await expect(notes).toHaveText(say('No one is on duty here.', 'Personne n’est de service ici.'), { timeout: 30_000 });
      await expect(signs).toHaveCount(6, { timeout: 60_000 });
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
