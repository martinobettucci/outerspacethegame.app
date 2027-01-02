/** @spec docs/BACKLOG.md#O1-98 | docs/DESIGN_SYSTEM_APP.md §14.147 | docs/MANUAL_PLAN.md §10.131 */
/** @verifies docs/BACKLOG.md#O1-98 | docs/DESIGN_SYSTEM_APP.md §14.147 | docs/MANUAL_PLAN.md §10.131 */
/**
 * Prepared `carrier` career at TIME_SCALE=300. Mouse, keyboard and finger, from
 * the home page. A probe is built and sent far, so that a craft is in flight and
 * the works strip is on the screen. Then the key that follows a craft is pressed
 * for a hull, the personal craft and the probe, on the two views of the chart,
 * on a desk, a tablet and a phone, in English and French.
 */
import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import { localRun } from '../localRun';
import { confirmSpend } from './confirmUnlock';
import { apart, FOLLOW_WORDS, followKey, followNote, followRingOf, headIsClear, press } from './followKey';
import { LANGUAGES, VIEWS, type Lang } from './views';

type Hand = 'click' | 'tap';
// The two ships of the start follow the language of the bridge. A probe keeps its name.
const CRAFT = { en: ['First hauler', 'Sovereign anchor', 'Probe'], fr: ['Premier cargo', 'Ancre souveraine', 'Probe'] } as const;
const MAIN = /^(Main|Navigation principale)$/;

async function signIn(page: Page, lang: Lang, hand: Hand) {
  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true })[hand]();
  await page.keyboard.type('jump-17936@atg.local');
  await page.keyboard.press('Tab');
  await page.keyboard.type('OrbitStage-47');
  await page.keyboard.press('Enter');
  const nav = page.getByRole('navigation', { name: MAIN });
  await expect(nav).toBeVisible({ timeout: 45_000 });
  if (lang === 'fr') {
    await page.getByRole('button', { name: 'Bridge settings', exact: true })[hand]();
    await page.getByRole('radio', { name: 'Français', exact: true })[hand]();
    await expect(nav).toHaveAccessibleName('Navigation principale');
    await page.keyboard.press('Escape');
  }
}

async function command(page: Page, name: string, hand: Hand) {
  await page.getByRole('navigation', { name: MAIN }).getByRole('button', { name: /^(Fleet|Flotte)/ })[hand]();
  const roster = page.getByRole('complementary', { name: /^(Fleet roster|Liste des vaisseaux)$/ });
  await roster.getByRole('button', { name: new RegExp('^' + name, 'i') }).first()[hand]();
  await page.getByRole('button', { name: /^(Command ship|Commander le vaisseau)$/ })[hand]();
  const helm = page.getByRole('complementary', { name, exact: true });
  await expect(helm).toBeVisible();
  return helm;
}

/** A level 1 pad on the home world, one probe from it, sent into deep space. */
async function sendProbe(page: Page) {
  const nav = page.getByRole('navigation', { name: MAIN });
  await nav.getByRole('button', { name: /Ormir/ }).click();
  await page.getByTestId('planet-canvas').locator('canvas').waitFor();
  const card = page.getByRole('region', { name: 'Construction cards' }).getByRole('article')
    .filter({ hasText: /^probe pad/i }).first();
  await card.hover({ position: { x: 16, y: 70 } });
  await page.waitForTimeout(400);
  await card.getByRole('button', { name: 'Place', exact: true }).click();
  await confirmSpend(page);
  const pier = page.getByRole('button', { name: /^Service pier 1/ });
  await expect(pier).toBeAttached({ timeout: 120_000 });
  await expect(page.getByLabel('Active works')).toHaveCount(0, { timeout: 120_000 });
  await pier.press('Enter');
  await page.getByRole('button', { name: 'Open orbital chart', exact: true }).click();
  const rack = page.getByRole('region', { name: 'Survey operations' });
  await rack.getByRole('button', { name: 'Probe level 1', exact: true }).click();
  await rack.getByRole('button', { name: 'Build probe', exact: true }).click();
  await confirmSpend(page);
  await rack.getByRole('button', { name: 'Send probe', exact: true }).click();
  await expect(page.locator('.galaxy-canvas canvas')).toBeFocused();
  // A long course inside the powered range: the flight outlasts the journey.
  for (let i = 0; i < 30; i++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  const review = page.getByRole('dialog', { name: 'Review course' });
  await review.getByRole('button', { name: 'Launch', exact: true }).click();
  await expect(review).toHaveCount(0);
  const strip = page.getByRole('region', { name: FOLLOW_WORDS.en.strip });
  await expect(strip).toBeVisible();
  // The panel of the world, on the right, leaves the strip whole too.
  await apart(page.locator('.galaxy-panel--body'), strip, 'world panel on the works strip');
}

/** Where the home world stands, against the middle of what the panel leaves. */
async function inTheFreePart(page: Page, helm: Locator) {
  const chart = page.getByTestId('galaxy-canvas');
  await expect.poll(async () => {
    const frame = (await chart.boundingBox())!, panel = (await helm.boundingBox())!;
    const home = (await page.locator('.galaxy-label--owned').first().boundingBox())!;
    const middle = (panel.x + panel.width + frame.x + frame.width) / 2;
    return Math.round(Math.abs(home.x + home.width / 2 - middle));
  }, { message: 'the followed craft stands in the middle of the free part' }).toBeLessThanOrEqual(8);
}

/** Tab until the wanted control holds the focus. */
async function tabTo(page: Page, target: Locator, keys: 'Tab' | 'Shift+Tab' = 'Tab') {
  for (let i = 0; i < 90 && !(await target.and(page.locator(':focus')).count()); i++) await page.keyboard.press(keys);
  await expect(target).toBeFocused();
}

async function dragChart(page: Page, helm: Locator) {
  const frame = (await page.getByTestId('galaxy-canvas').boundingBox())!, panel = (await helm.boundingBox())!;
  const x = (panel.x + panel.width + frame.x + frame.width) / 2, y = frame.y + frame.height * 0.7;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 90, y - 30, { steps: 6 });
  await page.mouse.up();
}

async function walk(page: Page, lang: Lang, hand: Hand, shot: (name: string) => Promise<unknown>, chart: string) {
  const words = FOLLOW_WORDS[lang], ring = followRingOf(page), hull = CRAFT[lang][0];
  for (const name of CRAFT[lang]) {
    const helm = await command(page, name, hand), key = followKey(helm, lang);
    // Choosing a craft follows it and says nothing.
    await expect(key).toHaveText(words.following);
    await expect(key).toHaveAttribute('aria-pressed', 'true');
    await expect(followNote(page)).toHaveCount(0);
    await headIsClear(page, helm, lang);
    const touch = (target: Locator) => target[hand]();
    await press(page, helm, lang, name, false, touch, async () => { if (name === hull) await shot(chart + '-off'); });
    await press(page, helm, lang, name, true, touch, async () => { if (name === hull) await shot(chart + '-on'); });
    await expect(ring).toHaveCount(0);
    if (name === hull) {
      await inTheFreePart(page, helm);
      await shot(chart + '-following');
    }
    await expect(followNote(page)).toHaveCount(0, { timeout: 10_000 });
  }

  // Dragging the chart stops the following, and the same sentence says it.
  const helm = await command(page, hull, hand), key = followKey(helm, lang);
  await inTheFreePart(page, helm);
  await press(page, helm, lang, hull, false, () => dragChart(page, helm));
  await shot(chart + '-dragged');
  // The keyboard alone: the key, the chart, its arrows, the key again.
  await tabTo(page, key);
  await press(page, helm, lang, hull, true, () => page.keyboard.press('Enter'));
  await inTheFreePart(page, helm);
  const canvas = page.locator('.galaxy-canvas canvas:visible');
  await tabTo(page, canvas, 'Shift+Tab');
  await press(page, helm, lang, hull, false, () => page.keyboard.press('ArrowLeft'));
  await tabTo(page, key);
  await press(page, helm, lang, hull, true, () => page.keyboard.press('Space'));
  await inTheFreePart(page, helm);

  // The panel of a world, on the right, leaves the works strip whole too.
  await page.getByRole('button', { name: /^(Close ship|Fermer la fiche du vaisseau)$/ })[hand]();
  await page.locator('.galaxy-label--owned').first()[hand]();
  const body = page.locator('.galaxy-panel--body');
  await expect(body).toBeVisible();
  await apart(body, page.getByRole('region', { name: words.strip }), 'world panel on the works strip');
  await shot(chart + '-world');
}

test('The key that follows a craft says what it does, on both views of the chart', async ({ page, browser, playwright }, info) => {
  test.setTimeout(900_000);
  const failures: string[] = [];
  const watch = (tab: Page) => {
    tab.on('pageerror', (e) => failures.push(e.message));
    tab.on('console', (m) => {
      if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)') &&
        !/THREE.WebGLRenderer: (Error creating|A WebGL context could not be)/i.test(m.text())) failures.push(m.text());
    });
  };
  const camera = (tab: Page, tag: string) => (name: string) =>
    tab.screenshot({ path: info.outputPath(tag + '-' + name + '.jpeg'), type: 'jpeg', quality: 90 });

  watch(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, 'en', 'click');
  await sendProbe(page);
  const origin = new URL(page.url()).origin;

  // --- Reduced motion: the ring is there and does not move ------------------
  const hull = CRAFT.en[0];
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const still = await command(page, hull, 'click');
  for (const on of [false, true]) {
    await press(page, still, 'en', hull, on, (key) => key.click(), async () => {
      const ring = followRingOf(page), first = (await ring.boundingBox())!;
      await page.waitForTimeout(300);
      expect(await ring.boundingBox()).toEqual(first);
    });
  }
  await expect(followRingOf(page)).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  // --- Both views of the chart, three screens, two languages ----------------
  const blind: Browser = await playwright.chromium.launch({
    executablePath: localRun('played').executablePath, args: ['--disable-webgl'],
  });
  try {
    for (const [chart, engine] of [['orrery', browser], ['backup', blind]] as const) {
      for (const [view, options] of VIEWS) {
        for (const lang of LANGUAGES) {
          await test.step(`${chart} ${view} ${lang}`, async () => {
            const context = await engine.newContext({ ...options, baseURL: origin });
            const tab = await context.newPage();
            watch(tab);
            const hand: Hand = view === 'phone' ? 'tap' : 'click';
            await signIn(tab, lang, hand);
            if (chart === 'backup') {
              await tab.getByRole('button', { name: /Backup radar|Radar de secours/ })[hand]();
              await expect(tab.locator('canvas[aria-label*="Backup display"], canvas[aria-label*="secours"]')).toBeVisible();
            }
            await walk(tab, lang, hand, camera(tab, `${view}-${lang}`), chart);
            await context.close();
          });
        }
      }
    }
  } finally {
    await blind.close();
  }
  expect(failures).toEqual([]);
});
