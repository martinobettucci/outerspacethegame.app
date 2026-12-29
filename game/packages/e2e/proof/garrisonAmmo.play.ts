/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @verifies docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @spec docs/BACKLOG.md#O4-25 | docs/BACKLOG.md#O5-26 | docs/COMBAT.md §30 | docs/DESIGN_SYSTEM_APP.md §§14.152–14.153 | docs/MANUAL_PLAN.md §§10.130/10.132 */
/** @verifies docs/BACKLOG.md#O4-25 | docs/BACKLOG.md#O5-26 | docs/COMBAT.md §30 | docs/DESIGN_GUIDE.md §§3.4.1/10.1.1 | docs/DAT.md §14.151 | docs/DESIGN_SYSTEM_APP.md §§14.152–14.153 | docs/MANUAL_PLAN.md §§10.130/10.132 */
/** @spec docs/BACKLOG.md#O5-43 | docs/DESIGN_SYSTEM_APP.md §14.191 */
/** @verifies docs/BACKLOG.md#O5-43 | docs/DESIGN_SYSTEM_APP.md §14.191 | docs/MANUAL_PLAN.md §10.169 */
/**
 * From the home page, with the mouse, the wheel and the keyboard only, or a
 * finger on a phone.
 *  - "worlds": migrated database, seed, proof/garrisonAmmo.sql, TIME_SCALE=3600.
 *    Three demonstration worlds: full fire, half fire, dry. Then the figures of a
 *    unit before paying, the Codex, and the staff of a telescope.
 *  - "battle" and "last shot": career "combat", a fresh copy each, TIME_SCALE=2.
 *    The turret of Velix fires at Vanguard. "last shot" starts with 0.5 T of ore
 *    in Velix, enough for one shot: after it the battery is dry.
 */
import { expect as check, test, type Browser, type Locator, type Page, type TestInfo } from '@playwright/test';
import { collectClipping } from '../tests/clipping';
import { reveal } from './reach';
import { VIEWS, type Lang } from './views';
import { blockOf } from '../tests/panelBlocks';

const expect = check.configure({ timeout: 45_000 });
const LUCKY = process.env.ATG_LUCKY ?? 'lucky-142@atg.local';
const [wide, small, phone] = VIEWS;

async function captain(page: Page, info: TestInfo, view: string, lang: Lang, email: string, password: string) {
  const say = <T>(en: T, french: T) => (lang === 'fr' ? french : en);
  const finger = view === 'phone';
  const press = async (at: Locator) => {
    await expect(at).toBeVisible();
    if (finger) await at.tap();
    else await at.click();
  };
  const button = (name: string | RegExp, root: Page | Locator = page) =>
    root.getByRole('button', { name, exact: typeof name === 'string' });
  const shot = async (label: string) => {
    await page.waitForTimeout(700);
    await page.screenshot({ path: info.outputPath(`${view}-${lang}-${label}.jpeg`), type: 'jpeg', quality: 90 });
  };
  await page.goto('/');
  await press(page.getByLabel('E-mail', { exact: true }));
  await page.keyboard.type(email);
  await page.keyboard.press('Tab');
  await page.keyboard.type(password);
  await page.keyboard.press('Enter');
  const nav = page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
  await expect(nav).toBeVisible();
  if (lang === 'fr') {
    await press(button('Bridge settings'));
    await press(page.getByRole('radio', { name: 'Français', exact: true }));
    await expect(nav).toHaveAccessibleName('Navigation principale');
    await page.keyboard.press('Escape');
  }
  const worlds = nav.getByRole('group', { name: say('Planets', 'Planètes'), exact: true }).getByRole('button');
  const garrison = page.getByRole('region', { name: say('Surface command', 'Commandement au sol') });
  const openGarrison = async () => {
    await press(button(say('Defense', 'Défense'), nav));
    await press(button(say('Garrison', 'Garnison')));
    await expect(garrison).toBeVisible();
  };
  const turret = () => button(say(/^Light turret/, /^Tourelle légère/), garrison).first();
  const card = page.getByTestId('ammunition');
  return { say, finger, press, button, shot, nav, worlds, garrison, openGarrison, turret, card };
}

function watchFaults(page: Page, faults: string[]) {
  page.on('pageerror', (e) => faults.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('401 (Unauthorized)')) faults.push(m.text());
  });
}

const WORLDS = [
  {
    name: 'full', email: 'demo@atg.local', password: 'demo-password-1',
    en: [/Full fire/, /75 shots left, 7 of them at 100%/, /Next shot: 0\.4\s?T ore, 0\.1\s?T light steel/],
    fr: [/Plein feu/, /75 tirs possibles, dont 7 à 100\s%/, /Prochain tir : 0,4\s?T minerai, 0,1\s?T acier léger/],
  },
  {
    name: 'half', email: LUCKY, password: 'demo-password-3',
    en: [/Fire at 50%/, /75 shots left/, /Add 0\.1\s?T of carbon for 75% fire\. Light steel gives full fire\./],
    fr: [/Feu à 50\s%/, /75 tirs possibles/, /Ajoutez 0,1\s?T de carbone pour un feu à 75\s%\. Avec acier léger, plein feu\./],
  },
  {
    name: 'dry', email: 'neighbor@atg.local', password: 'demo-password-2',
    en: [/No ore: this unit does not fire/, /Add 0\.25\s?T of ore to fire\./],
    fr: [/Sans minerai : cette unité ne tire pas/, /Ajoutez 0,25\s?T de minerai pour tirer\./],
  },
] as const;

for (const [view, use] of [wide, small, phone]) {
  test.describe(`${view} worlds`, () => {
    test.use({ ...use, contextOptions: { reducedMotion: 'reduce' } });
    for (const lang of ['en', 'fr'] as const) {
      test(`worlds: the three batteries and the staff setting, ${view} ${lang}`, async ({ browser }, info) => {
        test.setTimeout(480_000);
        for (const world of WORLDS) await readBattery(browser, info, view, use, lang, world);
      });
    }
  });
}

async function readBattery(browser: Browser, info: TestInfo, view: string,
  use: (typeof VIEWS)[number][1], lang: Lang, world: (typeof WORLDS)[number]) {
  const context = await browser.newContext({ ...use, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.setDefaultTimeout(45_000);
  const faults: string[] = [];
  watchFaults(page, faults);
  const at = await captain(page, info, view, lang, world.email, world.password);
  const { say, press, button, shot } = at;
  await at.openGarrison();
  await press(at.turret());
  await expect(at.card).toBeVisible();
  for (const line of world[lang]) await expect(at.card).toContainText(line);
  if (world.name !== 'full') await expect(at.turret()).toContainText(world.name === 'dry'
    ? say('No ore', 'Sans minerai') : say('Fire at 50%', 'Feu à 50 %'));
  await reveal(page, at.card);
  await shot(`${world.name}-1-battery`);
  expect(await page.locator('.def').evaluate(collectClipping)).toEqual([]);

  if (world.name === 'half') {
    // What the unit needs to fire, read before any payment.
    await press(button('Production', at.garrison));
    await press(button(say(/Light turret/, /Tourelle légère/), at.garrison));
    const about = page.locator('.def .about-more').last();
    await reveal(page, about.locator('summary'));
    await press(about.locator('summary'));
    await expect(about).toContainText(say('Ore a shot (50% fire)', 'Minerai par tir (50 % du feu)'));
    await expect(about).toContainText(say('Adding carbon (75% fire)', 'carbone (75 % du feu)'));
    await reveal(page, about.locator('dl'));
    await shot('figures-before-paying');

    await press(button('Codex'));
    const codex = page.getByRole('dialog', { name: 'Codex' });
    const fold = codex.locator('details').filter({ hasText: say('One shot at level 1', 'Un tir au niveau 1') });
    await reveal(page, fold.locator('summary'));
    await press(fold.locator('summary'));
    await expect(fold).toContainText(say('ore 0.4 T', 'minerai 0,4'));
    await reveal(page, fold.locator('li').first());
    await shot('codex');
    await page.keyboard.press('Escape');

    // O5.26: the staff setting of a service says where more people stop helping.
    const panel = page.getByRole('region', { name: say('Building settings', 'Réglages du bâtiment') });
    const tile = button(new RegExp(`^${say('Tile', 'Case')} \\d+ — ${say('Telescope', 'Télescope')}`, 'i')).first();
    // The telescope stands on the world of birth, the first of the list.
    await press(at.worlds.first());
    await expect(tile).toBeAttached();
    await tile.press('Enter');
    const shift = blockOf(panel, 'shift');
    // O5.43: the best crew is the mark of the slider and the word of its key.
    await expect(shift.locator('.crew-slider__mark')).toBeVisible();
    await expect(shift.locator('.crew-slider__best')).toHaveText(say(/^(Best crew|Take everyone)/, /^(Meilleure équipe|Prendre tout)/));
    const rule = shift.locator('.crew-slider__note').last();
    const field = shift.getByRole('spinbutton');
    await reveal(page, field);
    await press(field);
    await page.keyboard.press('Control+a');
    await page.keyboard.type('20');
    await expect(rule).toContainText(say('add nothing here', 'n’apportent rien ici'));
    await reveal(page, rule);
    await shot('telescope-staff');
  }
  expect(faults).toEqual([]);
  await context.close();
}

const BATTLES = [
  ['wide', wide[1], 'en'],
  ['small', small[1], 'fr'],
  ['phone', phone[1], 'fr'],
] as const;

/** Signs in as the host and reads the turret of Velix in its garrison. */
async function host(page: Page, info: TestInfo, view: string, lang: Lang) {
  page.setDefaultTimeout(45_000);
  const faults: string[] = [];
  watchFaults(page, faults);
  const at = await captain(page, info, view, lang, 'combat-1288@atg.local', 'OrbitStage-47');
  await at.openGarrison();
  await at.press(at.turret());
  await expect(at.card).toContainText(at.say('Full fire', 'Plein feu'));
  return { ...at, faults };
}

/** The order to the gun itself, then the watch of the battle it opens. */
async function orderFire(page: Page, at: Awaited<ReturnType<typeof host>>) {
  const { say, press, button } = at;
  const fire = button(say('Fire from ground', 'Tir depuis le sol'));
  await reveal(page, fire);
  await press(fire);
  const dialog = page.getByRole('dialog', { name: say('Fire from ground', 'Tir depuis le sol') });
  await press(button(say('Confirm order', 'Confirmer l’ordre'), dialog));
  await expect(dialog).toHaveCount(0);
  await press(button(say(/^Battles\s*1/, /^Combats\s*1/)));
  await press(page.locator('.fw-bank.own .fw-hull').filter({ hasText: say(/turret/i, /ourelle/) }).first());
  const line = page.getByTestId('ammunition-line');
  await expect(line).toContainText(say('Full fire', 'Plein feu'));
  // Before any wheel event, the whole line is above the map. A wheel
  // over the picture moves the fixed gun's projected tag, never the watch.
  const bay = page.locator('.fw-bay');
  const map = bay.locator('.fleet-optics canvas');
  await expect(line).toBeInViewport({ ratio: .99 });
  await expect.poll(() => bay.evaluate(node => node.scrollTop)).toBe(0);
  const reading = (await line.boundingBox())!;
  const field = (await map.boundingBox())!;
  expect(reading.y + reading.height).toBeLessThanOrEqual(field.y);
  await at.shot('first-fire');
  const gun = bay.locator('.fleet-optics-tags .is-current');
  await expect(gun).toHaveAttribute('style', /translate3d/);
  const before = (await gun.boundingBox())!;
  const side = before.x + before.width / 2 < field.x + field.width / 2 ? .72 : .28;
  await page.mouse.move(field.x + field.width * side, field.y + field.height / 2);
  await page.mouse.wheel(0, 120);
  await expect.poll(async () => Math.abs((await gun.boundingBox())!.x - before.x)).toBeGreaterThan(2);
  expect(await bay.evaluate(node => node.scrollTop)).toBe(0);
  await expect(line).toBeInViewport({ ratio: .99 });
  return line;
}

/** The report of the first volley, with what the shot took. */
async function readSpent(page: Page, at: Awaited<ReturnType<typeof host>>) {
  const { say, press, button } = at;
  await press(button(say('Reports', 'Rapports')).first());
  const history = page.getByRole('region', { name: say('Report history', 'Historique des rapports') });
  const volley = history.getByRole('button', { name: say(/Round 1\b|Volley 1\b/, /Salve 1\b/) }).first();
  await expect(volley).toBeVisible({ timeout: 150_000 });
  await press(volley);
  const detail = page.getByRole('region', { name: say('Event detail', 'Détail de l’événement') });
  const spent = detail.getByText(say(/^Spent:/, /^Dépensé :/)).first();
  await expect(spent).toContainText(say(/ore, .*light steel/, /minerai, .*acier léger/));
  await reveal(page, spent);
}

for (const [view, use, lang] of BATTLES) {
  test.describe(`${view} battle`, () => {
    test.use({ ...use, contextOptions: { reducedMotion: 'reduce' } });

    test(`battle: the turret fires and the ore leaves, ${view} ${lang}`, async ({ page, browser }, info) => {
      test.setTimeout(480_000);
      const at = await host(page, info, view, lang);
      const { say, press, button, shot, faults } = at;
      await reveal(page, at.card);
      await shot('battery');

      // Before paying for a second gun: the review says what a shot takes.
      await press(button('Production', at.garrison));
      await press(button(say(/Light turret/, /Tourelle légère/), at.garrison));
      const queue = button(say('Queue unit', 'Lancer la production'));
      await reveal(page, queue);
      await press(queue);
      const review = page.getByTestId('spend-review');
      await expect(review).toContainText(say('Ore a shot (50% fire)', 'Minerai par tir (50 % du feu)'));
      await shot('review-before-paying');
      await page.keyboard.press('Escape');
      await expect(review).toHaveCount(0);

      await press(button(say('Reserves', 'Réserves'), at.garrison));
      await press(at.turret());
      await orderFire(page, at);
      await shot('watch');

      // The other captain sees the fight and nothing of the stores.
      const guest = await browser.newContext({ ...use, reducedMotion: 'reduce' });
      const other = await guest.newPage();
      watchFaults(other, faults);
      const vanguard = await captain(other, info, view, lang, 'combat-watch@atg.local', 'OrbitStage-47');
      await vanguard.press(vanguard.button(say('Defense', 'Défense'), vanguard.nav));
      await vanguard.press(vanguard.button(say(/^Battles\s*1/, /^Combats\s*1/)));
      await expect(other.locator('.fw-bay')).toBeVisible();
      await expect(other.getByTestId('ammunition-line')).toHaveCount(0);
      await expect(other.getByTestId('ammunition')).toHaveCount(0);
      await vanguard.shot('attacker-watch');
      await guest.close();

      await readSpent(page, at);
      await shot('report-spent');

      // The statistics of the world.
      await press(at.worlds.filter({ hasText: 'Velix' }));
      await press(button(say('Planet stats', 'Bilan planétaire')));
      const stats = page.getByRole('dialog', { name: say('Planet stats', 'Bilan planétaire') });
      const ore = stats.locator('.ledger-row').filter({ hasText: say(/^\s*Ore/, /^\s*Minerai/) }).first();
      await reveal(page, ore);
      await press(ore);
      const breakdown = stats.getByTestId('resource-breakdown');
      await expect(breakdown).toContainText(say('Fired by the garrison, last game day', 'Tiré par la garnison'));
      const fired = breakdown.getByText(say(/\d+ shots?\b/, /\d+ tirs?\b/)).first();
      await reveal(page, fired);
      await shot('ledger-fired');
      expect(faults).toEqual([]);
    });

    test(`last shot: the battery runs dry, ${view} ${lang}`, async ({ page }, info) => {
      test.setTimeout(480_000);
      const at = await host(page, info, view, lang);
      const { say, press, button, shot, faults } = at;
      await expect(at.card).toContainText(say('1 shot left', '1 tir possible'));
      await reveal(page, at.card);
      await shot('one-shot-left');

      const line = await orderFire(page, at);
      await expect(line).toContainText(say('1 shot left', '1 tir possible'));
      await readSpent(page, at);
      await shot('last-shot-report');

      await press(button(say('Garrison', 'Garnison')).first());
      await press(at.turret());
      await expect(at.card).toContainText(say('No ore: this unit does not fire', 'Sans minerai : cette unité ne tire pas'));
      await expect(at.turret()).toContainText(say('No ore', 'Sans minerai'));
      const fire = button(say('Fire from ground', 'Tir depuis le sol'));
      await reveal(page, fire);
      await expect(fire).toBeDisabled();
      await expect(page.locator('.def')).toContainText(say('No ore in the stores of this world.', 'Pas de minerai dans les stocks de ce monde.'));
      await shot('dry-order-refused');

      // Nothing else can fire: the next round closes the fight and says why.
      await press(button(say('Reports', 'Rapports')).first());
      const history = page.getByRole('region', { name: say('Report history', 'Historique des rapports') });
      const lifted = history.getByRole('button', { name: say(/Siege lifted/, /Siège levé/) }).first();
      await expect(lifted).toBeVisible({ timeout: 150_000 });
      await press(lifted);
      const detail = page.getByRole('region', { name: say('Event detail', 'Détail de l’événement') });
      const why = detail.getByText(say(/No ore left for: light turret L1/, /Plus de minerai pour : tourelle légère N1/i));
      await expect(why).toContainText(say('No gun or ship can fire.', 'Aucune arme ni aucun vaisseau ne peut tirer.'));
      await reveal(page, why);
      await shot('closing-report');
      expect(faults).toEqual([]);
    });
  });
}
