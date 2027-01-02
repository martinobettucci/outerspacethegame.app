/** @spec docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-77 | docs/DESIGN_SYSTEM_APP.md §14.129 */
/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @verifies docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/**
 * A captain reads the population of Draxath, its statistics and the last
 * departure review, in English then in French, from the home page with the
 * mouse and the keyboard only. No order is sent. Run it on the same prepared
 * career as evacuation.play.ts, before that journey releases the world.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { wheelTo } from './wheelTo';
import { openTab } from './shipTabs';
import { partyOf, readTabs } from './statsTabs';

test.use({ viewport: { width: 1280, height: 800 } });

/** A head count in thousands, or a bare zero. */
const HEADS = /^(0|\d{1,3}([,\u202f]\d{3})*([.,]\d{1,3})?k)$/;

const WORDS = {
  en: {
    nav: 'Main', stats: 'Planet stats', roster: 'Fleet roster', command: 'Command ship',
    cabin: 'Settlers', unit: 'thousands', slider: 'People to embark', seats: /(0|\d[\d,]*k) (stay home|seats)/,
    review: 'Review departure', dialog: 'Review abandonment', keep: 'Keep the colony',
    travellers: 'Who travels',
  },
  fr: {
    nav: 'Navigation principale', stats: 'Bilan planétaire', roster: 'Liste des vaisseaux',
    command: 'Commander le vaisseau', cabin: 'Colons', unit: 'milliers', slider: 'Passagers à embarquer',
    seats: /(0|\d[\d\u202f]*k) (restent|places)/,
    review: 'Vérifier le départ', dialog: 'Vérifier l’abandon', keep: 'Garder la colonie',
    travellers: 'Qui voyage',
  },
} as const;

test('Population reads in thousands on the colony, its statistics and the departure review', async ({
  page,
}, info) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (response) => {
    if (response.status() >= 400 && response.status() !== 401)
      errors.push(response.status() + ' ' + new URL(response.url()).pathname);
  });
  const key = (value: string) => page.keyboard.press(value);
  const button = (name: string | RegExp, root: Page | Locator = page) =>
    root.getByRole('button', { name, exact: typeof name === 'string' });
  async function shot(name: string) {
    await page.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 94 });
    expect(errors).toEqual([]);
  }

  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).click();
  await page.keyboard.type('atlas-30476766@atg.local');
  await key('Tab');
  await page.keyboard.type('OrbitStage-47');
  await key('Enter');
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();

  for (const lang of ['en', 'fr'] as const) {
    const words = WORDS[lang];
    if (lang === 'fr') {
      await button('Bridge settings').click();
      await page.getByRole('radio', { name: 'Français', exact: true }).click();
      await key('Escape');
    }
    const nav = page.getByRole('navigation', { name: words.nav });
    await button(/Draxath/, nav).click();
    await expect(page.getByTestId('planet-canvas').locator('canvas')).toBeVisible();

    // The colony panel.
    const plaque = page.locator('[data-desk="population"] .insp-reading').first();
    await wheelTo(plaque);
    await expect(plaque).toHaveText(/^\d[\d,\u202f]*k \/ \d[\d,\u202f]*k$/);
    await shot(lang + '-01-colony');

    // The statistics.
    await button(words.stats).click();
    const ledger = page.getByRole('dialog', { name: words.stats });
    await ledger.getByRole('tab', { name: 'Population' }).click();
    await expect(ledger.locator('.residents-total')).toHaveText(/^\d[\d,\u202f]*k (of|sur) \d[\d,\u202f]*k$/);
    const ages = await ledger.getByTestId('residents').locator('.people-flow__box b').allInnerTexts();
    expect(ages.length).toBeGreaterThan(0);
    for (const age of ages) expect(age).toMatch(HEADS);
    await shot(lang + '-02-statistics');
    await ledger.getByRole('tab', { name: lang === 'fr' ? 'Travail' : 'Work' }).click();
    for (const part of await ledger.getByTestId('adults-bar').locator('b').allInnerTexts()) expect(part).toMatch(HEADS);
    await shot(lang + '-03-employment');
    await readTabs(ledger, (item) => item.click(), (name) => shot(lang + '-03-' + name));
    await key('Escape');

    // The settlers cabin and the last departure review.
    await key('f');
    await button(/Steel Dawn/, page.getByRole('complementary', { name: words.roster })).click();
    await button(words.command).click();
    await openTab(page.getByRole('complementary', { name: 'Steel Dawn' }), 'Cabin');
    const cabin = page
      .getByRole('complementary', { name: 'Steel Dawn' })
      .getByRole('region', { name: words.cabin, exact: true });
    const field = cabin.getByRole('spinbutton').first();
    await wheelTo(field);
    await expect(field).toHaveAccessibleName(new RegExp('\\(' + words.unit + '\\)$'));
    // The field keeps the plain number; the unit stands beside it.
    await expect(field).toHaveValue(/^\d+$/);
    await expect(cabin.locator('.people-unit').first()).toHaveText('k');
    const slider = cabin.getByRole('slider', { name: words.slider });
    await wheelTo(slider);
    await slider.click();
    await key('End');
    await expect(cabin.locator('.passenger-range').first()).toContainText(words.seats);
    await shot(lang + '-04-cabin');

    const leave = button(words.review, cabin);
    if (await leave.count()) {
      await wheelTo(leave);
      await leave.click();
      const review = page.getByRole('dialog', { name: words.dialog });
      const party = await partyOf(review.getByRole('list', { name: words.travellers }));
      expect(party.length).toBeGreaterThan(0);
      for (const figure of party) expect(figure).toMatch(HEADS);
      await shot(lang + '-05-departure');
      await button(words.keep, review).click();
      await expect(review).toHaveCount(0);
    } else {
      // Flooring three age groups can keep one or two units at home: no
      // departure is offered then, and the report must say so.
      await expect(cabin.locator('.passenger-range').first()).toContainText(/[12]k (stay home|restent)/);
      info.annotations.push({ type: 'not reached', description: lang + ': departure review, residents remain' });
    }
  }
  expect(errors).toEqual([]);
});
