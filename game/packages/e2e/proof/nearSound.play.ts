/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @verifies docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @spec docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §14 | docs/DESIGN_SYSTEM_APP.md §14.143 */
/** @verifies docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §14 | docs/DESIGN_SYSTEM_APP.md §14.143 */
/** The « combat » career, from the home page, with mouse and keyboard only. The levels are
 * read at the output of the browser, with the default sound settings and the music on. */
import { devices, test, expect, type Locator, type Page, type TestInfo } from '@playwright/test';
import { AUDIO_AMBIENCE } from '@atg/shared';
import { aboard, button, shot } from './channelSteps';
import { gauge, places, type Gauge } from './earGauge';

const colony = (page: Page) => page.getByTestId('planet-canvas').locator('canvas').first();
/** The chart draws on its largest canvas. */
async function picture(page: Page): Promise<Locator> {
  const sizes = await page.locator('canvas').evaluateAll((all) => all.map((c) => c.clientWidth * c.clientHeight));
  return page.locator('canvas').nth(sizes.indexOf(Math.max(...sizes)));
}

/** The player drags a source to the middle of the picture with the mouse, then comes closer
 * with the zoom key. */
async function approach(page: Page, view: Locator, id: string, notches: number) {
  const centre = async () => {
    for (let pass = 0; pass < 3; pass++) {
      const box = (await view.boundingBox())!;
      const at = (await places(page)).find((p) => p.id === id);
      if (!at || Math.hypot(at.x, at.y) < 0.04) return;
      const clamp = (v: number) => Math.max(-0.75, Math.min(0.75, v));
      const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      const dx = (clamp(at.x) * box.width) / 2,
        dy = (clamp(at.y) * box.height) / 2;
      await page.mouse.move(middle.x + dx / 2, middle.y + dy / 2);
      await page.mouse.down();
      await page.mouse.move(middle.x - dx / 2, middle.y - dy / 2, { steps: 8 });
      await page.mouse.up();
      await page.waitForTimeout(350);
    }
  };
  await centre();
  for (let i = 0; i < notches; i++) {
    const closer = button(page, 'Zoom in');
    if (await closer.isDisabled()) break;
    await closer.click();
    await page.waitForTimeout(150);
    if (i % 3 === 2) await centre();
  }
  await centre();
  await page.waitForTimeout(2500);
  // A thing that moves has drifted meanwhile.
  await centre();
  const at = (await places(page)).find((p) => p.id === id);
  console.log('EAR at', at?.clip, at?.x.toFixed(2), at?.y.toFixed(2));
}

const report: string[] = [];
function say(label: string, g: Gauge) {
  const line =
    `${label.padEnd(20)} nature ${g.nature} machines ${g.machines} music ${g.music} mix ${g.mix} ` +
    `plain ${g.plain.machines}/${g.plain.music} | ` +
    g.loops.slice(0, 4).map((l) => `${l.clip}:${l.gain}`).join(' ');
  report.push(line);
  console.log('EAR ' + line);
}
const zoomOut = async (page: Page) => {
  for (let i = 0; i < 4; i++) await button(page, 'Zoom out').click();
  await page.waitForTimeout(2500);
};

test('A working place is heard when one comes close', async ({ page }, proof) => {
  test.setTimeout(420_000);
  const faults: string[] = [];
  page.on('pageerror', (e) => faults.push(e.message));
  await aboard(page, 'combat-1288');
  await button(page.getByRole('navigation', { name: 'Main' }), /Velix/).click();
  await expect(page.getByTestId('planet-canvas')).toHaveAttribute('data-surface', 'geology', { timeout: 35_000 });
  await page.waitForTimeout(3000);
  say('colony-default', await gauge(page));
  const heardHere = await places(page);
  console.log('EAR places', JSON.stringify(heardHere.map((p) => [p.clip, Math.round(p.power * 100) / 100])));
  await shot(page, proof, '01-colony');
  await zoomOut(page);
  const far = await gauge(page);
  say('colony-far', far);
  await shot(page, proof, '02-colony-far');

  const site = heardHere
    .filter((p) => p.power > 0 && Object.hasOwn(AUDIO_AMBIENCE, p.clip) && p.clip !== 'residential')
    .sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))[0]!;
  await approach(page, colony(page), site.id, 13);
  const close = await gauge(page);
  say('close-' + site.clip, close);
  await shot(page, proof, '03-close-building');

  // The garrison and the hull that stands on the ground.
  const others: Record<string, Gauge> = {};
  for (const clip of ['turret_light', 'personal']) {
    await zoomOut(page);
    const thing = (await places(page)).find((p) => p.clip === clip);
    expect(thing, clip + ' is submitted by the colony').toBeTruthy();
    await approach(page, colony(page), thing!.id, 13);
    others[clip] = await gauge(page);
    say('close-' + clip, others[clip]!);
    await shot(page, proof, '04-close-' + clip);
  }

  // The monitor of the building: the camera of an inspection.
  await zoomOut(page);
  await approach(page, colony(page), site.id, 6);
  const view = (await colony(page).boundingBox())!;
  await page.mouse.click(view.x + view.width / 2, view.y + view.height / 2);
  await button(page, 'Inspect site').click();
  await expect(page.locator('.work-monitor .work-frame')).toHaveAttribute('data-signal', 'on', { timeout: 21_000 });
  await page.waitForTimeout(2500);
  const inspection = await gauge(page);
  say('inspection', inspection);
  await shot(page, proof, '05-inspection');
  await button(page.locator('.work-monitor'), 'Machinery').click();
  await page.waitForTimeout(2000);
  say('inspection-machine', await gauge(page));

  await proof.attach('levels', { body: report.join('\n'), contentType: 'text/plain' });
  // A working tool may be closer than the building's bearing.
  const lead = close.loops[0]!;
  expect(lead.id === site.id || lead.id.startsWith(site.id + '.')).toBe(true);
  expect(close.sources.some(v => v.id === site.id && v.clip === site.clip)).toBe(true);
  expect(close.machines - close.music, 'over the score').toBeGreaterThan(3);
  expect(close.machines - close.nature, 'far over nature').toBeGreaterThan(10);
  expect(close.machines - far.machines, 'grows on the way').toBeGreaterThan(8);
  expect(far.nature - close.nature, 'nature steps back').toBeGreaterThan(4);
  for (const [clip, reading] of Object.entries(others)) {
    expect(reading.loops[0]!.clip).toBe(clip);
    expect(reading.machines - reading.music, clip + ' over the score').toBeGreaterThan(2);
  }
  expect(inspection.machines - inspection.music, 'inspection over the score').toBeGreaterThan(3);
  expect(faults).toEqual([]);
});

test('Hulls are heard on the chart and in their monitor, and a stored one is silent', async ({ page }, proof) => {
  test.setTimeout(300_000);
  await aboard(page, 'combat-1288');
  await page.keyboard.press('g');
  await page.waitForTimeout(6000);
  say('chart-default', await gauge(page));
  const listed = await places(page);
  console.log('EAR chart places', JSON.stringify(listed.map((p) => [p.clip, p.power, p.x, p.y])));
  const orbit = listed.find((p) => p.clip === 'combat_s');
  expect(orbit, 'the hovering hull is on the chart').toBeTruthy();
  // Six steps of the key reach about 4×. The hull circles its world: listen as soon as it is centred.
  await approach(page, await picture(page), orbit!.id, 6);
  const hover = await gauge(page, 1500);
  say('chart-hovering', hover);
  const after = (await places(page)).find((p) => p.id === orbit!.id);
  console.log('EAR after', after?.x.toFixed(2), after?.y.toFixed(2));
  await shot(page, proof, '06-chart-hull');

  await page.keyboard.press('f');
  await page.getByLabel('Fleet telemetry').waitFor();
  const monitor = async (name: RegExp, label: string) => {
    await page.locator('.fleet-choice').filter({ hasText: name }).first().click();
    await page.waitForTimeout(4000);
    const reading = await gauge(page);
    say(label, reading);
    await shot(page, proof, label);
    return reading;
  };
  const docked = await monitor(/Sovereign anchor/, '07-monitor-docked');
  const flying = await monitor(/Watchkeeper/, '08-monitor-hovering');
  const stored = await monitor(/First hauler/, '09-monitor-stored');
  await proof.attach('levels', { body: report.join('\n'), contentType: 'text/plain' });
  expect(hover.machines - hover.music, 'hovering hull on the chart').toBeGreaterThan(2);
  for (const reading of [docked, flying]) expect(reading.machines - reading.music).toBeGreaterThan(2);
  expect(stored.machines).toBeLessThan(-80);
});

const phone = (({ defaultBrowserType: _, ...rest }) => rest)(devices['Pixel 7 landscape']);
for (const [name, lang, use] of [
  ['desk-en', 'en', { viewport: { width: 1440, height: 900 } }],
  ['desk-fr', 'fr', { viewport: { width: 1440, height: 900 } }],
  ['small-en', 'en', { viewport: { width: 1152, height: 720 } }],
  ['small-fr', 'fr', { viewport: { width: 1152, height: 720 } }],
  ['phone-en', 'en', phone],
  ['phone-fr', 'fr', phone],
] as const)
  test.describe(name, () => {
    test.use(use);
    test('the sound key says what cannot be heard', async ({ page }, info: TestInfo) => {
      test.setTimeout(180_000);
      const fr = lang === 'fr';
      const t = (en: string, french: string) => (fr ? french : en);
      const press = (at: Locator) => (name.startsWith('phone') ? at.tap() : at.click());
      await aboard(page, 'combat-1288');
      if (fr) {
        await page.keyboard.press('i');
        await press(page.getByRole('radio', { name: 'Français', exact: true }));
        await page.keyboard.press('Escape');
      }
      const silent = page.getByTestId('audio-silent');
      const mixer = button(page, t('Audio mixer', 'Table de mixage'));
      const frame = async (label: string) => {
        await page.waitForTimeout(700);
        await shot(page, info, `${name}-${label}`);
        const fits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
        expect(fits, label + ' fits the screen').toBe(true);
      };
      await press(mixer);
      await expect(page.getByTestId('audio-slider-machines')).toBeVisible();
      await expect(silent).toHaveText('');
      await frame('mixer');
      // A phone shows the 1280 wide bridge scaled: the page, not the glass, is the measure.
      const screen = await page.evaluate(() => ({ width: window.innerWidth, height: window.innerHeight }));
      const panel = (await page.locator('.ls-audio__panel').boundingBox())!;
      expect(panel.x).toBeGreaterThanOrEqual(0);
      expect(panel.x + panel.width).toBeLessThanOrEqual(screen.width);
      expect(panel.y + panel.height, 'the whole panel is reached').toBeLessThanOrEqual(screen.height);
      await press(page.getByTestId('audio-slider-machines'));
      await page.keyboard.press('Home');
      await expect(silent).toHaveText(t('Machines off', 'Machines coupées'));
      await press(page.getByTestId('audio-slider-ambience'));
      await page.keyboard.press('Home');
      await expect(silent).toHaveText(t('Machines and ambience off', 'Machines et ambiance coupées'));
      await press(mixer);
      await frame('families-off');
      await press(button(page, t('Mute audio', 'Couper le son')));
      await expect(silent).toHaveText(t('Sound off', 'Son coupé'));
      await frame('muted');
      const line = (await silent.boundingBox())!;
      expect(line.x).toBeGreaterThanOrEqual(0);
      expect(line.x + line.width).toBeLessThanOrEqual(screen.width);
      expect(line.height, 'short line').toBeLessThanOrEqual(44);
    });
  });
