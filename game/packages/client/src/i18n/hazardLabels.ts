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
    black_hole: 'Black hole · radio', debris: 'Impact', departure: 'At departure', arrival: 'On arrival',
  },
  lossLikely: 'Hull loss likely',
  hullLoss: 'Hull loss',
  expectedLoss: 'Expected loss',
  flown: 'Course already flown',
  sling: 'Gravity assist · Launch',
  ram: 'Ram scoop · Launch',
  shielded: 'Shielded',
  none: 'None in sight along this course.',
  escort: 'Escort',
  immune: 'Personal craft · immune to hazards.',
  lethal: 'Debris could destroy this ship before arrival. Adjust course to avoid the impact.',
  projected: 'Projected hull',
  onArrival: ' on arrival. Only current contacts count.',
  separation: 'Escort estimates stop at separation.',
  dailyRates: 'Daily rates apply only while stopped.',
};

const fr: typeof en = {
  title: 'Dangers connus',
  hp: 'PV',
  perDay: '/jour',
  debris: 'Débris',
  surveyUnavailable: 'Relevé indisponible. Vérifiez à nouveau avant de partir.',
  kinds: {
    cold: 'Champ froid', hot: 'Champ chaud', radio: 'Champ radio', flare: 'Éruption stellaire',
    black_hole: 'Trou noir · rayonnement', debris: 'Choc', departure: 'Au départ', arrival: 'À l’arrivée',
  },
  lossLikely: 'Perte probable du vaisseau',
  hullLoss: 'Perte du vaisseau',
  expectedLoss: 'Perte prévue',
  flown: 'Trajet déjà parcouru',
  sling: 'Assistance gravitationnelle · Départ',
  ram: 'Collecteur dynamique · Départ',
  shielded: 'Protégé',
  none: 'Aucun danger en vue sur cette route.',
  escort: 'Escorte',
  immune: 'Vaisseau personnel · insensible aux dangers.',
  lethal: 'Des débris pourraient détruire ce vaisseau avant l’arrivée. Modifiez la route pour éviter le choc.',
  projected: 'Coque prévue',
  onArrival: ' à l’arrivée. Seuls les contacts actuels sont comptés.',
  separation: 'Les prévisions des escortes s’arrêtent à la séparation.',
  dailyRates: 'Les taux journaliers ne s’appliquent qu’à l’arrêt.',
};

export const hazardLabels = { en, fr };

const crossing = /^Debris crossing · (.+)$/u;
const stopped = /^Debris · (.+)$/u;
const impact = /^(\d+(?:\.\d+)?) HP lost\.( The hull broke apart\.)?$/u;

const brokenAtRest = 'The hull broke apart while holding position in a debris field.';

/** Only the two recorded debris losses confirm a break-up. A report of
 * damage, or a count of ships at a lost sun, cannot identify a lost hull. */
export function reportsDebrisLoss(report: Pick<CombatReport, 'kind' | 'title' | 'detail'>) {
  return report.kind === 'hazard' &&
    ((stopped.test(report.title) && report.detail === brokenAtRest) ||
      (crossing.test(report.title) && !!impact.exec(report.detail)?.[2]));
}

/** The mailbox stores one English wording. Only debris reports are read
 * here, and any other sentence is returned unchanged. */
export function hazardReport<T extends Pick<CombatReport, 'kind' | 'title' | 'detail'>>(report: T, lang: Language): T {
  if (lang !== 'fr' || report.kind !== 'hazard') return report;
  const crossed = crossing.exec(report.title), held = stopped.exec(report.title);
  const title = crossed ? 'Traversée de débris · ' + crossed[1] : held ? 'Débris · ' + held[1] : report.title;
  const hit = impact.exec(report.detail);
  const detail = hit ? hit[1]!.replace('.', ',') + ' PV perdus.' + (hit[2] ? ' La coque s’est disloquée.' : '')
    : report.detail === brokenAtRest
      ? 'La coque s’est disloquée à l’arrêt dans un champ de débris.' : report.detail;
  return { ...report, title, detail };
}
