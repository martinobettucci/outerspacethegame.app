/** @spec docs/BACKLOG.md#O2-56 | docs/DESIGN_SYSTEM_APP.md §14.213 */
/** @verifies docs/BACKLOG.md#O2-56 | docs/DESIGN_SYSTEM_APP.md §14.213 */
/** @spec docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.146, 14.163 | docs/MANUAL_PLAN.md §10.140 */
/** @verifies docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.146, 14.163 | docs/MANUAL_PLAN.md §10.140 */
/** @spec docs/BACKLOG.md#O1-97 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.146 | docs/DESIGN_GUIDE.md §4.4 | docs/MANUAL_PLAN.md §10.117 */
/** @verifies docs/BACKLOG.md#O1-97 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.146 | docs/DESIGN_GUIDE.md §4.4 | docs/MANUAL_PLAN.md §10.117 */
/**
 * A new captain sets the trades on the radial map of the first world. It has no
 * housing yet: the order is given, sent once and read again after a reload. The
 * captain then builds housing, finds the order no longer waits and changes it.
 * The journey on an empty store starts from the local seed and tradeSchool.sql,
 * once per view and language at 3600. The hauler brings the missing rations.
 * From the home page, with the mouse and the keyboard, or a finger on a phone.
 */
import { devices, expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import { confirmSpend, confirmUnlock } from './confirmUnlock';
import { openTab } from './shipTabs';
import { wheelTo } from './wheelTo';
import { planetTechAvailability } from '@atg/shared';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
const views = {
  wide: { viewport: { width: 1440, height: 900 } },
  small: { viewport: { width: 1152, height: 720 } },
  phone,
};
type View = keyof typeof views;
const TRADES = ['civilian', 'engineer', 'medic', 'official', 'soldier'] as const;
type Trade = typeof TRADES[number];
const WORDS = {
  en: { planets: 'Planets', stats: 'Planet stats', waits: 'No housing in service: the order waits for it.',
    first: 'Raise a trade first.', send: 'Set shares', nothing: 'No change to send', reset: 'Reset',
    chapter: 'Population', heading: 'Three peoples', codex: 'a map sets the shares of the working adults' },
  fr: { planets: 'Planètes', stats: 'Bilan planétaire', waits: 'Aucun logement en service : l’ordre l’attend.',
    first: 'Levez d’abord un métier.', send: 'Fixer les parts', nothing: 'Rien à envoyer', reset: 'Rétablir',
    chapter: 'Anneau d’habitation', heading: 'Trois peuples', codex: 'une carte règle les parts des actifs' },
} as const;

function captain(page: Page, view: View, info: TestInfo) {
  const finger = view === 'phone';
  const press = (item: Locator) => (finger ? item.tap() : item.click());
  const button = (name: string | RegExp, root: Page | Locator = page) =>
    root.getByRole('button', { name, exact: typeof name === 'string' });
  const nav = () => page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ });
  const school = () => page.getByTestId('trade-school');
  const stage = () => school().locator('.trade-map__stage');
  const handle = (trade: Trade) => school().locator(`[role="slider"][data-trade="${trade}"]`);
  const shot = async (name: string) => {
    await page.waitForTimeout(600);
    await page.screenshot({ path: info.outputPath(`${view}-${name}.jpeg`), type: 'jpeg', quality: 92 });
  };
  const shares = () => Promise.all(TRADES.map(async (trade) => Number(await handle(trade).getAttribute('aria-valuenow'))));
  const expectShares = (mix: number[]) => expect.poll(shares).toEqual(mix);

  /** Where a share of one trade stands, inside the drawing. */
  async function spot(trade: Trade, share: number) {
    const groove = school().locator(`[data-ladder="${trade}"] .trade-map__groove`);
    const [x1, y1, x2, y2] = await Promise.all(['x1', 'y1', 'x2', 'y2']
      .map(async (name) => Number(await groove.getAttribute(name))));
    return { x: x1! + (x2! - x1!) * share / 100, y: y1! + (y2! - y1!) * share / 100 };
  }
  async function onScreen(trade: Trade, share: number) {
    const at = await spot(trade, share), box = (await stage().boundingBox())!;
    return { x: box.x + at.x, y: box.y + at.y };
  }
  async function drag(trade: Trade, from: number, to: number, through: number[] = []) {
    const start = await onScreen(trade, from);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    for (const share of [...through, to]) {
      const next = await onScreen(trade, share);
      await page.mouse.move(next.x, next.y, { steps: 12 });
    }
    await page.mouse.up();
  }
  async function touchRung(trade: Trade, share: number) {
    const at = await spot(trade, share);
    if (finger) await stage().tap({ position: at });
    else await stage().click({ position: at });
  }
  /** The window of the stats of the first world, on its population tab. */
  async function openStats(lang: keyof typeof WORDS) {
    const words = WORDS[lang];
    await press(nav().getByRole('group', { name: words.planets, exact: true }).getByRole('button').first());
    await expect(page.getByTestId('planet-canvas').locator('canvas')).toBeVisible({ timeout: 60_000 });
    await press(button(words.stats));
    const dialog = page.getByRole('dialog', { name: words.stats });
    await press(dialog.getByRole('tab', { name: 'Population' }));
    await expect(school()).toBeAttached();
    await wheelTo(school().getByRole('button', { name: words.reset }));
  }
  /** On a desk the whole map holds in the glass, so a ladder is dragged from end to end. */
  async function showMap() {
    await wheelTo(finger ? handle('civilian') : stage());
  }
  async function send() {
    const key = school().getByTestId('trade-send');
    await wheelTo(key);
    await press(key);
    await expect(key).toHaveAttribute('aria-disabled', 'true', { timeout: 15_000 });
  }
  return { finger, press, button, nav, school, stage, handle, shot, shares, expectShares, drag, touchRung, openStats, showMap, send };
}

async function live(page: Page, info: TestInfo, view: View) {
  test.setTimeout(400_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().includes('401 (Unauthorized)')) errors.push(message.text());
  });
  let orders = 0;
  page.on('request', (sent) => { if (sent.method() === 'POST' && sent.url().endsWith('/trades')) orders++; });
  const me = captain(page, view, info);

  await page.goto('/');
  // The address draws the first world, and some worlds never allow housing.
  let stamp = Date.now();
  const address = () => `trades-${view}-${stamp}@atg.local`;
  while (!planetTechAvailability(`atg-dev-universe-0001:starter:${address()}`).available.has('residential')) stamp++;
  await me.press(me.button('No account? Awaken a new Sovereign'));
  for (const [field, text] of [
    ['E-mail', address()], ['Password', 'five shares one world'], ['Sovereign name', 'Iwo'],
  ] as const) {
    await me.press(page.getByLabel(field, { exact: true }));
    await page.keyboard.type(text);
  }
  await me.press(me.button('Awaken'));
  await expect(me.nav()).toBeVisible({ timeout: 60_000 });

  // A world without housing: the map works, and says the order will wait.
  await me.openStats('en');
  const school = me.school();
  await expect(school).toContainText(WORDS.en.waits);
  await expect(school.getByRole('slider')).toHaveCount(5);
  await me.expectShares([100, 0, 0, 0, 0]);
  await me.showMap();
  await me.shot('en-1-unhoused');

  if (me.finger) {
    // The finger touches rungs: the handle goes there.
    await me.touchRung('civilian', 55);
    await expect(school).toContainText(WORDS.en.first);
    await me.expectShares([100, 0, 0, 0, 0]);
    await me.touchRung('engineer', 60);
    await me.expectShares([40, 60, 0, 0, 0]);
    await me.touchRung('medic', 20);
    await me.expectShares([20, 60, 20, 0, 0]);
    await me.touchRung('official', 10);
    await me.expectShares([10, 60, 20, 10, 0]);
    await me.touchRung('soldier', 10);
    await me.expectShares([0, 60, 20, 10, 10]);
    await me.shot('en-2-touched');
    const reset = school.getByTestId('trade-reset');
    await wheelTo(reset);
    await me.press(reset);
    await me.expectShares([100, 0, 0, 0, 0]);
    await me.showMap();
  } else {
    // No trade is chosen: the civilian handle stays, and the map says why.
    await me.drag('civilian', 100, 50);
    await expect(school).toContainText(WORDS.en.first);
    await me.expectShares([100, 0, 0, 0, 0]);
    // Four handles meet at the centre: the direction of the gesture takes the ladder.
    await me.drag('engineer', 0, 20);
    await me.expectShares([80, 20, 0, 0, 0]);
    await me.drag('medic', 0, 20);
    await me.expectShares([60, 20, 20, 0, 0]);
    await me.drag('official', 0, 20);
    await me.expectShares([40, 20, 20, 20, 0]);
    await me.drag('soldier', 0, 20);
    await me.expectShares([20, 20, 20, 20, 20]);
    await me.shot('en-2-dragged');
    await me.drag('civilian', 20, 40);
    await me.expectShares([40, 15, 15, 15, 15]);
    // One gesture out and back leaves the other shares as they were.
    await me.drag('engineer', 15, 15, [100]);
    await me.expectShares([40, 15, 15, 15, 15]);
    const reset = school.getByTestId('trade-reset');
    await wheelTo(reset);
    await me.press(reset);
    await me.expectShares([100, 0, 0, 0, 0]);
    await me.showMap();
    await me.touchRung('engineer', 60);
    await me.expectShares([40, 60, 0, 0, 0]);
  }
  // The keyboard: each handle is a slider. Tab goes from one trade to the next.
  if (me.finger) await me.touchRung('engineer', 60);
  else await expect(me.handle('engineer')).toBeFocused();
  await me.expectShares([40, 60, 0, 0, 0]);
  await page.keyboard.press('Tab');
  await expect(me.handle('medic')).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowRight');
  await me.expectShares([30, 60, 10, 0, 0]);
  await page.keyboard.press('End');
  await me.expectShares([0, 0, 100, 0, 0]);
  await page.keyboard.press('Home');
  await me.expectShares([40, 60, 0, 0, 0]);
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowDown');
  await me.expectShares([30, 60, 10, 0, 0]);
  await expect(me.handle('medic')).toHaveAttribute('aria-valuetext', /Medics today 0%, food, medicine: no gain.*Once trained 10%, food, medicine \+/);
  await me.shot('en-3-keyboard');

  // The order leaves once, and is read again after a reload.
  const key = school.getByTestId('trade-send');
  await wheelTo(key);
  await expect(key).toContainText(/to train · .* in game.*of lessons/);
  await expect(school.getByTestId('trade-draft')).toContainText('Extra per game day');
  await expect(school.getByTestId('trade-draft')).toContainText('Left to take');
  await me.shot('en-4-key');
  expect(orders).toBe(0);
  await me.send();
  await expect(key).toContainText(WORDS.en.nothing);
  // A second press on the quiet key, at its place on screen, sends nothing.
  if (me.finger) await key.tap({ force: true });
  else {
    const box = (await key.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  }
  await page.waitForTimeout(500);
  expect(orders).toBe(1);
  await page.reload();
  await expect(me.nav()).toBeVisible({ timeout: 60_000 });
  await me.openStats('en');
  await me.expectShares([30, 60, 10, 0, 0]);
  await expect(school).toContainText(WORDS.en.waits);
  await me.showMap();
  await me.shot('en-5-kept');
  await page.keyboard.press('Escape');

  // The captain builds housing on the first world.
  const hand = page.locator('.ls-card-dock article[data-plan="residential"]');
  /** A card of the hand opens under the pointer, or under a finger on its spine. */
  const open = async (key: string) => {
    if (me.finger) await hand.tap({ position: { x: 16, y: 60 } });
    else await hand.hover({ position: { x: 16, y: 40 } });
    await page.waitForTimeout(400);
    await me.press(me.button(key, hand));
  };
  await expect(hand).toHaveAttribute('data-state', 'unlockable');
  await open('Unlock');
  await confirmUnlock(page);
  await expect(hand).toHaveAttribute('data-state', 'placeable');
  await open('Place');
  // A free tile is taken on the ground itself, where its key is drawn.
  const tile = me.button(/^Tile 6 — build residential/i), ground = page.getByTestId('planet-canvas');
  const [spot, field] = [(await tile.boundingBox())!, (await ground.boundingBox())!];
  const point = { x: spot.x + spot.width / 2, y: spot.y + spot.height / 2 };
  if (me.finger) await ground.tap({ position: { x: point.x - field.x, y: point.y - field.y } });
  else await page.mouse.click(point.x, point.y);
  await confirmSpend(page);
  await expect(me.button(/^Tile 6 — residential/i)).toBeVisible({ timeout: 30_000 });

  // In French, on the world with housing: the order no longer waits for it.
  await me.press(me.button('Bridge settings'));
  await me.press(page.getByRole('radio', { name: 'Français', exact: true }));
  await expect(me.nav()).toHaveAccessibleName('Navigation principale');
  await page.keyboard.press('Escape');
  await me.openStats('fr');
  await expect(school).not.toContainText(WORDS.fr.waits);
  await me.expectShares([30, 60, 10, 0, 0]);
  await me.showMap();
  await me.shot('fr-6-housed');
  if (me.finger) await me.touchRung('soldier', 20);
  else await me.drag('soldier', 0, 20);
  await expect.poll(async () => (await me.shares())[4]).toBe(20);
  expect((await me.shares()).reduce((sum, share) => sum + share, 0)).toBe(100);
  await me.showMap();
  await me.shot('fr-7-changed');
  await wheelTo(key);
  await expect(key).toContainText(/à former · .* en jeu.*de cours/);
  await expect(school.getByTestId('trade-draft')).toContainText('En plus par jour de jeu');
  await expect(school.getByTestId('trade-draft')).toContainText('Reste à prendre');
  await me.shot('fr-8-key');
  await me.send();
  expect(orders).toBe(2);
  const kept = await me.shares();
  await page.reload();
  await expect(me.nav()).toBeVisible({ timeout: 60_000 });
  await me.openStats('fr');
  await me.expectShares(kept);
  await me.showMap();
  await me.shot('fr-9-kept');
  await page.keyboard.press('Escape');

  // The rules of the screen, in the Codex, both languages.
  for (const lang of ['fr', 'en'] as const) {
    const words = WORDS[lang];
    if (lang === 'en') {
      await me.press(me.button('Réglages de passerelle'));
      await me.press(page.getByRole('radio', { name: 'English', exact: true }));
      await page.keyboard.press('Escape');
    }
    await me.press(me.button('Codex', me.nav()));
    const reader = page.getByRole('dialog', { name: 'Codex' });
    await me.press(me.button(words.chapter, reader));
    await expect(reader.getByRole('heading', { name: words.heading })).toBeVisible();
    const rule = reader.getByText(words.codex, { exact: false });
    await wheelTo(reader.getByRole('heading', { name: words.heading }));
    await expect(rule).toBeAttached();
    await page.mouse.wheel(0, 700);
    await me.shot(`${lang}-10-codex`);
    await page.keyboard.press('Escape');
  }
  expect(errors).toEqual([]);
}

async function emptyStore(page: Page, info: TestInfo, view: View, lang: keyof typeof WORDS) {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  const me = captain(page, view, info), fr = lang === 'fr';
  const school = me.school(), corner = school.locator('[data-corner="engineer"]');
  const state = school.getByTestId('trade-state'), order = school.getByTestId('trade-order');
  const due = order.locator('time');
  const stamp = async () => Date.parse((await due.getAttribute('datetime'))!);
  const shot = (n: string) => me.shot(lang + '-course-' + n);
  const fresh = async () => {
    await page.reload();
    await expect(me.nav()).toBeVisible({ timeout: 60_000 });
  };
  const still = async () => {
    await me.expectShares([40, 60, 0, 0, 0]);
    await expect(state).toContainText(fr ? /En attente de vivres · 0 sur [^·]+ formés/ : /Waiting for food · 0 of [^·]+ trained/);
    await expect(corner.locator('b')).toHaveText(/^0\s*%$/);
    await expect(corner.locator('.trade-map__gain')).toContainText(fr ? 'aucun gain' : 'no gain');
    await expect(corner.locator('.trade-map__future')).toContainText(fr
      ? /Après formation 60\s*%.*\+\d/ : /Once trained 60%.*\+\d/);
    await expect(school.locator('[data-corner="civilian"] b')).toHaveText(/^100\s*%$/);
    await expect(page.getByTestId('needs').locator('[data-people="human"] [data-need="meals"][data-short]')).toBeAttached();
  };

  await page.goto('/');
  for (const [label, value] of [['E-mail', 'demo@atg.local'], ['Password', 'demo-password-1']] as const) {
    await me.press(page.getByLabel(label, { exact: true }));
    await page.keyboard.type(value);
  }
  await page.keyboard.press('Enter');
  await expect(me.nav()).toBeVisible({ timeout: 60_000 });
  if (fr) {
    await me.press(me.button('Bridge settings'));
    await me.press(page.getByRole('radio', { name: 'Français', exact: true }));
    await expect(me.nav()).toHaveAccessibleName('Navigation principale');
    await page.keyboard.press('Escape');
  }
  await me.openStats(lang);
  await me.showMap();
  await me.touchRung('engineer', 60);
  await still();
  const draft = school.getByTestId('trade-draft');
  await expect(draft).toContainText(fr ? 'En plus par jour de jeu' : 'Extra per game day');
  await expect(draft).toContainText(fr ? 'Reste à prendre' : 'Left to take');
  await expect(draft.locator('time')).toContainText('UTC');
  await expect(draft.getByTestId('trade-shortage')).toContainText(fr
    ? /En attente de vivres · (.*UTC|maintenant)/ : /Waiting for food · (.*UTC|now)/);
  await expect(school.getByTestId('trade-send')).toHaveAttribute('aria-disabled', 'false');
  await wheelTo(state);
  await shot('01-review');
  await me.send();
  await expect(order).toBeAttached();
  await still();
  await wheelTo(state);
  await shot('02-accepted');
  let next = await stamp();
  expect(Number.isFinite(next)).toBe(true);
  await fresh();
  await me.openStats(lang);
  await still();
  // Check that two actual counts have passed, by the date the desk gives.
  // Reopen the window if the worker has yet to reach the due count.
  for (let count = 1; count <= 2; count++) {
    await page.waitForTimeout(Math.max(0, next - Date.now() + 700));
    await expect.poll(async () => {
      await fresh();
      await me.openStats(lang);
      return stamp();
    }, { timeout: 45_000, intervals: [900, 1500] }).toBeGreaterThan(next);
    next = await stamp();
    await still();
    await wheelTo(state);
    await shot('03-wait-' + count);
  }
  await me.showMap();
  await shot('04-no-gain');

  // Take the first hauler to its cargo containers and unload the full hold.
  await fresh();
  await me.press(me.nav().getByRole('button', { name: fr ? 'Flotte' : 'Fleet' }));
  const roster = page.getByRole('complementary', { name: fr ? 'Liste des vaisseaux' : 'Fleet roster' });
  await me.press(me.button(/First hauler|Premier cargo/, roster));
  await me.press(me.button(fr ? 'Commander le vaisseau' : 'Command ship'));
  const helm = page.getByRole('complementary', { name: /^(First hauler|Premier cargo)$/ });
  await openTab(helm, 'Flight', { press: me.finger ? 'tap' : 'click' });
  const hullKey = me.button(fr ? /^Examiner la coque/ : /^Open hull/, helm);
  await wheelTo(hullKey);
  await me.press(hullKey);
  const hull = page.getByRole('dialog', { name: fr ? /^Examiner la coque/ : /^Open hull/ });
  await me.press(me.button(fr ? /Rations de base/i : /Staple rations/i, hull).first());
  const meter = hull.getByRole('region', { name: fr ? 'Transfert à quai' : 'Quayside transfer' });
  const all = me.button(fr ? /^Tout / : /^All /, meter);
  await wheelTo(all);
  await me.press(all);
  await me.press(me.button(fr ? /^Décharger 3 T/ : /^Unload 3 T/, meter));
  await expect(meter.getByRole('status')).toContainText(fr ? 'Déchargé' : 'Unloaded', { timeout: 25_000 });
  await shot('05-delivery');

  await fresh();
  await me.openStats(lang);
  await expect(state).toContainText(fr ? /Classe du jour\s:\s[1-9]\d*k\sIngénieurs/ : /Today’s class:\s[1-9]\d*k\sEngineers/);
  await expect(corner.locator('b')).toHaveText(/^0\s*%$/);
  await wheelTo(state);
  await shot('06-studying');
  const stats = page.getByRole('dialog', { name: WORDS[lang].stats });
  // The cost of the course stands in its own block, good by good.
  const ration = order.locator('[data-good="food_1"]');
  await expect(ration).toContainText(fr ? /Rations de base/ : /Staple rations/);
  await expect(ration.locator('strong').first()).toHaveText(/[1-9].*(kg|T)/);
  await wheelTo(ration);
  await shot('06-cost');
  await me.press(stats.getByRole('tab', { name: fr ? 'Ressources' : 'Resources' }));
  const food = stats.getByTestId('net-production').locator('[data-resource="food_1"]');
  await me.press(food.getByRole('button').first());
  const flow = food.locator('[data-source="training"]');
  await expect(flow).toContainText(fr ? 'Formation' : 'Training');
  await wheelTo(flow);
  await shot('07-ledger');

  // A full day of lessons, then a daily count. Reading the map never grants
  // a specialist. Wait until the count itself changes the big blue figures.
  await expect.poll(async () => {
    await fresh();
    await me.openStats(lang);
    return parseInt((await corner.locator('b').innerText()).trim(), 10);
  }, { timeout: 90_000, intervals: [8000, 8000, 6000] }).toBeGreaterThan(0);
  await expect(corner.locator('.trade-map__gain')).toContainText(fr ? /extraction \+\d/ : /mining \+\d/);
  await expect(state).toContainText(fr ? /[1-9]\d*k sur .* formés/ : /[1-9]\d*k of .* trained/);
  await me.showMap();
  await shot('08-qualified');
  await wheelTo(state);
  await shot('09-count');
  expect(errors).toEqual([]);
}

for (const [view, options] of Object.entries(views) as [View, (typeof views)[View]][]) {
  test.describe(view, () => {
    test.use({ ...options, contextOptions: { reducedMotion: 'reduce' } });
    test(`${view}: a captain sets the trades on the map`, ({ page }, info) => live(page, info, view));
    for (const lang of ['en', 'fr'] as const) {
      test(`empty store ${view} ${lang}`, ({ page }, info) => emptyStore(page, info, view, lang));
    }
  });
}
