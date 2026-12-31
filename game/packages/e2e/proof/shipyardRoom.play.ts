/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.231 | docs/MANUAL_PLAN.md §10.209 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.231 | docs/MANUAL_PLAN.md §10.209 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** Each title starts on its own seeded proof database with shipyardRoom.sql, at
 * normal speed: no order comes to its end during the visit. The captain orders
 * a hull, an accessory, an engine and a level on the screen. The hour and the
 * weather over each slip are those of its world. Every title is filmed with its sound. */
import { roomCut } from '../tests/roomCut';
import { expect as assertion, test, type Locator } from '@playwright/test';
import { titleTerm } from '../../client/src/i18n/catalogue';
import { crewWords } from '../../client/src/i18n/construction';
import { t as en } from '../../client/src/i18n/en';
import { fr } from '../../client/src/i18n/fr';
import { siteName } from '../../client/src/i18n/genericMine';
import { interiorLabels } from '../../client/src/i18n/interiorLabels';
import { resourceName } from '../../client/src/i18n/terms';
import { blockOf, openBlock } from '../tests/panelBlocks';
import { button } from './channelSteps';
import { confirmSpend } from './confirmUnlock';
import { plantFilm } from './plantFilm';
import { tabTo } from './tabTo';
import { LANGUAGES, VIEWS } from './views';
import { wheelTo } from './wheelTo';

const expect = assertion.configure({ timeout: 20_000 });
/** The other worlds of the seed. The home world is the one that every visit opens first. */
const WORLDS = { sarn: 'Sarn', ilmar: 'Ilmar', tovik: 'Tovik', orsa: 'Orsa' } as const;
const FIRST_HULL = 'Morning Tern';

for (const [size, options] of VIEWS) for (const lang of LANGUAGES) {
  test(`Inside the shipyard · ${size} ${lang}`, async ({}, info) => {
    test.setTimeout(1_500_000);
    const say = <T>(en: T, fr: T) => (lang === 'fr' ? fr : en);
    // The yard of the home world has no order yet, so the colony gives no sound of it to wait for.
    await plantFilm(info, 'shipyard-room', size, lang, options, async page => {
      await expect.poll(() => page.evaluate(() => !!(window as unknown as { __atgAudio?: { manager?: { ctx?: unknown } } }).__atgAudio?.manager?.ctx)).toBe(true);
    }, async ({ page, press, picture, hear, panel, marker, openPlot, closePanel, fits }) => {
      const errors: string[] = [];
      page.on('pageerror', e => errors.push(e.message));
      const words = interiorLabels[lang], bridge = (lang === 'fr' ? fr : en).planet;
      const room = page.getByRole('region', { name: words.inside.shipyard, exact: true });
      const camera = page.locator('.room-console');
      const enter = button(panel, say('Go inside', 'Entrer'));
      const line = room.locator('.room-plate > div:first-of-type > p'), notes = room.locator('.room-notes');
      const running = (level: number, hull: string) => new RegExp(`^${marker(level)} · ${hull} · ` + say('\\d+% of full pace$', '\\d+\\s?% du plein rythme$'), 'iu');
      const yard = (level: number) => openPlot(0, new RegExp(' — ' + siteName(lang, { key: 'shipyard', recipe: null, works: null }) + ' ' + marker(level), 'i'));
      const worlds = page.getByRole('navigation', { name: say('Main', 'Navigation principale'), exact: true })
        .getByRole('group', { name: say('Planets', 'Planètes'), exact: true });
      const travel = async (name: string, climate: string) => {
        await press(button(worlds, name));
        await expect(page.locator('.planet-scene')).toHaveAttribute('data-climate', climate, { timeout: 30_000 });
        await expect(page.getByTestId('planet-canvas')).toHaveAttribute('data-surface', 'geology', { timeout: 60_000 });
        await page.waitForTimeout(1800);
      };
      const SLIP = say(/^Slip ·/, /^Cale ·/), BENCH = say(/^Accessory bench/, /^Établi des accessoires/);
      const DUTY = say(/^Duty board/, /^Tableau de service/), PLATE = say(/^Level plate/, /^Plaque de niveau/);
      const STAND = say(/^Engine stand/, /^Support de moteur/);
      const goIn = async (level: number) => {
        await wheelTo(enter);
        await press(enter);
        await expect(button(room, say('Back to the colony', 'Retour à la colonie'))).toBeFocused();
        await expect(button(room, SLIP)).toHaveCount(1, { timeout: 60_000 });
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
      /** The deck from the control house to the engine, then the whole height with both cranes over the portal. */
      const survey = async (tag: string) => {
        await first();
        for (let i = 0; i < 30 && !/^0\s*%|\s0\s*%/.test(await along.innerText()); i++) await move(left);
        await picture(tag + '-control-house');
        await first();
        const away = button(camera, words.zoomOut);
        for (let i = 0; i < 12 && await button(camera, up).isEnabled(); i++) await press(away);
        await page.waitForTimeout(700);
        await picture(tag + '-both-cranes');
        await first();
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
      /** A place under the camera console cannot be touched: slide the room until it comes out. */
      const clearWay = async (key: Locator) => {
        const { x, y, area, way } = await placeOf(key), console = await camera.boundingBox();
        const px = area.x + x, py = area.y + y;
        const under = console && px > console.x - 12 && px < console.x + console.width + 12 && py > console.y - 12 && py < console.y + console.height + 12;
        return way ?? (under ? right : null);
      };
      /** A stock carries no sign of its own: the camera goes to its place. */
      const bring = async (name: RegExp) => {
        const key = button(room, name);
        for (let i = 0; i < 20; i++) { const way = await clearWay(key); if (!way) break; await move(way); }
        expect(await clearWay(key)).toBeNull();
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
      const clips = (reading: { sources: { clip: string }[] }) => reading.sources.map(s => s.clip).join(' ');
      const machines = ['repair', 'room/crane', 'room/hoist', 'room/servo', 'room/finish', 'rolling', 'room/rail'];
      const exactly = (name: string) => new RegExp('^' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i');
      const hullOf = (category: string, grade: string) => `${titleTerm(lang, category)} ${grade}`;
      const shows = (name: string) => expect(button(room, exactly(name))).toHaveCount(1, { timeout: 60_000 });
      const stockOf = (resource: 'steel_l' | 'steel_h' | 'fuel_cells') => new RegExp(`^${resourceName(lang, resource)} ·`, 'i');
      const hulls = blockOf(panel, 'hulls'), change = blockOf(panel, 'change');
      const category = hulls.getByRole('combobox', { name: bridge.yardCategory, exact: true });
      const engine = change.getByRole('combobox');
      const hands = blockOf(panel, 'shift').locator('.production-workforce input');
      const setCrew = async (n: number) => {
        await unfold();
        const shift = await openBlock(panel, 'shift', pressLine), apply = button(shift, bridge.apply);
        await wheelTo(hands);
        await press(hands);
        await page.keyboard.press('Control+a');
        await page.keyboard.type(String(n));
        await wheelTo(apply);
        await press(apply);
      };

      // 1. No order: a bare slip in the open under its portal, and the crew under its lamps.
      await picture('01-colony');
      await yard(1);
      await picture('02-door');
      await goIn(1);
      await expect(notes).toHaveText(words.yardIdle);
      await shows(words.slip(null));
      await shows(words.bench(null, false));
      await picture('03-empty-slip');
      await fold();
      await roomCut(room, lang, picture);
      await first();
      const idle = clips(await hear('04-nothing-ordered', 9000));
      for (const clip of machines) expect(idle, clip).not.toContain(clip);

      // 2. The slip leads to the orders of hulls. The captain names one: its keel lies on the blocks.
      await reach(SLIP, category, '05-hull-orders');
      const name = hulls.getByRole('textbox', { name: bridge.yardName, exact: true }), lay = button(hulls, bridge.yardBuild);
      await wheelTo(name);
      await press(name);
      await page.keyboard.type(FIRST_HULL);
      await expect(name).toHaveValue(FIRST_HULL);
      await wheelTo(lay);
      await press(lay);
      await confirmSpend(page);
      const small = hullOf('cargo', 'S');
      await shows(words.slip(small, 'keel'));
      await expect(notes).toHaveCount(0, { timeout: 30_000 });
      await expect(line).toHaveText(running(1, small));
      await fold();
      await first();
      await picture('06-keel');
      await survey('06');
      const keel = await hear('07-keel-at-work', 40_000);
      await toTheEnd();
      await picture('08-engine-stand-and-bench');

      // 3. The bay of the steel opens its stock, with a pointer or with the keys.
      const inspection = page.getByRole('dialog', { name: say('Stock inspection', 'Inspection des stocks') });
      const steel = button(room, stockOf('steel_l'));
      await first();
      if (size === 'small') { await tabTo(steel); await page.keyboard.press('Enter'); }
      else {
        await bring(stockOf('steel_l'));
        const { area } = await placeOf(steel), box = (await steel.boundingBox())!;
        const position = { x: box.x + box.width / 2 - area.x, y: box.y + box.height / 2 - area.y };
        if (size === 'phone') await canvas.tap({ position });
        else {
          await page.mouse.move(area.x + position.x, area.y + position.y);
          await expect(room.locator('.room-tag')).toHaveText((await steel.getAttribute('aria-label'))!);
          await canvas.click({ position });
        }
      }
      await expect(inspection.getByRole('heading', { name: exactly(resourceName(lang, 'steel_l')) })).toBeVisible();
      await picture('09-stock');
      await page.keyboard.press('Escape');
      await expect(inspection).toHaveCount(0);

      // 4. Each place of work leads to its control, and orders nothing.
      await reach(DUTY, hands, '10-crew');
      await reach(STAND, engine, '11-engine');
      await reach(BENCH, panel.locator('[data-use-target^="make:"]').locator(':focus'), '12-accessories');
      await expect(line).toHaveText(running(1, small));

      // 5. The hull is suspended: its slip stops where it is. The bench then works alone, and the hull goes on.
      const order = async (key: 'suspend' | 'resume') => {
        await unfold();
        const works = await openBlock(panel, 'works', pressLine);
        const own = works.getByRole('region', { name: new RegExp(FIRST_HULL + '$') }), way = button(own, crewWords[lang][key]);
        await wheelTo(way);
        await press(way);
      };
      await order('suspend');
      await expect(notes).toHaveText(words.yardSuspended, { timeout: 30_000 });
      await shows(words.slip(small, 'keel'));
      await fold();
      await first();
      await page.waitForTimeout(8000);
      const stopped = clips(await hear('13-suspended', 9000));
      for (const clip of machines) expect(stopped, clip).not.toContain(clip);
      // The last ones arrive within a minute of the stop.
      await page.waitForTimeout(45_000);
      await picture('14-yard-at-rest');
      const sling = titleTerm(lang, 'gravity_sling');
      await unfold();
      const make = button(panel, new RegExp('^' + bridge.gearFabricate + ' ' + sling + '$', 'i'));
      await openBlock(panel, 'gear', pressLine);
      await wheelTo(make);
      await press(make);
      await confirmSpend(page);
      await shows(words.bench(sling, true));
      await expect(notes).toHaveCount(0, { timeout: 30_000 });
      await fold();
      await first();
      await seek(BENCH);
      const alone = await hear('15-bench-alone', 24_000);
      await order('resume');
      await expect(notes).toHaveCount(0);
      await fold();
      await first();
      await picture('16-both-at-work');

      // 6. Nobody serves: lamps out, still, silent and empty, under the same sky. Then the crew comes back.
      await setCrew(0);
      await expect(notes).toHaveText(words.unstaffed, { timeout: 30_000 });
      await fold();
      await first();
      await page.waitForTimeout(5000);
      await picture('17-nobody');
      expect(clips(await hear('18-nobody-silent', 4000))).toBe('');
      await setCrew(42);
      await expect(notes).toHaveCount(0, { timeout: 30_000 });

      // 7. Another engine on the stand. The first change may be free and at once. The next one
      // stops the yard, and the covers of three engines wait behind the barrier.
      const refit = async (kind: 'hot' | 'gas') => {
        await reach(STAND, engine);
        await page.keyboard.press('ArrowDown');
        await expect(engine).toHaveValue(kind);
        const retool = button(change, bridge.retool);
        await wheelTo(retool);
        await press(retool);
        await expect(review).toBeVisible();
        const atOnce = (await review.innerText()).includes(say('At once', 'Immédiatement'));
        await confirmSpend(page);
        return atOnce;
      };
      if (await refit('hot')) {
        await expect(notes).toHaveCount(0);
        await fold();
        await first();
        await seek(STAND);
        await picture('19-another-engine');
        expect(await refit('gas')).toBe(false);
      }
      await expect(notes).toHaveText(words.yardRefit, { timeout: 30_000 });
      await expect(button(room, SLIP)).toHaveCount(0);
      await fold();
      await first();
      await page.waitForTimeout(5000);
      await picture('20-engine-setting');
      await goOut();

      // 8. Level two: plates on a medium combat hull, the rolls that bend them, a fallen girder behind its barrier.
      const medium = hullOf('combat', 'M');
      await travel(WORLDS.sarn, 'hot');
      await yard(2);
      await goIn(2);
      await expect(notes).toHaveText(words.yardDamaged);
      await shows(words.slip(medium, 'plates'));
      await expect(line).toHaveText(running(2, medium));
      await fold();
      await first();
      await picture('21-plates-and-damage');
      await survey('21');
      const plates = await hear('22-plates', 60_000);
      await toTheEnd();
      await picture('23-end-of-level-two');
      await goOut();

      // 9. Level three: the engines go into a large cargo hull before the red gauge, and an accessory is made.
      const large = hullOf('cargo', 'L');
      await travel(WORLDS.ilmar, 'cold');
      await yard(3);
      await goIn(3);
      await expect(notes).toHaveCount(0);
      await expect(button(room, PLATE)).toHaveCount(0);
      await shows(words.slip(large, 'engine'));
      await shows(words.bench(titleTerm(lang, 'jump_primer'), true));
      await expect(line).toHaveText(running(3, large));
      await fold();
      await first();
      await picture('24-large-hull');
      await survey('24');
      const wide = await hear('25-engines-go-in', 40_000);
      await toTheEnd();
      await picture('26-end-of-level-three');
      await reach(BENCH, panel.locator('[data-use-target="make:jump_primer"]').locator(':focus'), '27-its-article');
      await goOut();

      // 10. The light steel ran out before the visit: an empty bay inside its red frame, and the frames wait.
      await travel(WORLDS.tovik, 'hot');
      await yard(1);
      await goIn(1);
      await expect(notes).toHaveText(exactly(words.yardMissing(resourceName(lang, 'steel_l'))));
      await shows(words.slip(hullOf('civil', 'S'), 'frames'));
      await fold();
      await first();
      await picture('28-no-steel');
      const starved = clips(await hear('29-no-steel-silent', 6000));
      for (const clip of machines) expect(starved, clip).not.toContain(clip);
      await bring(stockOf('steel_l'));
      await picture('30-empty-bay');
      await goOut();

      // 11. A closed hull, then the works for level two: the hull waits under the scaffold.
      await travel(WORLDS.orsa, 'cold');
      await yard(1);
      await goIn(1);
      await expect(notes).toHaveCount(0);
      await shows(words.slip(hullOf('civil', 'M'), 'closed'));
      await fold();
      await first();
      await picture('31-closed-hull');
      const upgrade = button(panel, say(/→ L2$/, /→ N2$/));
      await reach(PLATE, upgrade, '32-level');
      await press(upgrade);
      await confirmSpend(page);
      await expect(notes).toHaveText(words.yardWorks, { timeout: 30_000 });
      await fold();
      await first();
      await page.waitForTimeout(5000);
      await picture('33-works');
      await goOut();

      // Only the seven nearest sounds have a voice (AUDIO_PLAN §13.2). Each one is heard somewhere along the visit.
      const loud = [keel, alone, plates, wide].flatMap(r => r.sources.filter(s => s.rms > -80 && s.gain > 0).map(s => s.clip));
      for (const clip of ['repair', 'room/crane', 'room/step']) expect(loud.some(heard => heard === clip || heard.startsWith(`${clip}-`)), clip).toBe(true);
      expect(errors).toEqual([]);
    });
  });
}
