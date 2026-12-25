/** @verifies docs/BACKLOG.md#O1-65 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM_APP.md §14.9/14.97 | docs/DAT.md §14.81 | docs/MANUAL_PLAN.md §10.79 */
/** The radar of the selected ship: its size, its beam, its flight, and its still form. */
import { devices, expect, test, type Page } from '@playwright/test';
import { hullRadar } from '@atg/shared';
import { createPool } from '../../server/src/db/pool.js';
import { registerSovereign } from './lib.js';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
const ownDatabase = /^\/atg_dev_e2e_[a-z0-9_]+$/.test(new URL(process.env.DATABASE_URL || 'about:blank').pathname);
type Light = { count: number; x: number; y: number; width: number };

/** Open sky: right of the ship panel, below the flight counter, above the desk. */
const glass = (chart: { x: number; y: number; width: number; height: number }) =>
  ({ x: 520, y: chart.y + 86, width: chart.x + chart.width - 530, height: chart.height - 182 });
/** Radar light on the open glass right of the ship panel, in CSS pixels. */
async function light(page: Page): Promise<Light> {
  const chart = (await page.getByTestId('galaxy-canvas').boundingBox())!;
  const clip = glass(chart);
  const shot = (await page.screenshot({ clip, scale: 'css' })).toString('base64');
  return page.evaluate(async ([data, x0, y0]) => {
    const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + data)).blob());
    const c = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
    c.drawImage(image, 0, 0);
    const { data: px } = c.getImageData(0, 0, image.width, image.height);
    let count = 0, x = 0, y = 0, low = Infinity, high = 0;
    for (let i = 0; i < px.length; i += 4) {
      const [r, g, b] = [px[i]!, px[i + 1]!, px[i + 2]!];
      if (g < 70 || b < g || g < r * 1.35) continue;
      const at = (i / 4) % image.width;
      count++; x += at; y += Math.floor(i / 4 / image.width);
      low = Math.min(low, at); high = Math.max(high, at);
    }
    return { count, x: x0 + x / count, y: y0 + y / count, width: high - low };
  }, [shot, clip.x, clip.y] as const);
}
/** Pixels that change between two moments of the same view. */
async function movement(page: Page) {
  const chart = (await page.getByTestId('galaxy-canvas').boundingBox())!;
  const clip = glass(chart);
  const take = async () => (await page.screenshot({ clip, scale: 'css' })).toString('base64');
  const a = await take();
  await page.waitForTimeout(700);
  const b = await take();
  return page.evaluate(async (pair) => {
    const [one, two] = await Promise.all(pair.map(async (d) => {
      const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + d)).blob());
      const c = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
      c.drawImage(image, 0, 0);
      return c.getImageData(0, 0, image.width, image.height).data;
    }));
    let n = 0;
    for (let i = 1; i < one!.length; i += 4) if (Math.abs(one![i]! - two![i]!) > 24) n++;
    return n;
  }, [a, b]);
}

async function scene(page: Page, tag: string) {
  const home = await registerSovereign(page, `radar-${tag}-${Date.now()}@test.local`, 'Orin');
  const pool = createPool();
  const ids: Record<string, string> = {};
  try {
    const { x, y, owner_id } = (await pool.query('SELECT x,y,owner_id FROM bodies WHERE id=$1', [home])).rows[0];
    // Ships alone in the dark: no star, no world, only their instruments.
    const add = async (name: string, category: string, size: string | null, dx: number, more = 'x=x') => {
      const { rows } = await pool.query(
        `INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status) VALUES($1,$2,$3,$4,$5,$6,'idle') RETURNING id`,
        [owner_id, category, size, name, x + dx, y + 90_000]);
      ids[name] = rows[0].id;
      await pool.query(`UPDATE ships SET ${more} WHERE id=$1`, [rows[0].id]);
    };
    await add('Hauler', 'cargo', 's', 0);
    await add('Mirror', 'cargo', 's', 3000, `accessories='["signal_mirror"]'`);
    await add('Scout', 'probe', null, 6000, 'probe_level=1');
    await add('Optic', 'probe', null, 9000, 'probe_level=2');
    await add('Runner', 'cargo', 's', 12_000,
      `status='transit',origin_x=x,origin_y=y,dest_x=x+400,dest_y=y,departed_at=now(),arrives_at=now()+interval '200 seconds'`);
  } finally {
    await pool.end();
  }
  await page.reload();
  await expect(page.getByLabel('Galaxy contact index')).toBeVisible({ timeout: 45_000 });
  return ids;
}
const choose = (page: Page, id: string) => page.getByLabel('Galaxy contact index').selectOption('ship:' + id);
const range = (page: Page) => page.getByRole('button', { name: 'Frame range' });

for (const [name, use] of [
  ['1440', { viewport: { width: 1440, height: 900 } }],
  ['1152', { viewport: { width: 1152, height: 720 } }],
  ['phone', phone],
] as const)
  test.describe(name, () => {
    test.use(use);
    test('each ship shows its own live radar', async ({ page }, info) => {
      test.skip(!ownDatabase, 'These ships need their own local atg_dev_e2e_* database.');
      test.setTimeout(200_000);
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      const ids = await scene(page, name);
      const { ships } = (await (await page.request.get('/api/fleet')).json()) as { ships: Parameters<typeof hullRadar>[0][] & { name: string }[] };
      for (const ship of ['Hauler', 'Mirror', 'Scout', 'Optic']) {
        await choose(page, ids[ship]!);
        const reach = hullRadar(ships.find((s) => s.name === ship)!).radiusPc;
        await expect(range(page)).toHaveText(reach + ' pc');
        await expect(page.getByText(ship === 'Optic' ? 'Probe telescope' : 'Ship radar', { exact: true })).toBeVisible();
        await range(page).click();
        await page.waitForTimeout(500);
        const ring = await light(page);
        // Framed, every range fills the same part of the glass.
        expect(ring.width, ship).toBeGreaterThan(name === 'phone' ? 180 : 330);
        expect(ring.count, ship).toBeGreaterThan(350);
        expect(await movement(page), ship).toBeGreaterThan(150);
        await page.screenshot({ path: info.outputPath(ship + '.jpeg'), type: 'jpeg', quality: 92 });
      }
      // The ring travels: it stays on the tracked hull while the position changes.
      await choose(page, ids.Runner!);
      await range(page).click();
      await page.waitForTimeout(500);
      const position = async () => Number((await page.locator('.galaxy-scene__readout').innerText()).match(/([\d.]+) ·/)![1]);
      const [from, first] = [await position(), await light(page)];
      await expect.poll(position, { timeout: 40_000 }).toBeGreaterThan(from + 25);
      const later = await light(page);
      expect(later.width).toBeGreaterThan(first.width * 0.9);
      expect(Math.abs(later.width - first.width)).toBeLessThan(first.width * 0.1);
      await page.screenshot({ path: info.outputPath('Runner.jpeg'), type: 'jpeg', quality: 92 });
      expect(errors).toEqual([]);
    });
  });

test.describe('without motion', () => {
  test.use(phone);
  test('the beam rests and the circle stays', async ({ page }, info) => {
    test.skip(!ownDatabase, 'These ships need their own local atg_dev_e2e_* database.');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const ids = await scene(page, 'still');
    await choose(page, ids.Hauler!);
    await range(page).click();
    await page.waitForTimeout(700);
    expect((await light(page)).count).toBeGreaterThan(350);
    expect(await movement(page)).toBe(0);
    await page.screenshot({ path: info.outputPath('still.jpeg'), type: 'jpeg', quality: 92 });
  });
});

test.describe('on the backup chart', () => {
  test.use(phone);
  test('the same circle turns without a graphics card', async ({ page }, info) => {
    test.skip(!ownDatabase, 'These ships need their own local atg_dev_e2e_* database.');
    const ids = await scene(page, 'backup');
    await page.getByTestId('galaxy-canvas').locator('canvas').first().evaluate((c: HTMLCanvasElement) =>
      (c.getContext('webgl2') ?? c.getContext('webgl'))!.getExtension('WEBGL_lose_context')!.loseContext());
    await expect(page.getByText(/Backup radar/).first()).toBeVisible();
    // The dead display gives its place to the live one.
    const chart = page.getByTestId('galaxy-canvas');
    await expect(chart.locator('canvas:visible')).toHaveCount(1);
    expect((await chart.locator('canvas:visible').boundingBox())!.y).toBe((await chart.boundingBox())!.y);
    await choose(page, ids.Hauler!);
    await range(page).click();
    await page.waitForTimeout(700);
    await page.screenshot({ path: info.outputPath('backup.jpeg'), type: 'jpeg', quality: 92 });
    const ring = await light(page);
    expect(ring.count).toBeGreaterThan(350);
    expect(ring.width).toBeGreaterThan(180);
    expect(await movement(page)).toBeGreaterThan(150);
  });
});
