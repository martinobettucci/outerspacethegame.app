/** @verifies docs/BACKLOG.md#O1-116 | docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.182 | docs/MANUAL_PLAN.md §10.159 */
/** @verifies docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.182 | docs/MANUAL_PLAN.md §10.159 */
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MEETING_SHIPS, type DevClockReading, type MeetingCard, type MeetingReview, type MeetingRoster } from '@atg/shared';
import { acceptReading, forgetClock } from '../hooks/devClock';
import { meetingWords } from '../i18n/meetings';
import { LanguageScope } from '../i18n/session';
import { MeetingChoice, readDate, readPoint, selectedIds } from './MeetingChoice';
import { PassageReview, Presence, Terms, Instant, meetingStatus } from './MeetingReadings';

const home = { id: 'p', x: 100, y: 120, name: 'Faro', helped: true };
const roster: MeetingRoster = {
  home, circles: [{ x: 100, y: 120, radius: 65 }],
  ships: [
    { id: 'c', commander: true, name: 'Sovereign anchor', issuedName: 'anchor', category: 'personal', size: null },
    { id: 'a', commander: false, name: 'Orion', category: 'cargo', size: 's' },
    { id: 'b', commander: false, name: 'Iris', category: 'cargo', size: 's' },
  ],
};
const start = Date.UTC(2030, 0, 1);
const terms = { x: 101.5, y: 120, date: start + 3_600_000, limit: 1 };
const card: MeetingCard = {
  id: 'm', revision: 3, mine: true, channel: 'ch', partner: 'Alice', phase: 'agreed',
  terms, opens: start, closes: start + 7_200_000, passage: 'away', home: 'Faro', ships: ['c','a'],
  presence: [{ mine: true, count: 1, commander: roster.ships[0]!, since: start, until: start + 7_200_000 }],
};
const bill: MeetingReview = {
  home, arrival: start + 120_000, now: start, stops: 0, review: 'private',
  bills: [{ id: 'a', fuel: 16.4, aboard: 0, days: 2, crewDays: 1, fuelShort: true, storesShort: true, waiting: true }],
};
const show = (lang: 'en' | 'fr', node: ReactNode) =>
  renderToStaticMarkup(<LanguageScope lang={lang}>{node}</LanguageScope>).replaceAll('\u00a0', ' ');

describe('the appointment in the channel', () => {
  it('reads numeric coordinates only, to the edge of the chart', () => {
    expect(readPoint(' 12,5 ', '4.25')).toEqual({ x: 12.5, y: 4.25 });
    for (const bad of ['', ' ', '-2', '1e3', '2,5.5', 'Infinity', '0x6', '123456789'])
      expect(readPoint('24', bad)).toBeNull();
  });
  it('holds a chosen calendar instant across a change of real speed', () => {
    expect(readDate(start, '1,5', 1)).toBe(start + 5_400_000);
    expect(readDate(start, '1.5', 3600)).toBe(start + 1500);
    for (const bad of ['0', '1e5', '-2', '1000000000']) expect(readDate(start, bad, 1)).toBeNull();
  });
  it('always leads with the commander and keeps the selected order, including ships over the berth limit', () => {
    expect(selectedIds(roster, ['b', 'c', 'a', 'b'])).toEqual(['c', 'b', 'a']);
    expect(selectedIds({ ...roster, ships: roster.ships.slice(1) }, ['a'])).toEqual([]);
  });
  it('offers the chart, numeric entry and an ordinary fleet list in both languages', () => {
    const choice = <MeetingChoice roster={roster} bodies={[]} scale={1} busy={false} mode="propose"
      review={() => {}} />;
    for (const lang of ['en', 'fr'] as const) {
      const html = show(lang, choice);
      expect(html).toMatch(/<canvas[^>]*tabindex="0"/i);
      expect(html).toContain('inputMode="decimal"');
      expect(html).toContain('type="checkbox"');
      expect(html).toContain(String(MEETING_SHIPS));
      expect(html).toContain(lang === 'fr' ? 'Ancre souveraine' : 'Sovereign anchor');
      expect(html).toContain('Orion');
    }
    const accept = show('fr', <MeetingChoice roster={roster} scale={1} busy={false} mode="accept" card={card} review={() => {}} />);
    expect(accept).not.toContain('canvas');
    expect(accept).toContain('101,5');
  });
  it('gives both clocks and keeps shortage, waiting and the effect on the world visible', () => {
    const review = <><Terms terms={terms} scale={4} /><PassageReview review={bill} roster={roster} scale={4} limit={1} /></>;
    const fr = show('fr', review), en = show('en', review);
    for (const word of ['Faro', 'Orion', '16,4', 'carburant', 'vivres', 'attend', 'longue portée', 'aide'])
      expect(fr).toContain(word);
    for (const word of ['fuel', 'supplies', 'wait', 'long sight', 'help']) expect(en).toContain(word);
    expect(en).not.toContain('private');
  });
  it('writes a date once while the two clocks read the same, and names both when they differ', () => {
    const at = Date.UTC(2026, 11, 29, 12);
    for (const lang of ['en', 'fr'] as const) {
      const t = meetingWords[lang], one = show(lang, <Instant at={at} />);
      expect(one.match(/UTC/gu)).toHaveLength(1);
      expect(one).not.toContain(t.game);
      expect(one).not.toContain(t.real);
    }
    acceptReading('alice', { revision: 1, base: 60, speed: 120, remainder: 0, nowMs: at - 7_200_000, wallMs: at - 7_200_000 } as DevClockReading);
    try {
      for (const lang of ['en', 'fr'] as const) {
        const t = meetingWords[lang], both = show(lang, <Instant at={at} />);
        expect(both).toContain(t.game + ' · ');
        expect(both).toContain(t.real + ' · ');
        expect(both.match(/UTC/gu)).toHaveLength(2);
      }
    } finally { forgetClock(); }
  });
  it('reads only docked commanders and distinguishes together, returning and home', () => {
    const first = show('fr', <Presence card={card} />);
    expect(first).toContain('Ancre souveraine');
    expect(first).not.toContain('Alice');
    const both = { ...card, presence: [...card.presence, { ...card.presence[0]!, mine: false, commander: { name: 'Echo' } }] };
    expect(show('en', <Presence card={both} />)).toContain('Echo');
    expect(meetingStatus(both, 'en')).toBe('Fleets together');
    expect(meetingStatus({ ...card, presence: [], phase: 'ended', passage: 'returning' }, 'fr')).toMatch(/retour/i);
    expect(meetingStatus({ ...card, presence: [], phase: 'ended', passage: 'home' }, 'en')).toMatch(/home/i);
  });
});
