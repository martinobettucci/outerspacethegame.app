/** @verifies docs/BACKLOG.md#O6-73 | docs/DESIGN_SYSTEM_APP.md §14.96 */
/** @verifies docs/BACKLOG.md#O1-64 | docs/FLIGHT.md §8/9/21 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM_APP.md §14.96 | docs/MANUAL_PLAN.md §10.78 */
/** The destination of a trip: its picture, the view of the chart and the silence about what is not discovered. */
import { devices, expect, test, type Page } from '@playwright/test';
import { JUNK_CELL_PC } from '@atg/shared';
import { createPool } from '../../server/src/db/pool.js';
import { registerSovereign } from './lib.js';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
const ownDatabase = /^\/atg_dev_e2e_[a-z0-9_]+$/.test(new URL(process.env.DATABASE_URL || 'about:blank').pathname);
type Body = { id: string; name: string; bodyType: string; owned: boolean; x: number; y: number };

const review = (page: Page) => page.getByRole('dialog', { name: 'Review course' });
const region = (page: Page) => page.getByRole('region', { name: 'Destination' });
const goals = (page: Page) => page.getByLabel('Choose destination');
/** Chart bearing, position and scale as the player reads them. */
const view = async (page: Page) =>
  (await page.locator('.galaxy-scene__readout span').allInnerTexts()).join('|') + '|' + (await page.locator('.hw-zoom-value').innerText());
const picture = (page: Page) =>
  region(page).locator('canvas').evaluate((c: HTMLCanvasElement) => c.toDataURL());
async function settled(page: Page) {
  let last = '';
  await expect.poll(async () => {
    const now = await view(page), same = now === last;
    last = now;
    return same;
  }, { intervals: [250] }).toBe(true);
}
/** The name plate of a body stands on the open chart, left of the sheet. */
async function inView(page: Page, name: string) {
  const plate = (await page.locator('.galaxy-label', { hasText: name }).first().boundingBox())!;
  const sheet = (await review(page).boundingBox())!;
  const chart = (await page.getByTestId('galaxy-canvas').boundingBox())!;
  expect(plate.x).toBeGreaterThanOrEqual(chart.x);
  expect(plate.x + plate.width / 2).toBeLessThan(sheet.x);
  expect(plate.y).toBeGreaterThan(chart.y);
  expect(plate.y + plate.height).toBeLessThan(chart.y + chart.height);
}
async function aim(page: Page) {
  const { ships } = await (await page.request.get('/api/fleet')).json();
  await page.getByLabel('Galaxy contact index').selectOption('ship:' + ships.find((s: { hullCategory: string }) => s.hullCategory === 'cargo').id);
  await page.getByRole('button', { name: 'Send ship' }).click();
  await expect(goals(page)).toBeVisible();
  // The ship console steps aside: the chart is the player's while they aim.
  await expect(page.locator('.galaxy-panel--ship')).toBeHidden();
  await settled(page);
}

for (const [name, use] of [
  ['1440', { viewport: { width: 1440, height: 900 } }],
  ['1152', { viewport: { width: 1152, height: 720 } }],
  ['phone', phone],
] as const)
  test.describe(name, () => {
    test.use(use);
    test('shows each kind of destination and gives the chart back', async ({ page }, info) => {
      test.skip(!ownDatabase, 'The contacts of this chart need their own local atg_dev_e2e_* database.');
      test.setTimeout(240_000);
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      const home = await registerSovereign(page, `trip-${name}-${Date.now()}@test.local`, 'Orin');
      const read = async () => (await (await page.request.get('/api/galaxy')).json()) as { bodies: Body[] };
      const { bodies } = await read();
      const base = bodies.find((b) => b.id === home)!,
        star = bodies.find((b) => b.bodyType === 'star')!;
      const [wild, gated] = bodies.filter((b) => b.bodyType === 'planet' && !b.owned) as [Body, Body];
      const pool = createPool();
      // One name per account: neighbours of an earlier run stay out of this check.
      const unseen = 'Unseen ' + home;
      const hidden = { x: base.x + 420, y: base.y + 300 };
      try {
        const owner = (await pool.query('SELECT owner_id FROM bodies WHERE id=$1', [home])).rows[0].owner_id;
        await pool.query(`INSERT INTO buildings(body_id,key,level,status,tile_index) VALUES($1,'telescope',1,'active',9)`, [home]);
        await pool.query(`INSERT INTO ships(hull_category,hull_size,name,x,y,status) VALUES('combat','l','Old Lantern',$1,$2,'derelict')`, [base.x + 25, base.y - 30]);
        await pool.query(`INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status) VALUES($1,'civil','m','Drifter',$2,$3,'idle')`, [owner, base.x - 28, base.y + 22]);
        await pool.query(`INSERT INTO junk_fields(cell_x,cell_y,x,y,amount_t) VALUES($1,$2,$3,$4,14)`,
          [Math.floor((base.x - 30) / JUNK_CELL_PC), Math.floor((base.y - 30) / JUNK_CELL_PC), base.x - 30, base.y - 30]);
        await pool.query(`INSERT INTO stargates(a_body_id,b_body_id,owner_id,status,toll_resource,toll_amount) VALUES($1,$2,$3,'active','ore',1)`, [home, gated.id, owner]);
        await pool.query(`INSERT INTO bodies(body_type,name,x,y,seed,size,climate,quality,tiles) VALUES('planet',$4,$1,$2,$3,'m','temperate','A',12)`, [hidden.x, hidden.y, 'unseen-' + home, unseen]);
      } finally {
        await pool.end();
      }
      await page.reload();
      await expect(page.getByLabel('Galaxy contact index')).toBeVisible({ timeout: 45_000 });
      await expect.poll(async () => (await read()).bodies.length).toBeGreaterThan(0);
      await aim(page);
      const kept = await view(page);
      const shot = (kind: string) => page.screenshot({ path: info.outputPath(kind + '.jpeg'), type: 'jpeg', quality: 92 });
      const open = async (value: string) => {
        await goals(page).selectOption(value);
        await expect(review(page)).toBeVisible();
        await settled(page);
      };
      const back = () => review(page).getByRole('button', { name: 'Adjust course' }).click();

      // A world of which the server gives no detail is a silhouette, and says so.
      const { intel } = await (await page.request.get(`/api/bodies/${wild.id}/intel`)).json();
      await open('body:' + wild.id);
      await expect(region(page)).toContainText(wild.name);
      await expect(region(page)).toContainText('Unclaimed');
      await expect(region(page)).toHaveAttribute('data-survey', intel.tier >= 2 ? 'known' : 'unsurveyed');
      await inView(page, wild.name);
      await inView(page, base.name);
      expect(await region(page).locator('dt').allInnerTexts()).toEqual([expect.stringContaining('Target'), expect.stringContaining('Distance')]);
      expect(await review(page).evaluate((n) => n.scrollTop)).toBe(0);
      await expect(region(page).getByRole('img')).toBeInViewport({ ratio: 0.95 });
      const first = await picture(page);
      await shot('1-world');
      await back();
      await expect(review(page)).toHaveCount(0);
      expect(await view(page)).toBe(kept);

      await open('body:' + star.id);
      await expect(region(page)).toHaveAttribute('data-survey', 'known');
      await expect(region(page).getByRole('img', { name: 'Picture of ' + star.name })).toBeVisible();
      expect(await picture(page)).not.toBe(first);
      await inView(page, star.name);
      await shot('2-star');
      await back();

      await open('body:' + home);
      await expect(region(page)).toContainText('Your world');
      await shot('3-home');
      await back();
      await open('body:' + gated.id);
      await expect(region(page)).toContainText('Stargate here');
      await shot('4-gate');
      await back();

      for (const [group, label] of [['wreck', 'Wreck, adrift'], ['ship', 'Your ship'], ['junk', 'Debris field']] as const) {
        const value = await goals(page).locator(`option[value^="${group}:"]`).first().getAttribute('value');
        await open(value!);
        await expect(region(page)).toContainText(label);
        await expect(region(page).getByRole('img')).toBeVisible();
        await shot('5-' + group);
        await back();
      }

      // The keyboard aims at the centre of the chart: free space, twice.
      const canvas = page.getByTestId('galaxy-canvas').locator('canvas').first();
      const point = async () => {
        await canvas.focus();
        await page.keyboard.press('Enter');
        await expect(review(page)).toBeVisible();
        await settled(page);
        await expect(region(page)).toContainText('No known contact at this point.');
        const words = (await region(page).innerText()).replace(/[\d.,]+/g, '#');
        return { words, image: await picture(page) };
      };
      for (let i = 0; i < 6; i++) await page.getByRole('button', { name: 'Zoom out' }).click();
      await canvas.focus();
      for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
      const here = await point();
      await shot('6-free');
      await back();
      await canvas.focus();
      for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown');
      expect(await point()).toEqual(here);
      await back();
      expect(JSON.stringify(await read())).not.toContain(unseen);

      // A hand on the chart wins: the view stays where the player leaves it.
      await open('body:' + wild.id);
      const before = await view(page);
      const area = (await page.getByTestId('galaxy-canvas').boundingBox())!;
      await page.mouse.move(area.x + 60, area.y + area.height / 2);
      await page.mouse.down();
      await page.mouse.move(area.x + 140, area.y + area.height / 2 + 40, { steps: 5 });
      await page.mouse.up();
      await expect(review(page)).toBeVisible();
      await settled(page);
      const chosen = await view(page);
      expect(chosen).not.toBe(before);
      expect(await page.evaluate(() => getSelection()?.toString())).toBe('');
      await back();
      expect(await view(page)).toBe(chosen);
      // A click beside the sheet still goes back.
      await open('body:' + star.id);
      await page.mouse.click(area.x + 60, area.y + area.height / 2);
      await expect(review(page)).toHaveCount(0);
      expect(errors).toEqual([]);
    });
  });

test('without motion the view changes at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await registerSovereign(page, `trip-still-${Date.now()}@test.local`, 'Orin');
  const { bodies } = (await (await page.request.get('/api/galaxy')).json()) as { bodies: Body[] };
  await aim(page);
  await goals(page).selectOption('body:' + bodies.find((b) => b.bodyType === 'star')!.id);
  await expect(review(page)).toBeVisible();
  const now = await view(page);
  await page.waitForTimeout(700);
  expect(await view(page)).toBe(now);
});

test('a lost display keeps the course on the backup chart and gives the view back', async ({ page }) => {
  await registerSovereign(page, `trip-lost-${Date.now()}@test.local`, 'Orin');
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const { bodies } = (await (await page.request.get('/api/galaxy')).json()) as { bodies: Body[] };
  await aim(page);
  const kept = await view(page);
  const star = bodies.find((b) => b.bodyType === 'star')!;
  await goals(page).selectOption('body:' + star.id);
  await expect(review(page)).toBeVisible();
  await settled(page);
  const framed = await view(page);
  expect(framed).not.toBe(kept);
  await page.getByTestId('galaxy-canvas').locator('canvas').first().evaluate((c: HTMLCanvasElement) =>
    (c.getContext('webgl2') ?? c.getContext('webgl'))!.getExtension('WEBGL_lose_context')!.loseContext());
  await expect(page.getByText(/Backup radar/).first()).toBeVisible();
  await settled(page);
  await expect(review(page)).toBeVisible();
  expect(await view(page)).toBe(framed);
  await inView(page, star.name);
  await review(page).getByRole('button', { name: 'Adjust course' }).click();
  await expect(review(page)).toHaveCount(0);
  expect(await view(page)).toBe(kept);
  expect(errors).toEqual([]);
});
