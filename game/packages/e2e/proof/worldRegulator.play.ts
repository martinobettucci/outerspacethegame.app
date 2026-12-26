/** @spec docs/BACKLOG.md#O5-20 | docs/OPTIONAL_SERVICES.md §5.5 | docs/DAT.md §14.108 | docs/DESIGN_SYSTEM_APP.md §14.126 | docs/MANUAL_PLAN.md §10.108 */
/** @verifies docs/BACKLOG.md#O5-20 | docs/OPTIONAL_SERVICES.md §5.5 | docs/DAT.md §14.108 | docs/DESIGN_SYSTEM_APP.md §14.126 | docs/MANUAL_PLAN.md §10.108 */
/**
 * prepareCareer.ts regulator, at TIME_SCALE=3600. Play one title per fresh
 * database, at once: the only sale leaves the window ten game days later.
 */
import { devices, expect, test, type Locator, type Page } from '@playwright/test';
import { collectClipping } from '../tests/clipping';
import { aboard, button, key, shot } from './channelSteps';
import { wheelTo } from './wheelTo';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
test.use(
  process.env.ATG_PHONE_VIEW === '1'
    ? phone
    : { viewport: process.env.ATG_SMALL_VIEW === '1' ? { width: 1152, height: 720 } : { width: 1440, height: 900 } },
);

const EN = {
  room: 'Planetary registry',
  holds: 'What each world holds',
  share: /Deposits\s+(\d+)% of normal/,
  reason: 'more fuel cells per inhabitant than 30 days ago',
};
const FR = {
  room: 'Registre planétaire',
  holds: 'Ce que contient chaque monde',
  share: /Gisements\s+(\d+)\s% de la normale/,
  reason: 'plus de piles par habitant qu’il y a 30 jours',
};
const room = (page: Page, words = EN) => page.getByRole('region', { name: words.room, exact: true });
const content = (page: Page, words = EN) => room(page, words).locator('section').filter({ hasText: words.holds }).last();
const shareIn = async (scope: Locator, pattern: RegExp) => {
  await expect(scope).toContainText(pattern);
  return Number((await scope.innerText()).replace(/\s+/g, ' ').match(pattern)![1]);
};

async function speak(page: Page, lang: 'en' | 'fr') {
  await button(page, lang === 'fr' ? 'Bridge settings' : 'Réglages de passerelle').click();
  await page.getByRole('radio', { name: lang === 'fr' ? 'Français' : 'English', exact: true }).click();
  await key(page, 'Escape');
}
function watch(page: Page) {
  const faults: string[] = [];
  page.on('pageerror', (e) => faults.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) faults.push(m.text());
  });
  return faults;
}

test('A reduced quote tells what the worlds hold, and the title keeps it', async ({ page }, proof) => {
  const faults = watch(page);
  const read = async (name: string) => {
    await page.waitForTimeout(400);
    await shot(page, proof, name);
    expect(await page.locator('body').evaluate(collectClipping)).toEqual([]);
  };
  await aboard(page, 'embassy-1123');
  await page.getByRole('navigation', { name: 'Main', exact: true }).getByRole('button', { name: /^Registry/ }).click();
  await expect(button(room(page), 'Reserve this quote')).toBeVisible();
  await read('01-offer-en');
  const offered = await shareIn(content(page), EN.share);
  expect(offered).toBeGreaterThanOrEqual(50);
  expect(offered).toBeLessThan(100);
  await expect(content(page)).toContainText(EN.reason);
  await wheelTo(content(page).getByRole('row', { name: /Large world/ }));
  await read('02-content-en');

  await speak(page, 'fr');
  expect(await shareIn(content(page, FR), FR.share)).toBe(offered);
  await expect(content(page, FR)).toContainText(FR.reason);
  await wheelTo(content(page, FR).getByRole('row', { name: /Grand monde/ }));
  await read('03-contenu-fr');
  await speak(page, 'en');

  await wheelTo(button(room(page), 'Reserve this quote'));
  await button(room(page), 'Reserve this quote').click();
  const arm = page.getByRole('switch', { name: 'Arm the purchase' });
  await expect(arm).toBeVisible();
  // The reservation reads the last census again. What it wrote is final, and shown before the purchase.
  const share = await shareIn(content(page), EN.share);
  expect(share).toBeLessThan(100);
  const receipt = room(page).locator('.deed-guard__line').filter({ hasText: 'Deposits' });
  await expect(receipt).toContainText(share + '% of normal');
  await wheelTo(receipt);
  await read('04-receipt-en');
  await speak(page, 'fr');
  const recu = room(page, FR).locator('.deed-guard__line').filter({ hasText: 'Gisements' });
  await expect(recu).toContainText(new RegExp(share + '\\s% de la normale'));
  await wheelTo(recu);
  await read('05-recu-fr');
  await speak(page, 'en');
  await wheelTo(arm);
  await arm.focus();
  await key(page, 'Space');
  await expect(arm).toBeChecked();
  await button(page, 'Confirm fictional purchase').click();
  await expect(room(page)).toContainText('Title issued');
  const slip = room(page).locator('.rg-slip');
  await expect(slip).toContainText(`Deposits at delivery: ${share}% of normal`);
  await page.waitForTimeout(2000);
  await read('06-title-en');
  await speak(page, 'fr');
  await expect(room(page, FR).locator('.rg-slip')).toContainText(new RegExp(`Gisements à la livraison : ${share}\\s% de la normale`));
  await read('07-titre-fr');

  await button(room(page, FR), 'Aide du registre').click();
  const regle = page.getByText(/Un devis réservé garde la part qu’il affiche/);
  await wheelTo(regle);
  await read('08-codex-fr');
  await key(page, 'Escape');
  await speak(page, 'en');
  await button(room(page), 'Registry help').click();
  const rule = page.getByText(/A reserved quote keeps the share that it shows/);
  await expect(rule).toContainText('grown by more than 20% over the last 30 game days');
  await wheelTo(rule);
  await read('09-codex-en');
  expect(faults).toEqual([]);
});

test('A reserved quote keeps its share while the offers return to normal', async ({ page }, proof) => {
  const faults = watch(page);
  await aboard(page, 'embassy-1123');
  await key(page, 'r');
  await wheelTo(button(room(page), 'Reserve this quote'));
  await button(room(page), 'Reserve this quote').click();
  await expect(page.getByRole('switch', { name: 'Arm the purchase' })).toBeVisible();
  const share = await shareIn(content(page), EN.share);
  expect(share).toBeLessThan(100);
  // Ten game days last four real minutes at this speed.
  await page.waitForTimeout(250_000);
  await button(room(page), 'Refresh registry').click();
  await page.waitForTimeout(1500);
  expect(await shareIn(content(page), EN.share)).toBe(share);
  await wheelTo(content(page).getByRole('row', { name: /Large world/ }));
  await shot(page, proof, '10-reserved-later-en');
  const cancel = room(page).locator('.deed-guard').getByRole('button', { name: 'Cancel', exact: true });
  await wheelTo(cancel);
  await cancel.click();
  await expect(room(page)).toContainText('Docket cancelled.');
  expect(await shareIn(content(page), EN.share)).toBe(100);
  await expect(content(page)).not.toContainText('per inhabitant');
  await wheelTo(content(page).getByRole('row', { name: /Large world/ }));
  await page.waitForTimeout(400);
  await shot(page, proof, '11-whole-en');
  await speak(page, 'fr');
  expect(await shareIn(content(page, FR), FR.share)).toBe(100);
  await wheelTo(content(page, FR).getByRole('row', { name: /Grand monde/ }));
  await page.waitForTimeout(400);
  await shot(page, proof, '12-entier-fr');
  expect(await page.locator('body').evaluate(collectClipping)).toEqual([]);
  expect(faults).toEqual([]);
});
