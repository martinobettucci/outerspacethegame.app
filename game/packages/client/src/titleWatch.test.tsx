/** @spec docs/BACKLOG.md#O1-73 | docs/DESIGN_SYSTEM_APP.md §14.103 */
/** @verifies docs/BACKLOG.md#O1-73 | docs/BACKLOG.md#O4-20 | docs/COMBAT.md §4 | docs/DESIGN_SYSTEM_APP.md §14.103 | docs/DAT.md §14.92 | CLAUDE.md §18 */
/** A title can change hands while the captain stands on any station: a conquest, a
 * collected sale, a charter. The account owns the world keys, so it watches them
 * itself, and no station has to remember to read it again. */
import { afterEach, expect, it } from 'vitest';
import { mountScreen, type LiveScreen } from './testkit/liveScreen';
import { AppStateProvider, useAppState } from './state.tsx';

let readings = 0;
let drawn = 0;
function WorldKeys() {
  const { me } = useAppState();
  drawn++;
  return <p role="status">{me ? me.planets.map((p) => p.name).join(',') : 'signed out'}</p>;
}

let screen: LiveScreen;
afterEach(() => screen?.close());

it('follows a lost and a gained world from no station at all, and only redraws on a change', async () => {
  const velix = { id: 'velix', name: 'Velix', awaitingFounders: false, orbital: false };
  const rysh = { ...velix, id: 'rysh', name: 'Rysh' };
  let worlds = [velix, rysh];
  let ended = false;
  screen = await mountScreen(
    <AppStateProvider><WorldKeys /></AppStateProvider>,
    (r) => {
      if (r.path !== '/me') return undefined;
      readings++;
      return ended ? { status: 401, body: { error: 'unauthorized' } } : { body: {
        player: { id: 'seller', displayName: 'Seller', politics: 'trade' }, planets: worlds, timeScale: 1,
      } };
    },
  );
  const keys = () => screen.find('status').textContent;
  expect(keys()).toBe('Velix,Rysh');
  const first = drawn;
  await screen.wait(20_000);
  expect(readings).toBeGreaterThan(3);
  // The same answer is the same account: the bridge is not drawn again.
  expect(drawn).toBe(first);

  worlds = [velix];
  await screen.wait(5_000);
  expect(keys()).toBe('Velix');
  worlds = [velix, rysh];
  await screen.wait(5_000);
  expect(keys()).toBe('Velix,Rysh');

  // A hidden page asks nothing and reads at once when it comes back.
  const page = document as unknown as { hidden: boolean; dispatchEvent(e: object): void };
  page.hidden = true;
  const asked = readings;
  worlds = [rysh];
  await screen.wait(30_000);
  expect(readings).toBe(asked);
  page.hidden = false;
  page.dispatchEvent({ type: 'visibilitychange', target: page, bubbles: false, defaultPrevented: false });
  await screen.wait(0);
  expect(keys()).toBe('Rysh');

  ended = true;
  await screen.wait(5_000);
  expect(keys()).toBe('signed out');
  const stopped = readings;
  await screen.wait(20_000);
  expect(readings).toBe(stopped);
});
