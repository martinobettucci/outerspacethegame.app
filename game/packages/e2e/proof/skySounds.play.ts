/** @spec docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
/** @verifies docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
/** Fresh weather sound career at ×1. No time override or forecast in the player.
 * Record the real output with the music down, then isolate the sky by hand. */
import { expect, test, type Locator } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { levelMark, term } from '@atg/shared';
import { findSource } from '../../client/src/audio/lab/findSource';
import { spotOneShot } from '../../client/src/audio/lab/spotOneShot';
import { shot } from './channelSteps';
import { gauge, skyTracks } from './earGauge';
import { studio, type Reading } from './studio';
import { LANGUAGES, VIEWS } from './views';

function mono(args: string[]) {
  const b = execFileSync('ffmpeg', ['-nostdin', '-v', 'error', ...args, '-ac', '1', '-ar', '8000', '-f', 'f32le', '-'], { maxBuffer: 4 * 1024 * 1024 });
  return new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4);
}
const original = (name: string) => mono(['-i', fileURLToPath(new URL('../../client/public/audio/' + name + '.ogg', import.meta.url))]);

/** Compare the captured signal with the recordings. A download alone proves nothing. */
function identify(folder: string, window: Reading, expected: string[], storm: boolean) {
  const sample = mono(['-f', 'f32le', '-ar', '48000', '-ac', '2', '-ss', String(window.from),
    '-t', String(window.seconds), '-i', folder + '/stream.f32le']);
  for (const name of expected) {
    const match = findSource(original(name), sample, sample);
    console.info(name, match);
    expect(match.confidence, name).toBeGreaterThan(0.7);
    expect(match.leftDb, name).toBeGreaterThan(-50);
  }
  if (storm) {
    const rolls = [1, 2, 3].map(n => spotOneShot(original('sky/thunder-' + n), sample));
    console.info('Thunder', rolls);
    expect(rolls.some(r => r.score > 0.08 && Math.abs(1 - r.rate) < 0.001 && r.gain > 0.001 && r.offsetMs > 0)).toBe(true);
  }
}

const cases = {
  day: ['sky/temperate-day'],
  dusk: ['sky/temperate-day', 'sky/temperate-night'],
  storm: ['sky/rain', 'sky/temperate-night'],
};

for (const [view, options] of [VIEWS[0], VIEWS[2]]) for (const lang of LANGUAGES) {
  for (const [scene, expected] of Object.entries(cases)) test(view + ' sky sound ' + lang + ' ' + scene, async ({}, info) => {
    test.setTimeout(240_000);
    const folder = info.outputPath('signal'), fr = lang === 'fr', storm = scene === 'storm';
    const press = (key: Locator) => view === 'phone' ? key.tap() : key.click();
    const recorded: Reading[] = [];
    await studio(folder, async (page, capture) => {
      await press(page.getByLabel('E-mail', { exact: true }));
      await page.keyboard.type('weather-' + scene + '@atg.local');
      await page.keyboard.press('Tab');
      await page.keyboard.type('OrbitStage-47');
      await page.keyboard.press('Enter');
      const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
      await expect(nav).toBeVisible({ timeout: 60_000 });
      await press(page.getByRole('button', { name: /^(Bridge settings|Réglages de passerelle)$/ }));
      await press(page.getByRole('radio', { name: fr ? 'Français' : 'English', exact: true }));
      await page.keyboard.press('Escape');
      const off = async (family: string) => {
        await press(page.getByRole('button', { name: fr ? 'Table de mixage' : 'Audio mixer', exact: true }));
        const fader = page.getByTestId('audio-slider-' + family);
        await press(fader);
        await page.keyboard.press('Home');
        await expect(fader).toHaveValue('0');
        await page.keyboard.press('Escape');
      };
      await off('music');
      await press(nav.getByRole('group', { name: fr ? 'Planètes' : 'Planets', exact: true }).getByRole('button').first());
      await expect(page.getByTestId('planet-canvas')).toHaveAttribute('data-surface', 'geology', { timeout: 60_000 });
      const sky = page.locator('button.sky-reading');
      await expect(sky).toHaveAttribute('data-weather', storm ? 'thunderstorm' : 'clear', { timeout: 30_000 });
      await expect(sky).toHaveAccessibleName(fr ? /^Heure locale/ : /^Local hour/);
      const loops = async () => (await skyTracks(page)).filter(f => !f.startsWith('sky/thunder-'));
      await expect.poll(loops, { timeout: 30_000 }).toEqual(expected);
      await shot(page, info, scene);
      const sample = await capture();
      await sample('colony', 3000);

      // Approach an operating generator. Its monitor owns the same machine voice.
      const name = term(lang, 'wind_turbine') + ' ' + levelMark(lang, 1);
      const tile = new RegExp('^' + (fr ? 'Case' : 'Tile') + ' \\d+ — ' + name, 'i');
      await page.getByRole('button', { name: tile }).press('Enter');
      const site = page.getByRole('region', { name: fr ? 'Réglages du bâtiment' : 'Building settings' });
      await press(site.getByRole('button', { name: fr ? 'Inspecter le site' : 'Inspect site' }));
      const monitor = page.locator('.work-monitor[role=dialog]');
      await expect(monitor.locator('.work-frame')).toHaveAttribute('data-signal', 'on', { timeout: 60_000 });
      await sample('approach', 2500);
      const [heard, together] = await Promise.all([gauge(page, 4000), sample('turbine', 4000)]);
      console.info('At the turbine', heard);
      expect(heard.loops[0]?.clip).toBe('wind_turbine');
      expect(heard.nature).toBeGreaterThan(-80);
      expect(heard.machines - heard.nature).toBeGreaterThan(10);
      await shot(page, info, 'turbine');
      await page.keyboard.press('Escape');
      await expect(monitor).toHaveCount(0);
      await page.keyboard.press('Escape');

      await off('machines');
      await sample('settle', 2500);
      expect(await loops()).toEqual(expected);
      const isolated = await sample('sky', 16000, storm ? async () => {
        await expect.poll(async () => (await skyTracks(page)).some(f => f.startsWith('sky/thunder-')),
          { timeout: 45000, intervals: [300] }).toBe(true);
      } : undefined);
      expect(isolated.rms).toBeGreaterThan(-75);
      expect(together.rms).toBeGreaterThan(isolated.rms);
      recorded.push(isolated);
      await press(nav.getByRole('button', { name: fr ? /^Galaxie/ : /^Galaxy/ }));
      await expect(page.getByTestId('galaxy-canvas')).toBeVisible();
      await expect.poll(() => skyTracks(page)).toEqual([]);
      await shot(page, info, 'chart');
    }, true, options);
    identify(folder, recorded[0]!, expected, storm);
  });
}
