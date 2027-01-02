/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-114 | docs/DESIGN_SYSTEM_APP.md §14.202 | docs/MANUAL_PLAN.md §10.180 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/DESIGN_SYSTEM_APP.md §14.187 | docs/MANUAL_PLAN.md §10.166 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/DESIGN_SYSTEM_APP.md §14.187 | docs/MANUAL_PLAN.md §10.166 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** Each title starts on its own seeded proof database with homesRoom.sql, at
 * normal speed and with the development dial enabled. The dial of the time
 * window brings each part of the day. Every title is filmed with its sound. */
import { roomCut } from '../tests/roomCut';
import { expect as assertion, test, type Locator } from '@playwright/test';
import { blockOf, openBlock } from '../tests/panelBlocks';
import { button } from './channelSteps';
import { places } from './earGauge';
import { plantFilm } from './plantFilm';
import { tabTo } from './tabTo';
import { LANGUAGES, VIEWS } from './views';
import { wheelTo } from './wheelTo';
import { cameraKeys } from './cameraKeys';

const expect = assertion.configure({ timeout: 20_000 });
/** On the scale of the dial, from its centre, at 0.42 of its width. */
const TURN = { quick: { x: .917, y: .547 }, quickest: { x: .8, y: .8 } } as const;

for (const [size, options] of VIEWS) for (const lang of LANGUAGES) {
  test(`Inside the homes · ${size} ${lang}`, async ({}, info) => {
    test.setTimeout(1_200_000);
    const say = <T>(en: T, fr: T) => (lang === 'fr' ? fr : en);
    await plantFilm(info, 'homes-room', size, lang, options, async page => {
      await expect.poll(async () => (await places(page)).filter(p => p.clip === 'residential').length).toBe(3);
    }, async ({ page, press, picture, hear, panel, marker, openPlot, closePanel, fits }) => {
      const errors: string[] = [];
      page.on('pageerror', e => errors.push(e.message));
      const room = page.getByRole('region', { name: say('Inside the homes', 'Dans les habitations'), exact: true });
      const camera = page.locator('.room-console'), signs = room.locator('.room-sign');
      const enter = button(panel, say('Go inside', 'Entrer'));
      const line = room.locator('.room-plate > div:first-of-type > p'), notes = room.locator('.room-notes');
      const PARTS = {
        morning: say('morning', 'matin'), work: say('work hours', 'heures de travail'),
        evening: say('evening', 'soir'), night: say('night', 'nuit'),
      };
      const part = (name: keyof typeof PARTS) => new RegExp(` · ${PARTS[name]}$`);
      const homes = (level: number) => openPlot(level - 1, new RegExp(' — (habitations|residential) ' + marker(level), 'i'));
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
      const first = () => move(say('First view', 'Première vue'));
      const along = camera.locator('.surface-bearing > span').last();
      const toTheEnd = async () => {
        for (let i = 0; i < 30 && !/100\s*%/.test(await along.innerText()); i++) await move(right);
        await expect(along).toContainText(/100\s*%/);
      };
      const seek = async (name: RegExp) => {
        const key = button(room, name);
        for (let i = 0; i < 14 && await key.getAttribute('data-shown') !== 'true'; i++)
          await move(await key.evaluate(el => parseFloat(el.style.left) > el.parentElement!.clientWidth / 2) ? right : left);
        await expect(key).toHaveAttribute('data-shown', 'true');
        return key;
      };

      // The time window stands in the header, over the room as over the colony.
      const title = say('Durations', 'Durées'), dial = page.getByRole('dialog', { name: title, exact: true });
      const pace = dial.getByRole('slider', { name: say('Shared pace', 'Rythme commun') });
      const run = async (speed: keyof typeof TURN, until: () => Promise<void>) => {
        const factor = speed === 'quick' ? '×1200' : '×3600';
        await press(button(page, title));
        await expect(pace).toBeInViewport({ ratio: .99 });
        const box = (await pace.boundingBox())!, position = { x: box.width * TURN[speed].x, y: box.height * TURN[speed].y };
        if (size === 'phone') await pace.tap({ position });
        else await pace.click({ position });
        await expect(pace).toHaveAttribute('aria-valuetext', factor);
        await until();
        await press(button(dial, say('Reset ×1', 'Rétablir ×1')));
        await expect(pace).toHaveAttribute('aria-valuetext', '×1');
        await page.keyboard.press('Escape');
        await expect(dial).toHaveCount(0);
        // One Escape closes one thing: the captain is still inside.
        await expect(room).toBeVisible();
      };
      /** Wait for the start of a part of the day, never for its last minutes. */
      const until = async (name: keyof typeof PARTS) => {
        await run('quick', async () => {
          await expect(line).not.toHaveText(part(name), { timeout: 90_000 });
          await expect(line).toHaveText(part(name), { timeout: 90_000 });
        });
        await expect(line).toHaveText(part(name));
        await page.waitForTimeout(1500);
      };
      const clips = (reading: { sources: { clip: string }[] }) => reading.sources.map(s => s.clip).join(' ');

      // 1. The house at level one, in the evening: everybody is home.
      await picture('01-colony');
      await homes(1);
      await picture('02-door');
      await goIn(10);
      await expect(line).toContainText(say(/ residents · /, / habitants · /));
      await expect(notes).toHaveCount(0);
      await picture('03-first-view');
      await until('evening');
      await fold();
      await roomCut(room, lang, picture);
      await first();
      const table = await hear('04-evening', 26_000);
      expect(clips(table)).toContain('room/step');
      await toTheEnd();
      await picture('05-evening-seniors');

      // 2. Each place leads to its reading or its control, and changes nothing.
      const people = page.getByRole('dialog', { name: say('Planet stats', 'Bilan planétaire'), exact: true });
      for (const [name, tag] of [
        [say(/^Homes ·/, /^Logements ·/), '06-homes'],
        [say(/^Children’s floor ·/, /^Étage des enfants ·/), '07-children'],
        [say(/^Seniors’ corner ·/, /^Coin des aînés ·/), '08-seniors'],
      ] as const) {
        await first();
        const place = await seek(name);
        if (size === 'small') { await tabTo(place); await page.keyboard.press('Enter'); }
        else await press(place);
        await expect(people.getByRole('tab', { name: 'Population', exact: true })).toHaveAttribute('aria-selected', 'true');
        await picture(tag);
        await page.keyboard.press('Escape');
        await expect(people).toHaveCount(0);
        await expect(room).toBeVisible();
      }
      const inspection = page.getByRole('dialog', { name: say('Stock inspection', 'Inspection des stocks') });
      const water = button(room, say(/^Water ·/, /^Eau ·/));
      await first();
      if (size === 'small') { await tabTo(water); await page.keyboard.press('Enter'); }
      else {
        const canvas = room.locator('.room-canvas canvas'), area = (await canvas.boundingBox())!;
        const at = async () => { const b = (await water.boundingBox())!; return { x: b.x + b.width / 2 - area.x, y: b.y + b.height / 2 - area.y }; };
        for (let i = 0; i < 14 && ((await at()).x < 30 || (await at()).x > area.width - 30); i++) await move((await at()).x < 30 ? left : right);
        const position = await at();
        if (size === 'phone') await canvas.tap({ position });
        else {
          await page.mouse.move(area.x + position.x, area.y + position.y);
          await expect(room.locator('.room-tag')).toHaveText((await water.getAttribute('aria-label'))!);
          await canvas.click({ position });
        }
      }
      await expect(inspection.getByRole('heading', { name: say('Water', 'Eau'), exact: true })).toBeVisible();
      await picture('09-stock');
      await page.keyboard.press('Escape');
      await expect(inspection).toHaveCount(0);
      const shift = blockOf(panel, 'shift');
      const pressLine = async (line: Locator) => { await wheelTo(line); await press(line); };
      const shown = async (name: RegExp, control: Locator, tag: string) => {
        await fold();
        await first();
        await press(await seek(name));
        await expect(control).toBeFocused();
        await expect(control).toBeInViewport();
        await expect(page.getByTestId('spend-review')).toHaveCount(0);
        await picture(tag);
      };
      await shown(say(/^Duty board/, /^Tableau de service/), shift.locator('.crew-slider__field input'), '10-crew');
      await shown(say(/^Level plate/, /^Plaque de niveau/), button(panel, say(/→ L2$/, /→ N2$/)), '11-level');

      // 3. Night: beds taken, small lamps, and everything still readable.
      await fold();
      await until('night');
      await first();
      await hear('12-night', 12_000);
      await toTheEnd();
      await picture('13-night-end');
      await goOut();
      await closePanel();

      // 4. Level two in the morning, with a damaged roof, then its repair.
      await homes(2);
      await goIn(10);
      await until('morning');
      await expect(notes).toContainText(say('The building is damaged.', 'Le bâtiment est endommagé.'));
      await fold();
      await first();
      const morning = await hear('14-morning-damaged', 20_000);
      await toTheEnd();
      await picture('15-glazed-wing');
      await unfold();
      await openBlock(panel, 'integrity', pressLine);
      const repair = button(panel, say('Review repair', 'Vérifier la réparation')), review = page.getByTestId('spend-review');
      await wheelTo(repair);
      await press(repair);
      await expect(review).toBeVisible();
      await press(review.locator('.unlock-confirm'));
      await expect(review).toHaveCount(0);
      await expect(notes).toContainText(say('The building is under repair.', 'Le bâtiment est en réparation.'), { timeout: 30_000 });
      await fold();
      await first();
      await picture('16-repair');
      await goOut();
      await closePanel();

      // 5. Level three during the work hours: fewer adults, every wing in use.
      await homes(3);
      await goIn(9);
      await expect(button(room, say(/^Level plate/, /^Plaque de niveau/))).toHaveCount(0);
      await until('work');
      await expect(notes).toHaveCount(0);
      await fold();
      await first();
      const day = await hear('17-work-hours', 30_000);
      await move(right);
      await picture('18-middle');
      await toTheEnd();
      const wing = await hear('19-last-wing', 20_000);
      const heard = [table, morning, day, wing].map(clips).join(' ');
      for (const clip of ['residential', 'room/step', 'tap']) expect(heard, clip).toContain(clip);

      // 6. Nobody serves: the residents stay and manage alone.
      await unfold();
      const hands = shift.locator('input[type=number]'), apply = button(shift, say('Apply', 'Appliquer'));
      await openBlock(panel, 'shift', pressLine);
      await wheelTo(hands);
      await press(hands);
      await page.keyboard.press('Control+a');
      await page.keyboard.type('0');
      await wheelTo(apply);
      await press(apply);
      await expect(notes).toContainText(say('The residents manage alone.', 'Les habitants se débrouillent seuls.'), { timeout: 30_000 });
      await expect(signs).toHaveCount(9, { timeout: 60_000 });
      await fold();
      await first();
      await picture('20-nobody-serves');

      // 7. The days go by and the shelves empty. The kitchen says it, with its words.
      await run('quickest', async () => {
        await expect(notes).toContainText(say('Running short here: food.', 'On va manquer ici de : nourriture.'), { timeout: 240_000 });
      });
      await first();
      await picture('21-food-short');
      await goOut();
      await closePanel();
      expect(errors).toEqual([]);
    });
  });
}
