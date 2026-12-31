/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.226 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.224, 14.237 | docs/MANUAL_PLAN.md §10.202 | docs/ANIMATION.md §33 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.226 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.224, 14.237 | docs/MANUAL_PLAN.md §10.202 | docs/ANIMATION.md §33 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/DESIGN_SYSTEM_APP.md §14.224 | docs/MANUAL_PLAN.md §10.202 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/DESIGN_SYSTEM_APP.md §14.224 | docs/MANUAL_PLAN.md §10.202 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** Each title starts on its own seeded proof database with telescopeRoom.sql, at
 * normal speed. The order of the accessory and the upgrade are given on the
 * screen. Every title is filmed with its sound. */
import { expect as assertion, test, type Locator } from '@playwright/test';
import { telescopeRangePc } from '@atg/shared';
import { formatMetric } from '../../client/src/i18n/displayUnits';
import { siteName } from '../../client/src/i18n/genericMine';
import { interiorLabels } from '../../client/src/i18n/interiorLabels';
import { term } from '../../client/src/i18n/catalogue';
import { blockOf, openBlock } from '../tests/panelBlocks';
import { roomCut } from '../tests/roomCut';
import { button } from './channelSteps';
import { confirmSpend } from './confirmUnlock';
import { places } from './earGauge';
import { plantFilm } from './plantFilm';
import { tabTo } from './tabTo';
import { LANGUAGES, VIEWS } from './views';
import { wheelTo } from './wheelTo';

const expect = assertion.configure({ timeout: 20_000 });
/** The other three worlds of the seed. The home world is the one that every visit opens first. */
const WORLDS = { sarn: 'Sarn', ilmar: 'Ilmar', tovik: 'Tovik' } as const;

for (const [size, options] of VIEWS) for (const lang of LANGUAGES) {
  test(`Inside the telescope · ${size} ${lang}`, async ({}, info) => {
    test.setTimeout(1_200_000);
    const say = <T>(en: T, fr: T) => (lang === 'fr' ? fr : en);
    await plantFilm(info, 'telescope-room', size, lang, options, async page => {
      // The telescope of the home world has its own air in the colony.
      await expect.poll(async () => (await places(page)).filter(p => p.clip === 'telescope' && p.power > 0).length).toBeGreaterThan(0);
    }, async ({ page, press, picture, hear, panel, marker, openPlot, closePanel, fits }) => {
      const errors: string[] = [];
      page.on('pageerror', e => errors.push(e.message));
      const words = interiorLabels[lang];
      const room = page.getByRole('region', { name: words.inside.telescope, exact: true });
      const camera = page.locator('.room-console');
      const enter = button(panel, say('Go inside', 'Entrer'));
      const line = room.locator('.room-plate > div:first-of-type > p'), notes = room.locator('.room-notes');
      /** The range of a full crew, written as the panel writes it. */
      const sees = (level: 1 | 2 | 3) => `${marker(level)} · ` + words.telescopeLine(formatMetric(lang, telescopeRangePc(level), 'pc', 0));
      const telescope = (level: number) => openPlot(0, new RegExp(' — ' + siteName(lang, { key: 'telescope', recipe: null, works: null }) + ' ' + marker(level), 'i'));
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
      /** From the foot of the mount up to the bowl, a picture at the top, then the first view again. */
      const climb = async (tag: string) => {
        const sign = button(room, duty), high = () => sign.evaluate(el => parseFloat(el.style.top));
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
      const seek = async (name: RegExp) => {
        const key = button(room, name);
        for (let i = 0; i < 20 && await key.getAttribute('data-shown') !== 'true'; i++) {
          const { way, x, area } = await placeOf(key);
          await move(way ?? (x > area.width / 2 ? right : left));
        }
        await expect(key).toHaveAttribute('data-shown', 'true');
        return key;
      };
      const pressLine = async (row: Locator) => { await wheelTo(row); await press(row); };
      const clips = (reading: { sources: { clip: string }[] }) => reading.sources.map(s => s.clip).join(' ');
      const heard = (reading: { sources: { clip: string; rms: number; gain: number }[] }) => reading.sources.filter(s => s.rms > -80 && s.gain > 0).map(s => s.clip);
      const table = say(/^Plotting table/, /^Table de tracé/), bench = say(/^Accessory bench/, /^Établi des accessoires/), duty = say(/^Duty board/, /^Tableau de service/), plate = say(/^Level plate/, /^Plaque de niveau/);
      const hands = blockOf(panel, 'shift').locator('.production-workforce input');
      /** From the picture to a control of the panel, which only shows it. */
      const reach = async (name: RegExp, control: Locator, tag: string) => {
        await fold();
        await first();
        await press(await seek(name));
        await expect(control).toBeFocused();
        await expect(control).toBeInViewport();
        await expect(page.getByTestId('spend-review')).toHaveCount(0);
        await picture(tag);
      };
      const setCrew = async (n: number) => {
        await unfold();
        const shift = await openBlock(panel, 'shift', pressLine), apply = button(shift, say('Apply', 'Appliquer'));
        await wheelTo(hands);
        await press(hands);
        await page.keyboard.press('Control+a');
        await page.keyboard.type(String(n));
        await wheelTo(apply);
        await press(apply);
      };

      /** From the table to the galaxy chart, which opens on this world. */
      const chart = async (world: string, tag: string) => {
        await fold();
        await first();
        const place = await seek(table);
        if (size === 'small') { await tabTo(place); await page.keyboard.press('Enter'); }
        else await press(place);
        await expect(room).toHaveCount(0);
        await expect(page.getByRole('complementary', { name: world, exact: true })).toBeVisible({ timeout: 60_000 });
        await page.waitForTimeout(1500);
        await picture(tag);
      };

      // 1. Level one: the foot of the great dish that turns, its bowl, the table, the bench.
      await picture('01-colony');
      await telescope(1);
      await picture('02-door');
      await goIn(1);
      await expect(line).toHaveText(sees(1));
      await expect(notes).toHaveCount(0);
      await page.waitForTimeout(4000);
      await picture('03-first-view');
      await fold();
      await climb('03-up-to-the-bowl');
      await roomCut(room, lang, picture);
      await first();
      const calm = await hear('04-dish-and-steps', 24_000);
      await toTheEnd();
      await picture('05-plates');

      // 2. The bench leads to its order. The article then stands on it.
      const make = button(panel, say('Fabricate ', 'Fabriquer ') + term(lang, 'signal_mirror'));
      await reach(bench, panel.locator('[data-use-target^="make:"]').locator(':focus'), '06-accessories');
      await expect(line).toHaveText(sees(1));
      await wheelTo(make);
      await press(make);
      await confirmSpend(page);
      await expect(button(room, new RegExp(`${bench.source} · ${term(lang, 'signal_mirror')}$`, 'i'))).toHaveCount(1, { timeout: 60_000 });
      await fold();
      await first();
      await seek(bench);
      const work = await hear('07-bench-at-work', 16_000);

      // 3. The duty board leads to the number of the crew. Nobody serves: lamps out, dark table, still dish under its own sky, silence.
      await reach(duty, hands, '08-crew');
      await setCrew(0);
      await expect(notes).toHaveText(words.unstaffed, { timeout: 30_000 });
      await expect(line).toHaveText(`${marker(1)} · ${words.telescopeDark}`);
      await fold();
      await first();
      await page.waitForTimeout(5000);
      await picture('09-nobody');
      expect(clips(await hear('10-nobody-silent', 4000))).toBe('');
      await setCrew(10);
      await expect(notes).toHaveCount(0, { timeout: 30_000 });
      await fold();
      await first();
      await picture('11-served-again');
      await goOut();

      // 4. Level two with a cracked petal: the comparison dish in the open, the weather desk, a wider sky.
      await travel(WORLDS.sarn, 'hot');
      await telescope(2);
      await goIn(2);
      await expect(line).toHaveText(sees(2));
      await expect(notes).toHaveText(words.telescopeDamaged);
      await fold();
      await first();
      await page.waitForTimeout(4000);
      await picture('12-cracked-petal');
      await climb('12-missing-petal');
      await toTheEnd();
      await picture('13-light-table');
      const second = await hear('14-second-wing', 16_000);
      await chart(WORLDS.sarn, '15-chart');

      // 5. Level three: both comparison dishes, the phase column.
      await travel(WORLDS.ilmar, 'cold');
      await telescope(3);
      await goIn(3);
      await expect(line).toHaveText(sees(3));
      await expect(notes).toHaveCount(0);
      await expect(button(room, plate)).toHaveCount(0);
      await fold();
      await first();
      await page.waitForTimeout(4000);
      await picture('16-level-three');
      await climb('16-bowl-of-level-three');
      await toTheEnd();
      await picture('17-phase-column');
      const third = await hear('18-third-wing', 16_000);
      await goOut();
      // Only the seven nearest sounds have a voice (AUDIO_PLAN §13.2). Each one is heard somewhere along the visit.
      const loud = [calm, work, second, third].flatMap(heard);
      for (const clip of ['slide', 'room/finish', 'room/step']) expect(loud.some(name => name === clip || name.startsWith(`${clip}-`)), clip).toBe(true);

      // 6. Too few people: a smaller circle on the same table. Then the works of the next level.
      await travel(WORLDS.tovik, 'temperate');
      await telescope(1);
      await goIn(1);
      await expect(notes).toHaveText(words.telescopeShort);
      await expect(line).not.toHaveText(sees(1));
      await fold();
      await first();
      await page.waitForTimeout(4000);
      await picture('19-smaller-circle');
      const raise = button(panel, say(/→ L2$/, /→ N2$/));
      await reach(plate, raise, '20-level');
      await press(raise);
      await confirmSpend(page);
      await expect(notes).toHaveText(words.telescopeWorks, { timeout: 60_000 });
      await fold();
      await first();
      await page.waitForTimeout(3000);
      await picture('21-works');
      expect(clips(await hear('22-works-silent', 4000))).toBe('');
      await goOut();
      expect(errors).toEqual([]);
    });
  });
}
