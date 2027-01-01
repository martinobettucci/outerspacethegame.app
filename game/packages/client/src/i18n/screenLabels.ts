/** @spec docs/BACKLOG.md#O1-128 | docs/DAT.md §§14.228, 14.240 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.239, 14.244 | docs/MANUAL_PLAN.md §10.218 */
const en = {
  enter: 'Full screen', leave: 'Leave full screen', unavailable: 'Full screen unavailable',
  refused: 'The browser refused the full screen request.',
  install: 'Install the game', failed: 'The browser could not open the install window.',
  share: 'Share', home: 'Add to Home Screen', close: 'Close',
};

const fr: typeof en = {
  enter: 'Plein écran', leave: 'Quitter le plein écran', unavailable: 'Plein écran indisponible',
  refused: 'Le navigateur a refusé la demande de plein écran.',
  install: 'Installer le jeu', failed: 'Le navigateur n’a pas pu ouvrir la fenêtre d’installation.',
  share: 'Partager', home: 'Sur l’écran d’accueil', close: 'Fermer',
};

export const screenLabels = { en, fr };
