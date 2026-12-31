/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.233 | docs/DESIGN_SYSTEM_APP.md §§14.181, 14.237 | docs/MANUAL_PLAN.md §10.158 | docs/ANIMATION.md §36 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.233 | docs/DESIGN_SYSTEM_APP.md §§14.181, 14.237 | docs/MANUAL_PLAN.md §10.158 | docs/ANIMATION.md §36 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-114 | docs/DESIGN_SYSTEM_APP.md §14.202 | docs/MANUAL_PLAN.md §10.180 */
/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-59 | docs/AUDIO_PLAN.md §16 | docs/ASSET_PIPELINE.md §10.19 | docs/DAT.md §14.188 */
/** @verifies docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-59 | docs/AUDIO_PLAN.md §16 | docs/ASSET_PIPELINE.md §10.19 | docs/DAT.md §14.188 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/DESIGN_SYSTEM_APP.md §14.181 | docs/MANUAL_PLAN.md §10.158 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/DESIGN_SYSTEM_APP.md §14.181 | docs/MANUAL_PLAN.md §10.158 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** Each title starts on its own seeded proof database with waterRoom.sql, at
 * normal speed. Every title is filmed with its own sound. */
import { openBlock } from '../tests/panelBlocks';
import { roomCut } from '../tests/roomCut';
import { expect as assertion, test, type Locator } from '@playwright/test';
import { button } from './channelSteps';
import { places } from './earGauge';
import { plantFilm } from './plantFilm';
import { tabTo } from './tabTo';
import { LANGUAGES, VIEWS, wheelIn } from './views';
import { wheelTo } from './wheelTo';
import { cameraKeys } from './cameraKeys';

const expect = assertion.configure({ timeout: 20_000 });

for (const [size, options] of VIEWS) for (const lang of LANGUAGES) {
  test(`Inside the water plant · ${size} ${lang}`, async ({}, info) => {
    test.setTimeout(900_000);
    const say = <T>(en: T, fr: T) => (lang === 'fr' ? fr : en);
    await plantFilm(info, 'water-room', size, lang, options, async page => {
      await expect.poll(async () => (await places(page)).filter(p => p.clip === 'waterworks').length).toBe(3);
    }, async ({ page, press, picture, hear, panel, marker, openPlot, closePanel, fits }) => {
      const errors: string[] = [];
      page.on('pageerror', e => errors.push(e.message));
      const room = page.getByRole('region', { name: say('Inside the water plant', 'Dans la station d’eau'), exact: true });
      const camera = page.locator('.room-console'), signs = room.locator('.room-sign');
      const enter = button(panel, say('Go inside', 'Entrer'));
      const line = room.locator('.room-plate > div:first-of-type > p'), notes = room.locator('.room-notes');
      const running = (level: number, good: string) => new RegExp(`^${marker(level)} · ${good} · \\d+${say('% of full pace', '\\s?% du plein rythme')}`, 'iu');
      const rate = panel.getByRole('slider', { name: say('Run at', 'Régime'), exact: true });
      const inspection = page.getByRole('dialog', { name: say('Stock inspection', 'Inspection des stocks') });
      const plant = (level: number) => openPlot(level - 1, new RegExp(' — (station de pompage|waterworks) ' + marker(level), 'i'));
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
      const move = async (name: string) => { await cameraKeys(camera, press); await press(button(camera, name)); await page.waitForTimeout(700); };
      const right = say('Slide right', 'Aller à droite'), left = say('Slide left', 'Aller à gauche');
      const up = say('Look higher', 'Regarder plus haut'), down = say('Look lower', 'Regarder plus bas');
      const first = () => move(say('First view', 'Première vue'));
      /** From the terrace up to the canal, the sails and the nets, a picture at the top, then the first view again. */
      const climb = async (tag: string) => {
        await cameraKeys(camera, press);
        // On a wide screen the whole height is in view already, and the two keys stay off.
        if (await button(camera, up).isDisabled()) { await picture(tag); return; }
        const sign = button(room, say(/^Pump desk/, /^Pupitre des pompes/)), high = () => sign.evaluate(el => parseFloat(el.style.top));
        const foot = await high();
        // The view has reached the top once a press no longer moves the picture.
        for (let i = 0, last = -Infinity; i < 40 && Math.abs(await high() - last) > 1; i++) { last = await high(); await move(up); }
        expect(await high()).toBeGreaterThan(foot + 40);
        await picture(tag);
        await first();
      };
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
      // A place of work is a sign that is always seen. Slide until it is on the glass.
      const seek = async (name: RegExp) => {
        const key = button(room, name);
        for (let i = 0; i < 20 && await key.getAttribute('data-shown') !== 'true'; i++) {
          const { way, x, area } = await placeOf(key);
          await move(way ?? (x > area.width / 2 ? right : left));
        }
        await expect(key).toHaveAttribute('data-shown', 'true');
        return key;
      };
      const post = async (name: RegExp) => { await press(await seek(name)); };
      /** A stock carries no sign of its own: the camera goes to its place. */
      const bring = async (name: RegExp) => {
        const key = button(room, name);
        for (let i = 0; i < 20; i++) { const { way } = await placeOf(key); if (!way) break; await move(way); }
        expect((await placeOf(key)).way).toBeNull();
        return key;
      };
      const pressLine = async (row: Locator) => { await wheelTo(row); await press(row); };
      /** The block of the panel that holds the pace and the crew, open, with its key. */
      const works = async () => {
        await unfold();
        const work = await openBlock(panel, 'make', pressLine);
        return button(work, say('Apply', 'Appliquer'));
      };
      const shown = async (control: Locator, tag: string) => {
        await expect(control).toBeFocused();
        await expect(control).toBeInViewport();
        await expect(page.getByTestId('spend-review')).toHaveCount(0);
        await picture(tag);
      };
      const setRate = async (key: 'Home' | 'End', value: string) => {
        const apply = await works();
        await wheelTo(rate);
        await press(rate);
        await page.keyboard.press(key);
        await expect(rate).toHaveValue(value);
        await wheelTo(apply);
        await press(apply);
        await expect(apply).toHaveAttribute('data-preview', 'false');
      };
      const clips = (reading: { sources: { clip: string }[] }) => reading.sources.map(s => s.clip).join(' ');

      // 1. Water at level one, in the open under the aqueduct: from the feeds to the loading arm, then up to the canal.
      await picture('01-colony');
      await plant(1);
      await picture('02-door');
      await goIn(7);
      await expect(line).toHaveText(running(1, say('Water', 'Eau')));
      await expect(notes).toHaveCount(0);
      await picture('03-first-view');
      await fold();
      await climb('03-canal-and-sails');
      await roomCut(room, lang, picture);
      await first();
      const canal = await hear('04-tanks-and-pumps', 26_000);
      for (const clip of ['pump', 'channel', 'room/step']) expect(clips(canal), clip).toContain(clip);
      await toTheEnd();
      const arm = await hear('05-loading-arm', 20_000);
      for (const clip of ['draw', 'coupling']) expect(clips(arm), clip).toContain(clip);
      await first();

      // 2. The glass of a feed opens the stock, with a pointer or with the keys.
      await bring(say(/^Oxygen ·/, /^Oxygène ·/));
      const oxygen = button(room, say(/^Oxygen ·/, /^Oxygène ·/));
      if (size === 'small') { await tabTo(oxygen); await page.keyboard.press('Enter'); }
      else {
        const box = (await oxygen.boundingBox())!, area = (await canvas.boundingBox())!;
        const position = { x: box.x + box.width / 2 - area.x, y: box.y + box.height / 2 - area.y };
        if (size === 'phone') await canvas.tap({ position });
        else {
          await page.mouse.move(area.x + position.x, area.y + position.y);
          await expect(room.locator('.room-tag')).toHaveText((await oxygen.getAttribute('aria-label'))!);
          await canvas.click({ position });
        }
      }
      await expect(inspection.getByRole('heading', { name: say('Oxygen', 'Oxygène'), exact: true })).toBeVisible();
      await picture('06-stock');
      await page.keyboard.press('Escape');
      await expect(inspection).toHaveCount(0);

      // 3. Each place of work leads to its control, and changes nothing.
      const retool = button(panel, say('Retool', 'Changer d’outillage'));
      for (const [name, control, tag] of [
        [say(/^Duty board/, /^Tableau de service/), panel.locator('.production-workforce input'), '07-crew'],
        [say(/^Valve board/, /^Tableau de vannes/), retool, '08-recipe'],
        [say(/^Pump desk/, /^Pupitre des pompes/), rate, '09-pace'],
        [say(/^Level plate/, /^Plaque de niveau/), button(panel, say(/→ L2$/, /→ N2$/)), '10-level'],
      ] as const) {
        await fold();
        await first();
        await post(name);
        await shown(control, tag);
      }

      // 4. A pause stops the line and puts its lamps out. The sky stays. The crew walks to the
      // service lamp beside the pump desk, and waits there.
      await setRate('Home', '0');
      await expect(notes).toContainText(say('The line is paused.', 'La ligne est en pause.'), { timeout: 30_000 });
      await expect(line).toContainText(say(/ 0% /, /\b0\s?% /u));
      await fold();
      await first();
      await page.waitForTimeout(5000);
      const paused = await hear('11-paused', 9000);
      for (const clip of ['pump', 'channel', 'draw']) expect(clips(paused), clip).not.toContain(clip);
      // The last ones arrive within a minute of the stop. The desk is then in the middle of the picture.
      await page.waitForTimeout(50_000);
      await seek(say(/^Pump desk/, /^Pupitre des pompes/));
      await picture('12-line-at-rest');
      await setRate('End', '100');
      await expect(notes).toHaveCount(0, { timeout: 30_000 });
      await fold();
      await first();
      const again = await hear('13-running-again', 9000);
      expect(clips(again)).toContain('pump');

      // 5. Another recipe, chosen from the place. The first change may be free
      // and at once. The next one stops the line and takes the pipe down.
      const review = page.getByTestId('spend-review');
      const change = async (good: RegExp) => {
        await fold();
        await first();
        await post(say(/^Valve board/, /^Tableau de vannes/));
        await expect(retool).toBeFocused();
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
      if (await change(say(/heavy water/i, /eau lourde/i))) {
        await expect(line).toHaveText(running(1, say('Heavy water', 'Eau lourde')), { timeout: 30_000 });
        await expect(button(room, say(/^Deuterium ·/, /^Deutérium ·/))).toHaveCount(1);
        await fold();
        await first();
        await picture('14-other-feeds');
        expect(await change(say(/oxygen.*water/i, /oxygène.*eau/i))).toBe(false);
      }
      await expect(notes).toContainText(say('The pipes are being changed', 'Les conduites sont changées'), { timeout: 30_000 });
      await expect(signs).toHaveCount(3, { timeout: 60_000 });
      await fold();
      await first();
      await picture('15-refit');
      await move(right);
      expect(clips(await hear('16-refit-silent', 4000))).toBe('');
      await goOut();
      await closePanel();

      // 6. A damaged plant goes on at its pace around its leak.
      await plant(2);
      await goIn(7);
      await expect(line).toHaveText(running(2, say('Water', 'Eau')));
      await expect(notes).toContainText(say('The building is damaged.', 'Le bâtiment est endommagé.'));
      await fold();
      await first();
      await move(right);
      await picture('17-damaged');
      await climb('17-second-sails');
      await toTheEnd();
      await picture('18-more-tanks');
      await goOut();
      await closePanel();

      // 7. Heavy water at level three. Then nobody serves it.
      await plant(3);
      await goIn(6);
      await expect(line).toHaveText(running(3, say('Heavy water', 'Eau lourde')));
      await expect(button(room, say(/^Level plate/, /^Plaque de niveau/))).toHaveCount(0);
      await fold();
      await first();
      await move(right);
      const heavy = await hear('19-heavy-water', 35_000);
      const loud = (reading: typeof heavy, clip: string) => reading.sources.some(s => s.clip === clip && s.rms > -80 && s.gain > 0);
      for (const clip of ['return', 'pump']) expect(loud(heavy, clip), clip).toBe(true);
      // Only the seven nearest sounds have a voice (AUDIO_PLAN §13.2), so a busy
      // place can cover a tool. Each one is heard somewhere along the visit.
      for (const clip of ['wheel', 'rake', 'jet']) expect([canal, arm, again, heavy].some(r => loud(r, clip)), clip).toBe(true);
      await first();
      await climb('20-third-sails-and-nets');
      await toTheEnd();
      await picture('20-flow-meter');
      const apply = await works(), hands = panel.locator('.production-workforce input');
      await wheelTo(hands);
      await press(hands);
      await page.keyboard.press('Control+a');
      await page.keyboard.type('0');
      await wheelTo(apply);
      await press(apply);
      await expect(notes).toContainText(say('No one is on duty here.', 'Personne n’est de service ici.'), { timeout: 30_000 });
      await expect(signs).toHaveCount(6, { timeout: 60_000 });
      await fold();
      await first();
      await picture('21-nobody');
      expect(clips(await hear('22-nobody-silent', 4000))).toBe('');
      await goOut();
      await closePanel();
      expect(errors).toEqual([]);
    });
  });
}
