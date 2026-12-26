/** @verifies docs/BACKLOG.md#O5-5b | docs/OPTIONAL_SERVICES.md §5.4 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.39 | docs/MANUAL_PLAN.md §10.18 */
import { Children, isValidElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  FirstManifest,
  ManifestActions,
  formatDecimal,
  manifestRows,
  outstandingCargo,
  selectObjective,
  toDecimal,
} from './FirstManifest';
import type { ManifestEntry, ManifestLang, ManifestObjective } from './FirstManifest';

const noop = (): void => undefined;

function entry(key: string, research: number, placement: number, available: number): ManifestEntry {
  return { key, label: key.toUpperCase(), research, placement, available };
}

function objective(id: string, entries: readonly ManifestEntry[]): ManifestObjective {
  return { id, label: `Workshop ${id}`, image: `/img/${id}.webp`, entries };
}

function render(objectives: readonly ManifestObjective[], lang: ManifestLang = 'en'): string {
  return renderToStaticMarkup(
    <FirstManifest lang={lang} objectives={objectives} onResearch={noop} onFleet={noop} />,
  );
}

function shortage(research: number, placement: number, available: number): string | null {
  const result = outstandingCargo({ research, placement, available });
  return result && formatDecimal(result, 'en');
}

describe('outstandingCargo', () => {
  it.each([
    [10, 5, 3, '12'],
    [1, 1, 5, '0'],
    [0.1, 0.2, 0.3, '0'],
    [0.1 + 0.2, 0, 0.3, '0'],
    [1.005, 0, 0, '1.005'],
    [1.0001, 0, 0, '1.001'],
    [1.0009, 0.0002, 0, '1.002'],
    [1e-7, 0, 0, '0.001'],
    [1e21, 0, 0, '1,000,000,000,000,000,000,000'],
  ])('%d + %d - %d leaves %s', (research, placement, available, expected) => {
    expect(shortage(research, placement, available)).toBe(expected);
  });

  it('reports non-finite operands as unknown rather than as settled', () => {
    expect(shortage(Number.NaN, 1, 0)).toBeNull();
    expect(shortage(1, 1, Number.POSITIVE_INFINITY)).toBeNull();
  });
});

describe('formatDecimal', () => {
  const format = (value: number, lang: ManifestLang): string | null => {
    const decimal = toDecimal(value);
    return decimal && formatDecimal(decimal, lang);
  };

  it('keeps every decimal and localises the separators', () => {
    expect(format(1234567.12345, 'en')).toBe('1,234,567.12345');
    expect(format(1234.5, 'fr')).toBe('1\u202f234,5');
    expect(format(0, 'en')).toBe('0');
    expect(format(-0.25, 'en')).toBe('-0.25');
  });
});

describe('selectObjective', () => {
  const objectives = [objective('a', []), objective('b', [])];

  it('honours a valid selection and recovers from a stale one', () => {
    expect(selectObjective(objectives, 'b')?.id).toBe('b');
    expect(selectObjective(objectives, 'gone')?.id).toBe('a');
    expect(selectObjective(objectives, null)?.id).toBe('a');
    expect(selectObjective([], 'a')).toBeUndefined();
  });
});

describe('manifestRows', () => {
  it('lists unmet needs first and otherwise preserves the order', () => {
    const rows = manifestRows([
      entry('water', 1, 0, 1),
      entry('ore', 2, 0, 0),
      entry('food', 0, 0, 0),
      entry('fuel', 3, 0, 1),
    ]);
    expect(rows.map((row) => row.entry.key)).toEqual(['ore', 'fuel', 'water', 'food']);
  });
});

describe('ManifestActions', () => {
  it('binds each button to its own callback, without leaking the event', () => {
    const onResearch = vi.fn();
    const onFleet = vi.fn();
    const actions = ManifestActions({ lang: 'en', onResearch, onFleet });
    const handlers = new Map<string, (event: unknown) => void>();
    for (const child of Children.toArray(actions.props.children)) {
      if (isValidElement<{ children: string; onClick: (event: unknown) => void }>(child)) {
        handlers.set(child.props.children, child.props.onClick);
      }
    }
    expect([...handlers.keys()]).toEqual(['Technology DNA', 'Fleet']);

    handlers.get('Technology DNA')?.({});
    expect(onResearch.mock.calls).toEqual([[]]);
    expect(onFleet).not.toHaveBeenCalled();

    handlers.get('Fleet')?.({});
    expect(onFleet.mock.calls).toEqual([[]]);
    expect(onResearch).toHaveBeenCalledTimes(1);
  });
});

describe('FirstManifest', () => {
  it('shows the miniature, the select and the figures of the first workshop', () => {
    const html = render([
      objective('forge', [entry('ore', 1200, 300.5, 250.25)]),
      objective('farm', [entry('water', 77, 0, 0)]),
    ]);
    expect(html).toContain('src="/img/forge.webp"');
    expect(html).toContain('aria-label="First workshop"');
    expect(html).toMatch(/<option[^>]*selected[^>]*>Workshop forge<\/option>/);
    expect(html).toContain('<td>250.25</td><td>1,200</td><td>300.5</td>');
    expect(html).toContain('>1,250.25\u00a0T</td>');
    expect(html).toContain('Unload supplies for the first workshop');
    expect(html).not.toContain('WATER');
  });

  it('highlights the only unmet need', () => {
    const single = render([objective('a', [entry('ore', 5, 0, 0), entry('water', 1, 0, 1)])]);
    expect(single.match(/data-need="\w+"/g)).toEqual(['data-need="only"', 'data-need="none"']);

    const several = render([objective('a', [entry('ore', 5, 0, 0), entry('water', 1, 0, 0)])]);
    expect(several.match(/data-need="\w+"/g)).toEqual(['data-need="some"', 'data-need="some"']);
  });

  it('translates its labels', () => {
    const html = render([objective('a', [entry('ore', 1234.5, 0, 0)])], 'fr');
    for (const label of ['Premier atelier', 'ADN technologique', 'Flotte', 'En stock', 'Manquant']) {
      expect(html).toContain(label);
    }
    expect(html).toContain('1\u202f234,5\u00a0T');
  });

  it('does not claim a shortage once everything is in stock', () => {
    const html = render([objective('a', [entry('ore', 1, 1, 2)])]);
    expect(html).toContain('data-state="ready"');
    expect(html).not.toContain('Unload supplies');
  });

  it('handles missing workshops and missing entries', () => {
    const none = render([]);
    expect(none).toMatch(/<select[^>]*disabled/);
    expect(none).toContain('No workshop available');
    expect(none).not.toContain('<img');
    expect(none).not.toContain('<table');

    expect(render([objective('a', [])])).toContain('No cargo listed for this workshop.');
  });

  it('keeps the full text of long labels available', () => {
    const label = 'Ore'.repeat(200);
    const html = render([{ ...objective('a', [{ ...entry('ore', 1, 0, 0), label }]), label }]);
    expect(html).toContain(`<option value="a" selected="">${label}</option>`);
    expect(html).toContain(`title="${label}">${label}</span>`);
  });
});
