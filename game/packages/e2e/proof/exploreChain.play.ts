/** @verifies docs/BACKLOG.md#O1-114 | docs/DESIGN_SYSTEM_APP.md §14.202 | docs/MANUAL_PLAN.md §10.180 */
/** @verifies docs/BACKLOG.md#O1-119 | docs/DESIGN_SYSTEM_APP.md §14.214 */
/** @spec docs/BACKLOG.md#O1-102 | docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.92, §14.156 | docs/SCHEMA.md §150 */
/** @verifies docs/BACKLOG.md#O1-102 | docs/BACKLOG.md#O1-103 | docs/DESIGN_SYSTEM_APP.md §14.97, §14.160 | docs/MANUAL_PLAN.md §10.79, §10.137 */
/** Each bridge starts at the login page on the same fresh exploreChain.sql sky.
 * At ×2880 a day takes 30 s. The first 200 pc take about 50 s, with 30 s
 * of sight. The return takes 33 s and each 32 pc cargo leg takes 40 s. */
import { execFileSync } from 'node:child_process';
import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import { COMBAT, JOURNAL_OPACITY, PROBE_SCAN_PC, SHIP_SCAN_PC } from '@atg/shared';
import { VIEWS } from './views';
import { cameraKeys } from './cameraKeys';

const phone = process.env.ATG_PHONE_VIEW === '1', fr = process.env.ATG_PROOF_LANG === 'fr';
const screen = VIEWS[phone ? 2 : 0][1];
const wideFilm = fr && !phone;
const world = 'Solenne', scout = 'Kestrel', cargo = 'Petrel', guard = 'Vigil';
const message = fr ? 'Solenne, ici Petrel. Nous voyons votre monde.' : 'Solenne, this is Petrel. Your world is in sight.';
const press = (key: Locator) => phone ? key.tap() : key.click();
const button = (where: Page | Locator, name: string | RegExp) =>
  where.getByRole('button', { name, exact: typeof name === 'string' });
const nav = (page: Page, name: string) => button(page.getByRole('navigation', { name: /^(Main|Navigation principale)$/ }), name);
const index = (page: Page) => page.getByRole('combobox', { name: fr ? 'Contacts galactiques' : 'Galaxy contact index', exact: true });
const destinations = (page: Page) => page.getByRole('combobox', { name: fr ? 'Choisir la destination' : 'Choose destination', exact: true });
const option = (list: Locator, name: string | RegExp) => list.getByRole('option', { name, exact: typeof name === 'string' });
const plate = (page: Page) => page.locator('.galaxy-label', { hasText: world });
const frame = (page: Page) => button(page, fr ? 'Cadrer la portée' : 'Frame range');
const send = (page: Page) => button(page, fr ? 'Envoyer le vaisseau' : 'Send ship');
const turn = (page: Page) => button(page, fr ? 'Changer de cap' : 'Change course');
const review = (page: Page) => page.getByRole('dialog', { name: fr ? 'Vérifier la route' : 'Review course' });
const journal = (page: Page) => button(page, fr ? 'Journal de la sonde' : 'Probe journal');
const book = (page: Page) => page.locator('#journal-reading');
const memory = (page: Page) => page.locator('.journal-marks [data-memory="planet"]', { hasText: world });
const roster = (page: Page) => page.getByRole('complementary', { name: fr ? 'Liste des vaisseaux' : 'Fleet roster' });

async function login(page: Page, account: 'demo' | 'neighbor') {
  await press(page.getByLabel('E-mail', { exact: true }));
  await page.keyboard.type(account + '@atg.local');
  await press(page.getByLabel('Password', { exact: true }));
  await page.keyboard.type(account === 'demo' ? 'demo-password-1' : 'demo-password-2');
  await press(button(page, 'Enter the Silence'));
  await expect(page.locator('.galaxy-label--owned').first()).toBeVisible({ timeout: 60_000 });
  if (fr) {
    await press(button(page, 'Bridge settings'));
    await press(page.getByRole('radio', { name: 'Français', exact: true }));
    await press(button(page.getByRole('dialog'), 'Fermer'));
  }
  await expect(index(page)).toBeVisible();
}

async function selectHull(page: Page, name: string) {
  if (!await roster(page).isVisible()) await press(nav(page, fr ? 'Flotte' : 'Fleet'));
  await press(button(roster(page), new RegExp('^' + name)));
  await expect(page.locator('.atg-fleet-heading h2')).toHaveText(name);
  return coordinates(page.locator('.atg-signal-position small').first());
}

async function command(page: Page, name: string) {
  const point = await selectHull(page, name);
  await press(button(page, fr ? 'Commander le vaisseau' : 'Command ship'));
  await expect(page.getByRole('complementary', { name, exact: true })).toBeVisible({ timeout: 20_000 });
  await expect(send(page)).toBeEnabled({ timeout: 70_000 });
  return point;
}

// On the phone the captain touches the actual plate. At the desk use the
// keys of the contact list. The remembered world has neither route.
async function chooseWorld(page: Page, list: Locator) {
  await expect(option(list, world)).toHaveCount(1, { timeout: 40_000 });
  await expect(plate(page)).toBeInViewport({ timeout: 12_000 });
  if (phone) {
    // Let the ship fly on while the plate stays still under the finger.
    if (await turn(page).isVisible()) {
      const follow = button(page, fr ? /^(Suivre le|Suivi du) vaisseau$/ : /^(Follow|Following) ship$/);
      await expect(follow).toHaveAttribute('aria-pressed', 'true');
      await press(follow);
      await expect(follow).toHaveAttribute('aria-pressed', 'false');
    }
    return plate(page).tap();
  }
  const steps = (await list.getByRole('option').allTextContents()).findIndex(label => label.trim() === world);
  expect(steps).toBeGreaterThan(0);
  await list.click();
  await page.keyboard.press('Home');
  for (let i = 0; i < steps; i++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
}

type Point = { x: number; y: number };
async function coordinates(label: Locator): Promise<Point> {
  const text = (await label.innerText()).replaceAll(',', '.').replace(/\s+/g, ' ');
  const match = /(\d+\.\d+) · (\d+\.\d+) pc/i.exec(text);
  if (!match) throw Error('Expected coordinates on the chart, got ' + text);
  return { x: Number(match[1]), y: Number(match[2]) };
}

// Frame range sets the zoom to a whole hundredth. Keep the requested
// point near the middle of the glass, clear of the controls at its foot.
async function widen(page: Page, pc: number) {
  await cameraKeys(page, press);
  const zoom = page.locator('.galaxy-zoom .hw-zoom-value');
  let scale = parseFloat((await zoom.innerText()).replace(',', '.'));
  expect(scale).toBeGreaterThan(0);
  while (pc * scale > 44) {
    const previous = await zoom.innerText();
    await press(button(page, fr ? 'Dézoomer' : 'Zoom out'));
    await expect(zoom).not.toHaveText(previous);
    scale *= 0.8;
  }
  return scale;
}

// Aim only by the graduations, centre and bearing on the screen. The
// starting angle depends on the captain’s home system. Turn the line
// of travel nearly horizontal, preserving the chart’s usual 46° tilt.
async function freeCourse(page: Page, goal: Point, ship: typeof scout | typeof cargo) {
  await press(frame(page));
  await press(send(page));
  await expect(destinations(page)).toBeVisible();
  if (ship === scout) await expect(option(destinations(page), world)).toHaveCount(0);
  const readout = page.locator('.galaxy-scene__readout');
  await expect(readout).toBeVisible();
  const centre = await coordinates(readout.locator('span').last());
  const scale = await widen(page, Math.hypot(goal.x - centre.x, goal.y - centre.y));
  const bearing = async () => Number((await readout.locator('b').innerText()).match(/\d+/)?.[0]);
  const start = await bearing();
  const turns = Math.round((180 * Math.round(start / 180) - start) / 15);
  const rotate = turns < 0 ? (fr ? 'Tourner à gauche' : 'Rotate left') : (fr ? 'Tourner à droite' : 'Rotate right');
  for (let i = 0; i < Math.abs(turns); i++) await press(button(page, rotate));
  const yaw = await bearing() * Math.PI / 180;
  const canvas = page.getByTestId('galaxy-canvas').locator('canvas:visible');
  const box = await canvas.boundingBox();
  if (!box) throw Error('The chart has no surface');
  const unit = Math.min(box.width / 138, box.height / 96) * scale;
  const dx = goal.x - centre.x, dy = goal.y - centre.y;
  const position = {
    x: box.width / 2 + unit * (dx * Math.cos(yaw) - dy * Math.sin(yaw)),
    y: box.height / 2 + unit * (dy * Math.cos(yaw) + dx * Math.sin(yaw)) * Math.sin(46 * Math.PI / 180),
  };
  if (phone) await canvas.tap({ position });
  else await canvas.click({ position });
  const target = review(page).getByRole('region', { name: 'Destination' });
  await expect(target).toContainText(fr ? 'Aucun contact connu à cet endroit.' : 'No known contact at this point.');
  const fix = await coordinates(target.locator('dd').first());
  // A tap is rounded to a screen pixel. Read back the actual destination
  // before spending fuel. In particular the post must be in gun range.
  expect(Math.hypot(fix.x - goal.x, fix.y - goal.y)).toBeLessThan(COMBAT.baseRadiusPc);
}

type Shot = (page: Page, step: string) => Promise<void>;
async function launch(page: Page, shot: Shot, step: string) {
  const key = button(review(page), fr ? 'Lancer' : 'Launch');
  await expect(key).toBeEnabled({ timeout: 15_000 });
  await shot(page, step);
  await press(key);
  await expect(review(page)).toBeHidden({ timeout: 20_000 });
  await expect(turn(page)).toBeVisible({ timeout: 20_000 });
}

async function inspectWorld(page: Page) {
  await chooseWorld(page, index(page));
  const card = page.getByRole('complementary', { name: world, exact: true });
  const reading = card.getByRole('region', { name: fr ? 'Renseignement N4' : 'Intel L4', exact: true });
  await expect(reading).toContainText(fr ? 'Qualité : B' : 'Quality : B');
  await expect(reading).toContainText('480/480 T');
  await expect(card).toContainText('Sovereign Neighbor');
  return card;
}

async function readBook(page: Page, live: boolean) {
  const key = journal(page);
  await expect(key).toHaveAttribute('aria-pressed', 'false');
  await press(key);
  await expect(key).toHaveAttribute('aria-pressed', 'true');
  const entry = book(page).getByRole('listitem').filter({ hasText: world });
  await expect(entry).toHaveCount(1, { timeout: 15_000 });
  await expect(entry).toContainText(fr ? 'Relevé N4 · Qualité B' : 'Reading L4 · Quality B');
  await expect(entry).toContainText('480/480 T');
  await expect(entry.getByText(fr ? 'En vue maintenant' : 'In sight now', { exact: true })).toHaveCount(live ? 1 : 0);
  const dates = entry.locator('time');
  await expect(dates).toHaveCount(2);
  const last = Date.parse(await dates.first().getAttribute('datetime') ?? '');
  const first = Date.parse(await dates.last().getAttribute('datetime') ?? '');
  expect(last).toBeGreaterThan(first);
  await expect(entry.locator('button, a, [tabindex]')).toHaveCount(0);
  // Bring the dates into view on the short glass, inside the scrolling book.
  await press(dates.last());
  await expect(dates.first()).toBeInViewport();
  await expect(dates.last()).toBeInViewport();
  return { first, last, point: await coordinates(entry.locator('.journal-position')) };
}

async function discover(page: Page, shot: Shot) {
  const start = await command(page, scout);
  const visible = option(index(page), world);
  await expect(frame(page)).toHaveText(PROBE_SCAN_PC + ' pc');
  await expect(visible).toHaveCount(0);
  await expect(plate(page)).toHaveCount(0);
  await press(journal(page));
  await expect(book(page)).toContainText(fr ? 'Aucun relevé' : 'No entries yet');
  await shot(page, '03-empty-book');
  await press(journal(page));
  await freeCourse(page, { x: start.x + 200, y: start.y }, scout);
  await launch(page, shot, '04-free-point');
  await press(frame(page));
  await shot(page, '05-departure');
  await expect(visible).toHaveCount(1, { timeout: 40_000 });
  await expect(plate(page)).toBeInViewport({ timeout: 12_000 });
  await expect(turn(page)).toBeVisible();
  await shot(page, '06-discovery');
  const card = await inspectWorld(page);
  await press(card.getByText('480/480 T', { exact: false }));
  await shot(page, '07-deep-sight');
  // The probe holds one day above the world it met, then crosses its sight.
  await expect(visible).toHaveCount(0, { timeout: 90_000 });
  await expect(plate(page)).toHaveCount(0);
  await expect(card).toHaveCount(0);
  await expect(page.locator('.galaxy-notice')).toContainText(world + (fr ? ' · Aucun instrument' : ' · No instrument'));
  await shot(page, '08-out-of-sight');

  await command(page, scout);
  await press(frame(page));
  await widen(page, 150);
  const past = await readBook(page, false);
  expect(past.point).toEqual({ x: start.x + 100, y: start.y });
  const mark = memory(page);
  await expect(mark).toBeInViewport();
  await expect(mark).toHaveAttribute('opacity', String(JOURNAL_OPACITY));
  await expect(mark).toHaveCSS('pointer-events', 'none');
  await expect(page.locator('.journal-marks :is(button,a,[tabindex],[role])')).toHaveCount(0);
  await expect(visible).toHaveCount(0);
  await shot(page, '09-last-reading');
  const patrol = book(page).getByRole('listitem').filter({ hasText: guard });
  await expect(patrol).toContainText('Sovereign Neighbor');
  await press(patrol.locator('.journal-position'));
  const post = await coordinates(patrol.locator('.journal-position'));
  expect(Math.hypot(post.x - past.point.x, post.y - past.point.y)).toBeLessThan(PROBE_SCAN_PC);
  await shot(page, '09b-patrol-position');
  await press(journal(page));
  await expect(mark).toHaveCount(0);

  // The mark cannot be selected. Plot a free course to Vigil's recorded position.
  await freeCourse(page, post, scout);
  await launch(page, shot, '10-return');
  await press(frame(page));
  await expect(visible).toHaveCount(1, { timeout: 45_000 });
  await expect(plate(page)).toBeInViewport();
  await expect(turn(page)).toBeVisible();
  await shot(page, '10b-contact-restored');
  await expect(send(page)).toBeEnabled({ timeout: 90_000 });
  await expect(page.locator('.helm-signal span')).toHaveText(fr ? 'Espace profond' : 'Deep space');
  await press(frame(page));
  await expect(plate(page)).toBeInViewport();
  await shot(page, '11-on-watch');
  const again = await readBook(page, true);
  expect(again.first).toBe(past.first);
  expect(again.last).toBeGreaterThan(past.last);
  await expect(mark).toHaveCount(0);
  await expect(visible).toHaveCount(1);
  await shot(page, '12-new-reading');
  await press(journal(page));
  return again;
}

async function visit(page: Page, owner: Page, point: Point, shot: Shot) {
  const berth = await command(page, cargo);
  await expect(frame(page)).toHaveText(SHIP_SCAN_PC + ' pc');
  await press(frame(page));
  await widen(page, 48);
  await press(send(page));
  await chooseWorld(page, destinations(page));
  const trip = review(page).getByRole('region', { name: 'Destination' });
  await expect(trip).toContainText(world);
  await expect(trip).toContainText('Sovereign Neighbor');
  await expect(trip).toHaveAttribute('data-survey', 'known');
  await launch(page, shot, '13-hauler-destination');
  await press(frame(page));
  await widen(page, 48);
  await expect(plate(page)).toBeInViewport();
  await shot(page, '14-hauler-under-way');
  const card = await inspectWorld(page);
  await press(button(card, fr ? 'Appeler' : 'Ping'));
  await expect(card).toContainText(fr ? 'Un appel attend déjà sa réponse.' : 'A hail is already awaiting their reply.');
  await shot(page, '15-hail');

  const comms = fr ? 'Communications' : 'Comms';
  await press(nav(owner, comms));
  const incoming = owner.getByRole('region', { name: fr ? 'Appels reçus' : 'Incoming hails' });
  await expect(incoming).toContainText('Sovereign Demo', { timeout: 20_000 });
  await expect(incoming).toContainText(world);
  await shot(owner, '16-received-at-solenne');
  await press(button(incoming, fr ? 'Répondre à l’appel' : 'Ping back'));
  await expect(owner.getByRole('log')).toBeVisible({ timeout: 20_000 });
  await shot(owner, '17-channel');
  await press(nav(page, comms));
  await press(button(page, 'Sovereign Neighbor'));
  const entry = page.getByPlaceholder(fr ? 'Parlez dans la nuit…' : 'Speak across the dark…');
  await press(entry);
  await page.keyboard.type(message);
  await press(button(page, fr ? 'Envoyer' : 'Send'));
  await expect(page.getByRole('log')).toContainText(message);
  await shot(page, '18-transmission');
  await press(button(owner, fr ? 'Actualiser les communications' : 'Refresh communications'));
  const received = owner.getByRole('log').getByRole('article').filter({ hasText: message });
  await expect(received).toContainText('Sovereign Demo', { timeout: 20_000 });
  await expect(received.getByText(message, { exact: true })).toBeInViewport();
  await shot(owner, '19-read');

  // A second instrument would mask the loss. Land no cargo, just leave
  // the orbit again and verify the actual distance of the new berth.
  await command(page, cargo);
  await expect(page.locator('.helm-signal span')).toHaveText(world);
  await shot(page, '20-at-solenne');
  await freeCourse(page, berth, cargo);
  await launch(page, shot, '21-leaving-orbit');
  await expect(send(page)).toBeEnabled({ timeout: 70_000 });
  await expect(page.locator('.helm-signal span')).toHaveText(fr ? 'Espace profond' : 'Deep space');
  await expect(option(index(page), world)).toHaveCount(1);
  const returned = await selectHull(page, cargo);
  expect(Math.hypot(returned.x - point.x, returned.y - point.y)).toBeGreaterThan(SHIP_SCAN_PC);
  await expect(button(roster(page), /^Kestrel/)).toBeVisible();
  await shot(page, '22-beyond-hauler-range');
}

const station = fr ? 'Défense' : 'Defense';
const defense = (page: Page) => page.getByRole('region', { name: station, exact: true });
async function lossReport(page: Page) {
  const panel = defense(page);
  await press(button(panel, fr ? /^Rapports/ : /^Reports/));
  const title = (fr ? 'Détruit · ' : 'Destroyed · ') + scout;
  const report = panel.locator('.def-roster').getByRole('button', { name: new RegExp('^' + title) });
  await expect(report).toBeVisible({ timeout: 20_000 });
  await press(report);
  await expect(panel.getByRole('heading', { name: title, exact: true })).toBeVisible();
  await expect(panel.locator('.def-report').getByRole('row').filter({ hasText: guard })).toContainText(scout);
}

async function endWatch(page: Page, owner: Page, first: number, shot: Shot) {
  await command(page, scout);
  await press(frame(page));
  const worldLine = option(index(page), world);
  const probeLine = option(index(page), /^Kestrel /);
  await expect(worldLine).toHaveCount(1);
  await expect(probeLine).toHaveCount(1);
  await expect(plate(page)).toBeInViewport();
  expect((await readBook(page, true)).first).toBe(first);
  await shot(page, '23-only-watch');

  await press(nav(owner, station));
  const panel = defense(owner);
  await press(button(panel.locator('.def-roster'), /Vigil/));
  const contact = button(panel.locator('.def-index'), /Kestrel/);
  await expect(contact).toContainText('Sovereign Demo');
  await press(contact);
  const engage = fr ? 'Engager' : 'Engage';
  await expect(button(panel, engage)).toBeEnabled();
  await shot(owner, '24-patrol-contact');
  await press(button(panel, engage));
  const warning = owner.getByRole('dialog', { name: engage, exact: true });
  await expect(warning).toContainText(guard);
  await expect(warning).toContainText(scout);
  await shot(owner, '25-confirm-shot');

  // Do not navigate, close the book or refresh on the explorer's side.
  // Both independent five-second feeds must show the loss together.
  await expect(book(page)).toBeVisible();
  await expect(worldLine).toHaveCount(1);
  await press(button(warning, fr ? 'Confirmer l’ordre' : 'Confirm order'));
  await expect(warning).toBeHidden();
  await expect.poll(async () => ({
    chart: await index(page).isVisible(), hauler: await option(index(page), cargo).count(),
    world: await worldLine.count(), plate: await plate(page).count(), craft: await probeLine.count(),
    key: await journal(page).count(), book: await book(page).count(), memory: await memory(page).count(),
  }), { timeout: 10_000, message: 'First chart and fleet readings after the shot' })
    .toEqual({ chart: true, hauler: 1, world: 0, plate: 0, craft: 0, key: 0, book: 0, memory: 0 });
  await shot(page, '26-watch-lost');
  await lossReport(owner);
  await shot(owner, '27-gunners-report');

  await press(nav(page, fr ? 'Flotte' : 'Fleet'));
  await expect(button(roster(page), /^Petrel/)).toBeVisible();
  await expect(button(roster(page), /^Kestrel/)).toHaveCount(0);
  await expect(journal(page)).toHaveCount(0);
  await shot(page, '28-fleet-after-loss');
  await press(nav(page, station));
  await lossReport(page);
  await shot(page, '29-explorers-report');
}

// The two original recordings stay alongside one continuous, uncut film.
// The explorer is on the left and the owner on the right, from login on.
async function film(info: TestInfo, left: Page, right: Page) {
  const path = info.outputPath('exploreChain-fr.mp4');
  execFileSync('ffmpeg', [
    '-nostdin', '-n', '-v', 'error', '-i', await left.video()!.path(), '-i', await right.video()!.path(),
    '-filter_complex', 'hstack=inputs=2', '-an', '-c:v', 'libx264', '-threads', '2',
    '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path,
  ]);
  await info.attach('Solenne', { path, contentType: 'video/mp4' });
}

test('Two captains share a first contact and a probe is lost with its journal', async ({ browser, baseURL }, info) => {
  test.setTimeout(520_000);
  const errors: string[] = [];
  const shot: Shot = async (page, step) => {
    await page.screenshot({ path: info.outputPath(step + '.jpeg'), type: 'jpeg', quality: 92 });
  };
  const boarding = (side: string) => browser.newPage({
    ...screen, baseURL, recordVideo: { dir: info.outputPath(side), size: screen.viewport },
  });
  const [page, owner] = await Promise.all([boarding('explorer'), boarding('owner')]);
  try {
    for (const bridge of [page, owner]) bridge.on('pageerror', e => errors.push(e.message));
    await Promise.all([page.goto('/'), owner.goto('/')]);
    for (const bridge of [page, owner]) await expect(button(bridge, 'Enter the Silence')).toBeVisible();
    await shot(page, '00-login');
    await login(page, 'demo');
    page.on('load', () => errors.push('Explorer bridge reloaded'));
    await expect(option(index(page), world)).toHaveCount(0);
    await shot(page, '01-explorer');
    await login(owner, 'neighbor');
    await expect(option(index(owner), world)).toHaveCount(1);
    await shot(owner, '02-owner');
    const reading = await test.step('Discover and post', () => discover(page, shot));
    await test.step('Visit and exchange messages', () => visit(page, owner, reading.point, shot));
    await test.step('Fire and read both reports', () => endWatch(page, owner, reading.first, shot));
    expect(errors).toEqual([]);
  } finally {
    await Promise.all([page.context().close(), owner.context().close()]);
  }
  if (wideFilm) await film(info, page, owner);
});
