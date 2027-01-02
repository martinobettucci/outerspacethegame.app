/** @verifies docs/BACKLOG.md#O1-69 | docs/BROADCAST.md §7.1 | docs/DESIGN_SYSTEM_APP.md §14.127 | docs/MANUAL_PLAN.md §10.109 */
/** @verifies docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
import { describe, it, expect } from 'vitest';
import type { Bulletin } from '@atg/shared';
import { PEOPLES } from '@atg/shared';
import { HOSTS, eta, bulletinCopy, prepareCopy } from './copy';

const head = { id: 'a7044a19', at: 3200 };
const route = { ...head, origin: 'Xyra', end: 'Grey', controller: 'Kai' };
describe('Authorized news copy', () => {
  it('has a station for every people', () => {
    expect(HOSTS.map((h) => h.people)).toEqual(PEOPLES);
    expect(new Set(HOSTS.map((h) => h.name)).size).toBe(PEOPLES.length);
  });
  it('uses the post and the actual people without assigning one officer to a whole colony', () => {
    const story = bulletinCopy({
      ...head,
      kind: 'governor',
      role: 'merchant',
      people: 'forged',
      gender: 'he',
      face: 1,
      world: 'Tamar',
    });
    expect(story.story).toContain('Forged merchant');
    const settled = bulletinCopy({ ...head, kind: 'settled', founder: 'Phase', world: 'Tamar' });
    expect(settled.story).not.toContain('Forged');
    expect(settled.story).toContain('Phase');
  });
  it('makes no activation or personal passage promise on a date or historical price', () => {
    expect(eta(3600000, 0, 1)).toContain('1h');
    expect(eta(72000, 0, 3600)).toContain('3d');
    expect(eta(72000, 73000, 3600)).toBe('Awaiting activation');
    const card = bulletinCopy({ ...route, kind: 'gate_planned', due: 0 });
    expect(card.story).toContain('awaiting confirmation');
    expect(bulletinCopy({ ...route, kind: 'toll', price: null, change: 'waived' }).story).toContain(
      'restrictions',
    );
    const price = bulletinCopy({
      ...route,
      kind: 'toll',
      price: { resource: 'ore', amount: 0.005 },
      change: 'restored',
    });
    expect(price.story).toContain('0.005 T');
    expect(price.story).toContain('restored');
  });
  it('sets the whole bulletin in French, retaining names, prices, roles and uncertainty', () => {
    const reports: [Bulletin, string][] = [
      [
        { ...head, kind: 'governor', role: 'merchant', people: 'forged', gender: 'he', face: 1, world: 'Tamar' },
        'marchand du peuple Forgé',
      ],
      [{ ...head, kind: 'settled', founder: 'Grey', world: 'West' }, 'Grey a fondé une colonie sur West'],
      [{ ...head, kind: 'charter', tag: 'FREE', name: 'Alexandria' }, 'insigne FREE'],
      [{ ...route, kind: 'gate_planned', due: 0 }, 'reste à confirmer'],
      [{ ...route, kind: 'gate_online' }, 'Xyra à Grey'],
      [{ ...route, kind: 'toll', price: null, change: 'waived' }, 'restrictions de passage'],
      [
        { ...route, kind: 'toll', price: { resource: 'ore', amount: 0.005 }, change: 'restored' },
        'rétabli le péage',
      ],
      [
        { ...route, kind: 'toll', price: { resource: 'water', amount: 0.005 }, change: 'adjusted' },
        '0,005',
      ],
      [{ ...route, kind: 'toll', price: { resource: 'ore', amount: 1 }, change: 'new' }, 'minerai'],
    ];
    for (const [event, expected] of reports) {
      const edition = prepareCopy(event, (s) => s.length * 8.4, 'fr');
      expect(edition.story).toContain(expected);
      expect(edition.title).not.toEqual(bulletinCopy(event).title);
      expect(
        edition.cues
          .flatMap((c) => c.lines)
          .join('')
          .replace(/\s/g, ''),
      ).toBe(edition.story.replace(/\s/g, ''));
      expect(edition.event).toBe(event);
    }
    expect(eta(72000, 0, 3600, 'fr')).toBe('Est. 3j 0h · temps de jeu');
    expect(eta(1, 1, 1, 'fr')).toBe('Activation en attente');
  });
  it('names the peoples of the settlers, in both languages, and keeps an older report as it was', () => {
    const older = { ...head, kind: 'settled', founder: 'Grey', world: 'West' } as const;
    expect(bulletinCopy(older).story).toBe(
      'Grey has established a colony on West. The new settlement is now on the chart.',
    );
    expect(bulletinCopy(older, 'fr').story).toBe(
      'Grey a fondé une colonie sur West. Elle figure désormais sur la carte.',
    );
    const one = { ...older, peoples: ['forged'] } satisfies Bulletin;
    expect(bulletinCopy(one).story).toBe(
      'Grey has established a colony on West. Its settlers are Forged. The new settlement is now on the chart.',
    );
    expect(bulletinCopy(one, 'fr').story).toBe(
      'Grey a fondé une colonie sur West. Ses colons appartiennent au peuple Forgé. Elle figure désormais sur la carte.',
    );
    const two = { ...older, peoples: ['vess', 'human'] } satisfies Bulletin;
    expect(bulletinCopy(two).story).toContain(' Its settlers are Vess and Human. ');
    expect(bulletinCopy(two, 'fr').story).toContain(' Ses colons appartiennent aux peuples Vess et Humain. ');
    const three = { ...older, peoples: ['vess', 'human', 'forged'] } satisfies Bulletin;
    expect(bulletinCopy(three).story).toContain(' Its settlers are Vess, Human and Forged. ');
    expect(bulletinCopy(three, 'fr').story).toContain(
      ' Ses colons appartiennent aux peuples Vess, Humain et Forgé. ',
    );
    expect(bulletinCopy(three).title).toBe(bulletinCopy(older).title);
  });
  it('keeps the full authorized story available at any playback speed', () => {
    const event: Bulletin = {
      ...head,
      kind: 'charter',
      tag: 'GOLD',
      name: 'Very-A-Long-Interstellar-Charter-Name',
    };
    const { duration, cues, story, caption } = prepareCopy(event, (s) => s.length * 8.4);
    expect(
      cues
        .flatMap((c) => c.lines)
        .join('')
        .replace(/\s/g, ''),
    ).toBe(story.replace(/\s/g, ''));
    expect(caption(duration)).toEqual(cues.at(-1)?.lines);
    expect(cues[0]?.start).toBe(0);
    expect(duration).toBeGreaterThanOrEqual(8);
  });
});
