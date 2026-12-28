/** @spec docs/BACKLOG.md#O1-108 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
import type { Language } from './terms';

/** Words cut into the canvas instruments. A canvas has no text node, so each
 * face receives its language and reads its plates here. */
const en = {
  census: { remaining: 'REMAINING', travelling: 'TRAVELLING', threshold: 'THRESHOLD', ages: ['YOUNG', 'ADULT', 'ELDER'], empty: 'EMPTY', occupied: 'OCCUPIED' },
  life: { food: 'FOOD', water: 'WATER', air: 'AIR', days: 'DAYS', low: 'LOW', crit: 'CRIT', fault: 'FAULT' },
  drive: {
    title: 'CELL DRIVE', aboard: 'ABOARD', required: 'REQUIRED', transit: 'TRANSIT', hours: 'HRS', standby: 'STBY',
    noData: 'NO FUEL DATA', shortfall: 'SHORTFALL', enough: 'FUEL OK', dial: 'PROPELLANT % OF NEED',
  },
  room: { now: 'NOW', goal: 'GOAL' },
  climate: { climate: 'CLIMATE', index: 'INDEX', grade: 'GRADE', progress: 'PROGRESS' },
  rations: { food: 'FOOD', unknown: 'N/A', day: 'd' },
  transfer: {
    before: 'BEFORE', after: 'AFTER', load: 'LOAD', unload: 'UNLOAD',
    states: { ready: 'READY', idle: 'NO LOAD', over: 'OVER LIMIT', under: 'BELOW ZERO', invalid: 'NO DATA' },
  },
  meter: { peak: 'PEAK', over: 'OVER' },
};
const fr: typeof en = {
  census: { remaining: 'RESTENT', travelling: 'EMBARQUENT', threshold: 'SEUIL', ages: ['JEUNE', 'ACTIF', 'AÎNÉ'], empty: 'VIDE', occupied: 'HABITÉ' },
  life: { food: 'VIVRES', water: 'EAU', air: 'AIR', days: 'JOURS', low: 'BAS', crit: 'CRIT.', fault: 'PANNE' },
  drive: {
    title: 'PROPULSION', aboard: 'À BORD', required: 'REQUIS', transit: 'TRAJET', hours: 'H', standby: 'VEILLE',
    noData: 'CARBURANT INCONNU', shortfall: 'MANQUE', enough: 'CARBURANT OK', dial: 'CARBURANT % DU BESOIN',
  },
  room: { now: 'ACTUEL', goal: 'CIBLE' },
  climate: { climate: 'INDICE', index: 'CLIMAT', grade: 'CLASSE', progress: 'AVANCÉE' },
  rations: { food: 'VIV.', unknown: '—', day: 'j' },
  transfer: {
    before: 'AVANT', after: 'APRÈS', load: 'CHARGE', unload: 'DÉCHARGE',
    states: { ready: 'PRÊT', idle: 'AUCUNE CHARGE', over: 'LIMITE PASSÉE', under: 'SOUS ZÉRO', invalid: 'AUCUN RELEVÉ' },
  },
  meter: { peak: 'CRÊTE', over: 'SAT.' },
};
export const engravings: Record<Language, typeof en> = { en, fr };

/** A drawn figure with the decimal mark of the language. */
export const drawnFigure = (text: string, lang: Language) => (lang === 'fr' ? text.replace('.', ',') : text);
