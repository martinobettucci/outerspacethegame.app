/** @spec docs/BACKLOG.md#O1-108 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-108 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-77 | docs/DESIGN_SYSTEM_APP.md §14.129 | docs/MANUAL_PLAN.md §10.111 */
/** @verifies docs/BACKLOG.md#O1-77 | docs/DAT.md §14.111 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.5, 14.129 | docs/MANUAL_PLAN.md §§5/10.111 */
/**
 * The owner of a developed colony opens its statistics, reads what makes and what
 * uses each resource, goes through the four tabs, then finds the same figures in
 * the supplies of the colony panel. From the home page, with the mouse, the wheel
 * and the keyboard only, or a finger on a phone. Both languages, three screens.
 * Career: "damage battery", at the same TIME_SCALE.
 */
import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import { aboard } from './channelSteps';
import { LANGUAGES, VIEWS, wheelIn } from './views';
import { readTabs } from './statsTabs';
import { tabTo } from './tabTo';
import { wheelTo } from './wheelTo';

const WORDS = {
  en: { planets: 'Planets', stats: 'Planet stats', tabs: ['Population', 'Work', 'Industry', 'Resources'], monitor: 'Stock inspection',
    chapter: 'Efficiency & employment', passage: /^Some goods leave in one payment a day/ },
  fr: { planets: 'Planètes', stats: 'Bilan planétaire', tabs: ['Population', 'Travail', 'Industrie', 'Ressources'], monitor: 'Inspection des stocks',
    chapter: 'Salle des opérations', passage: /^Certains biens partent en un seul paiement/ },
} as const;

/** The printed figure, as a captain adds it up: kilograms or tonnes. */
const adder = (lang: (typeof LANGUAGES)[number]) => (text: string) => {
  const [, sign, digits, unit] = /([-−+]?)([\d\s.,]+)(kg|T)/.exec(text)!;
  const value = Number(lang === 'fr' ? digits!.replace(/\s/g, '').replace(',', '.') : digits!.replace(/[\s,]/g, ''));
  return (/[-−]/.test(sign!) ? -1 : 1) * (unit === 'kg' ? value / 1000 : value);
};

async function read(page: Page, info: TestInfo, view: string, lang: (typeof LANGUAGES)[number]) {
  const words = WORDS[lang], tonnes = adder(lang), finger = view === 'phone';
  const press = (item: Locator) => (finger ? item.tap() : item.click());
  const shot = async (name: string) => {
    await page.waitForTimeout(500);
    await page.screenshot({ path: info.outputPath(`${view}-${lang}-${name}.jpeg`), type: 'jpeg', quality: 90 });
  };
  const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
  if (lang === 'fr') {
    await press(page.getByRole('button', { name: 'Bridge settings' }));
    await press(page.getByRole('radio', { name: 'Français', exact: true }));
    await expect(nav).toHaveAccessibleName('Navigation principale');
    await page.keyboard.press('Escape');
  }
  await press(nav.getByRole('group', { name: words.planets, exact: true }).getByRole('button', { name: /Velix/ }));
  const open = page.getByRole('button', { name: words.stats });
  await expect(open).toBeVisible({ timeout: 60_000 });
  await press(open);
  const stats = page.getByRole('dialog', { name: words.stats }), glass = stats.locator('.hw-window__glass');
  const tabs = stats.getByRole('tab');
  await expect(tabs).toHaveText(words.tabs.map((name) => new RegExp(name)));
  await expect(tabs.last()).toHaveAttribute('aria-selected', 'true');

  // The first resources are in sight before any scroll, those that lose the most ahead.
  const rows = stats.locator('.ledger-row');
  await expect(rows.first()).toBeInViewport({ ratio: 0.99 });
  await shot('1-opening');
  const count = await rows.count();
  expect(count).toBeGreaterThan(3);
  const net: number[] = [];
  for (let i = 0; i < count; i++) {
    const [, made, used, balance] = (await rows.nth(i).locator('.ledger-figure b').allTextContents()).map(tonnes);
    expect(Math.abs(made! - used! - balance!), await rows.nth(i).innerText()).toBeLessThan(0.0006);
    net.push(balance!);
  }
  expect(net).toEqual([...net].sort((a, b) => a - b));

  // Open every resource in turn: its lines add up to the figures of the row.
  for (let i = 0; i < count; i++) {
    const row = rows.nth(i);
    await wheelIn(glass, row);
    if (i === 1 && !finger) { await tabTo(row); await page.keyboard.press('Enter'); } else await press(row);
    await expect(row).toHaveAttribute('aria-expanded', 'true');
    const detail = stats.getByTestId('resource-breakdown');
    await expect(detail).toHaveCount(1);
    const [, made, used] = (await row.locator('.ledger-figure b').allTextContents()).map(tonnes);
    const sides = detail.locator('.ledger-side');
    for (const [side, total] of [[0, made!], [1, used!]] as const) {
      const lines = (await sides.nth(side).locator('li > strong').allTextContents()).filter((text) => !text.startsWith('<')).map(tonnes);
      expect(Math.abs(lines.reduce((sum, n) => sum + n, 0) - total), await row.innerText()).toBeLessThan(0.0006);
    }
    await expect(detail.locator('[data-source="other"]')).toHaveCount(0);
    // A need of the residents, a payment made once a day, a building that is stopped.
    const id = await stats.locator('.ledger-rows > li').nth(i).getAttribute('data-resource');
    if (['water', 'fuel_cells', 'ore'].includes(id!)) {
      await wheelIn(glass, detail.locator('li').last());
      await shot(`2-open-${id}`);
    }
    await wheelIn(glass, row);
    await press(row);
    await expect(row).toHaveAttribute('aria-expanded', 'false');
  }
  await wheelIn(glass, stats.locator('.ledger-still li').first());
  await expect(tabs.last()).toBeInViewport({ ratio: 0.99 });
  await shot('3-still');

  // One stop for the Tab key: the arrows move and open.
  await tabTo(tabs.last());
  await page.keyboard.press('ArrowRight');
  await expect(tabs.first()).toBeFocused();
  // Opened from far down the page, a tab still starts at its first line.
  await expect(stats.getByTestId('residents')).toBeVisible();
  await expect(stats.locator('.residents-total')).toBeInViewport({ ratio: 0.99 });
  await expect(rows.first()).toBeHidden();
  await shot('4-population');
  await page.keyboard.press('ArrowRight');
  await expect(stats.getByTestId('work-adults')).toBeVisible();
  await shot('5-work');
  await page.keyboard.press('ArrowRight');
  await expect(stats.getByTestId('industry').locator('[data-site]').first()).toBeVisible();
  await shot('6-industry');
  await page.keyboard.press('End');
  await expect(tabs.last()).toBeFocused();
  await readTabs(stats, press, shot);
  await press(tabs.last());
  await expect(rows.first()).toBeVisible();
  const side = await stats.evaluate((node) => [...node.querySelectorAll('.hw-window__glass, .ledger-row, .ledger-breakdown')].filter((n) => n.scrollWidth > n.clientWidth + 1).length);
  expect(side, 'nothing overflows sideways').toBe(0);
  const first = await rows.first().evaluate((node) => ({ id: node.closest('li')!.dataset.resource, made: [...node.querySelectorAll('.ledger-figure b')].map((b) => b.textContent!.trim()) }));
  await page.keyboard.press('Escape');
  await expect(stats).toBeHidden();

  // Supplies: the same reading behind the key of the resource.
  const cell = page.locator(`.cmd-resource-cell[data-resource="${first.id}"]`);
  await wheelIn(page.locator('.planet-inspector'), cell);
  await shot('6-supplies');
  await press(cell);
  const viewer = page.getByRole('dialog', { name: words.monitor });
  await expect(viewer.getByTestId('resource-breakdown')).toBeVisible({ timeout: 30_000 });
  const figures = await viewer.locator('.sample-readings dd').allTextContents();
  expect(figures[2]!.trim()).toBe(first.made[1]);
  expect(figures[3]!.trim()).toBe(first.made[2]);
  await page.waitForTimeout(900);
  await shot('7-monitor');
  await wheelTo(viewer.getByTestId('resource-breakdown').locator('li').last());
  await shot('8-monitor-lines');
  await page.keyboard.press('Escape');
  await expect(viewer).toBeHidden();

  // The Codex explains the same rows.
  await press(nav.getByRole('button', { name: 'Codex' }));
  const reader = page.getByRole('dialog', { name: 'Codex' });
  await press(reader.getByRole('button', { name: words.chapter }));
  const passage = reader.getByText(words.passage);
  await expect(passage).toContainText('200 kg');
  await expect(async () => {
    const box = (await passage.boundingBox())!, middle = page.viewportSize()!.height * 0.6;
    await page.mouse.move(page.viewportSize()!.width * 0.6, middle);
    if (Math.abs(box.y - middle) > 60) await page.mouse.wheel(0, Math.max(-400, Math.min(400, box.y - middle)));
    await expect(passage).toBeInViewport({ ratio: 0.99, timeout: 400 });
  }).toPass({ timeout: 30_000 });
  await shot('9-codex');
  await page.keyboard.press('Escape');
}

for (const [view, options] of VIEWS) test.describe(view, () => {
  test.use({ ...options, contextOptions: { reducedMotion: 'reduce' } });
  test(`${view}: what makes and what uses each resource`, async ({ page }, info) => {
    test.setTimeout(420_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error' && !message.text().includes('401 (Unauthorized)')) errors.push(message.text());
    });
    await aboard(page, 'combat-1288');
    for (const lang of LANGUAGES) await read(page, info, view, lang);
    expect(errors).toEqual([]);
  });
});
