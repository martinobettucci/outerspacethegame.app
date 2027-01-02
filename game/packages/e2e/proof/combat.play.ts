/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–O6.3 | docs/DAT.md §14 */
/** @verifies docs/BACKLOG.md#O4 | docs/COMBAT.md §7/§8 | docs/OVERHAUL.md §O6.1/§O6.2 | docs/MANUAL_PLAN.md §6 */
/** @verifies docs/BACKLOG.md#O1-80 | docs/DESIGN_SYSTEM_APP.md §14.137 */
import { expect, test } from '@playwright/test';
import { confirmSpend } from './confirmUnlock';

const compact=process.env.ATG_SMALL_VIEW==='1';
test.use({viewport:compact?{width:1280,height:800}:{width:1600,height:900},contextOptions:{reducedMotion:compact?'reduce':'no-preference'}});

/** Isolated local career. The only entry point here is the public home
 * screen. All actions use visible controls or ordinary keyboard input. */
test('Battalion takes command at Velix and follows a real engagement', async ({ page }, testInfo) => {
  test.setTimeout(210_000);
  const failures:string[]=[];
  let boarding=false,refusals=0;
  page.on('pageerror',error=>failures.push(error.message));
  page.on('console',message=>{
    if(boarding&&message.type()==='error'&&message.text().includes('409 (Conflict)')){
      refusals++;return;
    }
    if(message.type()==='error'&&!message.text().includes('401 (Unauthorized)'))failures.push(message.text());
  });
  const shot = (name: string) => page.screenshot({ path: testInfo.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92 });
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const defense = page.getByRole('region', { name: 'Defense', exact: true });
  const orderDialog = page.getByRole('dialog', { name: /^(Board|Engage)$/ });
  const camera = page.getByRole('img', { name: 'Encounter camera' });
  const focus = page.getByRole('button', { name: /Watchkeeper of the Eastern Approach/ });
  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).click();
  await page.keyboard.type('combat-1288@atg.local');
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Password', { exact: true })).toBeFocused();
  await page.keyboard.type('OrbitStage-47');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Battalion', { exact: true })).toBeVisible();
  await button('Defense').click();
  await expect(defense).toBeVisible();
  await expect(focus).toBeVisible();
  await focus.click();
  await expect(page.getByRole('heading', { name: 'First hauler' })).toBeVisible();
  await page.getByLabel('Founder shield', { exact: true }).click();
  await expect(defense.getByText(/per UTC day/)).toBeVisible();
  await shot('01-founding-pocket');
  await page.getByLabel('Founder shield', { exact: true }).click();
  await expect(button('Encounter')).toHaveAttribute('aria-pressed', 'true');
  await camera.click();
  await expect(camera).toBeFocused();
  await page.keyboard.press('q');
  await page.keyboard.press('PageUp');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('=');
  await shot('01a-encounter-camera');
  await page.keyboard.press('Home');
  await button('Expand encounter').click();
  await expect(page.getByRole('dialog', { name: 'Encounter', exact: true })).toBeVisible();
  if(compact){
    await expect(button('Play animation')).toBeVisible();
    await button('Play animation').click();
    await page.waitForTimeout(380);
  }
  await button('Pause animation').click();
  await expect(button('Play animation')).toBeVisible();
  await shot('01b-encounter-wide');
  await button('Play animation').click();
  await page.keyboard.press('Escape');
  await expect(button('Expand encounter')).toBeFocused();
  if(compact){
    // The key chose full motion for the whole game: the rest of the journey goes back to the device.
    await button('Bridge settings').click();
    const follow=page.getByRole('radio',{name:'Follow the device',exact:true});
    await follow.click();
    await expect(follow).toBeChecked();
    await button('Close').click();
    await expect(page.locator('html')).toHaveAttribute('data-motion','reduce');
  }

  await button('Orders').click();
  const hold = button('Hold fire');
  await hold.click();
  await button('Highest attack').click();
  await button('Apply orders').click();
  await expect(defense.getByText('Standing orders saved.')).toBeVisible();
  await button('Refresh defense').click();
  await button('Contacts').click();
  await button('Scope').click();
  await button('Orders').click();
  await expect(hold).toHaveAttribute('aria-pressed', 'true');
  await expect(button('Highest attack')).toHaveAttribute('aria-pressed', 'true');
  await shot('02-ship-orders');
  await button('Scope').click();

  // At close range the carrier is still crewed and fueled. The refusal
  // is authoritative and leaves the founding shield intact.
  await button('Board').click();
  await expect(orderDialog).toBeVisible();
  boarding=true;
  await orderDialog.getByRole('button', { name: 'Confirm order' }).click();
  await expect(defense.getByRole('alert')).toContainText('crewed and fueled');
  await expect(page.getByLabel('Founder shield', { exact: true })).toBeVisible();
  await expect.poll(()=>refusals).toBe(1);
  boarding=false;
  await shot('03-boarding-refused');
  await button('Dismiss').click();

  await button('Garrison').click();
  const garrison = page.getByRole('region', { name: 'Surface command' });
  await expect(garrison.getByRole('heading', { name: 'Velix' })).toBeVisible();
  await garrison.getByRole('button', { name: /Light turret.*In reserve/i }).click();
  await camera.click();
  await page.keyboard.press('e');
  await page.keyboard.press('PageUp');
  await shot('04-reserve');
  await page.getByRole('button', { name: /^Deploy ·/ }).click();
  await expect(defense.getByText('Deployment order recorded.')).toBeVisible();
  await expect(garrison.getByText('Deploying', { exact: true })).toBeVisible();
  await button('Production').click();
  await garrison.getByRole('button', { name: /Light turret/i }).click();
  const assembly = page.getByRole('region', { name: 'Assembly' });
  await assembly.getByRole('button', { name: 'Light turret · L2' }).click();
  await expect(assembly.getByText(/Raise the district level/)).toBeVisible();
  await expect(assembly.getByRole('button', { name: 'Queue unit' })).toBeDisabled();
  await shot('05-district-limit');
  await assembly.getByRole('button', { name: 'Light turret · L1' }).click();
  await assembly.getByRole('button', { name: 'Queue unit' }).click();
  await confirmSpend(page);
  await expect(defense.getByText('Unit added to the production line.')).toBeVisible();
  await expect(garrison.getByRole('timer', { name: /Delivery/ })).toBeVisible();
  await shot('06-paid-queue');
  await button('Reserves').click();
  await expect(garrison.getByText('Powered', { exact: true })).toHaveCount(2, { timeout: 30_000 });
  await camera.click();
  await page.keyboard.press('q');
  await shot('07-powered');

  await button('Contacts').click();
  await expect(focus).toBeVisible();
  await button('Encounter').click();
  await expect(camera).toBeVisible();
  await button('Engage').click();
  await expect(orderDialog).toContainText('Vanguard');
  await expect(orderDialog.getByRole('button', { name: 'Dismiss' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(orderDialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await shot('08-confirm-keyboard');
  await page.keyboard.press('Escape');
  await expect(orderDialog).toBeHidden();
  await expect(button('Engage')).toBeFocused();
  await page.keyboard.press('Enter');
  await orderDialog.getByRole('button', { name: 'Confirm order' }).click();
  await expect(defense.getByText(/Engagement ordered/)).toBeVisible();
  await expect(page.getByLabel('Shield forfeited', { exact: true })).toBeVisible();
  await shot('09-intercept');
  await button('Reports').click();
  await page.getByRole('region', { name: 'Report history' }).getByRole('button', { name: /Volley 1\b/ }).click({ timeout: 18_000 });
  const impact = page.getByRole('region', { name: 'Event detail' });
  await expect(impact.getByRole('table', { name: 'Damage report' })).toBeVisible();
  await expect(impact.getByRole('cell', { name: 'First hauler', exact:true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Report history' }).getByRole('button', { name: /Contact ended/ }))
    .toBeVisible({ timeout: 22_000 });
  await expect(camera).toBeVisible();
  await button('Replay salvo').click();
  await shot('10-first-salvo');
  await button('Expand encounter').click();
  await button('Replay salvo').click();
  await expect(page.getByText('Salvo replay', { exact: true })).toBeVisible();
  const bounds=(await camera.boundingBox())!;
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x+bounds.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  expect(bounds.y+bounds.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  await shot('10a-replay');
  await page.waitForTimeout(560);
  await shot('10b-arc');
  await page.waitForTimeout(240);
  await shot('10c-impact');
  await page.waitForTimeout(410);
  await shot('10d-fragments');
  await page.keyboard.press('Escape');

  await button('Codex').click();
  const codex = page.getByRole('dialog', { name: 'Codex' });
  await expect(codex.getByRole('heading', { name: 'Defense & conquest' })).toBeVisible();
  await shot('11-defense-codex');
  await page.keyboard.press('Escape');
  await expect(button('Codex')).toBeFocused();
  await button('Galaxy').click();
  await button('Defense').click();
  await focus.click();
  await button('Orders').click();
  await expect(hold).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('Shield forfeited', { exact: true })).toBeVisible();
  await shot('12-orders-persist');
  expect(failures).toEqual([]);
});
