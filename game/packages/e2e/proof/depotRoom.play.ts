/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-114 | docs/DESIGN_SYSTEM_APP.md §14.202 | docs/MANUAL_PLAN.md §10.180 */
/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @verifies docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O5-43 | docs/DESIGN_SYSTEM_APP.md §14.191 */
/** @verifies docs/BACKLOG.md#O5-43 | docs/DESIGN_SYSTEM_APP.md §14.191 | docs/MANUAL_PLAN.md §10.169 */
/** A fresh conquest posts career, at real speed, for each of the six views.
 * Rysh keeps three large depots. The first has a keeper. */
import { roomCut } from '../tests/roomCut';
import { ALL_RESOURCE_IDS } from '@atg/shared';
import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { board, french, screen, t } from './conquestBridge';
import { gauge as soundLevels } from './earGauge';
import { studio, type Recording } from './studio';
import { tabTo } from './tabTo';
import { blockOf, openBlock } from '../tests/panelBlocks';

test.use(screen);
const touch = process.env.ATG_PHONE === '1', small = process.env.ATG_SMALL_VIEW === '1';
const film = french && !touch && !small;
const inside = t('Inside the depot', 'Dans le dépôt');
const shared = t('All depots on this world show the same stock.', 'Tous les dépôts de ce monde montrent le même stock.');

async function visit(page: Page, info: TestInfo, capture?: () => Promise<Recording>) {
  page.setDefaultTimeout(40_000);
  const errors: string[] = [], sounds = new Set<string>();
  page.on('response', r => {
    const path = new URL(r.url()).pathname;
    if (path.startsWith('/audio/')) sounds.add(path.replace(/\.(mp3|ogg)$/, ''));
  });
  const b = await board(page, info, 'atlas-30476766', errors, !!capture);
  const tiles = page.getByRole('group', { name: t('Planet surface tiles', 'Cases de la planète') });
  const panel = page.locator('.ls-building-panel');
  const room = page.getByRole('region', { name: inside, exact: true });
  const camera = page.locator('.room-console');
  const enter = b.button(t('Go inside', 'Entrer'), panel);
  const useKey = async (target: Locator) => {
    await tabTo(target);
    await page.keyboard.press('Enter');
  };
  const press = small ? useKey : b.press;
  const open = async (site: Locator) => {
    await useKey(site);
    await expect(panel).toBeVisible();
  };
  const close = async (target: Locator) => {
    await page.keyboard.press('Escape');
    await expect(target).toHaveCount(0);
  };
  const fold = async () => {
    if (await panel.isVisible()) await b.press(b.button(t('Fold the panel', 'Replier le panneau'), room));
    await expect(panel).toBeHidden();
  };
  const firstView = async () => {
    await b.press(b.button(t('First view', 'Première vue'), camera));
    await page.waitForTimeout(1000);
  };
  const sign = async (name: RegExp) => {
    const key = b.button(name, room);
    if (!small) {
      for (let i = 0; i < 10 && await key.getAttribute('data-shown') !== 'true'; i++) {
        const right = await key.evaluate(el => parseFloat(el.style.left) > el.parentElement!.clientWidth / 2);
        await b.press(b.button(right ? t('Slide right', 'Aller à droite') : t('Slide left', 'Aller à gauche'), camera));
        await page.waitForTimeout(850);
      }
      await expect(key).toHaveAttribute('data-shown', 'true');
    }
    await press(key);
  };

  if (capture) {
    await b.press(b.button(t('Audio mixer', 'Table de mixage')));
    const music = page.getByTestId('audio-slider-music');
    await b.press(music);
    await page.keyboard.press('Home');
    await expect(music).toHaveValue('0');
    await page.keyboard.press('Escape');
  }
  await b.press(b.nav.getByRole('button', { name: /Rysh/ }));
  await expect(tiles).toBeAttached({ timeout: 45_000 });
  await open(tiles.getByRole('button', { name: /mine [LN]3/i }).first());
  await expect(panel).toBeVisible();
  await b.shot('01-mine');
  await close(panel);
  const depots = tiles.getByRole('button', { name: /depot|dépôt/i });
  await expect(depots).toHaveCount(3);
  await open(depots.first());
  // The door is at the top of the panel; the next block can scroll it away on a phone.
  await expect(enter).toBeInViewport();
  await openBlock(panel, 'post', useKey);
  await expect(panel.getByTestId('building-post')).toContainText(t('In charge', 'En poste'));
  await expect(panel.locator('.room-unavailable')).toHaveCount(0);
  await b.shot('02-door');
  // The mayor can leave this depot idle when the world's basic allowance
  // covers the harvest. See it at rest, then give it the available crew
  // with the same controls a captain uses, before the recorded visit.
  const shift = blockOf(panel, 'shift');
  const staff = shift.locator('input[type=number]');
  const idle = t('No one is on duty here.', 'Personne n’est de service ici.');
  if (await staff.inputValue() === '0') {
    await press(enter);
    await expect(room.getByText(idle, { exact: true })).toBeVisible();
    await expect(room.locator('.room-sign')).toHaveCount(ALL_RESOURCE_IDS.length + 2, { timeout: 60_000 });
    await b.shot('02-at-rest');
    await close(room);
    const target = shift.locator('.crew-slider__best');
    await expect(target).toBeEnabled();
    await useKey(target);
    await expect(staff).not.toHaveValue('0');
    const apply = b.button(t('Apply', 'Appliquer'), shift);
    await expect(apply).toBeEnabled();
    await useKey(apply);
    await expect(apply).toBeDisabled({ timeout: 30_000 });
    await close(panel);
    await open(depots.first());
    await expect(staff).not.toHaveValue('0');
    await expect(enter).toBeInViewport();
  }
  const sample = await capture?.();
  await sample?.('Rysh', 2000);
  await press(enter);
  await expect(b.button(t('Back to the colony', 'Retour à la colonie'), room)).toBeFocused();
  await expect(room.locator('.room-sign')).toHaveCount(ALL_RESOURCE_IDS.length + 2, { timeout: 60_000 });
  await expect(room.locator('.room-plate > div:first-of-type > p')).toContainText(t(/3 · .*free/, /3 · .*libres/));
  await expect(room.getByText(shared, { exact: true })).toBeInViewport();
  await expect(room.locator('.room-notes')).not.toContainText(idle);
  await expect(b.button(t(/^Level plate/, /^Plaque de niveau/), room)).toHaveCount(0);
  await expect(page.getByTestId('planet-canvas')).toBeHidden();
  // A phone can show the bridge scaled to a wider layout.
  const narrow = await page.evaluate(() => innerWidth <= 980 || innerHeight <= 560);
  expect(await panel.isVisible()).toBe(!narrow);
  await b.shot('03-depot');
  await fold();
  await roomCut(room, french ? 'fr' : 'en', b.shot);
  await firstView();

  const move = (name: string) => b.press(b.button(name, camera));
  const right = t('Slide right', 'Aller à droite');
  if (sample) {
    // A short shift takes up to 55 seconds, more when the display is slow: the
    // room never moves more than a tenth of a second per picture. Hear it on
    // both sides by moving past the gantry, leaving time on a slower display.
    const listen = async (name: string) => {
      for (let turn = 1; ; turn++) {
        const both = await Promise.all([sample(name, 120_000), soundLevels(page, 120_000)]);
        if (turn === 3 || both[1].sources.some(p => p.clip.startsWith('room/scale-'))) return both;
      }
    };
    const [a, east] = await listen('Balance à droite');
    await move(right);
    await move(right);
    const [c, west] = await listen('Balance à gauche');
    await info.attach('balance.json', {
      contentType: 'application/json', body: JSON.stringify([{ ...east, from: a.from }, { ...west, from: c.from }]),
    });
    for (const reading of [east, west]) {
      expect(reading.sources.some(p => p.clip === 'room/rollers')).toBe(true);
      expect(reading.sources.some(p => p.clip.startsWith('room/scale-'))).toBe(true);
    }
    for (const take of [a, c]) {
      expect(Math.min(take.left, take.right)).toBeGreaterThan(-70);
      expect(take.peak).toBeLessThan(0);
    }
    for (const track of ['ambience/depot', 'room/hoist', 'room/rollers', 'exchange/load-1', 'exchange/load-3', 'exchange/delivery-1'])
      expect(sounds.has('/audio/' + track), track).toBe(true);
    await firstView();
  }
  const water = b.button(t(/^Water ·/, /^Eau ·/), room);
  const gold = b.button(t(/^Gold ·/, /^Or ·/), room);
  // No gold mine or consumption of gold on Rysh. Its reading stays put
  // while the living colony uses water and produces new ore.
  const common = await gold.getAttribute('aria-label');
  expect(common).toBeTruthy();
  const inspection = page.getByRole('dialog', { name: t('Stock inspection', 'Inspection des stocks') });
  if (small) {
    await tabTo(water);
    await expect(room.locator('.room-tag')).toHaveText((await water.getAttribute('aria-label'))!);
    await b.shot('04-water');
    await page.keyboard.press('Enter');
  } else {
    // This is the projection of the tank, not a permanent sign. Point right
    // at its glass and let the scene find the object under the press.
    const box = (await water.boundingBox())!;
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    const canvas = room.locator('.room-canvas canvas');
    const area = (await canvas.boundingBox())!;
    if (touch) await canvas.tap({ position: { x: x - area.x, y: y - area.y } });
    else {
      await page.mouse.move(x, y);
      await expect(room.locator('.room-tag')).toHaveText((await water.getAttribute('aria-label'))!);
      await b.shot('04-water');
      await page.mouse.click(x, y);
    }
  }
  await expect(inspection.getByRole('heading', { name: t('Water', 'Eau'), exact: true })).toBeVisible();
  await b.shot('05-inspection');
  await close(inspection);
  await expect(room).toBeVisible();
  // Tab has carried the small view to the water on the far right.
  if (small) await firstView();
  // Look across the little bins, then back far enough to take in the
  // upper transfer tiers and the last tower on the right.
  for (let i = 0; i < 10; i++) {
    if (await gold.evaluate(el => parseFloat(el.style.left) < el.parentElement!.clientWidth * 0.6)) break;
    await move(right);
    await page.waitForTimeout(800);
  }
  await move(t('Zoom in', 'Agrandir'));
  await expect(gold).toBeInViewport();
  await b.shot('06-bins');
  const up = b.button(t('Look higher', 'Regarder plus haut'), camera);
  for (let i = 0; i < 10 && await up.isEnabled(); i++) await move(t('Zoom out', 'Réduire'));
  await expect(up).toBeDisabled();
  const along = camera.locator('.surface-bearing > span').last();
  for (let i = 0; i < 14 && !/100\s*%/.test(await along.innerText()); i++) {
    await move(right);
    await page.waitForTimeout(650);
  }
  await expect(along).toContainText(/100\s*%/);
  await b.shot('06-transfer');
  await firstView();
  await sign(t(/^Scales ·/, /^Balance ·/));
  const gauge = panel.getByTestId('storage-curve');
  await expect(gauge).toBeFocused();
  await expect(gauge).toBeInViewport();
  await b.shot('07-storage');
  // Under the panel of a phone the room's camera keys are one bar, which one press opens.
  const bar = camera.locator('.console-line');
  if (await page.evaluate(() => innerHeight < 640)) {
    await expect(bar).toHaveAttribute('aria-expanded', 'false');
    await expect(camera.getByRole('button')).toHaveCount(1);
    await b.press(bar);
    await expect(b.button(t('First view', 'Première vue'), camera)).toBeVisible();
    await b.press(bar);
    await expect(camera.getByRole('button')).toHaveCount(1);
  } else await expect(bar).toBeHidden();
  await fold();
  await firstView();
  await sign(t(/^Duty board/, /^Tableau de service/));
  await expect(shift).toHaveAttribute('open', '');
  const dial = shift.locator('.crew-slider__field input');
  await expect(dial).toBeFocused();
  await expect(dial).toBeInViewport();
  await expect(page.getByTestId('spend-review')).toHaveCount(0);
  await b.shot('08-crew');
  await close(room);
  await expect(enter).toBeFocused();
  await expect(enter).toBeInViewport();
  await expect(page.getByTestId('planet-canvas')).toBeVisible();
  await b.shot('09-back');
  await close(panel);
  await open(depots.last());
  await press(enter);
  await expect(gold).toHaveAttribute('aria-label', common!, { timeout: 60_000 });
  await expect(room.getByText(shared, { exact: true })).toBeInViewport();
  await b.shot('10-same-stock');
  await close(room);
  await expect(enter).toBeFocused();
  await sample?.('Retour à la colonie', 2000);
  expect(errors).toEqual([]);
}

if (film) {
  test('A filmed visit to the depot on Rysh with its own sound', async ({}, info) => {
    test.setTimeout(1_100_000);
    const folder = info.outputPath('depot');
    await studio(folder, (page, capture) => visit(page, info, capture), true);
    // Keep only the visit, starting with the first sound. The home page and
    // the choice of language stay outside the film handed to the captain.
    const take = JSON.parse(readFileSync(folder + '/film.json', 'utf8'));
    execFileSync('ffmpeg', [
      '-nostdin', '-n', '-v', 'error', '-ss', String(take.soundAfterMs / 1000), '-i', take.film,
      '-f', 'f32le', '-ar', '48000', '-ac', '2', '-i', folder + '/stream.f32le',
      '-map', '0:v:0', '-map', '1:a:0', '-shortest', '-c:v', 'libx264', '-preset', 'veryfast',
      '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart',
      info.outputPath('depot.mp4'),
    ]);
  });
} else {
  test('From a mine to the stock and shift of a depot on Rysh', async ({ page }, info) => {
    test.setTimeout(360_000);
    await visit(page, info);
  });
}
