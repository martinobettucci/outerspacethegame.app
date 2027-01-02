/** @spec docs/BACKLOG.md#O1-57 | docs/DAT.md §14.230 | docs/DESIGN_SYSTEM_APP.md §14.241 | docs/MANUAL_PLAN.md §10.217 */
/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.178 | docs/MANUAL_PLAN.md §10.155 */
import { installedUpgradeKeys, type Language, type RadarReport, type ShipContact } from '@atg/shared';
import { aircraft } from '../watch/expeditionReadings';
import { contactCraft, placeWord } from '../scenes/whereabouts';
import { formatWatch } from './displayUnits';
import { levelMark } from './catalogue';
import { routeValue } from './issuedNames';
import { journalLabels, journalPosition } from './probeJournal';
import { surveyName } from './surveyNames';
import { resourceName } from './terms';

const en = {
  title: 'Radar watch', warn: 'Warn me', on: 'On', off: 'Off', mixed: 'Some on', empty: 'None',
  all: { world: 'All worlds', ship: 'All ships', probe: 'All probes' },
  range: 'Radar range', paused: 'Watch paused. The setting is kept.',
  settings: 'All radar settings', reading: 'Reading radar settings…', saving: 'Saving…',
  failed: 'Could not read the radar settings.', refused: 'Change unconfirmed. Read the settings again.',
  saved: 'Setting saved.', retry: 'Try again', lost: 'Contact out of sight.',
  explain: 'New arrivals appear in Reports, even while you are away. Friends, faction members and ships already in range stay quiet.',
  defaults: 'New worlds start on. New ships and probes start off. Borrowing a telescope gives you sight only.',
  nearby: 'Ships in radar range', open: 'Radar reading', defense: 'Open in Defense', close: 'Close radar reading',
  group: (n: number) => n + ' radar contacts', owner: 'Captain', hull: 'Ship', status: 'Status',
  point: 'Position', stopped: 'No heading', none: 'None', return: 'Show the crossing on the chart',
  event: 'Radar entry', measure: 'Reading', base: 'Local radar',
};
const fr: typeof en = {
  title: 'Veille radar', warn: 'Me prévenir', on: 'Oui', off: 'Non', mixed: 'En partie', empty: 'Aucun',
  all: { world: 'Tous les mondes', ship: 'Tous les vaisseaux', probe: 'Toutes les sondes' },
  range: 'Portée radar', paused: 'Veille suspendue. Le réglage est conservé.',
  settings: 'Tous les réglages radar', reading: 'Lecture des réglages radar…', saving: 'Enregistrement…',
  failed: 'Lecture des réglages radar impossible.', refused: 'Changement sans confirmation. Relisez les réglages.',
  saved: 'Réglage enregistré.', retry: 'Réessayer', lost: 'Contact hors de vue.',
  explain: 'Les entrées figurent dans les Rapports, même en votre absence. Vos amis, les membres de votre faction et les vaisseaux déjà à portée ne déclenchent aucune alerte.',
  defaults: 'La veille est active sur les nouveaux mondes et coupée sur les nouveaux vaisseaux et sondes. Un télescope emprunté ne donne que la vue.',
  nearby: 'Vaisseaux à portée de radar', open: 'Relevé radar', defense: 'Ouvrir dans Défense', close: 'Fermer le relevé radar',
  group: n => n + ' contacts radar', owner: 'Capitaine', hull: 'Vaisseau', status: 'État',
  point: 'Position', stopped: 'Sans cap', none: 'Aucun', return: 'Voir le point d’entrée sur la carte',
  event: 'Entrée dans le radar', measure: 'Relevé', base: 'Radar local',
};
export const radarLabels = { en, fr };

export function radarPlace(r: RadarReport, lang: Language) {
  return [radarLabels[lang].event, r.instrument, r.name, r.captain, journalPosition(r, lang),
    formatWatch(lang, r.crossing, true)].join(' · ');
}

/** Only format attributes present in this reading. */
export function radarLines(row: ShipContact, lang: Language): [string, string][] {
  const t = radarLabels[lang], j = journalLabels[lang];
  const lines: [string, string][] = [
    [t.owner, row.ownerName],
    [t.hull, aircraft({ hullCategory: row.category, hullSize: row.size, probeLevel: row.probeLevel }, lang)],
    [t.status, [placeWord(contactCraft(row), lang), row.protected ? j.safe : j.exposed].join(' · ')],
    [t.point, journalPosition(row, lang)],
    [t.measure, row.tier ? levelMark(lang, row.tier) : t.base],
  ];
  if (row.heading !== undefined) lines.push([j.heading, row.heading
    ? Math.round((Math.atan2(row.heading.y, row.heading.x) * 180 / Math.PI + 360) % 360) % 360 + '°'
    : t.stopped]);
  if (row.destination !== undefined) lines.push([j.destination,
    row.destination ? journalPosition(row.destination, lang) : t.none]);
  const m = row.manifest;
  if (m) {
    const local = (id: string) => surveyName(lang, id);
    lines.push([j.hp, routeValue(m.hp, lang, 1) + ' / ' + routeValue(m.maxHp, lang, 1)]);
    if (m.harvesting) lines.push([j.harvesting, t.on]);
    const load = [
      ...Object.entries(m.cargo).filter(([, n]) => n > 0).map(([id, n]) =>
        resourceName(lang, id) + ' ' + routeValue(n, lang, 2) + ' T'),
      ...m.items.map(local), ...m.units.map(u => local(u.key) + ' ' + levelMark(lang, u.level)),
      ...(m.hulls ?? []).map(h => aircraft({ hullCategory: h.category, hullSize: h.size }, lang)),
    ];
    const gear = [...m.accessories, ...installedUpgradeKeys(m.upgrades),
      ...(m.engineType ? [m.engineType + '_engine'] : [])].map(local);
    lines.push([j.loads, load.join(' · ') || t.none], [j.gear, gear.join(' · ') || t.none]);
  }
  return lines;
}
