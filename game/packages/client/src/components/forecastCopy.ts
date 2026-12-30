/** @spec docs/BACKLOG.md#O5-47 | docs/DESIGN_SYSTEM_APP.md §14.216 | docs/MANUAL_PLAN.md §10.194 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 */
/** @spec docs/BACKLOG.md#O1-86 | docs/DESIGN_SYSTEM_APP.md §14.140 | docs/MANUAL_PLAN.md §10.123 */
export const forecastCopy = {
  en: {
    title: 'Forecast, T a day', good: 'Good', made: 'made', used: 'used', now: 'Now', after: 'After Apply',
    would: 'Would give', atSetting: 'At this setting', change: 'Change', limit: 'Held back:',
    paused: 'Paused at 0%. At 100% it would give:',
    works: 'Under works. Once they end it will give:',
    training: 'A new team gives less until it has trained. After that:',
    nothing: 'This order makes and uses nothing.',
  },
  fr: {
    title: 'Prévision, T par jour', good: 'Matière', made: 'produit', used: 'consommé', now: 'Maintenant',
    after: 'Après Appliquer', would: 'Donnerait', atSetting: 'Avec ce réglage', change: 'Écart', limit: 'Freiné\u00a0:',
    paused: 'À l’arrêt à 0\u00a0%. À 100\u00a0% il donnerait\u00a0:',
    works: 'En travaux. À la fin des travaux il donnera\u00a0:',
    training: 'Une nouvelle équipe donne moins tant qu’elle n’est pas formée. Ensuite\u00a0:',
    nothing: 'Cet ordre ne produit et ne consomme rien.',
  },
} as const;
