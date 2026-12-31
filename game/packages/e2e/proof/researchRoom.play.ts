/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.218 | docs/DESIGN_SYSTEM_APP.md §14.229 | docs/MANUAL_PLAN.md §10.207 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.218 | docs/DESIGN_SYSTEM_APP.md §14.229 | docs/MANUAL_PLAN.md §10.207 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** Each title starts on its own seeded proof database with researchRoom.sql, at
 * normal speed. The captain orders the accessory, the crew and the works on the
 * screen, and pays no study. Every title is filmed with its sound. */
import { expect as assertion, test, type Locator } from '@playwright/test';
import { term } from '../../client/src/i18n/catalogue';
import { siteName } from '../../client/src/i18n/genericMine';
import { interiorLabels } from '../../client/src/i18n/interiorLabels';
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
  test(`Inside the research center · ${size} ${lang}`, async ({}, info) => {
    test.setTimeout(1_200_000);
    const say = <T>(en: T, fr: T) => (lang === 'fr' ? fr : en);
    await plantFilm(info, 'research-room', size, lang, options, async page => {
      // The center of the home world has its own air in the colony.
      await expect.poll(async () => (await places(page)).filter(p => p.clip === 'research_center' && p.power > 0).length).toBeGreaterThan(0);
    }, async ({ page, press, picture, hear, panel, marker, openPlot, closePanel, fits }) => {
      const errors: string[] = [];
      page.on('pageerror', e => errors.push(e.message));
      const words = interiorLabels[lang];
      const room = page.getByRole('region', { name: words.inside.research_center, exact: true });
      const camera = page.locator('.room-console');
      const enter = button(panel, say('Go inside', 'Entrer'));
      const line = room.locator('.room-plate > div:first-of-type > p'), notes = room.locator('.room-notes');
      const serves = (level: number, percent: string) => new RegExp(`^${marker(level)} · ` + say(`Study service at ${percent}%$`, `Service d’étude à ${percent}\\s?%$`), 'u');
      const center = (level: number) => openPlot(0, new RegExp(' — ' + siteName(lang, { key: 'research_center', recipe: null, works: null }) + ' ' + marker(level), 'i'));
      const worlds = page.getByRole('navigation', { name: say('Main', 'Navigation principale'), exact: true })
        .getByRole('group', { name: say('Planets', 'Planètes'), exact: true });
      const travel = async (name: string, climate: string) => {
        await press(button(worlds, name));
        await expect(page.locator('.planet-scene')).toHaveAttribute('data-climate', climate, { timeout: 30_000 });
        await expect(page.getByTestId('planet-canvas')).toHaveAttribute('data-surface', 'geology', { timeout: 60_000 });
        await page.waitForTimeout(1800);
      };
      const table = say(/^Reading table/, /^Table de lecture/), bench = say(/^Accessory bench/, /^Établi des accessoires/);
      const duty = say(/^Duty board/, /^Tableau de service/), plate = say(/^Level plate/, /^Plaque de niveau/);
      const goIn = async (level: number) => {
        await wheelTo(enter);
        await press(enter);
        await expect(button(room, say('Back to the colony', 'Retour à la colonie'))).toBeFocused();
        // The table is there whatever becomes of the center.
        await expect(button(room, table)).toHaveCount(1, { timeout: 60_000 });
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
      const pressLine = async (row: Locator) => { await wheelTo(row); await press(row); };
      const clips = (reading: { sources: { clip: string }[] }) => reading.sources.map(s => s.clip).join(' ');
      const heard = (reading: { sources: { clip: string; rms: number; gain: number }[] }) => reading.sources.filter(s => s.rms > -80 && s.gain > 0).map(s => s.clip);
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
      const vault = page.getByRole('dialog', { name: say('Technology Constellation', 'Constellation technologique'), exact: true });
      /** The table opens the technologies over the room. Closing them gives the room back. */
      const toTechnologies = async (tag: string) => {
        await fold();
        await first();
        const key = await seek(table);
        if (size === 'small') { await tabTo(key); await page.keyboard.press('Enter'); }
        else await press(key);
        await expect(vault).toBeVisible();
        await expect(page.getByTestId('spend-review')).toHaveCount(0);
        await picture(tag);
        await page.keyboard.press('Escape');
        await expect(vault).toHaveCount(0);
        await expect(room).toBeVisible();
      };

      // 1. Level one: the reading table under the pyramid, the samples, the bench.
      await picture('01-colony');
      await center(1);
      await picture('02-door');
      await goIn(1);
      await expect(line).toHaveText(serves(1, '100'));
      await expect(notes).toHaveCount(0);
      await page.waitForTimeout(4000);
      await picture('03-first-view');
      await fold();
      await roomCut(room, lang, picture);
      await first();
      const calm = await hear('04-table-and-steps', 24_000);
      await toTheEnd();
      await picture('05-lens-bench');
      await toTechnologies('06-technologies');

      // 2. The bench leads to its order. The article then stands on it.
      const suite = term(lang, 'survey_suite'), make = button(panel, say('Fabricate ', 'Fabriquer ') + suite);
      await reach(bench, panel.locator('[data-use-target^="make:"]').locator(':focus'), '07-accessories');
      await wheelTo(make);
      await press(make);
      await confirmSpend(page);
      await expect(button(room, new RegExp(`${bench.source} · ${suite}$`, 'i'))).toHaveCount(1, { timeout: 60_000 });
      await fold();
      await first();
      await seek(bench);
      const work = await hear('08-bench-at-work', 16_000);

      // 3. The duty board leads to the number of the crew. Nobody serves: dark, still, silent and empty.
      await reach(duty, hands, '09-crew');
      await setCrew(0);
      await expect(notes).toHaveText(words.unstaffed, { timeout: 30_000 });
      await fold();
      await first();
      await page.waitForTimeout(5000);
      await picture('10-nobody');
      expect(clips(await hear('11-nobody-silent', 4000))).toBe('');
      await setCrew(50);
      await expect(notes).toHaveCount(0, { timeout: 30_000 });
      // A mixed crew loses a little on its first day together, and no note says so.
      await expect(line).toHaveText(serves(1, '(9\\d|100)'));
      await fold();
      await first();
      await picture('12-served-again');
      await goOut();

      // 4. Level two with a cracked pane: the archive towers and the cold stores.
      await travel(WORLDS.sarn, 'hot');
      await center(2);
      await goIn(2);
      await expect(line).toHaveText(serves(2, '100'));
      await expect(notes).toHaveText(words.researchDamaged);
      await fold();
      await first();
      await page.waitForTimeout(4000);
      await picture('13-cracked-pane');
      await toTheEnd();
      await picture('14-archive');
      const second = await hear('15-drawers', 20_000);
      await goOut();

      // 5. Level three: the arc and the heads over the table, the dark monoliths and their desk.
      await travel(WORLDS.ilmar, 'cold');
      await center(3);
      await goIn(3);
      await expect(line).toHaveText(serves(3, '100'));
      await expect(notes).toHaveCount(0);
      await expect(button(room, plate)).toHaveCount(0);
      await fold();
      await first();
      await page.waitForTimeout(4000);
      await picture('16-arc-and-heads');
      await toTheEnd();
      await picture('17-comparison-desk');
      const third = await hear('18-third-wing', 16_000);
      await goOut();
      // Only the seven nearest sounds have a voice (AUDIO_PLAN §13.2). Each one is heard somewhere along the visit.
      const loud = [calm, work, second, third].flatMap(heard);
      for (const clip of ['wheel', 'slide', 'tray', 'room/keys', 'room/finish', 'room/step']) expect(loud.some(name => name === clip || name.startsWith(`${clip}-`)), clip).toBe(true);

      // 6. Too few people: slower machines and dark desk lamps. Then the works of the next level.
      await travel(WORLDS.tovik, 'temperate');
      await center(1);
      await goIn(1);
      await expect(notes).toHaveText(words.researchShort);
      await expect(line).not.toHaveText(serves(1, '100'));
      await fold();
      await first();
      await page.waitForTimeout(4000);
      await picture('19-short-crew');
      const raise = button(panel, say(/→ L2$/, /→ N2$/));
      await reach(plate, raise, '20-level');
      await press(raise);
      await confirmSpend(page);
      await expect(notes).toHaveText(words.researchWorks, { timeout: 60_000 });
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
