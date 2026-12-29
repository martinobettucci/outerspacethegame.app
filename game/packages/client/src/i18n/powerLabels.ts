/** @spec docs/BACKLOG.md#O1-108 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/DESIGN_SYSTEM_APP.md §14.151.1 | docs/MANUAL_PLAN.md §10.125.1 */
import { percentSign, type Language, type PowerStop } from '@atg/shared';

export const powerNumber = (n: number, lang: Language) =>
  n.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US', { maximumFractionDigits: 3 });

export const powerShare = (n: number, lang: Language) =>
  powerNumber(Math.round(n * 1000) / 10, lang) + percentSign(lang);

const en = {
  compact: ['Now /d', 'Avg /d', 'Units'],
  fields: ['Now', 'Day average', 'Units'],
  unit: 'cells/day',
  preview: (now: string, average: string, units: string) =>
    'Now ' + now + ' fuel cells a day. Average over the next game day ' + average + '. Enough for ' + units + ' deployed units.',
  now: 'Fuel cells a day',
  max: 'At full output',
  alone: 'Automatic',
  average: 'Average over the coming game day, with the same settings and room in storage.',
  units: (cost: string) => 'One deployed unit uses ' + cost + ' cells a day. The store carries the surplus into lean hours.',
  sunlight: (actual: string, threshold: string, share: string) =>
    'Sunlight per day · ' + actual + '. Full output from ' + threshold + '. Before cloud cover, the field runs at ' + share + ' day and night.',
  sky: (name: string, share: string) => name + ' · the field keeps ' + share + ' of that output.',
  windSpeed: (share: string) => 'Wind at ' + share + ' of top speed',
  wind: (name: string, share: string) => name + ' · the wind gives ' + share + ' of full output.',
  forecast: 'Fuel cells per day at each change of weather or wind. Settings and room in storage stay the same.',
  start: 'Start', stop: 'Stop',
  reasons: {
    sealed: 'The world is sealed.',
    stopped: 'This site is out of service.',
    paused: 'You stopped this machine.',
    storage_full: 'The storage is full. Make room for fuel cells.',
    no_wind: 'There is no wind.',
  } satisfies Record<NonNullable<PowerStop>, string>,
};

const fr: typeof en = {
  compact: ['Actuel /j', 'Moy. /j', 'Unités'],
  fields: ['Actuel', 'Moyenne', 'Unités'],
  unit: 'piles/jour',
  preview: (now, average, units) =>
    'Production actuelle de piles par jour · ' + now + '. Moyenne du prochain jour de jeu · ' + average + '. Unités déployées entretenues · ' + units + '.',
  now: 'Piles par jour',
  max: 'À pleine puissance',
  alone: 'Automatique',
  average: 'Moyenne du prochain jour de jeu, à réglages et place en stock inchangés.',
  units: (cost) => 'Une unité déployée utilise ' + cost + ' pile par jour. Le stock garde les surplus pour les heures creuses.',
  sunlight: (actual, threshold, share) =>
    'Soleil par jour · ' + actual + '. Pleine puissance dès ' + threshold + '. Par ciel clair, le champ produit à ' + share + ' de jour comme de nuit.',
  sky: (name, share) => name + ' · le champ conserve ' + share + ' de cette production.',
  windSpeed: (share) => 'Vent à ' + share + ' du maximum',
  wind: (name, share) => name + ' · le vent donne ' + share + ' de la pleine puissance.',
  forecast: 'Piles par jour à chaque changement de météo ou de vent. Les réglages et la place en stock restent identiques.',
  start: 'Redémarrer', stop: 'Arrêter',
  reasons: {
    sealed: 'Le monde est sous scellés.',
    stopped: 'Ce site est hors service.',
    paused: 'Vous avez arrêté cette machine.',
    storage_full: 'Le stockage est plein. Libérez de la place pour les piles.',
    no_wind: 'Il n’y a pas de vent.',
  },
};
export const powerLabels = { en, fr };

export const powerMachines = {
  sunTracker: ['Inverter hall', 'Salle des onduleurs'],
  windRotor: ['Nacelle drive', 'Transmission de la nacelle'],
} as const;
