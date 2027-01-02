/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
import { formatWatch } from '@atg/shared';
import { wallDeadline } from '../hooks/devClock';

export const pauseWords = { en: 'Paused', fr: 'En pause' } as const;

/** Use for a forecast on the save's calendar. Recorded history and human
 * protections keep their own stamps. */
export function formatDeadline(lang: 'en' | 'fr', ms: number, seconds: boolean, year = true) {
  const due = wallDeadline(ms);
  return due == null ? pauseWords[lang] : formatWatch(lang, due, seconds, year);
}

export const waitForRecruitment = {
  en: 'Recruitment waits while time is paused.',
  fr: 'Le recrutement attend la reprise du temps.',
} as const;

export const dialWords = {
  en: {
    name: 'Shared pace',
    shared: 'This setting changes time for everyone here.',
    control: 'Turn, scroll or use the arrow keys.',
    reset: 'Reset',
    pause: pauseWords.en,
    stopped: 'Work and journeys wait here. A day has no fixed end.',
    pending: 'Sending…',
    stale: 'Someone changed the setting. Check the new value and try again.',
    forbidden: 'This setting is off on this server.',
    invalid: 'Choose a marked position.',
    session: 'Sign in again to change the setting.',
    failed: 'No reply. Check the setting before trying again.',
  },
  fr: {
    name: 'Rythme commun',
    shared: 'Ce réglage change le temps pour tout le monde ici.',
    control: 'Tournez, utilisez la molette ou les flèches.',
    reset: 'Rétablir',
    pause: pauseWords.fr,
    stopped: 'Travaux et trajets attendent. La journée reste en suspens.',
    pending: 'Envoi…',
    stale: 'Quelqu’un a changé le réglage. Vérifiez la nouvelle valeur et réessayez.',
    forbidden: 'Ce réglage est désactivé sur ce serveur.',
    invalid: 'Choisissez un cran du cadran.',
    session: 'Reconnectez-vous pour changer le réglage.',
    failed: 'Pas de réponse. Vérifiez le réglage avant de réessayer.',
  },
} as const;

export const factor = (n: number) => `×${n}`;
