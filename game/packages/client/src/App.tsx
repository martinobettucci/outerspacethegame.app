/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P1 “Monorepo/app scaffolding” and §P2.codex; docs/DAT.md §2/§4; docs/DESIGN_SYSTEM_APP.md §5. */
import { t } from './i18n/en.js';
import { AppStateProvider, useAppState } from './state.tsx';
import { AudioProvider } from './audio/useAudio.tsx';
import { BgmController } from './audio/BgmController.tsx';
import { LoginScreen } from './screens/LoginScreen.tsx';
import { GameShell } from './screens/GameShell.tsx';
import './styles/shell.css';
import './styles/transmission.css';
import './styles/bridge.css';

function Root() {
  const { me, authChecked } = useAppState();
  if (!authChecked) {
    return (
      <main className="ls-bootstrap" aria-live="polite">
        <div className="ls-bootstrap__signal" aria-hidden="true">
          <span />
        </div>
        <p>{t.status.loading}</p>
      </main>
    );
  }
  return me ? <GameShell /> : <LoginScreen />;
}

export function App() {
  return (
    <AppStateProvider>
      <AudioProvider>
        <BgmController />
        <Root />
      </AudioProvider>
    </AppStateProvider>
  );
}
