/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O2-42 | docs/GEAR_CATALOG.md §3 | docs/DESIGN_SYSTEM_APP.md §14.102 | docs/MANUAL_PLAN.md §10.85 */
/** @verifies docs/BACKLOG.md#O2-42 | docs/GEAR_CATALOG.md §3 | docs/DESIGN_SYSTEM_APP.md §14.102 | docs/MANUAL_PLAN.md §10.85 */
/**
 * A deep scan is a dated picture. On a `sounding` career at TIME_SCALE=3600
 * (`ATG_PROOF_SOUNDED` and `ATG_PROOF_OLDER` take the two names it prints):
 * the captain starts the pulse on the war ship over a wild world, waits for it
 * to end, then reads the dated note on the chart, the older scan that kept no
 * picture, and the Codex, on three screens in both languages. Mouse and
 * keyboard only.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { LANGUAGES, VIEWS, wheelIn, type Lang } from './views';
import { openTab } from './shipTabs';
import { confirmSpend } from './confirmUnlock';

test.use({ actionTimeout: 60_000 });
expect.configure({ timeout: 30_000 });

const SHIP = 'Long Ear';

const names = (page: Page) => page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
const button = (name: string | RegExp, root: Page | Locator) =>
  root.getByRole('button', { name, exact: typeof name === 'string' });

/** The bridge keeps the language of the last visit. */
async function speak(page: Page, lang: Lang) {
  await button(/^(Bridge settings|Réglages de passerelle)$/, page).click();
  await page.getByRole('radio', { name: lang === 'fr' ? 'Français' : 'English', exact: true }).click();
  await expect(names(page)).toHaveAccessibleName(lang === 'fr' ? 'Navigation principale' : 'Main');
  await page.keyboard.press('Escape');
}

/** Picks a contact in the chart's index, by typing its name. */
async function contact(page: Page, name: string, panel: Locator) {
  const index = page.getByRole('combobox', { name: /^(Galaxy contact index|Contacts galactiques)$/ });
  await expect(async () => {
    await index.click();
    await page.keyboard.press('Escape');
    // Typing picks the contact in the closed list; Enter would open it again.
    await page.keyboard.type(name);
    await expect(panel).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 90_000 });
}

/** A paragraph may be taller than a phone: bring its first line to the top. */
async function readFrom(article: Locator, target: Locator) {
  const page = article.page();
  await expect(async () => {
    const frame = (await article.boundingBox())!, box = (await target.boundingBox())!;
    const offset = box.y - frame.y - 12;
    await page.mouse.move(frame.x + frame.width / 2, Math.min(frame.y + frame.height / 2, page.viewportSize()!.height - 20));
    if (Math.abs(offset) > 24) await page.mouse.wheel(0, Math.max(-200, Math.min(200, offset)));
    expect(Math.abs(offset)).toBeLessThanOrEqual(24);
  }).toPass({ timeout: 40_000 });
}

test('a deep scan is a dated picture', async ({ browser }, info) => {
  test.setTimeout(1_500_000);
  const baseURL = info.project.use.baseURL!;
  // The two worlds depend on the universe seed; the preparation prints them.
  const sounded = process.env.ATG_PROOF_SOUNDED ?? '';
  const older = process.env.ATG_PROOF_OLDER ?? '';
  expect(sounded && older, 'Set ATG_PROOF_SOUNDED and ATG_PROOF_OLDER from prepareCareer sounding').toBeTruthy();
  const shot = (page: Page, name: string) =>
    page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 90 });
  let first = true;

  for (const [size, options] of VIEWS)
    for (const lang of LANGUAGES) {
      const fr = lang === 'fr';
      const tag = `${size}-${lang}`;
      const context = await browser.newContext({ ...options, baseURL });
      const page = await context.newPage();
      const failures: string[] = [];
      page.on('pageerror', (e) => failures.push(e.message));
      await page.goto('/');
      await page.getByLabel('E-mail', { exact: true }).click();
      await page.keyboard.type('sounding-242@atg.local');
      await page.keyboard.press('Tab');
      await page.keyboard.type('OrbitStage-47');
      await page.keyboard.press('Enter');
      await expect(names(page)).toBeVisible({ timeout: 90_000 });
      await speak(page, lang);
      await button(/^(Galaxy|Galaxie)$/, names(page)).click();

      const world = page.getByRole('complementary', { name: sounded, exact: true });
      const note = world.getByRole('note');
      if (first) {
        // Before any pulse the ship only reaches the first step: nothing is dated.
        await contact(page, sounded, world);
        await expect(world).toContainText(fr ? 'Renseignement N1' : 'Intel L1');
        await expect(note).toHaveCount(0);
        await shot(page, `${tag}-1-before`);
        first = false;
      }

      // The pulse, started from the ship's own panel.
      const helm = page.getByRole('complementary', { name: SHIP, exact: true });
      await contact(page, SHIP, helm);
      const start = button(/^(Start process and hold the ship|Lancer le procédé et immobiliser le vaisseau)$/, helm);
      // On a phone the panel is short: its own tab, then the wheel over it.
      await openTab(helm, 'Systems');
      await wheelIn(helm.locator('.helm-scroll'), start);
      await shot(page, `${tag}-2-start`);
      await start.click();
      await confirmSpend(page);
      // Twelve game hours, then the server's next tick.
      await expect(start).toHaveCount(0, { timeout: 30_000 });
      await expect(start).toHaveCount(1, { timeout: 120_000 });

      // The chart asks again when the world is chosen again.
      await contact(page, sounded, world);
      await expect(note).toContainText(fr ? 'Scan profond du' : 'Deep scan of');
      await expect(note).toContainText('UTC');
      await expect(note).toContainText(fr ? 'Ancienneté' : 'Age:');
      await expect(note).toContainText(fr ? 'À partir d’ici' : 'From here on');
      await expect(world).toContainText(fr ? 'Renseignement N3' : 'Intel L3');
      await wheelIn(world, note);
      await shot(page, `${tag}-3-dated`);

      // An older scan kept no picture: the date, and what to do about it.
      const past = page.getByRole('complementary', { name: older, exact: true });
      await contact(page, older, past);
      const kept = past.getByRole('note');
      await expect(kept).toContainText(fr ? 'n’a gardé aucune image' : 'kept no picture');
      await expect(kept).toContainText('2026');
      await wheelIn(past, kept);
      await shot(page, `${tag}-4-older`);

      await button('Codex', names(page)).click();
      const codex = page.getByRole('dialog', { name: 'Codex', exact: true });
      await button(fr ? 'Observatoire' : 'Discovery & telescopes', codex).click();
      const paragraph = codex.getByText(fr ? /^Une note datée sur une fiche de relevé/ : /^A dated note on a survey sheet/);
      await readFrom(codex.locator('.ls-codex-content'), paragraph);
      await shot(page, `${tag}-5-codex`);
      expect(failures).toEqual([]);
      await context.close();
    }
});
