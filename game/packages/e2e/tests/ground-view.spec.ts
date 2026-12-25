/** @verifies docs/BACKLOG.md#O4-19 | docs/COMBAT.md §§4, 26 | docs/DESIGN_GUIDE.md §10.1 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 */
/** Ground units on an ordinary, a large and a sealed colony at both supported desktop sizes, and without the 3D picture. */
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { UNITS, unitStats, type UnitKey } from '@atg/shared';
import { createPool } from '../../server/src/db/pool.js';
import { localRun } from '../localRun';
import { pickEmailByDna, registerSovereign } from './lib.js';

test.use({
  contextOptions: { reducedMotion: 'reduce' },
  launchOptions: { executablePath: localRun('technical').executablePath, args: ['--enable-unsafe-swiftshader'] },
});
const ownDatabase = /^\/atg_dev_e2e_[a-z0-9_]+$/.test(new URL(process.env.DATABASE_URL || 'about:blank').pathname);
const keys = Object.keys(UNITS) as UnitKey[];

async function openColony(page: Page) {
  await page.getByRole('navigation', { name: 'Main' }).getByRole('group', { name: 'Planets', exact: true })
    .getByRole('button').first().click();
  await expect(page.locator('[data-surface=geology]')).toBeVisible({ timeout: 60_000 });
}

/** Each marker is on the picture and receives the pointer at its centre. */
async function readable(page: Page) {
  const blocked = await page.locator('.planet-post').evaluateAll((posts) =>
    posts.flatMap((post) => {
      const stage = document.querySelector('.planet-emplacements')!.getBoundingClientRect();
      return [post, post.querySelector('span')!].flatMap((part) => {
        const r = part.getBoundingClientRect();
        const x = r.x + r.width / 2, y = r.y + r.height / 2;
        const inside = r.left >= stage.left && r.right <= stage.right && r.top >= stage.top && r.bottom <= stage.bottom;
        return inside && post.contains(document.elementFromPoint(x, y)) ? [] : [post.getAttribute('aria-label') + ' ' + Math.round(x) + ',' + Math.round(y)];
      });
    }));
  expect(blocked).toEqual([]);
}

async function bothSizes(page: Page, info: TestInfo, name: string) {
  for (const [width, height] of [[1440, 900], [1152, 720]] as const) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(1500);
    await readable(page);
    await page.screenshot({ path: info.outputPath(name + '-' + width + '.jpeg'), type: 'jpeg', quality: 94 });
  }
}

test('installed units stand beside the buildings and stay reachable without the picture', async ({ page }, info) => {
  test.skip(!ownDatabase, 'The garrison fixture needs its own local atg_dev_e2e_* database.');
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const email = pickEmailByDna('e2e-ground-' + Date.now().toString(36), () => true, 0);
  const planetId = await registerSovereign(page, email, 'Wallkeeper', 'Militarist');
  const read = async () => (await page.request.get('/api/planets/' + planetId)).json();
  const { buildings } = await read();
  // Production of the six models takes days. The installed state is the fixture, everything after it is played.
  const pool = createPool();
  try {
    for (const key of keys)
      await pool.query(
        `INSERT INTO ground_units(body_id,owner_id,unit_key,level,hp,status,powered)
         SELECT id,owner_id,$2,1,$3,'installed',$4 FROM bodies WHERE id=$1`,
        [planetId, key, unitStats(key, 1).hp, key !== 'cannon'],
      );
  } finally {
    await pool.end();
  }
  await openColony(page);
  const posts = page.locator('.planet-post:not(.planet-craft)');
  await expect(posts).toHaveCount(keys.length, { timeout: 20_000 });
  const names = await posts.evaluateAll((all) => all.map((p) => p.getAttribute('aria-label')!));
  expect(names.map((n) => n.split(' · ')[1])).toEqual(keys.map((_, i) => 'G' + (i + 1)));
  expect(names.filter((n) => n.endsWith('Offline'))).toEqual([expect.stringContaining('Orbital cannon L1')]);
  await bothSizes(page, info, 'picture');
  expect((await read()).buildings).toEqual(buildings);

  // The browser takes the graphics context away. The same units stay in reach of the keyboard.
  await page.locator('.planet-canvas canvas').evaluate((c: HTMLCanvasElement) =>
    c.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext());
  const radar = page.getByRole('region', { name: 'Surface radar' });
  await expect(radar).toBeVisible();
  await expect(posts).toHaveCount(0);
  const rows = radar.locator('.surface-guard');
  expect(await rows.evaluateAll((all) => all.map((p) => p.getAttribute('aria-label')))).toEqual(names);
  for (const image of await rows.locator('img').all())
    await expect.poll(() => image.evaluate((i: HTMLImageElement) => i.naturalWidth), { timeout: 20_000 }).toBeGreaterThan(0);
  await page.screenshot({ path: info.outputPath('radar-1152.jpeg'), type: 'jpeg', quality: 94 });
  const chosen = rows.nth(4);
  for (let i = 0; i < 60 && !(await chosen.evaluate((e) => e === document.activeElement)); i++)
    await page.keyboard.press('Tab');
  await expect(chosen).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('.def-cockpit .def-choice[aria-pressed=true]')).toContainText(names[4]!.split(' · ')[2]!, { timeout: 20_000 });
  expect(errors).toEqual([]);
});

test('twenty units on the largest colony stay in reach, and a sealed world reports their real power', async ({ page }, info) => {
  test.skip(!ownDatabase, 'The garrison fixture needs its own local atg_dev_e2e_* database.');
  test.setTimeout(240_000);
  const email = pickEmailByDna('e2e-crowd-' + Date.now().toString(36), () => true, 0);
  const planetId = await registerSovereign(page, email, 'Crowdkeeper', 'Militarist');
  const pool = createPool();
  try {
    await pool.query("UPDATE bodies SET tiles=20,size='l' WHERE id=$1", [planetId]);
    await pool.query(
      `INSERT INTO ground_units(body_id,owner_id,unit_key,level,hp,status,powered)
       SELECT id,owner_id,'turret_light',1,$2,'installed',n>1 FROM bodies,generate_series(1,20) n WHERE id=$1`,
      [planetId, unitStats('turret_light', 1).hp],
    );
    await openColony(page);
    const posts = page.locator('.planet-post:not(.planet-craft)');
    await expect(posts).toHaveCount(20, { timeout: 20_000 });
    await bothSizes(page, info, 'large');
    await pool.query(
      `INSERT INTO custody_receipts(universe,owner_id,request_id,kind,subject_id,host_id,
          label,phase,ordered_ms,due_ms,revision,sealed_ms,unlock_ms)
        SELECT o.universe,b.owner_id,gen_random_uuid(),'world',b.id,b.id,b.name,'sealed',0,1,1,1,5184000001
          FROM observation_origin o,bodies b WHERE b.id=$1`, [planetId]);
  } finally {
    await pool.end();
  }
  await expect(page.locator('.winter-surface')).toBeVisible({ timeout: 60_000 });
  const posts = page.locator('.planet-post:not(.planet-craft)');
  await expect(posts).toHaveCount(20, { timeout: 60_000 });
  await bothSizes(page, info, 'sealed');
  const powered = page.locator('.planet-post:not(.planet-craft)[data-power=on]');
  await expect(powered).toHaveCount(19);
  await expect(powered.first()).toHaveAccessibleName(/ · Powered$/);
  await powered.first().click();
  await expect(page.locator('.def-cockpit .def-choice[aria-pressed=true]')).toContainText('Powered', { timeout: 20_000 });
});
