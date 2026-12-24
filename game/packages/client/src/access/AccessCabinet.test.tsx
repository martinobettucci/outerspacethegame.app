/** @verifies docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { AccessCabinet, tabIndexForKey } from './AccessCabinet';
import type { AccessCabinetPanel, AccessCabinetProps } from './AccessCabinet';

// Native modal, keyboard and focus return are exercised in proof/access.play.ts.

const PANELS: readonly AccessCabinetPanel[] = [
  { id: 'contrast', label: 'Contrast', content: <input aria-label="contrast value" defaultValue="12" /> },
  { id: 'motion', label: 'Motion', content: <input aria-label="motion value" /> },
  { id: 'text size', label: 'Text', content: <input aria-label="text value" /> },
];

function must<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('Expected a value');
  return value;
}

describe('tabIndexForKey', () => {
  it.each([
    ['ArrowRight', 0, false, 1],
    ['ArrowRight', 2, false, 0],
    ['ArrowLeft', 0, false, 2],
    ['ArrowRight', 0, true, 2],
    ['ArrowLeft', 2, true, 0],
    ['Home', 2, false, 0],
    ['End', 0, false, 2],
    ['Home', 2, true, 0],
    ['End', 0, true, 2],
  ] as const)('%s from %i (rtl: %s) leads to %i', (key, current, rtl, expected) => {
    expect(tabIndexForKey(key, current, 3, rtl)).toBe(expected);
  });

  it('leaves every other key alone', () => {
    for (const key of ['ArrowUp', 'ArrowDown', 'Enter', ' ', 'Tab', 'a']) {
      expect(tabIndexForKey(key, 1, 3, false)).toBeNull();
    }
  });

  it('handles one tab and no tab', () => {
    expect(tabIndexForKey('ArrowLeft', 0, 1, false)).toBe(0);
    expect(tabIndexForKey('End', 0, 0, false)).toBeNull();
  });
});

describe('server rendering', () => {
  const render = (props: Partial<AccessCabinetProps> = {}): string =>
    renderToStaticMarkup(
      <AccessCabinet lang="fr" title="Optique" panels={PANELS} onClose={() => {}} {...props} />,
    );

  it('renders a closed dialog, left for the client to open', () => {
    const dialogTag = must(/<dialog[^>]*>/.exec(render()))[0];
    expect(dialogTag).toContain('lang="fr"');
    expect(dialogTag).not.toMatch(/\sopen/);
  });

  it('labels the close button in both languages', () => {
    expect(render({ lang: 'fr' })).toContain('Fermer');
    expect(render({ lang: 'en' })).toContain('Close');
  });

  it('explains an empty cabinet and renders no tab list', () => {
    const markup = render({ panels: [] });
    expect(markup).toContain('Aucun réglage disponible.');
    expect(markup).not.toContain('role="tablist"');
  });

  it('renders without React warnings on a real server', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    render();
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });
});
