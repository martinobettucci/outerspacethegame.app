/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
import { defineCopy } from './bridgeCopy';
import { t } from '../i18n/en';

export const instrument = defineCopy({
  access: { en: 'Bridge settings', fr: 'Réglages de passerelle' },
  display: { en: 'Display', fr: 'Affichage' },
  commands: { en: 'Commands', fr: 'Commandes' },
  language: { en: 'Bridge language', fr: 'Langue de la passerelle' },
  languageHelp: {
    en: 'Shared by the bridge, training, television and Codex. Names and archived messages keep their wording.',
    fr: 'Réglage commun à la passerelle, à la formation, au téléviseur et au Codex. Les noms et les archives gardent leur formulation d’origine.',
  },
  memory: {
    en: 'These display settings last until you leave the bridge. Browser storage is unavailable.',
    fr: 'Ces réglages restent actifs jusqu’à la déconnexion. Enregistrement local indisponible.',
  },
  frame: { en: 'Optical test', fr: 'Mire optique' },
  moving: { en: 'Motion on', fr: 'Animation active' },
  stationary: { en: 'Motion reduced', fr: 'Animation réduite' },
  system: { en: 'Your device limits motion', fr: 'Animation limitée par l’appareil' },
  switches: {
    en: 'Display controls stay on this device.',
    fr: 'Les réglages d’affichage restent sur cet appareil.',
  },
  search: {
    en: 'Select a destination with the mouse or use the arrow keys and Enter.',
    fr: 'Choisissez un poste à la souris ou avec les flèches et Entrée.',
  },
  off: {
    en: 'Letter shortcuts are off. You can still select a destination here.',
    fr: 'Raccourcis désactivés. Vous pouvez toujours choisir un poste ici.',
  },
  liveKeys: { en: 'Station keys', fr: 'Accès direct' },
  saved: { en: 'Keyboard shortcuts restored', fr: 'Raccourcis rétablis' },
  loading: { en: 'Powering instruments…', fr: 'Mise sous tension…' },
  skip: { en: 'Skip to game view', fr: 'Aller à la zone de jeu' },
  nav: { en: 'Main', fr: 'Navigation principale' },
  brand: { en: 'Reconnect to bridge', fr: 'Revenir à la passerelle' },
  title: { en: 'Bridge', fr: 'Passerelle' },
  registry: { en: 'Registry', fr: 'Registre' },
  watch: { en: 'First watch', fr: 'Formation' },
  leave: { en: 'Log out', fr: 'Déconnexion' },
});
export const bridgeNav = {
  en: t.nav,
  fr: {
    ...t.nav,
    bridge: 'Passerelle',
    galaxy: 'Galaxie',
    planets: 'Planètes',
    fleet: 'Flotte',
    market: 'Marché',
    comms: 'Communications',
    factions: 'Factions',
    defense: 'Défense',
    logout: 'Déconnexion',
  },
};
export const clockWords = {
  en: t.simulationClock,
  fr: {
    title: 'Horloge de simulation',
    close: 'Fermer l’horloge de simulation',
    description:
      'Les voyages, la production et le ravitaillement se poursuivent en votre absence. Voici les durées réelles correspondantes.',
    hour: 'Une heure de jeu',
    day: 'Un jour de jeu',
    week: 'Une semaine de jeu',
    exception:
      'L’ancienneté du compte, l’expiration de la session et les limites de messagerie suivent le temps réel à toutes les vitesses.',
  },
};
