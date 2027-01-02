/** @spec docs/BACKLOG.md#O1-113 | @verifies docs/BACKLOG.md#O1-113 | docs/DESIGN_SYSTEM_APP.md §14.200 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @verifies docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/DESIGN_SYSTEM_APP.md §14.123 */
/** @verifies docs/BACKLOG.md#O6-54 | docs/DESIGN_GUIDE.md §1/§11.4 | docs/MANUAL_PLAN.md §10.100 */
/** @spec docs/BACKLOG.md#O6-54 | docs/DESIGN_GUIDE.md §1/§11.4 | docs/MANUAL_PLAN.md §10.100 */
/** @verifies docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
/** @spec docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
import { keepPrivate, playPrivateEntries } from './privateEntries';
import { printMine } from './printMine';
const planTrade = process.env.ATG_PLAN_TRADE === '1';
const purchaseLabel = planTrade ? 'Mine plan' : 'Hull patch kit';
const purchaseKey = planTrade ? /^item\/plan_mine(_l[23])?$/ : 'item/hull_patch_kit';
/** @verifies docs/BACKLOG.md#O3 | docs/EXCHANGE.md §3/§5/§9–10 | docs/COMBAT.md §9 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §5/§6 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §1–§7 | docs/OVERHAUL.md §O6.1
 * @verifies docs/BACKLOG.md#O3 | docs/EXCHANGE.md §1–§7 | docs/MANUAL_PLAN.md §5/§6 | docs/DESIGN_SYSTEM_APP.md §5/§7/§9 | docs/OVERHAUL.md §O6.1/§O6.2 */
/** A seller at home and an independent visiting freighter. Only the public
 * landing page and visible controls are used. Settlement follows real worker
 * time at the local demonstration speed of one game day per minute. */
import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import { payWith } from './podBoard';

type Scope = Locator | Page;
const button = (where: Scope, name: string | RegExp) =>
  where.getByRole('button', { name, exact: typeof name === 'string' });
const heading = (where: Scope, name: string) => where.getByRole('heading', { name, exact: true });
const select = (where: Scope, name: string) => where.getByRole('combobox', { name, exact: true });
const number = (where: Scope, name: string) => where.getByRole('spinbutton', { name, exact: true });
/** The name of a printed plan ends with the level of the world that made it. */
const text = (where: Scope, value: string) =>
  value === 'Mine plan' ? where.getByText(/^Mine plan L[123]$/) : where.getByText(value, { exact: true });
const dialog = (page: Page) => page.getByRole('dialog');
const panel = (page: Page) => page.getByRole('tabpanel');
const card = (page: Page, name: string | RegExp) =>
  panel(page).getByRole('article').filter({ hasText: name });
const port = (page: Page) => page.getByRole('complementary', { name: 'Port and vessel' });
const rail = (page: Page) => page.getByRole('navigation', { name: 'Main', exact: true });
const main = (page: Page, name: string) =>
  button(page.getByRole('navigation', { name: 'Market', exact: true }), name);
const tab = (page: Page, name: string) => page.getByRole('tab', { name: new RegExp('^' + name) });
const click = (where: Scope, name: string | RegExp) => button(where, name).click();
const shot = (page: Page, proof: TestInfo, frame: string) =>
  page.screenshot({ path: proof.outputPath(`${frame}.jpeg`), quality: 92 });

async function enter(field: Locator, value: string) {
  await field.click();
  await field.press('Control+a');
  await field.pressSequentially(value);
}

async function choose(field: Locator, key: string, value: string | RegExp) {
  // Type-ahead and Home/End change a closed HTML selector without opening
  // an operating-system popup (and preserve Escape for the order dialog).
  if (key === 'c') await field.press('Home');
  await field.press(key);
  await expect(field).toHaveValue(value);
}

async function login(page: Page, address: string, pressProof?: TestInfo) {
  await page.goto('/');
  await enter(page.getByLabel('E-mail', { exact: true }), address);
  await enter(page.getByLabel('Password', { exact: true }), 'OrbitStage-47');
  await click(page, 'Enter the Silence');
  await expect(rail(page)).toBeVisible({ timeout: 25_000 });
  if (pressProof) await printMine(page, pressProof);
  await click(rail(page), 'Market');
  await expect(heading(page, 'Market')).toBeVisible();
}

async function refresh(page: Page) {
  await page.bringToFront();
  const control = button(port(page), 'Refresh exchange');
  await control.click();
  await expect(control).toBeEnabled();
}

async function sign(page: Page, confirm: string, receipt: string | RegExp) {
  await click(dialog(page), confirm);
  await expect(dialog(page)).not.toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('status').filter({ hasText: receipt })).toBeVisible();
  await expect(button(port(page), 'Refresh exchange')).toBeEnabled();
}

async function order(page: Page, review: string, confirm: string, receipt: string | RegExp) {
  await click(dialog(page), review);
  await expect(button(dialog(page), 'Back to terms')).toBeVisible();
  await sign(page, confirm, receipt);
}

async function collect(page: Page, what: string, amount?: string) {
  await click(card(page, what).first(), 'Collect');
  if (amount) await enter(number(dialog(page), 'Quantity (T)'), amount);
  await order(
    page,
    'Review collection',
    'Collect',
    amount ? /Partial collection completed/ : 'Collection completed.',
  );
}

async function readRules(host: Page, proof: TestInfo) {
  await expect(host.getByRole('table')).toBeVisible();
  await expect(host.getByRole('rowheader', { name: 'Ore', exact: true })).toBeVisible();
  await main(host, 'Census').press('ArrowRight');
  await expect(main(host, 'Recruitment')).toBeFocused();
  await expect(host.getByTestId('recruit-age-lock')).toHaveCount(0);
  await expect(button(host, /^Open a pod/)).toBeEnabled();
  await payWith(host, 'carbon');
  await shot(host, proof, '01-age-and-prices');
  await click(host, 'Codex');
  const book = dialog(host);
  await expect(heading(book, 'Market & claims')).toBeVisible();
  await enter(number(book, 'Reserve (T)'), '2');
  await enter(number(book, 'Earlier bid (T)'), '4');
  await enter(number(book, 'Later bid (T)'), '10');
  await expect(text(book, 'Price · 4.2 T')).toBeVisible();
  await expect(text(book, 'Returned to the winner · 5.8 T')).toBeVisible();
  await shot(host, proof, '02-live-rule');
  await enter(number(book, 'Later bid (T)'), '4');
  await expect(text(book, 'Earlier bidder wins')).toBeVisible();
  // Recruitment has its own formula above: open the one of the market.
  await book.getByRole('group').filter({ hasText: 'Original starter binding' }).locator('summary').click();
  await expect(text(book, 'Original starter binding')).toBeVisible();
  await host.keyboard.press('Escape');
  await expect(book).not.toBeVisible();
  await main(host, 'Trading').click();
  await expect(button(host, 'Post price')).toHaveCount(2);
}

async function visit(guest: Page, proof: TestInfo) {
  await main(guest, 'Trading').click();
  const destination = select(port(guest), 'Trading port');
  await expect(destination.getByRole('option', { name: /Zemi.*Visitor/ })).toHaveCount(1);
  await destination.press('End');
  await expect(button(port(guest), 'Show on map')).toBeVisible();
  await expect(text(port(guest), '3 T')).toBeVisible();
  await expect(text(port(guest), '3 / 3')).toBeVisible();
  const portrait = button(guest, 'Vessel inspection');
  await portrait.click();
  const hull = dialog(guest).getByRole('img', { name: /^3D view of First hauler/ });
  await hull.click();
  await hull.press('ArrowRight');
  await click(dialog(guest), 'Zoom in');
  await shot(guest, proof, '03-vessel-freight');
  await guest.keyboard.press('Escape');
  await expect(portrait).toBeFocused();
  await tab(guest, 'Pairs').press('ArrowRight');
  await expect(tab(guest, 'Warehouse')).toBeFocused();
  await expect(heading(guest, 'No public warehouse here')).toBeVisible();
  await expect(text(panel(guest), purchaseLabel)).toHaveCount(0);
  await shot(guest, proof, '04-private-warehouse');
  await main(guest, 'Claims').click();
  await expect(heading(guest, 'No parcels awaiting pickup')).toBeVisible();
  await main(guest, 'Trading').click();
  await tab(guest, 'Pairs').click();
}

async function publish(host: Page, proof: TestInfo) {
  await host.bringToFront();
  await button(host, 'Post price').first().click();
  const d = dialog(host);
  await expect(select(d, 'Visitor pays')).toHaveValue('ore');
  await expect(select(d, 'Planet pays')).toHaveValue('carbon');
  await enter(number(d, 'Daily input (T)'), '2');
  await enter(number(d, 'Lifetime input (T)'), '2');
  await choose(select(d, 'Restrict customers'), 'End', 'custom');
  await expect(button(d, 'Post fixed price')).toBeDisabled();
  await choose(select(d, 'Restrict customers'), 'Home', 'open');
  await order(host, 'Post fixed price', 'Post fixed price', 'Market terms updated.');
  await click(host, 'Terms');
  await enter(number(d, 'Output per input tonne'), '2');
  await expect(button(d, 'Save terms')).toBeDisabled();
  await expect(d.getByRole('status')).toContainText('Price unlocked');
  await shot(host, proof, '05-price-interval');
  await host.keyboard.press('Escape');
  await click(host, 'Seed pool');
  await enter(number(d, 'Deposit · Ore (T)'), '10');
  await enter(number(d, 'Deposit · Carbon (T)'), '10');
  await order(host, 'Seed pool', 'Seed pool', 'Pool seeded.');
  await expect(button(host, 'Terms')).toHaveCount(2);
  await button(host, 'Terms').last().click();
  await d.getByRole('checkbox', { name: 'Accept visitor deposits' }).click();
  await order(host, 'Save terms', 'Save terms', 'Market terms updated.');
  await shot(host, proof, '06-priced-pairs');

  await tab(host, 'Hospitality').click();
  await click(host, 'Offer supplies');
  await expect(select(d, 'Planet pays')).toHaveValue('water');
  await choose(select(d, 'Visitor pays'), 'c', 'carbon');
  await enter(number(d, 'Keep for the colony (T)'), '1');
  await order(host, 'Review transfer', 'Save terms', 'Hospitality offers updated.');
  await tab(host, 'Pairs').click();
}

async function swapAndProvide(host: Page, guest: Page, proof: TestInfo) {
  await refresh(guest);
  const d = dialog(guest);
  await expect(button(guest, 'Swap')).toHaveCount(2);
  await button(guest, 'Swap').first().click();
  const amount = number(d, 'You pay · Ore (T)');
  await enter(amount, '3');
  await expect(d.getByRole('status')).toContainText('remaining volume limit');
  await enter(amount, '0.5');
  await expect(d.getByRole('status')).toContainText('no room for this delivery');
  await enter(amount, '1');
  await click(d, 'Review swap');
  await expect(d).toContainText('ends initial protection for both Sovereigns');
  await shot(guest, proof, '07-signed-price');
  await sign(guest, 'Confirm swap', 'Swap settled.');
  await expect(text(port(guest), '2 T')).toBeVisible();
  await expect(text(port(guest), '1 T')).toBeVisible();
  await click(guest, 'Add liquidity');
  await expect(text(d, 'Matching deposit')).toBeVisible();
  await order(guest, 'Review transfer', 'Deposit', 'Your pool share has increased.');
  await main(guest, 'Claims').click();
  await tab(guest, 'Pool shares').click();
  await expect(text(port(guest), '1 / 3')).toBeVisible();
  await shot(guest, proof, '08-visitor-share');
  await click(guest, 'Withdraw share');
  await expect(number(d, 'Portion of your share (%)')).toHaveValue('100');
  await order(guest, 'Review transfer', 'Withdraw share', 'Withdrawal recorded.');
  await expect(card(guest, 'Pool withdrawal')).toHaveCount(2);
  await collect(guest, 'Ore');
  await collect(guest, 'Carbon');
  await expect(heading(guest, 'No parcels awaiting pickup')).toBeVisible();

  // The guest reviews the original quote while the owner frees the slot.
  // This must fail on the server and leave both resources untouched.
  await main(guest, 'Trading').click();
  await button(guest, 'Swap').first().click();
  await click(d, 'Review swap');
  await refresh(host);
  await button(host, 'Terms').first().click();
  await order(host, 'Close pair', 'Close pair', 'Pair closed.');
  await guest.bringToFront();
  await click(d, 'Confirm swap');
  await expect(d.getByRole('alert')).toContainText('No active market pair');
  await shot(guest, proof, '09-stale-price-refused');
  await guest.keyboard.press('Escape');
  await expect(button(d, 'Review swap')).toBeVisible();
  await guest.keyboard.press('Escape');
  await expect(d).not.toBeVisible();
  await refresh(guest);
  await expect(button(guest, 'Swap')).toHaveCount(1);
  await expect(text(port(guest), '2 T')).toBeVisible();
  await expect(text(port(guest), '1 T')).toBeVisible();
  await tab(guest, 'Hospitality').click();
  await click(guest, 'Buy');
  await order(guest, 'Review transfer', 'Buy', 'Swap settled.');
  await expect(text(port(guest), 'Water')).toBeVisible();
  await expect(text(port(guest), 'Carbon')).toHaveCount(0);
}

async function display(host: Page, name: string) {
  await click(card(host, name), 'Move object');
  await order(host, 'Review transfer', 'Move object', 'Display updated.');
  await expect(card(host, name)).toContainText('Public');
}

async function barter(host: Page, guest: Page, proof: TestInfo) {
  await host.bringToFront();
  await tab(host, 'Warehouse').click();
  await keepPrivate(host);
  await click(host, 'Open to visitors');
  await sign(host, 'Open to visitors', 'Display updated.');
  for (const name of ['Junk collector', 'Kedge winch', purchaseLabel]) await display(host, name);
  await shot(host, proof, '10-individual-display');
  await refresh(guest);
  await tab(guest, 'Warehouse').click();
  await expect(panel(guest).getByRole('article')).toHaveCount(3);
  await expect(card(guest, 'Electrolysis vat')).toHaveCount(0);
  await click(card(guest, 'Junk collector'), 'Make a proposal');
  await expect(select(dialog(guest), 'Offered from your hold')).toHaveValue('ore');
  await enter(number(dialog(guest), 'You pay · Ore (T)'), '2');
  await order(guest, 'Review transfer', 'Send proposal', 'Proposal sent.');
  await expect(text(panel(guest), 'Awaiting reply')).toBeVisible();
  await refresh(host);
  await tab(host, 'Proposals').click();
  await click(host, 'Counter');
  await expect(button(dialog(host), 'Review transfer')).toBeDisabled();
  await choose(select(dialog(host), 'You receive'), 'w', 'water');
  await enter(number(dialog(host), 'You receive · Water (T)'), '1');
  await order(host, 'Review transfer', 'Send counteroffer', 'Proposal updated.');
  await refresh(guest);
  await expect(card(guest, 'Junk collector')).toContainText('Water');
  await shot(guest, proof, '11-revised-proposal');
  await click(guest, 'Accept');
  await sign(guest, 'Accept', 'Exchange settled at the dock.');
  await expect(text(port(guest), 'Water')).toHaveCount(0);
  await expect(text(port(guest), 'Junk collector')).toBeVisible();
  await expect(text(port(guest), '2 T')).toBeVisible();
  await expect(text(port(guest), '3 / 3')).toBeVisible();
}

async function list(host: Page, item: string, value: string, timed = false) {
  // A new census can change the bond while the seller is reading it.
  // Reopen only on that explicit refusal and obtain a fresh quotation.
  for (let attempt = 0; attempt < 2; attempt++) {
    await refresh(host);
    await main(host, 'Auctions').click();
    await tab(host, 'Sell an asset').click();
    await click(card(host, item), 'List an asset');
    const d = dialog(host);
    if (timed) await click(d, 'Sealed auction');
    await enter(number(d, timed ? 'Reserve price (T)' : 'Asking price (T)'), value);
    await expect(select(d, 'Payment')).toHaveValue('ore');
    await click(d, 'Review listing');
    await expect(d.getByRole('term').filter({ hasText: /^Listing bond$/ })).toBeVisible();
    if (timed)
      await expect(d.getByRole('definition').filter({ hasText: /^24 game hours$/ })).toBeVisible();
    await click(d, 'Create listing');
    const published = host.getByRole('status').filter({ hasText: 'Listing published.' });
    const stale = d.getByRole('alert').filter({ hasText: 'The census appraisal has changed.' });
    await expect(published.or(stale)).toBeVisible({ timeout: 15_000 });
    if (await published.isVisible()) {
      await expect(card(host, item)).toBeVisible();
      return;
    }
    await click(d, 'Close');
  }
  throw new Error('The market could not confirm a current bond.');
}

async function purchase(host: Page, guest: Page, proof: TestInfo) {
  await list(host, purchaseLabel, '0.5');
  await refresh(guest);
  await main(guest, 'Auctions').click();
  if (planTrade) {
    await expect(card(guest, purchaseLabel)).toContainText('Single use · One cargo space');
    await shot(guest, proof, '11-plan-listing');
  }
  await click(card(guest, purchaseLabel), 'Buy now');
  await order(guest, 'Review purchase', 'Buy now', 'Purchase settled.');
  await expect(text(port(guest), '1.5 T')).toBeVisible();
  await click(card(guest, purchaseLabel), 'Collect');
  await expect(button(dialog(guest), 'Review collection')).toBeDisabled();
  await expect(dialog(guest).getByRole('status')).toContainText('no room for this delivery');
  await shot(guest, proof, '12-protected-pickup');
  await guest.keyboard.press('Escape');
  await expect(card(guest, purchaseLabel)).toBeVisible();
  await refresh(host);
  await main(host, 'Claims').click();
  await collect(host, 'Sale proceeds', '0.25');
  await expect(card(host, 'Sale proceeds')).toContainText('0.25 T');
  await shot(host, proof, '13-partial-pickup');
  await collect(host, 'Sale proceeds');
  await expect(heading(host, 'No parcels awaiting pickup')).toBeVisible();
}

async function seal(host: Page, guest: Page, proof: TestInfo) {
  await list(host, 'Kedge winch', '0.25', true);
  await refresh(guest);
  await main(guest, 'Auctions').click();
  await tab(guest, 'Open sales').click();
  await click(card(guest, 'Kedge winch'), 'Place sealed bid');
  await order(guest, 'Review bid', 'Place sealed bid', 'Your maximum is sealed.');
  await tab(guest, 'Open sales').click();
  await click(card(guest, 'Kedge winch'), 'Raise maximum');
  await expect(button(dialog(guest), 'Review bid')).toBeDisabled();
  await enter(number(dialog(guest), 'Maximum bid (T)'), '0.5');
  await click(dialog(guest), 'Review bid');
  await expect(dialog(guest)).toContainText('0.25 T');
  await shot(guest, proof, '14-incremental-bid');
  await sign(guest, 'Raise maximum', 'Your maximum is sealed.');
  await expect(text(port(guest), '1 T')).toBeVisible();
  await expect(card(guest, 'Kedge winch')).toContainText('0.5 T');
  await refresh(host);
  await expect(card(host, 'Kedge winch')).toContainText('can no longer be withdrawn');
  await expect(card(host, 'Kedge winch')).not.toContainText('0.5 T');
  await expect(button(host, 'Withdraw listing')).toHaveCount(0);
  await shot(host, proof, '15-committed-sale');
  await guest.bringToFront();
  await main(guest, 'Claims').click();
  await collect(guest, purchaseLabel);
  await expect(text(port(guest), purchaseLabel)).toBeVisible();
  if (planTrade) await shot(guest, proof, '15-plan-hold');
}

async function returnForOre(host: Page, guest: Page, key: string | RegExp, label: string) {
  await guest.bringToFront();
  await main(guest, 'Trading').click();
  await tab(guest, 'Warehouse').click();
  await click(panel(guest), /\bOre$/);
  const d = dialog(guest);
  await choose(select(d, 'Offered from your hold'), 'End', key);
  await enter(number(d, 'You receive · Ore (T)'), '0.25');
  await order(guest, 'Review transfer', 'Send proposal', 'Proposal sent.');
  await refresh(host);
  await main(host, 'Trading').click();
  await tab(host, 'Proposals').click();
  await click(card(host, label).filter({ hasText: 'Your reply' }), 'Accept');
  await sign(host, 'Accept', 'Exchange settled at the dock.');
  await refresh(guest);
  await expect(text(port(guest), label)).toHaveCount(0);
}

async function tradeDuringSale(host: Page, guest: Page, proof: TestInfo) {
  await main(guest, 'Trading').click();
  await tab(guest, 'Pairs').click();
  await click(guest, 'Find best route');
  await expect(text(dialog(guest), 'House fee')).toBeVisible();
  await expect(text(dialog(guest), 'Provider fee')).toBeVisible();
  const plot = dialog(guest).getByRole('figure');
  await expect(plot).toBeVisible();
  await expect(plot).toContainText('Price impact');
  await expect(plot).toContainText('At the initial rate');
  await expect(plot).toContainText('Quoted return');
  await expect(plot).toContainText('1 T Ore');
  await shot(guest, proof, '15b-chart');
  await click(dialog(guest), 'Review swap');
  await shot(guest, proof, '16-route-and-fees');
  await sign(guest, 'Confirm swap', 'Swap settled.');
  await expect(text(port(guest), 'Carbon')).toBeVisible();
  await expect(text(port(guest), 'Ore')).toHaveCount(0);
  await returnForOre(host, guest, purchaseKey, purchaseLabel);
  await host.bringToFront();
  await tab(host, 'Warehouse').click();
  await display(host, purchaseLabel);
  await main(host, 'Auctions').click();
  await tab(host, 'Sell an asset').click();
  await expect(button(card(host, purchaseLabel), 'List an asset')).toBeDisabled();
  await expect(card(host, purchaseLabel)).toContainText('Relisting opens');
  await shot(host, proof, '17-same-item-cooldown');
  await returnForOre(host, guest, 'item/junk_collector', 'Junk collector');
  await expect(text(port(guest), '0.5 T')).toBeVisible();
}

async function settle(host: Page, guest: Page, proof: TestInfo) {
  await main(guest, 'Auctions').click();
  await tab(guest, 'Sale history').click();
  const receipt = card(guest, 'Kedge winch');
  await expect(receipt).toContainText('Acquired', { timeout: 105_000 });
  await expect(receipt).toContainText('Settlement price');
  await expect(receipt).toContainText('0.25 T');
  await shot(guest, proof, '18-cleared-sale');
  await main(guest, 'Claims').click();
  await expect(card(guest, 'Bid refund')).toContainText('0.25 T');
  await collect(guest, 'Bid refund');
  await expect(text(port(guest), '0.75 T')).toBeVisible();
  await collect(guest, 'Kedge winch');
  await expect(heading(guest, 'No parcels awaiting pickup')).toBeVisible();

  // Spend the fractional return in the reverse direction. Both trades
  // carry fees, so the resulting original balance must have fallen.
  await main(guest, 'Trading').click();
  await tab(guest, 'Pairs').click();
  await click(guest, 'Swap');
  await choose(select(dialog(guest), 'You pay'), 'End', 'carbon');
  await click(dialog(guest), 'Max');
  await order(guest, 'Review swap', 'Confirm swap', 'Swap settled.');
  await Promise.all([
    guest.waitForEvent('load'),
    guest.getByRole('link', { name: 'Reconnect to bridge' }).click(),
  ]);
  await click(rail(guest), 'Market');
  await main(guest, 'Trading').click();
  const destination = select(port(guest), 'Trading port');
  await expect(destination.getByRole('option', { name: /Zemi.*Visitor/ })).toHaveCount(1);
  await destination.press('End');
  await expect(text(port(guest), 'Kedge winch')).toBeVisible();
  await expect(text(port(guest), 'Carbon')).toHaveCount(0);
  await expect(text(port(guest), 'Kedge winch')).toBeVisible();
  await expect(port(guest).getByText(/^1\.7[0-4]\d* T$/)).toBeVisible();
  await expect(text(port(guest), '3 / 3')).toBeVisible();
  await shot(guest, proof, '19-delivered-and-reloaded');

  await refresh(host);
  await main(host, 'Claims').click();
  await expect(card(host, 'Sale proceeds')).toContainText('0.25 T');
  await collect(host, 'Sale proceeds');
  await tab(host, 'Pool shares').click();
  await click(host, 'Withdraw share');
  await expect(dialog(host)).toContainText('closes this pool');
  await order(host, 'Review transfer', 'Withdraw share', 'Withdrawal recorded.');
  await expect(heading(host, 'No pool shares yet')).toBeVisible();
  await main(host, 'Trading').click();
  await tab(host, 'Pairs').click();
  await expect(button(host, 'Post price')).toHaveCount(2);
  await shot(host, proof, '20-slots-released');
}

test.use({ viewport: { width: 1280, height: 800 } });
const privacy = process.env.ATG_PRIVATE_ENTRIES === '1';
const title = privacy ? 'A private delivery, a dockside display and an unattended pool purchase'
  : 'Zemi trades with a freighter and settles the auction under its original terms';
test(title, async ({
  page: host,
  browser,
}, proof) => {
  test.setTimeout(privacy ? 540_000 : 360_000);
  const guest = await browser.newPage({
    recordVideo: { dir: proof.outputDir, size: { width: 1600, height: 900 } },
    baseURL: proof.project.use.baseURL,
    viewport: { width: 1600, height: 900 },
    reducedMotion: 'reduce',
  });
  const renderErrors: string[] = [];
  for (const page of [host, guest]) {
    page.on('pageerror', (err) => renderErrors.push(err.message));
    page.on('console', (message) => {
      if (message.type() === 'error' && !/Failed to load resource.*4\d\d/.test(message.text()))
        renderErrors.push(message.text());
    });
  }
  try {
    await login(host, 'exchange-176@atg.local', planTrade ? proof : undefined);
    await readRules(host, proof);
    await login(guest, 'freight-87@atg.local');
    await visit(guest, proof);
    if (privacy) {
      await playPrivateEntries(host, guest, proof);
      expect(renderErrors).toEqual([]);
      return;
    }
    await publish(host, proof);
    await swapAndProvide(host, guest, proof);
    await barter(host, guest, proof);
    await purchase(host, guest, proof);
    await seal(host, guest, proof);
    await tradeDuringSale(host, guest, proof);
    await settle(host, guest, proof);
    expect(renderErrors).toEqual([]);
  } finally {
    if (!guest.isClosed()) await guest.close();
  }
});
