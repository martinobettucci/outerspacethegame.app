/** @spec docs/BACKLOG.md#O2-52 | docs/DESIGN_GUIDE.md §6.0 | docs/FLIGHT.md §20 | docs/DESIGN_SYSTEM_APP.md §14.148 | docs/MANUAL_PLAN.md §10.126 */
/** @verifies docs/BACKLOG.md#O2-52 | docs/DESIGN_GUIDE.md §6.0 | docs/FLIGHT.md §20 | docs/DESIGN_SYSTEM_APP.md §14.148 | docs/MANUAL_PLAN.md §10.126 */
/** Any migrated proof database, TIME_SCALE=3600. A new captain sends the first
 * hauler into deep space and reads the gauge three times on the way: once in
 * English, once in French, once in the fleet roster, then at the arrival. */
import { expect, test, type Locator } from '@playwright/test';
import { collectClipping } from '../tests/clipping';
import { openTab } from './shipTabs';
import { awaken, VIEWS, wheelIn, type Lang } from './views';
import { wheelTo } from './wheelTo';

for (const [view, use] of VIEWS) test.describe(view, () => {
  test.use(use);
  test('the tank falls during a flight and lands on the figure of the review', async ({ page }, info) => {
    test.setTimeout(280_000);
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    let lang: Lang = 'en';
    const say = (en: string, fr: string) => (lang === 'fr' ? fr : en);
    const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true });
    const press = (target: Locator) => view === 'phone' ? target.tap() : target.click();
    const shot = async (name: string, part: Locator) => {
      await page.waitForTimeout(400);
      await page.screenshot({ path: info.outputPath(`${view}-${name}.jpeg`), type: 'jpeg', quality: 92 });
      expect(await part.evaluate(collectClipping), name).toEqual([]);
    };
    const figure = (text: string) => Number(text.replace(/\s/g, '').replace(',', '.').match(/-?[\d.]+/)![0]);
    const helm = page.locator('.helm');
    const gauge = helm.locator('.helm-gauge').first();
    const trip = gauge.locator('.trip-fuel');
    const drum = helm.locator('.helm-scroll');
    /** One picture of the gauge, as the captain reads it: the three figures of the same second. */
    const read = async () => {
      const lines = (await gauge.innerText()).split('\n').map(s => s.trim()).filter(Boolean);
      const after = (label: string) => figure(lines[lines.indexOf(label) + 1]!);
      return {
        aboard: figure(lines.find(s => /\d+[.,]\d\/\d+/.test(s))!.replace(/^\D+/, '')),
        burn: after(say('Trip will still burn', 'Le trajet brûlera encore')),
        arrival: after(say('Left at the arrival', 'Restera à l’arrivée')),
      };
    };

    await awaken(page, `trip-${view}-${Date.now()}@atg.local`, 'en');
    await press(button('Fleet').first());
    await press(page.getByRole('button', { name: /First hauler/i }).first());
    await press(button('Command ship'));
    await openTab(helm, 'Flight', view === 'phone' ? { press: 'tap' } : {});
    await wheelIn(drum, gauge);
    await expect(trip).toHaveCount(0);
    await shot('01-at-rest', gauge);

    await press(button('Send ship'));
    // The chart of a phone opens on a wider field: each step covers more.
    for (let i = 0; i < (view === 'phone' ? 9 : 14); i++) await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    const review = page.getByRole('dialog', { name: 'Review course' });
    const line = async (label: string) =>
      figure(await review.locator('dt').filter({ hasText: label }).locator('+ dd').innerText());
    await expect(button('Launch')).toBeEnabled();
    const plan = { tank: await line('Fuel at launch'), burn: await line('Trip burn'), arrival: await line('At the arrival') };
    console.log(view, 'review', plan);
    expect(Math.abs(plan.tank - plan.burn - plan.arrival)).toBeLessThan(0.011);
    await shot('02-review', review);
    await press(button('Launch'));
    await expect(button('Change course')).toBeVisible({ timeout: 15_000 });

    const seen: Awaited<ReturnType<typeof read>>[] = [];
    const check = async (name: string) => {
      await wheelIn(drum, trip);
      const now = await read();
      console.log(view, name, now);
      // Each figure is rounded to a tenth on screen.
      expect(Math.abs(now.aboard - now.burn - now.arrival)).toBeLessThan(0.16);
      expect(Math.abs(now.arrival - plan.arrival)).toBeLessThan(0.06);
      expect(now.aboard).toBeLessThan(seen.at(-1)?.aboard ?? plan.tank + 0.06);
      seen.push(now);
      await shot(name, gauge);
    };
    await check('03-first-reading');
    await expect.poll(async () => (await read()).burn, { timeout: 90_000 }).toBeLessThan(plan.burn * 0.66);
    await check('04-second-reading');

    await press(button('Bridge settings'));
    await press(page.getByRole('radio', { name: 'Français', exact: true }));
    await page.keyboard.press('Escape');
    lang = 'fr';
    await expect.poll(async () => (await read()).burn, { timeout: 90_000 }).toBeLessThan(plan.burn * 0.4);
    await check('05-troisieme-lecture');

    // The roster gives the same three figures.
    await press(button('Flotte').first());
    const roster = page.locator('.fleet-watch-line .trip-fuel');
    await press(page.getByRole('button', { name: /Premier cargo/i }).first());
    await wheelTo(roster);
    await expect(roster).toContainText('Restera à l’arrivée');
    await shot('06-registre', roster);
    await press(button('Commander le vaisseau'));
    await openTab(helm, 'Flight', view === 'phone' ? { press: 'tap' } : {});

    await expect(button('Envoyer le vaisseau')).toBeVisible({ timeout: 120_000 });
    await wheelIn(drum, gauge);
    await expect(trip).toHaveCount(0);
    const landed = figure((await gauge.innerText()).split('\n').find(s => /\d+[.,]\d\/\d+/.test(s))!.replace(/^\D+/, ''));
    console.log(view, 'arrival', landed);
    // The wait at rest already burns a little.
    expect(landed).toBeLessThan(plan.arrival + 0.06);
    expect(landed).toBeGreaterThan(plan.arrival - 1.5);
    await shot('07-arrivee', gauge);
    expect(errors).toEqual([]);
  });
});

test('the Codex explains the fuel of a flight in both languages', async ({ page }, info) => {
  test.setTimeout(120_000);
  await awaken(page, `trip-codex-${Date.now()}@atg.local`, 'en');
  for (const [lang, chapter, title, phrase] of [
    ['en', 'Flight & settlement', 'Fuel during a flight', 'burns its fuel along the way'],
    ['fr', 'Tour de contrôle', 'Le carburant pendant un vol', 'brûle son carburant en route'],
  ] as const) {
    if (lang === 'fr') {
      await page.getByRole('button', { name: 'Bridge settings', exact: true }).click();
      await page.getByRole('radio', { name: 'Français', exact: true }).click();
      await page.keyboard.press('Escape');
    }
    await page.getByRole('button', { name: 'Codex', exact: true }).click();
    const reader = page.getByRole('dialog');
    await reader.getByRole('button', { name: chapter }).first().click();
    const article = reader.getByRole('article');
    const heading = article.getByRole('heading', { name: title });
    await article.hover();
    await wheelTo(heading);
    // The heading enters by the bottom edge: go on, so that its text is on the page too.
    await page.mouse.wheel(0, 420);
    await expect(heading).toBeInViewport();
    await expect(reader).toContainText(phrase);
    await page.screenshot({ path: info.outputPath(`codex-${lang}.jpeg`), type: 'jpeg', quality: 92 });
    await page.keyboard.press('Escape');
    await expect(reader).toBeHidden();
  }
});
