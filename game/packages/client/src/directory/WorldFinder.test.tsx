/** @verifies docs/BACKLOG.md#O1-31 | docs/GAME_BOOK.md §3/17 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  WorldFinder,
  normalizeSearch,
  resolveHighlight,
  resolveKey,
  selectRows,
  worldState,
  type FinderWorld,
  type KeyPress,
  type WorldFinderProps,
} from './WorldFinder';

const WORLDS: readonly FinderWorld[] = [
  { id: 'w1', name: 'Vega Prime' },
  { id: 'w2', name: 'Éridan', awaitingFounders: true },
  { id: 'w3', name: 'Anneau de Cœur', orbital: true },
  { id: 'w4', name: 'Station Ébène', orbital: true, awaitingFounders: true },
];

const HOLDINGS: readonly FinderWorld[] = Array.from({ length: 50 }, (_, index) => ({
  id: `h${index + 1}`,
  name: `Holding ${String(index + 1).padStart(2, '0')}`,
}));

const ids = (rows: ReturnType<typeof selectRows>) => rows.map((row) => row.world.id);
const all = (worlds: readonly FinderWorld[]) => selectRows(worlds, '', 'all');

const press = (key: string, extra: Partial<KeyPress> = {}): KeyPress => ({
  key,
  repeat: false,
  modified: false,
  composing: false,
  ...extra,
});

function render(props: Partial<WorldFinderProps> = {}): string {
  return renderToStaticMarkup(
    <WorldFinder worlds={WORLDS} language="en" onSelect={() => undefined} {...props} />,
  );
}

const rowsOf = (markup: string): string[] =>
  markup.match(/<button\b[^>]*class="wf-row"[\s\S]*?<\/button>/g) ?? [];
const highlightedOf = (markup: string): string[] =>
  rowsOf(markup).filter((row) => row.includes('data-highlighted="true"'));
const currentOf = (markup: string): string[] =>
  rowsOf(markup).filter((row) => row.includes('aria-current="true"'));
const optionsOf = (markup: string): (string | undefined)[] =>
  [...markup.matchAll(/<option\b[^>]*>([^<]*)<\/option>/g)].map((match) => match[1]);

describe('worldState', () => {
  it('gives orbital priority over awaiting settlers', () => {
    expect(WORLDS.map(worldState)).toEqual(['colony', 'awaiting', 'orbital', 'orbital']);
  });
});

describe('normalizeSearch', () => {
  it('folds accents, case, ligatures, apostrophes and spacing', () => {
    expect(normalizeSearch('  ÉRIDAN   Majeur ')).toBe('eridan majeur');
    expect(normalizeSearch('Cœur')).toBe('coeur');
    expect(normalizeSearch('L’Aube')).toBe("l'aube");
  });

  it('treats composed and decomposed accents alike', () => {
    expect(normalizeSearch('E\u0301ridan')).toBe(normalizeSearch('\u00C9ridan'));
  });
});

describe('selectRows', () => {
  it('ignores accents in both the query and the name', () => {
    expect(ids(selectRows(WORLDS, 'eridan', 'all'))).toEqual(['w2']);
    expect(ids(selectRows(WORLDS, 'véga', 'all'))).toEqual(['w1']);
    expect(ids(selectRows(WORLDS, 'COEUR', 'all'))).toEqual(['w3']);
  });

  it('filters by displayed state', () => {
    expect(ids(selectRows(WORLDS, '', 'colony'))).toEqual(['w1']);
    expect(ids(selectRows(WORLDS, '', 'awaiting'))).toEqual(['w2']);
    expect(ids(selectRows(WORLDS, '', 'orbital'))).toEqual(['w3', 'w4']);
  });

  it('combines name and state, and searches names only', () => {
    expect(ids(selectRows(WORLDS, 'ebene', 'orbital'))).toEqual(['w4']);
    expect(selectRows(WORLDS, 'ebene', 'awaiting')).toEqual([]);
    expect(selectRows(WORLDS, 'orbital', 'all')).toEqual([]);
  });

  it('marks as primary only the first world of the original list', () => {
    expect(all(WORLDS).map((row) => row.primary)).toEqual([true, false, false, false]);
    expect(selectRows(WORLDS, '', 'orbital').some((row) => row.primary)).toBe(false);
  });

  it('treats a blank query as no query and does not mutate its input', () => {
    const frozen = Object.freeze([...WORLDS]);
    expect(ids(selectRows(frozen, '   ', 'all'))).toEqual(['w1', 'w2', 'w3', 'w4']);
  });
});

describe('resolveHighlight', () => {
  it('prefers the requested row, then the current world, then the first row', () => {
    const rows = all(WORLDS);
    expect(resolveHighlight(rows, 'w2', 'w3')).toBe('w2');
    expect(resolveHighlight(rows, null, 'w3')).toBe('w3');
    expect(resolveHighlight(rows, null)).toBe('w1');
  });

  it('never returns a row that is no longer listed', () => {
    const rows = all(WORLDS.slice(0, 2));
    expect(resolveHighlight(rows, 'w4', 'w3')).toBe('w1');
    expect(resolveHighlight([], 'w1', 'w1')).toBeNull();
  });
});

describe('resolveKey', () => {
  const rows = all(WORLDS);

  it('moves one row at a time and stops at both ends', () => {
    expect(resolveKey(press('ArrowDown'), 'search', rows, 'w1')).toEqual({ type: 'move', id: 'w2' });
    expect(resolveKey(press('ArrowUp'), 'list', rows, 'w3')).toEqual({ type: 'move', id: 'w2' });
    expect(resolveKey(press('ArrowUp'), 'search', rows, 'w1')).toEqual({ type: 'move', id: 'w1' });
    expect(resolveKey(press('ArrowDown'), 'list', rows, 'w4')).toEqual({ type: 'move', id: 'w4' });
  });

  it('moves within the filtered rows', () => {
    const orbital = selectRows(WORLDS, '', 'orbital');
    expect(resolveKey(press('ArrowDown'), 'search', orbital, 'w3')).toEqual({
      type: 'move',
      id: 'w4',
    });
  });

  it('opens exactly the highlighted row on Enter', () => {
    expect(resolveKey(press('Enter'), 'search', rows, 'w3')).toEqual({ type: 'open', id: 'w3' });
    expect(resolveKey(press('Enter'), 'list', rows, 'w2')).toEqual({ type: 'open', id: 'w2' });
  });

  it('opens nothing for a held Enter, a missing row or an empty list', () => {
    const block = { type: 'block' };
    expect(resolveKey(press('Enter', { repeat: true }), 'search', rows, 'w1')).toEqual(block);
    expect(resolveKey(press('Enter'), 'search', rows, 'gone')).toEqual(block);
    expect(resolveKey(press('Enter'), 'search', [], null)).toEqual(block);
    expect(resolveKey(press('ArrowDown'), 'search', [], null)).toBeNull();
  });

  it('reserves Home and End for the text caret in the search field', () => {
    expect(resolveKey(press('End'), 'search', rows, 'w1')).toBeNull();
    expect(resolveKey(press('End'), 'list', rows, 'w1')).toEqual({ type: 'move', id: 'w4' });
    expect(resolveKey(press('Home'), 'list', rows, 'w4')).toEqual({ type: 'move', id: 'w1' });
  });

  it('leaves other keys, shortcuts and text composition alone', () => {
    expect(resolveKey(press('Escape'), 'search', rows, 'w1')).toBeNull();
    expect(resolveKey(press('Tab'), 'list', rows, 'w1')).toBeNull();
    expect(resolveKey(press('ArrowDown', { modified: true }), 'search', rows, 'w1')).toBeNull();
    expect(resolveKey(press('Enter', { composing: true }), 'search', rows, 'w1')).toBeNull();
  });

  it('walks through all 50 holdings', () => {
    const holdings = all(HOLDINGS);
    let highlighted = 'h1';
    for (let step = 0; step < 60; step += 1) {
      const action = resolveKey(press('ArrowDown'), 'search', holdings, highlighted);
      if (action?.type === 'move') highlighted = action.id;
    }
    expect(highlighted).toBe('h50');
  });
});

describe('WorldFinder markup', () => {
  it('exposes the exact English controls and an autofocused search', () => {
    const markup = render();
    expect(markup).toContain('aria-label="Search worlds"');
    expect(markup).toContain('aria-label="World status"');
    expect(markup).toMatch(/<input\b[^>]*autofocus/i);
    expect(optionsOf(markup)).toEqual(['All worlds', 'Colonies', 'Awaiting settlers', 'Orbital sites']);
  });

  it('distinguishes the current world and highlights it by default', () => {
    const markup = render({ activeId: 'w2' });
    expect(currentOf(markup)).toHaveLength(1);
    expect(currentOf(markup)[0]).toContain('Éridan');
    expect(currentOf(markup)[0]).toContain('Current');
    expect(highlightedOf(markup)).toEqual(currentOf(markup));
  });

  it('highlights the first world, with none current, when activeId is absent or unknown', () => {
    for (const markup of [render(), render({ activeId: 'gone' })]) {
      expect(currentOf(markup)).toEqual([]);
      expect(highlightedOf(markup)).toHaveLength(1);
      expect(highlightedOf(markup)[0]).toContain('Vega Prime');
    }
  });

  it('labels the state of every row and a single primary world', () => {
    const rows = rowsOf(render());
    expect(rows).toHaveLength(4);
    expect(rows[1]).toContain('Awaiting settlers');
    expect(rows[3]).toContain('Orbital site');
    expect(rows[3]).not.toContain('Awaiting settlers');
    expect(rows.map((row) => row.includes('Primary'))).toEqual([true, false, false, false]);
  });

  it('keeps every row in the tab order', () => {
    expect(render()).not.toContain('tabindex="-1"');
  });

  it('explains an empty directory without offering to clear filters', () => {
    const markup = render({ worlds: [] });
    expect(rowsOf(markup)).toEqual([]);
    expect(markup).toContain('No worlds on record.');
    expect(markup).toContain('0 of 0 worlds');
    expect(markup).not.toContain('Clear filters');
  });

  it('renders 50 holdings with one highlight and one current world', () => {
    const markup = render({ worlds: HOLDINGS, activeId: 'h37' });
    expect(rowsOf(markup)).toHaveLength(50);
    expect(highlightedOf(markup)).toHaveLength(1);
    expect(currentOf(markup)[0]).toContain('Holding 37');
    expect(markup).toContain('50 of 50 worlds');
    expect(markup).toContain('37 of 50');
  });

  it('is fully translated into French', () => {
    const markup = render({ language: 'fr', activeId: 'w1' });
    expect(markup).toContain('lang="fr"');
    expect(markup).toContain('aria-label="Rechercher un monde"');
    expect(markup).toContain('aria-label="Statut du monde"');
    expect(optionsOf(markup)).toEqual([
      'Tous les mondes',
      'Colonies',
      'En attente de colons',
      'Sites orbitaux',
    ]);
    expect(rowsOf(markup)[0]).toContain('Principal');
    expect(rowsOf(markup)[0]).toContain('Actuel');
    expect(rowsOf(markup)[2]).toContain('Site orbital');
    expect(markup).toContain('4 sur 4 mondes');
    expect(markup).not.toMatch(/Search|Primary|Current|Awaiting/);
  });

  it('never selects a world while rendering', () => {
    const onSelect = vi.fn();
    render({ onSelect, activeId: 'w1' });
    expect(onSelect).not.toHaveBeenCalled();
  });
});
