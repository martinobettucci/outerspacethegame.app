/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
/** Each title starts on its own seeded proof database with waterMoves.sql.
 * The clock runs at normal speed. The only orders are made on screen. */
import { test, expect as assertion, type Locator, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { waterPlant } from '../../client/src/i18n/waterPlant';
import { button, shot } from './channelSteps';
import { gauge, places, type Gauge } from './earGauge';
import { studio } from './studio';
import { LANGUAGES, VIEWS } from './views';
import { wheelTo } from './wheelTo';

const expect = assertion.configure({ timeout: 20_000 });
const stations = async (page: Page) => (await places(page)).filter(p => p.clip === 'waterworks');

/** Keep the same source under the lens as the player comes closer. On a
 * short screen the glass between the header and the cards is quite narrow. */
async function approach(page: Page, id: string, press: (key: Locator) => Promise<void>) {
  const view = page.getByTestId('planet-canvas').locator('canvas').first();
  const centre = async () => {
    for (let n = 0; n < 4; n++) {
      const box = (await view.boundingBox())!;
      const point = (await stations(page)).find(p => p.id === id);
      if (!point) throw Error('Lost the station while approaching');
      if (Math.hypot(point.x, point.y) < .045) break;
      const half = (value: number) => Math.min(.60, Math.max(-.60, value)) / 4;
      const x = box.x + box.width / 2, y = box.y + box.height / 2;
      const dx = half(point.x) * box.width, dy = half(point.y) * box.height;
      await page.mouse.move(x + dx, y + dy);
      await page.mouse.down();
      await page.mouse.move(x - dx, y - dy, { steps: 8 });
      await page.mouse.up();
      await page.waitForTimeout(330);
    }
  };
  await centre();
  for (let n = 0; n < 10; n++) {
    await press(page.locator('.surface-zoom button').last());
    await page.waitForTimeout(180);
    if (n % 2 === 1) await centre();
  }
  await expect.poll(async () => {
    const p = (await stations(page)).find(one => one.id === id);
    return p ? Math.hypot(p.x, p.y) : Infinity;
  }).toBeLessThan(.24);
}

for (const [size, options] of VIEWS) for (const lang of LANGUAGES) {
  test(`Water from the channel to the tanker · ${size} ${lang}`, async ({}, info) => {
    test.setTimeout(520_000);
    const folder = info.outputPath('water');
    const fr = lang === 'fr', words = waterPlant[lang];
    await studio(folder, async (page, capture) => {
      const press = (key: Locator) => size === 'phone' ? key.tap() : key.click();
      const picture = async (label: string) => {
        await page.mouse.move(2, 2);
        await page.waitForTimeout(650);
        await shot(page, info, label);
      };
      for (const [field, value] of [['E-mail', 'demo@atg.local'], ['Password', 'demo-password-1']] as const) {
        await press(page.getByLabel(field, { exact: true }));
        await page.keyboard.type(value);
      }
      await page.keyboard.press('Enter');
      const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
      await expect(nav).toBeVisible({ timeout: 60_000 });
      await press(button(page, /^(Bridge settings|Réglages de passerelle)$/));
      await press(page.getByRole('radio', { name: fr ? 'Français' : 'English', exact: true }));
      await expect(nav).toHaveAccessibleName(fr ? 'Navigation principale' : 'Main');
      await page.keyboard.press('Escape');
      await press(nav.getByRole('group', { name: fr ? 'Planètes' : 'Planets', exact: true }).getByRole('button').first());
      const map = page.getByTestId('planet-canvas');
      await expect(map).toHaveAttribute('data-surface', 'geology', { timeout: 60_000 });
      await expect.poll(async () => (await stations(page)).filter(p => p.power > 0).length).toBe(3);
      await page.waitForTimeout(1800);
      const sample = await capture();
      const log: Record<string, Gauge> = {};
      const hear = async (label: string, ms = 3200) => {
        await page.waitForTimeout(1800);
        const [audio, level] = await Promise.all([sample(label, ms), gauge(page, ms)]);
        log[label] = level;
        writeFileSync(folder + '/levels.json', JSON.stringify(log, null, 2));
        expect(audio.peak).toBeGreaterThan(-80);
        await picture(label);
        return level;
      };
      const out = page.locator('.surface-zoom button').first();
      await picture('01-colony');
      for (let i = 0; i < 4; i++) await press(out);
      const far = await hear('02-far');
      const closest = (await stations(page)).sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))[0]!;
      await approach(page, closest.id, press);
      const near = await hear('03-close', 6000);
      const gain = (reading: Gauge) => reading.loops.find(voice => voice.id === closest.id)?.gain ?? 0;
      expect(gain(near)).toBeGreaterThan(gain(far));
      expect(near.machines).toBeGreaterThan(near.music);
      expect(near.machines).toBeGreaterThan(near.nature);
      expect(near.machines).toBeGreaterThan(far.machines);
      for (let i = 0; i < 7; i++) await press(out);

      const panel = page.getByRole('region', { name: fr ? 'Réglages du bâtiment' : 'Building settings', exact: true });
      const inspect = button(panel, fr ? 'Inspecter le site' : 'Inspect site');
      const monitor = page.locator('.work-monitor');
      const marker = (level: number) => (fr ? 'N' : 'L') + level;
      // The ground is drawn over its keyboard targets. Start from the first
      // zoom key and go backwards through the occupied sites in plot order.
      const open = async (level: number) => {
        const site = page.locator('.planet-tile-keyboard-target[data-occupied="true"]').nth(level - 1);
        await expect(site).toHaveAccessibleName(new RegExp(' — (station de pompage|waterworks) ' + marker(level), 'i'));
        await press(out);
        for (let n = 0; n < 24 && !(await site.and(page.locator(':focus')).count()); n++)
          await page.keyboard.press('Shift+Tab');
        await expect(site).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(panel).toBeVisible();
      };
      const closePanel = async () => {
        await page.keyboard.press('Escape');
        await expect(panel).toHaveCount(0);
      };
      const back = async () => {
        await press(button(monitor, fr ? 'Retour au bâtiment' : 'Return to building'));
        await expect(monitor).toHaveCount(0);
        await expect(panel).toBeVisible();
      };
      const fits = async (node: Locator) => {
        expect(await node.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
      };
      const look = async (level: number, tag: string, active: boolean) => {
        await wheelTo(inspect);
        await press(inspect);
        await expect(monitor.locator('.work-frame')).toHaveAttribute('data-signal', 'on', { timeout: 40_000 });
        await expect(monitor.getByRole('heading')).toContainText(marker(level));
        await expect(monitor.locator('.work-duty')).toHaveAttribute('data-on', String(active));
        await expect.poll(async () => (await stations(page)).length).toBe(1);
        await fits(monitor);
        await picture(tag + '-site');
        await press(button(monitor, fr ? 'Machines' : 'Machinery'));
        await expect(monitor.locator('.work-frame canvas')).toHaveAccessibleName(words.machine);
        const recording = await hear(tag + '-machine', active ? 6000 : 2800);
        const source = (await stations(page))[0]!;
        if (active) {
          expect(source.power).toBeGreaterThan(0);
          expect(recording.loops.map(loop => loop.id)).toEqual([source.id]);
          expect(recording.machines).toBeGreaterThan(recording.music);
          expect(recording.machines).toBeGreaterThan(recording.nature);
        } else {
          expect(source.power).toBe(0);
          expect(recording.loops).toHaveLength(0);
          expect(recording.machines).toBeLessThan(-90);
        }
        return source.id;
      };

      let last = '';
      for (const level of [1, 2, 3]) {
        await open(level);
        last = await look(level, '04-level-' + level, true);
        // Right cooling head in the opening view. The camera scales with
        // height on these screens. Hit the visible equipment itself.
        const canvas = monitor.locator('.work-frame canvas');
        const glass = (await canvas.boundingBox())!;
        const position = { x: glass.width / 2 + .208 * glass.height, y: .685 * glass.height };
        if (size === 'phone') await canvas.tap({ position });
        else await canvas.click({ position });
        await expect(monitor.getByRole('status')).toContainText(words.fans[1]);
        await picture('04-fan-' + level);
        await press(monitor.locator('.work-tool button'));
        await press(button(monitor, words.key));
        await fits(monitor.locator('.work-tools-list'));
        for (const [part, fitted] of [[words.second, level >= 2], [words.meter, level >= 3], [words.bend, level === 3]] as const)
          await expect(button(monitor, part[0])).toHaveCount(fitted ? 1 : 0);
        const tool = level === 1 ? words.pump : level === 2 ? words.second : words.bend;
        await press(button(monitor, tool[0]));
        await expect(monitor.getByRole('status')).toContainText(tool[1]);
        await picture('05-detail-' + level);
        await press(monitor.locator('.work-tool button'));
        if (level === 3) {
          await press(button(monitor, fr ? 'Arrêt sur image' : 'Still frame'));
          await expect(monitor).toHaveAttribute('data-motion', 'hold');
          const held = await hear('06-held');
          expect(held.loops.map(loop => loop.id)).toEqual([last]);
          expect(held.machines).toBeGreaterThan(-70);
          await press(button(monitor, fr ? 'Reprendre' : 'Resume'));
          await expect(monitor).toHaveAttribute('data-motion', 'live');
          await press(button(monitor, fr ? 'Monter la caméra' : 'Raise camera'));
          await press(button(monitor, fr ? 'Tourner à gauche' : 'Turn left'));
          await sample('07-sampling-round', 42_000);
          await picture('07-fans-and-probe');
        }
        await back();
        await closePanel();
      }

      // The first plant on the way in need not be the one making heavy
      // water. Keep this last plot in the lens through both saved orders.
      await approach(page, last, press);
      const audible = (reading: Gauge) => reading.loops.some(voice => voice.id === last && voice.gain > 0);
      expect(audible(await hear('07-before-stop'))).toBe(true);
      await open(3);
      const crew = panel.getByRole('slider', { name: words.crew });
      const rate = panel.getByRole('slider', { name: fr ? 'Régime' : 'Run at', exact: true });
      const apply = button(panel, fr ? 'Appliquer' : 'Apply');
      const original = Number(await crew.inputValue());
      expect(original).toBeGreaterThan(0);
      const change = async (target: number, tag: string) => {
        await wheelTo(crew);
        await press(crew);
        if (!target) await page.keyboard.press('Home');
        else {
          await page.keyboard.press('End');
          const max = Number(await crew.inputValue());
          expect(max).toBeGreaterThanOrEqual(target);
          for (let n = max; n > target; n--) await page.keyboard.press('ArrowLeft');
        }
        await expect(crew).toHaveValue(String(target));
        await expect(panel.locator('.production-workforce input')).toHaveValue(String(target));
        await expect(rate).toHaveValue('100');
        await expect(apply).toHaveAttribute('data-preview', 'true');
        await picture(tag + '-draft');
        await wheelTo(apply);
        await press(apply);
        await expect(page.locator('.planet-notice')).toHaveText(fr ? 'Réglages appliqués.' : 'Settings applied.');
        await expect(apply).toHaveAttribute('data-preview', 'false');
        await expect.poll(async () => {
          const points = await stations(page);
          return points.filter(p => p.power > 0).length === (target ? 3 : 2) &&
            points.some(p => p.id === last && (target ? p.power > 0 : p.power === 0));
        }).toBe(true);
        await picture(tag + '-applied');
      };

      await change(0, '08-stop');
      await closePanel();
      expect(audible(await hear('08-stopped-on-map'))).toBe(false);
      await open(3);
      expect(await look(3, '09-off', false)).toBe(last);
      await back();
      await change(original, '10-restart');
      await closePanel();
      expect(audible(await hear('10-restarted-on-map'))).toBe(true);
      await open(3);
      expect(await look(3, '11-on', true)).toBe(last);
      await back();
      await closePanel();
      await picture('12-back');
    }, true, options);
    // Keep the original stereo take and its time reference alongside the
    // synchronised film. The visit starts after the sign-in screen.
    const take = JSON.parse(readFileSync(folder + '/film.json', 'utf8'));
    execFileSync('ffmpeg', [
      '-nostdin', '-n', '-v', 'error', '-ss', String(take.soundAfterMs / 1000), '-i', take.film,
      '-f', 'f32le', '-ar', '48000', '-ac', '2', '-i', folder + '/stream.f32le',
      '-map', '0:v:0', '-map', '1:a:0', '-shortest', '-c:v', 'libx264', '-preset', 'veryfast',
      '-crf', '18', '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', info.outputPath(`water-${size}-${lang}.mp4`),
    ]);
  });
}
