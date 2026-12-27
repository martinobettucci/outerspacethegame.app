/** @spec docs/BACKLOG.md#O1-97 | docs/DESIGN_SYSTEM_APP.md §14.146 | docs/DESIGN_GUIDE.md §4.4 | docs/MANUAL_PLAN.md §10.117 */
import type { Trade } from '@atg/shared';
import { formatMetric } from './displayUnits';

type Lang = 'en' | 'fr';
type Specialist = Exclude<Trade, 'civilian'>;

export const percentText = (lang: Lang, value: number, digits = 0) =>
  lang === 'fr' ? formatMetric(lang, value, '%', digits) : `${formatMetric(lang, value, '', digits)}%`;

const en = {
  title: 'Trades',
  names: { civilian: 'Civilians', engineer: 'Engineers', medic: 'Medics', official: 'Officials', soldier: 'Soldiers' },
  works: { engineer: 'mining', medic: 'food, medicine', official: 'steel, water', soldier: 'fuel cells' } satisfies Record<Specialist, string>,
  everyJob: 'every job',
  gain: (work: string, pct: string) => `${work} +${pct}`,
  noGain: (work: string) => `${work}: no gain`,
  wanted: 'Target share',
  spoken: (name: string, share: string, gain: string) => `${name}: ${share}, ${gain}`,
  now: (share: string, count: string) => `now ${share} · ${count}`,
  facts: (days: number, count: string, steel: string) =>
    `Training in housing · ${days} game day away from work · light steel per ${count} trained: ${steel}`,
  unhoused: 'No housing in service: the order waits for it. Nobody is trained until then.',
  how: 'Drag a handle or touch a rung. The five shares always make 100%.',
  today: 'Today',
  order: 'Wanted',
  mark: (share: string) => `${share}: full gain`,
  raiseFirst: 'Raise a trade first.',
  pupils: (count: string) => `${count} in training`,
  retired: (count: string) => `${count} retired`,
  line: (name: string, facts: string[]) => `${name}: ${facts.join(' · ')}`,
  send: 'Set shares',
  unchanged: 'No change to send',
  nobody: 'Nobody to train',
  plan: (people: string, steel: string, time: string) => `${people} to train · ${steel} light steel · ${time}`,
  noSteel: 'Training waits for light steel: the store is empty.',
  reset: 'Reset',
  unsent: 'Nothing is sent before Set shares.',
};

const fr: typeof en = {
  title: 'Métiers',
  names: { civilian: 'Civils', engineer: 'Ingénieurs', medic: 'Médecins', official: 'Fonctionnaires', soldier: 'Soldats' },
  works: { engineer: 'extraction', medic: 'vivres, soins', official: 'acier, eau', soldier: 'piles' },
  everyJob: 'tous les travaux',
  gain: (work, pct) => `${work} +${pct}`,
  noGain: (work) => `${work} : aucun gain`,
  wanted: 'Part visée',
  spoken: (name, share, gain) => `${name} : ${share}, ${gain}`,
  now: (share, count) => `aujourd’hui ${share} · ${count}`,
  facts: (days, count, steel) =>
    `Formation dans les logements · ${days} jour de jeu sans tenir son poste · acier léger pour ${count} formés : ${steel}`,
  unhoused: 'Aucun logement en service : l’ordre l’attend. Personne n’est formé d’ici là.',
  how: 'Tirez une poignée ou touchez un cran. Les cinq parts font toujours 100 %.',
  today: 'Aujourd’hui',
  order: 'Voulu',
  mark: (share) => `${share} : gain complet`,
  raiseFirst: 'Levez d’abord un métier.',
  pupils: (count) => `En formation ${count}`,
  retired: (count) => `Retraite ${count}`,
  line: (name, facts) => `${name} : ${facts.join(' · ')}`,
  send: 'Fixer les parts',
  unchanged: 'Rien à envoyer',
  nobody: 'Personne à former',
  plan: (people, steel, time) => `${people} à former · ${steel} d’acier léger · ${time}`,
  noSteel: 'La formation attend l’acier léger : la réserve est vide.',
  reset: 'Rétablir',
  unsent: 'Rien ne part avant « Fixer les parts ».',
};

export const tradeLabels = { en, fr };
