/** @spec docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.238 | docs/MANUAL_PLAN.md §10.214 | docs/ANIMATION.md §34 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.238 | docs/MANUAL_PLAN.md §10.214 | docs/ANIMATION.md §34 | docs/AUDIO_PLAN.md §13 */
/** Each title starts on its own seeded proof database with siteRoom.sql, at normal
 * speed. The captain resumes, suspends and staffs the works on the screen: four sites,
 * each in another state, two of them followed to their end. Every title is filmed with its sound. */
import { expect as assertion, test, type Locator } from '@playwright/test';
import { siteName } from '../../client/src/i18n/genericMine';
import { interiorLabels } from '../../client/src/i18n/interiorLabels';
import { resourceName } from '../../client/src/i18n/terms';
import { worksLabels } from '../../client/src/i18n/worksLabels';
import { button } from './channelSteps';
import { plantFilm } from './plantFilm';
import { roomCut } from '../tests/roomCut';
import { tabTo } from './tabTo';
import { LANGUAGES, VIEWS } from './views';
import { wheelTo } from './wheelTo';

const expect = assertion.configure({ timeout: 20_000 });

for (const [size, options] of VIEWS) for (const lang of LANGUAGES) {
  test(`Inside the building sites · ${size} ${lang}`, async ({}, info) => {
    test.setTimeout(1_200_000);
    const say = <T>(en: T, fr: T) => (lang === 'fr' ? fr : en);
    await plantFilm(info, 'site-room', size, lang, options, async page => {
      await expect(page.locator('.planet-tile-keyboard-target[data-occupied="true"]')).toHaveCount(4);
    }, async ({ page, press, picture, hear, panel, openPlot, closePanel, fits }) => {
      const errors: string[] = [];
      page.on('pageerror', e => errors.push(e.message));
      const words = interiorLabels[lang], stages = worksLabels[lang].stage;
      const called = (key: 'waterworks' | 'casino' | 'telescope' | 'smelter') => siteName(lang, { key, recipe: null, works: null });
      const region = (name: string) => page.getByRole('region', { name, exact: true });
      const camera = page.locator('.room-console'), enter = button(panel, say('Go inside', 'Entrer'));
      const toggle = panel.getByTestId('work-toggle'), dial = panel.getByTestId('work-crew'), account = panel.getByTestId('works-account');
      const first = async () => { await press(button(camera, say('First view', 'Première vue'))); await page.waitForTimeout(700); };
      const fold = async (room: Locator) => {
        if (await panel.isVisible()) await press(button(room, words.fold));
        await expect(panel).toBeHidden();
      };
      const unfold = async (room: Locator) => {
        if (!await panel.isVisible()) await press(button(room, words.unfold));
        await expect(panel).toBeVisible();
      };
      /** The picture is there at every reading: a new stage never leaves the place black. */
      const never = async (room: Locator) => {
        await expect(room.locator('.room-canvas canvas')).toBeVisible();
        await expect(room.locator('.room-loading')).toHaveCount(0);
      };
      const goIn = async (plot: number, key: Parameters<typeof called>[0], stage: string) => {
        await openPlot(plot, new RegExp(' — ' + called(key), 'i'));
        await wheelTo(enter);
        await press(enter);
        const room = region(words.site(called(key)));
        await expect(button(room, words.leave)).toBeFocused();
        await expect(camera).toBeVisible({ timeout: 60_000 });
        await expect(room).toHaveAttribute('data-room', 'site');
        await expect(room.locator('.room-plate [role=status]')).toHaveText(stage);
        await expect(page.getByTestId('planet-canvas')).toBeHidden();
        // A site has no marker: its orders stay in the panel.
        await expect(room.locator('.room-sign')).toHaveCount(0);
        await fits(room);
        return room;
      };
      const goOut = async (room: Locator) => {
        await page.keyboard.press('Escape');
        await expect(room).toHaveCount(0);
        await expect(enter).toBeFocused();
        await closePanel();
      };
      const order = async (room: Locator, name: string, after: string) => {
        await unfold(room);
        await expect(toggle).toHaveAccessibleName(name);
        // The small desk gives its orders with the keyboard alone.
        if (size === 'small') { await tabTo(toggle); await page.keyboard.press('Enter'); }
        else { await wheelTo(toggle); await press(toggle); }
        await expect(toggle).toHaveAccessibleName(after);
      };
      const stop = say('Suspend works', 'Suspendre les travaux'), go = say('Resume works', 'Reprendre les travaux');
      const clips = (reading: { sources: { clip: string }[] }) => reading.sources.map(s => s.clip);

      // 1. The waterworks in its grounds, stopped by its captain: nobody, dark, silent, and one cause.
      await picture('01-colony');
      let room = await goIn(0, 'waterworks', stages.grounds);
      const notes = () => room.locator('.room-notes'), stage = () => room.locator('.room-plate [role=status]');
      await expect(notes()).toHaveText(words.siteSuspended);
      await fold(room);
      await page.waitForTimeout(3000);
      await picture('02-grounds-stopped');
      expect(clips(await hear('03-stopped-silent', 4000))).toEqual([]);

      // 2. The works start again: the crew comes back, and the structure follows while it is watched.
      await order(room, go, stop);
      await expect(notes()).toHaveCount(0);
      await fold(room);
      await picture('04-grounds-at-work');
      await expect(stage()).toHaveText(stages.structure, { timeout: 90_000 });
      await never(room);
      await picture('05-structure-comes');
      const busy = await hear('06-structure-at-work', 16_000);
      await order(room, stop, go);
      await expect(notes()).toHaveText(words.siteSuspended);
      await expect(account).toHaveAttribute('data-state', 'suspended');
      await fold(room);
      await page.waitForTimeout(3000);
      await picture('07-structure-stopped');
      await roomCut(room, lang, picture);

      // 3. Resumed once more, then semi-finished, then the finished room in the same picture.
      await order(room, go, stop);
      await fold(room);
      await expect(stage()).toHaveText(stages.semi, { timeout: 150_000 });
      await never(room);
      await page.waitForTimeout(2000);
      await picture('08-semi-finished');
      const late = await hear('09-semi-at-work', 12_000);
      const finished = region(words.inside.waterworks);
      await expect(finished).toBeVisible({ timeout: 180_000 });
      await expect(finished).toHaveAttribute('data-room', 'waterworks');
      await expect(finished.locator('.room-sign').first()).toBeAttached({ timeout: 60_000 });
      await never(finished);
      await page.waitForTimeout(2500);
      await picture('10-finished-room');
      await goOut(finished);
      const heard = [busy, late].flatMap(r => r.sources.filter(s => s.rms > -80 && s.gain > 0).map(s => s.clip));
      expect(heard.some(name => name.startsWith('room/step')), 'steps').toBe(true);
      expect(heard.some(name => name.startsWith('room/crane') || name.startsWith('room/hoist') || name.startsWith('room/hook')), 'the crane').toBe(true);

      // 4. A telescope without a crew: the works crawl, nobody is there. The captain sends one.
      room = await goIn(2, 'telescope', stages.structure);
      await expect(notes()).toHaveText(words.siteNobody);
      await fold(room);
      await first();
      await picture('11-nobody');
      await unfold(room);
      await wheelTo(dial);
      await expect(dial).toHaveValue('0');
      await tabTo(dial);
      await page.keyboard.press('End');
      await expect(dial).not.toHaveValue('0');
      const send = button(panel, say('Change the crew', 'Changer l’équipe'));
      await wheelTo(send);
      await press(send);
      await expect(notes()).toHaveCount(0);
      await fold(room);
      await page.waitForTimeout(3000);
      await picture('12-crew-sent');
      await goOut(room);

      // 5. A smelter out of uranium: still, with the good that lacks.
      room = await goIn(3, 'smelter', stages.grounds);
      await expect(notes()).toHaveText(words.siteMissing(resourceName(lang, 'uranium')));
      await fold(room);
      await page.waitForTimeout(3000);
      await picture('13-missing-good');
      await goOut(room);

      // 6. A casino from its structure to its end. It has no room yet: the colony comes back with one line.
      room = await goIn(1, 'casino', stages.structure);
      await fold(room);
      await picture('14-casino-structure');
      await order(room, go, stop);
      await fold(room);
      await expect(stage()).toHaveText(stages.semi, { timeout: 90_000 });
      await never(room);
      await page.waitForTimeout(2000);
      await picture('15-casino-semi-finished');
      await expect(room).toHaveCount(0, { timeout: 240_000 });
      await expect(page.locator('.planet-notice')).toHaveText(words.siteDone(called('casino')));
      await expect(page.getByTestId('planet-canvas')).toBeVisible();
      await expect(panel).toBeVisible();
      await expect(enter).toHaveCount(0);
      await picture('16-back-in-the-colony');
      expect(errors).toEqual([]);
    });
  });
}
