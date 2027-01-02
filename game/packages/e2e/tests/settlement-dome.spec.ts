/** @spec docs/BACKLOG.md#O1-72 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.99 | docs/DAT.md §14.82 | docs/MANUAL_PLAN.md §10.81 */
/** @verifies docs/BACKLOG.md#O1-72 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.99 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §14.82 | docs/MANUAL_PLAN.md §10.81 */
/** The settlement dome on a bare world, the largest colony, a sealed world and a deserted one, with and without the 3D picture. */
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { people, unitStats } from '@atg/shared';
import { createPool } from '../../server/src/db/pool.js';
import { localRun } from '../localRun';
import { pickEmailByDna, registerSovereign } from './lib.js';

test.use({
  contextOptions: { reducedMotion: 'reduce' },
  launchOptions: { executablePath: localRun('technical').executablePath, args: ['--enable-unsafe-swiftshader'] },
});
const ownDatabase = /^\/atg_dev_e2e_[a-z0-9_]+$/.test(new URL(process.env.DATABASE_URL || 'about:blank').pathname);
const mark = (page: Page) => page.locator('.settlement-mark');

async function openColony(page: Page) {
  await page.getByRole('navigation', { name: 'Main' }).getByRole('group', { name: 'Planets', exact: true })
    .getByRole('button').first().click();
  await expect(page.locator('[data-surface=geology]')).toBeVisible({ timeout: 60_000 });
}
/** The marker is on the picture, takes the pointer and covers no other marker. */
async function clear(page: Page) {
  const seen = await mark(page).evaluate((el) => {
    const r = el.getBoundingClientRect();
    const stage = el.closest('.planet-emplacements')!.getBoundingClientRect();
    const others = [...document.querySelectorAll('.planet-post')].filter((o) => {
      const q = o.getBoundingClientRect();
      return q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top;
    });
    return {
      inside: r.left >= stage.left && r.right <= stage.right && r.top >= stage.top && r.bottom <= stage.bottom,
      hit: el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)),
      covered: others.map((o) => o.getAttribute('aria-label')),
    };
  });
  expect(seen).toEqual({ inside: true, hit: true, covered: [] });
}
async function bothSizes(page: Page, info: TestInfo, name: string) {
  for (const [width, height] of [[1440, 900], [1152, 720]] as const) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(1500);
    await clear(page);
    await page.screenshot({ path: info.outputPath(name + '-' + width + '.jpeg'), type: 'jpeg', quality: 92 });
  }
}

test('the dome of a bare world opens the four existing windows and survives the loss of the picture', async ({ page }, info) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const planetId = await registerSovereign(page, pickEmailByDna('e2e-dome-' + Date.now().toString(36), () => true, 0), 'Domekeeper');
  const { population } = await (await page.request.get('/api/planets/' + planetId)).json();
  // On this fast clock the light of the world changes at each minute (O1.95). Its instant is held.
  await page.evaluate(() => { (window as unknown as { atgSkyInstant: number }).atgSkyInstant = Date.UTC(2027, 0, 14); });
  await openColony(page);
  await expect(mark(page)).toHaveAttribute('data-look', 'living');
  await expect(mark(page)).toHaveAccessibleName(new RegExp(`^Settlement of .+: ${people(population, 'en')} residents$`));
  await bothSizes(page, info, 'bare');

  // Nothing moves with reduced motion.
  const picture = page.locator('.planet-canvas canvas');
  const still = async () => {
    const r = (await mark(page).boundingBox())!;
    return (await page.screenshot({ clip: { x: r.x - 40, y: r.y + r.height + 4, width: 100, height: 70 } })).toString('base64');
  };
  const first = await still();
  await page.waitForTimeout(1200);
  expect(await still()).toBe(first);

  const card = page.locator('.settlement-card');
  for (const [name, desk] of [['Population', 'population'], ['Supplies', 'supplies'], ['Government', 'government']] as const) {
    await mark(page).click();
    await expect(card).toBeFocused();
    await card.getByRole('button', { name, exact: true }).click();
    await expect(page.locator(`.planet-inspector [data-desk=${desk}]`)).toBeFocused();
    await expect(page.locator(`.planet-inspector [data-desk=${desk}]`)).toBeInViewport();
    await expect(card).toHaveCount(0);
  }
  await mark(page).click();
  await card.getByRole('button', { name: 'Statistics', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.screenshot({ path: info.outputPath('statistics.jpeg'), type: 'jpeg', quality: 92 });
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: 'Close the settlement card' }).click();
  await expect(card).toHaveCount(0);
  await expect(mark(page)).toBeFocused();

  // Without the graphics context the same affairs stay in reach.
  await picture.evaluate((c: HTMLCanvasElement) => c.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext());
  const flat = page.locator('.surface-settlement');
  await expect(flat).toBeVisible();
  await expect(flat).toHaveAccessibleName(/^Settlement of /);
  for (let i = 0; i < 80 && !(await flat.evaluate((e) => e === document.activeElement)); i++) await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(card).toBeVisible();
  await page.screenshot({ path: info.outputPath('without-picture.jpeg'), type: 'jpeg', quality: 92 });
  await page.keyboard.press('Escape');
  await expect(card).toHaveCount(0);
  await expect(flat).toBeFocused();
  expect(errors).toEqual([]);
});

test('the dome stays clear on the largest colony and under seal', async ({ page }, info) => {
  test.skip(!ownDatabase, 'The garrison fixture needs its own local atg_dev_e2e_* database.');
  test.setTimeout(240_000);
  const planetId = await registerSovereign(page, pickEmailByDna('e2e-domes-' + Date.now().toString(36), () => true, 0), 'Crowdkeeper');
  const pool = createPool();
  try {
    await pool.query("UPDATE bodies SET tiles=20,size='l' WHERE id=$1", [planetId]);
    await pool.query(
      `INSERT INTO ground_units(body_id,owner_id,unit_key,level,hp,status,powered)
       SELECT id,owner_id,'turret_light',1,$2,'installed',true FROM bodies,generate_series(1,20) n WHERE id=$1`,
      [planetId, unitStats('turret_light', 1).hp],
    );
    await openColony(page);
    await expect(page.locator('.planet-post:not(.planet-craft)')).toHaveCount(20, { timeout: 20_000 });
    await bothSizes(page, info, 'largest');
    await pool.query(
      `INSERT INTO custody_receipts(universe,owner_id,request_id,kind,subject_id,host_id,
          label,phase,ordered_ms,due_ms,revision,sealed_ms,unlock_ms)
        SELECT o.universe,b.owner_id,gen_random_uuid(),'world',b.id,b.id,b.name,'sealed',0,1,1,1,5184000001
          FROM observation_origin o,bodies b WHERE b.id=$1`, [planetId]);
  } finally {
    await pool.end();
  }
  await expect(page.locator('.winter-surface')).toBeVisible({ timeout: 60_000 });
  await expect(mark(page)).toBeVisible({ timeout: 60_000 });
  await bothSizes(page, info, 'sealed');
  await mark(page).click();
  await expect(page.locator('.settlement-card')).toContainText('sleep under seal');
  await expect(page.locator('.settlement-desks')).toHaveCount(0);
});

test('a deserted world shows its ruins to a strategic reading, and offers no order', async ({ page }, info) => {
  test.skip(!ownDatabase, 'The deserted world needs its own local atg_dev_e2e_* database.');
  test.setTimeout(240_000);
  const stamp = Date.now().toString(36);
  const home = await registerSovereign(page, pickEmailByDna('e2e-ruin-' + stamp, () => true, 0), 'Ruinreader');
  const pool = createPool();
  try {
    // Unclaimed neighbour of the home world. The history of its people is the fixture.
    const { rows: [wild] } = await pool.query(
      `SELECT b.id,b.name FROM bodies b,bodies h WHERE h.id=$1 AND b.owner_id IS NULL AND b.tiles>0
         AND b.body_type='planet' AND b.demo_counters='{}' ORDER BY (b.x-h.x)^2+(b.y-h.y)^2 LIMIT 1`, [home]);
    test.skip(!wild, 'No free world near this home.');
    const survey = page.getByRole('complementary', { name: wild.name });
    const open = async () => {
      await page.getByLabel('Galaxy contact index').selectOption('body:' + wild.id);
      await expect(survey).toBeVisible();
    };
    await pool.query(`INSERT INTO ships(owner_id,name,hull_category,hull_size,status,x,y,hover_body_id) SELECT $1,'Watch','probe','s','hovering',x,y,id FROM bodies WHERE id=$2`,
      [(await pool.query('SELECT owner_id FROM bodies WHERE id=$1', [home])).rows[0].owner_id, wild.id]);
    await page.reload();
    await open();
    await expect(survey).toContainText('Wild world', { timeout: 20_000 });
    await expect(page.locator('.ruin-key')).toHaveCount(0);
    await pool.query(`UPDATE bodies SET demo_counters='{"deaths":{"children":0,"actives":4,"seniors":9},"exodus":{"children":90,"actives":180,"seniors":40}}' WHERE id=$1`, [wild.id]);
    await page.reload();
    await open();
    await page.locator('.ruin-key').click();
    await expect(mark(page)).toHaveAttribute('data-look', 'derelict', { timeout: 60_000 });
    await bothSizes(page, info, 'deserted');
    await mark(page).click();
    const card = page.locator('.settlement-card');
    await expect(card).toContainText('nobody runs this world');
    await expect(card.getByRole('button')).toHaveCount(1);
  } finally {
    await pool.end();
  }
});
