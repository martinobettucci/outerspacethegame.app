/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.235 | docs/DESIGN_SYSTEM_APP.md §§14.212, 14.237 | docs/MANUAL_PLAN.md §10.190 | docs/ANIMATION.md §38 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.235 | docs/DESIGN_SYSTEM_APP.md §§14.212, 14.237 | docs/MANUAL_PLAN.md §10.190 | docs/ANIMATION.md §38 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.204 | docs/DESIGN_SYSTEM_APP.md §14.212 | docs/MANUAL_PLAN.md §10.190 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.204 | docs/DESIGN_SYSTEM_APP.md §14.212 | docs/MANUAL_PLAN.md §10.190 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** Each title starts on its own seeded proof database with clinicRoom.sql, at
 * normal speed: illness changes once a day, so every world keeps its own during
 * the visit. Every title is filmed with its sound. */
import { expect as assertion, test, type Locator } from '@playwright/test';
import { siteName } from '../../client/src/i18n/genericMine';
import { interiorLabels } from '../../client/src/i18n/interiorLabels';
import { routeValue } from '../../client/src/i18n/issuedNames';
import { statsLabels } from '../../client/src/i18n/statsLabels';
import { resourceName } from '../../client/src/i18n/terms';
import { blockOf, openBlock } from '../tests/panelBlocks';
import { roomCut } from '../tests/roomCut';
import { button } from './channelSteps';
import { places } from './earGauge';
import { plantFilm } from './plantFilm';
import { tabTo } from './tabTo';
import { LANGUAGES, VIEWS } from './views';
import { wheelTo } from './wheelTo';

const expect = assertion.configure({ timeout: 20_000 });
/** The other three worlds of the seed. The home world is the one that every visit opens first. */
const WORLDS = { sarn: 'Sarn', ilmar: 'Ilmar', tovik: 'Tovik' } as const;

for (const [size, options] of VIEWS) for (const lang of LANGUAGES) {
  test(`Inside the clinic · ${size} ${lang}`, async ({}, info) => {
    test.setTimeout(1_200_000);
    const say = <T>(en: T, fr: T) => (lang === 'fr' ? fr : en);
    await plantFilm(info, 'clinic-room', size, lang, options, async page => {
      // The clinic of the home world: its own air, as its rooms are heard from inside only.
      await expect.poll(async () => (await places(page)).filter(p => p.clip === 'clinic' && p.power > 0).length).toBeGreaterThan(0);
    }, async ({ page, press, picture, hear, panel, marker, openPlot, closePanel, fits }) => {
      const errors: string[] = [];
      page.on('pageerror', e => errors.push(e.message));
      const words = interiorLabels[lang], stats = statsLabels[lang];
      const room = page.getByRole('region', { name: words.inside.clinic, exact: true });
      const camera = page.locator('.room-console');
      const enter = button(panel, say('Go inside', 'Entrer'));
      const line = room.locator('.room-plate > div:first-of-type > p'), notes = room.locator('.room-notes');
      const served = (level: number, percent: string) => new RegExp(`^${marker(level)} · ` + say(`Medical care at ${percent}%$`, `Soins à ${percent}\\s?%$`), 'u');
      const clinic = (level: number) => openPlot(0, new RegExp(' — ' + siteName(lang, { key: 'clinic', recipe: null, works: null }) + ' ' + marker(level), 'i'));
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
      const along = camera.locator('.surface-bearing > span').last();
      const toTheSide = async (way: string, share: RegExp) => {
        for (let i = 0; i < 30 && !share.test(await along.innerText()); i++) await move(way);
        await expect(along).toContainText(share);
      };
      /** The side ward stands to the left of the garden, the landing round and its bay to the right. */
      const toTheWard = () => toTheSide(left, /(^|\D)0\s*%/), toTheEnd = () => toTheSide(right, /100\s*%/);
      /** From the garden up to the highest roof, a look there, then the first view again. */
      const climb = async <T>(look: () => Promise<T>) => {
        // On a wide screen the whole height is in view already, and the two keys stay off.
        if (await button(camera, up).isDisabled()) return look();
        const sign = button(room, duty), high = () => sign.evaluate(el => parseFloat(el.style.top));
        const foot = await high();
        // The view has reached the top once a press no longer moves the picture.
        for (let i = 0, last = -Infinity; i < 40 && Math.abs(await high() - last) > 1; i++) { last = await high(); await move(up); }
        // At level one the roof is close above the first view, so the way up is short.
        expect(await high()).toBeGreaterThan(foot + 10);
        const seen = await look();
        await first();
        return seen;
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
      const pressLine = async (row: Locator) => { await wheelTo(row); await press(row); };
      const clips = (reading: { sources: { clip: string }[] }) => reading.sources.map(s => s.clip).join(' ');
      const heard = (reading: { sources: { clip: string; rms: number; gain: number }[] }) => reading.sources.filter(s => s.rms > -80 && s.gain > 0).map(s => s.clip);
      const seats = say(/^Waiting seats/, /^Salle d’attente/), doctor = say(/^Consulting room/, /^Consultation/), ward = say(/^Ward/, /^Lits/), duty = say(/^Duty board/, /^Tableau de service/), plate = say(/^Level plate/, /^Plaque de niveau/);
      const stockOf = (resource: 'med_1' | 'med_2' | 'med_3') => new RegExp(`^${resourceName(lang, resource)} ·`, 'i');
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
      /** From a place of care to the illness of the world, the only place that gives its figure. */
      const report = page.getByRole('dialog', { name: say('Planet stats', 'Bilan planétaire'), exact: true });
      const illness = async (name: RegExp, percent: number, tag: string) => {
        const place = await seek(name);
        if (size === 'small') { await tabTo(place); await page.keyboard.press('Enter'); }
        else await press(place);
        await expect(report.getByRole('tab', { name: 'Population', exact: true })).toHaveAttribute('aria-selected', 'true');
        const health = report.getByTestId('births-health'), row = health.locator('dl > div').filter({ has: page.getByText(stats.illness, { exact: true }) });
        await wheelTo(row);
        await expect(row.locator('dd')).toHaveText(new RegExp(`^${routeValue(percent, lang, 1).replace('.', '\\.')}\\s?%$`, 'u'));
        await picture(tag);
        await page.keyboard.press('Escape');
        await expect(report).toHaveCount(0);
        await expect(room).toBeVisible();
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

      // 1. A little illness: one person with the doctor, free beds, full shelves of the first medicine.
      await picture('01-colony');
      await clinic(1);
      await picture('02-door');
      await goIn(1);
      await expect(line).toHaveText(served(1, '100'));
      await expect(notes).toHaveCount(0);
      await picture('03-first-view');
      await fold();
      await roomCut(room, lang, picture);
      await first();
      const calm = await hear('04-consulting', 20_000);
      await seek(ward);
      await picture('05-free-beds');
      await first();
      await climb(() => picture('05-upper-storey'));
      await illness(doctor, 2, '06-little-illness');

      // 2. A set of shelves opens its stock, with a pointer or with the keys.
      const inspection = page.getByRole('dialog', { name: say('Stock inspection', 'Inspection des stocks') });
      const shelf = button(room, stockOf('med_2'));
      await first();
      if (size === 'small') { await tabTo(shelf); await page.keyboard.press('Enter'); }
      else {
        await bring(stockOf('med_2'));
        const { area } = await placeOf(shelf), box = (await shelf.boundingBox())!;
        const position = { x: box.x + box.width / 2 - area.x, y: box.y + box.height / 2 - area.y };
        if (size === 'phone') await canvas.tap({ position });
        else {
          await page.mouse.move(area.x + position.x, area.y + position.y);
          await expect(room.locator('.room-tag')).toHaveText((await shelf.getAttribute('aria-label'))!);
          await canvas.click({ position });
        }
      }
      await expect(inspection.getByRole('heading', { name: new RegExp('^' + resourceName(lang, 'med_2') + '$', 'i') })).toBeVisible();
      await picture('07-stock');
      await page.keyboard.press('Escape');
      await expect(inspection).toHaveCount(0);

      // 3. The duty board leads to the number of the crew. Half of it closes a bed and weakens the care.
      await reach(duty, hands, '08-crew');
      await setCrew(12);
      await expect(notes).toHaveText(words.clinicShort, { timeout: 30_000 });
      await expect(line).not.toHaveText(served(1, '100'));
      await fold();
      await first();
      await seek(ward);
      await picture('09-closed-bed');
      // Nobody serves: dark, still, silent and empty.
      await setCrew(0);
      await expect(notes).toHaveText(words.unstaffed, { timeout: 30_000 });
      await fold();
      await first();
      await page.waitForTimeout(5000);
      await picture('10-nobody');
      expect(clips(await hear('11-nobody-silent', 4000))).toBe('');
      await setCrew(28);
      await expect(notes).toHaveCount(0, { timeout: 30_000 });
      // A mixed crew loses a little on its first day together, and no bed closes for that.
      await expect(line).toHaveText(served(1, '(9\\d|100)'));
      await fold();
      await first();
      await picture('12-served-again');
      await goOut();

      // 4. Level two with much illness: taken seats and beds, the dome of the side ward, a split pipe behind its barrier.
      await travel(WORLDS.sarn, 'hot');
      await clinic(2);
      await goIn(2);
      await expect(line).toHaveText(served(2, '100'));
      await expect(notes).toHaveText(words.clinicDamaged);
      await fold();
      await first();
      await picture('13-much-illness-and-damage');
      await seek(seats);
      const busy = await hear('14-waiting', 20_000);
      await illness(seats, 36, '15-much-illness');
      await first();
      await toTheWard();
      await picture('16-recovery-dome');
      await goOut();

      // 5. Level three: the lantern of the tower with its samples, and the bay under the landing round.
      await travel(WORLDS.ilmar, 'cold');
      await clinic(3);
      await goIn(3);
      await expect(line).toHaveText(served(3, '100'));
      await expect(notes).toHaveCount(0);
      await expect(button(room, plate)).toHaveCount(0);
      await fold();
      await first();
      await picture('17-level-three');
      await seek(ward);
      await picture('18-ward');
      await first();
      await toTheEnd();
      await picture('19-bay');
      await first();
      const tower = await climb(async () => { await picture('20-tower'); return hear('20-samples', 20_000); });
      await goOut();
      // Only the seven nearest sounds have a voice (AUDIO_PLAN §13.2). Each one is heard somewhere along the visit.
      const loud = [calm, busy, tower].flatMap(heard);
      for (const clip of ['slide', 'room/talk', 'room/step']) expect(loud.some(name => name === clip || name.startsWith(`${clip}-`)), clip).toBe(true);

      // 6. No medicine left: the same light and calm, empty shelves in red frames, people on the seats.
      await travel(WORLDS.tovik, 'hot');
      await clinic(1);
      await goIn(1);
      await expect(notes).toHaveText(words.clinicMissing);
      await expect(line).toHaveText(served(1, '100'));
      await fold();
      await first();
      await picture('21-no-medicine');
      await seek(seats);
      await picture('22-people-wait');
      await reach(plate, button(panel, say(/→ L2$/, /→ N2$/)), '23-level');
      await goOut();
      expect(errors).toEqual([]);
    });
  });
}
