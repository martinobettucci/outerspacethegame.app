/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @verifies docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
/** @verifies docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
/** Fresh carrier decks at TIME_SCALE=300 for every language and viewport.
 * The journey spends from the shuttle's delivery and leaves the home world. */
import { expect as expected, test, type Locator, type Page } from '@playwright/test';
import { confirmSpend } from './confirmUnlock';
import { VIEWS, wheelIn } from './views';
import { wholeHeading, workAmounts } from './phoneReadings';

const [view, screen] = VIEWS[process.env.ATG_PHONE === '1' ? 2 : process.env.ATG_SMALL_VIEW === '1' ? 1 : 0];
const fr = process.env.ATG_PROOF_LANG === 'fr';
const expect = expected.configure({ timeout: 45_000 });
test.use({ ...screen, hasTouch: true, actionTimeout: 60_000, contextOptions: { reducedMotion: 'reduce' } });
const button = (root: Locator | Page, name: RegExp) => root.getByRole('button', { name });
const use = (key: Locator) => view === 'phone' ? key.tap() : key.click();
const decks = /^(Upper decks|Ponts supérieurs)$/;

async function tabTo(page: Page, target: Locator) {
  for (let i = 0; i < 50 && !await target.and(page.locator(':focus')).count(); i++) {
    await page.keyboard.press('Tab');
  }
  await expect(target).toBeFocused();
}

test('visit the upper decks, order an article and watch the departure', async ({ page }, info) => {
  test.setTimeout(600_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const shot = (name: string) => page.screenshot({ path: info.outputPath(name + '.png') });
  const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
  await page.goto('/');
  await use(page.getByLabel('E-mail', { exact: true }));
  await page.keyboard.type('jump-17936@atg.local');
  await page.keyboard.press('Tab');
  await page.keyboard.type('OrbitStage-47');
  await page.keyboard.press('Enter');
  await expect(nav).toBeVisible();
  await use(button(page, /^(Bridge settings|Réglages de passerelle)$/));
  await use(page.getByRole('radio', { name: fr ? 'Français' : 'English', exact: true }));
  await expect(nav).toHaveAccessibleName(fr ? 'Navigation principale' : 'Main');
  await page.keyboard.press('Escape');

  const roster = page.getByRole('complementary', { name: /^(Fleet roster|Liste des vaisseaux)$/ });
  const details = page.locator('.atg-fleet-details');
  const helm = page.getByRole('complementary', { name: 'Northlight', exact: true });
  const command = () => use(button(page, /^(Command ship|Commander le vaisseau)$/));
  const select = async () => {
    await use(button(nav, /^(Fleet|Flotte)$/));
    const flagship = button(roster, /Northlight/);
    await expect(flagship).toBeVisible({ timeout: 125_000 });
    await use(flagship);
    await expect(button(details, decks)).toBeVisible();
  };
  await select();
  await use(button(details, decks));

  const bridge = page.getByRole('dialog', { name: /^(Upper decks|Ponts supérieurs) · Northlight$/ });
  const picture = bridge.locator('.upper-picture[data-state=open] canvas');
  const paper = bridge.locator('.upper-reading');
  const area = (id: string) => bridge.locator('[data-deck-area="' + id + '"]');
  const seen = async (id: string) => {
    await expect(area(id)).toHaveAttribute('aria-pressed', 'true');
    await expect(area(id)).toBeInViewport({ ratio: 0.96 });
    await expect(paper).toHaveAttribute('data-area', id);
    await expect(paper.locator(':scope > h3')).toBeInViewport();
    const item = paper.locator('[data-thing][aria-pressed=true]');
    const selected = await item.count() ? await item.getAttribute('data-thing') : id;
    await expect(picture).toHaveAttribute('data-selected', selected!);
  };
  const aperture = async (held = false) => {
    const frame = (await picture.boundingBox())!;
    expect(frame.width).toBeGreaterThanOrEqual(300);
    expect(frame.height).toBeGreaterThanOrEqual(held ? 130 : 180);
    return frame;
  };
  const measure = async (step: string) => {
    await expect.poll(async () => Number(await picture.getAttribute('data-frames'))).toBeGreaterThanOrEqual(30);
    const counters = await picture.evaluate((surface) => ({ ...surface.dataset }));
    const frame = await aperture();
    await info.attach(step + '.json', {
      contentType: 'application/json', body: JSON.stringify({ view, fr, viewport: page.viewportSize(), frame, ...counters }),
    });
    expect(Number(counters.calls)).toBeGreaterThan(0);
    expect(Number(counters.calls)).toBeLessThanOrEqual(330);
    expect(Number(counters.triangles)).toBeGreaterThan(0);
    expect(Number(counters.triangles)).toBeLessThanOrEqual(740972);
    expect(Number(counters.updateMs)).toBeLessThan(22.8);
  };
  await expect(bridge).toHaveAttribute('data-status', 'hovering');
  await expect(picture).toBeVisible({ timeout: 125_000 });
  await expect(picture).toHaveAttribute('data-phase', 'hover');
  await seen('bridge');
  await expect(bridge.locator('.upper-back')).toBeFocused();
  await expect(picture).toHaveAttribute('data-still', 'true');
  await aperture(true);
  await shot('00-held');
  await use(button(bridge.locator('.upper-held'), /^(Play|Animer)$/));
  await expect(picture).toHaveAttribute('data-still', 'false');
  await expect(bridge.locator('[data-camera=Home]')).toBeFocused();
  await shot('01-bridge');

  // Mouse, touch and keyboard on each screen. A drag must leave the order book alone.
  await tabTo(page, picture);
  const bearing = await picture.getAttribute('data-bearing');
  await page.keyboard.press('q');
  await expect(picture).not.toHaveAttribute('data-bearing', bearing!);
  await page.keyboard.press('=');
  await expect(picture).toHaveAttribute('data-zoom', '1.24');
  const frame = await aperture();
  const x = frame.x + frame.width / 2, y = frame.y + frame.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(x + 65, y + 15, { steps: 6 });
  await page.mouse.up({ button: 'right' });
  await seen('bridge');
  await shot('02-turn');
  await bridge.locator('[data-camera=Home]').tap();
  await expect(picture).toHaveAttribute('data-bearing', bearing!);
  await expect(picture).toHaveAttribute('data-zoom', '1');
  await picture.tap({ position: { x: frame.width / 2, y: frame.height * 0.52 } });
  await seen('quarters');
  await use(bridge.locator('[data-camera=inspect]'));
  await expect(picture).not.toHaveAttribute('data-zoom', '1');
  await shot('03-quarters');
  await use(bridge.locator('[data-camera=Home]'));

  await area('bridge').click();
  await page.keyboard.press('End');
  await expect(area('battery')).toBeFocused();
  await page.keyboard.press('Enter');
  const inspect = async (label: string) => {
    await use(bridge.locator('[data-camera=inspect]'));
    await expect(picture).not.toHaveAttribute('data-zoom', '1');
    await shot(label);
    await use(bridge.locator('[data-camera=Home]'));
    await expect(picture).toHaveAttribute('data-zoom', '1');
  };
  await seen('battery');
  await inspect('04-turrets');
  for (const id of ['armor', 'drive', 'fittings', 'hulls', 'probes', 'vehicles', 'stores', 'escorts', 'orders', 'docks']) {
    await use(area(id));
    await seen(id);
    if (id === 'stores') {
      const ledger = paper.getByTestId('net-production');
      await wholeHeading(ledger, paper.locator('.upper-scroll'), fr);
      await shot('04-ledger');
    }
    await inspect('04-' + id);
  }
  const guest = paper.locator('[data-thing^="guest-"]');
  await expect(guest).toHaveText(fr ? /Premier cargo/ : /First hauler/);
  await guest.tap();
  await expect(paper.locator(':scope > h3')).toHaveText(fr ? /Premier cargo/ : /First hauler/);
  await seen('docks');
  await inspect('05-berth');
  await use(area('article'));
  await seen('article');
  const fabricate = button(paper, /^(Fabricate|Fabriquer)$/);
  await use(fabricate);
  await expect(page.getByTestId('spend-review')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('spend-review')).toHaveCount(0);
  await seen('article');
  await use(fabricate);
  await confirmSpend(page, 'keyboard');
  await expect(paper.locator(':scope > p[role="status"]')).toContainText(fr ? 'Ordre accepté' : 'Crusader order accepted');
  // Only an actual paid step moves this figure. The one delivery cannot
  // finish the article, even if a slow machine lets the remaining bill wait.
  const paid = paper.getByRole('progressbar');
  await expect(paid).toHaveAttribute('aria-valuenow', /^[1-9]\d*$/, { timeout: 90_000 });
  await use(paper.locator('.upper-ticket'));
  await seen('orders');
  const ticket = paper.locator('[data-thing^="ticket-"]');
  await expect(ticket).toHaveCount(1);
  await expect(ticket).toHaveAttribute('aria-pressed', 'true');
  // The order opens its own account, with what the stores gave and its controls.
  await expect(paper.locator('.order-account')).toHaveCount(1);
  await expect(paper.locator('.order-account').getByTestId('work-toggle')).toBeVisible();
  const account = paper.getByTestId('works-account');
  await workAmounts(account, fr);
  await wheelIn(paper.locator('.upper-scroll'), account.locator('li > strong').first());
  await shot('06-order');
  await use(paper.locator('.upper-workshop'));
  await seen('article');
  await use(bridge.locator('[data-camera=inspect]'));
  await expect(picture).not.toHaveAttribute('data-zoom', '1');
  await shot('06-press');
  await measure('over-world');
  await use(bridge.locator('.upper-back'));
  await expect(bridge).toHaveCount(0);
  await expect(button(details, decks)).toBeFocused();

  await command();
  await use(button(helm, /^(Send ship|Envoyer le vaisseau)$/));
  await expect(page.locator('.galaxy-canvas canvas')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  const course = page.getByRole('dialog', { name: /^(Review course|Vérifier la route)$/ });
  await use(button(course, /^(Launch|Lancer)$/));
  await expect(page.getByRole('region', { name: /^(Active fleet operations|Opérations de flotte actives)$/ }))
    .toContainText('Northlight');
  await select();
  await command();
  await use(button(helm, decks));
  await expect(bridge).toHaveAttribute('data-status', 'transit');
  await expect(picture).toHaveAttribute('data-phase', /^(preheat|launch|cruise|brake)$/);
  await use(area('drive'));
  await seen('drive');
  await shot('07-flight');
  await measure('in-flight');
  await page.keyboard.press('Escape');
  await expect(bridge).toHaveCount(0);
  await expect(button(helm, decks)).toBeFocused();
  expect(errors).toEqual([]);
});
