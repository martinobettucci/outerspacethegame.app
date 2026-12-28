/** @spec docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150 | docs/DESIGN_SYSTEM.md §1.5 | docs/DESIGN_SYSTEM_APP.md §14.160 | docs/MANUAL_PLAN.md §10.137 */
/** @verifies docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150 | docs/DESIGN_SYSTEM.md §1.5 | docs/DESIGN_SYSTEM_APP.md §14.160 | docs/MANUAL_PLAN.md §10.137 */
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { formatWatch, JOURNAL_OPACITY, type ProbeEntry } from '@atg/shared';
import { ProbeMarks, JournalList, heldProbe } from './ProbeJournal';
import type { ShipView } from '../api';
import { journalStats } from '../i18n/probeJournal';

const firstSeenMs = Date.UTC(2026, 11, 1, 21, 0), lastSeenMs = firstSeenMs + 86_400_000;
const sight = { firstSeenMs, lastSeenMs, inSight: false, id: 'outside', x: -12.5, y: 7, name: 'Aster Vale' };
const planet: ProbeEntry = {
  ...sight, kind: 'planet', artificial: false, annihilated: false,
  intel: { tier: 4, size: 's', climate: 'cold', quality: 'B', ownerName: null,
    isStarter: false, deposits: [{ resource: 'ore', initialT: 70, remainingT: 30 }] },
};
const marks = (entries: ProbeEntry[]) => renderToStaticMarkup(
  <ProbeMarks entries={entries} lang="en" project={(x, y) => ({ x: 100 + x, y: 80 + y })} width={800} height={600}/>,
);

it('projects the frozen point at quarter opacity, outside all chart controls', () => {
  const html = marks([planet]);
  expect(html).toContain('Aster Vale');
  expect(html).toContain('translate(87.5 87)');
  expect(html).toContain('opacity="' + JOURNAL_OPACITY + '"');
  expect(html).toContain('aria-hidden="true"');
  expect(html).toContain('pointer-events="none"');
  expect(html).not.toMatch(/tabindex|href=|<button|<option|role=|data-body=|data-ship=/i);
  expect(marks([])).toBe('');
});

it.each(['en', 'fr'] as const)('shows both dates, localized figures and a plain warning · %s', lang => {
  const html = renderToStaticMarkup(<JournalList lang={lang} entries={[planet]} failed={false} retry={() => {}} />);
  expect(html).toContain('Aster Vale');
  expect(html).toContain(formatWatch(lang, firstSeenMs, true));
  expect(html).toContain(formatWatch(lang, lastSeenMs, true));
  expect(html).toContain(lang === 'fr' ? '-12,50' : '-12.50');
  expect(html).toContain('30/70 T');
  expect(html).toContain(lang === 'fr' ? 'souvenirs' : 'memories');
  expect(html).not.toMatch(/<button|<a |<option|href=/);
  const empty = renderToStaticMarkup(<JournalList lang={lang} entries={[]} failed={false} retry={() => {}} />);
  expect(empty).toContain('data-kind="empty"');
  const failure = renderToStaticMarkup(<JournalList lang={lang} failed retry={() => {}} />);
  expect(failure).toContain('role="alert"');
  expect(failure).toContain(lang === 'fr' ? 'Réessayer' : 'Try again');
});

it('carries no destination, cargo or level on a basic contact and no nulls in the copy', () => {
  const contact: ProbeEntry = { ...sight, kind: 'hull', ownerName: 'Scout', tier: 0,
    category: 'probe', size: null, status: 'idle', protected: false };
  for (const lang of ['en', 'fr'] as const) {
    const text = journalStats(contact, lang).join(' ');
    expect(text).toContain('Scout');
    expect(text).not.toMatch(/undefined|null|[LN]1|destination|cargaison|manifest/i);
  }
});

it('drops a lost book or a withdrawn load before a late answer can be drawn', () => {
  const hull = { id: 'ship', hullCategory: 'civil', cradledProbes: [{ id: 'probe', name: 'Scout' }] } as ShipView;
  expect(heldProbe(hull, 'probe')).toBe('Scout');
  expect(heldProbe({ ...hull, cradledProbes: [] }, 'probe')).toBeUndefined();
  expect(heldProbe(null, 'probe')).toBeUndefined();
  expect(heldProbe(hull, 'ship')).toBeUndefined();
  expect(heldProbe({ ...hull, hullCategory: 'probe', name: 'Watch' }, 'ship')).toBe('Watch');
});
