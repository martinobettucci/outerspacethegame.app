/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @verifies docs/BACKLOG.md#O6-90 | docs/BACKLOG.md#O6-94 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** New Sovereign, migrated universe, clock ×1. Leave both sites under
 * construction during the visit. The scaled landscape bridge is exercised
 * separately in onePad, garrisonAmmo and crusaderDeck. */
import { expect as check, test, type Locator, type Page } from '@playwright/test';
import { planetTechAvailability } from '@atg/shared';
import { confirmSpend, confirmUnlock } from './confirmUnlock';
import { openingReading, pickSite, plan, workAmounts } from './phoneReadings';
import { awaken, VIEWS } from './views';

const phone = process.env.ATG_PHONE_VIEW === '1', small = process.env.ATG_SMALL_VIEW === '1';
const viewport = phone ? { width: 390, height: 844 } : VIEWS[small ? 1 : 0][1].viewport;
const fr = process.env.ATG_PROOF_LANG === 'fr', lang = fr ? 'fr' : 'en';
const view = phone ? 'phone' : small ? 'small' : 'wide';
const expect = check.configure({ timeout: 30_000 });
test.use({ viewport, hasTouch: phone, isMobile: false, actionTimeout: 40_000 });

/** Choose the starter by the same public rule as in the stage visit. */
function starter() {
  const tag = 'fit-' + view + '-' + lang + '-' + Date.now();
  for (let i = 0; i < 800; i++) {
    const email = tag + '-' + i + '@atg.local';
    const world = planetTechAvailability('atg-dev-universe-0001:starter:' + email);
    if ((world.maxLevel.get('waterworks') ?? 0) >= 2) return email;
  }
  throw Error('No starter with a waterworks');
}

async function press(key: Locator) {
  if (phone) await key.tap();
  else await key.click();
}

const fleetBands = [
  '.atg-fleet', '.atg-roster', '.atg-roster > header', '.fathom-watch-mode', '.fathom-watch-mode__key', '.fleet-watch-search', '.atg-fleet-list', '.fleet-choice',
  '.atg-vessel', '.atg-fleet-heading', '.atg-fleet-heading h2', '.bridge-eyepiece', '.atg-vessel-stage', '.atg-turn', '.atg-turn button',
  '.atg-fleet-details', '.atg-flight-readout', '.atg-flight-readout > div', '.fleet-watch-line',
  '.watch-supplies', '.supply-strip', '.fleet-orders', '.atg-fleet-actions', '.atg-fleet-actions p',
  '.atg-fleet-actions > button', '.atg-fleet-link',
];
const defenseBands = [
  '.def', '.def-header', '.def-title', '.def-header nav', '.def-btn', '.def-inline', '.def-banner',
  '.def-notice', '.def-grid', '.def-lane', '.def-roster', '.def-choice', '.def-machines', '.def-machine',
  '.def-cover', '.def-card', '.def-body', '.def-report-frame', '.fw-bay', '.fw-empty', '.fw-tuner',
  '.fw-fire', '.fw-field', '.fw-order', '.fw-log',
];

test('the first view fits · ' + view + ' · ' + lang, async ({ page }, info) => {
  test.setTimeout(360_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const shot = (name: string) => page.screenshot({ path: info.outputPath(view + '-' + lang + '-' + name + '.jpeg'),
    type: 'jpeg', quality: 93 });
  const nav = await awaken(page, starter(), lang);
  const station = (name: string) => press(nav.getByRole('button', { name, exact: true }));
  const record = (name: string, body: unknown) =>
    info.attach(name + '.json', { contentType: 'application/json', body: JSON.stringify(body, null, 2) });

  async function measure(name: string, bands: string[]) {
    const measured = await page.evaluate(async selectors => {
      await document.fonts.ready;
      return {
        width: innerWidth, height: innerHeight, page: document.documentElement.scrollWidth,
        bands: selectors.flatMap(selector => [...document.querySelectorAll(selector)].flatMap(element => {
          const { left, right, width, height } = element.getBoundingClientRect();
          if (!width || !height || !element.clientWidth) return [];
          return [{ selector, left, right, width, content: element.scrollWidth, room: element.clientWidth }];
        })),
      };
    }, ['.ls-shell', '.ls-ribbon', '.ls-command-rail', ...bands]);
    await record(name, measured);
    expect(measured.width).toBe(viewport.width);
    expect(measured.height).toBe(viewport.height);
    expect(measured.page).toBeLessThanOrEqual(viewport.width);
    expect(measured.bands.some(b => b.selector === bands[0])).toBe(true);
    expect(measured.bands.filter(b => b.left < -1 || b.right > viewport.width + 1 ||
      (b.selector !== '.def-report-frame' && b.content > b.room + 1)), name).toEqual([]);
    await shot(name);
  }

  await station(fr ? 'Flotte' : 'Fleet');
  const fleet = page.locator('.atg-fleet');
  await expect(fleet.locator('.atg-vessel canvas').first()).toBeVisible();
  await expect(fleet.locator('.atg-roster h1')).toBeInViewport({ ratio: .99 });
  await measure('01-fleet', fleetBands);
  await press(fleet.locator('.fleet-choice').filter({ hasText: fr ? /Premier cargo/ : /First hauler/ }));
  await expect(fleet.locator('.watch-supplies')).toBeVisible();
  const helm = fleet.locator('.atg-fleet-actions > button').last();
  for (let i = 0; i < 55 && !await helm.and(page.locator(':focus')).count(); i++) await page.keyboard.press('Tab');
  await expect(helm).toBeFocused();
  await expect(helm).toBeInViewport({ ratio: .99 });
  await expect(fleet.locator('.atg-fleet-actions p')).not.toContainText(/(?:cold|gas|hot)_engine/);
  await measure('02-instruments', fleetBands);

  await station(fr ? 'Défense' : 'Defense');
  const header = page.locator('.def-header');
  await expect(header.locator('h1')).toBeInViewport({ ratio: .99 });
  for (const [tab, body] of [
    ['Contacts', '.def-grid'],
    [fr ? 'Combats' : 'Battles', '.fw-empty,.fw-bay'],
    [fr ? 'Garnison' : 'Garrison', '.def-ground'],
    [fr ? 'Rapports' : 'Reports', '.def-reports'],
  ] as const) {
    const key = header.getByRole('button', { name: new RegExp('^' + tab) });
    await press(key);
    await expect(key).toHaveAttribute('aria-pressed', 'true');
    await expect(key).toBeInViewport({ ratio: .99 });
    await expect(page.locator(body)).toBeVisible();
    await expect(page.locator('.def-loading,.def-center-error[role=status]')).toHaveCount(0);
    await expect(page.locator('.def-center-error[role=alert]')).toHaveCount(0);
    await measure('03-' + tab, defenseBands);
  }

  const visit = async () => {
    await press(nav.getByRole('group', { name: fr ? 'Planètes' : 'Planets', exact: true }).getByRole('button').first());
    await expect(page.getByTestId('planet-canvas').locator('canvas')).toBeVisible({ timeout: 60_000 });
    await expect(page.getByTestId('first-steps-hint')).toBeInViewport({ ratio: .99 });
  };
  await visit();
  /** @verifies docs/BACKLOG.md#O6-94 | docs/DESIGN_SYSTEM_APP.md §§7, 14.172 */
  const tree = page.getByRole('dialog', { name: fr ? 'Constellation technologique' : 'Technology Constellation' });
  await press(page.getByRole('button', { name: fr ? /ADN technologique/ : /Technology DNA/ }));
  await expect(tree.locator('.tech-tree-node').first()).toBeVisible();
  // The title keeps whole words: two lines at most.
  expect((await tree.locator('h2').first().boundingBox())!.height).toBeLessThan(60);
  // Chart and dossier are both in sight, one under the other in a narrow window.
  const chart = (await tree.locator('.tech-tree-map__viewport').boundingBox())!;
  const dossier = (await tree.locator('.tech-dossier').boundingBox())!;
  expect(chart.width).toBeGreaterThan(300);
  expect(chart.height).toBeGreaterThan(160);
  if (phone) expect(dossier.y).toBeGreaterThan(chart.y + chart.height - 1);
  else expect(dossier.x).toBeGreaterThan(chart.x + chart.width - 1);
  await measure('03b-technology', ['.tech-tree-shell', '.tech-tree-shell .hw-window__header', '.tech-tree-counts', '.tech-tree-counts span',
    '.tech-tree-map', '.tech-tree-map__toolbar', '.tech-dossier', '.tech-dossier__header']);
  await page.keyboard.press('Escape');
  await expect(tree).toHaveCount(0);
  await plan(page, phone, 'waterworks', 'unlockable');
  await confirmUnlock(page, 'keyboard');
  await plan(page, phone, 'waterworks', 'placeable');
  await press(page.getByRole('dialog').getByRole('button', { name: fr ? /^eau/i : /^water/i }).first());
  if (phone) await expect(page.getByTestId('planet-canvas').locator('canvas')).toBeFocused();
  const plot = page.getByRole('button', { name: /^\S+ 7 —/ });
  await pickSite(page, plot, phone);
  await confirmSpend(page);
  await page.mouse.move(2, 2);
  await expect(plot).toHaveAttribute('data-occupied', 'true');
  const hint = page.getByTestId('first-steps-hint');
  const label = page.locator('.work-beacon').filter({ hasText: /^07$/ });
  // Wait for the confirmation to give way to the help, then measure its
  // neighbours together. Neither the map nor the sheet has been scrolled.
  await expect(hint).toBeInViewport({ ratio: .99 });
  await expect(label).toBeInViewport({ ratio: .99 });
  await pickSite(page, plot, phone);
  const sheet = page.locator('.ls-building-panel'), stage = sheet.locator('.site-stage');
  await expect(stage.locator('strong')).toContainText(fr ? 'Terrassement' : 'Groundworks');
  await record('04-plot', await openingReading(page, plot, '07'));
  await workAmounts(sheet.getByTestId('works-account'), fr);
  await shot('04-plot');
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);

  await plan(page, phone, 'probe_pad', 'placeable');
  await confirmSpend(page);
  const pier = page.getByRole('button', { name: fr ? /^Ponton de service 1/ : /^Service pier 1/ });
  await expect(pier).toHaveCount(1);
  await station(fr ? 'Flotte' : 'Fleet');
  await expect(fleet).toBeVisible();
  await visit();
  await expect(pier).toBeInViewport({ ratio: .99 });
  await record('05-pier', { header: await page.locator('.planet-plaque').boundingBox(), pier: await pier.boundingBox() });
  await shot('05-pier');
  await pickSite(page, pier, phone);
  await expect(sheet.locator('h3').first()).toContainText(fr ? /rampe de sondes/i : /probe pad/i);
  await expect(sheet.locator('.site-stage strong')).toBeInViewport({ ratio: .99 });
  await shot('06-direct-pick');
  expect(errors).toEqual([]);
});
