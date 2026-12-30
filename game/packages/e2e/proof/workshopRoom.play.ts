/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.203 | docs/DESIGN_SYSTEM_APP.md §14.211 | docs/MANUAL_PLAN.md §10.189 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.203 | docs/DESIGN_SYSTEM_APP.md §14.211 | docs/MANUAL_PLAN.md §10.189 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** Each title starts on its own seeded proof database with workshopRoom.sql, at
 * normal speed: no daily count falls during the visit, so every order stays as
 * the captain leaves it. Every title is filmed with its sound. */
import { roomCut } from '../tests/roomCut';
import { expect as assertion, test, type Locator } from '@playwright/test';
import { term } from '../../client/src/i18n/catalogue';
import { crewWords } from '../../client/src/i18n/construction';
import { siteName } from '../../client/src/i18n/genericMine';
import { interiorLabels } from '../../client/src/i18n/interiorLabels';
import { peopleLabels } from '../../client/src/i18n/peopleLabels';
import { resourceName } from '../../client/src/i18n/terms';
import { blockOf, openBlock } from '../tests/panelBlocks';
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
  test(`Inside the workshop · ${size} ${lang}`, async ({}, info) => {
    test.setTimeout(1_500_000);
    const say = <T>(en: T, fr: T) => (lang === 'fr' ? fr : en);
    await plantFilm(info, 'workshop-room', size, lang, options, async page => {
      // The workshop at work on the home world: its own hum, as the parts are heard from near only.
      await expect.poll(async () => (await places(page)).filter(p => p.clip === 'workshop' && p.power > 0).length).toBeGreaterThan(0);
    }, async ({ page, press, picture, hear, panel, marker, openPlot, closePanel, fits }) => {
      const errors: string[] = [];
      page.on('pageerror', e => errors.push(e.message));
      const words = interiorLabels[lang], orders = peopleLabels[lang];
      const room = page.getByRole('region', { name: words.inside.workshop, exact: true });
      const camera = page.locator('.room-console');
      const enter = button(panel, say('Go inside', 'Entrer'));
      const line = room.locator('.room-plate > div:first-of-type > p'), notes = room.locator('.room-notes');
      const running = (level: number, what: string) => new RegExp(`^${marker(level)} · ${what} · ` + say('\\d+% of full pace$', '\\d+\\s?% du plein rythme$'), 'u');
      const workshop = (level: number) => openPlot(0, new RegExp(' — ' + siteName(lang, { key: 'workshop', recipe: null, works: null }) + ' ' + marker(level), 'i'));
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
        await expect(button(room, say(/^Couch \d/, /^Couchette \d/))).toHaveCount(level, { timeout: 60_000 });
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
      /** A stock carries no sign of its own: the camera goes to its place. */
      const bring = async (name: RegExp) => {
        const key = button(room, name);
        for (let i = 0; i < 20; i++) { const { way } = await placeOf(key); if (!way) break; await move(way); }
        expect((await placeOf(key)).way).toBeNull();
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
      const machines = ['room/servo', 'room/finish', 'room/crane', 'room/hoist'];
      const exactly = (name: string) => new RegExp('^' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i');
      const couch = (n: number, job: Parameters<typeof words.couch>[1], going = true) => exactly(words.couch(n, job, going));
      const stockOf = (resource: 'steel_l' | 'silicon' | 'fuel_cells') => new RegExp(`^${resourceName(lang, resource)} ·`, 'i');
      const forged = panel.locator('[data-room-desk="forged"]'), recycled = panel.locator('[data-room-desk="recycle"]');
      const assembly = say('Assembly', 'Assemblage'), overhaul = say('Overhaul', 'Révision');
      /** The number of Forged typed over the one that the panel proposes. */
      const count = async (order: Locator, n: number) => {
        const field = order.getByRole('spinbutton');
        await wheelTo(field);
        await press(field);
        await page.keyboard.press('Control+a');
        await page.keyboard.type(String(n));
      };

      // 1. A new Forged on the couch: the shell comes piece by piece, then the hood closes.
      await picture('01-colony');
      await workshop(1);
      await picture('02-door');
      await goIn(1);
      await expect(line).toHaveText(running(1, assembly));
      await expect(notes).toHaveCount(0);
      await expect(button(room, couch(1, 'build'))).toHaveCount(1);
      await picture('03-first-view');
      await fold();
      await roomCut(room, lang, picture);
      await first();
      const pieces = await hear('04-pieces', 26_000);
      await page.waitForTimeout(30_000);
      await picture('05-more-pieces');
      const lap = await hear('06-more-pieces-and-hood', 60_000);
      await toTheEnd();
      await picture('07-gate');

      // 2. The steel opens its stock, with a pointer or with the keys.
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
      await picture('08-stock');
      await page.keyboard.press('Escape');
      await expect(inspection).toHaveCount(0);

      // 3. Each place of work leads to its control, and orders nothing.
      const hands = blockOf(panel, 'shift').locator('.production-workforce input');
      await reach(say(/^Duty board/, /^Tableau de service/), hands, '09-crew');
      await reach(couch(1, 'build'), forged.locator(':focus'), '10-orders');
      await expect(line).toHaveText(running(1, assembly));

      // 4. The rest is cancelled: an empty couch and a dark hall. Then a new order.
      await wheelTo(button(forged, orders.stopOrder));
      await press(button(forged, orders.stopOrder));
      await expect(notes).toHaveText(words.workshopIdle, { timeout: 30_000 });
      await expect(button(room, couch(1, null))).toHaveCount(1);
      await fold();
      await first();
      await page.waitForTimeout(8000);
      const idle = clips(await hear('11-nothing-ordered', 9000));
      for (const clip of machines) expect(idle, clip).not.toContain(clip);
      // The last ones arrive within a minute of the stop.
      await page.waitForTimeout(45_000);
      await picture('12-hall-at-rest');
      await press(await seek(couch(1, null)));
      await count(forged, 40);
      await press(button(forged, orders.order));
      await expect(notes).toHaveCount(0, { timeout: 30_000 });
      await expect(button(room, couch(1, 'build'))).toHaveCount(1);
      await fold();
      await first();
      await picture('13-at-work-again');
      await goOut();

      // 5. Level two: two couches of worn Forged, two empty benches in the dark, a split pipe behind its barrier.
      await travel(WORLDS.sarn, 'hot');
      await workshop(2);
      await goIn(2);
      await expect(line).toHaveText(running(2, overhaul));
      await expect(notes).toHaveText(words.workshopDamaged);
      for (const n of [1, 2]) {
        await expect(button(room, couch(n, 'overhaul'))).toHaveCount(1);
        await expect(button(room, exactly(words.workbench(n, null)))).toHaveCount(1);
      }
      await fold();
      await first();
      await picture('14-overhauls-and-damage');
      const pair = await hear('15-two-couches', 20_000);
      await toTheEnd();
      await picture('16-empty-benches');
      // Four Forged of this world are recycled. The first couch turns to them.
      await reach(couch(1, 'overhaul'), forged.locator(':focus'));
      await count(recycled, 4);
      await press(button(recycled, orders.recycle));
      await expect(review).toContainText(orders.recycleReview.title);
      await confirmSpend(page);
      await expect(button(room, couch(1, 'apart'))).toHaveCount(1, { timeout: 30_000 });
      await expect(button(room, couch(2, 'overhaul'))).toHaveCount(1);
      await fold();
      await first();
      await page.waitForTimeout(20_000);
      await picture('17-taken-apart-into-bins');
      await page.waitForTimeout(30_000);
      await picture('18-bins-fill');
      await reach(couch(1, 'apart'), recycled.locator(':focus'), '19-recycling-orders');
      await wheelTo(button(recycled, orders.stopRecycle));
      await press(button(recycled, orders.stopRecycle));
      await expect(button(room, couch(1, 'overhaul'))).toHaveCount(1, { timeout: 30_000 });
      await goOut();

      // 6. Level three: overhauls and new Forged side by side. The captain gives two benches their article.
      await travel(WORLDS.ilmar, 'cold');
      await workshop(3);
      await goIn(3);
      await expect(notes).toHaveCount(0);
      await expect(button(room, say(/^Level plate/, /^Plaque de niveau/))).toHaveCount(0);
      await expect(line).toHaveText(running(3, overhaul + say(', assembly', ', assemblage')));
      for (const [n, job] of [[1, 'overhaul'], [2, 'build'], [3, 'build']] as const) await expect(button(room, couch(n, job))).toHaveCount(1);
      await fold();
      await first();
      await picture('20-three-couches');
      const wide = await hear('21-three-couches', 20_000);
      const gear = panel.locator('[data-use-target^="make:"]').locator(':focus');
      const bench = (n: number, key: string, going = true) => exactly(words.workbench(n, term(lang, key), going));
      await reach(exactly(words.workbench(1, null)), gear, '22-articles');
      for (const [n, key] of [[1, 'harvest_rig'], [2, 'repair_cassette']] as const) {
        const make = button(panel, say('Fabricate ', 'Fabriquer ') + term(lang, key));
        await wheelTo(make);
        await press(make);
        await confirmSpend(page);
        await expect(button(room, bench(n, key))).toHaveCount(1, { timeout: 60_000 });
      }
      await expect(button(room, exactly(words.workbench(3, null)))).toHaveCount(1);
      await expect(line).toHaveText(running(3, overhaul + say(', assembly, 2 articles', ', assemblage, 2 articles')));
      await fold();
      await first();
      await seek(bench(1, 'harvest_rig'));
      const benches = await hear('23-benches', 24_000);
      await seek(bench(2, 'repair_cassette'));
      await picture('24-another-article');
      await toTheEnd();
      await picture('25-end-of-level-three');
      await reach(bench(1, 'harvest_rig'), panel.locator('[data-use-target="make:harvest_rig"]').locator(':focus'), '26-its-article');

      // 7. The first article is suspended: its bench goes dark with the piece on it, and the rest goes on.
      const works = await openBlock(panel, 'works', pressLine);
      const own = works.getByRole('region', { name: new RegExp(term(lang, 'harvest_rig') + '$', 'i') });
      const hold = button(own, crewWords[lang].suspend);
      await wheelTo(hold);
      await press(hold);
      await expect(button(room, bench(1, 'harvest_rig', false))).toHaveCount(1, { timeout: 30_000 });
      await expect(notes).toHaveCount(0);
      await fold();
      await first();
      await seek(bench(1, 'harvest_rig', false));
      await page.waitForTimeout(6000);
      await picture('27-suspended-article');
      const loud = [pieces, lap, pair, wide, benches].flatMap(r => r.sources.filter(s => s.rms > -80 && s.gain > 0).map(s => s.clip));
      // Only the seven nearest sounds have a voice (AUDIO_PLAN §13.2). Each one is heard somewhere along the visit.
      for (const clip of ['room/servo', 'room/step']) expect(loud.some(name => name === clip || name.startsWith(`${clip}-`)), clip).toBe(true);

      // 8. Nobody serves: dark, still, silent and empty.
      await unfold();
      const shift = await openBlock(panel, 'shift', pressLine);
      const apply = button(shift, say('Apply', 'Appliquer'));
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
      await picture('28-nobody');
      expect(clips(await hear('29-nobody-silent', 4000))).toBe('');
      await goOut();

      // 9. A workshop that the lack of silicon had stopped before the visit: an empty silo inside its red frame.
      await travel(WORLDS.tovik, 'hot');
      await workshop(1);
      await goIn(1);
      await expect(notes).toHaveText(new RegExp('^' + words.workshopMissing(resourceName(lang, 'silicon')).replace('.', '\\.') + '$', 'i'));
      await expect(button(room, couch(1, 'build', false))).toHaveCount(1);
      await fold();
      await first();
      await picture('30-no-silicon');
      const starved = clips(await hear('31-no-silicon-silent', 6000));
      for (const clip of machines) expect(starved, clip).not.toContain(clip);
      await reach(say(/^Level plate/, /^Plaque de niveau/), button(panel, say(/→ L2$/, /→ N2$/)), '32-level');
      await goOut();
      expect(errors).toEqual([]);
    });
  });
}
