/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/DESIGN_SYSTEM.md §§7, 9 | docs/MANUAL_PLAN.md §10.188 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/DESIGN_SYSTEM.md §§7, 9 | docs/MANUAL_PLAN.md §10.188 */
/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.202 | docs/DESIGN_SYSTEM_APP.md §14.210 | docs/MANUAL_PLAN.md §10.188 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.202 | docs/DESIGN_SYSTEM_APP.md §14.210 | docs/MANUAL_PLAN.md §10.188 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** Each title starts on its own seeded proof database with fuelcellRoom.sql, at
 * normal speed: three plants at home, and one on a second world that lacks silicon.
 * Every title is filmed with its sound. */
import { roomCut } from '../tests/roomCut';
import { expect as assertion, test, type Locator } from '@playwright/test';
import { interiorLabels } from '../../client/src/i18n/interiorLabels';
import { term } from '../../client/src/i18n/catalogue';
import { resourceName } from '../../client/src/i18n/terms';
import { blockOf, openBlock } from '../tests/panelBlocks';
import { cameraKeys } from './cameraKeys';
import { button } from './channelSteps';
import { confirmSpend } from './confirmUnlock';
import { places } from './earGauge';
import { plantFilm } from './plantFilm';
import { tabTo } from './tabTo';
import { LANGUAGES, VIEWS, wheelIn } from './views';
import { wheelTo } from './wheelTo';

const expect = assertion.configure({ timeout: 20_000 });
/** The second world of the seed. The home world is the one that every visit opens first. */
const SARN = 'Sarn';

for (const [size, options] of VIEWS) for (const lang of LANGUAGES) {
  test(`Inside the fuel cell plant · ${size} ${lang}`, async ({}, info) => {
    test.setTimeout(1_500_000);
    const say = <T>(en: T, fr: T) => (lang === 'fr' ? fr : en);
    await plantFilm(info, 'fuelcell-room', size, lang, options, async page => {
      await expect.poll(async () => (await places(page)).filter(p => p.clip === 'fuelcell_plant' && p.power > 0).length).toBe(3);
    }, async ({ page, press, picture, hear, panel, marker, openPlot, closePanel, fits }) => {
      const errors: string[] = [];
      page.on('pageerror', e => errors.push(e.message));
      const words = interiorLabels[lang];
      const room = page.getByRole('region', { name: words.inside.fuelcell_plant, exact: true });
      const camera = page.locator('.room-console'), signs = room.locator('.room-sign');
      const enter = button(panel, say('Go inside', 'Entrer'));
      const line = room.locator('.room-plate > div:first-of-type > p'), notes = room.locator('.room-notes');
      const running = (level: number) => say(new RegExp(`^L${level} · Fuel cells · \\d+% of full pace`, 'i'), new RegExp(`^N${level} · Piles à combustible · \\d+\\s?% du plein rythme`, 'iu'));
      const plant = (level: number, plot = level - 1) => openPlot(plot, new RegExp(' — (usine de piles|fuel cell plant) ' + marker(level), 'i'));
      const worlds = page.getByRole('navigation', { name: say('Main', 'Navigation principale'), exact: true })
        .getByRole('group', { name: say('Planets', 'Planètes'), exact: true });
      const travel = async (name: string, climate: string) => {
        await press(button(worlds, name));
        await expect(page.locator('.planet-scene')).toHaveAttribute('data-climate', climate, { timeout: 30_000 });
        await expect(page.getByTestId('planet-canvas')).toHaveAttribute('data-surface', 'geology', { timeout: 60_000 });
        await page.waitForTimeout(1800);
      };
      const goIn = async (level: number, objects: number) => {
        await wheelTo(enter);
        const start = performance.now();
        await press(enter);
        await expect(button(room, say('Back to the colony', 'Retour à la colonie'))).toBeFocused();
        await expect(signs).toHaveCount(objects, { timeout: 60_000 });
        // The picture has projected every pin. Record the wait from the
        // player's click, including the first load and the input device.
        info.annotations.push({ type: 'room-open', description: `${size} ${lang} L${level} · ${Math.round(performance.now() - start)} ms` });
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
      const move = async (name: string) => { await cameraKeys(camera, press); await press(button(camera, name)); await page.waitForTimeout(700); };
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
        const toward = async () => {
          const { way, area, x, y } = await placeOf(key);
          if (way) return way;
          const over = await camera.boundingBox();
          return over && area.x + x > over.x - 8 && area.y + y > over.y - 8 ? right : null;
        };
        for (let i = 0; i < 20; i++) {
          const way = await toward();
          if (!way) break;
          await move(way);
        }
        expect(await toward()).toBeNull();
        return key;
      };
      const review = page.getByTestId('spend-review');
      const pressLine = async (row: Locator) => { await wheelTo(row); await press(row); };
      /** From the picture to a control of the panel, which only shows it. */
      const reach = async (name: RegExp, control: Locator, tag?: string) => {
        await fold();
        await first();
        await press(await seek(name));
        await expect(panel).toBeVisible();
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
      // The bench has a finishing tip of its own, which goes on during a stop of the line.
      const machines = ['belt', 'slide', 'pump', 'platform', 'transformer', 'room/charge', 'saw', 'fan'];
      const BANKS = say(/^Press and banks/, /^Presse et bancs/), BENCH = say(/^Accessory bench/, /^Établi des accessoires/), DESK = say(/^Control desk/, /^Pupitre de commande/);
      const stockOf = (resource: 'crystal_hot' | 'silicon' | 'fuel_cells') => new RegExp(`^${resourceName(lang, resource)} ·`, 'i');

      // Observe a fixed stock pin. Its position follows the camera even when it
      // is out of frame. Both vertical keys stay enabled at the top of a close view.
      const climb = async <T>(look: () => Promise<T>) => {
        await cameraKeys(camera, press);
        if (await button(camera, up).isDisabled()) return look();
        const pin = button(room, stockOf('fuel_cells')), height = () => pin.evaluate(el => parseFloat(el.style.top));
        const start = await height();
        let delta = Infinity;
        for (let i = 0; i < 40 && delta > 1; i++) {
          const before = await height();
          await move(up);
          delta = Math.abs(await height() - before);
        }
        expect(delta).toBeLessThanOrEqual(1);
        expect(await height()).toBeGreaterThan(start + 40);
        const seen = await look();
        await first();
        return seen;
      };

      // 1. The first crystal at level one: from the saw to the gate.
      await picture('01-colony');
      await plant(1);
      await picture('02-door');
      await goIn(1, 8);
      await expect(line).toHaveText(running(1));
      await expect(notes).toHaveCount(0);
      await picture('03-first-view');
      await fold();
      await roomCut(room, lang, picture);
      await first();
      const line1 = await hear('04-saw-press-and-banks', 30_000);
      await move(right);
      await climb(() => picture('04-leaning-banks-and-tank'));
      await bring(stockOf('fuel_cells'));
      const turret = await hear('05-turret-and-rack', 20_000);
      await toTheEnd();
      await picture('06-bench-and-gate');

      // 2. The rack of crystals opens its stock, with a pointer or with the keys.
      const inspection = page.getByRole('dialog', { name: say('Stock inspection', 'Inspection des stocks') });
      const rack = button(room, stockOf('crystal_hot'));
      await first();
      if (size === 'small') { await tabTo(rack); await page.keyboard.press('Enter'); }
      else {
        await bring(stockOf('crystal_hot'));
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
      const make = blockOf(panel, 'make'), hands = make.locator('[data-room-desk="shift"] input[type="number"]');
      await reach(say(/^Duty board/, /^Tableau de service/), hands, '08-crew');
      await reach(BANKS, retool, '09-crystal');
      await reach(DESK, rate, '10-pace');
      await reach(say(/^Level plate/, /^Plaque de niveau/), button(panel, say(/→ L2$/, /→ N2$/)), '11-level');
      await reach(BENCH, panel.locator('[data-use-target^="make:"]').locator(':focus'), '12-accessories');
      await expect(line).toHaveText(running(1));

      // 4. An accessory: the bench gets its part, its maker and its sound.
      const cracker = button(panel, say('Fabricate ', 'Fabriquer ') + term(lang, 'cell_cracker'));
      await wheelTo(cracker);
      await press(cracker);
      await confirmSpend(page);
      const ordered = button(room, new RegExp(`${BENCH.source} · ${term(lang, 'cell_cracker')}$`, 'i'));
      await expect(ordered).toHaveCount(1, { timeout: 60_000 });
      await fold();
      await first();
      await seek(BENCH);
      const bench = await hear('13-bench-at-work', 16_000);

      // 5. A pause: lights out, dark banks, the crew under its lamps. The bench goes on.
      await setRate('Home', '0');
      await expect(notes).toHaveText(words.cellsPaused, { timeout: 30_000 });
      await fold();
      await first();
      await page.waitForTimeout(8000);
      const paused = clips(await hear('14-paused', 9000));
      for (const clip of machines) expect(paused, clip).not.toContain(clip);
      // The last ones arrive within a minute of the stop.
      await page.waitForTimeout(45_000);
      await picture('15-lamps-at-rest');
      await climb(() => picture('15-dark-banks-under-the-sky'));
      await seek(BENCH);
      await picture('16-bench-goes-on');
      await setRate('End', '100');
      await expect(notes).toHaveCount(0, { timeout: 30_000 });
      await fold();
      await first();
      await picture('17-running-again');

      // 6. Another crystal. The first change may be free and at once. The next one
      // stops the plant, and a new die for the press waits behind the barrier.
      const change = async (good: RegExp) => {
        await reach(BANKS, retool);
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
      await expect(notes).toHaveText(words.cellsRefit, { timeout: 30_000 });
      await expect(signs).toHaveCount(3, { timeout: 60_000 });
      await fold();
      await first();
      await picture('19-refit');
      expect(clips(await hear('20-refit-silent', 4000))).toBe('');
      await goOut();

      // 7. Level two around a broken insulator: the transformers and their bars.
      await plant(2);
      await goIn(2, 8);
      await expect(line).toHaveText(running(2));
      await expect(notes).toHaveText(words.cellsDamaged);
      await fold();
      await first();
      await picture('21-broken-insulator');
      if (await button(camera, up).isEnabled()) await move(up);
      const power = await hear('22-transformers', 20_000);
      await first();
      await move(right);
      await climb(() => picture('22-banks-and-bars'));
      await toTheEnd();
      await picture('23-end-of-level-two');
      await goOut();

      // 8. Level three: the discharge coil, and four cells on each seat of the turret.
      await plant(3);
      await goIn(3, 7);
      await expect(button(room, say(/^Level plate/, /^Plaque de niveau/))).toHaveCount(0);
      await expect(line).toHaveText(running(3));
      await expect(notes).toHaveCount(0);
      await fold();
      await first();
      await roomCut(room, lang, name => picture('24-' + name));
      await first();
      await bring(stockOf('fuel_cells'));
      const wide = await hear('24-four-cells-on-the-turret', 24_000);
      await toTheEnd();
      if (await button(camera, up).isEnabled()) await move(up);
      await picture('25-control-house-and-stair');
      const coil = await climb(() => hear('25-coil-and-four-tips', 20_000));
      await bring(stockOf('fuel_cells'));
      await picture('26-four-cells');
      const loud = [line1, turret, bench, power, wide, coil].flatMap(r => r.sources.filter(s => s.rms > -80 && s.gain > 0).map(s => s.clip));
      // Only the seven nearest sounds have a voice (AUDIO_PLAN §13.2). Each one is heard somewhere along the visit.
      for (const clip of ['fuelcell_plant', 'belt', 'room/charge', 'saw', 'fan']) expect(loud.some(name => name === clip || name.startsWith(`${clip}-`)), clip).toBe(true);
      expect(loud.some(name => /^room\/step-[1-6]$/.test(name)), 'steps').toBe(true);

      await goOut();

      // 9. The plant of the second world has no silicon: its silo is empty inside a red frame, the line stands.
      await travel(SARN, 'hot');
      await plant(1);
      // The DNA of Sarn, fixed by its seed, stops this plant at level 1: no level plate.
      await goIn(1, 7);
      await expect(notes).toHaveText(words.cellsMissing(resourceName(lang, 'silicon')));
      await fold();
      await first();
      const starved = clips(await hear('27-no-silicon', 9000));
      for (const clip of machines) expect(starved, clip).not.toContain(clip);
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
      await expect(notes).toHaveText(words.unstaffed, { timeout: 30_000 });
      await fold();
      await first();
      await page.waitForTimeout(5000);
      await picture('29-nobody');
      await climb(() => picture('29-sky-without-a-crew'));
      expect(clips(await hear('30-nobody-silent', 4000))).toBe('');
      await goOut();
      expect(errors).toEqual([]);
    });
  });
}
