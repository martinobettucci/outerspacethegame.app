/** @verifies docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.241 */
/** @spec docs/BACKLOG.md#O6-83 | docs/BACKLOG.md#O1-88 | docs/DESIGN_SYSTEM_APP.md §14.142 */
/** @verifies docs/BACKLOG.md#O1-68 | docs/DESIGN_SYSTEM_APP.md §14.120 */
/** @spec docs/BACKLOG.md#O4-20 | docs/DIPLOMACY.md §5 | docs/GAME_BOOK.md §11 | docs/DESIGN_GUIDE.md §4.1 | docs/OVERHAUL.md §O6.1 | docs/MANUAL_PLAN.md §6 */
/** @verifies docs/BACKLOG.md#O4-20 | docs/DIPLOMACY.md §5 | docs/GAME_BOOK.md §11 | docs/DESIGN_GUIDE.md §4.1 | docs/OVERHAUL.md §O6.1 | docs/MANUAL_PLAN.md §6 */
/** @verifies docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §§4.1, 6, 11.4 | docs/MANUAL_PLAN.md §10.97 */
/** Career `conquest council`, TIME_SCALE=1. The colony of an industrialist
 * starts without any governor and with the flagship in orbit. The same depot
 * is ordered with no voice, then with one, two, three and four. */
import { expect, test } from '@playwright/test';
import { BUILD_HOURS_BY_LEVEL, governancePrivileges, type Archetype } from '@atg/shared';
import { confirmSpend } from './confirmUnlock';
import { board, command, flagship, reach, screen, t } from './conquestBridge';
import { openTab } from './shipTabs';

test.use(screen);

test('Give an industrial colony one to four voices and compare the same building order', async ({ page }, info) => {
  test.setTimeout(400_000);
  const errors: string[] = [];
  const b = await board(page, info, 'atlas-30476766', errors);
  const world = b.nav.getByRole('button', { name: /Rysh/ });
  const council = page.getByRole('region', { name: t('Governance', 'Gouvernance'), exact: true });
  const seats = council.getByTestId('governance-g');
  const tiles = page.getByRole('group', { name: t('Planet surface tiles', 'Cases de la planète') });
  const deadlines = page.getByRole('timer').locator('time');
  const read = () => deadlines.evaluateAll((all) => all.map((d) => Date.parse(d.getAttribute('datetime')!)));
  const measured: number[] = [];
  /** The best share that a card in office takes off the building time. */
  const drawn = async () => Math.max(0, ...(await council.getByTestId('governor').allInnerTexts()).map((row) =>
    Number(/(?:Construction time|Durée de construction) −([\d.,]+)/.exec(row)![1]!.replace(',', '.')) / 100));

  /** Place one more depot, then read the deadline on its own clock, in hours. */
  const depot = async (voices: number) => {
    const card = page.getByRole('article', { name: t(/^depot · placeable/i, /^dépôt · /i) });
    await expect(card).toBeVisible({ timeout: 45_000 });
    await card.press('Enter');
    const plot = tiles.getByRole('button', { name: t(/build depot/i, /construire dépôt/i) }).first();
    const before = await read();
    const ordered = Date.now();
    await plot.press('Enter');
    // The review of the payment opens before the order (O1.88).
    await confirmSpend(page, 'keyboard');
    // The works list and the building site show the same new deadline.
    const added = async () => [...new Set((await read()).filter((d) => !before.includes(d)))];
    await expect.poll(async () => (await added()).length, { timeout: 20_000 }).toBe(1);
    const due = (await added())[0]!;
    const voiced: Archetype[] = Array.from({ length: voices }, () => 'industrialist');
    const rule = BUILD_HOURS_BY_LEVEL[0] * governancePrivileges(voiced).industrialDuration * (1 - await drawn());
    measured.push((due - ordered) / 3_600_000);
    // The server stamps the order within the minute that follows the key.
    expect(measured[voices]!).toBeGreaterThan(rule - 0.005);
    expect(measured[voices]!).toBeLessThan(rule + 1 / 60);
    await b.shot(`${voices + 1}-order-with-${voices}-voices`);
  };

  /** A seat is given for ever: preview, the name of the world, the seal. */
  const appoint = async (seat: number) => {
    const chooser = council.getByRole('combobox');
    await reach(b, chooser);
    await b.pick(chooser, t<string | RegExp>('engineer', /ingénieur|spécialiste technique/));
    await reach(b, b.button(t('Preview mask', 'Aperçu des autorisations'), council));
    await reach(b, council.getByRole('checkbox', { name: t('I confirm this choice', 'Je confirme ce choix') }));
    if (seat === 1) await b.shot('1b-seal');
    await reach(b, b.button(t('Install forever', 'Nommer à vie'), council));
    await expect(seats).toContainText(new RegExp('^' + seat + '/'));
  };

  await b.press(world);
  await expect(seats).toContainText(/^0\//, { timeout: 45_000 });
  await depot(0);
  for (const seat of [1, 2, 3]) {
    await appoint(seat);
    await depot(seat);
  }
  // The Sovereign's own ship is the fourth voice of the same type.
  const helm = await command(b, flagship);
  await openTab(helm, 'Berth');
  await reach(b, b.button(t('Land', 'Atterrir'), helm));
  await expect(page.locator('.galaxy-notice')).toContainText(t('Touchdown', 'Atterrissage'));
  await b.press(world);
  await expect(council).toContainText(t('Personal ship on the ground', 'Vaisseau personnel au sol'), { timeout: 45_000 });
  await depot(4);
  // Three voices already give the whole privilege. The fourth adds none,
  // and the Sovereign brings no figure of their own.
  const [none, one, two, three, four] = measured;
  expect(one!).toBeLessThan(none!);
  expect(two!).toBeLessThan(one!);
  expect(three!).toBeLessThan(two!);
  expect(Math.abs(four! - three!)).toBeLessThan(1 / 60);
  console.log('Hours per depot with 0 to 4 voices:', measured.map((h) => h.toFixed(2)).join(', '));
  expect(errors).toEqual([]);
});
