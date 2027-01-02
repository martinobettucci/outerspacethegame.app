/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** Eight worlds of one captain at the normal clock. Each title starts on
 * its own weather solar career. Each visit fits in one
 * spell on each world, selected during preparation. */
import { expect as assertion, test, type Locator } from '@playwright/test';
import { GENERATOR_CELLS, SOLAR_SKY, type GeneratorLevel, type SkyWeather } from '@atg/shared';
import { crewWords } from '../../client/src/i18n/construction';
import { siteName } from '../../client/src/i18n/genericMine';
import { interiorLabels } from '../../client/src/i18n/interiorLabels';
import { powerLabels, powerNumber } from '../../client/src/i18n/powerLabels';
import { skyLabels } from '../../client/src/i18n/skyLabels';
import { blockOf, lineOf, openBlock } from '../tests/panelBlocks';
import { roomCut } from '../tests/roomCut';
import { cameraKeys } from './cameraKeys';
import { button } from './channelSteps';
import { places } from './earGauge';
import { plantFilm } from './plantFilm';
import { tabTo } from './tabTo';
import { LANGUAGES, VIEWS } from './views';
import { wheelTo } from './wheelTo';

const expect = assertion.configure({ timeout: 20_000 });
type Sign = 'power' | 'level' | 'guard' | 'stand';

for (const [size, options] of VIEWS) for (const lang of LANGUAGES) {
  test('Under the solar panels · ' + size + ' ' + lang, async ({}, info) => {
    test.setTimeout(1_200_000);
    const words = interiorLabels[lang], labels = powerLabels[lang], fr = lang === 'fr';
    await plantFilm(info, 'solar-room', size, lang, options, async page => {
      await expect.poll(async () => (await places(page)).some(p => p.clip === 'solar_field' && p.power > 0)).toBe(true);
    }, async ({ page, press, picture, hear, panel, marker, openPlot, closePanel, fits }) => {
      const errors: string[] = [];
      page.on('pageerror', e => errors.push(e.message));
      const room = page.getByRole('region', { name: words.inside.solar_field, exact: true });
      const line = room.locator('.room-plate > div:first-of-type > p');
      const enter = button(panel, words.enter), camera = page.locator('.room-console');
      const key = (name: Sign) => button(room, words.desks[name]);
      const worlds = page.getByRole('navigation', { name: fr ? 'Navigation principale' : 'Main', exact: true })
        .getByRole('group', { name: fr ? 'Planètes' : 'Planets', exact: true });
      const pressLine = async (control: Locator) => { await wheelTo(control); await press(control); };
      const fold = async () => {
        if (await panel.isVisible()) await press(button(room, words.fold));
        await expect(panel).toBeHidden();
      };
      const unfold = async () => {
        if (!await panel.isVisible()) await press(button(room, words.unfold));
        await expect(panel).toBeVisible();
      };
      const move = async (name: string) => {
        await cameraKeys(camera, press);
        await press(button(camera, name));
        await page.waitForTimeout(700);
      };
      const first = () => move(words.move.home);
      const power = blockOf(panel, 'power'), machine = power.locator('[data-generator="solar_field"]');
      const rows = machine.locator('tr[data-output="solar_field"]'), switchKey = machine.locator('[data-use-key]');
      const readPower = async (level: GeneratorLevel, weather: SkyWeather, stopped = false) => {
        await unfold();
        await openBlock(panel, 'power', pressLine);
        await expect(rows).toHaveCount(level === 3 ? 1 : 2);
        // Every one of these worlds has at least the full hours of sun.
        const now = stopped ? 0 : GENERATOR_CELLS[level - 1]! * SOLAR_SKY[weather];
        const values = rows.first().locator('td');
        await expect(values).toHaveCount(3);
        await expect(values.first()).toHaveText(powerNumber(now, lang));
        if (stopped) await expect(values).toHaveText(['0', '0', '0']);
        else {
          await expect(values.nth(1)).not.toHaveText('0');
          await expect(values.last()).not.toHaveText('0');
        }
        await expect(machine.locator('.sky-machine__limits dt').last()).toHaveText(skyLabels[lang].weather[weather]);
        await expect(blockOf(panel, 'shift')).toHaveCount(0);
        await expect(blockOf(panel, 'make')).toHaveCount(0);
        await fits(machine);
      };
      const goIn = async (name: string | null, level: GeneratorLevel, state: keyof typeof words.solar, weather: SkyWeather) => {
        if (name) {
          await press(button(worlds, name));
          await expect(page.locator('.plaque-name h2')).toHaveText(name, { timeout: 30_000 });
          await expect(page.getByTestId('planet-canvas')).toHaveAttribute('data-surface', 'geology', { timeout: 60_000 });
          await page.waitForTimeout(1800);
        }
        await openPlot(0, new RegExp(' — ' + siteName(lang, { key: 'solar_field', recipe: null, works: null }) + ' ' + marker(level), 'i'));
        await readPower(level, weather, state === 'upgrade' || state === 'repair' || state === 'abandoned');
        await pressLine(enter);
        await expect(button(room, words.leave)).toBeFocused();
        await expect(key('power')).toHaveCount(1, { timeout: 60_000 });
        await expect(line).toHaveText(marker(level) + ' · ' + words.solar[state]);
        await expect(room.locator('.room-notes, .room-list')).toHaveCount(0);
        await expect(page.getByTestId('planet-canvas')).toBeHidden();
        await fits(room);
        await fold();
        await first();
        await expect(key('power')).toHaveAttribute('data-shown', 'true');
        const signs = room.locator('.room-sign');
        await expect(room.locator('.room-sign[data-shown="false"]')).toHaveCount(0);
        // The small icon sits inside the touch target. Include the reach
        // of its transparent edge, measured from the inside of the border.
        for (const [width, height] of await signs.evaluateAll(nodes => nodes.map(node => {
          const edge = getComputedStyle(node, '::before');
          return [node.clientWidth - parseFloat(edge.left) - parseFloat(edge.right),
            node.clientHeight - parseFloat(edge.top) - parseFloat(edge.bottom)] as const;
        }))) {
          expect(width).toBeGreaterThanOrEqual(44);
          expect(height).toBeGreaterThanOrEqual(44);
        }
      };
      const goOut = async () => {
        await page.keyboard.press('Escape');
        await expect(room).toHaveCount(0);
        await expect(enter).toBeFocused();
        await expect(page.getByTestId('planet-canvas')).toBeVisible();
        await closePanel();
      };
      // The keys stay enabled at the top. Only the meter's position on
      // the glass tells the visitor when the picture no longer moves.
      const climb = async (label: string) => {
        await fold();
        await first();
        const up = button(camera, words.move.up);
        if (await up.isDisabled()) await move(words.zoomIn);
        const height = () => key('power').evaluate(el => parseFloat(el.style.top));
        const foot = await height();
        let previous = -Infinity;
        for (let i = 0; i < 40 && Math.abs(await height() - previous) > 1; i++) {
          previous = await height();
          await move(words.move.up);
        }
        expect(Math.abs(await height() - previous)).toBeLessThanOrEqual(1);
        expect(await height()).toBeGreaterThan(foot + 10);
        await picture(label);
        await first();
      };
      // Close the block and the whole panel before choosing the object.
      // Its first control receives focus, without any order being placed.
      const reach = async (sign: Sign, control: Locator, label: string) => {
        await unfold();
        const block = await openBlock(panel, ({ power: 'power', level: 'change', guard: 'integrity', stand: 'works' } as const)[sign], pressLine);
        await pressLine(lineOf(block));
        await expect(block).not.toHaveAttribute('open', '');
        await fold();
        await first();
        const target = key(sign);
        await expect(target).toHaveAttribute('data-shown', 'true');
        if (size === 'small') { await tabTo(target); await page.keyboard.press('Enter'); }
        else await press(target);
        await expect(panel).toBeVisible();
        await expect(block).toHaveAttribute('open', '');
        await expect(control).toBeFocused();
        await expect(control).toBeInViewport();
        await expect(page.getByTestId('spend-review')).toHaveCount(0);
        await picture(label);
      };
      const sample = async (name: string, running: boolean) => {
        const take = await hear(name, running ? 6000 : 4000);
        const clips = take.sources.filter(s => s.rms > -80 && s.gain > 0).map(s => s.clip);
        expect(clips.some(clip => /^room\/step-[1-6]$/.test(clip))).toBe(false);
        for (const clip of ['solar_field', 'fan', 'room/charge']) expect(clips.includes(clip), clip).toBe(running);
      };

      await picture('01-noon-colony');
      await goIn(null, 1, 'tracking', 'clear');
      await sample('02-noon', true);
      await roomCut(room, lang, picture);
      await climb('03-two-leaves');
      await reach('level', panel.locator('[data-room-desk="level"]'), '04-plate');
      await reach('power', switchKey, '05-meter');
      await readPower(1, 'clear');
      await pressLine(button(machine, labels.stop));
      await expect(line).toHaveText(marker(1) + ' · ' + words.solar.paused);
      await readPower(1, 'clear', true);
      await expect(machine.getByRole('status')).toHaveText(labels.reasons.paused);
      await fold();
      await sample('06-stopped', false);
      await reach('power', switchKey, '07-switch');
      await pressLine(button(machine, labels.start));
      await expect(line).toHaveText(marker(1) + ' · ' + words.solar.tracking);
      await fold();
      await sample('08-started', true);
      await goOut();

      await goIn('Sarn', 2, 'damaged', 'overcast');
      await picture('09-guard');
      await climb('10-four-leaves');
      await reach('guard', blockOf(panel, 'integrity').locator('.site-zoom'), '11-inspect');
      await readPower(2, 'overcast');
      await goOut();

      await goIn('Ilmar', 3, 'tracking', 'clear');
      await expect(key('level')).toHaveCount(0);
      await sample('12-three-converters', true);
      await climb('13-six-leaves');
      await goOut();
      await goIn('Doran', 3, 'parked', 'thunderstorm');
      await picture('14-storm');
      await climb('15-runoff');
      await goOut();
      await goIn('Mira', 3, 'parked', 'clear');
      await picture('16-night');
      await climb('17-night-berth');
      await reach('power', switchKey, '18-daily-share');
      await readPower(3, 'clear');
      await goOut();

      const works = blockOf(panel, 'works');
      const firstOrderControl = works.locator('select:enabled, input:enabled, button:enabled:not(.ls-help-mark)').first();
      await goIn('Tovik', 1, 'upgrade', 'snowfall');
      await expect(key('level')).toHaveCount(0);
      await picture('19-extension');
      await climb('20-snow');
      await reach('stand', firstOrderControl, '21-works');
      const toggle = works.getByTestId('work-toggle'), actions = crewWords[lang];
      const order = async (before: string, after: string, state: 'held' | 'upgrade') => {
        await unfold();
        await openBlock(panel, 'works', pressLine);
        await expect(toggle).toHaveAccessibleName(before);
        await expect(toggle).toHaveAttribute('aria-disabled', 'false');
        if (size === 'small') { await tabTo(toggle); await page.keyboard.press('Enter'); }
        else await pressLine(toggle);
        await expect(toggle).toHaveAccessibleName(after);
        await expect(line).toHaveText(marker(1) + ' · ' + words.solar[state]);
      };
      await order(actions.suspend, actions.resume, 'held');
      await fold();
      await first();
      await picture('21b-tools-down');
      await order(actions.resume, actions.suspend, 'upgrade');
      await reach('power', lineOf(power), '22-no-switch');
      await expect(switchKey).toHaveCount(0);
      await goOut();
      await goIn('Oryn', 2, 'repair', 'rain');
      await picture('23-repair');
      await reach('stand', firstOrderControl, '24-repair-order');
      await goOut();
      await goIn('Vale', 2, 'abandoned', 'cloudy');
      await sample('25-abandoned', false);
      await reach('guard', blockOf(panel, 'integrity').locator('.site-zoom'), '26-reclaim');
      await goOut();
      expect(errors).toEqual([]);
    });
  });
}
