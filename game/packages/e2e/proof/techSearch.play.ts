/** @spec docs/BACKLOG.md#O1-109 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.192 | docs/MANUAL_PLAN.md §10.170 */
/** @verifies docs/BACKLOG.md#O1-109 | docs/DESIGN_SYSTEM_APP.md §14.192 */
/** A new captain searches and filters the technology tree of the home world, on a
 * desk and on a phone held sideways, in both languages. Mouse, keyboard and
 * finger only. A migrated database is enough. */
import { ALL_TECH_KEYS, TECH_NODES, technologySubject, titleTerm, type TechNodeKey } from '@atg/shared';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { awaken, LANGUAGES, VIEWS } from './views';

const NAV = /^(Main|Navigation principale)$/;
const count = (kind: string) => ALL_TECH_KEYS.filter((key) =>
  (TECH_NODES[key].kind === 'program' ? 'study' : TECH_NODES[key].kind) === kind).length;
const words = {
  en: {
    dna: /Technology DNA/, field: 'Search a technology', clearSearch: 'Clear the search', sentence: 'sunlight',
    one: '1 technology', none: 'Nothing matches.', everything: 'Clear everything',
    kinds: ['Buildings', 'Units', 'Accessories', 'Studies'],
  },
  fr: {
    dna: /ADN technologique/, field: 'Chercher une technologie', clearSearch: 'Effacer la recherche', sentence: 'GRACE AU SOLEIL',
    one: '1 technologie', none: 'Rien ne correspond.', everything: 'Tout effacer',
    kinds: ['Bâtiments', 'Unités', 'Accessoires', 'Études'],
  },
};

/** The share of a box that the chart keeps, in height. */
const chartShare = (tree: Locator, of: 'screen' | 'panel') =>
  tree.locator('.tech-tree-map__viewport').evaluate((chart, box) =>
    chart.clientHeight / (box === 'screen' ? window.innerHeight : chart.parentElement!.clientHeight), of);

/** Every key of the filter is large enough for a finger, and none leaves its line. */
async function reachable(tree: Locator) {
  expect(await tree.locator('.tech-filter button, .tech-filter input').evaluateAll((keys) =>
    keys.filter((key) => key.getBoundingClientRect().height > 0 && (key as HTMLElement).offsetHeight < 44)
      .map((key) => key.textContent))).toEqual([]);
  await expect.poll(() => tree.locator('.tech-filter').evaluate((line) => line.scrollWidth - line.clientWidth))
    .toBeLessThanOrEqual(1);
}

async function openChart(page: Page, dna: RegExp, press: (target: Locator) => Promise<void>) {
  const planets = page.getByRole('navigation', { name: NAV }).getByRole('group', { name: /^(Planets|Planètes)$/ });
  await press(planets.getByRole('button').first());
  await press(page.getByRole('button', { name: dna }).first());
  const tree = page.getByRole('dialog').filter({ has: page.locator('.tech-dossier') });
  await expect(tree.locator('.tech-tree-node')).toHaveCount(ALL_TECH_KEYS.length);
  return tree;
}

for (const [view, options] of VIEWS.filter(([name]) => name !== 'small')) for (const lang of LANGUAGES) {
  test(`search the technology tree · ${view} ${lang}`, async ({ browser }, info) => {
    test.setTimeout(240_000);
    const w = words[lang];
    const phone = view === 'phone';
    const context = await browser.newContext({ ...options, baseURL: info.project.use.baseURL });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const press = (target: Locator) => (phone ? target.tap() : target.click());
    const shot = async (label: string) => {
      await page.waitForTimeout(500);
      await page.screenshot({ path: info.outputPath(`${view}-${lang}-${label}.jpeg`), type: 'jpeg', quality: 94 });
    };

    await awaken(page, `tech-search-${view}-${lang}-${Date.now()}@atg.local`, lang);
    const tree = await openChart(page, w.dna, press);
    const field = tree.getByRole('searchbox', { name: w.field });
    const keys = tree.locator('.tech-tree-node');
    const found = tree.locator('.tech-tree-node:not([data-dimmed])');
    const status = tree.locator('.tech-filter__count');
    const sheet = tree.locator('.tech-dossier h3');
    const name = (key: TechNodeKey) => titleTerm(lang, technologySubject(key));
    const key = (node: TechNodeKey) =>
      keys.filter({ has: page.locator('strong', { hasText: new RegExp(`^${name(node)}$`) }) });
    const kind = (index: number) => tree.locator('.tech-filter__kind').nth(index);

    // The four kinds and their numbers, and no fact said twice.
    for (const [index, one] of (['building', 'unit_card', 'accessory', 'study'] as const).entries()) {
      await expect(kind(index)).toHaveAccessibleName(new RegExp(`${w.kinds[index]}\\s*${count(one)}`));
    }
    await expect(tree.locator('.tech-tree-counts span')).toHaveCount(2);
    await expect(tree).not.toContainText('Global');
    await reachable(tree);
    expect(await chartShare(tree, 'screen')).toBeGreaterThanOrEqual(0.5);
    await shot('whole');

    // A search by the sentence of purpose. The open file does not change by itself.
    const opened = await sheet.textContent();
    if (phone) await field.tap();
    else await page.keyboard.press('Tab');
    await expect(field).toBeFocused();
    await page.keyboard.type(w.sentence);
    await expect(keys).toHaveCount(1);
    await expect(keys).toContainText(name('solar_field'));
    await expect(keys).toBeInViewport();
    await expect(status).toHaveText(w.one);
    await expect(sheet).toHaveText(opened!);
    await shot('search');
    await press(tree.getByRole('button', { name: w.clearSearch }));
    await expect(keys).toHaveCount(ALL_TECH_KEYS.length);
    await expect(field).toBeFocused();

    // An accessory keeps its building, dimmed, which still opens its file.
    await page.keyboard.type(name('gear_hull_patch_kit'));
    await expect(key('gear_hull_patch_kit')).toBeVisible();
    await expect(key('workshop')).toHaveAttribute('data-dimmed', 'true');
    await shot('accessory');
    await press(key('workshop'));
    await expect(sheet).toHaveText(name('workshop'));
    await press(tree.getByRole('button', { name: w.clearSearch }));

    // Two kinds held together, then one state of the legend.
    const state = (await key('telescope').getAttribute('data-state'))!;
    await press(kind(0));
    await expect(found).toHaveCount(count('building'));
    await press(kind(3));
    await expect(found).toHaveCount(count('building') + count('study'));
    await shot('kinds');
    await press(tree.locator(`.tech-tree-legend button[data-state="${state}"]`));
    await expect(key('telescope')).toBeVisible();
    await expect(keys.and(tree.locator(`[data-state="${state}"]`))).toHaveCount(await found.count());
    // The open file stays when its key leaves the chart.
    await press(kind(0));
    await press(kind(3));
    await press(kind(2));
    await expect(sheet).toHaveText(name('workshop'));
    await shot('kind-and-state');

    // Nothing matches: one sentence, one key that clears everything.
    await press(field);
    await page.keyboard.type('zzzz');
    await expect(keys).toHaveCount(0);
    await expect(tree.locator('.tech-tree-empty p')).toHaveText(w.none);
    await shot('nothing');
    await press(tree.getByRole('button', { name: w.everything }));
    await expect(keys).toHaveCount(ALL_TECH_KEYS.length);
    await expect(tree.locator('.tech-filter button[aria-pressed="true"]')).toHaveCount(0);
    await expect(field).toBeFocused();

    if (!phone) {
      // « / » reaches the field; Escape empties it before it closes the window.
      await press(key('telescope'));
      await page.keyboard.press('/');
      await expect(field).toBeFocused();
      await expect(field).toHaveValue('');
      // The same screen at the compact desk and in a narrow window.
      for (const [label, size] of [['small', { width: 1152, height: 720 }], ['narrow', { width: 390, height: 844 }]] as const) {
        await page.setViewportSize(size);
        await reachable(tree);
        expect(await chartShare(tree, label === 'narrow' ? 'panel' : 'screen')).toBeGreaterThanOrEqual(0.5);
        await shot(`${label}-whole`);
        await press(kind(2));
        await shot(`${label}-kind`);
        await press(field);
        await page.keyboard.type('zzzz');
        await shot(`${label}-nothing`);
        await press(tree.getByRole('button', { name: w.everything }));
      }
      await page.setViewportSize(options.viewport!);
      await page.keyboard.type(w.sentence);
      await page.keyboard.press('Escape');
      await expect(field).toHaveValue('');
      await expect(tree).toBeVisible();
    }
    await page.keyboard.press('Escape');
    await expect(tree).toHaveCount(0);
    expect(errors).toEqual([]);
    await context.close();
  });
}
