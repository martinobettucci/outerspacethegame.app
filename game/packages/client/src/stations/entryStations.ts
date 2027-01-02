/** @spec docs/BACKLOG.md#O6-31 | docs/DAT.md §2/§14 | docs/DESIGN_SYSTEM_APP.md §5/§8 | CLAUDE.md §21/22 */
import { createStation } from './station';

/** The two stations the page can open on. Keep every other import out of here:
 * whatever this module reaches statically is paid for before the login form. */
export const entryStations = {
  login: createStation('login', () => import('../screens/LoginScreen').then((m) => m.LoginScreen)),
  bridge: createStation('bridge', () =>
    import('../screens/GameShell').then((m) => {
      // The bridge always opens on the chart. Fetch it without waiting for a render.
      void m.bridgeStations.chart.load().catch(() => undefined);
      return m.GameShell;
    }),
  ),
};
