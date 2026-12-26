/** @spec docs/BACKLOG.md#O1-64 | docs/DESIGN_SYSTEM_APP.md §§14.28, 14.96 */
/** @verifies docs/BACKLOG.md#O1-64 | docs/DESIGN_SYSTEM_APP.md §§14.28, 14.96 */
/**
 * The name of a destination never goes under the course review, on a fixed map
 * where two neighbours crowd it.
 */
import { devices, expect, test, type Page } from '@playwright/test';
import { createPool } from '../../server/src/db/pool.js';
import { registerSovereign, shot } from './lib.js';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
const ownDatabase = /^\/atg_dev_e2e_[a-z0-9_]+$/.test(new URL(process.env.DATABASE_URL || 'about:blank').pathname);
type Body = { id: string; name: string };
/** Parsecs from the home world: the destination, then what crowds it. */
const MAP = [['Halvard', 34, 0], ['Brisk', 31, -3], ['Ceryn', 31, 3]] as const;

const review = (page: Page) => page.getByRole('dialog', { name: 'Review course' });
const view = async (page: Page) =>
  (await page.locator('.galaxy-scene__readout span').allInnerTexts()).join('|') + '|' + (await page.locator('.hw-zoom-value').innerText());
async function settled(page: Page) {
  let last = '';
  await expect.poll(async () => {
    const now = await view(page), same = now === last;
    last = now;
    return same;
  }, { intervals: [250] }).toBe(true);
}
/** Every name of the chart stands clear of the sheet. */
async function namesClear(page: Page) {
  const sheet = (await review(page).boundingBox())!;
  const chart = (await page.getByTestId('galaxy-canvas').boundingBox())!;
  const name = page.locator('.galaxy-label', { hasText: MAP[0][0] });
  await expect(name, 'the destination keeps its name').toBeVisible();
  const plate = (await name.boundingBox())!;
  expect(plate.x, 'left of the chart').toBeGreaterThanOrEqual(chart.x);
  expect(plate.x + plate.width, 'under the sheet').toBeLessThanOrEqual(sheet.x);
  for (const other of await page.locator('.galaxy-label').all()) {
    const box = await other.boundingBox();
    if (!box) continue;
    const under = Math.min(box.x + box.width, sheet.x + sheet.width) - Math.max(box.x, sheet.x) > 1
      && Math.min(box.y + box.height, sheet.y + sheet.height) - Math.max(box.y, sheet.y) > 1;
    expect(under, await other.innerText()).toBe(false);
  }
}

for (const [size, use] of [
  ['1152', { viewport: { width: 1152, height: 720 } }],
  ['1440', { viewport: { width: 1440, height: 900 } }],
  ['phone', phone],
] as const)
  test.describe(size, () => {
    test.use(use);
    test('the destination name stays on the open chart', async ({ page }) => {
      test.skip(!ownDatabase, 'The fixed map needs its own local atg_dev_e2e_* database.');
      test.setTimeout(240_000);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const home = await registerSovereign(page, `dest-${size}-${Date.now()}@test.local`, 'Orin');
      const pool = createPool();
      const kept = new Set([home]);
      let target = '';
      try {
        await pool.query(`INSERT INTO buildings(body_id,key,level,status,tile_index) VALUES($1,'telescope',1,'active',9)`, [home]);
        const at = (await pool.query('SELECT x, y FROM bodies WHERE id=$1', [home])).rows[0];
        for (const [name, dx, dy] of MAP) {
          const { rows } = await pool.query(
            `INSERT INTO bodies(body_type,name,x,y,seed,size,climate,quality,tiles)
             VALUES('planet',$1,$2,$3,$4,'m','temperate','A',12) RETURNING id`,
            [name, at.x + dx, at.y + dy, `${name}-${home}`]);
          kept.add(rows[0].id);
          if (!target) target = rows[0].id;
        }
      } finally {
        await pool.end();
      }
      // The fixed map: the home world and these three, whatever else was drawn.
      // The size and the name of the home world are drawn at random, and both
      // change the bearing of the chart: they are fixed too.
      await page.route('**/api/galaxy', async (route) => {
        const answer = await route.fetch();
        const galaxy = (await answer.json()) as { bodies: Body[] };
        const bodies = galaxy.bodies.filter((b) => kept.has(b.id))
          .map((b) => (b.id === home ? { ...b, name: 'Anchor', size: 'm' } : b));
        await route.fulfill({ response: answer, json: { ...galaxy, bodies } });
      });
      await page.reload();
      await expect(page.getByLabel('Galaxy contact index')).toBeVisible({ timeout: 45_000 });
      const { ships } = await (await page.request.get('/api/fleet')).json();
      await page.getByLabel('Galaxy contact index').selectOption('ship:' + ships.find((s: { hullCategory: string }) => s.hullCategory === 'cargo').id);
      await page.getByRole('button', { name: 'Send ship' }).click();
      await page.getByLabel('Choose destination').selectOption('body:' + target);
      await expect(review(page)).toBeVisible();
      await settled(page);
      await shot(page, `destination-${size}`);
      await namesClear(page);
      // The chart reads the galaxy again by itself: its last answer may still be on its way.
      await page.unrouteAll({ behavior: 'ignoreErrors' });
    });
  });
