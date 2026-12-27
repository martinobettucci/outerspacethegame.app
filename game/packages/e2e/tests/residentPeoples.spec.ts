/** @verifies docs/BACKLOG.md#O1-77 | docs/DESIGN_SYSTEM_APP.md §14.129 */
/** @spec docs/BACKLOG.md#O2-39 | docs/DESIGN_SYSTEM_APP.md §14.117 | docs/MANUAL_PLAN.md §10.98 */
/** @verifies docs/BACKLOG.md#O2-39 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/DESIGN_SYSTEM_APP.md §14.117 | docs/MANUAL_PLAN.md §§5/10.98 */
/**
 * The peoples of a colony at ×7200: three peoples from the first minute, a workshop
 * that builds Forged from the stock, and the order of silicon. Only the materials
 * are granted. The same orders are refused to another captain by direct request.
 */
import { expect, test } from '@playwright/test';
import type { Residents } from '@atg/shared';
import { boardHelpers, pickEmailByDna, registerSovereign, shot } from './lib.js';

const runId = Date.now().toString(36);
interface Detail {
  population: number;
  pyramid: Record<'children' | 'actives' | 'seniors', number>;
  peoples: { counts: Residents; workshop: { capacity: number; order: number; hold: string | null; crew: { state: string; crew: number; best: number } };
    silicon: { order: string[]; estimates: unknown[] } | null };
}
const heads = (p: { children: number; actives: number; seniors: number }) => p.children + p.actives + p.seniors;

test('the peoples of a colony, their workshop and their silicon', async ({ page, browser }) => {
  test.setTimeout(240_000);
  const email = pickEmailByDna(`e2e-peoples-${runId}`, (av) => av.available.has('workshop'), 0);
  const planetId = await registerSovereign(page, email, 'Mixed Hands');
  const read = async () => (await page.request.get(`/api/planets/${planetId}`)).json() as Promise<Detail>;

  // Three peoples at once, and every one of them is in the totals.
  const first = await read();
  for (const people of ['human', 'forged', 'vess'] as const) expect(heads(first.peoples.counts[people])).toBeGreaterThan(20);
  for (const age of ['children', 'actives', 'seniors'] as const)
    expect(first.peoples.counts.human[age] + first.peoples.counts.forged[age] + first.peoples.counts.vess[age])
      .toBeCloseTo(first.pyramid[age], 6);

  for (const [resource, tons] of [['ore', 500], ['steel_l', 60], ['silicon', 60], ['fuel_cells', 60], ['steel_h', 20],
    ['food_1', 100], ['food_3', 100], ['water', 100]] as const)
    expect((await page.request.post('/api/test/grant', { data: { planetId, resource, tons } })).ok()).toBe(true);
  await page.getByRole('navigation', { name: 'Main' }).getByRole('group', { name: 'Planets', exact: true })
    .getByRole('button').first().click();
  // The view of a world loads on demand: a busy machine takes more than the default wait.
  await expect(page.getByTestId('planet-canvas')).toBeVisible({ timeout: 60_000 });
  const board = await boardHelpers(page, planetId);
  for (const key of ['mine', 'workshop']) await board.unlockCard(key);

  // Without a workshop the page says what to do, and no order can leave.
  await page.getByRole('button', { name: 'Planet stats' }).click();
  const stats = page.getByRole('dialog', { name: 'Planet stats' });
  const residents = stats.getByRole('tab', { name: 'Population' });
  await residents.click();
  const peoples = stats.getByTestId('colony-peoples'), desk = stats.getByTestId('forged-workshop');
  await expect(peoples.locator('[data-people]')).toHaveCount(3);
  await expect(desk).toContainText('Build a workshop.');
  await expect(desk.getByRole('button', { name: 'Order', exact: true })).toBeDisabled();
  await shot(page, 'peoples-01-no-workshop');
  await page.keyboard.press('Escape');

  await board.placeCard('workshop', board.tilePx(0));
  await expect.poll(async () => (await read()).peoples.workshop.capacity, { timeout: 60_000 }).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Planet stats' }).click();
  await residents.click();
  // The crew placed by default is the best one: the panel has nothing to say about it.
  expect((await read()).peoples.workshop).toMatchObject({ capacity: 4, crew: { state: 'best', crew: 28, best: 28 } });
  await expect(desk).not.toContainText('works best');
  await desk.getByRole('spinbutton', { name: /Forged to build/ }).fill('6');
  const before = heads((await read()).peoples.counts.forged);
  await desk.getByRole('button', { name: 'Order', exact: true }).click();
  // Days pass: the Forged join the colony and the order empties itself.
  await expect.poll(async () => (await read()).peoples.workshop.order, { timeout: 90_000 }).toBe(0);
  expect(heads((await read()).peoples.counts.forged)).toBeCloseTo(before + 6, 3);

  // At all its posts the workshop still works, by parts of a thousand, and says which crew is best.
  await page.keyboard.press('Escape');
  const panel = page.getByRole('region', { name: 'Building settings' });
  await expect(async () => {
    await board.activateTile(board.tilePx(0));
    await expect(panel).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 40_000 });
  await panel.locator('summary').filter({ hasText: /crew/ }).first().click();
  await panel.getByRole('spinbutton', { name: /Workforce/ }).fill('40');
  await panel.getByRole('button', { name: 'Apply shift', exact: true }).click();
  await expect.poll(async () => (await read()).peoples.workshop.capacity, { timeout: 30_000 }).toBe(0.541);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Planet stats' }).click();
  await residents.click();
  await expect(desk).toContainText('The crew of 40k is too large. The workshop works best with 28k.', { timeout: 20_000 });
  await expect(desk).toContainText('0.541k');
  await shot(page, 'peoples-03-crew-too-large');

  // The order of silicon: an estimate first, then the order.
  const silicon = stats.getByTestId('silicon-order');
  await silicon.getByRole('button', { name: 'Move up · Farms of cultured meals' }).click();
  await expect(silicon.getByRole('columnheader', { name: 'New order' })).toBeVisible();
  expect((await read()).peoples.silicon!.order).toEqual(['parts', 'meals', 'fleet']);
  await shot(page, 'peoples-02-silicon-draft');
  await silicon.getByRole('button', { name: 'Apply this order' }).click();
  await expect.poll(async () => (await read()).peoples.silicon!.order).toEqual(['meals', 'parts', 'fleet']);
  await expect(silicon.getByRole('columnheader', { name: 'New order' })).toHaveCount(0);

  // Another captain, by direct request, with a real session.
  const other = await browser.newPage();
  await registerSovereign(other, `e2e-peoples-other-${runId}@test.local`, 'Stranger');
  for (const [path, data] of [['silicon-order', { order: ['fleet', 'meals', 'parts'] }], ['chassis-order', { count: 3 }]] as const)
    expect((await other.request.post(`/api/planets/${planetId}/${path}`, { data })).status()).toBe(403);
  await other.close();
  for (const [path, data] of [['silicon-order', { order: ['fleet', 'fleet', 'parts'] }], ['chassis-order', { count: -1 }],
    ['chassis-order', { count: 1.5 }]] as const)
    expect((await page.request.post(`/api/planets/${planetId}/${path}`, { data })).status()).toBe(400);
  expect((await read()).peoples.silicon!.order).toEqual(['meals', 'parts', 'fleet']);
});

/** @verifies docs/BACKLOG.md#O2-48 | docs/DESIGN_SYSTEM_APP.md §14.134 */
test('a captain sets trade shares by keyboard on a phone',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  const id=await registerSovereign(page,`trades-${runId}@test.local`,'School');
  await page.getByRole('navigation',{name:'Main'}).getByRole('group',{name:'Planets',exact:true}).getByRole('button').first().click();
  await page.getByRole('button',{name:'Planet stats'}).click();
  const stats=page.getByRole('dialog',{name:'Planet stats'});
  await stats.getByRole('tab',{name:'Population'}).click();
  const form=stats.getByTestId('trade-school');
  const civilians=form.getByRole('slider',{name:/Civilians/}), engineers=form.getByRole('slider',{name:/Engineers/});
  const save=form.getByTestId('trade-send');
  await expect(save).toHaveAttribute('aria-disabled','true');
  await civilians.press('ArrowDown');
  await expect(form.getByText('Raise a trade first.')).toBeVisible();
  for(let press=0;press<4;press++) await engineers.press('ArrowUp');
  await expect(engineers).toHaveAttribute('aria-valuenow','20');
  await expect(civilians).toHaveAttribute('aria-valuenow','80');
  await expect(engineers).toBeFocused();
  await expect(save).toHaveAttribute('aria-disabled','false');
  await save.press('Enter');
  await expect.poll(async()=> (await (await page.request.get(`/api/planets/${id}`)).json()).peoples.trades.target?.engineer).toBe(20);
  await expect(save).toHaveAttribute('aria-disabled','true');
  expect(await form.evaluate(n=>n.scrollWidth<=n.clientWidth)).toBe(true);
  await form.scrollIntoViewIfNeeded();
  await page.screenshot({path:'captures/trades-phone.jpeg',type:'jpeg',quality:85});
  await page.setViewportSize({width:1440,height:900});
  await form.scrollIntoViewIfNeeded();
  await page.screenshot({path:'captures/trades-desktop.jpeg',type:'jpeg',quality:85});
});

/** @verifies docs/BACKLOG.md#O1-97 | docs/DESIGN_SYSTEM_APP.md §14.146 */
test.describe('a finger on the trade map', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
  test('drags a handle without scrolling the page, and still scrolls beside the ladders', async ({ page }) => {
    await page.goto('/');
    await registerSovereign(page, `finger-${runId}@test.local`, 'Touch');
    await page.getByRole('navigation', { name: 'Main' }).getByRole('group', { name: 'Planets', exact: true }).getByRole('button').first().tap();
    await page.getByRole('button', { name: 'Planet stats' }).tap();
    const stats = page.getByRole('dialog', { name: 'Planet stats' });
    await stats.getByRole('tab', { name: 'Population' }).tap();
    const form = stats.getByTestId('trade-school');
    const civilians = form.getByRole('slider', { name: /Civilians/ }), engineers = form.getByRole('slider', { name: /Engineers/ });
    await engineers.scrollIntoViewIfNeeded();
    const centre = async (handle: typeof civilians) => {
      const box = (await handle.boundingBox())!;
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    };
    // Engineers start at the centre, civilians at the end of the vertical ladder.
    const hub = await centre(engineers), radius = hub.y - (await centre(civilians)).y;
    const along = (share: number) => ({ x: hub.x + 0.951 * radius * share / 100, y: hub.y - 0.309 * radius * share / 100 });
    const touch = await page.context().newCDPSession(page);
    const swipe = async (points: { x: number; y: number }[]) => {
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [points[0]!] });
      for (const point of points.slice(1))
        await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] });
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    const scrolled = () => form.evaluate((node) => Math.round(node.getBoundingClientRect().top));
    const before = await scrolled();
    await swipe([0, 5, 10, 15, 20, 25, 30, 35, 40].map(along));
    await expect(engineers).toHaveAttribute('aria-valuenow', '40');
    await expect(civilians).toHaveAttribute('aria-valuenow', '60');
    expect(await scrolled()).toBe(before);
    // Between the two lower ladders nothing is grabbed: the finger scrolls the window.
    const blank = { x: hub.x, y: hub.y + radius * 0.6 };
    await swipe(Array.from({ length: 12 }, (_, step) => ({ x: blank.x, y: blank.y - step * 15 })));
    await expect.poll(scrolled).toBeLessThan(before - 40);
    await expect(engineers).toHaveAttribute('aria-valuenow', '40');
  });
});
