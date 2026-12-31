/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** @verifies docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §4.2/§12 | docs/DAT.md §14.88 (the food is counted in real meals) */
/** @spec docs/BACKLOG.md#O6-49 | docs/DESIGN_GUIDE.md §12 | docs/DESIGN_SYSTEM_APP.md §14.104 | docs/MANUAL_PLAN.md §10.87 */
/** @verifies docs/BACKLOG.md#O6-49 | docs/DESIGN_GUIDE.md §12 | docs/DESIGN_SYSTEM_APP.md §14.104 | docs/MANUAL_PLAN.md §10.87 */
import { HOME_RESERVE_WARNING_DAYS } from '@atg/shared';
import { devices, expect as check, test, type Browser, type Locator, type Page } from '@playwright/test';
import { enter } from './channelSteps';
import { reveal } from './reach';
import { openTab } from './shipTabs';
import { pickOption } from './pickOption';

// The first scene is long to draw on a busy machine.
const expect = check.configure({ timeout: 40_000 });
const sizes = [['1440', 1440, 900], ['1152', 1152, 720]] as const;
// A phone shows the whole desktop layout scaled (O6.46): only a mobile context reproduces it.
const phone = { viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 }, isMobile: true,
  hasTouch: true, deviceScaleFactor: 3, userAgent: devices['Pixel 7'].userAgent, reducedMotion: 'reduce' as const };
test.use({ viewport: { width: 1440, height: 900 }, contextOptions: { reducedMotion: 'reduce' } });

type Lang = 'en' | 'fr';
const words = {
  en: { send: 'Send ship', command: 'Command ship', flight: 'Flight', low: /^Little stays on .+ after this launch/,
    food: /Real meals · \d+ d.*left/, open: 'You can still launch.',
    supplies: 'Founding supplies', goods: 'Real meals', nav: 'Fleet', desk: 'Fleets and expeditions', create: 'New fleet',
    name: 'Fleet name', save: 'Save fleet', saved: 'Fleet saved.', orbit: 'Orbit', body: 'Charted body',
    review: 'Review departure', back: 'Back', dispatch: 'Dispatch fleet', edit: 'Edit fleet', dissolve: 'Dissolve fleet',
    confirm: 'Confirm release', radio: 'English' },
  fr: { send: 'Envoyer le vaisseau', command: 'Commander le vaisseau', flight: 'Flight', low: /^Il reste peu sur .+ après ce départ/,
    food: /Vrais repas · Reste \d+ j/, open: 'Le départ reste possible.',
    supplies: 'Provisions de fondation', goods: 'Vrais repas', nav: 'Flotte', desk: 'Flottes et expéditions',
    create: 'Nouvelle flotte', name: 'Nom de la flotte', save: 'Enregistrer la flotte', saved: 'Flotte enregistrée.',
    orbit: 'Orbite', body: 'Astre répertorié', review: 'Vérifier le départ', back: 'Retour', dispatch: 'Envoyer la flotte',
    edit: 'Modifier la flotte', dissolve: 'Dissoudre la flotte', confirm: 'Confirmer la dissolution', radio: 'Français' },
};

// `prepareCareer.ts opening reserve launch`: a crewed expedition waited in port for two weeks.
test('A captain reads what a founding departure leaves at home, alone or with a fleet, in both languages, and still launches', async ({ page, browser }, info) => {
  test.setTimeout(600_000);
  const failures: string[] = [];
  /** The goods each strip names, without their amounts, by reading. */
  const goods: Record<string, string[]> = {};
  /** The tonnes of each good that leave, by reading: the single ship and the fleet. */
  const loads: Record<string, Record<string, number>> = {};
  const tonnes = (text: string) => Number(/([\d.,]+)\sT/.exec(text)![1]!.replace(',', '.'));
  let planet = '';

  const button = (root: Page | Locator, name: string | RegExp) =>
    root.getByRole('button', { name, exact: typeof name === 'string' });
  const shot = async (on: Page, name: string) => {
    await on.waitForTimeout(500);
    await on.screenshot({ path: info.outputPath(name + '.jpeg'), type: 'jpeg', quality: 92 });
  };
  const navOf = (on: Page) => on.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
  const signIn = async (on: Page) => {
    on.setDefaultTimeout(45_000);
    on.on('pageerror', (e) => failures.push(e.message));
    on.on('console', (m) => {
      if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) failures.push(m.location().url + ' ' + m.text());
    });
    await on.goto('/');
    await on.getByLabel('E-mail', { exact: true }).click();
    await on.keyboard.type(`opening-${process.env.ATG_OPENING_INDEX ?? '0'}@atg.local`);
    await on.keyboard.press('Tab');
    await on.keyboard.type('OrbitStage-47');
    await on.keyboard.press('Enter');
    await expect(navOf(on)).toBeVisible();
  };
  const speak = async (on: Page, lang: Lang) => {
    await button(on, /^(Bridge settings|Réglages de passerelle)$/).click();
    await on.getByRole('radio', { name: words[lang].radio, exact: true }).click();
    await on.keyboard.press('Escape');
    await expect(button(navOf(on), words[lang].nav)).toBeVisible();
  };
  const commandShip = async (on: Page, lang: Lang) => {
    await button(navOf(on), words[lang].nav).click();
    await button(on, /First Passage/).first().click();
    await button(on, words[lang].command).click();
    return on.getByRole('complementary', { name: 'First Passage' });
  };
  const named = async (note: Locator, key: string) => {
    goods[key] = (await note.locator('li').allInnerTexts()).map((line) => line.split(/:| · /)[0]!.trim()).sort();
    console.log(key, JSON.stringify(await note.innerText()));
  };

  /** The course review of the ship on its own. */
  const readWarning = async (on: Page, lang: Lang, frames: readonly (readonly [string, number, number])[]) => {
    const w = words[lang];
    const ship = await commandShip(on, lang);
    await openTab(ship, 'Flight');
    await button(ship, w.send).click();
    await on.locator(`button[aria-label$="${planet}"]`).filter({ visible: true }).first().click();
    const review = on.getByRole('dialog').filter({ has: on.getByRole('region', { name: w.supplies }) });
    const note = review.getByRole('note');
    await expect(note).toContainText(w.open);
    await expect(note.locator('strong')).toHaveText(w.low);
    await expect(note).toContainText(w.food);
    const go = review.locator('footer button').last();
    for (const [size, width, height] of frames) {
      if (size !== 'phone') await on.setViewportSize({ width, height });
      await named(note, `course-${lang}-${size}`);
      // The warning and the order are read together, without scrolling.
      await expect(note).toBeInViewport({ ratio: 1 });
      await expect(go).toBeInViewport({ ratio: 1 });
      await expect(go).toBeEnabled();
      expect(await review.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
      await shot(on, `02-warning-${lang}-${size}`);
      const bill = review.getByRole('region', { name: w.supplies });
      await reveal(on, bill);
      await expect(bill).toContainText(w.goods);
      // What leaves is the need of the table, less what it says is short.
      loads[`course-${lang}-${size}`] = Object.fromEntries(await Promise.all(
        (await bill.locator('tbody tr').all()).map(async (row) => {
          const cells = row.locator('td');
          const short = cells.nth(2).locator('strong');
          const taken = tonnes(await cells.nth(0).innerText()) - ((await short.count()) ? tonnes(await short.innerText()) : 0);
          // The name of the good, without the foods listed under it.
          return [await row.locator('th').evaluate((el) => el.firstChild!.textContent!.trim()), taken] as const;
        })));
      console.log(`load course-${lang}-${size}`, JSON.stringify(loads[`course-${lang}-${size}`]));
      await shot(on, `03-supplies-${lang}-${size}`);
    }
    if (frames[0]![0] !== 'phone') await on.setViewportSize({ width: 1440, height: 900 });
    return { review, go };
  };

  /** The same ship leaving with a fleet: the departure check says the same. */
  const fleetWarning = async (on: Page, lang: Lang, frames: readonly (readonly [string, number, number])[]) => {
    const w = words[lang];
    await button(navOf(on), w.nav).click();
    await button(on, w.desk).click();
    const desk = on.getByRole('region', { name: w.desk, exact: true });
    const pick = desk.locator('.wing-pick');
    await expect(pick).toHaveAttribute('aria-busy', 'false');
    if (!(await pick.getByRole('button', { name: /Homestead/ }).count())) {
      await button(desk, w.create).first().click();
      await enter(desk.getByLabel(w.name), 'Homestead');
      const members = desk.locator('.wing-edit button.wing-checkbox');
      const member = members.filter({ hasText: 'First Passage' });
      if ((await member.getAttribute('aria-pressed')) !== 'true') await member.click();
      // The hull inspected a moment ago is proposed too; the expedition leaves alone.
      for (const other of await members.filter({ hasNotText: 'First Passage' }).all())
        if ((await other.getAttribute('aria-pressed')) === 'true') await other.click();
      await button(desk, w.save).click();
      await expect(desk.getByText(w.saved)).toBeVisible();
    }
    await pick.getByRole('button', { name: /Homestead/ }).click();
    await button(desk, w.orbit).click();
    const charted = desk.getByLabel(w.body);
    await pickOption(charted, (await charted.locator('option').filter({ hasText: planet }).first().getAttribute('value'))!);
    await button(desk, w.review).click();
    const note = desk.getByRole('note');
    await expect(note.locator('strong')).toHaveText(w.low);
    await expect(note).toContainText(w.open);
    const send = button(desk, w.dispatch);
    for (const [size, width, height] of frames) {
      if (size !== 'phone') await on.setViewportSize({ width, height });
      await named(note, `fleet-${lang}-${size}`);
      const supply = desk.locator('.wing-check small').filter({ hasText: w.supplies });
      loads[`fleet-${lang}-${size}`] = Object.fromEntries((await supply.innerText()).replace(/\s+/g, ' ').split(' · ').slice(1)
        .map((part) => [part.replace(/ [\d.,]+ T$/, ''), tonnes(part)] as const));
      console.log(`load fleet-${lang}-${size}`, JSON.stringify(loads[`fleet-${lang}-${size}`]));
      await reveal(on, supply);
      await shot(on, `07-fleet-load-${lang}-${size}`);
      await reveal(on, note);
      await expect(send).toBeInViewport({ ratio: 1 });
      await expect(send).toBeEnabled();
      expect(await desk.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
      await shot(on, `06-fleet-${lang}-${size}`);
    }
    if (frames[0]![0] !== 'phone') await on.setViewportSize({ width: 1440, height: 900 });
    await button(desk, w.back).click();
    return desk;
  };

  const onPhone = async (from: Browser, look: (on: Page, lang: Lang) => Promise<unknown>) => {
    const context = await from.newContext(phone);
    const small = await context.newPage();
    await signIn(small);
    for (const lang of ['en', 'fr'] as const) {
      await speak(small, lang);
      await look(small, lang);
      await small.keyboard.press('Escape');
    }
    await context.close();
  };
  const small = [['phone', 390, 844]] as const;

  const codex = async (lang: Lang) => {
    await button(navOf(page), 'Codex').click();
    const book = page.getByRole('dialog', { name: 'Codex' });
    await enter(book.getByRole('searchbox'), lang === 'en' ? 'settlement' : 'navette');
    await book.getByRole('option', { name: lang === 'en' ? /Flight & settlement/ : /Tour de contrôle/ }).click();
    const text = book.getByRole('article').getByText(lang === 'en'
      ? /open its stock on the departure world\. You can still launch/
      : /ouvrir son stock sur le monde de départ\. Le départ reste possible/);
    await expect(text).toBeVisible();
    await reveal(page, text);
    await shot(page, `04-codex-${lang}`);
    await expect(book.getByRole('article')).toContainText(String(HOME_RESERVE_WARNING_DAYS));
    await page.keyboard.press('Escape');
  };

  await signIn(page);
  await speak(page, 'en');

  // Find a world to settle on the chart.
  const contacts = page.locator('.galaxy-label[data-body=planet]:not(.galaxy-label--owned)');
  await expect(contacts.first()).toBeVisible();
  for (const label of await contacts.allTextContents()) {
    const name = label.trim();
    await button(page, 'Inspect ' + name).click();
    const file = page.getByRole('complementary', { name, exact: true });
    await expect(file).toBeVisible();
    if ((await file.innerText()).includes('Wild world — colonizable')) planet = name;
    await button(file, 'Close contact').click();
    if (planet) break;
  }
  expect(planet).not.toBe('');

  // The crew is aboard. Its rations and the settlers board now.
  const ship = await commandShip(page, 'en');
  await openTab(ship, 'Berth');
  await button(ship, 'Provision').click();
  await expect(page.locator('.galaxy-notice')).toContainText('Loaded ·');
  await openTab(ship, 'Cabin');
  const settlers = ship.getByRole('region', { name: 'Settlers' });
  await button(settlers, /^Plan \d+k$/).click();
  await button(settlers, 'Embark').click();
  await expect(settlers).toContainText(/2\d\dk\/800k/);
  await shot(page, '01-aboard');

  const first = await readWarning(page, 'en', sizes);
  await page.keyboard.press('Escape');
  await expect(first.review).toHaveCount(0);
  await codex('en');
  await fleetWarning(page, 'en', sizes);
  await speak(page, 'fr');
  await codex('fr');
  const desk = await fleetWarning(page, 'fr', sizes);
  await onPhone(browser, (on, lang) => fleetWarning(on, lang, small));

  // The single departure needs the ship out of the fleet again.
  await button(navOf(page), words.fr.nav).click();
  await button(page, words.fr.desk).click();
  await desk.locator('.wing-pick').getByRole('button', { name: /Homestead/ }).click();
  await button(desk, words.fr.edit).click();
  await button(desk, words.fr.dissolve).click();
  await button(desk, words.fr.confirm).click();
  await expect(desk.locator('.wing-pick').getByRole('button', { name: /Homestead/ })).toHaveCount(0);
  await onPhone(browser, (on, lang) => readWarning(on, lang, small));
  await speak(page, 'fr');
  const { go } = await readWarning(page, 'fr', sizes);

  // Alone or with a fleet, at every size, the same goods run short.
  for (const lang of ['en', 'fr'] as const) {
    const readings = Object.entries(goods).filter(([key]) => key.includes(`-${lang}-`));
    expect(readings.length).toBeGreaterThanOrEqual(lang === 'en' ? 5 : 6);
    for (const [key, list] of readings) expect(list, key).toEqual(goods[`course-${lang}-1440`] ?? goods[`course-${lang}-phone`]);
  }

  // The fleet check names the load of the single ship, good by good. The
  // table rounds to a tenth and the residents keep eating between readings.
  for (const [key, load] of Object.entries(loads).filter(([key]) => key.startsWith('fleet-'))) {
    const alone = loads[key.replace('fleet-', 'course-')]!;
    expect(Object.keys(load).sort(), key).toEqual(Object.keys(alone).sort());
    for (const [good, tons] of Object.entries(load))
      expect(Math.abs(tons - alone[good]!), `${key} ${good}: ${tons} for ${alone[good]}`).toBeLessThanOrEqual(0.2);
  }
  expect(Object.keys(loads).length).toBe(12);

  // A warning, never a refusal.
  await go.click();
  await expect(page.locator('.galaxy-notice')).toContainText('Route');
  await shot(page, '05-departed');
  expect(failures).toEqual([]);
});
