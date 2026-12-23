/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
import { RESOURCES, type Bulletin, type People } from '@atg/shared';
import { readNews } from './readNews';
import { captionAt, captions } from './captions';

export const HOSTS: ReadonlyArray<{ name: string; people: People; channel: string }> = [
  { name: 'Elias Venn', people: 'human', channel: '01' },
  { name: 'Sable Nine', people: 'forged', channel: '02' },
  { name: 'Iri Vaal', people: 'vess', channel: '03' },
];
export const audience: Record<People, string> = { human: 'Human', forged: 'Forged', vess: 'Vess' };
export const station = 'Relay';
export function bulletinCopy(event: Bulletin) {
  const phrase = (title: string, story: string) => ({ title, story });
  switch (event.kind) {
    case 'settled':
      return phrase(
        'Colony established',
        event.founder +
          ' has established a colony on ' +
          event.world +
          '. The new settlement is now on the chart.',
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
      const price = String(event.price.amount) + ' T of ' + RESOURCES[event.price.resource].name;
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
export function eta(due: number, now: number, scale: number) {
  const total = ((due - now) * scale) / 1000;
  if (total <= 0) return 'Awaiting activation';
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  return (
    'Est. ' +
    (days
      ? days + 'd ' + hours + 'h'
      : hours
        ? hours + 'h ' + minutes + 'm'
        : minutes
          ? minutes + 'm'
          : '<1m') +
    ' · game time'
  );
}
export function prepareCopy(event: Bulletin, measure: (s: string) => number) {
  const { story, title } = bulletinCopy(event);
  const reading = readNews(story, parseInt(event.id.slice(0, 7), 16) || 17);
  const duration = Math.max(8, reading.duration, story.length / 13);
  const cues = captions(story, duration, 346, measure);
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
