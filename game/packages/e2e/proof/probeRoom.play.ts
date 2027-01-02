/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §§14.230, 14.237 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §§14.230, 14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §14.230 | docs/MANUAL_PLAN.md §10.208 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §14.230 | docs/MANUAL_PLAN.md §10.208 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** Each title starts on its own seeded proof database with probeRoom.sql, at
 * normal speed. The captain orders the probe, the accessory and the works on
 * the screen: the probe on the rack is the one that was just paid for. Every
 * title is filmed with its sound. */
/** @verifies docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.241 */
import { PROBE } from '@atg/shared';
import { expect as assertion, test, type Locator } from '@playwright/test';
import { term } from '../../client/src/i18n/catalogue';
import { fleetLabels } from '../../client/src/i18n/fleetLabels';
import { whereLabels } from '../../client/src/i18n/whereLabels';
import { siteName } from '../../client/src/i18n/genericMine';
import { interiorLabels } from '../../client/src/i18n/interiorLabels';
import { resourceName } from '../../client/src/i18n/terms';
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
const HOME = 'Calder', WORLDS = { sarn: 'Sarn', ilmar: 'Ilmar', tovik: 'Tovik', varna: 'Varna' } as const;
const STARTS = PROBE.startsPerDay.pad;

for (const [size, options] of VIEWS) for (const lang of LANGUAGES) {
  test(`Inside the probe pad · ${size} ${lang}`, async ({}, info) => {
    test.setTimeout(1_500_000);
    const say = <T>(en: T, fr: T) => (lang === 'fr' ? fr : en);
    await plantFilm(info, 'probe-room', size, lang, options, async page => {
      // The pad of the home world: its own air, as its rooms are heard from inside only.
      await expect.poll(async () => (await places(page)).filter(p => p.clip === 'probe_pad' && p.power > 0).length).toBeGreaterThan(0);
    }, async ({ page, press, picture, hear, panel, marker, openPlot, closePanel, fits }) => {
      const errors: string[] = [];
      page.on('pageerror', e => errors.push(e.message));
      const words = interiorLabels[lang], fleet = fleetLabels[lang];
      const kinds = [fleet.scout, fleet.telescope, fleet.tanker] as const;
      const room = page.getByRole('region', { name: words.inside.probe_pad, exact: true });
      const camera = page.locator('.room-console');
      const enter = button(panel, say('Go inside', 'Entrer'));
      const line = room.locator('.room-plate > div:first-of-type > p'), notes = room.locator('.room-notes');
      // What the heading says of a pad: the kind that is ready, or an empty cradle.
      const ready = (level: number, kind: string | null) => `${marker(level)} · ${kind ? words.probeLine(kind) : words.probeEmpty}`;
      const pad = (level: number) => openPlot(0, new RegExp(' — ' + siteName(lang, { key: 'probe_pad', recipe: null, works: null }) + ' ' + marker(level), 'i'));
      const worlds = page.getByRole('navigation', { name: say('Main', 'Navigation principale'), exact: true })
        .getByRole('group', { name: say('Planets', 'Planètes'), exact: true });
      const arrived = async (climate: string) => {
        await expect(page.locator('.planet-scene')).toHaveAttribute('data-climate', climate, { timeout: 30_000 });
        await expect(page.getByTestId('planet-canvas')).toHaveAttribute('data-surface', 'geology', { timeout: 60_000 });
        await page.waitForTimeout(1800);
      };
      const travel = async (name: string, climate: string) => { await press(button(worlds, name)); await arrived(climate); };
      const cradle = say(/^Cradle/, /^Berceau/), lamps = say(/^Ramp lamps/, /^Lampes de la rampe/), bench = say(/^Accessory bench/, /^Établi des accessoires/);
      const duty = say(/^Duty board/, /^Tableau de service/), plate = say(/^Level plate/, /^Plaque de niveau/);
      const probes = button(room, new RegExp(` · (${kinds.join('|')})$`));
      const goIn = async (level: number) => {
        await wheelTo(enter);
        await press(enter);
        await expect(button(room, say('Back to the colony', 'Retour à la colonie'))).toBeFocused();
        // The cradle is there whatever becomes of the pad.
        await expect(button(room, cradle)).toHaveCount(1, { timeout: 60_000 });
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
      const toTheStart = async () => {
        for (let i = 0; i < 30 && !/\b0\s*%/.test(await along.innerText()); i++) await move(left);
        await expect(along).toContainText(/\b0\s*%/);
      };
      const canvas = room.locator('.room-canvas canvas');
      /** The place of an object on the glass, seen or not, and the way that brings it nearer. */
      const placeOf = async (key: Locator) => {
        const area = (await canvas.boundingBox())!, at = await key.evaluate(el => ({ x: parseFloat(el.style.left), y: parseFloat(el.style.top) }));
        const beside = at.x < 30 ? left : at.x > area.width - 30 ? right : null;
        const above = at.y < 80 ? up : at.y > area.height - 60 ? down : null;
        return { ...at, area, way: above && await button(camera, above).isEnabled() ? above : beside };
      };
      const seek = async (key: Locator) => {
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
      const bring = async (key: Locator) => {
        for (let i = 0; i < 20; i++) { const way = await clearWay(key); if (!way) break; await move(way); }
        expect(await clearWay(key)).toBeNull();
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
        await press(await seek(button(room, name)));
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
      const survey = page.getByRole('region', { name: fleet.surveyOperations, exact: true });
      /** From the cradle to the chart, which opens on this world, where a probe is ordered. */
      const toChart = async (world: string, tag: string) => {
        await fold();
        await first();
        const key = await seek(button(room, cradle));
        if (size === 'small') { await tabTo(key); await page.keyboard.press('Enter'); }
        else await press(key);
        await expect(room).toHaveCount(0);
        await expect(page.getByRole('complementary', { name: world, exact: true })).toBeVisible({ timeout: 60_000 });
        await expect(survey).toBeVisible();
        await picture(tag);
      };

      // 1. A pad that is ready: a scout in the cradle, every lamp lit, an empty rack.
      await picture('01-colony');
      const climate = (await page.locator('.planet-scene').getAttribute('data-climate'))!;
      await pad(1);
      await picture('02-door');
      await goIn(1);
      await expect(line).toHaveText(ready(1, kinds[0]));
      await expect(notes).toHaveCount(0);
      await shows(words.cradle(kinds[0]));
      await shows(words.starts(STARTS[0]));
      await shows(words.bench(null));
      await expect(probes).toHaveCount(0);
      await picture('03-first-view');
      await fold();
      await roomCut(room, lang, picture);
      await first();
      // Outdoors: the camera climbs along the tower to its crane, comes down again, and the smallest zoom holds the whole height.
      for (let i = 0; i < 6; i++) await move(up);
      await picture('03b-crane');
      for (let i = 0; i < 6; i++) await move(down);
      for (let i = 0; i < 6; i++) await move(words.zoomOut);
      await expect(button(camera, up)).toBeDisabled();
      await picture('03c-whole-height');
      await first();
      await seek(button(room, cradle));
      const readiness = await hear('04-readiness-test', 24_000);
      await toTheEnd();
      await picture('05-empty-rack');

      // 2. The lamps open the block of the starts, the duty board the number of the crew. Nobody: dark and silent.
      await reach(lamps, blockOf(panel, 'probes'), '06-starts');
      await expect(blockOf(panel, 'probes')).toHaveAttribute('open', '');
      await reach(duty, hands, '07-crew');
      await expect(hands).toBeFocused();
      await setCrew(0);
      await expect(notes).toHaveText(words.unstaffed, { timeout: 30_000 });
      await expect(line).toHaveText(ready(1, null));
      await fold();
      await first();
      await page.waitForTimeout(5000);
      await picture('08-nobody');
      expect(clips(await hear('09-nobody-silent', 4000))).toBe('');
      await setCrew(14);
      await expect(notes).toHaveCount(0, { timeout: 30_000 });
      await expect(line).toHaveText(ready(1, kinds[0]));

      // 3. The cradle opens the chart. The captain orders a probe there and finds it on the rack, one lamp fewer.
      const leftBefore = Number((await button(room, lamps).getAttribute('aria-label'))!.match(/\d+/)![0]);
      await toChart(HOME, '10-chart');
      const build = button(survey, say('Build probe', 'Construire une sonde'));
      await wheelTo(build);
      await press(build);
      await confirmSpend(page);
      await expect(survey).toContainText(`1 ${whereLabels[lang].places.orbit.toLocaleLowerCase(lang)}`, { timeout: 30_000 });
      await picture('11-ordered');
      await travel(HOME, climate);
      await pad(1);
      await goIn(1);
      await expect(probes).toHaveCount(1, { timeout: 60_000 });
      await shows(words.starts(leftBefore - 1));
      await fold();
      await seek(probes);
      await picture('12-on-the-rack');
      // The probe on the rack opens itself on the chart.
      await press(probes);
      await expect(room).toHaveCount(0);
      await expect(page.locator('.helm-coords').first()).toBeVisible({ timeout: 60_000 });
      await picture('13-the-probe');

      // 4. Every start of the day used: an empty cradle, dark lamps, a crew that waits, and more probes than places.
      await travel(WORLDS.varna, 'cold');
      await pad(1);
      await goIn(1);
      await expect(notes).toHaveText(words.probeAllowance);
      await expect(line).toHaveText(ready(1, null));
      await shows(words.cradle(null));
      await shows(words.starts(0));
      await shows(words.rack(STARTS[0]));
      await fold();
      await first();
      await page.waitForTimeout(8000);
      await picture('14-allowance-used');
      const waiting = await hear('15-crew-waits', 12_000);
      await toTheEnd();
      await picture('16-full-rack');
      await goOut();

      // 5. Short of silicon: the bin says so. Then the works of the next level.
      await travel(WORLDS.tovik, 'hot');
      await pad(1);
      await goIn(1);
      await expect(notes).toHaveText(words.probeMissing(resourceName(lang, 'silicon')));
      await fold();
      await first();
      const inspection = page.getByRole('dialog', { name: say('Stock inspection', 'Inspection des stocks') });
      const bin = await bring(button(room, new RegExp(`^${resourceName(lang, 'silicon')} ·`, 'i')));
      await picture('17-silicon-missing');
      if (size === 'small') { await tabTo(bin); await page.keyboard.press('Enter'); }
      else {
        const { area } = await placeOf(bin), box = (await bin.boundingBox())!;
        const position = { x: box.x + box.width / 2 - area.x, y: box.y + box.height / 2 - area.y };
        if (size === 'phone') await canvas.tap({ position });
        else await canvas.click({ position });
      }
      await expect(inspection.getByRole('heading', { name: new RegExp(`^${resourceName(lang, 'silicon')}$`, 'i') })).toBeVisible();
      await picture('18-stock');
      await page.keyboard.press('Escape');
      await expect(inspection).toHaveCount(0);
      const upgrade = button(panel, say(/→ L2$/, /→ N2$/));
      await reach(plate, upgrade, '19-level');
      await press(upgrade);
      await confirmSpend(page);
      await expect(notes).toHaveText(words.probeWorks, { timeout: 30_000 });
      await expect(button(room, bench)).toHaveCount(0);
      await fold();
      await first();
      await page.waitForTimeout(5000);
      await picture('20-works');
      await goOut();

      // 6. Level two, damaged: a broken arm behind the barrier, and the lens before its target.
      await travel(WORLDS.sarn, 'hot');
      await pad(2);
      await goIn(2);
      await expect(line).toHaveText(ready(2, kinds[1]));
      await expect(notes).toHaveText(words.probeDamaged);
      await expect(probes).toHaveCount(1);
      await fold();
      await first();
      await seek(button(room, cradle));
      await picture('21-damaged');
      await toTheEnd();
      const lens = await hear('22-optical-bench', 16_000);
      await goOut();

      // 7. Level three: a probe of each kind on the rack, the jaws of the coupling, and an accessory on the bench.
      await travel(WORLDS.ilmar, 'cold');
      await pad(3);
      await goIn(3);
      await expect(line).toHaveText(ready(3, kinds[2]));
      await expect(notes).toHaveCount(0);
      await expect(button(room, plate)).toHaveCount(0);
      await shows(words.starts(STARTS[2]));
      await expect(probes).toHaveCount(3);
      await fold();
      await first();
      await seek(button(room, cradle));
      await picture('23-level-three');
      const article = term(lang, 'probe_cradle');
      await reach(bench, panel.locator('[data-use-target^="make:"]').locator(':focus'), '24-articles');
      const make = button(panel, say('Fabricate ', 'Fabriquer ') + article);
      await wheelTo(make);
      await press(make);
      await confirmSpend(page);
      await expect(button(room, new RegExp(`${bench.source} · ${article}$`, 'i'))).toHaveCount(1, { timeout: 60_000 });
      await fold();
      await first();
      await seek(button(room, bench));
      // From the edge of the picture, seven nearer sounds cover the tool: stand before the bench.
      await toTheStart();
      await expect(button(room, bench)).toHaveAttribute('data-shown', 'true');
      const work = await hear('25-bench-at-work', 16_000);
      await toTheEnd();
      const jaws = await hear('26-coupling', 16_000);
      await goOut();

      // Only the seven nearest sounds have a voice (AUDIO_PLAN §13.2). Each one is heard somewhere along the visit.
      const loud = [readiness, waiting, lens, work, jaws].flatMap(heard);
      for (const clip of ['vent', 'sampler', 'room/finish', 'room/keys', 'room/step']) expect(loud.some(name => name === clip || name.startsWith(`${clip}-`)), clip).toBe(true);
      expect(errors).toEqual([]);
    });
  });
}
