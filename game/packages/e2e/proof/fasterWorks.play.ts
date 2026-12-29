/** @verifies docs/BACKLOG.md#O1-114 | docs/DESIGN_SYSTEM_APP.md §14.202 | docs/MANUAL_PLAN.md §10.180 */
/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @verifies docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @verifies docs/BACKLOG.md#O5-42 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.190 | docs/DESIGN_SYSTEM_APP.md §14.158 */
/** Fresh crews career, ×1. One language and view per visit. A separate
 * recording compares the same machine before, during and after a pause. */
import { expect as check, test, type Locator, type Page } from '@playwright/test';
import { WORK_CREWS } from '@atg/shared';
import { aboard, button } from './channelSteps';
import { studio } from './studio';
import { LANGUAGES, VIEWS, wheelIn, type Lang } from './views';
import { wheelTo } from './wheelTo';
import { blockOf, openBlock } from '../tests/panelBlocks';

const expect = check.configure({ timeout: 25_000 });
type Press = (target: Locator) => Promise<void>;
const navigation = (page: Page) => page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
const inspector = (page: Page) => page.getByRole('region', { name: /^(Building settings|Réglages du bâtiment)$/ });
const active = (page: Page) => page.locator('.planet-active-works__list .work-row');

async function land(page: Page, lang: Lang, press: Press) {
  await aboard(page, 'flight-2628');
  if (lang === 'fr') {
    await press(button(page, 'Bridge settings'));
    await press(page.getByRole('radio', { name: 'Français', exact: true }));
    await expect(navigation(page)).toHaveAccessibleName('Navigation principale');
    await page.keyboard.press('Escape');
  }
  await press(navigation(page).getByRole('group', { name: /^(Planets|Planètes)$/ }).getByRole('button').first());
  await expect(page.getByTestId('planet-canvas').locator('canvas')).toBeVisible({ timeout: 60_000 });
  await expect(active(page)).toHaveCount(1);
}

async function reach(page: Page, target: Locator) {
  await expect(target).toHaveCount(1);
  for (let i = 0; i < 180 && !(await target.and(page.locator(':focus')).count()); i++)
    await page.keyboard.press('Tab');
  await expect(target).toBeFocused();
}

async function inspect(page: Page, press: Press, running: boolean, read: () => Promise<void>) {
  const key = button(inspector(page), /^(Inspect site|Inspecter le site)$/);
  await wheelTo(key);
  await press(key);
  const lens = page.locator('.work-monitor');
  await expect(lens.locator('.work-frame')).toHaveAttribute('data-signal', 'on');
  await expect(lens.locator('.work-duty')).toHaveAttribute('data-on', String(running));
  if (!running) await expect(lens.locator('.work-duty')).toContainText(/Suspended by you|Suspendu par vous/);
  await press(button(lens, /^(Machinery|Machines)$/));
  await read();
  await press(button(lens, /^(Return to building|Retour au bâtiment)$/));
  await expect(lens).toHaveCount(0);
}

for (const [view, options] of VIEWS) for (const lang of LANGUAGES) {
  test(`construction crews and manual suspension · ${view} ${lang}`, async ({ browser }, info) => {
    test.setTimeout(360_000);
    const context = await browser.newContext({ ...options, baseURL: info.project.use.baseURL });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    const say = (en: string, fr: string) => lang === 'fr' ? fr : en;
    const touch = view === 'phone';
    const press = (key: Locator) => touch ? key.tap() : key.click();
    const shot = async (label: string) => {
      await page.waitForTimeout(450);
      await page.screenshot({ path: info.outputPath(`${view}-${lang}-${label}.jpeg`), type: 'jpeg', quality: 94 });
    };
    const fits = async (element: Locator) =>
      expect(await element.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    const panel = inspector(page), account = panel.getByTestId('works-account');
    const dial = panel.getByTestId('work-crew'), toggle = panel.getByTestId('work-toggle');
    const rows = active(page), review = page.getByTestId('spend-review'), glass = review.locator('.unlock-body');
    const close = async () => {
      await press(button(panel, say('Close', 'Fermer')));
      await expect(panel).toHaveCount(0);
    };
    const stop = say('Suspend works', 'Suspendre les travaux'), resume = say('Resume works', 'Reprendre les travaux');
    const stopped = say('Suspended by you', 'Suspendu par vous');
    const tapRange = async (range: Locator, fraction: number) => {
      const box = (await range.boundingBox())!;
      // A scaled phone rounds the measure by a hair.
      expect(box.height).toBeGreaterThan(43.99);
      const position = { x: box.width * fraction, y: box.height / 2 };
      if (touch) await range.tap({ position }); else await range.click({ position });
    };
    const sign = async () => {
      const key = review.locator('.unlock-confirm');
      await expect(key).toHaveAttribute('aria-disabled', 'false');
      await press(key);
      await expect(review).toHaveCount(0);
    };
    const compare = async (level: 1 | 2, label: string) => {
      const slider = review.getByTestId('work-crew'), result = review.locator('.crew-dial__result strong');
      const bill = review.locator('[data-part="spend"] .unlock-bill li').first();
      await expect(slider).toHaveValue('0');
      await expect(slider).toHaveAttribute('max', String(WORK_CREWS[level - 1]));
      await expect(glass).toContainText(say('Normal duration', 'Durée normale'));
      await expect(glass.locator('[data-saving="study"]')).toContainText(/10\s*%/);
      const time = await result.innerText(), price = await bill.locator('strong').innerText();
      const pace = await bill.locator('small').innerText();
      await wheelIn(glass, slider);
      await tapRange(slider, 0.6);
      await expect(slider).not.toHaveValue('0');
      await expect(result).not.toHaveText(time);
      // At the ordinary clock both times are the same: one figure says it.
      await expect(result).toHaveText(/^\d+ (d|j|h|min)\b/);
      await expect(result).not.toContainText(say('real time', 'temps réel'));
      await expect(glass.locator('[data-saving="trade"]')).toContainText(say('Engineers by trade', 'Ingénieurs de métier'));
      await fits(glass);
      await shot(label + '-duration');
      await reach(page, slider);
      await page.keyboard.press('End');
      await expect(slider).toHaveValue(String(WORK_CREWS[level - 1]));
      await expect(glass.locator('[data-saving="workers"]')).toContainText('30');
      await expect(bill.locator('small')).not.toHaveText(pace);
      await expect(bill.locator('small')).toContainText(say('an hour', 'par heure'));
      await expect(bill.locator('strong')).toHaveText(price);
      await wheelIn(glass, bill);
      await shot(label + '-take');
    };

    try {
      await land(page, lang, press);
      await press(rows.locator('[data-work-site]'));
      await expect(account).toHaveAttribute('data-state', 'running');
      await expect(dial).toHaveValue('6');
      await expect(toggle).toHaveAccessibleName(stop);
      await expect(panel.getByTestId('work-actions').getByRole('button')).toHaveCount(2);
      await wheelTo(dial);
      await tapRange(dial, 0.75);
      await expect(dial).not.toHaveValue('6');
      await fits(panel);
      await shot('01-crew-draft');
      const apply = button(panel, say('Change the crew', 'Changer l’équipe'));
      await wheelTo(apply);
      await press(apply);
      await expect(apply).toBeDisabled();
      await wheelTo(dial);
      await reach(page, dial);
      await page.keyboard.press('Home');
      await expect(dial).toHaveValue('0');
      await press(button(panel, say('Call the workers back', 'Rappeler les ouvriers')));
      await expect(apply).toBeDisabled();
      await wheelTo(toggle);
      await press(toggle);
      await expect(toggle).toHaveAccessibleName(resume);
      await expect(account).toHaveAttribute('data-state', 'suspended');
      await expect(panel.getByRole('timer')).toHaveCount(0);
      await expect(dial).toHaveCount(0);
      await expect(account).not.toContainText(/an hour|a day|par jour|par heure/);
      // The crew was called back first: nobody returns.
      await expect(account).toContainText(say('No workers or goods are used.', 'aucune matière prise.'));
      await expect(account).not.toContainText(/return when you resume|reviennent à la reprise/);
      const paid = await account.locator('li strong').allTextContents();
      const stage = await panel.locator('.site-stage strong').innerText();
      await wheelTo(account.locator('.works-account__state'));
      await shot('02-suspended');
      await inspect(page, press, false, () => shot('03-dark'));
      await expect(account.locator('li strong')).toHaveText(paid);
      await expect(panel.locator('.site-stage strong')).toHaveText(stage);
      await close();
      await expect(rows).toContainText(stopped);
      await fits(rows);
      await shot('04-list');

      // A paid study changes the world, but cannot wake the depot.
      await press(button(page, /Technology DNA|ADN technologique/).first());
      const tree = page.getByRole('dialog').filter({ has: page.locator('.tech-dossier') });
      const studies = tree.locator('.tech-tree-node').filter({ hasText: /pr[eé]fabrication/i });
      await expect(studies).toHaveCount(3);
      // Match the name on its own. The state follows immediately in the card text.
      const next = studies.filter({ has: page.locator('strong', { hasText: /^pr[eé]fabrication II$/i }) });
      await reach(page, next);
      await press(next);
      await expect(tree.locator('.tech-dossier__description')).toContainText(/10\s*%/);
      await shot('05-dna');
      const study = tree.locator('.tech-dossier__unlock');
      await wheelTo(study);
      await press(study);
      const grant = page.getByRole('dialog', { name: /^(Unlock |Débloquer)/ });
      await expect(grant.locator('[data-part="about"]')).toContainText(/10\s*%/);
      await expect(grant.locator('[data-part="build"]')).toHaveCount(0);
      const pay = grant.locator('.unlock-confirm');
      await expect(pay).toHaveAttribute('aria-disabled', 'false');
      await press(pay);
      await expect(grant).toHaveCount(0);
      await expect(next).toHaveAttribute('data-state', 'unlocked');
      await page.keyboard.press('Escape');
      await expect(tree).toHaveCount(0);
      await expect(rows).toContainText(stopped);
      await press(rows.locator('[data-work-site]'));
      await expect(account.locator('li strong')).toHaveText(paid);
      await expect(panel.locator('.site-stage strong')).toHaveText(stage);
      await press(blockOf(panel, 'works').locator('[data-help="works"]'));
      const guide = page.locator('[data-part="construction-guide"]');
      await expect(guide).toContainText(resume);
      await expect(guide.getByText(/^pr[eé]fabrication II$/i)).toHaveCount(1);
      await wheelTo(guide.locator('p').last());
      await shot('06-handbook');
      await page.keyboard.press('Escape');
      await expect(guide).toHaveCount(0);
      await close();

      const listKey = rows.getByTestId('work-toggle');
      await reach(page, listKey);
      await page.keyboard.press('Enter');
      await expect(listKey).toHaveAccessibleName(new RegExp('^' + stop));
      await expect(listKey).toBeFocused();
      await expect(listKey).toHaveAttribute('aria-disabled', 'false');
      await press(listKey);
      await expect(rows).toContainText(stopped);
      await expect(listKey).toHaveAttribute('aria-disabled', 'false');
      await press(listKey);
      await expect(listKey).toHaveAccessibleName(new RegExp('^' + stop));
      await press(rows.locator('[data-work-site]'));
      await expect(dial).toHaveValue('0');
      await expect(panel.locator('[data-saving="study"]')).toContainText(/10\s*%/);
      await expect(panel.getByRole('timer')).toHaveCount(1);
      await inspect(page, press, true, () => shot('07-restarted'));
      await close();

      // The next level keeps its own reserved shift through a suspension.
      const warehouse = page.locator('.planet-tile-keyboard-target')
        .and(button(page, /warehouse L1|entrepôt N1/i));
      await reach(page, warehouse);
      await page.keyboard.press('Enter');
      await openBlock(panel, 'change', press);
      const raise = button(panel, /^(Level up → L2|Améliorer → N2)$/);
      await wheelTo(raise);
      await press(raise);
      await compare(2, '08-level');
      await sign();
      await expect(dial).toHaveValue(String(WORK_CREWS[1]));
      await wheelTo(toggle);
      await reach(page, toggle);
      await page.keyboard.press('Space');
      await expect(toggle).toHaveAccessibleName(resume);
      await expect(toggle).toBeFocused();
      await expect(account).toContainText(say('building stays closed', 'bâtiment reste fermé'));
      // The suspended site holds nobody and says who comes back.
      const crew = WORK_CREWS[1] + 'k';
      await expect(account).toContainText(say(crew + ' workers return when you resume.', crew + ' ouvriers reviennent à la reprise.'));
      await expect(account).not.toContainText(/Only |Il reste /);
      await shot('09-level-suspended');
      await close();
      const warehouseRow = rows.filter({ hasText: /warehouse|entrepôt/i });
      await expect(warehouseRow).toContainText(stopped);
      await press(warehouseRow.getByTestId('work-toggle'));
      await expect(warehouseRow.getByTestId('work-toggle')).toHaveAccessibleName(new RegExp('^' + stop));
      // The crew of the order is back on the site, without choosing it again.
      await press(warehouseRow.locator('[data-work-site]'));
      await expect(account).toHaveAttribute('data-state', 'running');
      await expect(dial).toHaveValue(String(WORK_CREWS[1]));
      await wheelTo(account.locator('.works-account__state'));
      await shot('09-level-resumed');
      // Call them back so that the next order finds enough free adults.
      await wheelTo(dial);
      await reach(page, dial);
      await page.keyboard.press('Home');
      await press(button(panel, say('Call the workers back', 'Rappeler les ouvriers')));
      await expect(apply).toBeDisabled();
      await close();

      // Place another depot on an empty plot. The slider remains a draft until the signed order.
      const card = page.locator('.ls-card-dock article[data-plan="depot"]');
      await reach(page, card);
      await page.keyboard.press('Enter');
      const plot = page.locator('.planet-tile-keyboard-target[data-occupied="false"]').first();
      await reach(page, plot);
      await page.keyboard.press('Enter');
      await compare(1, '10-place');
      await sign();
      await expect(rows).toHaveCount(3);
      const keys = rows.getByTestId('work-toggle');
      await expect(keys).toHaveCount(3);
      const labels = await keys.evaluateAll(elements => elements.map(el => el.getAttribute('aria-label')));
      expect(new Set(labels).size).toBe(3);
      await press(button(page, say('Planet stats', 'Bilan planétaire')));
      const stats = page.getByRole('dialog', { name: say('Planet stats', 'Bilan planétaire') });
      await press(stats.getByRole('tab', { name: say('Work', 'Travail') }));
      const count = stats.getByTestId('adults-bar').locator('[data-part="works"]');
      await expect(count.locator('b')).toHaveText(WORK_CREWS[0] + 'k');
      await wheelTo(count);
      await shot('11-work');
      await page.keyboard.press('Escape');
      await expect(stats).toHaveCount(0);
      expect(errors).toEqual([]);
    } finally { await context.close(); }
  });
}

test('site recording · sound', async ({}, info) => {
  test.setTimeout(300_000);
  await studio(info.outputPath('site-sound'), async (page, capture) => {
    const press = (key: Locator) => key.click();
    await land(page, 'en', press);
    await press(button(page, 'Audio mixer'));
    // The machines stay at the level a player finds on arrival.
    for (const bus of ['music', 'sfx', 'ambience']) {
      await press(page.getByTestId('audio-slider-' + bus));
      await page.keyboard.press('Home');
    }
    await page.keyboard.press('Escape');
    await press(active(page).locator('[data-work-site]'));
    const record = await capture();
    const toggle = inspector(page).getByTestId('work-toggle');
    const listen = async (label: string, running: boolean) => {
      let peak = -Infinity;
      await inspect(page, press, running, async () => {
        await page.waitForTimeout(2100);
        peak = (await record(label, 3200)).peak;
      });
      return peak;
    };
    const before = await listen('under-way', true);
    await press(toggle);
    await expect(toggle).toHaveAccessibleName('Resume works');
    const still = await listen('suspended', false);
    await press(toggle);
    await expect(toggle).toHaveAccessibleName('Suspend works');
    const after = await listen('resumed', true);
    expect(Math.min(before, after)).toBeGreaterThan(-58);
    expect(still).toBeLessThan(-65);
  });
});
