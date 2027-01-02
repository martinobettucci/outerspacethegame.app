/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O2-42 | docs/DESIGN_SYSTEM_APP.md §14.102 | docs/MANUAL_PLAN.md §10.85 */
/** @verifies docs/BACKLOG.md#O2-42 | docs/DESIGN_SYSTEM_APP.md §14.102 | docs/MANUAL_PLAN.md §10.85 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { ScanStamp as Scan } from '@atg/shared';
import { DurationProvider } from '../hooks/durations';
import { ScanStamp } from './ScanStamp';

const takenAt = '2026-07-30T12:00:00.000Z';
const note = (from: Scan['from'], lang: 'en' | 'fr' = 'en') => renderToStaticMarkup(
  <DurationProvider value={1}><ScanStamp scan={{ takenAt, from }} lang={lang} /></DurationProvider>,
);

describe('the note above a deep scan picture', () => {
  it('gives the date in UTC, the age, and what the date covers', () => {
    const text = note(2);
    expect(text).toContain(`dateTime="${takenAt}"`);
    expect(text).toContain('30 Jul 2026');
    expect(text).toContain('UTC');
    // At the pace of the clock on the wall, the age reads once.
    expect(text).toMatch(/Age: \d[^<]*/);
    expect(text).not.toMatch(/in game|real time/);
    expect(text).toContain('From here on: as it was then');
  });
  it('says when the whole reading is old', () => {
    expect(note(1)).toContain('All of this is as it was then');
  });
  it('says that an older scan kept no picture, in French too', () => {
    const text = note(null, 'fr');
    expect(text).toContain('Scan profond du');
    expect(text).toContain('30 juil. 2026');
    expect(text).toContain('Ancienneté');
    expect(text).toContain('n’a gardé aucune image');
  });
});
