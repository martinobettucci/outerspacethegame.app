/** @spec docs/BACKLOG.md#O5-20 | docs/GAME_BOOK.md §19 | docs/DESIGN_GUIDE.md §16 | docs/OPTIONAL_SERVICES.md §5.5 | docs/DAT.md §14.108 | docs/DESIGN_SYSTEM_APP.md §14.126 | docs/MANUAL_PLAN.md §10.108 */
/** @verifies docs/BACKLOG.md#O5-20 | docs/GAME_BOOK.md §19 | docs/DESIGN_GUIDE.md §16 | docs/OPTIONAL_SERVICES.md §5.5 | docs/DAT.md §14.108 | docs/DESIGN_SYSTEM_APP.md §14.126 | docs/MANUAL_PLAN.md §10.108 */
/**
 * prepareCareer.ts regulator, at TIME_SCALE=3600. Play one title per fresh
 * database, at once: the only sale leaves the window ten game days later.
 */
import { devices, expect, test, type Page, type TestInfo } from '@playwright/test';
import { collectClipping } from '../tests/clipping';
import { aboard, button, key, shot } from './channelSteps';
import { wheelTo } from './wheelTo';
import { tabTo } from './tabTo';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
test.use(
  process.env.ATG_PHONE_VIEW === '1'
    ? phone
    : { viewport: process.env.ATG_SMALL_VIEW === '1' ? { width: 1152, height: 720 } : { width: 1440, height: 900 } },
);

const EN = {
  room: 'Planetary registry',
  desk: 'World charter',
  plate: 'Check before buying',
  lowered: /Every deposit of these worlds is lowered to (\d+)% of normal\./,
  slip: (share: number) => new RegExp(`Deposits at delivery: ${share}% of normal`),
};
const FR = {
  room: 'Registre planétaire',
  desk: 'Charte de mondes',
  plate: 'Vérifier avant d’acheter',
  lowered: /Chaque gisement de ces mondes est abaissé à (\d+)\s% de la normale\./,
  slip: (share: number) => new RegExp(`Gisements à la livraison : ${share}\\s% de la normale`),
};
/** A size of world, its deposits or a range of tonnes, in either language. */
const HOLDS =
  /What each world holds|Ce que contient|Small world|Medium world|Large world|Petit monde|Monde moyen|Grand monde|\d\s*T\b|tonnes|deposits per world|gisements par monde/i;

const room = (page: Page, words = EN) => page.getByRole('region', { name: words.room, exact: true });
const desk = (page: Page, words = EN) => room(page, words).getByRole('region', { name: words.desk, exact: true });
const plate = (page: Page, words = EN) => room(page, words).getByRole('region', { name: words.plate, exact: true });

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
const reader = (page: Page, proof: TestInfo) => async (name: string) => {
  await page.waitForTimeout(500);
  await shot(page, proof, name);
  expect(await page.locator('body').evaluate(collectClipping)).toEqual([]);
};
/** The percentage of the one sentence on the screen. */
async function lowered(page: Page, words = EN) {
  const sentence = room(page, words).getByText(words.lowered);
  await expect(sentence).toHaveCount(1);
  return Number((await sentence.innerText()).replace(/\s+/g, ' ').match(words.lowered)![1]);
}
/** The offer and the docket give no figure of a world, and keep the odds of each grade. */
async function nothingOfTheWorld(page: Page, words = EN) {
  await expect(desk(page, words)).not.toContainText(HOLDS);
  await expect(desk(page, words).getByRole('table')).toHaveCount(1);
  await expect(desk(page, words).getByRole('meter')).toHaveCount(6);
}
const odds = async (page: Page) =>
  (await desk(page).getByRole('table').locator('tbody tr').allInnerTexts()).map((row) => row.replace(/\s+/g, ' ').trim());

test('A lowered offer says the price, the odds and one sentence, and the title keeps the percentage', async ({ page }, proof) => {
  const faults = watch(page);
  const read = reader(page, proof);
  await aboard(page, 'embassy-1123');
  await page.getByRole('navigation', { name: 'Main', exact: true }).getByRole('button', { name: /^Registry/ }).click();
  await expect(button(room(page), 'Reserve this quote')).toBeVisible();
  const offered = await lowered(page);
  expect(offered).toBeGreaterThanOrEqual(50);
  expect(offered).toBeLessThan(100);
  await nothingOfTheWorld(page);
  await wheelTo(desk(page).getByText(EN.lowered));
  await read('01-offer-en');
  expect(await odds(page)).toEqual(
    ['A 3.00% 3.00%', 'B 6.00% 6.00%', 'C 10.00% 10.00%', 'D 16.00% 16.00%', 'E 25.00% 25.00%', 'F 40.00% 40.00%'],
  );
  await wheelTo(desk(page).getByRole('table').getByRole('row').last());
  await read('02-odds-en');

  // The odds are those of the minimum grade that is chosen.
  const floor = desk(page).getByRole('radio', { name: 'C, B or A' });
  await wheelTo(floor);
  await floor.click();
  await expect(desk(page).getByRole('table')).toContainText('91.00%');
  await nothingOfTheWorld(page);
  await wheelTo(desk(page).getByRole('table').getByRole('row').last());
  await read('03-odds-minimum-en');
  const any = desk(page).getByRole('radio', { name: 'Any grade' });
  await wheelTo(any);
  await any.click();
  await expect(desk(page).getByRole('table')).not.toContainText('91.00%');

  await speak(page, 'fr');
  expect(await lowered(page, FR)).toBe(offered);
  await nothingOfTheWorld(page, FR);
  await wheelTo(desk(page, FR).getByText(FR.lowered));
  await read('04-offre-fr');
  await wheelTo(desk(page, FR).getByRole('table').getByRole('row').last());
  await read('05-probabilites-fr');
  await speak(page, 'en');

  await wheelTo(button(room(page), 'Reserve this quote'));
  await button(room(page), 'Reserve this quote').click();
  const arm = page.getByRole('switch', { name: 'Arm the purchase' });
  await expect(arm).toBeVisible();
  // The reservation reads the last census again. What it wrote is said beside the switch, once.
  const share = await lowered(page);
  expect(share).toBeLessThan(100);
  await expect(plate(page)).toContainText(EN.lowered);
  await expect(arm).toHaveAccessibleDescription(EN.lowered);
  await nothingOfTheWorld(page);
  await expect(plate(page)).not.toContainText(HOLDS);
  await wheelTo(plate(page).getByText(EN.lowered));
  await read('06-docket-en');
  await speak(page, 'fr');
  expect(await lowered(page, FR)).toBe(share);
  await expect(plate(page, FR)).toContainText(FR.lowered);
  await nothingOfTheWorld(page, FR);
  await wheelTo(plate(page, FR).getByText(FR.lowered));
  await read('07-recu-fr');
  await speak(page, 'en');
  await wheelTo(arm);
  await tabTo(arm);
  await key(page, 'Space');
  await expect(arm).toBeChecked();
  await read('08-armed-en');
  await wheelTo(button(page, 'Confirm fictional purchase'));
  await button(page, 'Confirm fictional purchase').click();
  await expect(room(page)).toContainText('Title issued');
  const slip = room(page).locator('.rg-slip');
  await expect(slip).toContainText(EN.slip(share));
  await page.waitForTimeout(2000);
  await read('09-title-en');
  await speak(page, 'fr');
  await expect(room(page, FR).locator('.rg-slip')).toContainText(FR.slip(share));
  await read('10-titre-fr');

  await button(room(page, FR), 'Aide du registre').click();
  const regle = page.getByText(/Un achat est un tirage, jamais un choix/);
  await wheelTo(regle);
  await expect(page.getByText(/L’offre et le reçu donnent alors la part en une phrase/)).toBeVisible();
  await read('11-codex-fr');
  await key(page, 'Escape');
  await speak(page, 'en');
  await button(room(page), 'Registry help').click();
  const rule = page.getByText(/A purchase is a draw, never a choice/);
  await wheelTo(rule);
  await expect(page.getByText(/A reserved quote keeps its percentage/)).toContainText(
    'grown by more than 20% over the last 30 game days',
  );
  await read('12-codex-en');
  expect(faults).toEqual([]);
});

test('A docket keeps its percentage, then the whole offers say nothing of deposits', async ({ page }, proof) => {
  test.setTimeout(600_000);
  const faults = watch(page);
  const read = reader(page, proof);
  await aboard(page, 'embassy-1123');
  await key(page, 'r');
  await wheelTo(button(room(page), 'Reserve this quote'));
  await button(room(page), 'Reserve this quote').click();
  const arm = page.getByRole('switch', { name: 'Arm the purchase' });
  await expect(arm).toBeVisible();
  const share = await lowered(page);
  expect(share).toBeLessThan(100);
  // Ten game days last four real minutes at this speed.
  await page.waitForTimeout(250_000);
  await button(room(page), 'Refresh registry').click();
  await page.waitForTimeout(1500);
  expect(await lowered(page)).toBe(share);
  await wheelTo(plate(page).getByText(EN.lowered));
  await read('13-kept-en');
  const cancel = plate(page).getByRole('button', { name: 'Cancel', exact: true });
  await wheelTo(cancel);
  await cancel.click();
  await expect(room(page)).toContainText('Docket cancelled.');

  const silent = async (words: typeof EN) => {
    await expect(desk(page, words)).not.toContainText(/deposit|gisement/i);
    await nothingOfTheWorld(page, words);
  };
  await silent(EN);
  await wheelTo(desk(page).getByText('Simulated total'));
  await read('14-whole-offer-en');
  await speak(page, 'fr');
  await silent(FR);
  await wheelTo(desk(page, FR).getByText('Total simulé'));
  await read('15-offre-entiere-fr');
  await speak(page, 'en');

  await wheelTo(button(room(page), 'Reserve this quote'));
  await button(room(page), 'Reserve this quote').click();
  await expect(arm).toBeVisible();
  await silent(EN);
  await expect(plate(page)).not.toContainText(/deposit/i);
  await wheelTo(arm);
  await read('16-whole-docket-en');
  await speak(page, 'fr');
  await silent(FR);
  await expect(plate(page, FR)).not.toContainText(/gisement/i);
  await wheelTo(page.getByRole('switch', { name: 'Armer l’achat' }));
  await read('17-recu-entier-fr');
  await speak(page, 'en');
  await wheelTo(arm);
  await tabTo(arm);
  await key(page, 'Space');
  await expect(arm).toBeChecked();
  await wheelTo(button(page, 'Confirm fictional purchase'));
  await button(page, 'Confirm fictional purchase').click();
  await expect(room(page)).toContainText('Title issued');
  await expect(room(page).locator('.rg-slip')).toContainText(EN.slip(100));
  await page.waitForTimeout(2000);
  await read('18-whole-title-en');
  await speak(page, 'fr');
  await expect(room(page, FR).locator('.rg-slip')).toContainText(FR.slip(100));
  await read('19-titre-entier-fr');
  expect(faults).toEqual([]);
});
