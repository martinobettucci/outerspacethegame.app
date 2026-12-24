/** @spec docs/BACKLOG.md#O6-31 | docs/DAT.md §2/§14 | docs/DESIGN_SYSTEM_APP.md §5/§8 | CLAUDE.md §21/22 | CLAUDE.md §23 */
export const stationCopy = {
  en: {
    loading: 'Tuning station…',
    failed: 'This station did not load. Reload the bridge to open it. Confirmed orders are kept.',
    offline: 'The bridge cannot be reached. Check your connection, then reload.',
    reload: 'Reload the bridge',
    checking: 'Checking the link…',
    close: 'Close',
  },
  fr: {
    loading: 'Ouverture du poste…',
    failed: 'Ce poste ne s’est pas chargé. Rechargez la passerelle pour l’ouvrir. Les ordres confirmés sont conservés.',
    offline: 'La passerelle est injoignable. Vérifiez votre connexion, puis rechargez.',
    reload: 'Recharger la passerelle',
    checking: 'Vérification de la liaison…',
    close: 'Fermer',
  },
} as const;
