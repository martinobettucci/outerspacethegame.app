/** @verifies docs/BACKLOG.md#O4-20 | docs/COMBAT.md §4 | docs/DESIGN_SYSTEM_APP.md §14.17 | CLAUDE.md §18 */
/** A captain stays on the Defense station while a title changes hands. The
 * world keys of the main rail come from the account, so it is read again. */
import { afterEach, expect, it, vi } from 'vitest';
import type { CombatBoard } from '@atg/shared';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { CombatScreen } from './CombatScreen';

const refreshMe = vi.hoisted(() => vi.fn(async () => {}));
const setView = vi.hoisted(() => () => {});
vi.mock('../state.tsx', () => ({
  useAppState: () => ({ me: null, view: { kind: 'combat', tab: 'reports' }, setView, refreshMe }),
}));
vi.mock('./CombatReports', () => ({ CombatReports: () => null }));

let screen: LiveScreen;
afterEach(() => screen?.close());

it('reads the account again when a world is taken or lost, and only then', async () => {
  const velix = { id: 'velix', own: true };
  const rysh = { id: 'rysh', own: true };
  let worlds = [velix];
  const board = () => ({
    nowMs: 0, timeScale: 1, shieldUntil: 0, shieldVoided: false, primary: null, receivedToday: 0,
    militaryAuthority: true, ships: [], contacts: [], targets: [], operations: [], dumping: [], harvesting: [], worlds,
  }) as unknown as CombatBoard;
  screen = await mountScreen(<CombatScreen />, (r) => (r.path === '/combat' ? { body: board() } : undefined));
  await screen.wait(10_000);
  expect(refreshMe).not.toHaveBeenCalled();
  // The hull stands on the ground during the hold: nothing is won yet.
  worlds = [velix, { ...rysh, own: false }];
  await screen.wait(10_000);
  expect(refreshMe).not.toHaveBeenCalled();
  worlds = [velix, rysh];
  await screen.wait(5_000);
  expect(refreshMe).toHaveBeenCalledTimes(1);
  worlds = [rysh, velix];
  await screen.wait(10_000);
  expect(refreshMe).toHaveBeenCalledTimes(1);
  worlds = [velix];
  await screen.wait(5_000);
  expect(refreshMe).toHaveBeenCalledTimes(2);
});
