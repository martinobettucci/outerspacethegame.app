/** @verifies docs/BACKLOG.md#O1-118 | docs/DESIGN_SYSTEM_APP.md §14.209 */
/** @verifies docs/BACKLOG.md#O5-28 | docs/DESIGN_SYSTEM_APP.md §14.149 */
/** @spec docs/BACKLOG.md#O1-60 | docs/DESIGN_SYSTEM_APP.md §14.94 | docs/MANUAL_PLAN.md §10.76 */
/** @verifies docs/BACKLOG.md#O1-60 | docs/GAME_BOOK.md §§9, 18 | docs/DESIGN_GUIDE.md §5 | docs/DESIGN_SYSTEM.md §§6–8 | docs/DESIGN_SYSTEM_APP.md §14.94 | docs/DAT.md §14.79 | docs/MANUAL_PLAN.md §10.76 */
/** One review stands before every unlock, on the four screens that sell one. */
import { devices, expect, test, type Page } from '@playwright/test';
import { BUILDINGS, TECH_NODES, planStockKey, type TechNodeKey } from '@atg/shared';
import { boardHelpers, pickEmailByDna, registerSovereign, revealCard, shot } from './lib.js';

const run = Date.now().toString(36);
interface World {
  stock: Record<string, { amount: number }>;
  tech: { unlocked: string[]; plans?: Record<string, number> };
  buildings: unknown[];
}
const read = async (page: Page, id: string) =>
  (await page.request.get('/api/planets/' + id).then((r) => r.json())) as World;
const grant = async (page: Page, planetId: string, bill: Record<string, number>) => {
  for (const [resource, tons] of Object.entries(bill)) {
    const r = await page.request.post('/api/test/grant', { data: { planetId, resource, tons } });
    expect(r.ok(), await r.text()).toBe(true);
  }
};
/** Orders sent by the interface, not by the test. */
const orders = (page: Page) => {
  const sent: string[] = [];
  page.on('request', (r) => {
    if (r.method() === 'POST' && /\/(unlock|plans?|combat\/orders)/.test(r.url())) sent.push(r.url());
  });
  return sent;
};
const review = (page: Page) => page.getByRole('dialog', { name: /^(Unlock |Débloquer)/ });
const pay = (page: Page) => review(page).getByRole('button', { name: /^(Unlock|Débloquer|Unlocking) ?.*/ });
const land = async (page: Page) => {
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('group', { name: 'Planets', exact: true })
    .getByRole('button')
    .first()
    .click();
  await expect(page.getByTestId('planet-canvas')).toBeVisible({ timeout: 30_000 });
};
/** The window stays inside the screen and only its reading can scroll. */
const contained = (page: Page) =>
  review(page).evaluate((box) => {
    const r = box.getBoundingClientRect();
    const scrolling = [...box.querySelectorAll('*')].filter(
      (n) => n.scrollHeight > n.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(n).overflowY),
    );
    return (
      r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth &&
      box.scrollWidth <= box.clientWidth + 1 && scrolling.length <= 1
    );
  });

test('a card is unlocked only by the button that names the price', async ({ page }) => {
  test.setTimeout(240_000);
  const email = pickEmailByDna('e2e-unlock-' + run, (dna) => dna.available.has('workshop'), 0);
  const id = await registerSovereign(page, email, 'Notary');
  const cost = TECH_NODES.workshop.unlockCost;
  await grant(page, id, { ore: 200, silicon: 200 });
  const sent = orders(page);
  await land(page);
  const { hand } = await boardHelpers(page, id);
  const card = hand.locator('article[data-plan=workshop]');
  const ask = async (clicks = 1) => {
    await revealCard(card);
    await card.getByRole('button', { name: 'Unlock' }).click({ clickCount: clicks });
    await expect(review(page)).toBeVisible();
  };

  // Every way out pays nothing.
  await ask();
  await expect(review(page)).toContainText('This payment does not come back.');
  await expect(review(page)).toContainText('learns to build Workshop');
  await expect(review(page)).toContainText('Still to pay for one building');
  await expect(review(page)).toContainText(/\d+ of \d+ plots free/);
  await expect(pay(page)).toHaveText(`Unlock Workshop · ${cost.ore} T Ore, ${cost.silicon} T Silicon`);
  expect(await contained(page)).toBe(true);
  await shot(page, 'unlock-review-card-1440');
  await page.keyboard.press('Escape');
  await expect(review(page)).toHaveCount(0);
  await ask();
  await review(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(review(page)).toHaveCount(0);
  await ask();
  await review(page).getByRole('button', { name: 'Close unlock review' }).click();
  await expect(review(page)).toHaveCount(0);
  // A double click on the card opens the review and stops there.
  await ask(2);
  expect(sent).toEqual([]);
  expect((await read(page, id)).tech.unlocked).not.toContain('workshop');

  // Enter on the freshly opened window presses nothing either.
  await page.keyboard.press('Enter');
  expect(sent).toEqual([]);

  // A double click on the payment sends one order.
  const before = await read(page, id);
  await pay(page).dblclick();
  await expect(review(page)).toHaveCount(0);
  expect(sent).toHaveLength(1);
  const after = await read(page, id);
  expect(after.tech.unlocked).toContain('workshop');
  expect(after.buildings).toHaveLength(before.buildings.length);
  expect(before.stock.silicon!.amount - after.stock.silicon!.amount).toBeCloseTo(cost.silicon!, 1);

  // The server refuses a second payment by itself.
  const again = await page.request.post(`/api/planets/${id}/unlock`, { data: { node: 'workshop' } });
  expect([again.status(), (await again.json()).error]).toEqual([409, 'already_unlocked']);
});

test('the review follows the stock while it is open', async ({ page }) => {
  test.setTimeout(240_000);
  const email = pickEmailByDna(
    'e2e-unlock-live-' + run,
    (dna) => dna.available.has('smelter'),
    0,
  );
  const id = await registerSovereign(page, email, 'Notary');
  // A new colony holds no uranium: enough for the unlock, nothing for the first hour of the works.
  expect((await read(page, id)).stock.uranium?.amount ?? 0).toBe(0);
  await grant(page, id, { ore: 100, uranium: TECH_NODES.smelter.unlockCost.uranium! });
  await land(page);
  const { hand } = await boardHelpers(page, id);
  const card = hand.locator('article[data-plan=smelter]');
  await revealCard(card);
  await card.getByRole('button', { name: 'Unlock' }).click();
  const short = review(page).getByText('The store will not cover the construction.');
  await expect(short).toBeVisible();
  await expect(pay(page)).toHaveAttribute('aria-disabled', 'false');
  // A cargo arrives while the review is open: the warning leaves by itself.
  await grant(page, id, { uranium: BUILDINGS.smelter.placementCost.uranium! });
  await expect(short).toHaveCount(0, { timeout: 15_000 });
  // The same player unlocks it from another window.
  const other = await page.request.post(`/api/planets/${id}/unlock`, { data: { node: 'smelter' } });
  expect(other.ok(), await other.text()).toBe(true);
  await expect(review(page)).toContainText('Already unlocked on this world.', { timeout: 15_000 });
  await expect(pay(page)).toHaveAttribute('aria-disabled', 'true');
  const stock = (await read(page, id)).stock.uranium!.amount;
  await pay(page).click({ force: true });
  await expect(review(page)).toBeVisible();
  expect((await read(page, id)).stock.uranium!.amount).toBeCloseTo(stock, 1);
  await page.keyboard.press('Escape');
  await expect(review(page)).toHaveCount(0);
});

test('technology, printed plan and colony programme use the same review', async ({ page }) => {
  test.setTimeout(240_000);
  const email = pickEmailByDna(
    'e2e-unlock-tree-' + run,
    (dna) => (['farm', 'waterworks'] as const).every((key) => dna.available.has(key)),
    0,
  );
  const id = await registerSovereign(page, email, 'Notary');
  await grant(page, id, { ore: 400, carbon: 200, hydrogen: 200, steel_l: 100, fuel_cells: 60 });
  const item = await page.request.post('/api/test/grant-item', {
    data: { planetId: id, itemKey: planStockKey('farm') },
  });
  expect(item.ok(), await item.text()).toBe(true);
  const sent = orders(page);
  await land(page);
  await page.setViewportSize({ width: 1152, height: 720 });
  await page.getByRole('button', { name: /Technology DNA/ }).click();
  const tree = page.getByRole('dialog').filter({ has: page.locator('.tech-dossier') });
  const pick = (key: TechNodeKey) =>
    tree.getByRole('button', { name: new RegExp('^' + key + ', tier', 'i') }).click();

  await pick('farm');
  await tree.getByRole('button', { name: 'Review plan' }).click();
  await expect(review(page)).toContainText('The plan is used up. It does not come back.');
  await expect(pay(page)).toHaveText('Unlock Farm · one plan');
  expect(await contained(page)).toBe(true);
  await shot(page, 'unlock-review-plan-1152');
  await page.keyboard.press('Escape');
  await expect(review(page)).toHaveCount(0);
  await expect(tree).toBeVisible();
  expect(sent).toEqual([]);
  await tree.getByRole('button', { name: 'Review plan' }).click();
  const before = await read(page, id);
  await pay(page).click();
  await expect(tree.getByRole('button', { name: 'Technology unlocked' })).toBeVisible();
  const learned = await read(page, id);
  expect(learned.tech.unlocked).toContain('farm');
  expect(learned.tech.plans?.farm ?? 0).toBe(0);
  expect(learned.stock.hydrogen!.amount).toBeCloseTo(before.stock.hydrogen!.amount, 0);

  await pick('waterworks');
  await tree.getByRole('button', { name: 'Unlock', exact: true }).click();
  await expect(pay(page)).toHaveText('Unlock Waterworks · 15 T Ore, 5 T Hydrogen');
  await pay(page).click();
  await expect(tree.getByRole('button', { name: 'Technology unlocked' })).toBeVisible();
  // The button that opened the review is now disabled: focus stays in the tree.
  expect(await tree.evaluate((n) => n.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(tree).toHaveCount(0);

  await page.getByRole('button', { name: 'Unlock colony program' }).click();
  await expect(review(page)).toContainText('one free colonizer');
  await expect(review(page)).toContainText('It needs an active spaceport.');
  await pay(page).click();
  await expect(review(page)).toHaveCount(0);
  expect((await read(page, id)).tech.unlocked).toContain('colony_program');
  expect(sent).toHaveLength(3);
});

test('a refused unlock leaves the review open, and a combat unit goes through it', async ({ page }) => {
  test.setTimeout(240_000);
  const email = pickEmailByDna(
    'e2e-unlock-arms-' + run,
    (dna) => (['workshop', 'unit_turret_light'] as const).every((key) => dna.available.has(key)),
    0,
  );
  const id = await registerSovereign(page, email, 'Notary', 'Militarist');
  await grant(page, id, { ore: 400, silicon: 200, steel_l: 100 });
  const first = await page.request.post(`/api/planets/${id}/unlock`, { data: { node: 'workshop' } });
  expect(first.ok(), await first.text()).toBe(true);
  const sent = orders(page);
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: /^Defense/ }).click();
  await page.getByRole('button', { name: 'Garrison', exact: true }).click();
  await page.getByRole('button', { name: /Light turret/ }).first().click();
  const order = page.getByRole('button', { name: 'Unlock card', exact: true });
  await order.click();
  await expect(pay(page)).toHaveText('Unlock Light turret · 30 T Ore, 10 T Light steel');
  await expect(review(page)).toContainText('No active military district here.');
  await expect(review(page)).toContainText('It needs an active military district.');
  await page.keyboard.press('Escape');
  await expect(review(page)).toHaveCount(0);
  expect(sent).toEqual([]);

  // The refusal stays in front of the player, and nothing is taken.
  await page.route('**/combat/orders', (route) =>
    route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ error: 'insufficient_resources' }) }),
  );
  await order.click();
  await pay(page).click();
  await expect(review(page).getByRole('alert')).toHaveText('Insufficient resources. Check available stock.');
  expect((await read(page, id)).tech.unlocked).not.toContain('unit_turret_light');
  await page.unroute('**/combat/orders');
  await shot(page, 'unlock-review-unit-refused');
  await pay(page).click();
  await expect(review(page)).toHaveCount(0);
  expect((await read(page, id)).tech.unlocked).toContain('unit_turret_light');
});

test('a programme delivery says what it leaves for the construction', async ({ page }) => {
  test.setTimeout(240_000);
  const chain = ['terraformer', 'lab', 'waterworks'] as const;
  const email = pickEmailByDna('e2e-unlock-fund-' + run, (dna) => chain.every((key) => dna.available.has(key)), 0);
  const id = await registerSovereign(page, email, 'Notary', 'Civic');
  await grant(page, id, { ore: 300, silicon: 100, carbon: 100, hydrogen: 60, lithium: 60, steel_h: 40 });
  for (const node of ['waterworks', 'lab']) {
    const r = await page.request.post(`/api/planets/${id}/unlock`, { data: { node } });
    expect(r.ok(), await r.text()).toBe(true);
  }
  const sent = orders(page);
  await land(page);
  for (const fr of [false, true]) {
    if (fr) {
      await page.getByRole('button', { name: 'Bridge settings' }).click();
      await page.getByRole('radio', { name: 'Français', exact: true }).click();
      await page.keyboard.press('Escape');
    }
    await page.getByRole('button', { name: fr ? /ADN technologique/ : /Technology DNA/ }).click();
    const tree = page.getByRole('dialog').filter({ has: page.locator('.tech-dossier') });
    await tree.getByRole('button', { name: /^Terraforme/ }).first().click();
    await tree.locator('.tech-dossier__unlock').click();
    const funding = page.locator('.project-ledger');
    await funding.locator('.project-confirm').click();
    const outcome = funding.locator('.unlock-body');
    await expect(outcome).toContainText(fr ? 'restants après cette livraison' : 'left after this delivery');
    await expect(outcome).toContainText(fr ? 'Ce que donne le paiement complet' : 'What the full payment gives');
    await expect(outcome).not.toContainText(fr ? 'débloquer maintenant' : 'unlock it now');
    // The shared blocks keep their own resets inside this older window.
    expect(
      await outcome.evaluate((n) =>
        [...n.querySelectorAll('h3, p, ul')].filter((e) => {
          const s = getComputedStyle(e);
          return s.marginTop !== '0px' || s.marginBottom !== '0px' || (e.localName === 'ul' && s.listStyleType !== 'none');
        }).length,
      ),
    ).toBe(0);
    expect(await outcome.locator('small').first().evaluate((n) => getComputedStyle(n).textTransform)).toBe('none');
    for (const [width, height] of [[1440, 900], [1152, 720], [1280, 577]] as const) {
      await page.setViewportSize({ width, height });
      const box = (await funding.boundingBox())!;
      expect(box.y >= 0 && box.y + box.height <= height + 1).toBe(true);
      // One reading, one scrollbar: the outcome never scrolls inside the window.
      expect(await outcome.evaluate((n) => n.scrollHeight - n.clientHeight)).toBeLessThanOrEqual(1);
      await outcome.scrollIntoViewIfNeeded();
      await shot(page, `unlock-review-programme-${width}-${fr ? 'fr' : 'en'}`);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    for (let i = 0; i < 3; i++) await page.keyboard.press('Escape');
    await expect(tree).toHaveCount(0);
  }
  expect(sent).toEqual([]);
});

test.describe('phone', () => {
  const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
  test.use(phone);
  test('one finger reads the review, leaves it, and pays once with two taps', async ({ page }) => {
    test.setTimeout(240_000);
    const email = pickEmailByDna('e2e-unlock-tap-' + run, (dna) => dna.available.has('workshop'), 0);
    const id = await registerSovereign(page, email, 'Notary');
    await grant(page, id, { ore: 200, silicon: 200 });
    const sent = orders(page);
    await land(page);
    const card = page.locator('article[data-plan=workshop]');
    const ask = async () => {
      await card.tap({ position: { x: 16, y: 60 } });
      await card.getByRole('button', { name: 'Unlock' }).tap();
      await expect(review(page)).toBeVisible();
    };
    await ask();
    expect(await contained(page)).toBe(true);
    await shot(page, 'unlock-review-phone');
    for (const name of ['Cancel', 'Close unlock review']) {
      const box = (await review(page).getByRole('button', { name }).boundingBox())!;
      // The browser places the key on a fraction of a pixel: 43.99997 is 44.
      expect(Math.round(Math.min(box.width, box.height) * 100) / 100, name).toBeGreaterThanOrEqual(44);
    }
    await review(page).getByRole('button', { name: 'Cancel' }).tap();
    await expect(review(page)).toHaveCount(0);
    expect(sent).toEqual([]);
    await ask();
    const key = (await pay(page).boundingBox())!;
    await page.touchscreen.tap(key.x + 40, key.y + 20);
    await page.touchscreen.tap(key.x + 40, key.y + 20);
    await expect(review(page)).toHaveCount(0);
    expect(sent).toHaveLength(1);
    expect((await read(page, id)).tech.unlocked).toContain('workshop');
  });
});
