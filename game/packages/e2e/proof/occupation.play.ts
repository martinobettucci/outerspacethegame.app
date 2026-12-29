/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O4-20 | docs/COMBAT.md §§4–5, 9 | docs/EXCHANGE.md §5 | docs/GAME_BOOK.md §§9, 11 | docs/DESIGN_GUIDE.md §§4.1, 10.3 | docs/OVERHAUL.md §O6.1 | docs/MANUAL_PLAN.md §6 */
/** @verifies docs/BACKLOG.md#O4-20 | docs/COMBAT.md §§4–5, 9 | docs/EXCHANGE.md §5 | docs/GAME_BOOK.md §§9, 11 | docs/DESIGN_GUIDE.md §§4.1, 10.3 | docs/OVERHAUL.md §O6.1 | docs/MANUAL_PLAN.md §6 */
/** Career `conquest occupation`, TIME_SCALE=600: 24 game hours last 144 s.
 * Battalion's medium hull hovers over Rysh, a colony without defenders. Its
 * founder, Ringwright, keeps a freighter at the quay and another in store. */
import { expect, test, type Locator } from '@playwright/test';
import { COMBAT } from '@atg/shared';
import { board, hauler, order, reach, roster, screen, secondBridge, sight, t } from './conquestBridge';
import { openBlock } from '../tests/panelBlocks';

test.use(screen);

test('Force a landing, hold a day, open the captured reserve and collect what remains', async ({ page, browser }, info) => {
  test.setTimeout(480_000);
  const errors: string[] = [];
  const winner = await board(page, info, 'combat-1288', errors);
  const loser = await secondBridge(browser, info, 'atlas-30476766', errors);
  const world = (b: typeof winner) => b.nav.getByRole('button', { name: /Rysh/ });
  await expect(world(winner)).toHaveCount(0);
  await expect(world(loser)).toBeVisible();
  await loser.press(world(loser));
  await expect(loser.page.getByRole('heading', { name: 'Rysh' })).toBeVisible({ timeout: 45_000 });
  await loser.shot('01-founder-colony');
  const ore = t('Ore', 'Minerai');
  /** Tonnes written on a card. */
  const tons = async (card: Locator) =>
    Number((await card.innerText()).match(/([\d.,\s]+?)\s*T/)![1]!.replace(/\s/g, '').replace(',', '.'));

  // 1. Force the landing.
  const deck = await sight(winner, 'Comet Watch');
  await winner.press(winner.button(t(/^(Ground|Surface)/, /^(Sol|Surface)/), deck).first());
  await expect(deck).toContainText('Rysh');
  await winner.shot('02-surface');
  const started = Date.now();
  await order(winner, t('Force landing', 'Atterrissage forcé'), '03-warning');
  await expect(deck).toContainText(t('Forced landing has begun.', 'Atterrissage forcé en cours.'));
  await winner.press(winner.button(t(/^Reports/, /^Rapports/), deck));
  await winner.shot('04-hold');

  await loser.press(loser.button(t('Defense', 'Défense'), loser.nav));
  await expect(loser.page.locator('.def-banner[data-risk]')).toContainText('Rysh', { timeout: 20_000 });
  await loser.shot('05-founder-warned');

  // 2. The title changes hands after 24 game hours, and not before.
  await expect(world(winner)).toBeVisible({ timeout: 240_000 });
  const held = (Date.now() - started) / 1000;
  expect(held).toBeGreaterThan(143);
  // Each bridge reads the outcome in its own language, one hull and a quarter of the stock.
  const outcome = async (b: typeof winner) => {
    const entry = b.button(t(/^Control transferred · Rysh/, /^Changement de souverain · Rysh/));
    await expect(entry).toBeVisible({ timeout: 25_000 });
    await b.press(entry);
    await expect(b.page.locator('main')).toContainText(
      t(/T, \d+ articles? and 1 reserve hull captured\./, /Capturés : [\d\s,]+ T, \d+ articles? et 1 vaisseau de réserve\./));
  };
  await outcome(winner);
  await winner.shot('06-report');
  await expect(world(loser)).toHaveCount(0, { timeout: 30_000 });
  await loser.press(loser.button(t(/^Reports/, /^Rapports/)).last());
  await outcome(loser);
  await loser.shot('07-founder-report');

  // 3. The winner opens the captured reserve: a quarter of the stock and the hull in store.
  await winner.press(world(winner));
  await expect(winner.page.getByRole('heading', { name: 'Rysh' })).toBeVisible({ timeout: 45_000 });
  const kept = await tons(winner.page.getByTitle(t('Inspect', 'Examiner') + ' · ' + ore, { exact: true }));
  await winner.shot('08-captured');
  const tile = winner.page.getByRole('group', { name: t('Planet surface tiles', 'Cases de la planète') })
    .getByRole('button', { name: t(/warehouse/i, /entrepôt/i) }).first();
  await expect(tile).toBeVisible({ timeout: 45_000 });
  await tile.press('Enter');
  await openBlock(winner.page, 'store', winner.press);
  await reach(winner, winner.button(t('Open warehouse', 'Ouvrir l’entrepôt')));
  const vault = winner.page.getByRole('dialog', { name: t('Warehouse command deck', 'Commandes de l’entrepôt') });
  const prize = winner.button(/Daybreak/, vault);
  await expect(prize).toBeVisible({ timeout: 20_000 });
  await reach(winner, prize);
  await winner.shot('09-reserve');
  await winner.press(winner.button(t('Close warehouse', 'Fermer l’entrepôt'), vault));

  // 4. The loser collects at the port, aboard the freighter still at the quay.
  const openClaims = async () => {
    await loser.press(loser.button(t('Market', 'Marché'), loser.nav));
    const desk = loser.page.getByRole('navigation', { name: t('Market', 'Marché'), exact: true });
    await loser.press(loser.button(t('Claims', 'Retraits'), desk));
  };
  await openClaims();
  const claim = loser.page.getByRole('tabpanel').getByRole('article').filter({ hasText: 'Rysh' })
    .filter({ hasText: new RegExp('T\\s*' + ore) });
  await expect(claim).toHaveCount(1, { timeout: 25_000 });
  const due = await tons(claim);
  // The winner keeps a quarter of each good. The rest belongs to the founder.
  expect(kept / (kept + due)).toBeCloseTo(COMBAT.plunderFraction, 2);
  await loser.shot('10-claims');
  await reach(loser, loser.button(t('Collect', 'Retirer'), claim));
  const form = loser.page.getByRole('dialog');
  // The port still writes the issued name in English on a French bridge (O1.52).
  await expect(form.getByRole('combobox')).toContainText(/First hauler|Premier cargo/);
  // The hold of the small freighter takes three tonnes at a time.
  await loser.press(form.getByLabel(t('Quantity (T)', 'Quantité (T)')));
  await loser.page.keyboard.press('Control+A');
  await loser.page.keyboard.type('3');
  await loser.shot('11-collect');
  await loser.press(loser.button(t('Review collection', 'Vérifier le retrait'), form));
  await loser.shot('12-review');
  await loser.press(loser.button(t('Collect', 'Retirer'), form));
  await expect(loser.page.getByRole('status').filter({ hasText: t(/collection completed/i, /Retrait (partiel )?effectué/) }))
    .toBeVisible({ timeout: 20_000 });
  await expect.poll(() => tons(claim)).toBeCloseTo(due - 3, 3);
  await loser.shot('13-collected');

  // 5. Both bridges tell the same story after a reload.
  await winner.reload();
  await expect(world(winner)).toBeVisible();
  await loser.reload();
  await expect(world(loser)).toHaveCount(0);
  await expect(await roster(winner, 'Daybreak')).toHaveCount(1);
  await winner.shot('14-winner-reloaded');
  await expect(await roster(loser, hauler)).toHaveCount(1);
  await expect(loser.button(/Daybreak/)).toHaveCount(0);
  await loser.shot('15-founder-reloaded');
  await openClaims();
  await expect(claim).toHaveCount(1, { timeout: 25_000 });
  expect(await tons(claim)).toBeCloseTo(due - 3, 3);
  await loser.shot('16-claim-reloaded');
  console.log(`Held ${held.toFixed(1)} s. Ore: ${kept} T kept, ${due} T returned, 3 T collected.`);
  expect(errors).toEqual([]);
});
