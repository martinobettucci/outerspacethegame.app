/** @spec docs/BACKLOG.md#O1-128 | docs/DAT.md §§14.228, 14.240 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.239, 14.244 | docs/MANUAL_PLAN.md §10.218 */
import { installOffer } from './fullScreen/rule';
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O6-31 | docs/DAT.md §14.30 | docs/DESIGN_SYSTEM_APP.md §5/§8 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P1 “Monorepo/app scaffolding” and §P2.codex; docs/DAT.md §2/§4; docs/DESIGN_SYSTEM_APP.md §5. */
import '@fontsource/orbitron/500.css';
import '@fontsource/orbitron/700.css';
import '@fontsource-variable/inter';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import './theme.css';
import './styles/french-case.css';

// @spec docs/BACKLOG.md#O1-80 | docs/DESIGN_SYSTEM_APP.md §14.137
import { startMotion } from './access/motionChoice';
import { openDesktopPage } from './desktopPage/frame';
import { directSignal } from './scenes/three/pictureSignal';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.js';

installOffer(window);
document.documentElement.dataset.picture=directSignal()?'direct':'crt';
// Before the first picture: style sheets read the root, they do not ask the device.
startMotion(document.documentElement, window);
const rootEl = document.getElementById('root');
if (!rootEl) {
  throw new Error('Élément #root introuvable');
}

function start(mount: HTMLElement) {
  createRoot(mount).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

// @spec docs/BACKLOG.md#O1-126 | docs/DAT.md §14.228 | docs/DESIGN_SYSTEM_APP.md §14.239
// A phone in desktop mode opens the game in a page of the size of a computer.
if (!openDesktopPage(window, () => start(rootEl))) start(rootEl);
