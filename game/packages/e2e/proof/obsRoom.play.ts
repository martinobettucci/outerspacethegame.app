/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.223 | docs/DESIGN_SYSTEM_APP.md §14.234 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.223 | docs/DESIGN_SYSTEM_APP.md §14.234 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.214 | docs/DESIGN_SYSTEM_APP.md §14.225 | docs/MANUAL_PLAN.md §10.203 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.214 | docs/DESIGN_SYSTEM_APP.md §14.225 | docs/MANUAL_PLAN.md §10.203 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** Each title starts on its own seeded proof database with obsRoom.sql, at
 * normal speed. The captain orders the article, the works and the fire of a
 * garrison on the screen, so the battle seen from the room is a true one. A
 * volley leaves every minute. Every title is filmed with its sound. */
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
/** The worlds of the seed. The home world is the one that every visit opens first. */
const HOME = 'Calder', WORLDS = { sarn: 'Sarn', ilmar: 'Ilmar', tovik: 'Tovik' } as const;
const VISITOR = 'Ash Petrel';

for (const [size, options] of VIEWS) for (const lang of LANGUAGES) {
  test(`Inside the observation station · ${size} ${lang}`, async ({}, info) => {
    test.setTimeout(1_500_000);
    const say = <T>(en: T, fr: T) => (lang === 'fr' ? fr : en);
    await plantFilm(info, 'obs-room', size, lang, options, async page => {
      // The station of the home world: its own air, as its rooms are heard from inside only.
      await expect.poll(async () => (await places(page)).filter(p => p.clip === 'obs_station' && p.power > 0).length).toBeGreaterThan(0);
    }, async ({ page, press, picture, hear, panel, marker, openPlot, closePanel, fits }) => {
      const errors: string[] = [];
      page.on('pageerror', e => errors.push(e.message));
      const words = interiorLabels[lang];
      const room = page.getByRole('region', { name: words.inside.obs_station, exact: true });
      const camera = page.locator('.room-console');
      const enter = button(panel, say('Go inside', 'Entrer'));
      const line = room.locator('.room-plate > div:first-of-type > p'), notes = room.locator('.room-notes');
      const guided = (level: number, percent: string) => new RegExp(`^${marker(level)} · ` + say(`Fighter guidance at ${percent}%$`, `Guidage des chasseurs à ${percent}\\s?%$`), 'u');
      const station = (level: number) => openPlot(0, new RegExp(' — ' + siteName(lang, { key: 'obs_station', recipe: null, works: null }) + ' ' + marker(level), 'i'));
      const worlds = page.getByRole('navigation', { name: say('Main', 'Navigation principale'), exact: true })
        .getByRole('group', { name: say('Planets', 'Planètes'), exact: true });
      const arrived = async (climate: string) => {
        await expect(page.locator('.planet-scene')).toHaveAttribute('data-climate', climate, { timeout: 30_000 });
        await expect(page.getByTestId('planet-canvas')).toHaveAttribute('data-surface', 'geology', { timeout: 60_000 });
        await page.waitForTimeout(1800);
      };
      const travel = async (name: string, climate: string) => { await press(button(worlds, name)); await arrived(climate); };
      const table = say(/^Guidance table/, /^Table de guidage/), bench = say(/^Accessory bench/, /^Établi des accessoires/);
      const duty = say(/^Duty board/, /^Tableau de service/), plate = say(/^Level plate/, /^Plaque de niveau/);
      const goIn = async (level: number) => {
        await wheelTo(enter);
        await press(enter);
        await expect(button(room, say('Back to the colony', 'Retour à la colonie'))).toBeFocused();
        // The table is there whatever becomes of the station.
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
      const shows = (name: string) => expect(button(room, name)).toHaveCount(1, { timeout: 60_000 });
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
      const garrison = page.getByRole('region', { name: say('Surface command', 'Commandement au sol') });
      /** From the table to the garrisons of this world, in the defence console. */
      const toGarrison = async (world: string, posts: number, tag: string) => {
        await fold();
        await first();
        const key = await seek(table);
        if (size === 'small') { await tabTo(key); await page.keyboard.press('Enter'); }
        else await press(key);
        await expect(garrison.getByRole('heading', { name: world, exact: true })).toBeVisible();
        await expect(garrison.locator('.def-choice')).toHaveCount(posts);
        await picture(tag);
      };
      const toColony = async (climate: string) => {
        await press(button(garrison, say('Open colony', 'Ouvrir la colonie')));
        await arrived(climate);
      };

      // 1. A calm watch: the sweep turns over two garrisons, and no enemy is made up.
      await picture('01-colony');
      const climate = (await page.locator('.planet-scene').getAttribute('data-climate'))!;
      await station(1);
      await picture('02-door');
      await goIn(1);
      await expect(line).toHaveText(guided(1, '100'));
      await expect(notes).toHaveCount(0);
      await shows(words.table(2, 0, null));
      await shows(words.bench(null));
      await picture('03-first-view');
      await fold();
      await roomCut(room, lang, picture);
      await first();
      const calm = await hear('04-calm-watch', 20_000);
      await toTheEnd();
      await picture('05-empty-bench');

      // 2. The duty board leads to the number of the crew. Half of it shortens the reach.
      // From here the room changes three times in the same canvas: a canvas that left the page was a black room.
      const drawn = (await room.locator('.room-canvas canvas').elementHandle())!;
      await reach(duty, hands, '06-crew');
      await setCrew(12);
      await expect(notes).toHaveText(words.obsShort, { timeout: 30_000 });
      await expect(line).not.toHaveText(guided(1, '100'));
      await fold();
      await first();
      await picture('07-short-crew');
      // Nobody serves: dark table, still sight, silence and an empty hall.
      await fold();
      await first();
      await move(right);
      const where = await along.innerText();
      await setCrew(0);
      await expect(notes).toHaveText(words.unstaffed, { timeout: 30_000 });
      await fold();
      // The camera stays where the captain left it while the room changes.
      await expect(along).toHaveText(where);
      await first();
      await page.waitForTimeout(5000);
      await picture('08-nobody');
      expect(clips(await hear('09-nobody-silent', 4000))).toBe('');
      await setCrew(28);
      await expect(notes).toHaveCount(0, { timeout: 30_000 });
      // A mixed crew loses a little on its first day together, and no note says so.
      await expect(line).toHaveText(guided(1, '(9\\d|100)'));
      await fold();
      await first();
      await picture('10-served-again');
      expect(await drawn.evaluate((node) => node.isConnected)).toBe(true);
      await toGarrison(HOME, 2, '11-garrisons');
      await toColony(climate);

      // 3. A station short of crew, then its works: dark table, scaffold, and nobody guides.
      await travel(WORLDS.tovik, 'hot');
      await station(1);
      await goIn(1);
      await expect(notes).toHaveText(words.obsShort);
      await shows(words.table(0, 0, null));
      const upgrade = button(panel, say(/→ L2$/, /→ N2$/));
      await reach(plate, upgrade, '12-level');
      await press(upgrade);
      await confirmSpend(page);
      await expect(notes).toHaveText(words.obsWorks, { timeout: 30_000 });
      await expect(button(room, bench)).toHaveCount(0);
      await fold();
      await first();
      await page.waitForTimeout(5000);
      await picture('13-works');
      await goOut();

      // 4. Level two, damaged: a lost panel of the dome behind the barrier, and the receiver.
      await travel(WORLDS.sarn, 'hot');
      await station(2);
      await goIn(2);
      await expect(line).toHaveText(guided(2, '100'));
      await expect(notes).toHaveText(words.obsDamaged);
      await shows(words.table(1, 0, null));
      await fold();
      await first();
      await picture('14-damaged');
      const receiver = await hear('15-receiver', 20_000);
      await toTheEnd();
      await picture('16-end-of-level-two');
      await goOut();

      // 5. Level three: three garrisons, and the ships that the board of the captain gives.
      await travel(WORLDS.ilmar, 'cold');
      await station(3);
      await goIn(3);
      await expect(line).toHaveText(guided(3, '100'));
      await expect(notes).toHaveCount(0);
      await expect(button(room, plate)).toHaveCount(0);
      await shows(words.table(3, 3, null));
      await fold();
      await first();
      await picture('17-ships-in-sight');
      await toTheEnd();
      const timing = await hear('18-timing-desks', 20_000);
      // The bench leads to its articles, and the captain orders one.
      const dampers = term(lang, 'flare_dampers');
      await reach(bench, panel.locator('[data-use-target^="make:"]').locator(':focus'), '19-articles');
      const make = button(panel, say('Fabricate ', 'Fabriquer ') + dampers);
      await wheelTo(make);
      await press(make);
      await confirmSpend(page);
      await expect(button(room, new RegExp(`${bench.source} · ${dampers}$`, 'i'))).toHaveCount(1, { timeout: 60_000 });
      await fold();
      await first();
      await seek(bench);
      const work = await hear('20-bench-at-work', 16_000);

      // 6. The captain orders the light turret to fire at the warship overhead.
      await toGarrison(WORLDS.ilmar, 3, '21-three-garrisons');
      await press(button(garrison, say(/^Light turret/, /^Tourelle légère/)));
      const order = say('Fire from ground', 'Tir depuis le sol'), fire = button(page, order);
      await wheelTo(fire);
      await press(fire);
      const review = page.getByRole('dialog', { name: order, exact: true });
      await expect(review).toContainText(VISITOR);
      await press(button(review, say('Confirm order', 'Confirmer l’ordre')));
      await expect(review).toHaveCount(0);
      await toColony('cold');
      await station(3);
      await goIn(3);
      await shows(words.table(3, 3, VISITOR));
      await fold();
      await first();
      await picture('22-battle');
      // A volley at least: the way of the shot leaves the turret on the table and ends at the ship.
      const battle = await hear('23-volley', 75_000);
      await seek(table);
      await picture('24-battle-table');
      await toTheEnd();
      await picture('25-posts-in-battle');
      await goOut();

      // Only the seven nearest sounds have a voice (AUDIO_PLAN §13.2). Each one is heard somewhere along the visit.
      const loud = [calm, receiver, timing, work, battle].flatMap(heard);
      for (const clip of ['slide', 'room/keys', 'room/finish', 'room/step']) expect(loud.some(name => name === clip || name.startsWith(`${clip}-`)), clip).toBe(true);
      expect(errors).toEqual([]);
    });
  });
}
