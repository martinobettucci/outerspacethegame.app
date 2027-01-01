/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** A new world per title, at normal speed. The six foundries of
 * foundryRoom.sql have different hosts but draw on the same store. */
import { expect as assertion, test, type Locator } from '@playwright/test';
import type { ResourceId } from '@atg/shared';
import { titleTerm } from '../../client/src/i18n/catalogue';
import { crewWords } from '../../client/src/i18n/construction';
import { siteName } from '../../client/src/i18n/genericMine';
import { interiorLabels } from '../../client/src/i18n/interiorLabels';
import type { PanelBlockId } from '../../client/src/i18n/panelBlocks';
import { resourceName } from '../../client/src/i18n/terms';
import { blockOf, openBlock } from '../tests/panelBlocks';
import { roomCut } from '../tests/roomCut';
import { cameraKeys } from './cameraKeys';
import { button } from './channelSteps';
import { confirmSpend } from './confirmUnlock';
import { places, type Gauge } from './earGauge';
import { plantFilm } from './plantFilm';
import { tabTo } from './tabTo';
import { LANGUAGES, VIEWS } from './views';
import { wheelTo } from './wheelTo';

const expect = assertion.configure({ timeout: 20_000 });
type Pattern = 'weapon_l2' | 'weapon_l3' | 'salvo_router';

for (const [size, options] of VIEWS) for (const lang of LANGUAGES) {
  test(`Inside the weapon foundry · ${size} ${lang}`, async ({}, info) => {
    test.setTimeout(1_500_000);
    const say = (en: string, fr: string) => lang === 'fr' ? fr : en;
    await plantFilm(info, 'foundry-room', size, lang, options, async page => {
      await expect.poll(async () => (await places(page)).some(p => p.clip === 'weapon_foundry' && p.power > 0)).toBe(true);
    }, async ({ page, press, picture, hear, panel, marker, openPlot, closePanel, fits }) => {
      const errors: string[] = [];
      page.on('pageerror', e => errors.push(e.message));
      const words = interiorLabels[lang], f = words.foundry, desks = words.desks;
      const room = page.getByRole('region', { name: words.inside.weapon_foundry, exact: true });
      const enter = button(panel, say('Go inside', 'Entrer'));
      const camera = page.locator('.room-console'), canvas = room.locator('.room-canvas canvas');
      const line = room.locator('.room-plate > div:first-of-type > p');
      const review = page.getByTestId('spend-review');
      const cut = (item: Pattern) => words.pattern(titleTerm(lang, item));
      const foundry = siteName(lang, { key: 'weapon_foundry', recipe: null, works: null });
      const pressLine = async (control: Locator) => { await wheelTo(control); await press(control); };
      const fold = async () => {
        if (await panel.isVisible()) await press(button(room, words.fold));
        await expect(panel).toBeHidden();
      };
      const unfold = async () => {
        if (!await panel.isVisible()) await press(button(room, words.unfold));
        await expect(panel).toBeVisible();
      };
      const goIn = async (plot: number, level: number) => {
        await openPlot(plot, new RegExp(' — ' + foundry + ' ' + marker(level), 'i'));
        await pressLine(enter);
        await expect(button(room, words.leave)).toBeFocused();
        await expect(button(room, desks.post)).toBeAttached({ timeout: 60_000 });
        await expect(line).toHaveText(new RegExp('^' + marker(level) + ' · '));
        await expect(room.locator('.room-notes')).toHaveCount(0);
        await expect(page.getByTestId('planet-canvas')).toBeHidden();
        await fits(room);
        await fits(line);
      };
      const goOut = async () => {
        await page.keyboard.press('Escape');
        await expect(room).toHaveCount(0);
        await expect(enter).toBeFocused();
        await expect(page.getByTestId('planet-canvas')).toBeVisible();
        await closePanel();
      };
      const move = async (name: string) => {
        await cameraKeys(camera, press);
        await press(button(camera, name));
        await page.waitForTimeout(700);
      };
      const { up, down, home, left, right } = words.move;
      const first = async () => { await fold(); await move(home); };
      // Only a whole view disables both keys. A close one has reached
      // the cap when another step upwards leaves the picture in place.
      const climb = async (tag: string) => {
        await first();
        if (await button(camera, up).isEnabled()) {
          const pin = button(room, desks.post);
          const height = () => pin.evaluate(el => parseFloat(el.style.top));
          const start = await height();
          let last = -Infinity;
          for (let i = 0; i < 40 && Math.abs(await height() - last) > 1; i++) {
            last = await height();
            await move(up);
          }
          expect(await height()).toBeGreaterThan(start);
          expect(Math.abs(await height() - last)).toBeLessThanOrEqual(1);
        }
        await picture(tag);
        await move(home);
      };
      const placeOf = async (key: Locator) => {
        const area = (await canvas.boundingBox())!, over = (await camera.boundingBox())!;
        const { x, y } = await key.evaluate(el => ({ x: parseFloat(el.style.left), y: parseFloat(el.style.top) }));
        const covered = area.x + x > over.x - 26 && area.y + y > over.y - 26;
        const way = y > area.height - 18 ? down : y < 72 ? up
          : x < 30 ? left : covered || x > area.width - 30 ? right : null;
        return { area, x, y, way };
      };
      const seek = async (name: string) => {
        const key = button(room, name);
        for (let i = 0; i < 24 && await key.getAttribute('data-shown') !== 'true'; i++) {
          const { area, x, way } = await placeOf(key);
          await move(way ?? (x > area.width / 2 ? right : left));
        }
        await expect(key).toHaveAttribute('data-shown', 'true');
        return key;
      };
      // A stock has no permanent sign. Its pin is on the top edge of
      // the rack, so touch a little below that edge, on the steel itself.
      const bring = async (key: Locator) => {
        await expect(key).toHaveAttribute('data-shown', 'false');
        for (let i = 0; i < 24; i++) {
          const { way } = await placeOf(key);
          if (!way) break;
          await move(way);
        }
        expect((await placeOf(key)).way).toBeNull();
      };
      const stock = async (resource: ResourceId, tag: string) => {
        await first();
        const name = resourceName(lang, resource), key = button(room, new RegExp('^' + name + ' ·', 'i'));
        await bring(key);
        if (size === 'small') { await tabTo(key); await page.keyboard.press('Enter'); }
        else {
          const { area, x, y } = await placeOf(key), position = { x, y: y + 6 };
          if (size === 'phone') await canvas.tap({ position });
          else {
            await page.mouse.move(area.x + x, area.y + position.y);
            await expect(room.locator('.room-tag')).toHaveText((await key.getAttribute('aria-label'))!);
            await canvas.click({ position });
          }
        }
        const inspection = page.getByRole('dialog', { name: say('Stock inspection', 'Inspection des stocks') });
        await expect(inspection.getByRole('heading', { name: new RegExp('^' + name + '$', 'i') })).toBeVisible();
        await picture(tag);
        await page.keyboard.press('Escape');
        await expect(inspection).toHaveCount(0);
      };
      // A choice from the picture only unfolds the matching block.
      const reach = async (name: string, id: PanelBlockId, control: Locator | null, tag: string) => {
        await first();
        const key = await seek(name);
        if (size === 'small') { await tabTo(key); await page.keyboard.press('Enter'); }
        else await press(key);
        await expect(panel).toBeVisible();
        const block = blockOf(panel, id);
        await expect(block).toHaveAttribute('open', '');
        const focus = control ?? block.locator(':focus');
        await expect(focus).toBeFocused();
        await expect(focus).toBeInViewport();
        await expect(review).toHaveCount(0);
        await picture(tag);
      };
      const hands = blockOf(panel, 'shift').locator('.production-workforce input');
      const setCrew = async (n: number) => {
        await unfold();
        const shift = await openBlock(panel, 'shift', pressLine);
        const apply = button(shift, say('Apply', 'Appliquer'));
        await pressLine(hands);
        await page.keyboard.press('Control+a');
        await page.keyboard.type(String(n));
        await pressLine(apply);
        await expect(apply).toHaveAttribute('data-preview', 'false', { timeout: 30_000 });
        await expect(hands).toHaveValue(String(n));
      };
      const order = async (command: 'suspend' | 'resume') => {
        await unfold();
        const works = await openBlock(panel, 'works', pressLine);
        await pressLine(button(works.locator('[data-order="item"]'), crewWords[lang][command]));
      };
      const pattern = (item: Pattern) => panel.locator('[data-use-target="make:' + item + '"] [data-use-key]');
      const recorded = (level: Gauge) => level.sources.filter(s => s.rms > -80 && s.gain > 0).map(s => s.clip);
      const silent = async (tag: string) => {
        await first();
        await page.waitForTimeout(5000);
        expect(recorded(await hear(tag, 5000))).toEqual([]);
      };

      // The order at home is a light weapon. The two bands are going on.
      await picture('01-colony');
      await goIn(0, 1);
      await expect(line).toContainText(titleTerm(lang, 'weapon_l2'));
      await expect(line).toContainText(f.gun[1]!);
      await picture('02-first-view');
      await fold();
      await cameraKeys(camera, press);
      await roomCut(room, lang, picture);
      await first();
      const pour = await hear('03-tap-and-hoist', 19_000);
      await climb('04-stack');
      await stock('steel_l', '05-light-steel');
      await stock('fuel_cells', '06-cells');
      await reach(desks.shift, 'shift', hands, '07-duty-board');
      await reach(desks.post, 'post', null, '08-post');
      await reach(desks.garrison, 'garrison', null, '09-garrison');
      await reach(desks.level, 'change', panel.locator('[data-room-desk="level"]'), '10-next-level');
      await reach(cut('weapon_l2'), 'gear', pattern('weapon_l2'), '11-light-weapon');
      await reach(cut('weapon_l3'), 'gear', pattern('weapon_l3'), '12-heavy-weapon');
      await reach(desks.works, 'works', null, '13-orders');
      await expect(line).toContainText(f.gun[1]!);
      // The order stays in place. The people gather, the metal goes dark.
      await order('suspend');
      await expect(line).toContainText(f.suspended, { timeout: 30_000 });
      await silent('14-suspended');
      await page.waitForTimeout(45_000);
      await picture('15-under-duty-lamps');
      await order('resume');
      await expect(line).toContainText(f.gun[1]!, { timeout: 30_000 });
      await first();
      const running = await hear('16-resumed', 16_000);
      await setCrew(11);
      await expect(line).toContainText(f.short, { timeout: 30_000 });
      await first();
      await picture('17-small-shift');
      await setCrew(0);
      await expect(line).toContainText(f.unstaffed, { timeout: 30_000 });
      await silent('18-nobody');
      await setCrew(42);
      await expect(line).toContainText(f.gun[1]!, { timeout: 30_000 });
      await expect(line).not.toContainText(f.short);
      await goOut();

      // A second host is still fitting the muzzle despite the damage.
      // Its next order does not put a board on the bench.
      await goIn(1, 2);
      await expect(line).toContainText(f.gun[2]!);
      await expect(line).toContainText(f.damaged);
      await expect(line).toContainText(f.queue);
      await first();
      const damaged = await hear('19-damaged-and-busy', 12_000);
      await climb('20-alignment-head');
      await reach(desks.integrity, 'integrity', null, '21-condition');
      await reach(desks.works, 'works', null, '22-queue');
      await expect(blockOf(panel, 'works').locator('[data-order="item"]')).toHaveCount(2);
      await goOut();

      // The third line makes a routing board below the deck, out of the rain.
      await goIn(2, 3);
      await expect(line).toContainText(titleTerm(lang, 'salvo_router'));
      await expect(line).toContainText(f.board[2]!);
      await expect(button(room, desks.level)).toHaveCount(0);
      await first();
      await seek(cut('salvo_router'));
      const bench = await hear('23-router-on-bench', 18_000);
      expect(recorded(bench)).not.toContain('pour');
      await climb('24-mast-and-recuperator');
      await stock('silicon', '25-silicon');
      await reach(cut('salvo_router'), 'gear', pattern('salvo_router'), '26-article-bench');
      await goOut();

      // A dry rack stops only the work whose price includes heavy steel.
      await goIn(3, 1);
      await expect(line).toContainText(f.missing);
      await expect(line).toContainText(resourceName(lang, 'steel_h'));
      await silent('27-short-of-heavy-steel');
      await stock('steel_h', '28-bare-rack');
      await goOut();

      // A level is being added. The existing room stays under the scaffold.
      await goIn(4, 1);
      await expect(line).toContainText(f.upgrade);
      await expect(button(room, desks.shift)).toHaveCount(0);
      await silent('29-new-level');
      await reach(desks.works, 'works', null, '30-works');
      await goOut();

      // Nothing is on the last skid until the captain orders it. Choosing
      // the pattern opens the recipe, then the review takes a second action.
      await goIn(5, 1);
      await expect(line).toContainText(f.idle);
      await silent('31-empty-line');
      await expect(button(room, desks.works)).toHaveCount(0);
      const make = pattern('weapon_l2');
      await reach(cut('weapon_l2'), 'gear', make, '32-recipe');
      await expect(line).toContainText(f.idle);
      await openBlock(panel, 'gear', pressLine);
      await pressLine(make);
      await expect(review).toBeVisible();
      await picture('33-review');
      await confirmSpend(page);
      await expect(line).toContainText(f.gun[0]!, { timeout: 30_000 });
      await expect(line).toContainText(titleTerm(lang, 'weapon_l2'));
      await first();
      const fresh = await hear('34-first-barrel', 15_000);
      await goOut();

      // Only a few sources can sound at once. Check non-silent samples
      // from the whole visit, including the actual numbered footsteps.
      const clips = [pour, running, damaged, bench, fresh].flatMap(recorded);
      for (const clip of ['pour', 'room/finish', 'room/rail']) expect(clips).toContain(clip);
      expect(clips.some(clip => /^room\/step-[1-6]$/.test(clip))).toBe(true);
      expect(errors).toEqual([]);
    });
  });
}
