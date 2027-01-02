/** @spec docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §14 */
/** @verifies docs/BACKLOG.md#O1-55 | docs/BOURSE.md §9 | docs/BROADCAST.md §§7.2/7.4 | docs/DESIGN_SYSTEM_APP.md §14.21 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O3-2 | docs/BACKLOG.md#O6-32 | docs/BOURSE.md §§1–6/9/10 | docs/BROADCAST.md §7 | docs/AUDIO_PLAN.md §11 | docs/DESIGN_SYSTEM_APP.md §14.21 | docs/MANUAL_PLAN.md §5 | docs/OVERHAUL.md §O6.32 */
/** @spec docs/BACKLOG.md#O3-4 | docs/BOURSE.md §§2–5/10/11 | docs/DAT.md §14.31 | docs/SCHEMA.md §087 | docs/BALANCE_LOG.md Round 26 | docs/MANUAL_PLAN.md §10.30 */
/** @spec docs/BACKLOG.md#O3-2f | docs/BOURSE.md §§5/12 | docs/DAT.md §14.31 | docs/DESIGN_SYSTEM_APP.md §14.52 | docs/ANIMATION.md §7 | docs/MANUAL_PLAN.md §10.30 */
/** @verifies docs/BACKLOG.md#O3-2 | docs/BACKLOG.md#O6-32 | docs/BOURSE.md §§1–6/9/10 | docs/BROADCAST.md §7 | docs/AUDIO_PLAN.md §11 | docs/DESIGN_SYSTEM_APP.md §14.21 | docs/MANUAL_PLAN.md §5 | docs/OVERHAUL.md §O6.32 */
/** @verifies docs/BACKLOG.md#O3-4 | docs/BOURSE.md §§2–5/10/11 | docs/DAT.md §14.31 | docs/SCHEMA.md §087 | docs/BALANCE_LOG.md Round 26 | docs/MANUAL_PLAN.md §10.30 */
/** @verifies docs/BACKLOG.md#O3-2f | docs/BOURSE.md §§5/12 | docs/DAT.md §14.31 | docs/DESIGN_SYSTEM_APP.md §14.52 | docs/ANIMATION.md §7 | docs/MANUAL_PLAN.md §10.30 */
/** @spec docs/BACKLOG.md#O1-37 | docs/AUDIO_PLAN.md §§10/11 | docs/AUDIO_TAKES.md | docs/BROADCAST.md §7 */
/** @verifies docs/BACKLOG.md#O1-37 | docs/AUDIO_PLAN.md §§10/11 | docs/AUDIO_TAKES.md | docs/BROADCAST.md §7 */
import { expect, type Page, type Locator, type TestInfo } from '@playwright/test';
import type { Recording } from './studio';
type Scope = Locator | Page;
export const key = (p: Page, s: string) => p.keyboard.press(s);
export const button = (root: Scope, name: string | RegExp) =>
  root.getByRole('button', { name, exact: typeof name === 'string' });
export const tv = (p: Page) => p.getByRole('region', { name: 'Galactic Exchange', exact: true });
export const dialog = (p: Page) => p.getByRole('dialog');
export const tab = (p: Page, name: string) => tv(p).getByRole('tab', { name: new RegExp('^' + name) });
export const shot = (p: Page, proof: TestInfo, frame: string) =>
  p.screenshot({ path: proof.outputPath(frame + '.jpeg'), quality: 92 });
export async function enter(field: Locator, value: string) {
  await field.click();
  await field.press('Control+a');
  await field.pressSequentially(value);
}
export async function aboard(p: Page, address: string) {
  if (p.url() === 'about:blank') await p.goto('/');
  await enter(p.getByLabel('E-mail', { exact: true }), address + '@atg.local');
  await key(p, 'Tab');
  await p.keyboard.type('OrbitStage-47');
  await key(p, 'Enter');
  await expect(p.getByRole('navigation', { name: 'Main', exact: true })).toBeVisible({ timeout: 25_000 });
}
export async function exchangeMic(p: Page, capture: () => Promise<Recording>) {
  await button(p, 'Audio mixer').click();
  for (const bus of ['music', 'ambience', 'machines']) {
    await p.getByTestId('audio-slider-' + bus).click();
    await key(p, 'Home');
  }
  await button(p, 'Audio mixer').click();
  await p.waitForTimeout(2100);
  const ear = await capture();
  await p.waitForTimeout(400);
  const quiet = await ear('standby', 630);
  expect(quiet.peak).toBeLessThan(-65);
  return ear;
}

async function hear(p: Page, label: string, ear: Recording | undefined, action: () => Promise<void>) {
  if (!ear) return action();
  await p.waitForTimeout(930);
  const sample = await ear(label, 1570, action);
  expect(sample.peak, label).toBeGreaterThan(-58);
}
/** Open the Exchange station from the rail or with its letter. */
export async function tune(p: Page, manual = false) {
  if (manual) await button(p.getByRole('navigation', { name: 'Main', exact: true }), /^Exchange/).click();
  else await key(p, 'x');
  await expect(tv(p)).toBeVisible({ timeout: 16000 });
  await expect(tab(p, 'Book')).toBeVisible({ timeout: 16000 });
}
export async function confirm(p: Page, action: string | RegExp, ear?: Recording, label = 'confirmation') {
  const modal = dialog(p);
  await hear(p, label, ear, () => button(modal, action).click());
  await expect(modal.getByRole('status').filter({ hasText: /^Confirmed$/ })).toBeVisible();
  await key(p, 'Escape');
  await expect(modal).toHaveCount(0);
}
export async function hostOpen(p: Page, proof: TestInfo, capture?: () => Promise<Recording>) {
  await aboard(p, 'exchange-176');
  const ear = capture ? await exchangeMic(p, capture) : undefined;
  await tune(p);
  const desk = tv(p);
  const port = button(desk, /Zemi/);
  await expect(port).toBeVisible();
  if (await button(desk, 'Open place').isVisible()) {
    await shot(p, proof, '01-closed');
    await button(desk, 'Open place').click();
    await confirm(p, /^Confirm · Open place/);
  }
  await expect(button(desk, 'Close place')).toBeVisible();
  await expect(port).toContainText('Open');
  await shot(p, proof, '02-antenna');
  return ear;
}
export async function ticket(p: Page, quantity: string, price: string) {
  const desk = tv(p);
  await enter(desk.getByRole('textbox', { name: /^Quantity/ }), quantity);
  await enter(desk.getByRole('textbox', { name: /^(Minimum|Maximum) price/ }), price);
  const depot = desk.getByRole('combobox', { name: /^Depot/ });
  await depot.press('Home');
  await depot.press('ArrowDown');
  await expect(depot).not.toHaveValue('');
  await button(desk, 'Read receipt').click();
  await expect(dialog(p)).toContainText('Locked');
}
