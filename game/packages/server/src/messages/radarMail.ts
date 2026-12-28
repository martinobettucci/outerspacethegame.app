/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/SCHEMA.md §158 */
import type { RadarReport } from '@atg/shared';

/** Both readings use the names heard at the crossing. */
export function radarMail(report: RadarReport, language: 'en' | 'fr') {
  const { count, name, captain, instrument, x, y } = report;
  const fr = language === 'fr';
  const point = [x, y].map(n => n.toLocaleString(language, { maximumFractionDigits: 2 })).join(' · ');
  const title = count > 1 ? (fr ? count + ' vaisseaux détectés' : count + ' ships detected')
    : (fr ? 'Entrée dans le radar' : 'Radar entry');
  return {
    title: [title, name, captain].join(' · '),
    detail: [instrument, point + ' pc'].join(' · '),
  };
}
