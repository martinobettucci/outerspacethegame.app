/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §§14.134, 14.231 */
/** @verifies docs/BACKLOG.md#O6-74 | docs/DAT.md §§14.134, 14.231 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–O6.3 | docs/DAT.md §14 */
/** @verifies docs/BACKLOG.md#O1-119 | docs/DESIGN_SYSTEM_APP.md §14.214 */
/** @verifies docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §1–§7 | docs/OVERHAUL.md §O6.1 | docs/MANUAL_PLAN.md §5 | docs/DESIGN_SYSTEM_APP.md §5. */
/**
 * Three independent command decks. The only address visited is home.
 * Every order is issued through a visible control with mouse or keyboard.
 */
import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';

const charter = 'The Commonwealth of Interstellar Harbors';
const table = 'Port of Kaxa';
const dock = (page: Page) => page.getByRole('navigation', { name: 'Main', exact: true });
const button = (where: Page | Locator, name: string | RegExp) =>
  where.getByRole('button', { name, exact: typeof name === 'string' });
const tab = (page: Page, name: string) => page.getByRole('tab', { name, exact: true });
const member = (page: Page, name: string) => page.getByRole('listitem').filter({ hasText: name });
const open = (page: Page, name: string) => button(dock(page), name).click();
const view = (page: Page, name: string) => tab(page, name).click();
const read = (page: Page, name: string) => page.getByText(name, { exact: true });
const field = (page: Page, label: string) => page.getByRole('combobox', { name: label, exact: true });

async function frame(page: Page, proof: TestInfo, title: string) {
  await page.screenshot({ path: proof.outputPath(`${title}.jpeg`), quality: 92 });
}

async function type(input: Locator, text: string) {
  await input.click();
  await input.press('Control+a');
  await input.pressSequentially(text);
}

async function choose(select: Locator, label: string | RegExp) {
  const options = select.getByRole('option');
  const target = select.getByRole('option', { name: label, exact: typeof label === 'string' });
  await expect(target).toHaveCount(1);
  const desired = await target.innerText();
  const selected = select.locator('option:checked');
  const limit = await options.count();
  if ((await selected.textContent()) !== desired) {
    // Native menus skip hidden or disabled placeholders inconsistently.
    // Read the actual selected label after each keyboard gesture.
    await select.press('Home');
    for (let step=0; step<limit && await selected.textContent() !== desired; step++) {
      await select.press('ArrowDown');
    }
  }
  await expect(selected).toHaveText(desired);
}

async function login(page: Page, address: string) {
  await page.goto('/');
  await type(page.getByLabel('E-mail', { exact: true }), `embassy-${address}@atg.local`);
  await type(page.getByLabel('Password', { exact: true }), 'OrbitStage-47');
  await button(page, 'Enter the Silence').click();
  await expect(dock(page)).toBeVisible({ timeout: 20_000 });
}

async function confirm(page: Page, label: string, match?: string) {
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  if (match) await dialog.getByRole('checkbox', { name: 'I confirm this choice' }).click();
  await button(dialog, label).click();
  await expect(dialog).not.toBeVisible();
}

async function notice(page: Page, text: string | RegExp) {
  await expect(page.getByRole('status').filter({ hasText: text })).toBeVisible({ timeout: 15_000 });
}

async function refresh(page: Page) {
  await page.bringToFront();
  await button(page, 'Refresh communications').click();
}

async function hail(page: Page, world: string, owner: string) {
  await page.bringToFront();
  await choose(field(page, 'Galaxy contact index'), world);
  const target = page.getByRole('complementary', { name: world, exact: true });
  await expect(target.getByText(owner, { exact: true })).toBeVisible();
  await button(target, 'Ping').click();
  await expect(target.getByText('A hail is already awaiting their reply.')).toBeVisible();
}

async function answer(page: Page) {
  await refresh(page);
  const incoming = page.getByRole('region', { name: 'Incoming hails' });
  await expect(incoming.getByText('Meridian')).toBeVisible();
  await button(incoming, 'Ping back').click();
  await notice(page, /Channel open/);
  await expect(page.getByRole('log')).toBeVisible();
}

async function say(page: Page, words: string) {
  const entry = page.getByPlaceholder('Speak across the dark…');
  await expect(page.getByRole('log')).toBeVisible();
  await type(entry, words);
  await entry.press('Enter');
  await expect(page.getByRole('log').getByText(words)).toBeVisible();
}

async function invite(page: Page, recipient: string, kind: 'contact' | 'founder' | 'member') {
  await choose(field(page, `Invite a ${kind}`), recipient);
  await button(page, 'Invite').click();
  await notice(page, new RegExp(`Invit.*${recipient}`));
  await expect(member(page, recipient)).toContainText('Invited');
}

async function meet(host: Page, north: Page, south: Page, proof: TestInfo) {
  await login(host, '1123');
  await hail(host, 'Nulath', 'Northwatch');
  await frame(host, proof, '01-first-approach');

  await login(north, 'north');
  await open(north, 'Comms');
  await frame(north, proof, '02-quiet-inbox');
  await button(north, 'Dismiss hail from Meridian').click();
  await confirm(north, 'Dismiss hail');
  await notice(north, 'Hail dismissed.');
  await expect(north.getByRole('region', { name: 'Open channels' })).toHaveCount(0);

  await hail(host, 'Vexam', 'Southwatch');
  await hail(host, 'Nulath', 'Northwatch');
  await open(host, 'Comms');
  await answer(north);
  await say(north, 'Northwatch calling. Your signal is clear.');
  await frame(north, proof, '03-returned-hail');
  await login(south, 'south');
  await open(south, 'Comms');
  await answer(south);

  await refresh(host);
  await button(host, 'Northwatch').click();
  await expect(host.getByRole('log')).toContainText('Northwatch calling.');
  const input = host.getByPlaceholder('Speak across the dark…');
  await type(input, 'The harbor is open.');
  await input.press('Shift+Enter');
  await input.pressSequentially('Meet us at Kaxa.');
  await button(host, 'Southwatch').click();
  await expect(input).toHaveValue('');
  await button(host, 'Northwatch').click();
  await expect(input).toHaveValue('The harbor is open.\nMeet us at Kaxa.');
  await button(host, 'Send').click();
  await expect(host.getByRole('log')).toContainText('Meet us at Kaxa.');
  await frame(host, proof, '04-private-conversation');
  await refresh(north);
  await expect(north.getByRole('log')).toContainText('Meet us at Kaxa.');
  await refresh(south);
  await expect(south.getByRole('log')).not.toContainText('Meet us at Kaxa.');
}

async function convene(host: Page, north: Page, south: Page, proof: TestInfo) {
  await host.bringToFront();
  await tab(host, 'Signals').click();
  await tab(host, 'Signals').press('ArrowRight');
  await expect(tab(host, 'Tables')).toBeFocused();
  await type(host.getByRole('textbox', { name: 'Table name' }), table);
  await button(host, 'Create table').click();
  await notice(host, 'Table open.');
  const roster = host.getByText(/at the table.*Invite or manage/);
  await roster.click();
  await invite(host, 'Northwatch', 'contact');
  await invite(host, 'Southwatch', 'contact');
  await frame(host, proof, '05-council-invitations');
  await roster.click();

  await north.bringToFront();
  await view(north, 'Tables');
  await button(north, 'Join table').click();
  await say(north, 'We request passage for a convoy.');
  await south.bringToFront();
  await view(south, 'Tables');
  await expect(south.getByRole('log')).toHaveCount(0);
  await button(south, 'Decline').click();
  await notice(south, 'Invitation declined.');
  await refresh(host);
  await expect(host.getByRole('log')).toContainText('We request passage');
  await say(host, 'The council agrees to open the port.');
  await frame(host, proof, '06-council-dialogue');
  await roster.click();
  await button(member(host, 'Northwatch'), 'Remove').click();
  await confirm(host, 'Remove guest');
  await notice(host, 'Removed Northwatch');
  await refresh(north);
  await expect(north.getByRole('log')).toHaveCount(0);
  await refresh(host);
  await button(host, 'Close table').click();
  await confirm(host, 'Close table', table);
  await notice(host, 'Table closed');
}

async function exchangeCharts(host: Page, north: Page, south: Page, proof: TestInfo) {
  await view(host, 'Signals');
  await button(host, 'Northwatch').click();
  await button(host, 'Share a chart').click();
  await button(host, 'Share view').click();
  await confirm(host, 'Issue grant');
  await notice(host, 'Live grant issued.');
  await expect(button(host, 'Revoke grant')).toBeVisible();

  await north.bringToFront();
  await view(north, 'Charts');
  await button(north, /Kaxa.*From Meridian.*Planet.*Live/).click();
  await frame(north, proof, '07-borrowed-world');
  await button(north, 'View on chart').click();
  const planet = north.getByRole('complementary', { name: 'Kaxa', exact: true });
  await expect(planet).toContainText('Meridian');
  await frame(north, proof, '08-strategic-intel');
  await open(north, 'Comms');
  await view(north, 'Charts');

  await refresh(host);
  await button(host, 'New share').click();
  await choose(field(host, 'Recipient'), 'Northwatch');
  await button(host, 'Share view').click();
  await confirm(host, 'Issue grant');
  await expect(host.getByRole('alert')).toContainText('already share');
  await frame(host, proof, '09-duplicate-refusal');
  await button(host, 'Telescope').click();
  await button(host, 'Share view').click();
  await confirm(host, 'Issue grant');
  await expect(button(host, /Kaxa.*Telescope.*Live/)).toBeVisible();
  await refresh(north);
  await button(north, /Kaxa.*Telescope.*Live/).click();
  await button(north, 'End grant').click();
  await confirm(north, 'End grant');
  await notice(north, 'Grant ended.');

  await refresh(host);
  await button(host, /Kaxa.*Planet.*Live/).click();
  await button(host, 'Revoke grant').click();
  await confirm(host, 'Revoke grant');
  await notice(host, 'Grant ended.');
  await refresh(north);
  await expect(north.getByText('No live agreements yet.')).toBeVisible();
  await refresh(host);
  await button(host, 'New share').click();
  await button(host, 'Scan report').click();
  await choose(field(host, 'Recipient'), 'Northwatch');
  await choose(field(host, 'Deep scan target'), 'Kaxa');
  await button(host, 'Send free copy').click();
  await confirm(host, 'Deliver copy');
  await notice(host, 'Report delivered.');
  await refresh(north);
  await button(north, /Kaxa.*Copy from Meridian/).click();
  await expect(north.getByText(/Recorded intel/)).toBeVisible();
  await frame(north, proof, '10-delivered-scan');

  await refresh(host);
  await button(host, 'New share').click();
  await button(host, 'Scan report').click();
  await choose(field(host, 'Recipient'), 'Southwatch');
  await choose(field(host, 'Deep scan target'), 'Kaxa');
  await host.getByRole('checkbox', { name: /Ask for payment/ }).click();
  await type(host.getByRole('spinbutton', { name: 'Amount in tons' }), '1.25');
  await button(host, 'Offer report').click();
  await expect(host.getByRole('dialog')).toContainText('Southwatch can buy a dated scan of Kaxa');
  await confirm(host, 'Offer report');
  await notice(host, 'Report offered.');
  await south.bringToFront();
  await view(south, 'Charts');
  await button(south, /Kaxa.*Offer from Meridian/).click();
  await expect(button(south, 'Buy report')).toBeDisabled();
  await expect(south.getByText(/Recorded intel/)).toHaveCount(0);
  await frame(south, proof, '11-payment-required');
  await button(south, 'Decline').click();
  await confirm(south, 'Decline offer');
  await notice(south, 'Report declined.');
}


async function access(host: Page, proof: TestInfo) {
  await refresh(host);
  await view(host, 'Access');
  const visitor = field(host, 'Visitor');
  const toggle = (name: RegExp) => host.getByRole('checkbox', { name });
  await choose(visitor, 'Northwatch');
  await toggle(/Local ally/).click();
  await toggle(/Combat landing clearance/).click();
  await button(host, 'Save access').click();
  await notice(host, 'Access for Northwatch updated on Kaxa.');
  await expect(button(host, /Northwatch.*Local ally/)).toBeVisible();
  await frame(host, proof, '12-local-ally');
  await button(host, 'Ports and services').click();
  await choose(field(host, 'Landing policy'), /Friends/);
  await choose(field(host, 'Owner reserve'), '2');
  await choose(field(host, 'Ally reserve'), '1');
  await expect(button(host, 'Save port')).toBeDisabled();
  await expect(host.getByText('The two reserves exceed this port’s 2 docks.')).toBeVisible();
  await choose(field(host, 'Owner reserve'), '1');
  await type(host.getByRole('spinbutton', { name: /Stay in game hours/ }), '48');
  await button(host, 'Save port').click();
  await notice(host, 'Landing policy saved.');
  await frame(host, proof, '13-allied-berth');
  await toggle(/Allied parking/).click();
  await toggle(/Allied garrison/).click();
  await choose(host.getByRole('combobox', { name: /Workshop repairs/ }), 'My ships and allies');
  await button(host, 'Save guest services').click();
  await notice(host, 'Guest services updated.');
  await button(host, 'Accept guests').click();
  await notice(host, 'Warehouse opted in');
  await expect(read(host, 'Accepts allied vehicles')).toBeVisible();
  await frame(host, proof, '14-guest-warehouse');
  await button(host, 'Gate passes').click();
  await expect(read(host, 'No routes to manage')).toBeVisible();

  await button(host, 'Visitors').click();
  await choose(visitor, 'Southwatch');
  await toggle(/Blacklist visitor/).click();
  await expect(toggle(/Local ally/)).toBeDisabled();
  await button(host, 'Save access').click();
  await confirm(host, 'Blacklist visitor');
  await expect(button(host, /Southwatch.*Blacklisted/)).toBeVisible();
  await frame(host, proof, '15-blacklist');
  await toggle(/Blacklist visitor/).click();
  await button(host, 'Save access').click();
  await expect(button(host, /Southwatch.*Visitor/)).toBeVisible();
  await choose(visitor, 'Northwatch');
  await expect(toggle(/Local ally/)).toBeChecked();
  await expect(toggle(/Combat landing clearance/)).toBeChecked();
}



async function found(host: Page, north: Page, south: Page, proof: TestInfo) {
  await view(host, 'Factions');
  await expect(button(dock(host), 'Factions')).toHaveAttribute('aria-current', 'page');
  const promise = 'We guarantee the safe passage of freight between our worlds.';
  const words = host.getByPlaceholder('What do those who fly your banner promise?');
  await type(host.getByPlaceholder('Faction name'), charter);
  await type(host.getByPlaceholder('TAG'), 'ARK');
  await read(host, 'Orbit').click();
  await expect(host.getByRole('radio', { name: 'Orbit' })).toBeChecked();
  await type(words, promise);
  await frame(host, proof, '16-charter-draft');
  await button(host, 'Create draft').click();
  await notice(host, 'Charter drafted.');
  await expect(button(host, 'Ratify charter')).toBeDisabled();
  await invite(host, 'Northwatch', 'founder');
  await invite(host, 'Southwatch', 'founder');
  await frame(host, proof, '17-founding-invitations');

  await north.bringToFront();
  await open(north, 'Factions');
  await expect(read(north, promise)).toBeVisible();
  await button(north, 'Sign charter').click();
  await confirm(north, 'Sign charter');
  await notice(north, 'Founding signature recorded.');
  await expect(button(north, 'Ratify charter')).toHaveCount(0);
  await expect(button(north, 'Withdraw signature')).toBeVisible();
  await frame(north, proof, '18-first-signature');

  await south.bringToFront();
  await open(south, 'Factions');
  await button(south, 'Decline').click();
  await notice(south, 'Invitation declined.');
  await refresh(host);
  await expect(read(host, '2/3 signatures')).toBeVisible();
  await expect(button(host, 'Ratify charter')).toBeDisabled();
  await invite(host, 'Southwatch', 'founder');
  await refresh(south);
  await button(south, 'Sign charter').click();
  await confirm(south, 'Sign charter');
  await notice(south, 'Founding signature recorded.');

  await refresh(host);
  await expect(read(host, '3/3 signatures')).toBeVisible();
  await button(host, 'Ratify charter').click();
  const dialog = host.getByRole('dialog');
  await expect(dialog.getByRole('checkbox', { name: 'I confirm this choice' })).not.toBeChecked();
  await expect(button(dialog, 'Ratify charter')).toBeDisabled();
  await frame(host, proof, '19-payment-protection');
  await host.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await button(host, 'Ratify charter').click();
  await confirm(host, 'Ratify charter', charter);
  await notice(host, 'is founded. Your faction channel is open.');
  await expect(button(host, 'Leave faction')).toHaveCount(0);
  await frame(host, proof, '20-ratified-charter');
  await button(host, 'Edit charter').click();
  const terms = promise + ' Our pilots shall shelter every stranded crew.';
  await type(words, terms);
  await button(host, 'Publish changes').click();
  await notice(host, 'Public charter updated.');
  await button(member(host, 'Northwatch'), 'Promote').click();
  await confirm(host, 'Appoint moderator');
  await notice(host, 'Moderator appointed.');
  await expect(member(host, 'Northwatch')).toContainText('Moderator');
  await frame(host, proof, '21-moderation');
  await button(host, 'Faction channel').click();
  await expect(button(dock(host), 'Comms')).toHaveAttribute('aria-current', 'page');
  await say(host, 'The charter is in force. Let all captains know.');

  await refresh(south);
  await expect(read(south, terms)).toBeVisible();
  await expect(button(south, 'Ban')).toHaveCount(0);
  await button(south, 'Faction channel').click();
  await expect(south.getByRole('log')).toContainText('The charter is in force.');
  await say(south, 'Southwatch stands ready.');
  await frame(south, proof, '22-faction-channel');
  await refresh(north);
  await expect(button(member(north, 'Meridian'), 'Ban')).toHaveCount(0);
  await expect(button(north, 'Promote')).toHaveCount(0);
  await button(member(north, 'Southwatch'), 'Ban').click();
  await confirm(north, 'Ban member', 'Southwatch');
  await notice(north, 'Member excluded.');
  await refresh(south);
  await expect(south.getByRole('log')).toHaveCount(0);
  await open(south, 'Factions');
  await expect(south.getByText(/^Retired until/)).toBeVisible();
  await expect(button(south, 'Faction channel')).toHaveCount(0);
  await frame(south, proof, '23-retired-banner');

  await refresh(north);
  await button(member(north, 'Southwatch'), 'Lift ban').click();
  await notice(north, 'Ban lifted.');
  await host.bringToFront();
  await view(host, 'Factions');
  await invite(host, 'Southwatch', 'member');
  await refresh(south);
  await button(south, 'Join faction').click();
  await confirm(south, 'Join faction');
  await notice(south, 'You joined the faction.');
  await button(south, 'Leave faction').click();
  await confirm(south, 'Leave faction', charter);
  await notice(south, 'You left the faction.');
  await refresh(host);
  await expect(member(host, 'Southwatch')).toHaveCount(0);
  await button(member(host, 'Northwatch'), 'Demote').click();
  await confirm(host, 'Demote');
  await notice(host, 'Moderator returned to member.');
}



async function warAndPeace(host: Page, north: Page, proof: TestInfo) {
  await view(host, 'Access');
  await button(host, /War and peace/).click();
  await choose(field(host, 'Direct contact'), 'Northwatch');
  await button(host, 'Declare war').click();
  await confirm(host, 'Declare war', 'Northwatch');
  await notice(host, 'At war with Northwatch.');
  await expect(button(host, 'Offer peace')).toHaveCount(1);
  await button(host, 'Offer peace').click();
  await confirm(host, 'Offer peace');
  await expect(read(host, 'Your peace offer is pending.')).toBeVisible();
  await expect(button(host, 'Accept peace')).toHaveCount(0);
  await frame(host, proof, '24-pending-proposal');

  await north.bringToFront();
  await open(north, 'Comms');
  await say(north, 'We need a promise that the passage stays open.');
  await view(north, 'Access');
  await button(north, /War and peace/).click();
  await button(north, 'Refuse peace').click();
  await notice(north, 'Peace offer closed.');
  await frame(north, proof, '25-refused-peace');
  await refresh(host);
  await expect(button(host, 'Offer peace')).toBeVisible();
  await view(host, 'Signals');
  await button(host, 'Northwatch').click();
  await expect(host.getByRole('log')).toContainText('We need a promise');
  await say(host, 'The passage stays open.');
  await frame(host, proof, '26-talks-during-war');
  await north.bringToFront();
  await button(north, 'Offer peace').click();
  await confirm(north, 'Offer peace');
  await notice(north, 'Peace offered to Meridian.');
  await host.bringToFront();
  await view(host, 'Access');
  await button(host, /War and peace/).click();
  await button(host, 'Accept peace').click();
  await confirm(host, 'Accept peace');
  await notice(host, 'At peace with Northwatch.');
  await refresh(north);
  await expect(read(north, 'You are at peace with all known Sovereigns.')).toBeVisible();
  await expect(button(north, 'Offer peace')).toHaveCount(0);
  await frame(north, proof, '27-peace-restored');
}

async function revisit(host: Page, proof: TestInfo) {
  await host.bringToFront();
  await host.goto('/');
  await open(host, 'Factions');
  await expect(host.getByRole('heading', { name: charter })).toBeVisible();
  await expect(member(host, 'Northwatch')).toContainText('Member');
  await expect(member(host, 'Southwatch')).toHaveCount(0);
  await view(host, 'Access');
  await choose(field(host, 'Visitor'), 'Northwatch');
  await expect(host.getByRole('checkbox', { name: /Local ally/ })).toBeChecked();
  await button(host, 'Ports and services').click();
  await expect(field(host, 'Landing policy')).toHaveValue('friends');
  await expect(field(host, 'Ally reserve')).toHaveValue('1');
  await expect(host.getByRole('spinbutton', { name: /Stay in game hours/ })).toHaveValue('48');
  await expect(read(host, 'Accepts allied vehicles')).toBeVisible();
  await frame(host, proof, '28-persistent-policy');
  await open(host, 'Codex');
  const manual = host.getByRole('dialog', { name: 'Codex' });
  await expect(manual.getByRole('heading', { name: 'Comms & diplomacy' })).toBeVisible();
  await choose(field(host, 'District level'), '3');
  await choose(field(host, 'Diplomatic voices'), '3');
  const allowance = manual.getByRole('status').filter({ hasText: '70' });
  await expect(allowance).toBeVisible();
  await expect(allowance).toContainText('12');
  await frame(host, proof, '29-allowance-calculator');
  await read(host, 'Exact rule & formula').click();
  await expect(manual.getByRole('listitem').filter({ hasText: 'Hail window' })).toContainText('24 real h');
  await frame(host, proof, '30-codex-rules');
  await host.keyboard.press('Escape');
  await expect(manual).toHaveCount(0);
  await expect(button(dock(host), 'Codex')).toBeFocused();
}

test('Three neighbours negotiate a charter, port rights and peace', async ({ page, browser, baseURL }, proof) => {
  test.setTimeout(300_000);
  const controls = { baseURL, reducedMotion: 'reduce' as const };
  const n = await browser.newContext({
    ...controls, viewport: { width: 1280, height: 800 },
    recordVideo: { dir: proof.outputPath('north-video') },
  });
  const s = await browser.newContext({
    ...controls, viewport: { width: 1440, height: 900 },
    recordVideo: { dir: proof.outputPath('south-video') },
  });
  try {
    const north = await n.newPage();
    const south = await s.newPage();
    for (const screen of [page, north, south]) {
      screen.setDefaultTimeout(15_000);
      screen.on('pageerror', (error) => console.error(error.message));
    }
    await test.step('Discover contacts and compare private transcripts', () => meet(page, north, south, proof));
    await test.step('Convene and close the mediation table', () => convene(page, north, south, proof));
    await test.step('Offer, revoke and deliver intelligence', () => exchangeCharts(page, north, south, proof));
    await test.step('Allocate berths and guest services', () => access(page, proof));
    await test.step('Sign, ratify and moderate a charter', () => found(page, north, south, proof));
    await test.step('Negotiate a ceasefire', () => warAndPeace(page, north, proof));
    await test.step('Revisit both persistent rules and the manual', () => revisit(page, proof));
  } catch (reason) {
    for (const [prefix, context] of [['north', n], ['south', s]] as const) {
      const current = context.pages()[0];
      if (current) await frame(current, proof, `last-${prefix}`).catch(() => undefined);
    }
    throw reason;
  } finally {
    await n.close();
    await s.close();
  }
});
