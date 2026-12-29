/** @spec docs/BACKLOG.md#O1-113 | @verifies docs/BACKLOG.md#O1-113 | docs/DESIGN_SYSTEM_APP.md §14.200 */
/** @spec docs/BACKLOG.md#O6-83 | docs/BACKLOG.md#O1-88 | docs/DESIGN_SYSTEM_APP.md §14.142 */
/** @verifies docs/BACKLOG.md#O1-68 | docs/DESIGN_SYSTEM_APP.md §14.120 */
/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §§4.1, 6, 11.4 | docs/DESIGN_SYSTEM_APP.md §14.116 | docs/MANUAL_PLAN.md §§6, 10.97 | docs/DAT.md §14.97 */
/** @verifies docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §§4.1, 6, 11.4 | docs/DESIGN_SYSTEM_APP.md §14.116 | docs/MANUAL_PLAN.md §§6, 10.97 | docs/DAT.md §14.97 */
/** Career `conquest council`, TIME_SCALE=1. Every person comes out of a pod.
 * A captain reads the cards, opens one more pod, then seats an engineer and
 * compares the time of the same building with the figure on the cards. The
 * English run on a wide screen seats the weakest rare engineer, the French
 * run and the phone seat the strongest one of the same rarity. */
import { expect, test, type Locator } from '@playwright/test';
import { payWith } from './podBoard';
import { BUILD_HOURS_BY_LEVEL, governancePrivileges, type Archetype } from '@atg/shared';
import { confirmSpend } from './confirmUnlock';
import { board, command, hauler, reach, screen, t } from './conquestBridge';
import { openTab } from './shipTabs';
import { wheelTo } from './wheelTo';

test.use(screen);

const touch = process.env.ATG_PHONE === '1';
const strongest = touch || process.env.ATG_SMALL_VIEW === '1';
const construction = t(/Construction time −([\d.,]+)\s?%/, /Durée de construction −([\d.,]+)\s?%/);
/** The share a player reads on a card. */
const share = (text: string) => Number(construction.exec(text)![1]!.replace(',', '.')) / 100;

test('Read the cards, open a pod, seat an engineer and find the figure in the building time', async ({ page }, info) => {
  test.setTimeout(400_000);
  const errors: string[] = [];
  const b = await board(page, info, 'atlas-30476766', errors);
  const roll = async (target: Locator) => {
    // The panel of a large world is long: roll fast while the goal is far.
    const middle = page.viewportSize()!.height / 2;
    for (let turn = 0; turn < 40; turn++) {
      const box = (await target.boundingBox())!;
      const away = box.y + box.height / 2 - middle;
      if (Math.abs(away) < middle) break;
      await page.mouse.move(box.x + box.width / 2, middle);
      await page.mouse.wheel(0, Math.max(-600, Math.min(600, away)));
      await page.waitForTimeout(120);
    }
    await wheelTo(target);
  };

  // The roster: every card says what its figure does and where.
  await b.press(b.button(t('Market', 'Marché'), b.nav));
  await b.press(b.button(t('Recruitment', 'Recrutement')));
  const cards = page.locator('.roster-card .speciality');
  await expect(cards.first()).toBeVisible({ timeout: 30_000 });
  const roster = page.locator('.roster-card');
  const people = await roster.count();
  await expect(cards).toHaveCount(people);
  await payWith(page, 'lithium', b.press);
  await b.shot('1-recruitment');
  await reach(b, b.button(t(/^Open a pod/, /^Ouvrir une capsule/)));
  const recruit = page.locator('.pod-reveal');
  await expect(recruit.locator('.speciality b').first()).toBeVisible({ timeout: 25_000 });
  const promised = await recruit.locator('.speciality b').first().innerText();
  // The new card leaves its effect to the reveal above: never twice on one screen.
  await expect(roster).toHaveCount(people + 1);
  await expect(cards).toHaveCount(people);
  await roll(recruit.locator('.speciality'));
  await b.shot('2-new-recruit');

  const mark = b.button(t('Codex: Specialities', 'Codex : Spécialités'));
  await reach(b, mark);
  const book = page.getByRole('dialog', { name: 'Codex', exact: true });
  await expect(book.getByRole('heading', { name: t('Specialities', 'Spécialités'), exact: true })).toBeInViewport({ timeout: 30_000 });
  await b.shot('3-codex');
  await page.keyboard.press('Escape');
  await expect(book).toHaveCount(0);
  // Back on the desk the reveal is gone: the card now bears its words.
  await b.press(b.button(t('Trading', 'Échanges')));
  await expect(recruit).toHaveCount(0);
  await b.press(b.button(t('Recruitment', 'Recrutement')));
  await expect(roster.first()).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.roster-card').filter({ hasText: promised }).last()).toBeAttached();
  await roll(page.locator('.roster-card').nth(5));
  await b.shot('4-roster');

  // The same words on board.
  const helm = await command(b, hauler);
  await openTab(helm, 'Flight', { press: touch ? 'tap' : 'click' });
  await reach(b, b.button(t(/Crew manifest/, /Registre de l’équipage/), helm));
  const crew = page.getByRole('dialog');
  await expect(crew.locator('.speciality').first()).toContainText(t('Settler losses in flight −', 'Pertes de colons en vol −'));
  await b.shot('5-manifest');
  await page.keyboard.press('Escape');
  await expect(crew).toHaveCount(0);

  // The same order before and after one appointment.
  await b.press(b.nav.getByRole('button', { name: /Rysh/ }));
  const council = page.getByRole('region', { name: t('Governance', 'Gouvernance'), exact: true });
  const seated = council.getByTestId('governor');
  await expect(council.getByTestId('governance-g')).toBeVisible({ timeout: 45_000 });
  const tiles = page.getByRole('group', { name: t('Planet surface tiles', 'Cases de la planète') });
  const read = () => page.getByRole('timer').locator('time')
    .evaluateAll((all) => all.map((d) => Date.parse(d.getAttribute('datetime')!)));

  /** Six hours, less the voices of the council, less the best engineer in office. */
  const rule = async () => {
    const rows = (await seated.allInnerTexts()).filter((row) => construction.test(row));
    const voices: Archetype[] = rows.map(() => 'industrialist');
    const best = Math.max(0, ...rows.map(share));
    return { best, hours: BUILD_HOURS_BY_LEVEL[0] * governancePrivileges(voices).industrialDuration * (1 - best) };
  };
  const depot = async (name: string) => {
    const card = page.getByRole('article', { name: t(/^depot · placeable/i, /^dépôt · /i) });
    await expect(card).toBeVisible({ timeout: 45_000 });
    await card.press('Enter');
    const plot = tiles.getByRole('button', { name: t(/build depot/i, /construire dépôt/i) }).first();
    const before = await read();
    const ordered = Date.now();
    await plot.press('Enter');
    // The review of the payment opens before the order (O1.88).
    await confirmSpend(page, 'keyboard');
    const added = async () => [...new Set((await read()).filter((d) => !before.includes(d)))];
    await expect.poll(async () => (await added()).length, { timeout: 20_000 }).toBe(1);
    const hours = ((await added())[0]! - ordered) / 3_600_000;
    const due = await rule();
    // The server stamps the order within the minute that follows the key.
    expect(hours).toBeGreaterThan(due.hours - 0.005);
    expect(hours).toBeLessThan(due.hours + 1 / 60);
    console.log(`${name}: best engineer −${(100 * due.best).toFixed(2)} %, ${hours.toFixed(3)} h`);
    await b.shot(name);
    return { ...due, measured: hours };
  };

  const first = await depot('6-first-order');
  const chooser = council.getByRole('combobox');
  await roll(chooser);
  await reach(b, chooser);
  const ranked = (await chooser.locator('option').allInnerTexts())
    .filter((o) => construction.test(o) && o.includes(t('· rare ·', '· rare ·')))
    .sort((x, y) => share(x) - share(y));
  // Same type, same rarity, different figures: the list tells them apart.
  expect(new Set(ranked.map(share)).size).toBeGreaterThan(1);
  const choice = ranked.at(strongest ? -1 : 0)!;
  await b.pick(chooser, construction.exec(choice)![0]);
  const candidate = council.locator('.speciality').last();
  await expect(candidate).toContainText(t(/On the world (she|he|they) govern/, /Sur le monde sous son gouvernement/));
  await roll(candidate);
  await b.shot('7-candidate');
  const seats = await seated.count();
  await reach(b, b.button(t('Preview mask', 'Aperçu des autorisations'), council));
  await reach(b, council.getByRole('checkbox', { name: t('I confirm this choice', 'Je confirme ce choix') }));
  await reach(b, b.button(t('Install forever', 'Nommer à vie'), council));
  await expect(seated).toHaveCount(seats + 1, { timeout: 25_000 });
  await roll(seated.last());
  await b.shot('8-in-office');

  const second = await depot('9-second-order');
  expect(second.best).toBe(Math.max(first.best, share(choice)));
  expect(second.measured).toBeLessThan(first.measured);
  expect(errors).toEqual([]);
});
