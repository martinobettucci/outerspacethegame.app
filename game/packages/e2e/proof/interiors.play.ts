/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-114 | docs/DESIGN_SYSTEM_APP.md §14.202 | docs/MANUAL_PLAN.md §10.180 */
/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
/** @verifies docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
/** @spec docs/BACKLOG.md#O1-58 | docs/BACKLOG.md#O1-76 | docs/BACKLOG.md#O1-78 | docs/AUDIO_PLAN.md §13 | docs/GAME_BOOK.md §§9, 14 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §§5, 10.94 */
/** @verifies docs/BACKLOG.md#O1-58 | docs/BACKLOG.md#O1-76 | docs/BACKLOG.md#O1-78 | docs/AUDIO_PLAN.md §13 | docs/GAME_BOOK.md §§9, 14 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §§5, 10.94 */
/** Prepared `commerce` career, from the home page: a port with a visiting hull
 * and a warehouse with five articles. A wide desk with the mouse, a small desk
 * with the keyboard alone, and a phone held sideways, in both languages.
 * Nothing is changed, so the same database serves every visit. The visitor
 * leaves after 720 game hours: at 600 times the real pace, 25 minutes after the preparation.
 * `ATG_PROOF_ROOMS=1` visits the captain of `commerce rooms`, whose two buildings are at level 3.
 * One more visit is filmed with its sound: each blow of the crane is on the side where the picture shows it. */
import { roomCut } from '../tests/roomCut';
import { devices, expect, test, type Locator, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { skyTracks } from './earGauge';
import { studio } from './studio';
import { wheelTo } from './wheelTo';
import { blockOf } from '../tests/panelBlocks';
import { cameraKeys } from './cameraKeys';

const great = process.env.ATG_PROOF_ROOMS === '1', captain = great ? 'exchange-428@atg.local' : 'exchange-176@atg.local', level = great ? 3 : 1;
const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
const words = {
  en: {
    port: /^Tile \d+ — spaceport/i, store: /^Tile \d+ — warehouse/i, enter: 'Go inside', leave: 'Back to the colony',
    inPort: 'Inside the spaceport', inStore: 'Inside the warehouse', berth: /^Berth \d · S · visiting hull S/,
    articles: /^Articles: [1-9]\d* stored/, right: 'Slide right', left: 'Slide left', closer: 'Zoom in', first: 'First view', item: /^Hull patch kit × 1$/i, reserve: 'Warehouse command deck', close: 'Close warehouse',
    fold: 'Fold the panel', unfold: 'Show the panel', desk: /^Duty board/, bays: /^Size S bays: 0 stored/,
  },
  fr: {
    port: /^Case \d+ — spatioport/i, store: /^Case \d+ — entrepôt/i, enter: 'Entrer', leave: 'Retour à la colonie',
    inPort: 'Dans le spatioport', inStore: 'Dans l’entrepôt', berth: /^Quai \d · S · coque S en visite/,
    articles: /^Articles : [1-9]\d* en réserve/, right: 'Aller à droite', left: 'Aller à gauche', closer: 'Agrandir', first: 'Première vue', item: /× 1$/, reserve: /entrepôt/i, close: /Fermer l’entrepôt/,
    fold: 'Replier le panneau', unfold: 'Afficher le panneau', desk: /^Tableau de service/, bays: /^Baies de taille S : 0 en réserve/,
  },
};
const reachable = (control: Locator) =>
  control.evaluate((n) => {
    const r = n.getBoundingClientRect();
    return r.x >= 0 && r.y >= 0 && r.right <= innerWidth && r.bottom <= innerHeight &&
      n.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  });

async function aboard(page: Page, fr: boolean) {
  // The recorder brings its own page, which is already there.
  if (page.url() === 'about:blank') await page.goto('/');
  await page.getByLabel('E-mail').click();
  await page.keyboard.type(captain);
  await page.getByLabel('Password', { exact: true }).click();
  await page.keyboard.type('OrbitStage-47');
  await page.keyboard.press('Enter');
  const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
  await expect(nav).toBeVisible({ timeout: 45_000 });
  if (fr) {
    await page.getByRole('button', { name: 'Bridge settings' }).click();
    await page.getByRole('radio', { name: 'Français', exact: true }).click();
    await expect(nav).toHaveAccessibleName('Navigation principale');
    await page.keyboard.press('Escape');
  }
  return nav;
}

async function visit(page: Page, lang: 'en' | 'fr', keyboard: boolean, folder: (name: string) => string, folded = false) {
  const w = words[lang], errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const shot = async (name: string) => {
    await page.waitForTimeout(1500);
    await page.screenshot({ path: folder(name + '.jpeg'), type: 'jpeg', quality: 92 });
  };
  const press = async (control: Locator) => {
    if (!keyboard) {
      // A sign out of the picture: the room slides under the camera keys, as a player does.
      if (await control.evaluate((n) => n.matches('.room-sign[data-shown=false]'))) await slideTo(control);
      if (!(await reachable(control))) await wheelTo(control);
      return control.click();
    }
    await control.waitFor();
    const here = control.and(page.locator(':focus'));
    for (let i = 0; i < 200 && !(await here.count()); i++) await page.keyboard.press('Tab');
    await expect(control).toBeFocused();
    await page.keyboard.press('Enter');
  };
  const slideTo = async (sign: Locator) => {
    await cameraKeys(page.locator('.room-console'));
    for (let i = 0; i < 12 && (await sign.getAttribute('data-shown')) !== 'true'; i++) {
      const right = await sign.evaluate((n) => parseFloat(n.style.left) > n.parentElement!.clientWidth / 2);
      await page.locator('.room-console').getByRole('button', { name: right ? w.right : w.left, exact: true }).click();
      await page.waitForTimeout(900);
    }
    await expect(sign).toHaveAttribute('data-shown', 'true');
  };
  const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true });
  const room = (name: string) => page.getByRole('region', { name, exact: true });
  /** A building of the colony: under the pointer, or by its place in the Tab order. */
  const choose = async (name: RegExp) => {
    const site = page.locator('.planet-tile-keyboard-target').and(page.getByRole('button', { name }));
    if (keyboard) return press(site);
    const box = (await site.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  };
  const enter = async (site: RegExp, name: string) => {
    await choose(site);
    await press(button(w.enter));
    await expect(room(name)).toBeVisible();
    // The focus enters the room with the player.
    await expect(room(name).getByRole('button', { name: w.leave })).toBeFocused();
    await expect(room(name).locator('.room-sign').first()).toBeAttached({ timeout: 30_000 });
    await expect(page.getByTestId('planet-canvas')).toBeHidden();
    await expect(page.locator('.ls-card-dock')).toBeHidden();
    await page.waitForTimeout(2500);
    // No sign hides another one, and none is under the plate or the camera.
    const clash = await room(name).evaluate((view) => {
      const box = (n: Element) => n.getBoundingClientRect();
      const signs = [...view.querySelectorAll('.room-sign[data-shown=true]')].map(box);
      const fixed = [view.querySelector('.room-plate')!, document.querySelector('.room-console')!].map(box);
      return signs.filter((a, i) => [...signs.slice(i + 1), ...fixed].some((b) =>
        a.x < b.right - 1 && b.x < a.right - 1 && a.y < b.bottom - 1 && b.y < a.bottom - 1)).length;
    });
    expect(clash).toBe(0);
  };

  /** The door works during the wait: out before the room is there, and nothing of it stays. */
  const turnBack = async (site: RegExp, name: string) => {
    await choose(site);
    await press(button(w.enter));
    await expect(room(name)).toBeVisible();
    await press(room(name).getByRole('button', { name: w.leave }));
    await expect(room(name)).toHaveCount(0);
    await expect(page.locator('.room-canvas canvas')).toHaveCount(0);
    await expect(button(w.enter)).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('.ls-building-panel')).toHaveCount(0);
  };

  const nav = await aboard(page, lang === 'fr');
  await press(nav.getByRole('group', { name: lang === 'fr' ? 'Planètes' : 'Planets', exact: true }).getByRole('button').first());
  await expect(page.getByTestId('planet-canvas')).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(4000);
  await shot('1-colony');

  await turnBack(w.port, w.inPort);
  await enter(w.port, w.inPort);
  await expect(room(w.inPort).locator('.room-plate p')).toContainText(new RegExp('^\\D*' + level + ' ·'));
  const panel = page.locator('.ls-building-panel');
  expect(await panel.isVisible()).toBe(!folded);
  await shot('2-port');
  // Along the room and closer, then back to the first view.
  const camera = page.locator('.room-console'), place = camera.locator('.surface-bearing');
  const start = await place.textContent();
  if (keyboard) {
    // Reduced motion: two pictures of the same view are the same picture, under the plate and its focused key.
    const canvas = page.getByTestId('interior-canvas').locator('canvas'), box = (await canvas.boundingBox())!;
    const still = () => page.screenshot({ clip: { x: box.x, y: box.y + 80, width: box.width, height: box.height - 80 } });
    const one = await still();
    await page.waitForTimeout(1500);
    expect(one.equals(await still())).toBe(true);
    for (let i = 0; i < 20 && !(await canvas.and(page.locator(':focus')).count()); i++) await page.keyboard.press('Shift+Tab');
    await expect(canvas).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('+');
  } else {
    await cameraKeys(camera, press);
    for (const name of [w.right, w.right, w.closer]) await press(camera.getByRole('button', { name, exact: true }));
  }
  await expect(place).not.toHaveText(start!);
  await shot('2b-port-further');
  if (keyboard) await page.keyboard.press('Home');
  else await press(camera.getByRole('button', { name: w.first, exact: true }));
  await expect(place).toHaveText(start!);
  // The visiting hull leads to the landing rules, in the panel beside it.
  await press(room(w.inPort).getByRole('button', { name: w.berth }));
  const rules = blockOf(panel, 'landing');
  await expect(rules).toBeVisible();
  await expect(rules.getByRole('combobox').first()).toBeFocused();
  await shot('3-landing-rules');
  await press(button(w.fold));
  await expect(panel).toBeHidden();
  await shot('4-port-folded');
  await roomCut(room(w.inPort), lang, shot);
  await page.keyboard.press('Escape');
  await expect(room(w.inPort)).toHaveCount(0);
  await expect(page.getByTestId('planet-canvas')).toBeVisible();
  await expect(button(w.enter)).toBeFocused();
  await expect.poll(() => reachable(button(w.enter))).toBe(true);
  await shot('5-back');
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);

  await enter(w.store, w.inStore);
  await expect(room(w.inStore).locator('.room-plate p')).toContainText(new RegExp('^\\D*' + level + ' ·'));
  await expect(room(w.inStore).getByRole('button', { name: w.bays })).toBeVisible();
  await expect(room(w.inStore).getByRole('button', { name: w.articles })).toBeAttached();
  await shot('6-warehouse');
  // An article on its shelf opens the reserve on itself.
  const article = room(w.inStore).getByRole('button', { name: w.item }).first();
  const name = (await article.getAttribute('aria-label'))!;
  if (keyboard) await press(article);
  else {
    const box = (await article.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await expect(room(w.inStore).locator('.room-tag')).toBeVisible();
    await shot('7-article-aimed');
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  }
  const reserve = page.getByRole('dialog', { name: w.reserve });
  await expect(reserve).toBeVisible();
  if (keyboard) await expect(reserve.getByRole('heading', { name })).toBeVisible();
  await shot('8-reserve');
  await press(button(w.close));
  await expect(reserve).toHaveCount(0);
  await expect(room(w.inStore)).toBeVisible();
  await press(room(w.inStore).getByRole('button', { name: w.desk }));
  await expect(blockOf(panel, 'shift')).toHaveAttribute('open', '');
  await shot('9-service');
  if (await panel.isVisible()) await press(button(w.fold));
  await roomCut(room(w.inStore), lang, shot);
  await press(room(w.inStore).getByRole('button', { name: w.leave }));
  await expect(button(w.enter)).toBeFocused();
  expect(errors).toEqual([]);
}

test.describe('small desk', () => {
  test.use({ viewport: { width: 1152, height: 720 }, contextOptions: { reducedMotion: 'reduce' } });
  test('Walk into both buildings with the keyboard alone, in French', async ({ page }, info) => {
    await visit(page, 'fr', true, (n) => info.outputPath(n));
  });
});
test.describe('phone', () => {
  test.use(phone);
  for (const lang of ['en', 'fr'] as const)
    test('Walk into both buildings on a phone held sideways, ' + lang, async ({ page }, info) => {
      await visit(page, lang, false, (n) => info.outputPath(n), true);
    });
});
test('Walk into both buildings from a wide desk', async ({ page }, info) => {
  await visit(page, 'en', false, (n) => info.outputPath(n));
});

/** What is heard more on one side: the time, and how much further right than left it is, in dB. The tone of the
 * building is in the middle, so that only the things of the room are found. */
function sided(stream: Buffer, from: number, seconds: number) {
  const block = 2400, db = (n: number) => 10 * Math.log10(Math.max(1e-12, n)), level: { at: number; l: number; r: number }[] = [];
  for (let f = Math.round(from * 48_000); f + block < (from + seconds) * 48_000 && (f + block) * 8 <= stream.length; f += block) {
    let l = 0, r = 0;
    // The difference between two samples leaves the low hum out: what remains is the short, clear sounds.
    for (let i = Math.max(1, f); i < f + block; i++) { l += (stream.readFloatLE(i * 8) - stream.readFloatLE(i * 8 - 8)) ** 2; r += (stream.readFloatLE(i * 8 + 4) - stream.readFloatLE(i * 8 - 4)) ** 2; }
    level.push({ at: f / 48_000, l, r });
  }
  const calm = level.map(({ l, r }) => l + r).sort((a, b) => a - b)[Math.floor(level.length / 2)]!, found: { at: number; side: number; over: number }[] = [];
  let until = -Infinity;
  for (const { at, l, r } of level) {
    const side = +(db(r) - db(l)).toFixed(1), over = +(db(l + r) - db(calm)).toFixed(1), last = found.at(-1);
    if (Math.abs(side) < 3 || over < 6) continue;
    // One gesture of the crane rings for a second or two.
    if (last && at < until) { if (over > last.over) Object.assign(last, { side, over }); } else found.push({ at: +at.toFixed(2), side, over });
    until = at + 2;
  }
  return found;
}

test('Hear both rooms, from the colony and back', async ({}, info) => {
  test.setTimeout(500_000);
  const folder = info.outputPath('signal'), w = words.en, asked: string[] = [];
  const cycles: { room: string; from: number; seconds: number }[] = [];
  await studio(folder, async (page, capture) => {
    page.on('request', (r) => { if (r.url().includes('/audio/')) asked.push(new URL(r.url()).pathname); });
    const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true });
    const nav = await aboard(page, false);
    await button('Audio mixer').click();
    // The room alone: no music. The two other faders stay where the game puts them.
    await page.getByTestId('audio-slider-music').click();
    await page.keyboard.press('Home');
    await page.keyboard.press('Escape');
    await nav.getByRole('group', { name: 'Planets', exact: true }).getByRole('button').first().click();
    await expect(page.getByTestId('planet-canvas')).toBeVisible({ timeout: 60_000 });
    await page.waitForTimeout(5000);
    const sample = await capture();
    const colony = await sample('colony', 3000);
    await expect.poll(() => skyTracks(page)).not.toEqual([]);
    const enter = async (site: RegExp, name: string) => {
      const box = (await page.locator('.planet-tile-keyboard-target').and(page.getByRole('button', { name: site })).boundingBox())!;
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await button(w.enter).click();
      await expect(page.getByRole('region', { name, exact: true }).locator('.room-sign').first()).toBeAttached({ timeout: 30_000 });
      await button(w.fold).click();
    };
    const camera = async (name: string) => {
      await cameraKeys(page.locator('.room-console'));
      await page.locator('.room-console').getByRole('button', { name, exact: true }).click();
    };
    const ambience = () => page.evaluate(() => (window.__atgAudio!.snapshot() as { ambience: string[] }).ambience);

    await enter(w.store, w.inStore);
    await sample('warehouse, opening', 3000);
    expect(await ambience()).toEqual(['warehouse']);
    expect(await skyTracks(page)).toEqual([]);
    // The crane goes from one end of this picture to the other, and back: one whole cycle.
    await camera(w.left);
    await page.waitForTimeout(1500);
    const whole = await sample('warehouse, one cycle of the crane', 78_000);
    cycles.push({ room: 'warehouse', ...whole });
    await camera(w.closer);
    await camera(w.closer);
    await sample('warehouse, closer', 12_000);
    await button(w.leave).click();
    await page.waitForTimeout(1200);
    const back = await sample('colony again', 3000);
    expect(await ambience()).not.toEqual(['warehouse']);
    await expect.poll(() => skyTracks(page)).not.toEqual([]);
    // The colony is itself again, neither doubled nor cut.
    expect(Math.abs(back.rms - colony.rms)).toBeLessThan(3);
    await page.keyboard.press('Escape');

    await enter(w.port, w.inPort);
    await sample('spaceport, opening', 3000);
    expect(await ambience()).toEqual(['spaceport']);
    expect(await skyTracks(page)).toEqual([]);
    cycles.push({ room: 'spaceport', ...(await sample('spaceport, one cycle of the crane', 78_000)) });
    for (const name of [w.closer, w.closer, w.right]) await camera(name);
    await sample('spaceport, closer', 12_000);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1200);
    await sample('colony, last', 3000);
  }, true);
  const stream = readFileSync(folder + '/stream.f32le');
  for (const { room, from, seconds } of cycles) {
    const heard = sided(stream, from, seconds);
    console.log('ATG sides', room, JSON.stringify(heard));
    // The crane takes its load on the left, sets it down on the right, takes it again there and brings it back.
    expect(heard.slice(0, 4).map((b) => (b.side > 6 ? 'right' : b.side < -6 ? 'left' : 'middle')), room).toEqual(['left', 'right', 'right', 'left']);
  }
  // A whole cycle needs both crane drives. The first strike also prepares the boots and loads.
  for (const id of ['crane', 'hoist', 'step-1', 'tread-1', 'case-1', 'pallet-1']) {
    expect(asked.some(path => path === '/audio/room/' + id + '.ogg' || path === '/audio/room/' + id + '.mp3'), id).toBe(true);
  }
  expect(asked.some(path => path.startsWith('/audio/sky/'))).toBe(true);
});
