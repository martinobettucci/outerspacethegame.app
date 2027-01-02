/** @spec docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/FLIGHT.md §21 | docs/DAT.md §14.193 | docs/DESIGN_SYSTEM.md §§1.5, 6–9 | docs/DESIGN_SYSTEM_APP.md §14.195 | docs/MANUAL_PLAN.md §10.173 */
/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
/** @spec docs/BACKLOG.md#O2-26 | docs/BACKLOG.md#O1-40 | docs/FLIGHT.md §21 | docs/GAME_BOOK.md §22 | docs/DESIGN_SYSTEM_APP.md §14.5/14.54 | docs/MANUAL_PLAN.md §5 */
import type { CombatReport } from '@atg/shared';
import type { Language } from './terms';

const en = {
  title: 'Known hazards',
  hp: 'HP',
  perDay: '/day',
  debris: 'Debris',
  surveyUnavailable: 'Survey unavailable. Check again before launch.',
  kinds: {
    cold: 'Cold field', hot: 'Hot field', radio: 'Radio field', flare: 'Flare · radio',
    black_hole: 'Black hole · radio', debris: 'Impact', takeoff: 'Take-off',
    landing: 'Landing', orbit: 'In orbit', stopped: 'Stopped there',
  },
  expectedLoss: 'Expected loss',
  flown: 'Course already flown',
  sling: 'Gravity assist · Launch',
  ram: 'Ram scoop · Launch',
  shielded: 'Shielded',
  none: 'None in sight along this course.',
  escort: 'Escort',
  immune: 'Personal craft · immune to hazards.',
  projected: 'Projected hull',
  onArrival: ' on arrival. Only current contacts count.',
  after: 'Costs after the arrival come on top.',
};

const fr: typeof en = {
  title: 'Dangers connus',
  hp: 'PV',
  perDay: '/jour',
  debris: 'Débris',
  surveyUnavailable: 'Relevé indisponible. Vérifiez à nouveau avant de partir.',
  kinds: {
    cold: 'Champ froid', hot: 'Champ chaud', radio: 'Champ radio', flare: 'Éruption stellaire',
    black_hole: 'Trou noir · rayonnement', debris: 'Choc', takeoff: 'Décollage',
    landing: 'Atterrissage', orbit: 'En orbite', stopped: 'À l’arrêt sur place',
  },
  expectedLoss: 'Perte prévue',
  flown: 'Trajet déjà parcouru',
  sling: 'Assistance gravitationnelle · Départ',
  ram: 'Collecteur dynamique · Départ',
  shielded: 'Protégé',
  none: 'Aucun danger en vue sur cette route.',
  escort: 'Escorte',
  immune: 'Vaisseau personnel · insensible aux dangers.',
  projected: 'Coque prévue',
  onArrival: ' à l’arrivée. Seuls les contacts actuels sont comptés.',
  after: 'Les coûts après l’arrivée s’ajoutent.',
};

export const hazardLabels = { en, fr };

const struck = /^Debris (crossing|landing|take-off) · (.+)$/u;
const strikes: Record<string, string> = {
  crossing: 'Traversée de débris', landing: 'Débris à l’atterrissage', 'take-off': 'Débris au décollage',
};
const stopped = /^Debris · (.+)$/u;
const impact = /^(\d+(?:\.\d+)?) HP lost\.( The hull broke apart\.)?$/u;

const brokenAtRest = 'The hull broke apart while holding position in a debris field.';

/** Only the two recorded debris losses confirm a break-up. A hit no longer
 * takes the last hull point, but the mailbox keeps the reports of its time. A report of
 * damage, or a count of ships at a lost sun, cannot identify a lost hull. */
export function reportsDebrisLoss(report: Pick<CombatReport, 'kind' | 'title' | 'detail'>) {
  return report.kind === 'hazard' &&
    ((stopped.test(report.title) && report.detail === brokenAtRest) ||
      (struck.test(report.title) && !!impact.exec(report.detail)?.[2]));
}

/** The mailbox stores one English wording. Only debris reports are read
 * here, and any other sentence is returned unchanged. */
export function hazardReport<T extends Pick<CombatReport, 'kind' | 'title' | 'detail'>>(report: T, lang: Language): T {
  if (lang !== 'fr' || report.kind !== 'hazard') return report;
  const hull = struck.exec(report.title), held = stopped.exec(report.title);
  const title = hull ? strikes[hull[1]!] + ' · ' + hull[2] : held ? 'Débris · ' + held[1] : report.title;
  const hit = impact.exec(report.detail);
  const detail = hit ? hit[1]!.replace('.', ',') + ' PV perdus.' + (hit[2] ? ' La coque s’est disloquée.' : '')
    : report.detail === brokenAtRest
      ? 'La coque s’est disloquée à l’arrêt dans un champ de débris.' : report.detail;
  return { ...report, title, detail };
}
