/** @verifies docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/SCHEMA.md §078/078.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14.2 | docs/DESIGN_SYSTEM_APP.md §14.33.2 | docs/MANUAL_PLAN.md §10.11.2 */
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/SCHEMA.md §078/078.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14.2 | docs/DESIGN_SYSTEM_APP.md §14.33.2 | docs/MANUAL_PLAN.md §10.11.2 */
import { expect, test } from '@playwright/test';
import { bridgeOrders } from './bridgeOrders';
const compact = process.env.ATG_SMALL_VIEW === '1';
test.use({
  viewport: compact ? { width: 1152, height: 720 } : { width: 1366, height: 840 },
  contextOptions: { reducedMotion: compact ? 'reduce' : 'no-preference' },
});
test('Review a two-way supply run, reconnect in flight and close with the slips visible', async ({
  page,
}, info) => {
  const { button, input, pick, key, wait, shot, login, select, open, desk } = bridgeOrders(page, info);
  await login('atlas-30476766@atg.local', 'OrbitStage-47');
  await select(/First hauler/i);
  await open();
  await shot('01-open');
  const field = (label: string) => desk.getByLabel(label, { exact: true });
  await pick(field('To'), 'kepler');
  await pick(field('Good').first(), 'carbon');
  await input(field('Load, t').first(), '3.001');
  await expect(button('Review', desk)).toBeDisabled();
  await shot('02-over');
  await input(field('Load, t').first(), '1');
  await input(field('Reserve, t').first(), '3');
  await shot('03-correct');
  await field('Bring cargo back').click();
  await pick(field('Good').last(), 'water');
  await input(field('Load, t').last(), '0.5');
  await shot('04-return');
  await button('Review', desk).click();
  await wait(850);
  await shot('05-review');
  await expect(desk.getByText('1 T · Carbon', { exact: true })).toBeVisible();
  await expect(desk.getByText('0.5 T · Water', { exact: true })).toBeVisible();
  await key('Escape');
  await expect(field('Load, t').last()).toHaveValue('0.5');
  await expect(desk.locator('.fd-edit')).toBeFocused();
  await button('Review', desk).click();
  await expect(button('Sign programme', desk)).toBeEnabled();
  await key('Escape');
  await expect(desk.locator('.fd-edit')).toBeFocused();
  await key('Escape');
  await expect(button(/Flight programmes/)).toBeFocused();
  await open();
  await expect(button('Stop', desk)).toHaveCount(0);
  await button('Switch to French', desk).click();
  await shot('05-reopen-fr');
  await button('Passer en anglais', page.getByRole('dialog', { name: 'Programmes de vol' })).click();
  await pick(field('To'), 'kepler');
  await pick(field('Good').first(), 'carbon');
  await input(field('Load, t').first(), '1');
  await input(field('Reserve, t').first(), '3');
  await field('Bring cargo back').click();
  await pick(field('Good').last(), 'water');
  await input(field('Load, t').last(), '0.5');
  await button('Review', desk).click();
  await button('Sign programme', desk).click();
  await expect(button('Stop', desk)).toBeVisible();
  await shot('07-signed');
  await key('Escape');
  await expect(button(/Flight programmes/)).toBeFocused();
  await button('Log out').click();
  await expect(button('Enter the Silence')).toBeVisible();
  await login('atlas-30476766@atg.local', 'OrbitStage-47');
  await select(/First hauler/i);
  await open();
  await shot('08-reconnected');
  console.log('STATE1', (await desk.innerText()).slice(0, 970));
  await expect(desk.getByText(/1 completed circuits?|Order suspended/).first()).toBeVisible({
    timeout: 145000,
  });
  await shot('09-receipt');
  console.log('STATE2', (await desk.innerText()).slice(0, 1200));
  await expect(desk.getByText(/^1 completed circuits?$/)).toBeVisible();
  await button('Stop', desk).click();
  await expect(button('Keep programme', desk)).toBeFocused();
  await key('Escape');
  await expect(button('Stop', desk)).toBeFocused();
  await key('Enter');
  await button('Keep programme', desk).click();
  await button('Stop', desk).click();
  await shot('10-confirm');
  await button('Confirm stop', desk).click();
  await expect(desk.getByText(/Programme stopped/)).toBeVisible();
  await expect(desk.locator('.fd-closed summary')).toBeVisible();
  await shot('11-stop');
  await key('Escape');
  await expect(button(/Flight programmes/)).toBeFocused();
});
