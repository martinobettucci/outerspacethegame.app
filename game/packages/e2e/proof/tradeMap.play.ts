/** @spec docs/BACKLOG.md#O1-97 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.146 | docs/DESIGN_GUIDE.md §4.4 | docs/MANUAL_PLAN.md §10.117 */
/** @verifies docs/BACKLOG.md#O1-97 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.146 | docs/DESIGN_GUIDE.md §4.4 | docs/MANUAL_PLAN.md §10.117 */
/**
 * A new captain sets the trades on the radial map of the first world. It has no
 * housing yet: the order is given, sent once and read again after a reload. The
 * captain then builds housing, finds the order no longer waits and changes it. A
 * new world holds no light steel, so no class is played here.
 * From the home page, with the mouse and the keyboard, or a finger on a phone.
 */
import { devices, expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import { confirmSpend, confirmUnlock } from './confirmUnlock';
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
  await expect(me.handle('medic')).toHaveAttribute('aria-valuetext', /Medics: 10%, food, medicine \+/);
  await me.shot('en-3-keyboard');

  // The order leaves once, and is read again after a reload.
  const key = school.getByTestId('trade-send');
  await wheelTo(key);
  await expect(key).toContainText(/to train · .* light steel · .* in game/);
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
  await expect(key).toContainText(/à former · .* d’acier léger · .* en jeu/);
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

for (const [view, options] of Object.entries(views) as [View, (typeof views)[View]][]) {
  test.describe(view, () => {
    test.use({ ...options, contextOptions: { reducedMotion: 'reduce' } });
    test(`${view}: a captain sets the trades on the map`, ({ page }, info) => live(page, info, view));
  });
}
