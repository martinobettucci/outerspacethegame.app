/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
/** @verifies docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
/** @spec docs/BACKLOG.md#O1-58 | docs/BACKLOG.md#O1-76 | docs/BACKLOG.md#O1-78 | docs/AUDIO_PLAN.md §13 | docs/GAME_BOOK.md §§9, 14 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
/** @verifies docs/BACKLOG.md#O1-58 | docs/BACKLOG.md#O1-76 | docs/BACKLOG.md#O1-78 | docs/AUDIO_PLAN.md §13 | docs/GAME_BOOK.md §§9, 14 | docs/DAT.md §§14.77, 14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §§5, 10.94 */
/** Both rooms, seen from the side, against the server's own reading: empty, then full, the same hull
 * in the same berth, one picture and the sound of one place at a time, another player's direct requests,
 * and the list that replaces the picture. */
import { roomCut } from './roomCut';
import { GEAR, ROOM_FILES, fileSources } from '@atg/shared';
import { expect, test, type Page } from '@playwright/test';
import { boardHelpers, pickEmailByDna, registerSovereign, shot } from './lib.js';
import { tabTo } from '../proof/tabTo.js';
import { openTab } from '../proof/shipTabs.js';
import { blockOf } from './panelBlocks';

const runId = Date.now().toString(36);
type Detail = {
  buildings: { key: string; status: string }[];
  vehicles: { capacity: Record<'s' | 'm' | 'l', number>; stored: Record<'s' | 'm' | 'l', number> };
};
const detail = async (page: Page, id: string) => (await (await page.request.get('/api/planets/' + id)).json()) as Detail;
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true });
const room = (page: Page, name: 'spaceport' | 'warehouse' | 'depot') => page.getByRole('region', { name: 'Inside the ' + name, exact: true });

/** Counts what reaches the graphics card, per picture that holds a drawing. */
function meter() {
  const seen = { draws: 0, triangles: 0, pictures: 0, script: 0, emptied: 0, opened: [] as WebGL2RenderingContext[], busy: new Set<WebGL2RenderingContext>() };
  Object.assign(window, { roomMeter: seen });
  const gl = WebGL2RenderingContext.prototype;
  const count = (mode: number, n: number, copies: number) => {
    seen.draws++;
    if (mode === 4) seen.triangles += (n / 3) * copies;
    else if (mode === 5 || mode === 6) seen.triangles += (n - 2) * copies;
  };
  const wrap = (name: 'drawElements' | 'drawArrays' | 'drawElementsInstanced' | 'drawArraysInstanced', at: number, copies?: number) => {
    const real = gl[name] as (...a: number[]) => void;
    (gl as unknown as Record<string, unknown>)[name] = function (this: WebGL2RenderingContext, ...a: number[]) {
      // The panel draws its hardware once, off the page: that is no second picture.
      if ((this.canvas as HTMLCanvasElement).isConnected) seen.busy.add(this);
      count(a[0]!, a[at]!, copies ? a[copies]! : 1);
      return Reflect.apply(real, this, a);
    };
  };
  wrap('drawElements', 1);
  wrap('drawArrays', 2);
  wrap('drawElementsInstanced', 1, 4);
  wrap('drawArraysInstanced', 2, 3);
  const open = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
    const got = Reflect.apply(open, this, [kind, ...rest]);
    if (kind === 'webgl2' && got && !seen.opened.includes(got)) seen.opened.push(got);
    return got;
  } as typeof open;
  // A new size empties a picture: it must be drawn again before the page shows it.
  const size = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'width')!;
  Object.defineProperty(HTMLCanvasElement.prototype, 'width', {
    ...size,
    set(this: HTMLCanvasElement, value: number) {
      size.set!.call(this, value);
      const before = seen.draws;
      if (this.closest('.room-canvas')) queueMicrotask(() => { if (seen.draws === before) seen.emptied++; });
    },
  });
  const next = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (run) =>
    next((now) => {
      const before = seen.draws, start = performance.now();
      run(now);
      if (seen.draws === before) return;
      seen.pictures++;
      seen.script += performance.now() - start;
    });
}
type Meter = { roomMeter: { draws: number; triangles: number; pictures: number; script: number; emptied: number; opened: WebGL2RenderingContext[]; busy: Set<WebGL2RenderingContext> } };
const living = (page: Page) =>
  page.evaluate(() => (window as unknown as Meter).roomMeter.opened.filter((c) => !c.isContextLost()).length);
async function measure(page: Page, name: string) {
  await page.waitForTimeout(1500);
  const reading = await page.evaluate(async () => {
    const m = (window as unknown as Meter).roomMeter;
    m.busy.clear();
    Object.assign(m, { draws: 0, triangles: 0, pictures: 0, script: 0 });
    const start = performance.now();
    await new Promise((done) => setTimeout(done, 3000));
    const n = Math.max(1, m.pictures);
    return {
      pictures: m.pictures, canvases: m.busy.size, draws: Math.round(m.draws / n), triangles: Math.round(m.triangles / n),
      scriptMs: +(m.script / n).toFixed(2), everyMs: +((performance.now() - start) / n).toFixed(1),
    };
  });
  console.log('interior measure', name, JSON.stringify(reading));
  return reading;
}

/** What the player listens to now: the voices of the view that has the sound, with their side. */
const voices = (page: Page) => page.evaluate(() => {
  const { manager } = (window as unknown as { __atgAudio: { manager: { listener: unknown } } }).__atgAudio;
  const { active } = manager.listener as { active?: { points: { id: string; clip: string; x: number; power: number }[] } };
  return (active?.points ?? []).filter((p) => p.power > 0).map(({ id, clip, x }) => ({ id, clip, x }));
});
const clips = async (page: Page) => (await voices(page)).map((v) => v.clip);

/** The code of the scene: a file of its own, in the served game as in the built one. */
const scene = /sideview\/stage|\/stage-[\w-]+\.js/;
async function world(page: Page, email: string) {
  const planetId = await registerSovereign(page, email, 'Roomkeeper');
  for (const [resource, tons] of [['ore', 900], ['steel_l', 700]] as const)
    expect((await page.request.post('/api/test/grant', { data: { planetId, resource, tons } })).ok()).toBe(true);
  const rail = page.getByRole('navigation', { name: 'Main' });
  const colony = () => rail.getByRole('group', { name: 'Planets', exact: true }).getByRole('button').first().click();
  await colony();
  const board = await boardHelpers(page, planetId);
  for (const key of ['depot', 'warehouse', 'spaceport']) await board.unlockCard(key);
  await board.placeCard('warehouse', board.tilePx(0));
  await board.placeCard('spaceport', board.tilePx(1));
  for (const key of ['warehouse', 'spaceport'])
    await expect.poll(async () => (await detail(page, planetId)).buildings.find((b) => b.key === key)?.status, { timeout: 60_000 }).toBe('active');
  await page.keyboard.press('Escape');
  const enter = async (key: 'warehouse' | 'spaceport') => {
    await expect(async () => {
      await board.activateTile(board.tilePx(key === 'warehouse' ? 0 : 1));
      await expect(button(page, 'Go inside')).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 40_000 });
    await button(page, 'Go inside').click();
    await expect(room(page, key)).toBeVisible();
  };
  return { planetId, colony, enter, panel: board.panel };
}
const account = (tag: string) =>
  pickEmailByDna(`e2e-room-${tag}-${runId}`, (av) => av.available.has('spaceport') && av.available.has('warehouse'), 0);

test('interiors: empty and full rooms, the same hull, one picture, and a closed door', async ({ page, browser }) => {
  test.setTimeout(420_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // Two siblings with the same key would double the panel in silence.
  page.on('console', (m) => { if (m.type() === 'error' && /same key/.test(m.text())) errors.push(m.text()); });
  await page.addInitScript(meter);
  const loaded: string[] = [];
  page.on('request', (r) => { if (scene.test(r.url())) loaded.push(r.url()); });
  const sounds: string[] = [];
  page.on('request', (r) => { if (r.url().includes('/audio/')) sounds.push(new URL(r.url()).pathname); });
  const { planetId, colony, enter, panel } = await world(page, account('a'));

  // On the surface, the hauler left the ground for the first berth.
  await expect(page.locator('.craft-mark[data-sign=port]')).toHaveText('1/2', { timeout: 60_000 });
  await expect(page.locator('.planet-craft')).toHaveCount(1);
  await expect(page.locator('.planet-craft')).toHaveAccessibleName(/Sovereign anchor · On the ground/);
  await measure(page, 'colony');
  // The scene is not even asked for before the player goes in.
  expect(loaded).toEqual([]);
  const before = await living(page);

  // Out again while the room is still opening: its drawing stops and its card memory is given back.
  await enter('warehouse');
  const store = room(page, 'warehouse');
  await expect(store.getByRole('status')).toHaveText(/^(Opening the room|The room is open)/);
  await expect.poll(() => living(page)).toBe(before + 1);
  // The colony may still be in view under the glass, but the keys no longer reach it.
  const ground = page.getByTestId('planet-canvas');
  await expect(ground).toHaveAttribute('inert', '');
  await store.getByRole('button', { name: 'Back to the colony' }).click();
  await expect(store).toHaveCount(0);
  await expect(ground).toBeVisible();
  await expect(ground).not.toHaveAttribute('inert');
  await expect.poll(() => living(page)).toBe(before);
  await page.keyboard.press('Escape');

  // Empty: the bays, the shelves and the floor say so.
  await enter('warehouse');
  await expect(button(page, 'Size S bays: 0 stored, 8 places')).toBeVisible({ timeout: 30_000 });
  await expect(button(page, 'Receiving floor: nothing is waiting')).toBeAttached();
  await expect(button(page, /^Articles: 0 stored/)).toBeAttached();
  await expect(store.locator('.room-sign[aria-label*=" × "]')).toHaveCount(0);
  expect(loaded.length).toBeGreaterThan(0);
  await expect(panel).toHaveCount(1);
  expect(await living(page)).toBe(before + 1);
  // Nothing is said about the wait once the room is there.
  await expect(store.getByRole('status')).toHaveCount(0);
  await expect(ground).toBeHidden();
  await measure(page, 'warehouse empty');
  // The room has the sound: its building once, and nothing of the colony around it.
  expect((await clips(page)).filter(c => !c.startsWith('room/'))).toEqual(['warehouse']);
  await shot(page, 'room-01-warehouse-empty');
  // The panel comes and goes, the room keeps its picture.
  await page.evaluate(() => { (window as unknown as Meter).roomMeter.emptied = 0; });
  for (const name of ['Fold the panel', 'Show the panel']) {
    await button(page, name).click();
    await page.waitForTimeout(600);
    if (name === 'Fold the panel') await roomCut(store, 'en', async label => { await shot(page, label); });
  }
  expect(await page.evaluate(() => (window as unknown as Meter).roomMeter.emptied)).toBe(0);

  // Full shelves: the room follows the server without a reload.
  const articles = (['engine', 'armor', 'fuel', 'obs', 'weapon', 'cargo', 'accessory'] as const).flatMap((slot) =>
    Object.values(GEAR).filter((g) => g.slot === slot).slice(0, 5).map((g) => g.key));
  for (const itemKey of articles)
    expect((await page.request.post('/api/test/grant-item', { data: { planetId, itemKey } })).ok()).toBe(true);
  await expect(button(page, new RegExp(`^Articles: ${articles.length} stored`))).toBeVisible({ timeout: 40_000 });
  await expect(store.locator('.room-sign[aria-label*=" × "]')).toHaveCount(articles.length);
  const racks = await measure(page, 'warehouse with articles');
  await shot(page, 'room-02-warehouse-articles');
  await button(page, 'Back to the colony').first().click();
  await expect(store).toHaveCount(0);
  await expect.poll(() => living(page)).toBe(before);
  // The colony is heard again, with both of its buildings.
  await expect.poll(async () => (await clips(page)).filter((c) => c === 'warehouse' || c === 'spaceport').sort()).toEqual(['spaceport', 'warehouse']);
  await page.keyboard.press('Escape');

  // The port shows the same hull in the same berth, and the other one free.
  await enter('spaceport');
  const port = room(page, 'spaceport');
  const berth = button(page, 'Berth 1 · S · First hauler');
  await expect(berth).toBeVisible({ timeout: 30_000 });
  await expect(button(page, 'Berth 2 · S · free, see the landing rules')).toBeVisible();
  const hall = await measure(page, 'spaceport');
  await shot(page, 'room-03-port');
  // The hull on its berth sounds where the picture shows it. The room slides, and the sound crosses over.
  const engine = async () => (await voices(page)).find((v) => v.clip === 'cargo_s')?.x;
  await expect.poll(async () => (await clips(page)).filter(c => !c.startsWith('room/')).slice(0, 2)).toEqual(['spaceport', 'cargo_s']);
  const side = (await engine())!;
  await button(page, 'Slide right').click();
  await expect.poll(engine).toBeLessThan(side - 0.1);
  await button(page, 'First view').click();
  await expect.poll(async () => Math.abs((await engine())! - side)).toBeLessThan(0.02);
  // Sound off is sound off here too, and comes back without a second copy.
  await page.getByTestId('audio-mute').click();
  await page.getByTestId('audio-mute').click();
  expect((await clips(page)).filter((c) => c === 'spaceport')).toHaveLength(1);
  // The colony waits behind the room without drawing: one picture at a time.
  for (const inside of [racks, hall]) {
    expect(inside.canvases).toBe(1);
    expect(inside.draws).toBeLessThan(300);
    expect(inside.triangles).toBeLessThan(1_500_000);
  }
  // A free berth leads to the landing rules, an own hull to its command post.
  const free = button(page, 'Berth 2 · S · free, see the landing rules');
  for (let i = 0; i < 12 && (await free.getAttribute('data-shown')) !== 'true'; i++) {
    await button(page, 'Slide right').click();
    await page.waitForTimeout(900);
  }
  await expect(free).toHaveAttribute('data-shown', 'true');
  await free.click();
  await expect(blockOf(panel, 'landing').getByRole('combobox').first()).toBeFocused();
  // The keyboard brings the other berth back into the picture.
  await berth.focus();
  await page.keyboard.press('Enter');
  const hauler = page.getByRole('complementary', { name: 'First hauler' });
  await expect(hauler).toBeVisible();

  // Put away, the hull leaves its berth and stands in a bay.
  await openTab(hauler, 'Berth');
  await hauler.getByRole('button', { name: 'Warehouse', exact: true }).click();
  await expect.poll(async () => (await detail(page, planetId)).vehicles.stored.s).toBe(1);
  await colony();
  await enter('spaceport');
  await expect(button(page, 'Berth 1 · S · free, see the landing rules')).toBeVisible({ timeout: 30_000 });
  // Nothing sounds for a hull that is no longer there.
  expect(await clips(page)).not.toContain('cargo_s');
  await page.keyboard.press('Escape');
  await expect(port).toHaveCount(0);
  await page.keyboard.press('Escape');
  await enter('warehouse');
  const stored = button(page, 'First hauler · S · in storage');
  await expect(button(page, 'Size S bays: 1 stored, 8 places')).toBeVisible({ timeout: 30_000 });
  await expect(stored).toBeAttached();
  await stored.focus();
  await shot(page, 'room-04-warehouse-hull');

  // Another player asks the server directly: no answer holds a word of it.
  const other = await browser.newContext({ baseURL: new URL(page.url()).origin });
  const stranger = await other.newPage();
  await registerSovereign(stranger, `room-b-${runId}@test.local`, 'Curious');
  for (const path of ['', '/items', '/vehicles']) {
    expect((await page.request.get('/api/planets/' + planetId + path)).ok(), 'owner ' + path).toBe(true);
    const answer = await stranger.request.get('/api/planets/' + planetId + path);
    expect(answer.ok(), 'stranger ' + path).toBe(false);
    const text = await answer.text();
    for (const word of ['First hauler', ...articles]) expect(text).not.toContain(word);
  }
  await other.close();

  // The stored hull leads to its command post as well.
  await page.keyboard.press('Enter');
  await expect(hauler).toBeVisible();
  // On the surface the climate plays. The room has its own sounds.
  expect(sounds).toContain('/audio/ambience/spaceport.ogg');
  const ordered = new Set(ROOM_FILES.flatMap(file => fileSources(file)));
  const roomSounds = sounds.filter(s => s.startsWith('/audio/room/'));
  expect(roomSounds.some(s => s.startsWith('/audio/room/step-'))).toBe(true);
  for (const path of roomSounds) expect(ordered.has(path), path).toBe(true);
  expect(sounds.some(s => s.startsWith('/audio/sky/temperate-'))).toBe(true);
  expect(errors).toEqual([]);
});

test('interiors: without a 3D picture, the list keeps every object and its controls', async ({ page, context }) => {
  test.setTimeout(300_000);
  await world(page, account('c'));
  // The same player comes back on a screen that cannot draw.
  const flat = await context.newPage();
  await page.close();
  await flat.addInitScript(() => {
    const open = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      return /webgl/.test(kind) ? null : Reflect.apply(open, this, [kind, ...rest]);
    } as typeof open;
  });
  await flat.goto('/');
  await flat.getByRole('navigation', { name: 'Main' }).getByRole('group', { name: 'Planets', exact: true }).getByRole('button').first().click();
  await flat.locator('.surface-fallback').getByRole('button', { name: /^Tile 2 · spaceport/i }).click();
  await button(flat, 'Go inside').click();
  const port = room(flat, 'spaceport');
  await expect(port.getByRole('alert')).toContainText('The picture is not available', { timeout: 30_000 });
  const list = port.getByRole('list', { name: 'Objects in this room' });
  // Two berths, landing control, plan press and duty board.
  await expect(list.getByRole('button')).toHaveCount(5);
  await shot(flat, 'room-05-list');
  await list.getByRole('button', { name: /^Duty board/ }).click();
  await expect(blockOf(flat, 'shift')).toHaveAttribute('open', '');
  await list.getByRole('button', { name: /First hauler/ }).click();
  await expect(flat.getByRole('complementary', { name: 'First hauler' })).toBeVisible();
});

test('interiors: a scene that does not load leaves the list and the game, then comes back on request', async ({ page }) => {
  test.setTimeout(300_000);
  const { enter } = await world(page, account('d'));
  await page.route(scene, (route) => route.abort());
  await enter('spaceport');
  const port = room(page, 'spaceport');
  await expect(port.getByRole('alert')).toContainText('The picture is not available', { timeout: 30_000 });
  await expect(port.getByRole('list', { name: 'Objects in this room' }).getByRole('button')).toHaveCount(5);
  // The colony is still there behind it.
  await page.keyboard.press('Escape');
  await expect(port).toHaveCount(0);
  await expect(page.getByTestId('planet-canvas')).toBeVisible();
  await page.unroute(scene);
  await button(page, 'Go inside').click();
  // It fails or comes with the first request. The key asks for the picture again.
  const sign = port.locator('.room-sign').first(), again = button(page, 'Restore the picture');
  await expect(sign.or(again).first()).toBeAttached({ timeout: 40_000 });
  if (await again.isVisible()) await again.click();
  await expect(sign).toBeAttached({ timeout: 40_000 });
});

test('interiors: reading a depot does not spend, and a delivery updates the open room', async ({ page }) => {
  test.setTimeout(240_000);
  await page.addInitScript(meter);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const email = pickEmailByDna('e2e-inside-depot-' + runId, (dna) => (dna.maxLevel.get('depot') ?? 0) >= 2, 0);
  const world = await registerSovereign(page, email, 'Weigher');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('group', { name: 'Planets', exact: true })
    .getByRole('button').first().click();
  const board = await boardHelpers(page, world);
  await board.placeCard('depot', board.tilePx(0));
  const site = async () => (await detail(page, world)).buildings.find(b => b.key === 'depot');
  await expect.poll(async () => (await site())?.status, { timeout: 60_000 }).toBe('active');
  await board.openPanel(board.tilePx(0), /^depot · L1$/i);
  const key = button(page, 'Go inside'), inside = room(page, 'depot');
  const before = await living(page);
  await key.click();
  const level = inside.getByRole('button', { name: /^Level plate/ });
  await expect(level).toBeAttached({ timeout: 45_000 });
  await tabTo(level);
  await page.keyboard.press('Enter');
  const upgrade = board.panel.getByRole('button', { name: 'Level up → L2' });
  await expect(upgrade).toBeFocused();
  await expect(upgrade).toBeInViewport();
  await expect(page.getByTestId('spend-review')).toHaveCount(0);
  await shot(page, 'room-depot-level');
  await button(page, 'Fold the panel').click();
  const gold = inside.getByRole('button', { name: /^Gold ·/ });
  await tabTo(gold);
  await expect(inside.locator('.room-tag')).toContainText('Gold');
  const previous = await gold.getAttribute('aria-label');
  const canvas = inside.locator('canvas').first(), handle = (await canvas.elementHandle())!;
  // Only this technical fixture brings stock. The played visits use the existing supply.
  const delivery = await page.request.post('/api/test/grant', { data: { planetId: world, resource: 'gold', tons: 17 } });
  expect(delivery.ok()).toBe(true);
  await expect(gold).not.toHaveAttribute('aria-label', previous!, { timeout: 30_000 });
  await expect(gold).toBeFocused();
  expect(await canvas.evaluate((el, original) => el === original, handle)).toBe(true);
  await handle.dispose();
  await page.keyboard.press('Enter');
  const monitor = page.getByRole('dialog', { name: 'Stock inspection' });
  await expect(monitor.getByRole('heading', { name: 'Gold', exact: true })).toBeVisible();
  await shot(page, 'room-depot-gold');
  await page.keyboard.press('Escape');
  await expect(monitor).toHaveCount(0);
  await expect(inside).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(key).toBeFocused();
  await expect.poll(() => living(page)).toBe(before);
  expect(await site()).toMatchObject({ status: 'active', level: 1 });
});

test('the browser decodes every room recording in either format without running a game clock', async ({ page }) => {
  await page.goto('/');
  const files = ROOM_FILES.flatMap(file => fileSources(file));
  const failures = await page.evaluate(async paths => {
    const decoder = new OfflineAudioContext(1, 1, 48000);
    const failed: string[] = [];
    for (const path of paths) {
      try {
        const response = await fetch(path);
        if (!response.ok) throw new Error(String(response.status));
        const clip = await decoder.decodeAudioData(await response.arrayBuffer());
        if (!clip.length || !clip.getChannelData(0).some(sample => Math.abs(sample) > 0.0001)) failed.push(path);
      } catch {
        failed.push(path);
      }
    }
    return failed;
  }, files);
  expect(failures).toEqual([]);
});
