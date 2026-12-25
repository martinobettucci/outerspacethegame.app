/** @verifies docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §§6/10.89 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @verifies docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
import { collectClipping } from '../tests/clipping';
import { test, expect } from '@playwright/test';
import { aboard, button, key, shot, enter } from './channelSteps';

test.use({
  viewport:
    process.env.ATG_SMALL_VIEW === '1'
      ? { width: 1152, height: 720 }
      : process.env.ATG_FLOOR_VIEW === '1'
        ? { width: 1280, height: 800 }
        : { width: 1440, height: 900 },
});
test('Read the operational handbook, figures, exact rules and auction in both languages', async ({
  page,
}, proof) => {
  test.setTimeout(280000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await aboard(page, 'exchange-176');
  const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
  async function photo(id: string) {
    await page.waitForTimeout(1250);
    await shot(page, proof, id);
    // Observe the ink bounds only. Gameplay uses the public controls.
    const clipped = await page.locator('body').evaluate(collectClipping);
    if (clipped.length) console.log('CLIPPING', id, JSON.stringify(clipped));
    expect.soft(clipped, id + ' clipped controls').toEqual([]);
    console.log('SCREEN', id, JSON.stringify((await page.locator('body').innerText()).slice(0, 3200)));
  }
  await expect(nav).toBeVisible();
  for (const lang of ['en', 'fr'] as const) {
    const fr = lang === 'fr';
    if (fr) {
      await button(page, 'Bridge settings').click();
      await page.getByRole('radio', { name: 'Français', exact: true }).click();
      await expect(nav).toHaveAccessibleName('Navigation principale');

      await key(page, 'Escape');
    }

    await button(nav, 'Zemi').click();
    await expect(button(page, fr ? 'Retour à la galaxie' : 'Back to galaxy')).toBeVisible();
    await button(nav, 'Codex').click();
    const book = page.getByRole('dialog').filter({ has: page.locator('#ls-codex-title') });
    const chapter = book.locator('.ls-codex-nav__item:not([aria-describedby])');
    const article = book.locator('article.ls-codex-content');
    await expect(article).toBeVisible();
    const inventory = [
      ['deposits', 'Pont de prospection'],
      ['population', 'Anneau d’habitation'],
      ['efficiency', 'Salle des opérations'],
      ['buildings', 'Chantier de construction'],
      ['flight', 'Tour de contrôle'],
      ['discovery', 'Observatoire'],
      ['governance', 'Salle du conseil'],
      ['cargo', 'Terminal de fret'],
      ['gear', 'Atelier d’équipement'],
      ['exchange', 'Halle marchande'],
      ['bourse', 'Bourse galactique'],
      ['registry', 'Registre des chartes'],
      ['diplomacy', 'Salon des ambassades'],
      ['combat', 'Poste de défense'],
      ['audio', 'Cabine d’écoute'],
    ];
    const total = await chapter.count();
    expect(total).toBe(15);
    for (const [n, [id, frenchName]] of inventory.entries()) {
      const row = chapter.nth(n);
      if (fr) await expect(row).toHaveText(frenchName!);
      if (n % 2 && (await chapter.nth(n - 1).evaluate((node) => node === document.activeElement))) {
        await key(page, 'Tab');
        await expect(row).toBeFocused();
        await key(page, 'Enter');
      } else await row.click();
      await expect(row).toHaveAttribute('aria-current', 'true');
      await expect(article).toHaveAccessibleName((await row.textContent())!.trim());
      await expect(article.locator('.hb-inscription')).toHaveAttribute('lang', lang);
      if (id === 'buildings') {
        await expect(article.locator('li.ls-codex-fact strong').first()).toBeVisible();
        await expect(article).toContainText('mine', { ignoreCase: true });
      }
      if (id === 'exchange') {
        const inputs = article.getByRole('spinbutton');
        await expect(inputs).toHaveCount(3);
        await enter(inputs.nth(0), '1');
        await key(page, 'Tab');
        await page.keyboard.type('10');
        await key(page, 'Tab');
        await page.keyboard.type('4');
        const result = article.locator('output');
        await expect(result).toContainText(fr ? 'La première offre gagne' : 'Earlier bidder wins');
        await expect(result).toContainText(fr ? '4,2' : '4.2');
        await expect(result).toContainText(fr ? '5,8' : '5.8');
        await photo(lang + '-calculator');
        await enter(inputs.nth(2), '11');
        await expect(result).toContainText(fr ? 'La seconde offre gagne' : 'Later bidder wins');
      }
      if (['deposits', 'population', 'efficiency'].includes(id!)) {
        const plot = article.locator('figure svg[role="img"]').first();
        const bounds = await article.boundingBox();
        expect(bounds).not.toBeNull();
        await page.mouse.move(bounds!.x + bounds!.width * 0.62, bounds!.y + bounds!.height / 2);
        // Keep the same physical mouse wheel behaviour at all three bridge sizes.
        for (let spin = 0; spin < 10; spin++) {
          const box = await plot.boundingBox();
          expect(box).not.toBeNull();
          const delta = box!.y + box!.height / 2 - bounds!.y - bounds!.height / 2;
          if (Math.abs(delta) < 70) break;
          await page.mouse.wheel(0, Math.min(290, Math.max(-290, delta)));
          await page.waitForTimeout(170);
        }
        await expect(plot).toBeInViewport({ ratio: 0.85 });
        if (id === 'efficiency') await expect(plot).toHaveAccessibleName(fr ? /rendement de / : /efficiency /);
        await photo(lang + '-' + id + '-plot');
      }
      const details = article.locator('details');
      if (['efficiency', 'deposits', 'flight', 'bourse', 'combat', 'registry'].includes(id!))
        await photo(lang + '-' + id);
      for (const rule of await details.all()) {
        if (!(await rule.evaluate((node) => (node as HTMLDetailsElement).open)))
          await rule.locator('summary').click();
        await expect(rule).toHaveAttribute('open', '');
      }
      const plain = await article.innerText();
      const foreign = fr
        ? /\b(?:exact rule|your|you|the|none|with|input fee|unknown|open markets|use a|forever|click to|press the|before|and|days?|price|shield|select a|first watch)\b/i
        : /\b(?:Permet|Règle et formule|les|votre|vaisseau|chaque|une|avec|avant|première offre)\b/i;
      const match = foreign.exec(plain);
      if (match)
        console.log('LANGUAGE', lang, id, plain.slice(Math.max(0, match.index - 45), match.index + 70));
      expect.soft(match?.[0], lang + ' ' + id + ' stray language').toBeUndefined();
      console.log('BOOK', lang, id, JSON.stringify(plain.slice(0, 135)), await details.count());
      if (['combat', 'buildings', 'registry', 'gear', 'exchange'].includes(id!))
        await photo(lang + '-' + id + '-open');
    }
    await key(page, '/');
    const field = book.getByRole('searchbox');
    await expect(field).toBeFocused();
    await page.keyboard.type(fr ? 'bourse' : 'galactic exchange');
    await expect(book.getByRole('option').first()).toBeVisible();
    await key(page, 'Enter');
    await expect(article).toHaveAccessibleName(fr ? 'Bourse galactique' : 'Galactic Exchange');
    await button(book, fr ? 'Page précédente' : 'Previous page').click();
    await expect(chapter.last()).toHaveAttribute('aria-current', 'true');
    await button(book, fr ? 'Page suivante' : 'Next page').click();
    await expect(article).toHaveAccessibleName(fr ? 'Bourse galactique' : 'Galactic Exchange');
    await key(page, 'Escape');
    await expect(book).not.toBeVisible();
    await button(nav, fr ? 'Galaxie' : 'Galaxy').click();
  }
  expect(errors).toEqual([]);
});
