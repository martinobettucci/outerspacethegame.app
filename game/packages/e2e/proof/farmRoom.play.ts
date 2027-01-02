/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.234 | docs/DESIGN_SYSTEM_APP.md §§14.201, 14.237 | docs/ANIMATION.md §37 | docs/MANUAL_PLAN.md §10.179 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.234 | docs/DESIGN_SYSTEM_APP.md §§14.201, 14.237 | docs/ANIMATION.md §37 | docs/MANUAL_PLAN.md §10.179 */
/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/DESIGN_SYSTEM_APP.md §14.201 | docs/MANUAL_PLAN.md §10.179 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/DESIGN_SYSTEM_APP.md §14.201 | docs/MANUAL_PLAN.md §10.179 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** Each title starts on its own seeded proof database with farmRoom.sql, at
 * normal speed and with the development dial enabled. The dial of the time
 * window uses up the last sulfur. Every title is filmed with its sound. */
import { roomCut } from '../tests/roomCut';
import { expect as assertion, test, type Locator } from '@playwright/test';
import { openBlock } from '../tests/panelBlocks';
import { button } from './channelSteps';
import { places } from './earGauge';
import { plantFilm } from './plantFilm';
import { tabTo } from './tabTo';
import { LANGUAGES, VIEWS, wheelIn } from './views';
import { wheelTo } from './wheelTo';

const expect = assertion.configure({ timeout: 20_000 });
/** On the scale of the dial, from its centre, at 0.42 of its width: ×1200. */
const QUICK = { x: .917, y: .547 };

for (const [size, options] of VIEWS) for (const lang of LANGUAGES) {
  test(`Inside the farm · ${size} ${lang}`, async ({}, info) => {
    test.setTimeout(1_200_000);
    const say = <T>(en: T, fr: T) => (lang === 'fr' ? fr : en);
    await plantFilm(info, 'farm-room', size, lang, options, async page => {
      // One voice for each food: one, two and two lines at work.
      await expect.poll(async () => (await places(page)).filter(p => p.clip === 'farm').length).toBe(5);
    }, async ({ page, press, picture, hear, panel, marker, openPlot, closePanel, fits }) => {
      const errors: string[] = [];
      page.on('pageerror', e => errors.push(e.message));
      const RATIONS = say('Staple rations', 'Rations de base'), PRESERVED = say('Preserved food', 'Conserves'), CULTURED = say('Cultured meals', 'Repas de culture');
      const room = page.getByRole('region', { name: say('Inside the farm', 'Dans la ferme'), exact: true });
      const camera = page.locator('.room-console'), signs = room.locator('.room-sign');
      const enter = button(panel, say('Go inside', 'Entrer'));
      const heading = room.locator('.room-plate > div:first-of-type > p'), notes = room.locator('.room-notes');
      const farm = (level: number) => openPlot(level - 1, new RegExp(' — (ferme|farm) ' + marker(level), 'i'));
      const atWork = (n: number) => say(new RegExp(`^L\\d · ${n} lines? at work · \\d+% of full pace`), new RegExp(`^N\\d · ${n} lignes? en service · \\d+\\s?% du plein rythme`, 'u'));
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
      const first = () => move(say('First view', 'Première vue'));
      /** Up along the glass to the ridge of the vault, or as high as this level goes, with the keys of the camera. */
      const climb = async (tag: string, aside = 0) => {
        await first();
        const go = async (name: string, times: number) => { const key = button(camera, name); for (let i = 0; i < times && await key.isEnabled(); i++) await move(name); };
        await go(aside > 0 ? right : left, Math.abs(aside));
        await go(say('Look higher', 'Regarder plus haut'), 8);
        await picture(tag);
        await first();
      };
      const along = camera.locator('.surface-bearing > span').last();
      const toTheEnd = async () => {
        for (let i = 0; i < 40 && !/100\s*%/.test(await along.innerText()); i++) await move(right);
        await expect(along).toContainText(/100\s*%/);
      };
      // Slide until the sign is on the glass.
      const seek = async (name: RegExp) => {
        const key = button(room, name);
        for (let i = 0; i < 20 && await key.getAttribute('data-shown') !== 'true'; i++)
          await move(await key.evaluate(el => parseFloat(el.style.left) > el.parentElement!.clientWidth / 2) ? right : left);
        await expect(key).toHaveAttribute('data-shown', 'true');
        return key;
      };
      /** From the picture to a control of the panel, which only shows it. */
      const reach = async (name: RegExp, control: Locator) => {
        await fold();
        await first();
        await press(await seek(name));
        await expect(control).toBeFocused();
        await expect(control).toBeInViewport();
        await expect(page.getByTestId('spend-review')).toHaveCount(0);
      };
      const pressLine = async (line: Locator) => { await wheelTo(line); await press(line); };
      /** The sign of a food says its number, its name and its state. */
      const sign = (n: number, food: string, state = '') => new RegExp(`^${say('Food', 'Nourriture')} ${n} · ${food} · ${state}`);
      const WORKS = say('Working', 'En service'), STOPPED = say('Stopped by you', 'Arrêtée par vous'), STARVED = say('Standing still', 'À l’arrêt');
      const stop = (food: string) => button(panel, say(`Stop ${food}`, `Arrêter · ${food}`));
      const start = (food: string) => button(panel, say(`Start ${food}`, `Démarrer · ${food}`));
      const clips = (reading: { sources: { clip: string }[] }) => reading.sources.map(s => s.clip).join(' ');

      // 1. One food at level one: from the water to the gate.
      await picture('01-colony');
      await farm(1);
      await picture('02-door');
      await goIn(8);
      await expect(heading).toHaveText(atWork(1));
      await expect(notes).toHaveCount(0);
      await picture('03-first-view');
      await fold();
      await roomCut(room, lang, picture);
      // The ridge of the great vault, then the bed of the roof, open to the sky at this level.
      await climb('03-ridge');
      await climb('03-roof-bed', -3);
      const beds = await hear('04-terraces', 24_000);
      await seek(sign(1, RATIONS, WORKS));
      const rations = await hear('05-staple-rations', 16_000);
      await toTheEnd();
      const gate = await hear('06-dispatch', 12_000);

      // 2. The container of an ingredient opens its stock, with a pointer or with the keys.
      const inspection = page.getByRole('dialog', { name: say('Stock inspection', 'Inspection des stocks') });
      const carbon = button(room, say(/^Carbon ·/, /^Carbone ·/));
      await first();
      if (size === 'small') { await tabTo(carbon); await page.keyboard.press('Enter'); }
      else {
        const canvas = room.locator('.room-canvas canvas'), area = (await canvas.boundingBox())!;
        const at = async () => { const b = (await carbon.boundingBox())!; return { x: b.x + b.width / 2 - area.x, y: b.y + b.height / 2 - area.y }; };
        for (let i = 0; i < 20 && ((await at()).x < 30 || (await at()).x > area.width - 30); i++) await move((await at()).x < 30 ? left : right);
        const position = await at();
        if (size === 'phone') await canvas.tap({ position });
        else {
          await page.mouse.move(area.x + position.x, area.y + position.y);
          await expect(room.locator('.room-tag')).toHaveText((await carbon.getAttribute('aria-label'))!);
          await canvas.click({ position });
        }
      }
      await expect(inspection.getByRole('heading', { name: say('Carbon', 'Carbone'), exact: true })).toBeVisible();
      await picture('07-stock');
      await page.keyboard.press('Escape');
      await expect(inspection).toHaveCount(0);

      // 3. Each place of work leads to its control, and changes nothing.
      const rate = panel.getByRole('slider', { name: say('Run at', 'Régime'), exact: true });
      for (const [name, control, tag] of [
        [say(/^Duty board/, /^Tableau de service/), panel.locator('.production-workforce input'), '08-crew'],
        [say(/^Control desk/, /^Pupitre de commande/), rate, '09-pace'],
        [say(/^Level plate/, /^Plaque de niveau/), button(panel, say(/→ L2$/, /→ N2$/)), '10-level'],
        [sign(1, RATIONS), stop(RATIONS), '11-line'],
      ] as const) {
        await reach(name, control);
        await picture(tag);
      }
      await expect(heading).toHaveText(atWork(1));

      // 4. The only line stops: the lamps and the grow lamps go out, and the
      // crew walks to the service lamp. The sky keeps its light. Then it starts again.
      await press(stop(RATIONS));
      await expect(notes).toContainText(say('You have stopped production here.', 'Vous avez arrêté la production ici.'), { timeout: 30_000 });
      await expect(heading).toHaveText(atWork(0));
      await fold();
      await first();
      await page.waitForTimeout(5000);
      const paused = await hear('12-stopped', 9000);
      for (const clip of ['room/leaves', 'room/jars', 'room/stir', 'room/wash', 'belt', 'press']) expect(clips(paused), clip).not.toContain(clip);
      // The last ones arrive within a minute of the stop.
      await page.waitForTimeout(50_000);
      await seek(say(/^Control desk/, /^Pupitre de commande/));
      await picture('13-farm-at-rest');
      await reach(sign(1, RATIONS, STOPPED), start(RATIONS));
      await press(start(RATIONS));
      await expect(notes).toHaveCount(0, { timeout: 30_000 });
      await expect(heading).toHaveText(atWork(1));
      await fold();
      await first();
      await picture('14-running-again');

      // 5. Another food on the same line. The first change may be free and at
      // once. The next one stops this farm, and its fitters open the machine.
      const review = page.getByTestId('spend-review'), list = page.locator('.ls-recipe-list');
      const choose = async (food: string) => {
        const option = button(list, new RegExp(food, 'i'));
        await wheelIn(list, option);
        await press(option);
      };
      const change = async (from: string, to: string) => {
        await reach(sign(1, from), stop(from));
        const key = button(panel, say(`Change ${from}`, `Changer · ${from}`));
        await wheelTo(key);
        await press(key);
        await choose(to);
        await expect(review).toBeVisible();
        const atOnce = (await review.innerText()).includes(say('At once', 'Immédiatement'));
        await press(review.locator('.unlock-confirm'));
        await expect(review).toHaveCount(0);
        return atOnce;
      };
      if (await change(RATIONS, CULTURED)) {
        await expect(button(room, sign(1, CULTURED, WORKS))).toHaveCount(1, { timeout: 60_000 });
        await fold();
        await first();
        await seek(sign(1, CULTURED));
        await picture('15-other-food');
        expect(await change(CULTURED, RATIONS)).toBe(false);
      }
      await expect(notes).toContainText(say('Nothing is made until the line is changed.', 'Rien n’est produit avant la fin du réoutillage.'), { timeout: 30_000 });
      await fold();
      await first();
      await seek(new RegExp(`^${say('Food', 'Nourriture')} 1 · `));
      await hear('16-fitters-at-work', 6000);
      await goOut();
      await closePanel();

      // 6. Two foods at level two, around a split pipe. One stops and the other goes on.
      await farm(2);
      await goIn(11);
      await expect(notes).toHaveText(say('A water pipe is split, behind the barrier.', 'Une conduite d’eau est fendue, derrière la barrière.'));
      await expect(heading).toHaveText(atWork(2));
      await fold();
      await first();
      await picture('17-split-pipe');
      await climb('17-small-vault', -3);
      await seek(sign(2, PRESERVED, WORKS));
      const jars = await hear('18-preserved-food', 20_000);
      await reach(sign(2, PRESERVED), stop(PRESERVED));
      await press(stop(PRESERVED));
      await expect(button(room, sign(2, PRESERVED, STOPPED))).toHaveCount(1, { timeout: 30_000 });
      await expect(heading).toHaveText(atWork(1));
      // The picture and its row say it. The heading does not say it again.
      await expect(notes).toHaveText(say('A water pipe is split, behind the barrier.', 'Une conduite d’eau est fendue, derrière la barrière.'));
      await fold();
      await seek(sign(2, PRESERVED));
      await picture('19-one-line-stopped');
      await toTheEnd();
      await picture('20-second-line');
      await reach(sign(2, PRESERVED), start(PRESERVED));
      await press(start(PRESERVED));
      await expect(heading).toHaveText(atWork(2), { timeout: 30_000 });
      await goOut();
      await closePanel();

      // 7. Level three has a free place. A food is fitted there and starts at once.
      await farm(3);
      await goIn(11);
      await expect(button(room, say(/^Level plate/, /^Plaque de niveau/))).toHaveCount(0);
      const free = say(/^Free place · add a food/, /^Place libre · ajouter une nourriture/);
      await fold();
      await first();
      await seek(free);
      await picture('21-free-place');
      const add = button(panel, say('Add a food', 'Ajouter une nourriture'));
      await reach(free, add);
      await press(add);
      await choose(RATIONS);
      await expect(signs).toHaveCount(13, { timeout: 60_000 });
      await expect(button(room, free)).toHaveCount(0);
      await expect(heading).toHaveText(atWork(3), { timeout: 30_000 });
      await expect(notes).toHaveCount(0);
      await fold();
      await first();
      const wide = await hear('22-three-foods', 24_000);
      await climb('22-silos', 3);
      await seek(sign(2, CULTURED, WORKS));
      const vats = await hear('23-cultured-meals', 20_000);
      await toTheEnd();
      await picture('24-last-line');
      const loud = [beds, rations, gate, jars, wide, vats].flatMap(r => r.sources.filter(s => s.rms > -80 && s.gain > 0).map(s => s.clip));
      // Only the seven nearest sounds have a voice (AUDIO_PLAN §13.2). Each one is heard somewhere along the visit.
      for (const clip of ['farm', 'room/leaves', 'belt', 'room/jars', 'room/stir', 'room/step']) expect(loud.some(name => name === clip || name.startsWith(`${clip}-`)), clip).toBe(true);

      // 8. The hours go by and the sulfur is used up. That line stands still
      // under its red lamp and its empty container. The two others go on.
      const title = say('Durations', 'Durées'), dial = page.getByRole('dialog', { name: title, exact: true });
      const pace = dial.getByRole('slider', { name: say('Shared pace', 'Rythme commun') });
      await press(button(page, title));
      await expect(pace).toBeInViewport({ ratio: .99 });
      const face = (await pace.boundingBox())!, position = { x: face.width * QUICK.x, y: face.height * QUICK.y };
      if (size === 'phone') await pace.tap({ position });
      else await pace.click({ position });
      await expect(pace).toHaveAttribute('aria-valuetext', '×1200');
      await expect(button(room, sign(1, PRESERVED, STARVED))).toHaveCount(1, { timeout: 180_000 });
      await press(button(dial, say('Reset ×1', 'Rétablir ×1')));
      await expect(pace).toHaveAttribute('aria-valuetext', '×1');
      await page.keyboard.press('Escape');
      await expect(dial).toHaveCount(0);
      await expect(room).toBeVisible();
      await expect(heading).toHaveText(atWork(2));
      await expect(notes).toHaveCount(0);
      await first();
      await seek(sign(1, PRESERVED));
      await picture('25-sulfur-lacks');
      await reach(sign(1, PRESERVED), stop(PRESERVED));
      await picture('26-its-row');
      // The hours have gone by: the same place under another light.
      await fold();
      await climb('26-other-hour');

      // 9. Nobody serves: dark, still, silent and empty.
      await unfold();
      const make = await openBlock(panel, 'make', pressLine);
      const hands = make.locator('.production-workforce input'), apply = button(make, say('Apply', 'Appliquer'));
      await wheelTo(hands);
      await press(hands);
      await page.keyboard.press('Control+a');
      await page.keyboard.type('0');
      await wheelTo(apply);
      await press(apply);
      await expect(notes).toContainText(say('No one is on duty here.', 'Personne n’est de service ici.'), { timeout: 30_000 });
      await fold();
      await first();
      await page.waitForTimeout(5000);
      await picture('27-nobody');
      expect(clips(await hear('28-nobody-silent', 4000))).toBe('');
      await goOut();
      await closePanel();
      expect(errors).toEqual([]);
    });
  });
}
