/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O1-68 | docs/DAT.md §14.102 | docs/DESIGN_SYSTEM_APP.md §14.120 | docs/MANUAL_PLAN.md §10.101 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
/** @spec docs/BACKLOG.md#O1-69 | docs/BROADCAST.md §7.1 | docs/DESIGN_SYSTEM.md §11 | docs/DESIGN_SYSTEM_APP.md §14.127 | docs/MANUAL_PLAN.md §10.109 */
import { RESOURCES, type Bulletin, type People } from '@atg/shared';
import { governorInOffice } from '../i18n/characterWords';
import { peopleNames, resourceName, type Language } from '../i18n/terms';
import { formatWatch } from '../i18n/displayUnits';
import { television } from './television';
import { readNews } from './readNews';
import { captionAt, captions } from './captions';
import { routeValue } from '../i18n/issuedNames';

export const HOSTS: ReadonlyArray<{ name: string; people: People; channel: string }> = [
  { name: 'Elias Venn', people: 'human', channel: '01' },
  { name: 'Sable Nine', people: 'forged', channel: '02' },
  { name: 'Iri Vaal', people: 'vess', channel: '03' },
];
export const audience = peopleNames.en;
export const station = 'Relay';
/** The settlers who landed, as the server lists them. An older report has none
 * and keeps its text. */
function settlersSentence(peoples: readonly People[] | undefined, lang: Language): string {
  if (!peoples?.length) return '';
  const names = peoples.map((people) => peopleNames[lang][people]);
  const last = names.pop();
  const list = names.length ? names.join(', ') + (lang === 'fr' ? ' et ' : ' and ') + last : last;
  if (lang === 'en') return ` Its settlers are ${list}.`;
  return ` Ses colons appartiennent ${names.length ? 'aux peuples' : 'au peuple'} ${list}.`;
}
function frenchBulletin(e: Bulletin) {
  function item(title: string, story: string) {
    return { title, story };
  }
  switch (e.kind) {
    case 'settled':
      return item(
        'Nouvelle colonie',
        `${e.founder} a fondé une colonie sur ${e.world}.${settlersSentence(e.peoples, 'fr')} Elle figure désormais sur la carte.`,
      );
    case 'governor':
      return item(
        'Prise de fonction',
        governorInOffice(e),
      );
    case 'charter':
      return item(
        'Charte ratifiée',
        `Les fondateurs de ${e.name} ont ratifié leur charte. La nouvelle faction porte l’insigne ${e.tag}.`,
      );
    case 'gate_planned':
      return item(
        'Porte en construction',
        `${e.controller} a lancé la construction d’une porte entre ${e.origin} et ${e.end}. Son ouverture reste à confirmer.`,
      );
    case 'gate_online':
      return item(
        'Porte en service',
        `La porte reliant ${e.origin} à ${e.end} est ouverte. Vérifiez vos droits de passage et le tarif du péage avant le départ.`,
      );
    case 'toll': {
      const link = `entre ${e.origin} et ${e.end}`;
      if (e.price === null)
        return item(
          'Péage levé',
          `${e.controller} a levé le péage ${link}. Des restrictions de passage peuvent encore s’appliquer.`,
        );
      const changes = {
        new: ['Nouveau péage', 'instauré'],
        adjusted: ['Tarif révisé', 'révisé'],
        restored: ['Péage rétabli', 'rétabli'],
      } as const;
      const [title, verb] = changes[e.change];
      const quantity = e.price.amount.toLocaleString('fr-FR', { maximumFractionDigits: 12 });
      return item(
        title,
        `${e.controller} a ${verb} le péage ${link}. La taxe de base se règle en ${resourceName('fr', e.price.resource).toLocaleLowerCase('fr-FR')} et s’élève à ${quantity} T par passage.`,
      );
    }
  }
}

export function bulletinCopy(event: Bulletin, lang: Language = 'en') {
  if (lang === 'fr') return frenchBulletin(event);
  const phrase = (title: string, story: string) => ({ title, story });
  switch (event.kind) {
    case 'settled':
      return phrase(
        'Colony established',
        event.founder +
          ' has established a colony on ' +
          event.world +
          '.' +
          settlersSentence(event.peoples, 'en') +
          ' The new settlement is now on the chart.',
      );
    case 'governor':
      return phrase(
        'Governor appointed',
        'A ' +
          audience[event.people] +
          ' ' +
          event.role +
          ' has taken office as governor on ' +
          event.world +
          '.',
      );
    case 'charter':
      return phrase(
        'Charter ratified',
        'The founders of ' +
          event.name +
          ' have ratified their charter. The new faction flies the ' +
          event.tag +
          ' insignia.',
      );
    case 'gate_planned':
      return phrase(
        'Gate under construction',
        event.controller +
          ' has commissioned a gate between ' +
          event.origin +
          ' and ' +
          event.end +
          '. Opening is awaiting confirmation.',
      );
    case 'gate_online':
      return phrase(
        'Gate online',
        'The gate linking ' +
          event.origin +
          ' and ' +
          event.end +
          ' has been activated. Check passage rights and the latest toll before departure.',
      );
    case 'toll': {
      const route = ' between ' + event.origin + ' and ' + event.end;
      if (event.price === null)
        return phrase(
          'Gate toll lifted',
          event.controller + ' has lifted the toll' + route + '. Passage restrictions may still apply.',
        );
      const price = routeValue(event.price.amount, 'en') + ' T of ' + RESOURCES[event.price.resource].name;
      const change = { new: 'posted', adjusted: 'revised', restored: 'restored' }[event.change];
      return phrase(
        'Gate toll ' + change,
        event.controller +
          ' has ' +
          change +
          ' the toll' +
          route +
          '. The posted base rate is ' +
          price +
          ' per crossing.',
      );
    }
  }
}
export function eta(due: number, now: number, scale: number, lang: Language = 'en') {
  const t = television[lang];
  const total = ((due - now) * scale) / 1000;
  if (total <= 0) return t.waiting;
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  return (
    t.estimated +
    ' ' +
    (days
      ? days + t.day + ' ' + hours + 'h'
      : hours
        ? hours + 'h ' + minutes + 'm'
        : minutes
          ? minutes + 'm'
          : '<1m') +
    ' · ' +
    t.gameTime
  );
}
/** Room for a line beside the portrait of a governor, and without one. */
const lineWidth = (event: Bulletin) => (event.kind === 'governor' ? 296 : 346);
export function prepareCopy(event: Bulletin, measure: (s: string) => number, lang: Language = 'en') {
  const { story, title } = bulletinCopy(event, lang);
  const reading = readNews(story, parseInt(event.id.slice(0, 7), 16) || 17);
  const duration = Math.max(8, reading.duration, story.length / 13);
  const cues = captions(story, duration, lineWidth(event), measure);
  return {
    title,
    story,
    duration,
    cues,
    reading,
    id: event.id,
    edition: JSON.stringify(event),
    event,
    caption: (elapsed: number) => cues[captionAt(cues, elapsed)]?.lines ?? cues.at(-1)?.lines ?? [],
  };
}
export type Edition = ReturnType<typeof prepareCopy>;

/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45 — the short stamp of a bulletin, then the full one. `at` is an epoch in milliseconds. */
export function airTime(lang: Language, at: number): [string, string] {
  return [formatWatch(lang, at, false, false), formatWatch(lang, at, true)];
}
