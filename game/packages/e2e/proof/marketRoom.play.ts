/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.236 | docs/DESIGN_SYSTEM_APP.md §§14.222, 14.237 | docs/ANIMATION.md §39 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.236 | docs/DESIGN_SYSTEM_APP.md §§14.222, 14.237 | docs/ANIMATION.md §39 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 | docs/MANUAL_PLAN.md §10.200 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 | docs/MANUAL_PLAN.md §10.200 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** Each title starts on its own seeded proof database with marketRoom.sql, at
 * normal speed: a trade counts for a whole day and the auction ends in two, so
 * every counter keeps its own reading during the visit. The captain changes one
 * limit and one crew on the screen. Every title is filmed with its sound. */
import { expect as assertion, test, type Locator } from '@playwright/test';
import { term } from '../../client/src/i18n/catalogue';
import { siteName } from '../../client/src/i18n/genericMine';
import { interiorLabels } from '../../client/src/i18n/interiorLabels';
import { textFor } from '../../client/src/i18n/language';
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
  test(`Inside the market · ${size} ${lang}`, async ({}, info) => {
    test.setTimeout(1_500_000);
    const say = <T>(en: T, fr: T) => (lang === 'fr' ? fr : en);
    await plantFilm(info, 'market-room', size, lang, options, async page => {
      await expect.poll(async () => (await places(page)).filter(p => p.clip === 'market' && p.power > 0).length).toBeGreaterThan(0);
    }, async ({ page, press, picture, hear, panel, marker, openPlot, closePanel, fits }) => {
      const errors: string[] = [];
      page.on('pageerror', e => errors.push(e.message));
      const words = interiorLabels[lang], fields = textFor(lang).planet;
      const room = page.getByRole('region', { name: words.inside.market, exact: true });
      const camera = page.locator('.room-console');
      const enter = button(panel, say('Go inside', 'Entrer'));
      const line = room.locator('.room-plate > div:first-of-type > p'), notes = room.locator('.room-notes');
      const reads = (level: number, used: number) => `${marker(level)} · ${words.marketLine(used, level)}`;
      const market = (level: number) => openPlot(0, new RegExp(' — ' + siteName(lang, { key: 'market', recipe: null, works: null }) + ' ' + marker(level), 'i'));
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
      /** Along the tower to its top. A tall screen may show it whole from the start. */
      const climb = async (tag: string) => {
        if (await button(camera, up).isDisabled()) { await picture(tag); return; }
        // The view has reached the top once a press no longer moves the picture.
        const sign = button(room, counter(1)), high = () => sign.evaluate(el => parseFloat(el.style.top)), foot = await high();
        for (let i = 0, last = -Infinity; i < 40 && Math.abs(await high() - last) > 1; i++) { last = await high(); await move(up); }
        expect(await high()).toBeGreaterThan(foot + 10);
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
      const duty = say(/^Duty board/, /^Tableau de service/), plate = say(/^Level plate/, /^Plaque de niveau/);
      const counter = (n: number) => new RegExp('^' + words.counter(n, ''));
      const stockOf = (resource: 'water' | 'gold') => new RegExp(`^${resourceName(lang, resource)} ·`, 'i');
      const offers = blockOf(panel, 'market'), pool = blockOf(panel, 'pool');
      const buys = offers.getByRole('combobox', { name: fields.marketBuys, exact: true });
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
      const type = async (field: Locator, value: number) => {
        await wheelTo(field);
        await press(field);
        await page.keyboard.press('Control+a');
        await page.keyboard.type(String(value));
      };
      const setCrew = async (n: number) => {
        await unfold();
        const shift = await openBlock(panel, 'shift', pressLine), apply = button(shift, say('Apply', 'Appliquer'));
        await type(hands, n);
        await wheelTo(apply);
        await press(apply);
      };
      const setLimit = async (tonnes: number) => {
        await unfold();
        const block = await openBlock(panel, 'market', pressLine), post = button(block, fields.marketSaveSlot);
        await type(block.getByRole('spinbutton', { name: fields.marketDailyLimit, exact: true }), tonnes);
        await wheelTo(post);
        await press(post);
      };

      // 1. A counter that trades close to its limit, between the crews of the two hulls at the quay.
      await picture('01-colony');
      await market(1);
      await picture('02-door');
      await goIn(1);
      await expect(line).toHaveText(reads(1, 1));
      await expect(notes).toHaveCount(0);
      await picture('03-first-view');
      await fold();
      await roomCut(room, lang, picture);
      await climb('03b-top-of-the-tower');
      await first();
      await seek(counter(1));
      // Longer than one whole way of a good, so that each lift and both weighings are inside.
      const trading = await hear('04-goods-on-the-scales', 60_000);

      // 2. A good opens its stock, with a pointer or with the keys.
      const inspection = page.getByRole('dialog', { name: say('Stock inspection', 'Inspection des stocks') });
      const good = button(room, stockOf('water'));
      await first();
      if (size === 'small') { await tabTo(good); await page.keyboard.press('Enter'); }
      else {
        await bring(stockOf('water'));
        const { area } = await placeOf(good), box = (await good.boundingBox())!;
        const position = { x: box.x + box.width / 2 - area.x, y: box.y + box.height / 2 - area.y };
        if (size === 'phone') await canvas.tap({ position });
        else {
          await page.mouse.move(area.x + position.x, area.y + position.y);
          await expect(room.locator('.room-tag')).toHaveText((await good.getAttribute('aria-label'))!);
          await canvas.click({ position });
        }
      }
      await expect(inspection.getByRole('heading', { name: new RegExp('^' + resourceName(lang, 'water') + '$', 'i') })).toBeVisible();
      await picture('05-stock');
      await page.keyboard.press('Escape');
      await expect(inspection).toHaveCount(0);

      // 3. The counter leads to its slot. A limit below the trades of the day lowers the shutter and stops the goods.
      await reach(counter(1), buys, '06-slot');
      await expect(buys).toHaveValue('ore');
      await setLimit(30);
      await expect(notes).toHaveText(words.marketLimit, { timeout: 30_000 });
      await fold();
      await first();
      await seek(counter(1));
      // The goods finish their way to the pans before they rest.
      await page.waitForTimeout(60_000);
      await picture('07-limit-reached');
      const stopped = clips(await hear('08-lifts-at-rest', 9000));
      for (const clip of ['room/hoist', 'room/scale']) expect(stopped, clip).not.toContain(clip);
      await setLimit(40);
      await expect(notes).toHaveCount(0, { timeout: 30_000 });

      // 4. The duty board leads to the number of the crew. Nobody serves: dark, still, silent and empty.
      await reach(duty, hands, '09-crew');
      await setCrew(0);
      await expect(notes).toHaveText(words.unstaffed, { timeout: 30_000 });
      await fold();
      await first();
      await page.waitForTimeout(5000);
      await picture('10-nobody');
      expect(clips(await hear('11-nobody-silent', 4000))).toBe('');
      await setCrew(28);
      await expect(notes).toHaveCount(0, { timeout: 30_000 });
      await reach(plate, button(panel, say(/→ L2$/, /→ N2$/)), '12-level');
      await goOut();

      // 5. Level two without a hull on its world: a counter at its limit, a free one, a split pipe, and only the staff.
      await travel(WORLDS.sarn, 'hot');
      await market(2);
      await goIn(2);
      await expect(line).toHaveText(reads(2, 1));
      await expect(notes).toContainText(words.marketLimit);
      await expect(notes).toContainText(words.marketDamaged);
      await fold();
      await first();
      await picture('13-limit-and-damage');
      await seek(counter(2));
      await picture('14-free-counter');
      await toTheEnd();
      await picture('15-empty-auction-floor');
      await reach(counter(2), buys, '16-free-slot');
      await expect(offers).toContainText(fields.marketNoSlot);
      await reach(counter(1), buys, '17-slot-at-its-limit');
      await expect(buys).toHaveValue('water');
      await goOut();

      // 6. Level three: a trade, a pool, the lot under the great bell, and the crew of the hull at the quay.
      await travel(WORLDS.ilmar, 'cold');
      await market(3);
      await goIn(3);
      await expect(line).toHaveText(reads(3, 3));
      await expect(notes).toHaveCount(0);
      await expect(button(room, plate)).toHaveCount(0);
      await fold();
      await first();
      await picture('18-level-three');
      await climb('18b-mast-and-red-lamp');
      await bring(stockOf('gold'));
      const pooled = await hear('19-pool', 60_000);
      await toTheEnd();
      await picture('20-panoramic-lift');
      await reach(counter(3), pool.locator('input').first(), '21-pool-block');
      await fold();
      await first();
      await seek(counter(2));
      await picture('22-lot-under-the-bell');
      // The lot leads to the open sales of this world, where its terms are.
      await press(button(room, counter(2)));
      await expect(room).toHaveCount(0);
      await expect(page.getByRole('tab', { selected: true })).toContainText(say('Open sales', 'Ventes en cours'));
      await expect(page.locator('.ex-sale')).toHaveCount(1);
      await expect(page.locator('.ex-sale')).toContainText(new RegExp(term(lang, 'ram_scoop'), 'i'));
      await picture('23-open-sales');
      // Only the seven nearest sounds have a voice (AUDIO_PLAN §13.2). Each one is heard somewhere along the visit.
      const loud = [trading, pooled].flatMap(heard);
      for (const clip of ['room/hoist', 'room/scale', 'room/step']) expect(loud.some(name => name === clip || name.startsWith(`${clip}-`)), clip).toBe(true);

      // 7. Nothing left to hand out: open and staffed, one pan bare inside its red frame.
      await travel(WORLDS.tovik, 'hot');
      await market(1);
      await goIn(1);
      await expect(notes).toHaveText(words.marketBare(resourceName(lang, 'steel_l')));
      await fold();
      await first();
      await seek(counter(1));
      await picture('24-nothing-left');
      await goOut();
      expect(errors).toEqual([]);
    });
  });
}
