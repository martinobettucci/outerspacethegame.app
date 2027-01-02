/** @verifies docs/BACKLOG.md#O1-114 | docs/DESIGN_SYSTEM_APP.md §14.202 | docs/MANUAL_PLAN.md §10.180 */
/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O5-23 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DESIGN_SYSTEM_APP.md §14.125 | docs/MANUAL_PLAN.md §10.107 */
/** @verifies docs/BACKLOG.md#O5-23 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DESIGN_SYSTEM_APP.md §14.125 | docs/MANUAL_PLAN.md §10.107 */
/** @spec docs/BACKLOG.md#O5-43 | docs/DESIGN_SYSTEM_APP.md §14.191 */
/** @verifies docs/BACKLOG.md#O5-43 | docs/DESIGN_SYSTEM_APP.md §14.191 | docs/MANUAL_PLAN.md §10.169 */
/**
 * Career: ATG_OPENING_INDEX=1 prepareCareer.ts opening control, at TIME_SCALE=1. One
 * copy of the database per run. A captain takes the crew of a telescope and of a port
 * away, lands a hauler, reads the wait of its quay, and calls the crew back: the quay
 * opens at once and the cargo moves.
 */
import { SERVICE_FLOOR, telescopeRangePc } from '@atg/shared';
import { devices, expect as check, test, type Locator, type Page } from '@playwright/test';
import { collectClipping } from '../tests/clipping';
import { reveal } from './reach';
import { openTab } from './shipTabs';
import { blockOf } from '../tests/panelBlocks';

// The first scene is long to draw on a busy machine.
const expect = check.configure({ timeout: 45_000 });
const phone = { viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 }, isMobile: true,
  hasTouch: true, deviceScaleFactor: 3, userAgent: devices['Pixel 7'].userAgent };

for (const [name, lang, use] of [
  ['wide-en', 'en', { viewport: { width: 1440, height: 900 } }],
  ['wide-fr', 'fr', { viewport: { width: 1440, height: 900 } }],
  ['small-en', 'en', { viewport: { width: 1152, height: 720 } }],
  ['small-fr', 'fr', { viewport: { width: 1152, height: 720 } }],
  ['phone-en', 'en', phone],
  ['phone-fr', 'fr', phone],
] as const)
  test.describe(name, () => {
    test.use({ ...use, contextOptions: { reducedMotion: 'reduce' } });
    test('a port without its crew makes a hull wait, and the crew opens the quay', async ({ page }, info) => {
      test.setTimeout(600_000);
      page.setDefaultTimeout(45_000);
      const say = <T>(en: T, french: T) => (lang === 'fr' ? french : en);
      const hauler = say('First hauler', 'Premier cargo');
      const finger = name.startsWith('phone');
      const faults: string[] = [];
      page.on('pageerror', (e) => faults.push(e.message));
      page.on('console', (m) => {
        // 401 before the login, 409 for the freight that the quay refuses below.
        if (m.type() === 'error' && !/401 \(Unauthorized\)|409 \(Conflict\)/.test(m.text())) faults.push(m.text());
      });
      const press = async (at: Locator) => {
        await expect(at).toBeEnabled();
        if (finger) await at.tap();
        else await at.click();
      };
      const button = (label: string | RegExp, root: Page | Locator = page) =>
        root.getByRole('button', { name: label, exact: typeof label === 'string' });
      const shot = async (label: string) => {
        await page.waitForTimeout(700);
        await page.screenshot({ path: info.outputPath(`${name}-${label}.jpeg`), type: 'jpeg', quality: 90 });
      };

      await page.goto('/');
      await press(page.getByLabel('E-mail', { exact: true }));
      await page.keyboard.type(`opening-${process.env.ATG_OPENING_INDEX ?? '1'}@atg.local`);
      await page.keyboard.press('Tab');
      await page.keyboard.type('OrbitStage-47');
      await page.keyboard.press('Enter');
      const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
      await expect(nav).toBeVisible();
      if (lang === 'fr') {
        await press(button('Bridge settings'));
        await press(page.getByRole('radio', { name: 'Français', exact: true }));
        await page.keyboard.press('Escape');
        await expect(nav).toHaveAccessibleName('Navigation principale');
      }

      const world = () => nav.getByRole('group', { name: say('Planets', 'Planètes'), exact: true })
        .getByRole('button').filter({ hasText: process.env.ATG_PROOF_HOME ?? 'Illix' });
      const panel = page.getByRole('region', { name: say('Building settings', 'Réglages du bâtiment') });
      const reading = panel.getByRole('region', { name: say('Service of this building', 'Service de ce bâtiment') });
      const open = async (building: string) => {
        await press(world());
        const tile = button(new RegExp(`^${say('Tile', 'Case')} \\d+ — ${building}`)).first();
        await expect(tile).toBeAttached();
        await tile.press('Enter');
        await expect(reading).toBeVisible();
      };
      const shift = blockOf(panel, 'shift');
      const staff = async (people: number | null) => {
        const apply = button(say('Apply', 'Appliquer'), shift);
        if (people === null) await press(button(say(/^(Best crew|Take everyone)/, /^(Meilleure équipe|Prendre tout)/), shift));
        else {
          const field = shift.getByRole('spinbutton');
          await reveal(page, field);
          await press(field);
          await page.keyboard.press('Control+a');
          await page.keyboard.type(String(people));
        }
        await reveal(page, apply);
        await press(apply);
      };
      const floor = new RegExp(`^${Math.floor(SERVICE_FLOOR * 100)}\\s*%$`);

      // The port with its crew: full service, no wait.
      await open(say('spaceport', 'spatioport'));
      await expect(reading).toHaveAttribute('data-short', 'false');
      await reveal(page, reading);
      await shot('1-port-full');
      await staff(0);
      await expect(reading.getByText(floor)).toBeVisible();
      await expect(reading).toHaveAttribute('data-short', 'true');
      await reveal(page, reading);
      expect(await page.locator('body').evaluate(collectClipping)).toEqual([]);
      await shot('2-port-empty');

      // The rule, from the mark of the block.
      const title = say('Services and their crew', 'Les services et leur équipe');
      await press(button(say('Codex: ', 'Codex : ') + title, shift));
      const book = page.getByRole('dialog', { name: 'Codex', exact: true });
      await expect(book.getByRole('article').getByRole('heading', { name: title, exact: true })).toBeInViewport();
      await shot('3-codex');
      await page.keyboard.press('Escape');
      await expect(book).toHaveCount(0);
      await page.keyboard.press('Escape');

      // The telescope sees less far, never nothing.
      await open(say('telescope', 'télescope'));
      await staff(0);
      await expect(reading).toContainText(new RegExp(`${Math.floor(telescopeRangePc(1, SERVICE_FLOOR))}\\s*pc`));
      await reveal(page, reading);
      await shot('4-telescope-empty');
      await staff(null);
      await expect(reading).toHaveAttribute('data-short', 'false');
      await reveal(page, reading);
      await shot('5-telescope-back');
      await page.keyboard.press('Escape');

      // A hull lands at the port that has nobody.
      const fleet = async () => {
        await press(button(say('Fleet', 'Flotte'), nav));
        const roster = page.getByRole('complementary', { name: say('Fleet roster', 'Liste des vaisseaux') });
        await press(button(new RegExp(hauler, 'i'), roster));
      };
      const helm = page.getByRole('complementary', { name: hauler });
      const command = async (tab: 'Berth' | 'Hold') => {
        await press(button(say('Command ship', 'Commander le vaisseau')));
        await expect(helm).toBeVisible();
        await openTab(helm, tab, { press: finger ? 'tap' : 'click' });
      };
      await fleet();
      await command('Berth');
      const undock = button(say('Undock', 'Décoller'), helm);
      const land = button(say('Land', 'Atterrir'), helm);
      await expect(undock.or(land).first()).toBeVisible();
      if (await undock.isVisible()) await press(undock);
      await press(land);
      await expect(undock).toBeVisible();
      await openTab(helm, 'Hold', { press: finger ? 'tap' : 'click' });
      const wait = helm.getByRole('timer', { name: say(/^Quay opens/, /^Ouverture du quai/) });
      await expect(wait).toBeVisible();
      await reveal(page, wait);
      await shot('6-hold-waits');
      const load = button(say('Load', 'Charger'), helm);
      await reveal(page, load);
      await press(load);
      await expect(page.getByText(say(/The quay opens in/i, /Le quai ouvre dans/i)).first()).toBeVisible();
      await shot('7-hold-refused');
      await fleet();
      await expect(page.getByRole('timer', { name: say(/^Quay opens/, /^Ouverture du quai/) })).toBeVisible();
      await shot('8-fleet-waits');

      // The freight form of the market says it too.
      await press(button(say(/^Market/, /^Marché/), nav));
      await press(button(say('Trading', 'Échanges'), page.getByRole('main')));
      const berth = page.getByRole('complementary', { name: say('Port and vessel', 'Port et vaisseau'), exact: true });
      const move = button(say('Move cargo', 'Transférer'), berth);
      await reveal(page, move);
      await press(move);
      const form = page.getByRole('dialog').filter({ hasText: hauler });
      const delay = form.getByRole('timer', { name: say(/^Quay opens/, /^Ouverture du quai/) });
      await reveal(page, delay);
      await expect(delay).toBeInViewport();
      expect(await page.locator('body').evaluate(collectClipping)).toEqual([]);
      await shot('9-market-waits');
      await page.keyboard.press('Escape');
      await expect(form).toHaveCount(0);

      // The crew comes back: the quay opens at once and the same freight goes aboard.
      await open(say('spaceport', 'spatioport'));
      await staff(null);
      await expect(reading).toHaveAttribute('data-short', 'false');
      await reveal(page, reading);
      await shot('10-port-back');
      await page.keyboard.press('Escape');
      await fleet();
      await command('Hold');
      await expect(load).toBeVisible();
      await expect(wait).toHaveCount(0);
      await reveal(page, load);
      await press(load);
      await expect(helm).toContainText(/2[.,]0\s*T/);
      await shot('11-freight-aboard');
      // The six views share one world: each gives its tonne back.
      const unload = button(say('Unload', 'Décharger'), helm);
      await reveal(page, unload);
      await press(unload);
      await expect(helm).toContainText(/1[.,]0\s*T/);
      await expect(helm).not.toContainText(/2[.,]0\s*T/);
      expect(faults).toEqual([]);
    });
  });
