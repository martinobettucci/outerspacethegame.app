/** @spec docs/BACKLOG.md#O1-129 | docs/DAT.md §14.241 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.245 | docs/MANUAL_PLAN.md §10.219 */
/** @spec docs/BACKLOG.md#O1-66 | docs/DESIGN_SYSTEM_APP.md §§14.91, 14.111 */
/** @spec docs/BACKLOG.md#O6-31 | docs/DAT.md §14.30 | docs/DESIGN_SYSTEM_APP.md §5/§8 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P1 “Monorepo/app scaffolding” and §P2.codex; docs/DAT.md §2/§4; docs/DESIGN_SYSTEM_APP.md §5. */
import { FilmProvider } from './film/FilmProvider';
import { t } from './i18n/en.js';
import { AppStateProvider, useAppState } from './state.tsx';
import { AudioProvider } from './audio/useAudio.tsx';
import { BgmController } from './audio/BgmController.tsx';
/** @spec docs/BACKLOG.md §P1 “Monorepo/app scaffolding” | docs/DAT.md §2/§14 | docs/DESIGN_SYSTEM_APP.md §5/§8 | CLAUDE.md §21/22 */
import { useEffect } from 'react';
import { entryStations } from './stations/entryStations';
import { warmUp } from './stations/station';
import { SignalState } from './components/SignalState';
import { StationGate } from './stations/StationGate';
// The login form's own copy of these sheets. The bridge loads the complete
// cascade, in its order, from styles/bridgeCascade.ts.
import './styles/shell.css?gate';
import './styles/transmission.css?gate';
import './styles/bridge.css?gate';

function Bootstrap() {
  return (
    <main className="ls-bootstrap" aria-live="polite">
      <SignalState area silent>{t.status.loading}</SignalState>
    </main>
  );
}

/** Fetches the bridge while the commander signs in, never ahead of the form. */
function BridgePreheat() {
  useEffect(() => warmUp([entryStations.bridge]), []);
  return null;
}

function SignIn() {
  return (
    <StationGate station={entryStations.login} fallback={<Bootstrap />}>
      {(Login) => (
        <>
          <Login />
          <BridgePreheat />
        </>
      )}
    </StationGate>
  );
}

function Root() {
  const { me, authChecked } = useAppState();
  if (!authChecked) {
    return <Bootstrap />;
  }
  if (!me) return <SignIn />;
  return (
    <StationGate station={entryStations.bridge} fallback={<Bootstrap />}>
      {(Bridge) => <Bridge />}
    </StationGate>
  );
}

export function App() {
  return (
    <AppStateProvider>
      <AudioProvider>
        <BgmController />
        <FilmProvider><Root /></FilmProvider>
      </AudioProvider>
    </AppStateProvider>
  );
}
