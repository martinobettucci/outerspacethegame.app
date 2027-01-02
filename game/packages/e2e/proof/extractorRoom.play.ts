/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.237 | docs/DESIGN_SYSTEM_APP.md §§14.207, 14.237 | docs/MANUAL_PLAN.md §10.185 | docs/ANIMATION.md §40 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.237 | docs/DESIGN_SYSTEM_APP.md §§14.207, 14.237 | docs/MANUAL_PLAN.md §10.185 | docs/ANIMATION.md §40 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 | docs/MANUAL_PLAN.md §10.185 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 | docs/MANUAL_PLAN.md §10.185 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** Each title starts on its own seeded proof database with extractorRoom.sql, at
 * normal speed and with the development dial enabled. The dial of the time
 * window uses up the last crystal of the home world. Every title is filmed with its sound. */
import { roomCut } from '../tests/roomCut';
import { expect as assertion, test, type Locator } from '@playwright/test';
import { siteName } from '../../client/src/i18n/genericMine';
import { blockOf, openBlock } from '../tests/panelBlocks';
import { cameraKeys } from './cameraKeys';
import { button } from './channelSteps';
import { places } from './earGauge';
import { plantFilm } from './plantFilm';
import { tabTo } from './tabTo';
import { LANGUAGES, VIEWS } from './views';
import { wheelTo } from './wheelTo';

const expect = assertion.configure({ timeout: 20_000 });
/** On the scale of the dial, from its centre, at 0.42 of its width: ×1200. */
const QUICK = { x: .917, y: .547 };
/** The other three worlds of the seed. The home world is the one that every visit opens first. */
const WORLDS = { sarn: 'Sarn', ilmar: 'Ilmar', tovik: 'Tovik' } as const;

for (const [size, options] of VIEWS) for (const lang of LANGUAGES) {
  test(`Inside the crystal extractor · ${size} ${lang}`, async ({}, info) => {
    test.setTimeout(1_500_000);
    const say = <T>(en: T, fr: T) => (lang === 'fr' ? fr : en);
    await plantFilm(info, 'extractor-room', size, lang, options, async page => {
      // One extractor at work on the home world.
      await expect.poll(async () => (await places(page)).filter(p => p.clip === 'crystal_extractor' && p.power > 0).length).toBe(1);
    }, async ({ page, press, picture, hear, panel, marker, openPlot, closePanel, fits }) => {
      const errors: string[] = [];
      page.on('pageerror', e => errors.push(e.message));
      const room = page.getByRole('region', { name: say('Inside the crystal extractor', 'Dans l’extracteur de cristaux'), exact: true });
      const camera = page.locator('.room-console');
      const enter = button(panel, say('Go inside', 'Entrer'));
      const line = room.locator('.room-plate > div:first-of-type > p'), notes = room.locator('.room-notes');
      const running = (what: string) => say(new RegExp(`${what} · \\d+% of full pace`), new RegExp(`${what} · \\d+\\s?% du plein rythme`, 'u'));
      const extractor = (level: number) => openPlot(0, new RegExp(' — ' + siteName(lang, { key: 'crystal_extractor', recipe: null, works: null }) + ' ' + marker(level), 'i'));
      const worlds = page.getByRole('navigation', { name: say('Main', 'Navigation principale'), exact: true })
        .getByRole('group', { name: say('Planets', 'Planètes'), exact: true });
      const travel = async (name: string, climate: string) => {
        await press(button(worlds, name));
        await expect(page.locator('.planet-scene')).toHaveAttribute('data-climate', climate, { timeout: 30_000 });
        await expect(page.getByTestId('planet-canvas')).toHaveAttribute('data-surface', 'geology', { timeout: 60_000 });
        await page.waitForTimeout(1800);
      };
      const SPIRES = say(/^Crystal spires/, /^Aiguilles de cristal/), ARMS = say(/^Arm desk/, /^Pupitre des bras/);
      const goIn = async (level: number) => {
        await wheelTo(enter);
        await press(enter);
        await expect(button(room, say('Back to the colony', 'Retour à la colonie'))).toBeFocused();
        await expect(button(room, SPIRES)).toBeAttached({ timeout: 60_000 });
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
      const bring = async (key: Locator) => {
        for (let i = 0; i < 20; i++) { const { way } = await placeOf(key); if (!way) break; await move(way); }
        expect((await placeOf(key)).way).toBeNull();
      };
      /** From the washing up to the point of the tallest spire, a picture at the top, then the first view again. */
      const climb = async (tag: string) => {
        // On a wide screen the whole height is in view already, and the two keys stay off.
        if (await button(camera, up).isDisabled()) { await picture(tag); return; }
        const sign = button(room, SPIRES), high = () => sign.evaluate(el => parseFloat(el.style.top)), foot = await high();
        // The view has reached the top once a press no longer moves the picture.
        for (let i = 0, last = -Infinity; i < 40 && Math.abs(await high() - last) > 1; i++) { last = await high(); await move(up); }
        expect(await high()).toBeGreaterThan(foot + 40);
        await picture(tag);
        await first();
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
      const machines = ['shaker', 'room/beam', 'jet', 'pump'];

      // 1. Level one: one arm over the living spires, in the open. The washing stands at their foot.
      await picture('01-colony');
      await extractor(1);
      await picture('02-door');
      await goIn(1);
      await expect(line).toContainText(running(say('Virid crystal', 'Cristal Virid')));
      await expect(notes).toHaveCount(0);
      await picture('03-first-view');
      await fold();
      await roomCut(room, lang, picture);
      await first();
      const bed = await hear('04-spires-arm-and-washing', 26_000);
      await climb('05-top-of-the-spires');
      const store = button(room, say(/^Virid crystal ·/, /^Cristal Virid ·/));
      await bring(store);
      const shelves = await hear('05-check-and-racks', 16_000);
      await toTheEnd();
      await picture('06-racks-and-gate');

      // 2. A rack opens its stock, with a pointer or with the keys.
      const inspection = page.getByRole('dialog', { name: say('Stock inspection', 'Inspection des stocks') });
      await first();
      if (size === 'small') { await tabTo(store); await page.keyboard.press('Enter'); }
      else {
        // On a phone the camera controls may lie over the rack: slide on until it is clear of them.
        const covered = async () => {
          const box = (await store.boundingBox())!, over = (await camera.boundingBox())!;
          return box.x + box.width / 2 > over.x - 8 && box.y + box.height / 2 > over.y - 8;
        };
        for (let i = 0; i < 20; i++) {
          const way = (await placeOf(store)).way ?? (await covered() ? right : null);
          if (!way) break;
          await move(way);
        }
        expect(await covered()).toBe(false);
        const { area } = await placeOf(store), box = (await store.boundingBox())!;
        const position = { x: box.x + box.width / 2 - area.x, y: box.y + box.height / 2 - area.y };
        if (size === 'phone') await canvas.tap({ position });
        else {
          await page.mouse.move(area.x + position.x, area.y + position.y);
          await expect(room.locator('.room-tag')).toHaveText((await store.getAttribute('aria-label'))!);
          await canvas.click({ position });
        }
      }
      await expect(inspection.getByRole('heading', { name: say('Virid crystal', 'Cristal Virid'), exact: true })).toBeVisible();
      await picture('07-stock');
      await page.keyboard.press('Escape');
      await expect(inspection).toHaveCount(0);

      // 3. Each place of work leads to its control, and changes nothing.
      const retool = button(panel, say('Retool', 'Changer d’outillage'));
      const make = blockOf(panel, 'make'), hands = make.locator('.production-workforce input');
      await reach(say(/^Duty board/, /^Tableau de service/), hands, '08-crew');
      await reach(SPIRES, retool, '09-deposit');
      await reach(ARMS, rate, '10-pace');
      await expect(line).toContainText(running(say('Virid crystal', 'Cristal Virid')));

      // 4. A pause: the beams go out first, the bed stands still, everybody waits under a lamp. The sky stays.
      await setRate('Home', '0');
      await expect(notes).toHaveText(say('The extractor is paused: the production rate starts it again.', 'L’extracteur est en pause : le rythme de production le relance.'), { timeout: 30_000 });
      await fold();
      await first();
      // The pieces in the air land and the rollers empty: longer on a slow display.
      await page.waitForTimeout(30_000);
      const paused = clips(await hear('11-paused', 9000));
      for (const clip of machines) expect(paused, clip).not.toContain(clip);
      await page.waitForTimeout(60_000);
      await picture('12-arms-at-rest');
      await setRate('End', '100');
      await expect(notes).toHaveCount(0, { timeout: 30_000 });
      await fold();
      await first();
      const again = await hear('13-running-again', 9000);

      // 5. The hours go by and the deposit gives its last crystal: grey stumps, red lamp.
      const title = say('Durations', 'Durées'), dial = page.getByRole('dialog', { name: title, exact: true });
      const pace = dial.getByRole('slider', { name: say('Shared pace', 'Rythme commun') });
      await press(button(page, title));
      await expect(pace).toBeInViewport({ ratio: .99 });
      const plate = (await pace.boundingBox())!, position = { x: plate.width * QUICK.x, y: plate.height * QUICK.y };
      if (size === 'phone') await pace.tap({ position });
      else await pace.click({ position });
      await expect(pace).toHaveAttribute('aria-valuetext', '×1200');
      await expect(notes).toHaveText(say('The deposit is used up: nothing is left to cut here.', 'Le gisement est épuisé : il ne reste rien à tailler ici.'), { timeout: 180_000 });
      await press(button(dial, say('Reset ×1', 'Rétablir ×1')));
      await expect(pace).toHaveAttribute('aria-valuetext', '×1');
      await page.keyboard.press('Escape');
      await expect(dial).toHaveCount(0);
      await expect(room).toBeVisible();
      await first();
      await picture('14-deposit-used-up');
      await reach(SPIRES, retool);
      await goOut();

      // 6. Level two on another world: a second arm, more spires, another crystal, a broken guard behind its barrier.
      await travel(WORLDS.sarn, 'hot');
      await extractor(2);
      await goIn(2);
      await expect(line).toContainText(running(say('Ignis crystal', 'Cristal Ignis')));
      await expect(notes).toHaveText(say('The extractor is damaged: its broken arm guard is behind the barrier.', 'L’extracteur est endommagé : son capot de bras cassé est derrière la barrière.'));
      await fold();
      await first();
      await picture('15-two-arms-damaged');
      const pair = await hear('16-two-arms', 16_000);
      await toTheEnd();
      await picture('17-end-of-level-two');
      await reach(say(/^Level plate/, /^Plaque de niveau/), button(panel, say(/→ L3$/, /→ N3$/)), '18-level');
      await goOut();

      // 7. Level three: a third arm, the tallest spires, the dish and the violet posts.
      await travel(WORLDS.ilmar, 'cold');
      await extractor(3);
      await goIn(3);
      await expect(line).toContainText(running(say('Glace crystal', 'Cristal Glace')));
      await expect(notes).toHaveCount(0);
      await expect(button(room, say(/^Level plate/, /^Plaque de niveau/))).toHaveCount(0);
      await fold();
      await first();
      await picture('19-three-arms');
      await climb('19-dish-and-tallest-spire');
      const wide = await hear('20-three-arms', 20_000);
      await toTheEnd();
      await picture('21-full-racks');
      const loud = [bed, shelves, again, pair, wide].flatMap(r => r.sources.filter(s => s.rms > -80 && s.gain > 0).map(s => s.clip));
      // Only the seven nearest sounds have a voice (AUDIO_PLAN §13.2). Each one is heard somewhere along the visit.
      for (const clip of ['shaker', 'room/beam', 'jet', 'room/step']) expect(loud.some(name => name === clip || name.startsWith(`${clip}-`)), clip).toBe(true);

      // 8. Nobody serves: its lamps are out, nothing moves, nobody is there. Only the sky stays.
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
      await picture('22-nobody');
      expect(clips(await hear('23-nobody-silent', 4000))).toBe('');
      await goOut();

      // 9. An extractor that its empty deposit had stopped before the visit.
      await travel(WORLDS.tovik, 'hot');
      await extractor(1);
      await goIn(1);
      await expect(notes).toHaveText(say('The deposit is used up: nothing is left to cut here.', 'Le gisement est épuisé : il ne reste rien à tailler ici.'));
      await expect(line).toContainText(say(/Ignis crystal · 0%/, /Cristal Ignis · 0\s?%/u));
      await fold();
      await first();
      await picture('24-stopped-extractor');
      const still = clips(await hear('25-stopped-silent', 6000));
      for (const clip of machines) expect(still, clip).not.toContain(clip);
      await goOut();
      expect(errors).toEqual([]);
    });
  });
}
