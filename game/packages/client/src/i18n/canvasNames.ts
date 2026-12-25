/** @spec docs/BACKLOG.md#O1-52 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
import type { Language } from './terms';

/** Accessible names of the canvases that take the keyboard. */
export const canvasNames = {
  en: {
    chart:
      'Interactive galaxy map. Arrows pan. Shift and arrows rotate or tilt. Plus and minus zoom. Home resets the view. Enter or Space selects the centre.',
    backup:
      'Interactive galaxy map. Backup display. Arrows pan. Shift and arrows rotate or tilt. Plus and minus zoom. Home resets the view. Enter or Space selects the centre.',
    colony:
      'Colony camera. Arrows to pan. Shift and arrows rotate or tilt. Plus or minus zoom. Home resets the view. Tab to inspect a tile.',
  },
  fr: {
    chart:
      'Carte interactive de la galaxie. Les flèches déplacent la vue. Maj et les flèches la tournent ou l’inclinent. Plus et moins règlent le zoom. Début rétablit la vue. Entrée ou Espace sélectionne le centre.',
    backup:
      'Carte interactive de la galaxie. Affichage de secours. Les flèches déplacent la vue. Maj et les flèches la tournent ou l’inclinent. Plus et moins règlent le zoom. Début rétablit la vue. Entrée ou Espace sélectionne le centre.',
    colony:
      'Caméra de la colonie. Les flèches déplacent la vue. Maj et les flèches la tournent ou l’inclinent. Plus et moins règlent le zoom. Début rétablit la vue. Tab parcourt les cases.',
  },
} satisfies Record<Language, Record<'chart' | 'backup' | 'colony', string>>;

/** The scene outlives a change of language, so its canvas is named from outside. */
export function nameCanvas(mount: HTMLElement | null, kind: keyof typeof canvasNames.en, lang: Language) {
  for (const canvas of mount?.querySelectorAll('canvas[tabindex="0"]') ?? []) canvas.setAttribute('aria-label', canvasNames[lang][kind]);
}
