/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
/** @verifies docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
/** @verifies docs/BACKLOG.md#O1-55 | docs/BOURSE.md §9 | docs/BROADCAST.md §§7.2/7.4 | docs/DESIGN_SYSTEM_APP.md §14.21 | docs/MANUAL_PLAN.md §10.32 */
/** @verifies docs/BACKLOG.md#O2-25 | docs/FLIGHT.md §8/20 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O1-36 | docs/OVERHAUL.md §O1.36 | docs/DESIGN_SYSTEM_APP.md §14.50 | docs/MANUAL_PLAN.md §1/6/10.28 */
import { describe, expect, it } from 'vitest';
import { readerPages, searchTopics } from './topics';
import { CODEX_SECTIONS } from './sections';
import { HANDBOOK_PLATE_IDS, HANDBOOK_PLATES } from './handbookPlates';
import { createReading, stepReading } from './readingHistory';
import { defaultSectionFor } from './route';

const source = HANDBOOK_PLATE_IDS.map((id) => ({
  id,
  title: id === 'crusader' ? 'Flying colony' : id === 'cargo' ? 'Cargo & the hold' : id,
}));
const all = readerPages(source, true, true);
describe('Topic search uses only the available chapters', () => {
  it('covers exactly the available article IDs and no extra plates', () => {
    const articles = CODEX_SECTIONS.map((s) => s.id).sort();
    expect(new Set(articles).size).toBe(articles.length);
    expect(articles).toEqual([...HANDBOOK_PLATE_IDS].sort());
    expect(Object.keys(HANDBOOK_PLATES).sort()).toEqual(articles);
    for (const entry of CODEX_SECTIONS) {
      for (const lang of ['en', 'fr'] as const) {
        const hits = searchTopics(CODEX_SECTIONS, entry.title, lang);
        expect(
          hits.some((hit) => hit.id === entry.id),
          entry.title,
        ).toBe(true);
      }
    }
  });
  for (const registry of [true, false]) {
    for (const carrier of [true, false]) {
      it('applies both rights before counting or searching ' + registry + '/' + carrier, () => {
        const chapters = readerPages(source, registry, carrier);
        expect(chapters.length).toBe(source.length - Number(!registry) - Number(!carrier));
        for (const term of ['Flying colony', 'Crusader', 'carrier', 'upper decks']) {
          expect(searchTopics(chapters, term, 'en').map((r) => r.id)).toEqual(carrier ? ['crusader'] : []);
        }
        expect(searchTopics(chapters, 'ponts supérieurs', 'fr').map((r) => r.id)).toEqual(
          carrier ? ['crusader'] : [],
        );
        expect(searchTopics(chapters, 'porte-vaisseaux', 'fr').map((r) => r.id)).toEqual(
          carrier ? ['crusader'] : [],
        );
        expect(searchTopics(chapters, 'chartes', 'fr').map((r) => r.id)).toEqual(
          registry ? ['registry'] : [],
        );
      });
    }
  }
  it('does not bring private titles back with the previous page', () => {
    const ids = all.map((s) => s.id);
    const initial = createReading('crusader', ids);
    const page = stepReading(initial, { type: 'open', id: 'cargo' }, ids);
    expect(page.past).toHaveLength(1);
    const hidden = readerPages(source, false, false).map((s) => s.id);
    const back = stepReading(page, { type: 'back' }, hidden);
    expect(back.past).toHaveLength(0);
    expect(back.current?.id).toBe('cargo');
    expect(stepReading(back, { type: 'back' }, ids).current?.id).toBe('cargo');
  });
  it.each(['equipage', 'équipage', 'rations equipage'])('links %s to crew provisions', (query) => {
    const rows = searchTopics(all, query, 'fr');
    expect(rows[0]?.id).toBe('flight');
    const row = rows[0]!;
    expect(row.spans.map((s) => row.text.slice(s.start, s.end)).join(' ')).toContain('équipage');
  });
  it('finds the original English title in French', () => {
    expect(searchTopics(all, 'cargo & the hold', 'fr')[0]?.id).toBe('cargo');
  });
  it('adds an in-range highlight for a synonym absent from the article summary', () => {
    const result = searchTopics(all, 'navette', 'fr')[0]!;
    expect(result.id).toBe('flight');
    expect(result.spans.map((s) => result.text.slice(s.start, s.end))).toContain('navette');
  });
  it('prints the matched carrier term once even if two aliases match', () => {
    const match = searchTopics(all, 'crusader', 'en')[0]!;
    expect(match.text.match(/crusader/gi)).toHaveLength(1);
    expect(match.spans).toHaveLength(1);
  });
  it('keeps the previous contextual links', () => {
    expect(defaultSectionFor('planet')).toBe('deposits');
    expect(defaultSectionFor('galaxy')).toBe('cargo');
    expect(defaultSectionFor('market')).toBe('exchange');
    expect(defaultSectionFor('bourse')).toBe('bourse');
    expect(defaultSectionFor('registry')).toBe('registry');
    expect(defaultSectionFor('combat')).toBe('combat');
    expect(defaultSectionFor('comms')).toBe('diplomacy');
  });
});

it('opens Flight for the in-flight course control', () => {
  expect(searchTopics(all, 'change course', 'en')[0]?.id).toBe('flight');
});
