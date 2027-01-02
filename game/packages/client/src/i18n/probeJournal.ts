/** @spec docs/BACKLOG.md#O1-57 | docs/DAT.md §14.230 | docs/DESIGN_SYSTEM_APP.md §14.241 | docs/MANUAL_PLAN.md §10.217 */
/** @spec docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150 | docs/DESIGN_SYSTEM.md §1.5 | docs/DESIGN_SYSTEM_APP.md §14.160 | docs/MANUAL_PLAN.md §10.137 */
import { installedUpgradeKeys, type ProbeEntry, type Plot } from '@atg/shared';
import { aircraft } from '../watch/expeditionReadings';
import { contactCraft, placeWord } from '../scenes/whereabouts';
import { levelMark } from './catalogue';
import { formatPeople, formatWatch } from './displayUnits';
import { routeValue } from './issuedNames';
import { textFor } from './language';
import { surveyName } from './surveyNames';
import { resourceName, type Language } from './terms';

export const journalLabels = {
  en: {
    title: 'Probe journal', close: 'Close journal', first: 'First seen', last: 'Last seen',
    hint: 'Faint marks are memories from the dates shown. You cannot select them or fly to them.',
    empty: 'No entries yet. The probe records what comes into radar range.',
    loading: 'Reading the probe journal…', failed: 'The journal could not be read.', retry: 'Try again',
    planet: 'Planet', star: 'Star', black_hole: 'Black hole', wreck: 'Wreck', hull: 'Ship',
    gate: 'Gate', debris: 'Debris', quality: 'Quality', field: 'Field', flare: 'Flaring', steady: 'Steady',
    lost: 'Destroyed', artificial: 'Artificial', admitted: 'Passage allowed', refused: 'Passage barred',
    restricted: 'By permit', toll: 'Toll', construction: 'Under construction', active: 'Active',
    safe: 'Protected', exposed: 'Unprotected', heading: 'Heading', destination: 'Destination',
    loads: 'Cargo', gear: 'Equipment', hp: 'Hull points', harvesting: 'Harvesting',
    noOwner: 'Unclaimed', starter: 'Home world', live: 'In sight now', level: 'Reading',
  },
  fr: {
    title: 'Journal de la sonde', close: 'Fermer le journal', first: 'Première vue', last: 'Dernière vue',
    hint: 'Les marques pâles sont des souvenirs aux dates indiquées. Vous ne pouvez ni les sélectionner ni les choisir comme destination.',
    empty: 'Aucun relevé pour le moment. La sonde note ce qui entre à portée de radar.',
    loading: 'Lecture du journal de la sonde…', failed: 'Impossible de lire le journal.', retry: 'Réessayer',
    planet: 'Planète', star: 'Étoile', black_hole: 'Trou noir', wreck: 'Épave', hull: 'Vaisseau',
    gate: 'Porte', debris: 'Débris', quality: 'Qualité', field: 'Champ', flare: 'Éruption', steady: 'Stable',
    lost: 'Détruite', artificial: 'Artificielle', admitted: 'Passage autorisé', refused: 'Passage interdit',
    restricted: 'Sur autorisation', toll: 'Péage', construction: 'En chantier', active: 'En service',
    safe: 'Sous protection', exposed: 'Sans protection', heading: 'Cap', destination: 'Destination',
    loads: 'Cargaison', gear: 'Équipement', hp: 'Points de coque', harvesting: 'Récolte',
    noOwner: 'Libre', starter: 'Monde de départ', live: 'En vue maintenant', level: 'Relevé',
  },
};

export function journalPosition(p: Plot, lang: Language) {
  return routeValue(p.x, lang, 2) + ' · ' + routeValue(p.y, lang, 2) + ' pc';
}

export function journalName(e: ProbeEntry, lang: Language) {
  const name = journalLabels[lang][e.kind];
  return e.name ? e.kind === 'gate' ? name + ' · ' + e.name : e.name : name;
}

const line = (...words: Array<string | null | undefined | false>) => words.filter(Boolean).join(' · ');
const group = (title: string, values: string[]) => values.length ? title + ' · ' + values.join(', ') : '';

/** Dispatch by the grade fields actually present. An omitted figure must
 * never look like a measurement of zero. */
export function journalStats(e: ProbeEntry, lang: Language): string[] {
  const t = journalLabels[lang], chart = textFor(lang).galaxy;
  const number = (v: number, precision?: number) => routeValue(v, lang, precision);
  const local = (id: string) => surveyName(lang, id);
  const resource = (id: string) => resourceName(lang, id);
  const mark = (v: number) => levelMark(lang, v);
  const kind = t[e.kind];
  switch (e.kind) {
    case 'black_hole': return [kind];
    case 'debris': return [number(e.amountT, 1) + ' T'];
    case 'star': return [
      line(kind, e.starClass?.toUpperCase(), e.fuelType && resource('fuel_' + e.fuelType)),
      line(t.field + ' ' + number(e.fieldPc, 2) + ' pc', e.flaring ? t.flare : t.steady),
      group(t.harvesting, e.harvesters?.map(h => h.shipName + ' · ' + h.ownerName) ?? []),
    ].filter(Boolean);
    case 'gate': return [
      line(e.status === 'active' ? t.active : t.construction,
        e.completesAt && formatWatch(lang, Date.parse(e.completesAt), true), e.restricted && t.restricted),
      line(e.admitted ? t.admitted : t.refused, e.tollResource && t.toll + ' ' + number(e.tollAmount) + ' T ' + resource(e.tollResource)),
    ];
    case 'wreck': return [line(kind, aircraft({ hullCategory: e.category, hullSize: e.size }, lang).trim())];
    case 'hull': {
      const vessel = aircraft({ hullCategory: e.category, hullSize: e.size, probeLevel: e.probeLevel }, lang).trim();
      const lines = [line(vessel, e.ownerName), line(placeWord(contactCraft(e), lang), e.protected ? t.safe : t.exposed)];
      if (e.heading) lines.push(line(t.heading, number(e.heading.x, 2), number(e.heading.y, 2)));
      if (e.destination) lines.push(line(t.destination, journalPosition(e.destination, lang)));
      const m = e.manifest;
      if (m) {
        lines.push(line(t.hp, number(m.hp, 1) + '/' + number(m.maxHp, 1), m.harvesting && t.harvesting));
        lines.push(group(t.loads, [
          ...Object.entries(m.cargo).map(([id, n]) => resource(id) + ' ' + number(n, 2) + ' T'),
          ...m.items.map(local), ...m.units.map(u => line(local(u.key), mark(u.level))),
          ...(m.hulls ?? []).map(h => aircraft({ hullCategory: h.category, hullSize: h.size }, lang)),
        ]));
        lines.push(group(t.gear, [...m.accessories, ...installedUpgradeKeys(m.upgrades),
          ...(m.engineType ? [m.engineType + '_engine'] : [])].map(local)));
      }
      return lines.filter(Boolean);
    }
    case 'planet': {
      const d = e.intel;
      const lines = [
        line(kind, d.size?.toUpperCase(), d.climate && local(d.climate), d.isStarter && t.starter,
          e.artificial && t.artificial, e.annihilated && t.lost),
        line(d.ownerName ?? t.noOwner, t.level + ' ' + mark(d.tier), d.quality && t.quality + ' ' + d.quality),
      ];
      if (d.tiles !== undefined && d.tilesUsed !== undefined) lines.push(line(chart.intelTiles, number(d.tilesUsed) + '/' + number(d.tiles)));
      if (d.populationEstimate !== undefined) lines.push(line(chart.intelPop, '≈ ' + formatPeople(lang, d.populationEstimate)));
      if (d.spaceportOpen !== undefined)
        lines.push(d.spaceportOpen === null ? chart.intelNoSpaceport : d.spaceportOpen ? chart.intelSpaceportOpen : chart.intelSpaceportClosed);
      if (d.marketPairs) lines.push(group(chart.intelMarkets, d.marketPairs.map(p => resource(p.give) + ' → ' + resource(p.get))));
      if (d.innateOffers) lines.push(group(chart.intelOffers, d.innateOffers.map(o => resource(o.sell) + ' → ' + number(o.price) + ' ' + resource(o.want))));
      if (d.defenseCount !== undefined) lines.push(line(chart.intelDefenses, number(d.defenseCount)));
      if (d.buildings) lines.push(group(chart.intelBuildings, d.buildings.map(b => line(local(b.key), mark(b.level), local(b.status)))));
      if (d.demographicHistory) {
        const { deaths, exodus } = d.demographicHistory;
        const counts = (c: typeof deaths) => [c.children, c.actives, c.seniors].map(v => formatPeople(lang, v)).join('/');
        lines.push(line(chart.intelDeaths, counts(deaths)), line(chart.intelExodus, counts(exodus)));
      }
      if (d.deposits) lines.push(group(chart.intelDeposits, d.deposits.map(v =>
        line(resource(v.resource), number(v.remainingT) + '/' + number(v.initialT) + ' T'))));
      else if (d.depositsPresent) lines.push(group(chart.intelDeposits, d.depositsPresent.map(resource)));
      if (d.techDna) lines.push(group(chart.intelDna, d.techDna.available.map(local)));
      return lines.filter(Boolean);
    }
  }
}
