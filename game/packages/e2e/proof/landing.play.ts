/** @verifies docs/BACKLOG.md#O4-21 | docs/COMBAT.md §29.2 | docs/DESIGN_SYSTEM_APP.md §14.135 | docs/MANUAL_PLAN.md §10.118 */
/** conquest occupation, fresh per run. The attacker has no receipts at Rysh.
 * The actual empty site must not be promised safe, even at confirmation. */
import { test, expect } from '@playwright/test';
import { board, order, reach, screen, secondBridge, sight, t } from './conquestBridge';
import { collectClipping } from '../tests/clipping';

test.use(screen);
test('Review the unknown approach, commit and withdraw on two bridges', async ({page,browser}, info) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  const captain = await board(page, info, 'combat-1288', errors);
  const founder = await secondBridge(browser, info, 'atlas-30476766', errors);
  try {
    const deck = await sight(captain, 'Comet Watch');
    await captain.press(captain.button(t(/^(Ground|Surface)/, /^(Sol|Surface)/), deck).first());
    const unknown = t('Incoming fire unknown', 'Tirs possibles inconnus');
    await expect(deck).toContainText(unknown);
    await expect(deck).toContainText(t('turn back', 'demi-tour'));
    const action = t('Force landing','Atterrissage forcé');
    await reach(captain, captain.button(action));
    const dialog = page.getByRole('dialog', {name:action, exact:true});
    await expect(dialog).toContainText(unknown);
    await expect(dialog).toContainText(t('all cargo','toute la cargaison'));
    expect(await dialog.evaluate(collectClipping)).toEqual([]);
    await captain.shot('review');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await order(captain, action, 'commit');
    await captain.press(captain.button(t(/^Reports/, /^Rapports/), deck));
    await founder.press(founder.button(t('Defense','Défense'), founder.nav));
    const warning = founder.page.locator('.def-banner[data-risk]');
    await expect(warning).toContainText('Rysh', {timeout:20_000});
    await founder.shot('warned');
    await order(captain, t('Withdraw order','Annuler l’ordre'), 'withdraw');
    await expect(warning).toHaveCount(0,{timeout:30_000});
    await expect(founder.nav.getByRole('button',{name:/Rysh/})).toBeVisible();
    await founder.shot('retained');
    expect(errors).toEqual([]);
  } finally {
    await founder.page.context().close();
  }
});
